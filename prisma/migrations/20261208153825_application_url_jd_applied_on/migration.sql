-- Rename appliedAt -> appliedOn (keeps existing data) and narrow it to a DATE.
ALTER TABLE "Application" RENAME COLUMN "appliedAt" TO "appliedOn";
ALTER TABLE "Application"
  ALTER COLUMN "appliedOn" TYPE DATE,
  ALTER COLUMN "appliedOn" SET DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "Application"
  ADD COLUMN "jdText" TEXT,
  ADD COLUMN "url" TEXT;
