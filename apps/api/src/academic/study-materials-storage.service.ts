import {
  Injectable,
  Optional,
  Logger,
  BadRequestException,
  ConflictException,
  NotFoundException,
  PayloadTooLargeException,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

export type SignatureGroup = 'PDF' | 'PNG' | 'JPEG' | 'PKZIP' | 'MP4' | 'WEBM' | 'MOV';

export interface UploadedMaterialFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface FileValidationResult {
  detectedMime: string;
  extension: string;
  canonicalFormat: string;
  signatureGroup: SignatureGroup;
}

export interface StoredMaterialPayload {
  buffer: Buffer;
  mimeType: string;
  originalName: string;
  fileSizeBytes: number;
}

export const MAX_MATERIAL_FILE_SIZE = 50 * 1024 * 1024; // 50 Megabytes

interface ExtensionPolicy {
  canonicalFormat: string;
  allowedMimes: readonly string[];
  signatureGroup: SignatureGroup;
}

const EXTENSION_POLICY_MAP: Record<string, ExtensionPolicy> = {
  pdf: {
    canonicalFormat: 'PDF',
    allowedMimes: ['application/pdf'],
    signatureGroup: 'PDF',
  },
  png: {
    canonicalFormat: 'PNG',
    allowedMimes: ['image/png'],
    signatureGroup: 'PNG',
  },
  jpg: {
    canonicalFormat: 'JPEG',
    allowedMimes: ['image/jpeg', 'image/jpg'],
    signatureGroup: 'JPEG',
  },
  jpeg: {
    canonicalFormat: 'JPEG',
    allowedMimes: ['image/jpeg', 'image/jpg'],
    signatureGroup: 'JPEG',
  },
  docx: {
    canonicalFormat: 'DOCX',
    allowedMimes: [
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    signatureGroup: 'PKZIP',
  },
  pptx: {
    canonicalFormat: 'PPTX',
    allowedMimes: [
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ],
    signatureGroup: 'PKZIP',
  },
  zip: {
    canonicalFormat: 'ZIP',
    allowedMimes: ['application/zip', 'application/x-zip-compressed'],
    signatureGroup: 'PKZIP',
  },
  mp4: {
    canonicalFormat: 'MP4',
    allowedMimes: ['video/mp4'],
    signatureGroup: 'MP4',
  },
  webm: {
    canonicalFormat: 'WEBM',
    allowedMimes: ['video/webm'],
    signatureGroup: 'WEBM',
  },
  mov: {
    canonicalFormat: 'MOV',
    allowedMimes: ['video/quicktime'],
    signatureGroup: 'MOV',
  },
};

const STRICT_MATERIAL_STORAGE_KEY_REGEX =
  /^materials\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_.-]+\.(pdf|docx|pptx|zip|png|jpg|jpeg|mp4|webm|mov)$/i;

@Injectable()
export class StudyMaterialsStorageService {
  private readonly logger = new Logger(StudyMaterialsStorageService.name);

  constructor(
    @Optional() private readonly configService?: ConfigService,
  ) {}

  private getConfig(): {
    bucket: string;
    endpoint: string;
    secretKey: string;
  } {
    const bucket = (
      this.configService?.get<string>('STUDY_MATERIALS_STORAGE_BUCKET') ||
      process.env.STUDY_MATERIALS_STORAGE_BUCKET ||
      'seg-study-materials'
    ).trim();
    const endpoint = (
      this.configService?.get<string>('STORAGE_ENDPOINT') ||
      process.env.STORAGE_ENDPOINT ||
      ''
    )
      .trim()
      .replace(/\/$/, '');
    const secretKey = (
      this.configService?.get<string>('STORAGE_SECRET_KEY') ||
      process.env.STORAGE_SECRET_KEY ||
      ''
    ).trim();

    return { bucket, endpoint, secretKey };
  }

  /**
   * Returns the isolated private bucket assigned exclusively to Study Materials.
   */
  getBucketName(): string {
    return this.getConfig().bucket;
  }

  /**
   * Verifies that persistent object storage credentials are properly configured
   * (non-empty and non-placeholder).
   */
  isStorageConfigured(): boolean {
    const { bucket, endpoint, secretKey } = this.getConfig();
    const placeholderPattern = /\[YOUR-|placeholder|changeme|example\.com/i;
    const endpointPlaceholder = placeholderPattern.test(endpoint);
    const secretPlaceholder = placeholderPattern.test(secretKey);
    const endpointValidFormat =
      endpoint.startsWith('https://') || endpoint.startsWith('http://');

    const reasons: string[] = [];
    if (!bucket) reasons.push('MISSING_BUCKET');
    if (!endpoint) reasons.push('MISSING_ENDPOINT');
    if (!secretKey) reasons.push('MISSING_SECRET_KEY');
    if (endpointPlaceholder) reasons.push('ENDPOINT_PLACEHOLDER');
    if (secretPlaceholder) reasons.push('SECRET_PLACEHOLDER');
    if (!endpointValidFormat) reasons.push('INVALID_ENDPOINT_FORMAT');

    if (reasons.length > 0) {
      this.logger.warn(
        `Storage config check failed (cwd=${process.cwd()}, reasons=${reasons.join(',')}): STUDY_MATERIALS_STORAGE_BUCKET present=${Boolean(bucket)}, STORAGE_ENDPOINT present=${Boolean(endpoint)}, STORAGE_SECRET_KEY present=${Boolean(secretKey)}, endpointValidFormat=${endpointValidFormat}, endpointPlaceholder=${endpointPlaceholder}, secretPlaceholder=${secretPlaceholder}`,
      );
      return false;
    }

    return true;
  }

  /**
   * Fails closed if persistent object storage is unavailable or unconfigured.
   */
  private assertStorageConfigured(): {
    bucket: string;
    endpoint: string;
    secretKey: string;
  } {
    if (!this.isStorageConfigured()) {
      throw new ServiceUnavailableException(
        'Persistent study materials storage is not configured or unavailable.',
      );
    }
    return this.getConfig();
  }

  /**
   * Inspects binary magic bytes strictly for approved binary formats.
   * Permissive UTF-8 text fallback has been removed to block HTML/JS/script payloads.
   */
  validateFileSignature(buffer: Buffer): {
    signatureGroup: SignatureGroup;
    baseMime: string;
  } {
    if (!buffer || buffer.length < 4) {
      throw new BadRequestException('Invalid or empty binary file payload.');
    }

    // PDF magic bytes: %PDF- (0x25 0x50 0x44 0x46 0x2D)
    if (
      buffer.length >= 5 &&
      buffer[0] === 0x25 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x44 &&
      buffer[3] === 0x46 &&
      buffer[4] === 0x2d
    ) {
      return { signatureGroup: 'PDF', baseMime: 'application/pdf' };
    }

    // PNG magic bytes: \x89PNG\r\n\x1a\n
    if (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    ) {
      return { signatureGroup: 'PNG', baseMime: 'image/png' };
    }

    // JPEG magic bytes: 0xFF 0xD8 0xFF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return { signatureGroup: 'JPEG', baseMime: 'image/jpeg' };
    }

    // PKZIP / OOXML (DOCX / PPTX / ZIP) magic bytes: PK\x03\x04
    if (
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      buffer[2] === 0x03 &&
      buffer[3] === 0x04
    ) {
      return { signatureGroup: 'PKZIP', baseMime: 'application/zip' };
    }

    // WebM (EBML) magic bytes: 0x1A 0x45 0xDF 0xA3
    if (
      buffer.length >= 4 &&
      buffer[0] === 0x1a &&
      buffer[1] === 0x45 &&
      buffer[2] === 0xdf &&
      buffer[3] === 0xa3
    ) {
      return { signatureGroup: 'WEBM', baseMime: 'video/webm' };
    }

    // ISO Base Media (MP4 / QuickTime MOV): 'ftyp' at offset 4..7
    if (
      buffer.length >= 12 &&
      buffer[4] === 0x66 &&
      buffer[5] === 0x74 &&
      buffer[6] === 0x79 &&
      buffer[7] === 0x70
    ) {
      const brand = buffer.subarray(8, 12).toString('ascii');
      if (brand === 'qt  ') {
        return { signatureGroup: 'MOV', baseMime: 'video/quicktime' };
      }
      return { signatureGroup: 'MP4', baseMime: 'video/mp4' };
    }

    throw new BadRequestException(
      'Unsupported or invalid file binary signature. Only verified PDF, DOCX, PPTX, ZIP, PNG, JPEG, MP4, WEBM, and MOV files are accepted.',
    );
  }

  /**
   * Sanitizes an uploaded filename and validates its extension against the strict allowlist.
   * Reused by both Multer's transport-level fileFilter and storage-layer validatePayload().
   */
  static validateFilenameAndExtension(originalName: string): {
    trimmedName: string;
    extension: string;
    policy: ExtensionPolicy;
  } {
    if (!originalName || typeof originalName !== 'string') {
      throw new BadRequestException('Original filename is required.');
    }

    const trimmedName = originalName.trim();
    if (
      !trimmedName ||
      trimmedName.length > 255 ||
      trimmedName.includes('..') ||
      trimmedName.includes('/') ||
      trimmedName.includes('\\') ||
      trimmedName.includes('\0') ||
      /[\x00-\x1f\x7f]/.test(trimmedName)
    ) {
      throw new BadRequestException(
        'Unsafe filename detected. Path traversal characters and control bytes are rejected.',
      );
    }

    const lastDotIdx = trimmedName.lastIndexOf('.');
    if (lastDotIdx <= 0 || lastDotIdx === trimmedName.length - 1) {
      throw new BadRequestException(
        'Filename must include a valid file extension (pdf, docx, pptx, zip, png, jpg, jpeg).',
      );
    }

    const ext = trimmedName.slice(lastDotIdx + 1).toLowerCase();
    const policy = EXTENSION_POLICY_MAP[ext];
    if (!policy) {
      throw new BadRequestException(
        `Unsupported or disallowed file extension ".${ext}". Permitted extensions: ${Object.keys(EXTENSION_POLICY_MAP).join(', ')}`,
      );
    }

    return { trimmedName, extension: ext, policy };
  }

  /**
   * Strictly validates file size, sanitized filename, extension allowlist,
   * explicit extension-to-MIME policy, and magic-byte signature match.
   * Client-provided MIME types are validated if supplied but never trusted as authoritative.
   */
  validatePayload(
    buffer: Buffer,
    originalName: string,
    declaredMime?: string,
    reportedSize?: number,
  ): FileValidationResult {
    if (!buffer || buffer.length === 0) {
      throw new BadRequestException(
        'Study material binary payload cannot be empty.',
      );
    }

    if (
      buffer.length > MAX_MATERIAL_FILE_SIZE ||
      (reportedSize !== undefined && reportedSize > MAX_MATERIAL_FILE_SIZE)
    ) {
      throw new PayloadTooLargeException(
        `File size exceeds maximum permitted limit of ${MAX_MATERIAL_FILE_SIZE / (1024 * 1024)}MB.`,
      );
    }

    if (reportedSize !== undefined && reportedSize !== buffer.length) {
      throw new BadRequestException(
        'Uploaded binary payload is incomplete or does not match reported content length.',
      );
    }

    const { extension: ext, policy } =
      StudyMaterialsStorageService.validateFilenameAndExtension(originalName);

    if (declaredMime) {
      const normalizedMime = declaredMime.trim().toLowerCase();
      if (
        normalizedMime !== 'application/octet-stream' &&
        !policy.allowedMimes.includes(normalizedMime)
      ) {
        throw new BadRequestException(
          `Declared MIME type "${declaredMime}" is not valid for extension ".${ext}".`,
        );
      }
    }

    const detected = this.validateFileSignature(buffer);
    if (detected.signatureGroup !== policy.signatureGroup) {
      throw new BadRequestException(
        `File content mismatch: binary signature (${detected.signatureGroup}) does not match extension ".${ext}" (${policy.signatureGroup}).`,
      );
    }

    return {
      detectedMime: policy.allowedMimes[0],
      extension: ext,
      canonicalFormat: policy.canonicalFormat,
      signatureGroup: policy.signatureGroup,
    };
  }

  /**
   * Generates a server-controlled, non-guessable UUID storage key isolated under `materials/`.
   */
  generateStorageKey(courseId: string, ext: string): string {
    const cleanCourseId = (courseId || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!cleanCourseId || cleanCourseId.length < 3) {
      throw new BadRequestException('Invalid courseId for storage key generation.');
    }

    const cleanExt = ext.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    if (!EXTENSION_POLICY_MAP[cleanExt]) {
      throw new BadRequestException(`Unsupported storage key extension ".${cleanExt}".`);
    }

    const key = `materials/${cleanCourseId}/${crypto.randomUUID()}.${cleanExt}`;
    this.validateStorageKey(key);
    return key;
  }

  /**
   * Strictly validates storage keys to prevent path traversal and cross-module access (e.g. KYC `students/`).
   */
  validateStorageKey(storageKey: string): void {
    if (
      !storageKey ||
      typeof storageKey !== 'string' ||
      storageKey.includes('..') ||
      storageKey.startsWith('/') ||
      storageKey.startsWith('\\') ||
      storageKey.includes('\\') ||
      storageKey.includes('\0') ||
      /%2e|%2f|%5c/i.test(storageKey) ||
      !STRICT_MATERIAL_STORAGE_KEY_REGEX.test(storageKey)
    ) {
      throw new BadRequestException(
        'Invalid or unauthorized study material storage key.',
      );
    }
  }

  private encodeStoragePath(storageKey: string): string {
    return storageKey
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/');
  }

  /**
   * Stores verified binary payload into persistent private object storage (x-upsert disabled).
   */
  async storeFile(params: {
    buffer: Buffer;
    courseId: string;
    originalName: string;
    declaredMime?: string;
    reportedSize?: number;
  }): Promise<{
    storageKey: string;
    storageBucket: string;
    fileSizeBytes: number;
    mimeType: string;
    canonicalFormat: string;
  }> {
    const validation = this.validatePayload(
      params.buffer,
      params.originalName,
      params.declaredMime,
      params.reportedSize,
    );

    const { bucket, endpoint, secretKey } = this.assertStorageConfigured();
    const storageKey = this.generateStorageKey(
      params.courseId,
      validation.extension,
    );
    const encodedPath = this.encodeStoragePath(storageKey);

    try {
      const uploadUrl = `${endpoint}/object/${encodeURIComponent(bucket)}/${encodedPath}`;
      const res = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secretKey}`,
          apikey: secretKey,
          'Content-Type': validation.detectedMime,
          'x-upsert': 'false',
        },
        body: params.buffer,
      });

      if (res.status === 409) {
        throw new ConflictException(
          'Storage object conflict detected during upload. Please retry.',
        );
      }

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        this.logger.error(
          `Persistent storage upload failed (${res.status}): ${errText}`,
        );
        throw new InternalServerErrorException(
          `Failed to store study material in persistent storage (${res.status}).`,
        );
      }

      return {
        storageKey,
        storageBucket: bucket,
        fileSizeBytes: params.buffer.length,
        mimeType: validation.detectedMime,
        canonicalFormat: validation.canonicalFormat,
      };
    } catch (err: unknown) {
      if (
        err instanceof BadRequestException ||
        err instanceof PayloadTooLargeException ||
        err instanceof ConflictException ||
        err instanceof ServiceUnavailableException ||
        err instanceof InternalServerErrorException
      ) {
        throw err;
      }
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Storage upload communication error: ${msg}`);
      throw new ServiceUnavailableException(
        'Persistent study materials storage provider is currently unreachable.',
      );
    }
  }

  /**
   * Retrieves genuine binary payload from persistent private object storage.
   * Never fabricates synthetic placeholder content.
   */
  async getFile(storageKey: string): Promise<StoredMaterialPayload> {
    this.validateStorageKey(storageKey);
    const { bucket, endpoint, secretKey } = this.assertStorageConfigured();
    const encodedPath = this.encodeStoragePath(storageKey);

    try {
      const downloadUrl = `${endpoint}/object/authenticated/${encodeURIComponent(bucket)}/${encodedPath}`;
      const res = await fetch(downloadUrl, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${secretKey}`,
          apikey: secretKey,
        },
      });

      if (res.status === 404) {
        throw new NotFoundException(
          'Requested study material file does not exist in persistent storage.',
        );
      }

      if (!res.ok) {
        throw new InternalServerErrorException(
          `Failed to retrieve study material from persistent storage (${res.status}).`,
        );
      }

      const arrayBuffer = await res.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      if (buffer.length === 0) {
        throw new NotFoundException(
          'Retrieved study material object is empty or missing.',
        );
      }

      // Derive authoritative MIME from validated storage key extension
      const ext = storageKey.split('.').pop()?.toLowerCase() || '';
      const policy = EXTENSION_POLICY_MAP[ext];
      const authoritativeMime =
        policy?.allowedMimes[0] ||
        res.headers.get('content-type') ||
        'application/octet-stream';

      return {
        buffer,
        mimeType: authoritativeMime,
        originalName: storageKey.split('/').pop() || 'study_material',
        fileSizeBytes: buffer.length,
      };
    } catch (err: unknown) {
      if (
        err instanceof BadRequestException ||
        err instanceof NotFoundException ||
        err instanceof ServiceUnavailableException ||
        err instanceof InternalServerErrorException
      ) {
        throw err;
      }
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Storage retrieval communication error: ${msg}`);
      throw new ServiceUnavailableException(
        'Persistent study materials storage provider is currently unreachable.',
      );
    }
  }

  /**
   * Deletes an object from persistent private storage and verifies response status.
   */
  async deleteFile(storageKey: string): Promise<void> {
    this.validateStorageKey(storageKey);
    const { bucket, endpoint, secretKey } = this.assertStorageConfigured();
    const encodedPath = this.encodeStoragePath(storageKey);

    try {
      const deleteUrl = `${endpoint}/object/${encodeURIComponent(bucket)}/${encodedPath}`;
      const res = await fetch(deleteUrl, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${secretKey}`,
          apikey: secretKey,
        },
      });

      if (!res.ok && res.status !== 404) {
        const errText = await res.text().catch(() => '');
        this.logger.error(
          `Failed to delete storage object "${storageKey}" (${res.status}): ${errText}`,
        );
        throw new InternalServerErrorException(
          `Failed to delete study material object from storage (${res.status}).`,
        );
      }
    } catch (err: unknown) {
      if (
        err instanceof BadRequestException ||
        err instanceof ServiceUnavailableException ||
        err instanceof InternalServerErrorException
      ) {
        throw err;
      }
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Storage delete communication error: ${msg}`);
      throw new ServiceUnavailableException(
        'Persistent study materials storage provider is currently unreachable.',
      );
    }
  }
}

/**
 * Bounded Multer configuration for Study Materials multipart/form-data uploads.
 * Enforces a strict 50MB file limit, single-file uploads, bounded field sizes,
 * and early extension sanitization before buffering into memory.
 */
export const MATERIAL_MULTER_OPTIONS = {
  limits: {
    fileSize: MAX_MATERIAL_FILE_SIZE,
    files: 1,
    fields: 20,
    fieldSize: 16 * 1024,
    parts: 25,
  },
  fileFilter: (
    _req: any,
    file: { originalname?: string },
    callback: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    try {
      StudyMaterialsStorageService.validateFilenameAndExtension(
        file?.originalname || '',
      );
      callback(null, true);
    } catch (err) {
      callback(err as Error, false);
    }
  },
};
