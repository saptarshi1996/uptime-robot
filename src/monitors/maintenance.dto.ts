import { IsDateString, IsOptional, IsString, MaxLength } from "class-validator";

export class CreateMaintenanceDto {
  @IsDateString()
  startsAt!: string;

  @IsDateString()
  endsAt!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}
