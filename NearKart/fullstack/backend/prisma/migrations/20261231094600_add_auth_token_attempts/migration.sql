-- AlterTable: track verification OTP failed attempts for lockout protection (ADR-05)
ALTER TABLE "AuthToken"
  ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0;
