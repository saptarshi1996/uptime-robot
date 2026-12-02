import "dotenv/config";
import { z } from "zod";

export const config = z
  .object({
    PORT: z.coerce.number().default(3000),
    DATABASE_URL: z.url(),
    REDIS_URL: z.url(),
  })
  .parse(process.env);
