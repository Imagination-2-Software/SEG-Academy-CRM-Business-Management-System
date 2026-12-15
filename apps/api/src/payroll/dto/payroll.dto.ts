import {
  IsString,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsInt,
  Min,
  Max,
  IsDateString,
  IsEnum,
  IsNotEmpty,
} from 'class-validator';
import { Type } from 'class-transformer';

export enum PayrollStatusDto {
  DRAFT = 'DRAFT',
  APPROVED = 'APPROVED',
  DISBURSED = 'DISBURSED',
  CANCELLED = 'CANCELLED',
}

export enum PaymentMethodDto {
  CASH = 'CASH',
  UPI = 'UPI',
  BANK_TRANSFER = 'BANK_TRANSFER',
  CARD = 'CARD',
  CHEQUE = 'CHEQUE',
}

export class CreateSalaryStructureDto {
  @IsString()
  @IsNotEmpty()
  employeeId!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  baseSalary!: number;

  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  @Min(0)
  hra?: number;

  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  @Min(0)
  travelAllowance?: number;

  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  @Min(0)
  specialAllowance?: number;

  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  @Min(0)
  epfDeduction?: number;

  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  @Min(0)
  professionalTax?: number;

  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  @Min(0)
  tdsDeduction?: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsDateString()
  effectiveFrom!: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsBoolean()
  deactivatePrevious?: boolean;
}

export class UpdateSalaryStructureDto {
  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  @Min(0)
  baseSalary?: number;

  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  @Min(0)
  hra?: number;

  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  @Min(0)
  travelAllowance?: number;

  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  @Min(0)
  specialAllowance?: number;

  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  @Min(0)
  epfDeduction?: number;

  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  @Min(0)
  professionalTax?: number;

  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  @Min(0)
  tdsDeduction?: number;

  @IsOptional()
  @IsDateString()
  effectiveFrom?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class GeneratePayrollDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month!: number;

  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  year!: number;

  @IsOptional()
  @IsString()
  employeeId?: string;
}

export class DisbursePayrollDto {
  @IsDateString()
  paymentDate!: string;

  @IsEnum(PaymentMethodDto)
  paymentMethod!: PaymentMethodDto;

  @IsString()
  @IsNotEmpty()
  transactionRef!: string;
}

export class ListPayrollQueryDto {
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  month?: number;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(2000)
  @Max(2100)
  year?: number;

  @IsOptional()
  @IsEnum(PayrollStatusDto)
  status?: PayrollStatusDto;

  @IsOptional()
  @IsString()
  employeeId?: string;
}
