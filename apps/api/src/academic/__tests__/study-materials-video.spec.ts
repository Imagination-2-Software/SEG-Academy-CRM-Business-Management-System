import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import {
  StudyMaterialsStorageService,
  MAX_MATERIAL_FILE_SIZE,
} from '../study-materials-storage.service';

describe('StudyMaterialsStorageService - Video & 50MB Validation', () => {
  const storage = new StudyMaterialsStorageService();

  it('allows MAX_MATERIAL_FILE_SIZE of 50 MB', () => {
    assert.equal(MAX_MATERIAL_FILE_SIZE, 50 * 1024 * 1024);
  });

  it('accepts valid MP4, WEBM, and MOV binary signatures', () => {
    const mp4Buf = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
    const webmBuf = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x00, 0x00, 0x00]);
    const movBuf = Buffer.from([0x00, 0x00, 0x00, 0x14, 0x66, 0x74, 0x79, 0x70, 0x71, 0x74, 0x20, 0x20]);

    assert.equal(
      storage.validatePayload(mp4Buf, 'lecture.mp4', 'video/mp4', mp4Buf.length).canonicalFormat,
      'MP4',
    );

    assert.equal(
      storage.validatePayload(webmBuf, 'lecture.webm', 'video/webm', webmBuf.length).canonicalFormat,
      'WEBM',
    );

    assert.equal(
      storage.validatePayload(movBuf, 'lecture.mov', 'video/quicktime', movBuf.length).canonicalFormat,
      'MOV',
    );
  });

  it('rejects files exceeding 50 MB with PayloadTooLargeException (HTTP 413)', () => {
    const mp4Buf = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
    assert.throws(
      () =>
        storage.validatePayload(mp4Buf, 'huge.mp4', 'video/mp4', MAX_MATERIAL_FILE_SIZE + 1),
      PayloadTooLargeException,
    );
  });

  it('rejects spoofed MIME / invalid video binary signature', () => {
    const fakeMp4 = Buffer.from('not-a-real-mp4-file-content');
    assert.throws(
      () =>
        storage.validatePayload(fakeMp4, 'spoofed.mp4', 'video/mp4', fakeMp4.length),
      BadRequestException,
    );
  });

  it('isStorageConfigured() returns true for valid Supabase config and false for placeholders', () => {
    const validConfig = {
      get: (key: string) => {
        if (key === 'STORAGE_ENDPOINT') return 'https://myprojectref.supabase.co/storage/v1';
        if (key === 'STORAGE_SECRET_KEY') return 'sb_secret_test_key_value_12345';
        if (key === 'STUDY_MATERIALS_STORAGE_BUCKET') return 'seg-study-materials';
        return undefined;
      },
    } as any;
    const validStorage = new StudyMaterialsStorageService(validConfig);
    assert.equal(validStorage.isStorageConfigured(), true);

    const placeholderConfig = {
      get: (key: string) => {
        if (key === 'STORAGE_ENDPOINT') return 'https://[YOUR-PROJECT].supabase.co/storage/v1';
        if (key === 'STORAGE_SECRET_KEY') return 'your-secret-placeholder';
        return undefined;
      },
    } as any;
    const placeholderStorage = new StudyMaterialsStorageService(placeholderConfig);
    assert.equal(placeholderStorage.isStorageConfigured(), false);
  });
});
