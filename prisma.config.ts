import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // The fallback lets `prisma generate` run during the image build.
  datasource: { url: process.env.DATABASE_URL ?? "postgresql://localhost:5432/uptime" },
});
