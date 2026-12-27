CREATE TYPE "SupportPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');
CREATE TYPE "SupportStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'WAITING', 'RESOLVED', 'CLOSED');

CREATE TABLE "support_ticket" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "userId" TEXT NOT NULL,
    "subject" VARCHAR(160) NOT NULL,
    "priority" "SupportPriority" NOT NULL DEFAULT 'NORMAL',
    "status" "SupportStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "support_ticket_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "support_ticket_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "support_message" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "ticketId" UUID NOT NULL,
    "authorId" TEXT,
    "fromSupport" BOOLEAN NOT NULL,
    "body" VARCHAR(8000) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "support_message_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "support_message_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "support_ticket"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "support_message_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "support_attachment" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "messageId" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "size" INTEGER NOT NULL,
    "content" BYTEA NOT NULL,
    CONSTRAINT "support_attachment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "support_attachment_size_check" CHECK ("size" = octet_length("content") AND "size" BETWEEN 1 AND 786432),
    CONSTRAINT "support_attachment_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "support_message"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "support_ticket_userId_updatedAt_idx" ON "support_ticket"("userId", "updatedAt");
CREATE INDEX "support_ticket_status_updatedAt_idx" ON "support_ticket"("status", "updatedAt");
CREATE INDEX "support_ticket_updatedAt_idx" ON "support_ticket"("updatedAt");
CREATE INDEX "support_message_ticketId_createdAt_idx" ON "support_message"("ticketId", "createdAt");
CREATE INDEX "support_message_authorId_idx" ON "support_message"("authorId");
CREATE INDEX "support_attachment_messageId_idx" ON "support_attachment"("messageId");
