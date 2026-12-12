import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MinLength,
  MaxLength,
  Min,
  Max,
  IsLongitude,
  IsLatitude,
} from 'class-validator';

export enum AddressType {
  HOME = 'HOME',
  WORK = 'WORK',
  OTHER = 'OTHER',
}

export class AddAddressDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^\+[1-9]\d{0,2}$/, {
    message: 'Invalid country calling code',
  })
  countryCode: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{4,14}$/, {
    message: 'Invalid mobile number',
  })
  mobileNumber: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(12)
  pincode: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  city: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  state: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  country: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  addressLine1: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  addressLine2: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  landmark?: string;

  @IsEnum(AddressType, {
    message: 'Address type must be HOME, WORK or OTHER',
  })
  addressType: AddressType;

  @IsNumber()
  @IsLongitude()
  longitude: number;

  @IsNumber()
  @IsLatitude()
  latitude: number;

  @IsBoolean()
  isDefault: boolean;
}
