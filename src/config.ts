import { z } from "zod";

const schema = z.object({
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
  // Where the UI is served: used for links in emails.
  APP_URL: z.url().default("http://localhost:5173"),
  SMTP_HOST: z.string().default("localhost"),
  SMTP_PORT: z.coerce.number().default(1025),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  MAIL_FROM: z.string().default("Uptime Robot <uptime@localhost>"),
});

export type Env = z.infer<typeof schema>;

export const validateEnv = (env: Record<string, unknown>): Env => schema.parse(env);
