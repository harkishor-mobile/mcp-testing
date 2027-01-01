-- CreateEnum: extend NotificationChannel with PUSH and add DevicePlatform (NK-17)
ALTER TYPE "NotificationChannel" ADD VALUE 'PUSH';

CREATE TYPE "DevicePlatform" AS ENUM ('WEB', 'ANDROID', 'IOS');

-- AlterTable: user-level push notification preference (defaults to enabled)
ALTER TABLE "User"
  ADD COLUMN "pushNotificationsEnabled" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable: multi-device FCM token persistence (Web + future React Native)
CREATE TABLE "DeviceToken" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "token" VARCHAR(512) NOT NULL,
    "platform" "DevicePlatform" NOT NULL,
    "deviceName" VARCHAR(120),
    "userAgent" VARCHAR(512),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastSeenAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMPTZ(6),
    "deactivatedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "DeviceToken_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DeviceToken_token_key" ON "DeviceToken"("token");
CREATE INDEX "DeviceToken_userId_isActive_idx" ON "DeviceToken"("userId", "isActive");
CREATE INDEX "DeviceToken_platform_isActive_idx" ON "DeviceToken"("platform", "isActive");

-- AddForeignKey
ALTER TABLE "DeviceToken"
  ADD CONSTRAINT "DeviceToken_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
