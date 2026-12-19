import type { Email } from "../mail/mail.types.js";

type AlertMonitor = { id: string; name: string; url: string };

const link = (appUrl: string, monitor: AlertMonitor) =>
  `${appUrl.replace(/\/$/, "")}/monitors/${monitor.id}`;

export function formatDuration(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ${minutes % 60} min`;
  return `${Math.floor(hours / 24)} d ${hours % 24} h`;
}

export function downEmail(
  to: string,
  monitor: AlertMonitor,
  cause: string | null,
  appUrl: string,
): Email {
  return {
    to,
    subject: `Down: ${monitor.name}`,
    text: [
      `${monitor.name} is down.`,
      "",
      `URL: ${monitor.url}`,
      `Cause: ${cause ?? "Unknown"}`,
      "",
      `Details: ${link(appUrl, monitor)}`,
    ].join("\n"),
  };
}

export function recoveryEmail(
  to: string,
  monitor: AlertMonitor,
  downMs: number,
  appUrl: string,
): Email {
  return {
    to,
    subject: `Recovered: ${monitor.name}`,
    text: [
      `${monitor.name} is back up after ${formatDuration(downMs)}.`,
      "",
      `URL: ${monitor.url}`,
      "",
      `Details: ${link(appUrl, monitor)}`,
    ].join("\n"),
  };
}

export function sslEmail(
  to: string,
  monitor: AlertMonitor,
  expiresAt: Date,
  daysLeft: number,
  appUrl: string,
): Email {
  const when = daysLeft < 0 ? "has expired" : `expires in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`;
  return {
    to,
    subject: `SSL certificate ${daysLeft < 0 ? "expired" : "expiring"}: ${monitor.name}`,
    text: [
      `The SSL certificate for ${monitor.name} ${when}.`,
      "",
      `URL: ${monitor.url}`,
      `Expires: ${expiresAt.toUTCString()}`,
      "",
      `Details: ${link(appUrl, monitor)}`,
    ].join("\n"),
  };
}
