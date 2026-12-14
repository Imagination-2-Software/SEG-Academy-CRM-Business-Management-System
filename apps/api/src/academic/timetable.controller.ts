import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/auth.decorators';
import { TimetableService } from './timetable.service';
import { CreateClassScheduleDto, UpdateClassScheduleDto } from './dto/timetable.dto';

@ApiTags('Academic Timetable')
@ApiBearerAuth('bearer-jwt')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN', 'TRAINER_FACULTY')
@Controller('academic/timetable')
export class TimetableController {
  constructor(private readonly timetableService: TimetableService) {}

  @Get()
  @ApiOperation({ summary: 'List class schedules (optionally filtered by batchId)' })
  async listSchedules(@Query('batchId') batchId?: string) {
    return this.timetableService.listSchedules(batchId);
  }

  @Post()
  @ApiOperation({ summary: 'Create a weekly class schedule entry' })
  async createSchedule(@Body() dto: CreateClassScheduleDto) {
    return this.timetableService.createSchedule(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a class schedule entry' })
  async updateSchedule(
    @Param('id') id: string,
    @Body() dto: UpdateClassScheduleDto,
  ) {
    return this.timetableService.updateSchedule(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a class schedule entry' })
  async deleteSchedule(@Param('id') id: string) {
    return this.timetableService.deleteSchedule(id);
  }
}
