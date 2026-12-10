-- AlterTable
ALTER TABLE "Application" ADD COLUMN     "indexFailedAt" TIMESTAMP(3),
ADD COLUMN     "indexedVersion" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Document" ADD COLUMN     "indexFailedAt" TIMESTAMP(3),
ADD COLUMN     "indexedVersion" TIMESTAMP(3);
