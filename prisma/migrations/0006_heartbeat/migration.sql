
-- CreateEnum
CREATE TYPE "MonitorType" AS ENUM ('HTTP', 'HEARTBEAT');

-- AlterTable
ALTER TABLE "Monitor" ADD COLUMN     "heartbeatToken" TEXT,
ADD COLUMN     "lastHeartbeatAt" TIMESTAMPTZ(3),
ADD COLUMN     "type" "MonitorType" NOT NULL DEFAULT 'HTTP';

-- CreateIndex
CREATE UNIQUE INDEX "Monitor_heartbeatToken_key" ON "Monitor"("heartbeatToken");

