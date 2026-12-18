import type { PrismaService } from "../prisma/prisma.service.js";

export const RAW_RETENTION_DAYS = 30;

/**
 * Folds raw checks older than the retention window into hourly rows, then
 * deletes them. Only whole hours are touched, and it is safe to run twice:
 * the summary insert ignores hours already stored.
 */
export async function rollUpOldChecks(prisma: PrismaService, now = new Date()) {
  const cutoff = new Date(now.getTime() - RAW_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  cutoff.setUTCMinutes(0, 0, 0);
  const [, deleted] = await prisma.$transaction([
    prisma.$executeRaw`
      INSERT INTO "CheckHourly"
        ("monitorId", "hour", "checks", "upChecks", "avgDnsMs", "avgTcpMs", "avgTlsMs",
         "avgFirstByteMs", "avgDownloadMs", "avgTotalMs")
      SELECT "monitorId", date_trunc('hour', "checkedAt"), COUNT(*), COUNT(*) FILTER (WHERE up),
             AVG("dnsMs"), AVG("tcpMs"), AVG("tlsMs"), AVG("firstByteMs"), AVG("downloadMs"),
             AVG("totalMs")
      FROM "Check"
      WHERE "checkedAt" < ${cutoff}
      GROUP BY "monitorId", date_trunc('hour', "checkedAt")
      ON CONFLICT ("monitorId", "hour") DO NOTHING`,
    prisma.$executeRaw`DELETE FROM "Check" WHERE "checkedAt" < ${cutoff}`,
  ]);
  return deleted;
}
