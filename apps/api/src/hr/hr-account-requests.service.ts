import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from '../auth/password.service';
import { RequestHrAccountDto, RejectHrAccountDto } from './dto/hr-account-request.dto';

@Injectable()
export class HrAccountRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
  ) {}

  async submitRequest(dto: RequestHrAccountDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();

    const existingUser = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });
    if (existingUser) {
      throw new ConflictException('An account or pending request with this email already exists.');
    }

    const hrRole = await this.prisma.role.findUnique({
      where: { code: 'HR_MANAGER' },
      select: { id: true },
    });
    if (!hrRole) {
      throw new NotFoundException('HR_MANAGER role is not configured.');
    }

    // Generate an unguessable placeholder hash; user sets password only after Admin approval
    const placeholderSecret = crypto.randomBytes(32).toString('hex');
    const passwordHash = await this.passwordService.hashPassword(placeholderSecret);
    const employeeCode = `HR-REQ-${Date.now().toString(36).toUpperCase()}`;

    const created = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: normalizedEmail,
          fullName: dto.fullName.trim(),
          phoneNumber: dto.phoneNumber?.trim() || null,
          passwordHash,
          roleId: hrRole.id,
          status: 'INVITED',
        },
        select: { id: true, email: true, fullName: true, status: true },
      });

      const employee = await tx.profileEmployee.create({
        data: {
          userId: user.id,
          employeeCode,
          jobTitle: 'HR Manager (Requested)',
          joinDate: new Date(),
          approvalStatus: 'PENDING_APPROVAL',
        },
        select: { id: true, employeeCode: true, approvalStatus: true, createdAt: true },
      });

      return { user, employee };
    });

    return {
      message: 'HR account request submitted and pending administrator approval.',
      requestId: created.employee.id,
      status: created.employee.approvalStatus,
    };
  }

  async listPendingRequests() {
    return this.prisma.profileEmployee.findMany({
      where: {
        approvalStatus: 'PENDING_APPROVAL',
        user: { role: { code: 'HR_MANAGER' } },
      },
      select: {
        id: true,
        employeeCode: true,
        jobTitle: true,
        approvalStatus: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            email: true,
            fullName: true,
            phoneNumber: true,
            status: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async approveRequest(employeeId: string, adminUserId: string) {
    const employee = await this.prisma.profileEmployee.findUnique({
      where: { id: employeeId },
      include: { user: { select: { id: true, email: true, role: { select: { code: true } } } } },
    });

    if (!employee) {
      throw new NotFoundException(`HR account request ${employeeId} not found.`);
    }
    if (employee.approvalStatus !== 'PENDING_APPROVAL') {
      throw new BadRequestException(`Request is already ${employee.approvalStatus}.`);
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = this.passwordService.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

    await this.prisma.$transaction(async (tx) => {
      await tx.profileEmployee.update({
        where: { id: employeeId },
        data: {
          approvalStatus: 'APPROVED',
          approvedById: adminUserId,
          approvedAt: new Date(),
        },
      });

      await tx.user.update({
        where: { id: employee.userId },
        data: { status: 'ACTIVE' },
      });

      await tx.employeeInvitationToken.create({
        data: {
          employeeId,
          userId: employee.userId,
          tokenHash,
          expiresAt,
          createdById: adminUserId,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: adminUserId,
          action: 'HR_ACCOUNT_APPROVED',
          resource: 'employees',
          resourceId: employeeId,
          payload: { approvalStatus: 'APPROVED', targetEmail: employee.user.email },
        },
      });
    });

    return {
      message: 'HR account approved. Password setup link token generated.',
      employeeId,
      activationToken: rawToken,
      expiresAt,
    };
  }

  async rejectRequest(employeeId: string, dto: RejectHrAccountDto, adminUserId: string) {
    const employee = await this.prisma.profileEmployee.findUnique({
      where: { id: employeeId },
      include: { user: { select: { id: true, email: true } } },
    });

    if (!employee) {
      throw new NotFoundException(`HR account request ${employeeId} not found.`);
    }
    if (employee.approvalStatus !== 'PENDING_APPROVAL') {
      throw new BadRequestException(`Request is already ${employee.approvalStatus}.`);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.profileEmployee.update({
        where: { id: employeeId },
        data: {
          approvalStatus: 'REJECTED',
          approvedById: adminUserId,
          approvedAt: new Date(),
          rejectionReason: dto.rejectionReason.trim(),
        },
      });

      await tx.user.update({
        where: { id: employee.userId },
        data: { status: 'SUSPENDED' },
      });

      await tx.auditLog.create({
        data: {
          userId: adminUserId,
          action: 'HR_ACCOUNT_REJECTED',
          resource: 'employees',
          resourceId: employeeId,
          payload: {
            approvalStatus: 'REJECTED',
            rejectionReason: dto.rejectionReason.trim(),
            targetEmail: employee.user.email,
          },
        },
      });
    });

    return {
      message: 'HR account request rejected.',
      employeeId,
      approvalStatus: 'REJECTED',
    };
  }
}
