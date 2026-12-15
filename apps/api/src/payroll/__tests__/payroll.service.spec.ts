import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PayrollService } from '../payroll.service';
import { PaymentMethodDto } from '../dto';

describe('PayrollService', () => {
  let service: PayrollService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      profileEmployee: {
        findUnique: async () => null,
      },
      salaryStructure: {
        findFirst: async () => null,
        findMany: async () => [],
        findUnique: async () => null,
        create: async (args: any) => ({ id: 'sal-1', ...args.data }),
        update: async (args: any) => ({ id: args.where.id, ...args.data }),
        updateMany: async () => ({ count: 1 }),
      },
      payrollDisbursement: {
        findUnique: async () => null,
        findMany: async () => [],
        create: async (args: any) => ({ id: 'pay-1', ...args.data }),
        update: async (args: any) => ({ id: args.where.id, ...args.data }),
      },
      $transaction: async (fn: any) => fn(mockPrisma),
    };

    service = new PayrollService(mockPrisma);
  });

  it('calculates grossSalary, totalDeductions, and netSalary accurately', () => {
    const result = service.calculateSalaryTotals({
      baseSalary: 50000,
      hra: 15000,
      travelAllowance: 3000,
      specialAllowance: 2000,
      epfDeduction: 1800,
      professionalTax: 200,
      tdsDeduction: 3000,
    });

    assert.equal(result.grossSalary, 70000);
    assert.equal(result.totalDeductions, 5000);
    assert.equal(result.netSalary, 65000);
  });

  it('rejects negative net salary', () => {
    assert.throws(
      () =>
        service.calculateSalaryTotals({
          baseSalary: 1000,
          tdsDeduction: 2000,
        }),
      BadRequestException,
    );
  });

  it('creates salary structure and prevents duplicate active structure unless deactivatePrevious=true', async () => {
    mockPrisma.profileEmployee.findUnique = async () => ({ id: 'emp-1', employeeCode: 'EMP001' });
    mockPrisma.salaryStructure.findFirst = async () => ({ id: 'sal-old' });

    await assert.rejects(
      () =>
        service.createSalaryStructure({
          employeeId: 'emp-1',
          baseSalary: 40000,
          effectiveFrom: '2026-12-01',
        }),
      ConflictException,
    );

    let deactivated = false;
    mockPrisma.salaryStructure.updateMany = async () => {
      deactivated = true;
      return { count: 1 };
    };

    const created = await service.createSalaryStructure({
      employeeId: 'emp-1',
      baseSalary: 40000,
      hra: 10000,
      effectiveFrom: '2026-12-01',
      deactivatePrevious: true,
    });

    assert.equal(deactivated, true);
    assert.equal(created.grossSalary, 50000);
    assert.equal(created.netSalary, 50000);
  });

  it('updates and deactivates salary structure', async () => {
    mockPrisma.salaryStructure.findUnique = async () => ({
      id: 'sal-1',
      employeeId: 'emp-1',
      baseSalary: 40000,
      hra: 5000,
      travelAllowance: 0,
      specialAllowance: 0,
      epfDeduction: 1000,
      professionalTax: 0,
      tdsDeduction: 0,
      isActive: true,
    });

    const updated = await service.updateSalaryStructure('sal-1', { baseSalary: 45000 });
    assert.equal(updated.grossSalary, 50000);
    assert.equal(updated.netSalary, 49000);

    const deactivated = await service.deactivateSalaryStructure('sal-1');
    assert.equal(deactivated.isActive, false);
  });

  it('generates monthly payroll drafts and prevents duplicates', async () => {
    mockPrisma.salaryStructure.findMany = async () => [
      {
        id: 'sal-1',
        employeeId: 'emp-1',
        baseSalary: 50000,
        hra: 10000,
        travelAllowance: 0,
        specialAllowance: 0,
        epfDeduction: 1800,
        professionalTax: 200,
        tdsDeduction: 0,
        employee: { id: 'emp-1', employeeCode: 'EMP001' },
      },
    ];

    const generated = await service.generateMonthlyPayroll({ month: 12, year: 2026 });
    assert.equal(generated.generatedCount, 1);
    assert.equal(generated.records[0].status, 'DRAFT');
    assert.equal(generated.records[0].grossAmount, 60000);
    assert.equal(generated.records[0].totalDeductions, 2000);
    assert.equal(generated.records[0].netAmount, 58000);

    // Duplicate check
    mockPrisma.payrollDisbursement.findUnique = async () => ({ id: 'pay-existing' });
    await assert.rejects(
      () => service.generateMonthlyPayroll({ month: 12, year: 2026 }),
      ConflictException,
    );

    // Concurrent P2002 check
    mockPrisma.payrollDisbursement.findUnique = async () => null;
    mockPrisma.payrollDisbursement.create = async () => {
      const err: any = new Error('Unique constraint');
      err.code = 'P2002';
      throw err;
    };
    await assert.rejects(
      () => service.generateMonthlyPayroll({ month: 12, year: 2026 }),
      ConflictException,
    );
  });

  it('enforces approval and disbursement workflow and prevents invalid transitions', async () => {
    // Approve DRAFT -> APPROVED
    mockPrisma.payrollDisbursement.findUnique = async () => ({ id: 'pay-1', status: 'DRAFT' });
    const approved = await service.approveDisbursement('pay-1');
    assert.equal(approved.status, 'APPROVED');

    // Cannot approve non-DRAFT
    mockPrisma.payrollDisbursement.findUnique = async () => ({ id: 'pay-1', status: 'APPROVED' });
    await assert.rejects(() => service.approveDisbursement('pay-1'), BadRequestException);

    // Cannot disburse DRAFT
    mockPrisma.payrollDisbursement.findUnique = async () => ({ id: 'pay-1', status: 'DRAFT' });
    await assert.rejects(
      () =>
        service.disbursePayroll(
          'pay-1',
          {
            paymentDate: '2026-12-05',
            paymentMethod: PaymentMethodDto.BANK_TRANSFER,
            transactionRef: 'TXN-123',
          },
          { userId: 'usr-fin', employeeId: 'emp-fin' },
        ),
      BadRequestException,
    );

    // Cannot re-disburse DISBURSED
    mockPrisma.payrollDisbursement.findUnique = async () => ({ id: 'pay-1', status: 'DISBURSED' });
    await assert.rejects(
      () =>
        service.disbursePayroll(
          'pay-1',
          {
            paymentDate: '2026-12-05',
            paymentMethod: PaymentMethodDto.BANK_TRANSFER,
            transactionRef: 'TXN-123',
          },
          { userId: 'usr-fin', employeeId: 'emp-fin' },
        ),
      ConflictException,
    );
  });

  it('handles Finance Admin without ProfileEmployee (disbursedById = null)', async () => {
    mockPrisma.payrollDisbursement.findUnique = async () => ({ id: 'pay-1', status: 'APPROVED' });
    mockPrisma.profileEmployee.findUnique = async () => null;

    const disbursed = await service.disbursePayroll(
      'pay-1',
      {
        paymentDate: '2026-12-05',
        paymentMethod: PaymentMethodDto.BANK_TRANSFER,
        transactionRef: 'TXN-ADMIN-1',
      },
      { userId: 'usr-admin' },
    );

    assert.equal(disbursed.status, 'DISBURSED');
    assert.equal(disbursed.disbursedById, null);
  });

  it('enforces employee data isolation on getMyPayroll', async () => {
    await assert.rejects(() => service.getMyPayroll({ userId: 'usr-no-emp' }), ForbiddenException);

    let queriedEmployeeId: string | undefined;
    mockPrisma.payrollDisbursement.findMany = async (args: any) => {
      queriedEmployeeId = args.where.employeeId;
      return [{ id: 'pay-1', employeeId: 'emp-99' }];
    };

    const rows = await service.getMyPayroll({ userId: 'usr-emp', employeeId: 'emp-99' });
    assert.equal(queriedEmployeeId, 'emp-99');
    assert.equal(rows.length, 1);
  });
});
