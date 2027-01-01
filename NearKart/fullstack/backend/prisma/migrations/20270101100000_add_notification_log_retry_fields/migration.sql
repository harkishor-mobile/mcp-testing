-- AlterTable: add bounded retry scheduling fields to NotificationLog (NK-18)
ALTER TABLE "NotificationLog"
  ADD COLUMN "attemptCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "nextRetryAt" TIMESTAMPTZ(6);

-- CreateIndex
CREATE INDEX "NotificationLog_status_nextRetryAt_idx" ON "NotificationLog"("status", "nextRetryAt");
