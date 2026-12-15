import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import {
  Public,
  Roles,
  CurrentUser,
  AuthenticatedUser,
} from '../auth/decorators/auth.decorators';
import { HrAccountRequestsService } from './hr-account-requests.service';
import { RequestHrAccountDto, RejectHrAccountDto } from './dto/hr-account-request.dto';

@ApiTags('HR Account Requests')
@Controller('hr/account-requests')
export class HrAccountRequestsController {
  constructor(private readonly service: HrAccountRequestsService) {}

  @Public()
  @Post()
  @ApiOperation({ summary: 'Submit an HR account request (starts as PENDING)' })
  async submitRequest(@Body() dto: RequestHrAccountDto) {
    return this.service.submitRequest(dto);
  }

  @ApiBearerAuth('bearer-jwt')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get()
  @ApiOperation({ summary: 'List pending HR account requests (ADMIN / FOUNDER_SUPER_ADMIN only)' })
  async listPendingRequests() {
    return this.service.listPendingRequests();
  }

  @ApiBearerAuth('bearer-jwt')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Patch(':employeeId/approve')
  @ApiOperation({ summary: 'Approve a pending HR account request' })
  async approveRequest(
    @Param('employeeId') employeeId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.approveRequest(employeeId, user.userId);
  }

  @ApiBearerAuth('bearer-jwt')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Patch(':employeeId/reject')
  @ApiOperation({ summary: 'Reject a pending HR account request' })
  async rejectRequest(
    @Param('employeeId') employeeId: string,
    @Body() dto: RejectHrAccountDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.rejectRequest(employeeId, dto, user.userId);
  }
}
