-- AlterTable
ALTER TABLE "Announcement" ADD COLUMN "linkedDocumentId" TEXT;

-- CreateIndex
CREATE INDEX "Announcement_linkedDocumentId_idx" ON "Announcement"("linkedDocumentId");

-- AddForeignKey
ALTER TABLE "Announcement" ADD CONSTRAINT "Announcement_linkedDocumentId_fkey" FOREIGN KEY ("linkedDocumentId") REFERENCES "Document"("id") ON DELETE SET NULL ON UPDATE CASCADE;
