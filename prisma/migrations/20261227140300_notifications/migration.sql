CREATE TYPE "NotificationFrequency" AS ENUM ('OFF', 'IMMEDIATE', 'DAILY');
CREATE TYPE "NotificationChannel" AS ENUM ('inApp', 'email', 'push');

CREATE TABLE "notification_preference" (
    "userId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "type" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "inApp" "NotificationFrequency" NOT NULL DEFAULT 'IMMEDIATE',
    "email" "NotificationFrequency" NOT NULL DEFAULT 'OFF',
    "push" "NotificationFrequency" NOT NULL DEFAULT 'OFF',
    CONSTRAINT "notification_preference_pkey" PRIMARY KEY ("userId", "type")
);

CREATE TABLE "notification_digest" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "userId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "channel" "NotificationChannel" NOT NULL,
    "day" DATE NOT NULL,
    "events" JSONB[] NOT NULL,
    "claimedAt" TIMESTAMP(3),
    CONSTRAINT "notification_digest_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "notification_digest_userId_channel_day_key"
    ON "notification_digest"("userId", "channel", "day");
CREATE INDEX "notification_digest_day_claimedAt_idx" ON "notification_digest"("day", "claimedAt");

CREATE TABLE "push_subscription" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "userId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "endpoint" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    CONSTRAINT "push_subscription_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "push_subscription_endpoint_key" ON "push_subscription"("endpoint");
CREATE INDEX "push_subscription_userId_idx" ON "push_subscription"("userId");
