import got, { type Timings } from "got";
import http from "node:http";
import https from "node:https";
import { containsKeyword } from "./keyword.js";
import { assertPublicUrl, safeLookup } from "./url-guard.js";

export type ProbeResult = {
  up: boolean;
  statusCode: number | null;
  error: string | null;
  dnsMs: number | null;
  tcpMs: number | null;
  tlsMs: number | null;
  firstByteMs: number | null;
  downloadMs: number | null;
  totalMs: number | null;
};

const MAX_REDIRECTS = 5;
// Only the timing matters, so stop reading after this much of the body.
const MAX_BODY_BYTES = 1024 * 1024;

const round = (value: number | undefined) => (value === undefined ? null : Math.round(value));

export const failed = (error: unknown): ProbeResult => {
  const { code, message } = error as { code?: string; message?: string };
  const text = [code, message].filter(Boolean).join(": ") || "Request failed";
  return {
    up: false,
    statusCode: null,
    error: text.slice(0, 300),
    dnsMs: null,
    tcpMs: null,
    tlsMs: null,
    firstByteMs: null,
    downloadMs: null,
    totalMs: null,
  };
};

/**
 * One timed GET. Up means a final response below 400 and, when a keyword is
 * given, that the first 1 MB of the page contains it. Never throws.
 */
export async function probe(
  url: string,
  timeoutMs: number,
  keyword?: string | null,
): Promise<ProbeResult> {
  // New agents with keepAlive off, so every probe opens its own connection and
  // the DNS, TCP and TLS timings are real rather than reused.
  const options = { keepAlive: false, lookup: safeLookup } as http.AgentOptions;
  const httpAgent = new http.Agent(options);
  const httpsAgent = new https.Agent(options);
  try {
    await assertPublicUrl(url);
    const stream = got.stream(url, {
      throwHttpErrors: false,
      retry: { limit: 0 },
      timeout: { request: timeoutMs },
      maxRedirects: MAX_REDIRECTS,
      agent: { http: httpAgent, https: httpsAgent },
      headers: { "user-agent": "UptimeRobot/1.0" },
      hooks: {
        // A redirect to an IP address skips the DNS lookup, so check it here.
        beforeRedirect: [async (updated) => void (await assertPublicUrl(updated.url!.toString()))],
      },
    });
    let response: { statusCode: number; timings?: Timings } | undefined;
    stream.on("response", (value) => {
      response = value;
    });
    let bytes = 0;
    let truncated = false;
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      bytes += (chunk as Buffer).length;
      if (keyword) chunks.push(chunk as Buffer);
      if (bytes > MAX_BODY_BYTES) {
        truncated = true;
        stream.destroy();
        break;
      }
    }
    if (!response) return failed(new Error("No response"));
    const phases = response.timings?.phases;
    const statusOk = response.statusCode < 400;
    const missing = statusOk && !!keyword && !containsKeyword(Buffer.concat(chunks).toString("utf8"), keyword);
    const up = statusOk && !missing;
    return {
      up,
      statusCode: response.statusCode,
      error: missing
        ? `Keyword "${keyword}" not found${truncated ? " in the first 1 MB" : ""}`
        : up
          ? null
          : `HTTP ${response.statusCode}`,
      dnsMs: round(phases?.dns),
      tcpMs: round(phases?.tcp),
      tlsMs: round(phases?.tls),
      firstByteMs: round(phases?.firstByte),
      downloadMs: round(phases?.download),
      totalMs: round(phases?.total),
    };
  } catch (error) {
    return failed(error);
  } finally {
    httpAgent.destroy();
    httpsAgent.destroy();
  }
}
