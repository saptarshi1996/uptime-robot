import { formatDuration } from "./alert-emails.js";
import type { ProbeResult } from "./probe.js";

// A heartbeat may be this many intervals late before the monitor counts it as missed.
export const HEARTBEAT_GRACE = 1.5;

/**
 * Heartbeat monitors are not probed: they are up while their own pings keep
 * arriving. Before the first ping the monitor's creation (or resume) time counts.
 */
export function heartbeatResult(
  lastHeartbeatAt: Date | null,
  createdAt: Date,
  intervalSeconds: number,
  now: Date,
): ProbeResult {
  const age = now.getTime() - (lastHeartbeatAt ?? createdAt).getTime();
  const up = age <= intervalSeconds * 1000 * HEARTBEAT_GRACE;
  return {
    up,
    statusCode: null,
    error: up ? null : `No heartbeat for ${formatDuration(age)}`,
    dnsMs: null,
    tcpMs: null,
    tlsMs: null,
    firstByteMs: null,
    downloadMs: null,
    totalMs: null,
  };
}
