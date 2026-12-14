import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { StudentPortalService } from '../student-portal.service';

describe('StudentPortalService.downloadOwnDocument', () => {
  const actor = { userId: 'u-stu-1', email: 'student@seg.edu', studentId: 'stu-1' };

  it('downloads document when owned by authenticated student', async () => {
    const prismaMock: any = {
      profileStudent: {
        findUnique: async () => ({ id: 'stu-1', studentCode: 'SEG-26-0001' }),
      },
      studentDocument: {
        findUnique: async () => ({
          id: 'doc-1',
          studentId: 'stu-1',
          documentName: 'aadhaar.pdf',
          mimeType: 'application/pdf',
          fileStorageKey: 'students/stu-1/aadhaar.pdf',
        }),
      },
    };
    const storageMock: any = {
      getFile: async (key: string) => ({
        buffer: Buffer.from(`file:${key}`),
        mimeType: 'application/pdf',
      }),
    };

    const service = new StudentPortalService(prismaMock, storageMock);
    const res = await service.downloadOwnDocument(actor, 'doc-1');

    assert.equal(res.documentName, 'aadhaar.pdf');
    assert.equal(res.mimeType, 'application/pdf');
    assert.equal(res.buffer.toString(), 'file:students/stu-1/aadhaar.pdf');
  });

  it('throws ForbiddenException when student tries to download another student document', async () => {
    const prismaMock: any = {
      profileStudent: {
        findUnique: async () => ({ id: 'stu-1', studentCode: 'SEG-26-0001' }),
      },
      studentDocument: {
        findUnique: async () => ({
          id: 'doc-2',
          studentId: 'stu-OTHER',
          documentName: 'other.pdf',
          mimeType: 'application/pdf',
          fileStorageKey: 'students/stu-OTHER/other.pdf',
        }),
      },
    };

    const service = new StudentPortalService(prismaMock, {} as any);
    await assert.rejects(() => service.downloadOwnDocument(actor, 'doc-2'), ForbiddenException);
  });

  it('throws NotFoundException when document does not exist', async () => {
    const prismaMock: any = {
      profileStudent: {
        findUnique: async () => ({ id: 'stu-1', studentCode: 'SEG-26-0001' }),
      },
      studentDocument: {
        findUnique: async () => null,
      },
    };

    const service = new StudentPortalService(prismaMock, {} as any);
    await assert.rejects(() => service.downloadOwnDocument(actor, 'missing'), NotFoundException);
  });
});
