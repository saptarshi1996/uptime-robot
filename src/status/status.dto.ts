import { Transform } from "class-transformer";
import { ArrayMaxSize, IsArray, IsString, IsUUID, Matches, MaxLength, MinLength } from "class-validator";

const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);

export class StatusPageDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim().toLowerCase() : value,
  )
  @Matches(/^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$/, {
    message: "Use 3 to 40 lowercase letters, numbers and hyphens, not starting or ending with a hyphen",
  })
  slug!: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  title!: string;

  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true })
  monitorIds!: string[];
}
