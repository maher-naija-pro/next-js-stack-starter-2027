ALTER TABLE stored_file ADD COLUMN "deletedAt" TIMESTAMP(3);
CREATE INDEX "stored_file_deletedAt_idx" ON stored_file ("deletedAt");

CREATE TABLE stored_file_version (
  id UUID PRIMARY KEY DEFAULT uuidv7(),
  "fileId" UUID NOT NULL REFERENCES stored_file(id) ON DELETE CASCADE ON UPDATE CASCADE,
  name TEXT NOT NULL,
  folder VARCHAR(80) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "stored_file_version_fileId_createdAt_idx" ON stored_file_version ("fileId", "createdAt");

-- Same approach as item_history: the previous value is captured under the row lock.
CREATE FUNCTION remember_stored_file() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO stored_file_version ("fileId", name, folder) VALUES (OLD.id, OLD.name, OLD.folder);
  RETURN NEW;
END;
$$;
CREATE TRIGGER stored_file_history BEFORE UPDATE OF name, folder ON stored_file
FOR EACH ROW WHEN ((OLD.name, OLD.folder) IS DISTINCT FROM (NEW.name, NEW.folder))
EXECUTE FUNCTION remember_stored_file();

CREATE TABLE service_failure (
  service TEXT PRIMARY KEY,
  reason TEXT NOT NULL,
  "failedAt" TIMESTAMP(3) NOT NULL
);

-- Custom roles created before billing permissions existed could already see the billing page.
UPDATE access_role SET permissions = array_append(permissions, 'billing:read')
WHERE NOT 'billing:read' = ANY (permissions);
