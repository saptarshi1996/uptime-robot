import { PartialType } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsInt, IsOptional, IsString, IsUrl, Max, MaxLength, Min, MinLength } from "class-validator";

const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);

export class CreateMonitorDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @Transform(trim)
  @IsUrl({ protocols: ["http", "https"], require_protocol: true, require_tld: false })
  @MaxLength(2048)
  url!: string;

  // Text the page must contain. Empty or null means no keyword check.
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() || null : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(200)
  keyword?: string | null;

  @IsInt()
  @Min(30)
  @Max(86_400)
  intervalSeconds: number = 60;

  @IsInt()
  @Min(1_000)
  @Max(30_000)
  timeoutMs: number = 10_000;
}

export class UpdateMonitorDto extends PartialType(CreateMonitorDto) {}
