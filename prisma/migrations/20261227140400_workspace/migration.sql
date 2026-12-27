CREATE TABLE "maintenance" (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  message TEXT NOT NULL,
  until TIMESTAMP(3) NOT NULL
);
CREATE TABLE "access_role" (
  id UUID PRIMARY KEY DEFAULT uuidv7(),
  "organizationId" TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE ON UPDATE CASCADE,
  name TEXT NOT NULL,
  permissions TEXT[] NOT NULL
);
CREATE UNIQUE INDEX "access_role_organizationId_name_key" ON "access_role" ("organizationId", name);
ALTER TABLE member ADD COLUMN "accessRoleId" UUID REFERENCES access_role(id) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE item ADD COLUMN "deletedAt" TIMESTAMP(3);
CREATE INDEX "item_deletedAt_idx" ON item ("deletedAt");
CREATE TABLE item_version (
  id UUID PRIMARY KEY DEFAULT uuidv7(),
  "itemId" UUID NOT NULL REFERENCES item(id) ON DELETE CASCADE ON UPDATE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  status "ItemStatus" NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "item_version_itemId_createdAt_idx" ON item_version ("itemId", "createdAt");

-- Capture the previous value under the same row lock, including concurrent API writes.
CREATE FUNCTION remember_item() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO item_version ("itemId", title, description, status)
    VALUES (OLD.id, OLD.title, OLD.description, OLD.status);
  RETURN NEW;
END;
$$;
CREATE TRIGGER item_history BEFORE UPDATE OF title, description, status ON item
FOR EACH ROW WHEN ((OLD.title, OLD.description, OLD.status) IS DISTINCT FROM (NEW.title, NEW.description, NEW.status))
EXECUTE FUNCTION remember_item();
