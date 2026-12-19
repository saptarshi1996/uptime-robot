import { OmitType, PartialType } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength, ValidateIf } from "class-validator";
import { MonitorType } from "../generated/prisma/enums.js";

const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);

export class CreateMonitorDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @IsEnum(MonitorType)
  type: MonitorType = MonitorType.HTTP;

  // What the address means depends on the type; the service checks it.
  // Heartbeat monitors have none: they are pinged instead.
  @Transform(trim)
  @ValidateIf((body: CreateMonitorDto) => body.type !== MonitorType.HEARTBEAT)
  @IsString()
  @MinLength(1)
  @MaxLength(2048)
  url?: string;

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

// The type cannot be changed after a monitor is created.
export class UpdateMonitorDto extends PartialType(OmitType(CreateMonitorDto, ["type"] as const)) {}
