ALTER TABLE "stored_file" ADD COLUMN "folder" VARCHAR(80) NOT NULL DEFAULT '';

CREATE INDEX "stored_file_userId_folder_idx" ON "stored_file"("userId", "folder");
CREATE INDEX "stored_file_organizationId_folder_idx" ON "stored_file"("organizationId", "folder");
