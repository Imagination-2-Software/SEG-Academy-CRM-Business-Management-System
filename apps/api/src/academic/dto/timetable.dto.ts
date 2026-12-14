import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';

export enum DayOfWeekDto {
  MONDAY = 'MONDAY',
  TUESDAY = 'TUESDAY',
  WEDNESDAY = 'WEDNESDAY',
  THURSDAY = 'THURSDAY',
  FRIDAY = 'FRIDAY',
  SATURDAY = 'SATURDAY',
  SUNDAY = 'SUNDAY',
}

export enum SessionTypeDto {
  THEORY = 'THEORY',
  PRACTICUM_LAB = 'PRACTICUM_LAB',
  SEMINAR = 'SEMINAR',
  MENTORING = 'MENTORING',
}

export enum DeliveryModeDto {
  ONLINE = 'ONLINE',
  OFFLINE = 'OFFLINE',
}

export class CreateClassScheduleDto {
  @IsString()
  @IsNotEmpty()
  batchId!: string;

  @IsString()
  @IsNotEmpty()
  courseId!: string;

  @IsOptional()
  @IsString()
  instructorId?: string;

  @IsEnum(DayOfWeekDto)
  dayOfWeek!: DayOfWeekDto;

  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'startTime must be in HH:mm format' })
  startTime!: string;

  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'endTime must be in HH:mm format' })
  endTime!: string;

  @IsString()
  @IsNotEmpty()
  roomNumber!: string;

  @IsOptional()
  @IsString()
  building?: string;

  @IsOptional()
  @IsEnum(SessionTypeDto)
  sessionType?: SessionTypeDto;

  @IsOptional()
  @IsEnum(DeliveryModeDto)
  deliveryMode?: DeliveryModeDto;

  @IsOptional()
  @IsString()
  meetingUrl?: string;
}

export class UpdateClassScheduleDto {
  @IsOptional()
  @IsString()
  instructorId?: string;

  @IsOptional()
  @IsEnum(DayOfWeekDto)
  dayOfWeek?: DayOfWeekDto;

  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'startTime must be in HH:mm format' })
  startTime?: string;

  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'endTime must be in HH:mm format' })
  endTime?: string;

  @IsOptional()
  @IsString()
  roomNumber?: string;

  @IsOptional()
  @IsString()
  building?: string;

  @IsOptional()
  @IsEnum(SessionTypeDto)
  sessionType?: SessionTypeDto;

  @IsOptional()
  @IsEnum(DeliveryModeDto)
  deliveryMode?: DeliveryModeDto;

  @IsOptional()
  @IsString()
  meetingUrl?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
