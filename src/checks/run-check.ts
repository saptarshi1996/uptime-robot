import { heartbeatResult } from "./heartbeat.js";
import { probe, type ProbeResult } from "./probe.js";

export type CheckTarget = {
  type: "HTTP" | "HEARTBEAT";
  url: string;
  timeoutMs: number;
  keyword: string | null;
  intervalSeconds: number;
  createdAt: Date;
  lastHeartbeatAt: Date | null;
};

/** Runs the check that fits the monitor's type. Never throws. */
export async function runCheck(monitor: CheckTarget, now = new Date()): Promise<ProbeResult> {
  switch (monitor.type) {
    case "HEARTBEAT":
      return heartbeatResult(monitor.lastHeartbeatAt, monitor.createdAt, monitor.intervalSeconds, now);
    default:
      return probe(monitor.url, monitor.timeoutMs, monitor.keyword);
  }
}
