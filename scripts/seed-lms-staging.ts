import { PrismaClient } from '@prisma/client';
import * as argon2 from '@node-rs/argon2';

const dbUrl = process.env.DATABASE_URL || '';
if (!dbUrl.includes('localhost') && !dbUrl.includes('127.0.0.1')) {
  throw new Error('SAFETY ABORT: seed-lms-staging.ts may only run against localhost/127.0.0.1');
}

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await argon2.hash('StagingTest@2026!');

  const roles = await prisma.role.findMany({
    where: {
      code: {
        in: ['ADMIN', 'LMS_MANAGER', 'TRAINER_FACULTY', 'STUDENT', 'FINANCE_MANAGER'],
      },
    },
  });
  const roleMap = new Map(roles.map((r) => [r.code, r.id]));

  const usersToSeed = [
    { email: 'admin.staging@seg.local', name: 'Staging Admin', role: 'ADMIN' },
    { email: 'lms.manager.staging@seg.local', name: 'Staging LMS Manager', role: 'LMS_MANAGER' },
    { email: 'faculty.staging@seg.local', name: 'Staging Faculty', role: 'TRAINER_FACULTY' },
    { email: 'student.a.staging@seg.local', name: 'Staging Student A', role: 'STUDENT' },
    { email: 'student.b.staging@seg.local', name: 'Staging Student B', role: 'STUDENT' },
    { email: 'finance.staging@seg.local', name: 'Staging Finance', role: 'FINANCE_MANAGER' },
  ];

  const userIds: Record<string, string> = {};
  for (const u of usersToSeed) {
    const roleId = roleMap.get(u.role);
    if (!roleId) throw new Error(`Missing role ${u.role} in staging DB`);
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { fullName: u.name, passwordHash, roleId, status: 'ACTIVE' },
      create: { email: u.email, fullName: u.name, passwordHash, roleId, status: 'ACTIVE' },
    });
    userIds[u.email] = user.id;
  }

  const studentA = await prisma.profileStudent.upsert({
    where: { userId: userIds['student.a.staging@seg.local'] },
    update: {},
    create: {
      userId: userIds['student.a.staging@seg.local'],
      studentCode: 'STU-STG-A',
      fullName: 'Staging Student A',
      email: 'student.a.staging@seg.local',
      approvalStatus: 'APPROVED',
    },
  });

  const studentB = await prisma.profileStudent.upsert({
    where: { userId: userIds['student.b.staging@seg.local'] },
    update: {},
    create: {
      userId: userIds['student.b.staging@seg.local'],
      studentCode: 'STU-STG-B',
      fullName: 'Staging Student B',
      email: 'student.b.staging@seg.local',
      approvalStatus: 'APPROVED',
    },
  });

  const course = await prisma.course.upsert({
    where: { code: 'LMS-STG-101' },
    update: {},
    create: {
      code: 'LMS-STG-101',
      title: 'Staging LMS Verification Course',
      description: 'Synthetic course for E2E verification',
      durationWeeks: 8,
      baseFee: 10000,
      isActive: true,
    },
  });

  const batchA = await prisma.batch.upsert({
    where: { batchCode: 'BATCH-LMS-A' },
    update: {},
    create: {
      courseId: course.id,
      batchCode: 'BATCH-LMS-A',
      name: 'Staging Batch A',
      startDate: new Date(),
      capacity: 30,
      status: 'ONGOING',
    },
  });

  const batchB = await prisma.batch.upsert({
    where: { batchCode: 'BATCH-LMS-B' },
    update: {},
    create: {
      courseId: course.id,
      batchCode: 'BATCH-LMS-B',
      name: 'Staging Batch B',
      startDate: new Date(),
      capacity: 30,
      status: 'ONGOING',
    },
  });

  await prisma.enrolment.upsert({
    where: { studentId_batchId: { studentId: studentA.id, batchId: batchA.id } },
    update: { status: 'ENROLLED' },
    create: {
      studentId: studentA.id,
      batchId: batchA.id,
      enrolmentNumber: 'ENR-STG-A',
      status: 'ENROLLED',
    },
  });

  await prisma.enrolment.upsert({
    where: { studentId_batchId: { studentId: studentB.id, batchId: batchB.id } },
    update: { status: 'ENROLLED' },
    create: {
      studentId: studentB.id,
      batchId: batchB.id,
      enrolmentNumber: 'ENR-STG-B',
      status: 'ENROLLED',
    },
  });

  console.log('Staging LMS fixtures seeded successfully:', {
    courseId: course.id,
    batchA: batchA.id,
    batchB: batchB.id,
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
