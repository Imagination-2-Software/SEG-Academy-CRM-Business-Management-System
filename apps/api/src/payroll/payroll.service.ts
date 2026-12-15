import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateSalaryStructureDto,
  UpdateSalaryStructureDto,
  GeneratePayrollDto,
  DisbursePayrollDto,
  ListPayrollQueryDto,
} from './dto';

@Injectable()
export class PayrollService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Computes grossSalary, totalDeductions, and netSalary rounded to 2 decimal places.
   */
  calculateSalaryTotals(components: {
    baseSalary: number;
    hra?: number;
    travelAllowance?: number;
    specialAllowance?: number;
    epfDeduction?: number;
    professionalTax?: number;
    tdsDeduction?: number;
  }) {
    const base = Number(components.baseSalary ?? 0);
    const hra = Number(components.hra ?? 0);
    const travel = Number(components.travelAllowance ?? 0);
    const special = Number(components.specialAllowance ?? 0);
    const epf = Number(components.epfDeduction ?? 0);
    const pt = Number(components.professionalTax ?? 0);
    const tds = Number(components.tdsDeduction ?? 0);

    const grossSalary = Math.round((base + hra + travel + special) * 100) / 100;
    const totalDeductions = Math.round((epf + pt + tds) * 100) / 100;
    const netSalary = Math.round((grossSalary - totalDeductions) * 100) / 100;

    if (netSalary < 0) {
      throw new BadRequestException('Net salary cannot be negative.');
    }

    return { grossSalary, totalDeductions, netSalary };
  }

  private generateDisbursementNumber(employeeCode: string, year: number, month: number): string {
    const mm = String(month).padStart(2, '0');
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `PAY-${year}${mm}-${employeeCode}-${rand}`;
  }

  private async resolveOptionalEmployeeId(actor: { userId: string; employeeId?: string }): Promise<string | null> {
    if (actor.employeeId) return actor.employeeId;
    const emp = await this.prisma.profileEmployee.findUnique({
      where: { userId: actor.userId },
      select: { id: true },
    });
    return emp?.id ?? null;
  }

  // ---------------------------------------------------------------------------
  // 1. HR - Salary Structure Management
  // ---------------------------------------------------------------------------

  async createSalaryStructure(dto: CreateSalaryStructureDto) {
    const employee = await this.prisma.profileEmployee.findUnique({
      where: { id: dto.employeeId },
      select: { id: true, employeeCode: true },
    });
    if (!employee) {
      throw new NotFoundException(`Employee ${dto.employeeId} not found.`);
    }

    const { grossSalary, netSalary } = this.calculateSalaryTotals(dto);
    const shouldBeActive = dto.isActive ?? true;

    return this.prisma.$transaction(async (tx) => {
      if (shouldBeActive) {
        const existingActive = await tx.salaryStructure.findFirst({
          where: { employeeId: dto.employeeId, isActive: true },
          select: { id: true },
        });

        if (existingActive) {
          if (dto.deactivatePrevious) {
            await tx.salaryStructure.updateMany({
              where: { employeeId: dto.employeeId, isActive: true },
              data: { isActive: false },
            });
          } else {
            throw new ConflictException(
              'Employee already has an active salary structure. Deactivate it or pass deactivatePrevious=true.',
            );
          }
        }
      }

      return tx.salaryStructure.create({
        data: {
          employeeId: dto.employeeId,
          baseSalary: dto.baseSalary,
          hra: dto.hra ?? 0,
          travelAllowance: dto.travelAllowance ?? 0,
          specialAllowance: dto.specialAllowance ?? 0,
          grossSalary,
          epfDeduction: dto.epfDeduction ?? 0,
          professionalTax: dto.professionalTax ?? 0,
          tdsDeduction: dto.tdsDeduction ?? 0,
          netSalary,
          currency: dto.currency ?? 'INR',
          effectiveFrom: new Date(dto.effectiveFrom),
          isActive: shouldBeActive,
        },
        include: {
          employee: {
            select: {
              id: true,
              employeeCode: true,
              jobTitle: true,
              user: { select: { fullName: true, email: true } },
            },
          },
        },
      });
    });
  }

  async listSalaryStructures(filters?: { employeeId?: string; isActive?: boolean }) {
    return this.prisma.salaryStructure.findMany({
      where: {
        ...(filters?.employeeId ? { employeeId: filters.employeeId } : {}),
        ...(filters?.isActive !== undefined ? { isActive: filters.isActive } : {}),
      },
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            jobTitle: true,
            user: { select: { fullName: true, email: true } },
          },
        },
      },
      orderBy: [{ isActive: 'desc' }, { effectiveFrom: 'desc' }],
    });
  }

  async updateSalaryStructure(id: string, dto: UpdateSalaryStructureDto) {
    const existing = await this.prisma.salaryStructure.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Salary structure ${id} not found.`);
    }

    if (dto.isActive === true && !existing.isActive) {
      const otherActive = await this.prisma.salaryStructure.findFirst({
        where: { employeeId: existing.employeeId, isActive: true, id: { not: id } },
        select: { id: true },
      });
      if (otherActive) {
        throw new ConflictException('Another active salary structure already exists for this employee.');
      }
    }

    const merged = {
      baseSalary: dto.baseSalary ?? Number(existing.baseSalary),
      hra: dto.hra ?? Number(existing.hra),
      travelAllowance: dto.travelAllowance ?? Number(existing.travelAllowance),
      specialAllowance: dto.specialAllowance ?? Number(existing.specialAllowance),
      epfDeduction: dto.epfDeduction ?? Number(existing.epfDeduction),
      professionalTax: dto.professionalTax ?? Number(existing.professionalTax),
      tdsDeduction: dto.tdsDeduction ?? Number(existing.tdsDeduction),
    };

    const { grossSalary, netSalary } = this.calculateSalaryTotals(merged);

    return this.prisma.salaryStructure.update({
      where: { id },
      data: {
        ...merged,
        grossSalary,
        netSalary,
        ...(dto.effectiveFrom ? { effectiveFrom: new Date(dto.effectiveFrom) } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
  }

  async deactivateSalaryStructure(id: string) {
    const existing = await this.prisma.salaryStructure.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Salary structure ${id} not found.`);
    }

    return this.prisma.salaryStructure.update({
      where: { id },
      data: { isActive: false },
    });
  }

  // ---------------------------------------------------------------------------
  // 2. HR - Monthly Payroll Generation
  // ---------------------------------------------------------------------------

  async generateMonthlyPayroll(dto: GeneratePayrollDto) {
    const endOfMonth = new Date(Date.UTC(dto.year, dto.month, 0, 23, 59, 59, 999));

    const activeStructures = await this.prisma.salaryStructure.findMany({
      where: {
        isActive: true,
        effectiveFrom: { lte: endOfMonth },
        ...(dto.employeeId ? { employeeId: dto.employeeId } : {}),
      },
      include: {
        employee: { select: { id: true, employeeCode: true } },
      },
    });

    if (activeStructures.length === 0) {
      throw new NotFoundException('No applicable active salary structures found for the selected period.');
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const created = [];

        for (const structure of activeStructures) {
          const existing = await tx.payrollDisbursement.findUnique({
            where: {
              employeeId_month_year: {
                employeeId: structure.employeeId,
                month: dto.month,
                year: dto.year,
              },
            },
            select: { id: true },
          });

          if (existing) {
            throw new ConflictException(
              `Payroll already exists for employee ${structure.employee.employeeCode} for ${dto.month}/${dto.year}.`,
            );
          }

          const { grossSalary, totalDeductions, netSalary } = this.calculateSalaryTotals({
            baseSalary: Number(structure.baseSalary),
            hra: Number(structure.hra),
            travelAllowance: Number(structure.travelAllowance),
            specialAllowance: Number(structure.specialAllowance),
            epfDeduction: Number(structure.epfDeduction),
            professionalTax: Number(structure.professionalTax),
            tdsDeduction: Number(structure.tdsDeduction),
          });

          const record = await tx.payrollDisbursement.create({
            data: {
              disbursementNumber: this.generateDisbursementNumber(
                structure.employee.employeeCode,
                dto.year,
                dto.month,
              ),
              employeeId: structure.employeeId,
              month: dto.month,
              year: dto.year,
              grossAmount: grossSalary,
              totalDeductions,
              netAmount: netSalary,
              status: 'DRAFT',
            },
          });

          created.push(record);
        }

        return {
          month: dto.month,
          year: dto.year,
          generatedCount: created.length,
          records: created,
        };
      });
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw new ConflictException(
          `Duplicate payroll generation detected for ${dto.month}/${dto.year}.`,
        );
      }
      throw err;
    }
  }

  // ---------------------------------------------------------------------------
  // 3. Finance - Payroll Approval & Disbursement
  // ---------------------------------------------------------------------------

  async listDisbursements(query: ListPayrollQueryDto) {
    return this.prisma.payrollDisbursement.findMany({
      where: {
        ...(query.month ? { month: query.month } : {}),
        ...(query.year ? { year: query.year } : {}),
        ...(query.status ? { status: query.status } : {}),
        ...(query.employeeId ? { employeeId: query.employeeId } : {}),
      },
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            jobTitle: true,
            user: { select: { fullName: true, email: true } },
          },
        },
        disbursedBy: {
          select: {
            id: true,
            employeeCode: true,
            user: { select: { fullName: true } },
          },
        },
      },
      orderBy: [{ year: 'desc' }, { month: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async getDisbursementById(id: string) {
    const record = await this.prisma.payrollDisbursement.findUnique({
      where: { id },
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            jobTitle: true,
            user: { select: { fullName: true, email: true } },
          },
        },
        disbursedBy: {
          select: {
            id: true,
            employeeCode: true,
            user: { select: { fullName: true } },
          },
        },
      },
    });

    if (!record) {
      throw new NotFoundException(`Payroll disbursement ${id} not found.`);
    }
    return record;
  }

  async approveDisbursement(id: string) {
    const record = await this.prisma.payrollDisbursement.findUnique({ where: { id } });
    if (!record) {
      throw new NotFoundException(`Payroll disbursement ${id} not found.`);
    }
    if (record.status !== 'DRAFT') {
      throw new BadRequestException(
        `Cannot approve payroll in status ${record.status}. Only DRAFT payrolls can be approved.`,
      );
    }

    return this.prisma.payrollDisbursement.update({
      where: { id },
      data: { status: 'APPROVED' },
    });
  }

  async disbursePayroll(
    id: string,
    dto: DisbursePayrollDto,
    actor: { userId: string; employeeId?: string },
  ) {
    const record = await this.prisma.payrollDisbursement.findUnique({ where: { id } });
    if (!record) {
      throw new NotFoundException(`Payroll disbursement ${id} not found.`);
    }
    if (record.status === 'DISBURSED') {
      throw new ConflictException('Payroll has already been disbursed.');
    }
    if (record.status !== 'APPROVED') {
      throw new BadRequestException(
        `Cannot disburse payroll in status ${record.status}. Only APPROVED payrolls can be disbursed.`,
      );
    }

    const disbursedById = await this.resolveOptionalEmployeeId(actor);

    return this.prisma.payrollDisbursement.update({
      where: { id },
      data: {
        status: 'DISBURSED',
        paymentDate: new Date(dto.paymentDate),
        paymentMethod: dto.paymentMethod as any,
        transactionRef: dto.transactionRef,
        disbursedById,
      },
    });
  }

  // ---------------------------------------------------------------------------
  // 4. Employee - Own Payroll Records
  // ---------------------------------------------------------------------------

  async getMyPayroll(actor: { userId: string; employeeId?: string }) {
    const employeeId = await this.resolveOptionalEmployeeId(actor);
    if (!employeeId) {
      throw new ForbiddenException('No employee profile linked to this account.');
    }

    return this.prisma.payrollDisbursement.findMany({
      where: { employeeId },
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
    });
  }
}
