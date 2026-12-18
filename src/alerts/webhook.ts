import got from "got";

export type WebhookKind = "slack" | "discord";

export class WebhookNotAllowedError extends Error {}

/**
 * Only Slack and Discord incoming-webhook addresses are accepted. Because the
 * host is fixed, a webhook can never be pointed at an internal service.
 */
export function parseWebhook(raw: string): WebhookKind {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new WebhookNotAllowedError("Not a valid URL");
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) {
    throw new WebhookNotAllowedError("Use a plain https webhook URL");
  }
  if (url.hostname === "hooks.slack.com" && url.pathname.startsWith("/services/")) return "slack";
  if (
    (url.hostname === "discord.com" || url.hostname === "discordapp.com") &&
    url.pathname.startsWith("/api/webhooks/")
  ) {
    return "discord";
  }
  throw new WebhookNotAllowedError("Only Slack and Discord webhook URLs are supported");
}

export const webhookPayload = (kind: WebhookKind, message: string) =>
  kind === "slack" ? { text: message } : { content: message };

/** Posts a message to a stored webhook. Throws if it cannot be delivered. */
export async function sendWebhook(url: string, message: string) {
  await got.post(url, {
    json: webhookPayload(parseWebhook(url), message),
    timeout: { request: 10_000 },
    retry: { limit: 0 },
  });
}
