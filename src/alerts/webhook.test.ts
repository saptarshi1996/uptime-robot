import { describe, expect, it } from "vitest";
import { parseWebhook, webhookPayload, WebhookNotAllowedError } from "./webhook.js";

describe("parseWebhook", () => {
  it("recognises Slack and Discord webhooks", () => {
    expect(parseWebhook("https://hooks.slack.com/services/T000/B000/xxxx")).toBe("slack");
    expect(parseWebhook("https://discord.com/api/webhooks/123/abc")).toBe("discord");
    expect(parseWebhook("https://discordapp.com/api/webhooks/123/abc")).toBe("discord");
  });

  it.each([
    "not a url",
    "http://hooks.slack.com/services/T/B/x",
    "https://hooks.slack.com/other/path",
    "https://hooks.slack.com.evil.test/services/T/B/x",
    "https://evil.test/hooks.slack.com/services/T/B/x",
    "https://user:pass@hooks.slack.com/services/T/B/x",
    "https://hooks.slack.com:8443/services/T/B/x",
    "https://discord.com/channels/1/2",
    "https://127.0.0.1/api/webhooks/1/2",
    "https://example.com/",
  ])("rejects %s", (url) => {
    expect(() => parseWebhook(url)).toThrow(WebhookNotAllowedError);
  });
});

describe("webhookPayload", () => {
  it("uses each service's own field", () => {
    expect(webhookPayload("slack", "hi")).toEqual({ text: "hi" });
    expect(webhookPayload("discord", "hi")).toEqual({ content: "hi" });
  });
});
