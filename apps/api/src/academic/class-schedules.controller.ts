import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiParam,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ClassSchedulesService } from './class-schedules.service';
import {
  CreateClassScheduleDto,
  UpdateClassScheduleDto,
  QueryClassSchedulesDto,
} from './dto/class-schedule.dto';
import { Roles, CurrentUser, AuthenticatedUser } from '../auth';

@ApiTags('Academic Operations (Timetable & Class Schedules)')
@ApiBearerAuth('bearer-jwt')
@Controller('class-schedules')
export class ClassSchedulesController {
  constructor(private readonly classSchedulesService: ClassSchedulesService) {}

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN')
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new timetable class schedule slot' })
  @ApiResponse({ status: 201, description: 'Class schedule slot created successfully' })
  @ApiResponse({ status: 400, description: 'Validation error, invalid time range, or batch-course mismatch' })
  @ApiResponse({ status: 404, description: 'Batch, course, or trainer not found' })
  @ApiResponse({ status: 409, description: 'Schedule collision (batch, instructor, or room overlap)' })
  async create(
    @Body() dto: CreateClassScheduleDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const clientMeta = {
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
      userAgent: req.headers['user-agent'] as string | undefined,
    };
    return this.classSchedulesService.create(dto, actor, clientMeta);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'TRAINER_FACULTY')
  @Get()
  @ApiOperation({ summary: 'List and filter timetable class schedules' })
  @ApiResponse({ status: 200, description: 'Paginated timetable class schedules list' })
  async findAll(@Query() query: QueryClassSchedulesDto) {
    return this.classSchedulesService.findAll(query);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'TRAINER_FACULTY')
  @Get(':id')
  @ApiOperation({ summary: 'Get class schedule slot details by ID' })
  @ApiParam({ name: 'id', description: 'Class Schedule UUID' })
  @ApiResponse({ status: 200, description: 'Class schedule details' })
  @ApiResponse({ status: 404, description: 'Class schedule not found' })
  async findOne(@Param('id') id: string) {
    return this.classSchedulesService.findOne(id);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN', 'TRAINER_FACULTY')
  @Patch(':id')
  @ApiOperation({ summary: 'Update an existing timetable class schedule slot' })
  @ApiParam({ name: 'id', description: 'Class Schedule UUID' })
  @ApiResponse({ status: 200, description: 'Class schedule slot updated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid time bounds or batch-course mismatch' })
  @ApiResponse({ status: 403, description: 'Forbidden (Faculty can only modify their own assigned schedule)' })
  @ApiResponse({ status: 404, description: 'Class schedule not found' })
  @ApiResponse({ status: 409, description: 'Schedule collision with existing slot' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateClassScheduleDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const clientMeta = {
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
      userAgent: req.headers['user-agent'] as string | undefined,
    };
    return this.classSchedulesService.update(id, dto, actor, clientMeta);
  }

  @Roles('FOUNDER_SUPER_ADMIN', 'ADMIN')
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a timetable class schedule slot' })
  @ApiParam({ name: 'id', description: 'Class Schedule UUID' })
  @ApiResponse({ status: 200, description: 'Class schedule slot deleted successfully' })
  @ApiResponse({ status: 404, description: 'Class schedule not found' })
  async remove(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const clientMeta = {
      ipAddress: req.ip || (req.socket?.remoteAddress as string | undefined),
      userAgent: req.headers['user-agent'] as string | undefined,
    };
    return this.classSchedulesService.remove(id, actor, clientMeta);
  }
}
