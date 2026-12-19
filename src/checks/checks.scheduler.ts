import { InjectQueue } from "@nestjs/bullmq";
import { Injectable } from "@nestjs/common";
import type { Queue } from "bullmq";

export const CHECKS_QUEUE = "checks";
const DAY_MS = 24 * 60 * 60 * 1000;

type Schedulable = { id: string; type: string; url: string; intervalSeconds: number };

const monitorKey = (id: string) => `monitor-${id}`;
const sslKey = (id: string) => `ssl-${id}`;
const MAINTENANCE_KEY = "maintenance";

/** Keeps one repeating check job per monitor, plus a daily SSL job for https. */
@Injectable()
export class ChecksScheduler {
  constructor(@InjectQueue(CHECKS_QUEUE) private readonly queue: Queue) {}

  async schedule({ id, type, url, intervalSeconds }: Schedulable) {
    const template = (name: string) => ({
      name,
      data: { monitorId: id },
      opts: { removeOnComplete: true, removeOnFail: true },
    });
    await this.queue.upsertJobScheduler(
      monitorKey(id),
      { every: intervalSeconds * 1000 },
      template("check"),
    );
    if (type === "HTTP" && url.startsWith("https:")) {
      await this.queue.upsertJobScheduler(sslKey(id), { every: DAY_MS }, template("ssl"));
    } else {
      await this.queue.removeJobScheduler(sslKey(id));
    }
  }

  /** Daily job that rolls old checks up into hourly rows. */
  async scheduleMaintenance() {
    await this.queue.upsertJobScheduler(
      MAINTENANCE_KEY,
      { every: DAY_MS },
      { name: "rollup", data: {}, opts: { removeOnComplete: true, removeOnFail: true } },
    );
  }

  async unschedule(id: string) {
    await this.queue.removeJobScheduler(monitorKey(id));
    await this.queue.removeJobScheduler(sslKey(id));
  }

  /** Makes the queue match the given monitors exactly. */
  async syncAll(monitors: Schedulable[]) {
    const wanted = new Set([
      MAINTENANCE_KEY,
      ...monitors.flatMap(({ id }) => [monitorKey(id), sslKey(id)]),
    ]);
    for (const scheduler of await this.queue.getJobSchedulers()) {
      if (scheduler.key && !wanted.has(scheduler.key)) {
        await this.queue.removeJobScheduler(scheduler.key);
      }
    }
    for (const monitor of monitors) await this.schedule(monitor);
    await this.scheduleMaintenance();
  }
}
