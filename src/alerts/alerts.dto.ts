import { Transform } from "class-transformer";
import { IsString, MaxLength, ValidateIf } from "class-validator";

export class WebhookDto {
  // null removes the webhook.
  @Transform(({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value))
  @ValidateIf((body: WebhookDto) => body.url !== null)
  @IsString()
  @MaxLength(500)
  url!: string | null;
}
