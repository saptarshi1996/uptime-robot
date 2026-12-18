-- CreateTable
CREATE TABLE "CheckHourly" (
    "monitorId" TEXT NOT NULL,
    "hour" TIMESTAMPTZ(3) NOT NULL,
    "checks" INTEGER NOT NULL,
    "upChecks" INTEGER NOT NULL,
    "avgDnsMs" DOUBLE PRECISION,
    "avgTcpMs" DOUBLE PRECISION,
    "avgTlsMs" DOUBLE PRECISION,
    "avgFirstByteMs" DOUBLE PRECISION,
    "avgDownloadMs" DOUBLE PRECISION,
    "avgTotalMs" DOUBLE PRECISION,

    CONSTRAINT "CheckHourly_pkey" PRIMARY KEY ("monitorId","hour")
);

-- AddForeignKey
ALTER TABLE "CheckHourly" ADD CONSTRAINT "CheckHourly_monitorId_fkey" FOREIGN KEY ("monitorId") REFERENCES "Monitor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
