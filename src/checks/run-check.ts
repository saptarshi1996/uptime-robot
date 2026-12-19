import { heartbeatResult } from "./heartbeat.js";
import { pingProbe } from "./ping.js";
import { probe, type ProbeResult } from "./probe.js";
import { tcpProbe } from "./tcp.js";

export type CheckTarget = {
  type: "HTTP" | "HEARTBEAT" | "TCP" | "PING";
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
    case "TCP":
      return tcpProbe(monitor.url, monitor.timeoutMs);
    case "PING":
      return pingProbe(monitor.url, monitor.timeoutMs);
    default:
      return probe(monitor.url, monitor.timeoutMs, monitor.keyword);
  }
}
