import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
  Min,
} from 'class-validator';
import { UserStatus } from '../../../../../../generated/prisma/enums';

export class CustomerFiltersDto {
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;

  @IsOptional()
  @IsBoolean()
  isEmailVerified?: boolean;
}

export class customerListDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageNo: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageLimit: number = 10;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @Transform(({ value }) => {
    try {
      const parsed = typeof value === 'string' ? JSON.parse(value) : value;

      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return value;
      }

      return plainToInstance(CustomerFiltersDto, parsed);
    } catch {
      return value;
    }
  })
  @IsObject()
  @ValidateNested()
  filters?: CustomerFiltersDto;
}
