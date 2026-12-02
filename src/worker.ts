import { Worker } from "bullmq";
import { config } from "./config.js";

// Placeholder processor: real checks arrive in step 3.
const checks = new Worker(
  "checks",
  async (job) => console.log("received job", job.id),
  { connection: { url: config.REDIS_URL } },
);

checks.on("ready", () => console.log("Worker ready"));
checks.on("error", (error) => console.error(error));

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => void checks.close().then(() => process.exit(0)));
}
