import { z } from "zod";

const schema = z.object({
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
});

export type Env = z.infer<typeof schema>;

export const validateEnv = (env: Record<string, unknown>): Env => schema.parse(env);
