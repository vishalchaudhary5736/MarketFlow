import { IsNotEmpty, IsString } from 'class-validator';
import { IsNotEqualTo } from './is-not-equal-to.dto';

export class ChangePassword {
  @IsString()
  @IsNotEmpty()
  oldPassword: string;

  @IsString()
  @IsNotEmpty()
  @IsNotEqualTo('oldPassword', {
    message: 'New password must be different from your current password.',
  })
  password: string;
}
