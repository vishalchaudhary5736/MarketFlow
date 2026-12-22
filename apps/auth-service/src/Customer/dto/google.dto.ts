import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class GoogleDto {
  @IsString()
  @IsNotEmpty()
  idToken: string;

  @IsOptional()
  @IsString()
  @MaxLength(1024)
  userAgent: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  platform: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  language: string | null;
}
