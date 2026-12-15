import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PasswordService } from '../auth/password.service';
import { AuthenticatedUser } from '../auth/decorators/auth.decorators';
import {
  CreateDepartmentDto,
  UpdateDepartmentDto,
  CreateTeamDto,
  UpdateTeamDto,
  CreateEmployeeDto,
  UpdateEmployeeDto,
  UpdateEmployeeStatusDto,
  ApproveEmployeeDto,
  RejectEmployeeDto,
  QueryEmployeesDto,
} from './dto';
import {
  AccountStatus,
  EmployeeApprovalStatus,
  EmploymentType,
  InternshipStatus,
  Prisma,
} from '@seg/database';

const EMPLOYEE_INVITATION_TTL_HOURS = 72;

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

@Injectable()
export class OrganizationService {
  private readonly logger = new Logger(OrganizationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly passwordService: PasswordService,
  ) {}

  // ==========================================
  // DEPARTMENTS
  // ==========================================

  async getDepartments() {
    const departments = await this.prisma.department.findMany({
      include: {
        _count: {
          select: {
            employees: true,
            teams: true,
          },
        },
        teams: {
          include: {
            _count: {
              select: {
                employees: true,
              },
            },
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    return departments.map((d) => ({
      id: d.id,
      name: d.name,
      code: d.code,
      description: d.description,
      employeeCount: d._count.employees,
      teamCount: d._count.teams,
      teams: d.teams.map((t) => ({
        id: t.id,
        name: t.name,
        code: t.code,
        description: t.description,
        departmentId: t.departmentId,
        employeeCount: t._count.employees,
      })),
      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
    }));
  }

  async getDepartmentById(id: string) {
    const department = await this.prisma.department.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            employees: true,
            teams: true,
          },
        },
        teams: {
          include: {
            _count: {
              select: {
                employees: true,
              },
            },
          },
        },
        employees: {
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                email: true,
                status: true,
              },
            },
          },
        },
      },
    });

    if (!department) {
      throw new NotFoundException(`Department with ID '${id}' not found.`);
    }

    return {
      id: department.id,
      name: department.name,
      code: department.code,
      description: department.description,
      employeeCount: department._count.employees,
      teamCount: department._count.teams,
      teams: department.teams.map((t) => ({
        id: t.id,
        name: t.name,
        code: t.code,
        description: t.description,
        departmentId: t.departmentId,
        employeeCount: t._count.employees,
      })),
      employees: department.employees.map((e) => ({
        id: e.id,
        employeeCode: e.employeeCode,
        jobTitle: e.jobTitle,
        employmentType: e.employmentType,
        fullName: e.user.fullName,
        email: e.user.email,
        status: e.user.status,
      })),
      createdAt: department.createdAt,
      updatedAt: department.updatedAt,
    };
  }

  async createDepartment(
    dto: CreateDepartmentDto,
    actor?: AuthenticatedUser,
    clientMeta?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.department.findFirst({
      where: {
        OR: [{ name: dto.name }, { code: dto.code.toUpperCase() }],
      },
    });

    if (existing) {
      if (existing.name.toLowerCase() === dto.name.toLowerCase()) {
        throw new ConflictException(`Department with name '${dto.name}' already exists.`);
      }
      throw new ConflictException(`Department with code '${dto.code}' already exists.`);
    }

    const department = await this.prisma.department.create({
      data: {
        name: dto.name.trim(),
        code: dto.code.trim().toUpperCase(),
        description: dto.description?.trim(),
      },
    });

    if (actor) {
      await this.auditService.log({
        actorUserId: actor.userId,
        action: 'DEPARTMENT_CREATE',
        resource: 'departments',
        resourceId: department.id,
        payload: { name: department.name, code: department.code },
        ipAddress: clientMeta?.ipAddress,
        userAgent: clientMeta?.userAgent,
      });
    }

    return department;
  }

  // ==========================================
  // TEAMS
  // ==========================================

  async getTeams(departmentId?: string) {
    const where: Prisma.TeamWhereInput = {};
    if (departmentId) {
      where.departmentId = departmentId;
    }

    const teams = await this.prisma.team.findMany({
      where,
      include: {
        department: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        _count: {
          select: {
            employees: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    return teams.map((t) => ({
      id: t.id,
      name: t.name,
      code: t.code,
      description: t.description,
      departmentId: t.departmentId,
      department: t.department,
      employeeCount: t._count.employees,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    }));
  }

  async getTeamById(id: string) {
    const team = await this.prisma.team.findUnique({
      where: { id },
      include: {
        department: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        _count: {
          select: {
            employees: true,
          },
        },
        employees: {
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                email: true,
                status: true,
              },
            },
          },
        },
      },
    });

    if (!team) {
      throw new NotFoundException(`Team with ID '${id}' not found.`);
    }

    return {
      id: team.id,
      name: team.name,
      code: team.code,
      description: team.description,
      departmentId: team.departmentId,
      department: team.department,
      employeeCount: team._count.employees,
      employees: team.employees.map((e) => ({
        id: e.id,
        employeeCode: e.employeeCode,
        jobTitle: e.jobTitle,
        employmentType: e.employmentType,
        fullName: e.user.fullName,
        email: e.user.email,
        status: e.user.status,
      })),
      createdAt: team.createdAt,
      updatedAt: team.updatedAt,
    };
  }

  async createTeam(
    dto: CreateTeamDto,
    actor?: AuthenticatedUser,
    clientMeta?: { ipAddress?: string; userAgent?: string },
  ) {
    const department = await this.prisma.department.findUnique({
      where: { id: dto.departmentId },
    });
    if (!department) {
      throw new BadRequestException(`Department with ID '${dto.departmentId}' does not exist.`);
    }

    const existingCode = await this.prisma.team.findUnique({
      where: { code: dto.code.toUpperCase() },
    });
    if (existingCode) {
      throw new ConflictException(`Team with code '${dto.code}' already exists.`);
    }

    const existingName = await this.prisma.team.findUnique({
      where: {
        departmentId_name: {
          departmentId: dto.departmentId,
          name: dto.name.trim(),
        },
      },
    });
    if (existingName) {
      throw new ConflictException(
        `A team named '${dto.name}' already exists in department '${department.name}'.`,
      );
    }

    const team = await this.prisma.team.create({
      data: {
        name: dto.name.trim(),
        code: dto.code.trim().toUpperCase(),
        departmentId: dto.departmentId,
        description: dto.description?.trim(),
      },
      include: {
        department: {
          select: { id: true, name: true, code: true },
        },
      },
    });

    if (actor) {
      await this.auditService.log({
        actorUserId: actor.userId,
        action: 'TEAM_CREATE',
        resource: 'teams',
        resourceId: team.id,
        payload: { name: team.name, code: team.code, departmentId: team.departmentId },
        ipAddress: clientMeta?.ipAddress,
        userAgent: clientMeta?.userAgent,
      });
    }

    return team;
  }

  // ==========================================
  // EMPLOYEES & INTERNS
  // ==========================================

  async getEmployees(query: QueryEmployeesDto): Promise<PaginatedResult<any>> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const where: Prisma.ProfileEmployeeWhereInput = {};

    if (query.departmentId) {
      where.departmentId = query.departmentId;
    }
    if (query.teamId) {
      where.teamId = query.teamId;
    }
    if (query.employmentType) {
      where.employmentType = query.employmentType;
    }
    if (query.status) {
      where.user = { status: query.status };
    }
    if (query.approvalStatus) {
      where.approvalStatus = query.approvalStatus;
    }

    if (query.search && query.search.trim()) {
      const s = query.search.trim();
      where.OR = [
        { employeeCode: { contains: s, mode: 'insensitive' } },
        { jobTitle: { contains: s, mode: 'insensitive' } },
        { user: { fullName: { contains: s, mode: 'insensitive' } } },
        { user: { email: { contains: s, mode: 'insensitive' } } },
      ];
    }

    const [total, records] = await Promise.all([
      this.prisma.profileEmployee.count({ where }),
      this.prisma.profileEmployee.findMany({
        where,
        skip,
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              fullName: true,
              phoneNumber: true,
              status: true,
              avatarUrl: true,
              role: {
                select: {
                  id: true,
                  code: true,
                  name: true,
                },
              },
            },
          },
          department: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
          team: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
          manager: {
            select: {
              id: true,
              employeeCode: true,
              jobTitle: true,
              user: {
                select: {
                  fullName: true,
                  email: true,
                },
              },
            },
          },
          approvedBy: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
          internProfile: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const data = records.map((emp) => ({
      id: emp.id,
      userId: emp.userId,
      employeeCode: emp.employeeCode,
      fullName: emp.user.fullName,
      email: emp.user.email,
      phoneNumber: emp.user.phoneNumber,
      jobTitle: emp.jobTitle,
      employmentType: emp.employmentType,
      status: emp.user.status,
      approvalStatus: emp.approvalStatus,
      approvedById: emp.approvedById,
      approvedBy: emp.approvedBy,
      approvedAt: emp.approvedAt,
      rejectionReason: emp.rejectionReason,
      invitedAt: emp.invitedAt,
      activatedAt: emp.activatedAt,
      avatarUrl: emp.user.avatarUrl,
      role: emp.user.role,
      departmentId: emp.departmentId,
      department: emp.department,
      teamId: emp.teamId,
      team: emp.team,
      managerId: emp.managerId,
      manager: emp.manager
        ? {
            id: emp.manager.id,
            employeeCode: emp.manager.employeeCode,
            fullName: emp.manager.user.fullName,
            jobTitle: emp.manager.jobTitle,
          }
        : null,
      joinDate: emp.joinDate,
      exitDate: emp.exitDate,
      internDetails: emp.internProfile,
      createdAt: emp.createdAt,
      updatedAt: emp.updatedAt,
    }));

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  async getEmployeeById(id: string) {
    const emp = await this.prisma.profileEmployee.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            fullName: true,
            phoneNumber: true,
            status: true,
            avatarUrl: true,
            lastLoginAt: true,
            createdAt: true,
            role: {
              select: {
                id: true,
                code: true,
                name: true,
                permissions: {
                  include: {
                    permission: true,
                  },
                },
              },
            },
          },
        },
        department: true,
        team: true,
        manager: {
          include: {
            user: {
              select: {
                fullName: true,
                email: true,
              },
            },
          },
        },
        directReports: {
          include: {
            user: {
              select: {
                fullName: true,
                email: true,
              },
            },
          },
        },
        internProfile: {
          include: {
            mentor: {
              include: {
                user: {
                  select: {
                    fullName: true,
                    email: true,
                  },
                },
              },
            },
          },
        },
        approvedBy: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        invitationTokens: {
          where: {
            usedAt: null,
            revokedAt: null,
            expiresAt: { gt: new Date() },
          },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            id: true,
            expiresAt: true,
            createdAt: true,
          },
        },
      },
    });

    if (!emp) {
      throw new NotFoundException(`Employee with ID '${id}' not found.`);
    }

    const activeInvitation =
      Array.isArray(emp.invitationTokens) && emp.invitationTokens.length > 0
        ? emp.invitationTokens[0]
        : null;

    return {
      id: emp.id,
      userId: emp.userId,
      employeeCode: emp.employeeCode,
      fullName: emp.user.fullName,
      email: emp.user.email,
      phoneNumber: emp.user.phoneNumber,
      jobTitle: emp.jobTitle,
      employmentType: emp.employmentType,
      status: emp.user.status,
      approvalStatus: emp.approvalStatus,
      approvedById: emp.approvedById,
      approvedBy: emp.approvedBy || null,
      approvedAt: emp.approvedAt,
      rejectionReason: emp.rejectionReason,
      invitedAt: emp.invitedAt,
      activatedAt: emp.activatedAt,
      activeInvitationExpiresAt: activeInvitation?.expiresAt || null,
      avatarUrl: emp.user.avatarUrl,
      lastLoginAt: emp.user.lastLoginAt,
      role: {
        id: emp.user.role.id,
        code: emp.user.role.code,
        name: emp.user.role.name,
      },
      departmentId: emp.departmentId,
      department: emp.department,
      teamId: emp.teamId,
      team: emp.team,
      managerId: emp.managerId,
      manager: emp.manager
        ? {
            id: emp.manager.id,
            employeeCode: emp.manager.employeeCode,
            fullName: emp.manager.user.fullName,
            jobTitle: emp.manager.jobTitle,
          }
        : null,
      directReports: (emp.directReports || []).map((dr) => ({
        id: dr.id,
        employeeCode: dr.employeeCode,
        fullName: dr.user.fullName,
        jobTitle: dr.jobTitle,
      })),
      internDetails: emp.internProfile
        ? {
            id: emp.internProfile.id,
            status: emp.internProfile.status,
            startDate: emp.internProfile.startDate,
            endDate: emp.internProfile.endDate,
            collegeName: emp.internProfile.collegeName,
            academicDegree: emp.internProfile.academicDegree,
            mentor: emp.internProfile.mentor
              ? {
                  id: emp.internProfile.mentor.id,
                  employeeCode: emp.internProfile.mentor.employeeCode,
                  fullName: emp.internProfile.mentor.user.fullName,
                }
              : null,
          }
        : null,
      joinDate: emp.joinDate,
      exitDate: emp.exitDate,
      createdAt: emp.createdAt,
      updatedAt: emp.updatedAt,
    };
  }

  private assertCanApproveOrReject(actor?: AuthenticatedUser): void {
    const roles = actor?.roles || [];
    if (
      !roles.includes('FOUNDER_SUPER_ADMIN') &&
      !roles.includes('ADMIN')
    ) {
      throw new ForbiddenException(
        'Only Founder / Super Admin or System Administrator can approve, reject, or manage employee account status.',
      );
    }
  }

  private assertRoleAssignmentAllowed(
    targetRoleCode: string,
    actor?: AuthenticatedUser,
  ): void {
    if (!actor) return;
    const actorRoles = actor.roles || [];
    const normalizedTarget = targetRoleCode.toUpperCase();

    if (normalizedTarget === 'STUDENT') {
      throw new BadRequestException(
        'Internal employees cannot be assigned the external STUDENT role.',
      );
    }

    if (
      normalizedTarget === 'FOUNDER_SUPER_ADMIN' &&
      !actorRoles.includes('FOUNDER_SUPER_ADMIN')
    ) {
      throw new ForbiddenException(
        'Privilege escalation blocked: only FOUNDER_SUPER_ADMIN may assign FOUNDER_SUPER_ADMIN.',
      );
    }

    if (
      normalizedTarget === 'ADMIN' &&
      !actorRoles.includes('FOUNDER_SUPER_ADMIN') &&
      !actorRoles.includes('ADMIN')
    ) {
      throw new ForbiddenException(
        'Privilege escalation blocked: HR Manager cannot assign ADMIN or Founder roles.',
      );
    }
  }

  private async issueEmployeeInvitationTokenTx(
    tx: Prisma.TransactionClient,
    employeeId: string,
    userId: string,
    createdById?: string,
  ): Promise<{ rawToken: string; expiresAt: Date }> {
    // Serialize concurrent invitation issuances per employee row when running against PostgreSQL
    if (typeof (tx as any).$queryRaw === 'function') {
      await (tx as any).$queryRaw`SELECT "id" FROM public."employees" WHERE "id" = ${employeeId} FOR UPDATE`;
    }

    const now = new Date();
    // Revoke ALL prior unused tokens (both active and expired-unused) before issuing replacement
    await tx.employeeInvitationToken.updateMany({
      where: {
        employeeId,
        usedAt: null,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    });

    const rawToken = this.passwordService.generateRandomToken(32);
    const tokenHash = this.passwordService.hashToken(rawToken);
    const expiresAt = new Date(
      now.getTime() + EMPLOYEE_INVITATION_TTL_HOURS * 60 * 60 * 1000,
    );

    try {
      await tx.employeeInvitationToken.create({
        data: {
          employeeId,
          userId,
          tokenHash,
          createdById: createdById || null,
          expiresAt,
        },
      });
    } catch (error: any) {
      if (
        error?.code === 'P2002' ||
        error?.meta?.constraint?.includes?.('one_active_per_employee') ||
        error?.message?.includes?.(
          'employee_invitation_tokens_one_active_per_employee_key',
        )
      ) {
        throw new ConflictException(
          'Another invitation update is already in progress for this employee. Please retry.',
        );
      }
      throw error;
    }

    return { rawToken, expiresAt };
  }

  async createEmployee(
    dto: CreateEmployeeDto,
    actor?: AuthenticatedUser,
    clientMeta?: { ipAddress?: string; userAgent?: string },
  ) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const employeeCode = dto.employeeCode?.trim()
      ? dto.employeeCode.trim().toUpperCase()
      : `EMP-${new Date().getFullYear()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    // 1. Uniqueness checks
    const existingUser = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existingUser) {
      throw new ConflictException(`User with email '${dto.email}' already exists.`);
    }

    const existingCode = await this.prisma.profileEmployee.findUnique({
      where: { employeeCode },
    });
    if (existingCode) {
      throw new ConflictException(`Employee code '${employeeCode}' is already in use.`);
    }

    // 2. Validate department, team, manager & mentor if provided
    if (dto.departmentId) {
      const deptExists = await this.prisma.department.findUnique({
        where: { id: dto.departmentId },
      });
      if (!deptExists) {
        throw new BadRequestException(`Department '${dto.departmentId}' not found.`);
      }
    }

    if (dto.teamId) {
      const teamExists = await this.prisma.team.findUnique({
        where: { id: dto.teamId },
      });
      if (!teamExists) {
        throw new BadRequestException(`Team '${dto.teamId}' not found.`);
      }
      if (dto.departmentId && teamExists.departmentId !== dto.departmentId) {
        throw new BadRequestException(
          `Team '${dto.teamId}' does not belong to the selected department.`,
        );
      }
    }

    if (dto.managerId) {
      const mgrExists = await this.prisma.profileEmployee.findUnique({
        where: { id: dto.managerId },
      });
      if (!mgrExists) {
        throw new BadRequestException(`Manager employee '${dto.managerId}' not found.`);
      }
    }

    if (dto.mentorId) {
      const mentorExists = await this.prisma.profileEmployee.findUnique({
        where: { id: dto.mentorId },
      });
      if (!mentorExists) {
        throw new BadRequestException(`Mentor employee '${dto.mentorId}' not found.`);
      }
    }

    // 3. Resolve & authorize Role assignment
    let role = null;
    if (dto.roleCode) {
      this.assertRoleAssignmentAllowed(dto.roleCode, actor);
      role = await this.prisma.role.findFirst({
        where: {
          OR: [{ code: dto.roleCode.toUpperCase() }, { id: dto.roleCode }],
        },
      });
      if (role) {
        this.assertRoleAssignmentAllowed(role.code, actor);
      }
    }

    if (!role) {
      role = await this.prisma.role.findUnique({
        where: { code: 'EMPLOYEE_INTERN' },
      });
    }

    if (!role) {
      role = await this.prisma.role.findFirst();
      if (!role) {
        throw new BadRequestException('No valid system role found to assign to employee.');
      }
    }

    this.assertRoleAssignmentAllowed(role.code, actor);

    // 4. Generate unusable random placeholder Argon2id hash until employee activates account
    const placeholderSecret = this.passwordService.generateRandomToken(32);
    const passwordHash = await this.passwordService.hashPassword(placeholderSecret);
    const now = new Date();

    // 5. Atomic Prisma Transaction: User (INVITED) + ProfileEmployee (PENDING_APPROVAL) + InternDetails + Invitation Token
    const { created, invitation } = await this.prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          email: normalizedEmail,
          fullName: dto.fullName.trim(),
          phoneNumber: dto.phoneNumber?.trim() || null,
          roleId: role.id,
          status: AccountStatus.INVITED,
          passwordHash,
        },
        include: {
          role: true,
        },
      });

      const createdProfile = await tx.profileEmployee.create({
        data: {
          userId: createdUser.id,
          employeeCode,
          jobTitle: dto.jobTitle.trim(),
          employmentType: dto.employmentType,
          departmentId: dto.departmentId || null,
          teamId: dto.teamId || null,
          managerId: dto.managerId || null,
          joinDate: new Date(dto.joinDate),
          approvalStatus: EmployeeApprovalStatus.PENDING_APPROVAL,
          invitedAt: now,
        },
        include: {
          department: true,
          team: true,
        },
      });

      let internRecord = null;
      if (dto.employmentType === EmploymentType.INTERN) {
        internRecord = await tx.internDetails.create({
          data: {
            employeeId: createdProfile.id,
            mentorId: dto.mentorId || null,
            status: InternshipStatus.ACTIVE,
            startDate: new Date(dto.joinDate),
            endDate: dto.endDate
              ? new Date(dto.endDate)
              : new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
            collegeName: dto.collegeName?.trim() || null,
            academicDegree: dto.academicDegree?.trim() || null,
          },
        });
      }

      const tokenResult = await this.issueEmployeeInvitationTokenTx(
        tx,
        createdProfile.id,
        createdUser.id,
        actor?.userId,
      );

      return {
        created: {
          id: createdProfile.id,
          userId: createdUser.id,
          employeeCode: createdProfile.employeeCode,
          fullName: createdUser.fullName,
          email: createdUser.email,
          phoneNumber: createdUser.phoneNumber,
          jobTitle: createdProfile.jobTitle,
          employmentType: createdProfile.employmentType,
          status: createdUser.status,
          approvalStatus: createdProfile.approvalStatus,
          invitedAt: createdProfile.invitedAt,
          role: createdUser.role,
          department: createdProfile.department,
          team: createdProfile.team,
          internDetails: internRecord,
          joinDate: createdProfile.joinDate,
          createdAt: createdProfile.createdAt,
        },
        invitation: tokenResult,
      };
    });

    if (actor) {
      await this.auditService.log({
        actorUserId: actor.userId,
        action: 'EMPLOYEE_CREATE',
        resource: 'employees',
        resourceId: created.id,
        payload: {
          employeeCode: created.employeeCode,
          email: created.email,
          employmentType: created.employmentType,
          roleCode: created.role.code,
          status: created.status,
          approvalStatus: created.approvalStatus,
          invitationExpiresAt: invitation.expiresAt.toISOString(),
        },
        ipAddress: clientMeta?.ipAddress,
        userAgent: clientMeta?.userAgent,
      });
    }

    const isProduction = process.env.NODE_ENV === 'production';

    return {
      ...created,
      invitation: {
        expiresAt: invitation.expiresAt,
        ...(isProduction
          ? {}
          : {
              invitationToken: invitation.rawToken,
              activationPath: `/activate-employee?token=${invitation.rawToken}`,
            }),
      },
    };
  }

  async resendInvitation(
    id: string,
    actor?: AuthenticatedUser,
    clientMeta?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.profileEmployee.findUnique({
      where: { id },
      include: { user: true },
    });

    if (!existing) {
      throw new NotFoundException(`Employee with ID '${id}' not found.`);
    }

    if (existing.user.status !== AccountStatus.INVITED) {
      throw new BadRequestException(
        `Cannot resend invitation when employee account status is '${existing.user.status}'.`,
      );
    }

    if (existing.approvalStatus === EmployeeApprovalStatus.REJECTED) {
      throw new BadRequestException('Cannot invite a rejected employee onboarding record.');
    }

    const now = new Date();
    const invitation = await this.prisma.$transaction(async (tx) => {
      const issued = await this.issueEmployeeInvitationTokenTx(
        tx,
        existing.id,
        existing.userId,
        actor?.userId,
      );
      const updated = await tx.profileEmployee.updateMany({
        where: {
          id: existing.id,
          activatedAt: null,
          approvalStatus: { not: EmployeeApprovalStatus.REJECTED },
        },
        data: { invitedAt: now },
      });
      if (updated.count !== 1) {
        throw new ConflictException(
          'Employee invitation eligibility changed concurrently; resend aborted.',
        );
      }
      return issued;
    });

    await this.auditService.log({
      actorUserId: actor?.userId,
      action: 'EMPLOYEE_INVITATION_RESENT',
      resource: 'employees',
      resourceId: existing.id,
      payload: {
        employeeCode: existing.employeeCode,
        email: existing.user.email,
        invitationExpiresAt: invitation.expiresAt.toISOString(),
      },
      ipAddress: clientMeta?.ipAddress,
      userAgent: clientMeta?.userAgent,
    });

    const isProduction = process.env.NODE_ENV === 'production';

    return {
      success: true,
      employeeId: existing.id,
      email: existing.user.email,
      expiresAt: invitation.expiresAt,
      message: `Single-use invitation regenerated for ${existing.user.email}.`,
      ...(isProduction
        ? {}
        : {
            invitationToken: invitation.rawToken,
            activationPath: `/activate-employee?token=${invitation.rawToken}`,
          }),
    };
  }

  async approveEmployee(
    id: string,
    dto: ApproveEmployeeDto,
    actor?: AuthenticatedUser,
    clientMeta?: { ipAddress?: string; userAgent?: string },
  ) {
    this.assertCanApproveOrReject(actor);

    const existing = await this.prisma.profileEmployee.findUnique({
      where: { id },
      include: { user: true },
    });

    if (!existing) {
      throw new NotFoundException(`Employee with ID '${id}' not found.`);
    }

    if (actor && existing.userId === actor.userId) {
      throw new ForbiddenException('Self-approval is prohibited.');
    }

    if (
      existing.approvalStatus === EmployeeApprovalStatus.APPROVED &&
      existing.user.status === AccountStatus.ACTIVE
    ) {
      throw new ConflictException('Employee onboarding is already approved and active.');
    }

    if (existing.approvalStatus === EmployeeApprovalStatus.REJECTED) {
      throw new BadRequestException(
        'Rejected employee onboarding records cannot be directly approved.',
      );
    }

    if (existing.user.status === AccountStatus.INVITED || !existing.activatedAt) {
      throw new BadRequestException(
        'Employee must activate their account and set a password before approval.',
      );
    }

    const approvedAt = new Date();
    await this.prisma.$transaction(async (tx) => {
      const empUpdate = await tx.profileEmployee.updateMany({
        where: {
          id: existing.id,
          approvalStatus: EmployeeApprovalStatus.PENDING_APPROVAL,
          activatedAt: { not: null },
        },
        data: {
          approvalStatus: EmployeeApprovalStatus.APPROVED,
          approvedById: actor?.userId || null,
          approvedAt,
          rejectionReason: null,
        },
      });
      if (empUpdate.count !== 1) {
        throw new ConflictException(
          'Employee approval state changed concurrently or is no longer pending approval.',
        );
      }

      const userUpdate = await tx.user.updateMany({
        where: {
          id: existing.userId,
          status: { notIn: [AccountStatus.INVITED, AccountStatus.REJECTED] },
        },
        data: {
          status: AccountStatus.ACTIVE,
        },
      });
      if (userUpdate.count !== 1) {
        throw new ConflictException(
          'Linked user account state changed concurrently; approval aborted.',
        );
      }
    });

    await this.auditService.log({
      actorUserId: actor?.userId,
      action: 'EMPLOYEE_APPROVED',
      resource: 'employees',
      resourceId: existing.id,
      payload: {
        employeeCode: existing.employeeCode,
        email: existing.user.email,
        approvalStatus: EmployeeApprovalStatus.APPROVED,
        approvedAt: approvedAt.toISOString(),
        notes: dto.notes?.trim() || null,
      },
      ipAddress: clientMeta?.ipAddress,
      userAgent: clientMeta?.userAgent,
    });

    return this.getEmployeeById(existing.id);
  }

  async rejectEmployee(
    id: string,
    dto: RejectEmployeeDto,
    actor?: AuthenticatedUser,
    clientMeta?: { ipAddress?: string; userAgent?: string },
  ) {
    this.assertCanApproveOrReject(actor);

    const reason = dto.reason?.trim();
    if (!reason) {
      throw new BadRequestException('Rejection reason is required.');
    }

    const existing = await this.prisma.profileEmployee.findUnique({
      where: { id },
      include: { user: true },
    });

    if (!existing) {
      throw new NotFoundException(`Employee with ID '${id}' not found.`);
    }

    if (actor && existing.userId === actor.userId) {
      throw new ForbiddenException('Self-rejection is prohibited.');
    }

    if (existing.approvalStatus === EmployeeApprovalStatus.REJECTED) {
      throw new BadRequestException('Employee onboarding record is already rejected.');
    }

    const rejectedAt = new Date();
    await this.prisma.$transaction(async (tx) => {
      const empUpdate = await tx.profileEmployee.updateMany({
        where: {
          id: existing.id,
          approvalStatus: existing.approvalStatus,
        },
        data: {
          approvalStatus: EmployeeApprovalStatus.REJECTED,
          approvedById: actor?.userId || null,
          approvedAt: rejectedAt,
          rejectionReason: reason,
        },
      });
      if (empUpdate.count !== 1) {
        throw new ConflictException(
          'Employee onboarding state changed concurrently; rejection could not be completed.',
        );
      }

      await tx.user.update({
        where: { id: existing.userId },
        data: {
          status: AccountStatus.REJECTED,
        },
      });

      await tx.refreshToken.updateMany({
        where: { userId: existing.userId, isRevoked: false },
        data: { isRevoked: true },
      });

      await tx.employeeInvitationToken.updateMany({
        where: { employeeId: existing.id, usedAt: null, revokedAt: null },
        data: { revokedAt: rejectedAt },
      });
    });

    await this.auditService.log({
      actorUserId: actor?.userId,
      action: 'EMPLOYEE_REJECTED',
      resource: 'employees',
      resourceId: existing.id,
      payload: {
        employeeCode: existing.employeeCode,
        email: existing.user.email,
        approvalStatus: EmployeeApprovalStatus.REJECTED,
        rejectedAt: rejectedAt.toISOString(),
        reason,
      },
      ipAddress: clientMeta?.ipAddress,
      userAgent: clientMeta?.userAgent,
    });

    return this.getEmployeeById(existing.id);
  }

  async updateEmployee(
    id: string,
    dto: UpdateEmployeeDto,
    actor?: AuthenticatedUser,
    clientMeta?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.profileEmployee.findUnique({
      where: { id },
      include: { user: true },
    });

    if (!existing) {
      throw new NotFoundException(`Employee with ID '${id}' not found.`);
    }

    if (dto.departmentId) {
      const dept = await this.prisma.department.findUnique({
        where: { id: dto.departmentId },
      });
      if (!dept) throw new BadRequestException(`Department '${dto.departmentId}' not found.`);
    }

    if (dto.teamId) {
      const team = await this.prisma.team.findUnique({
        where: { id: dto.teamId },
      });
      if (!team) throw new BadRequestException(`Team '${dto.teamId}' not found.`);
    }

    if (dto.managerId) {
      if (dto.managerId === id) {
        throw new BadRequestException('An employee cannot be their own manager.');
      }
      const mgr = await this.prisma.profileEmployee.findUnique({
        where: { id: dto.managerId },
      });
      if (!mgr) throw new BadRequestException(`Manager '${dto.managerId}' not found.`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.fullName || dto.phoneNumber !== undefined) {
        await tx.user.update({
          where: { id: existing.userId },
          data: {
            fullName: dto.fullName ? dto.fullName.trim() : undefined,
            phoneNumber: dto.phoneNumber !== undefined ? dto.phoneNumber : undefined,
          },
        });
      }

      return tx.profileEmployee.update({
        where: { id },
        data: {
          jobTitle: dto.jobTitle ? dto.jobTitle.trim() : undefined,
          employmentType: dto.employmentType || undefined,
          departmentId: dto.departmentId !== undefined ? dto.departmentId : undefined,
          teamId: dto.teamId !== undefined ? dto.teamId : undefined,
          managerId: dto.managerId !== undefined ? dto.managerId : undefined,
          exitDate: dto.exitDate ? new Date(dto.exitDate) : undefined,
        },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              phoneNumber: true,
              status: true,
              role: true,
            },
          },
          department: true,
          team: true,
        },
      });
    });

    if (actor) {
      await this.auditService.log({
        actorUserId: actor.userId,
        action: 'EMPLOYEE_UPDATE',
        resource: 'employees',
        resourceId: id,
        payload: dto as Record<string, unknown>,
        ipAddress: clientMeta?.ipAddress,
        userAgent: clientMeta?.userAgent,
      });
    }

    return updated;
  }

  async updateEmployeeStatus(
    id: string,
    dto: UpdateEmployeeStatusDto,
    actor?: AuthenticatedUser,
    clientMeta?: { ipAddress?: string; userAgent?: string },
  ) {
    this.assertCanApproveOrReject(actor);

    const existing = await this.prisma.profileEmployee.findUnique({
      where: { id },
      include: { user: true },
    });

    if (!existing) {
      throw new NotFoundException(`Employee with ID '${id}' not found.`);
    }

    if (
      dto.status === AccountStatus.ACTIVE &&
      existing.approvalStatus !== EmployeeApprovalStatus.APPROVED
    ) {
      throw new ForbiddenException(
        'Cannot activate employee account before Founder/Admin onboarding approval.',
      );
    }

    if (dto.status === AccountStatus.INVITED) {
      throw new BadRequestException(
        'Cannot revert an employee account manually to INVITED via status update.',
      );
    }

    const updatedUser = await this.prisma.$transaction(async (tx) => {
      const u = await tx.user.update({
        where: { id: existing.userId },
        data: { status: dto.status },
        select: {
          id: true,
          fullName: true,
          email: true,
          status: true,
        },
      });

      if (dto.status !== AccountStatus.ACTIVE) {
        await tx.refreshToken.updateMany({
          where: { userId: existing.userId, isRevoked: false },
          data: { isRevoked: true },
        });
      }

      return u;
    });

    if (actor) {
      await this.auditService.log({
        actorUserId: actor.userId,
        action: 'EMPLOYEE_STATUS_UPDATE',
        resource: 'employees',
        resourceId: id,
        payload: {
          previousStatus: existing.user.status,
          newStatus: dto.status,
          approvalStatus: existing.approvalStatus,
        },
        ipAddress: clientMeta?.ipAddress,
        userAgent: clientMeta?.userAgent,
      });
    }

    return {
      id: existing.id,
      userId: updatedUser.id,
      employeeCode: existing.employeeCode,
      status: updatedUser.status,
      approvalStatus: existing.approvalStatus,
    };
  }
}
