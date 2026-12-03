import { Transform } from "class-transformer";
import { IsEmail, IsString, MaxLength, MinLength } from "class-validator";

const lowercase = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim().toLowerCase() : value;

export class EmailDto {
  @Transform(lowercase)
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

export class RegisterDto extends EmailDto {
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password!: string;
}

export class LoginDto extends EmailDto {
  @IsString()
  @MaxLength(128)
  password!: string;
}

export class TokenDto {
  @IsString()
  @MaxLength(100)
  token!: string;
}

export class ResetPasswordDto extends TokenDto {
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password!: string;
}
