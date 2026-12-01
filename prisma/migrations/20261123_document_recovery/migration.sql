ALTER TABLE "permanent_documents" ADD COLUMN "restore_until" TIMESTAMP(3), ADD COLUMN "deleted_by_name" TEXT;
ALTER TABLE "indicator_evidence" ADD COLUMN "deleted_at" TIMESTAMP(3), ADD COLUMN "restore_until" TIMESTAMP(3), ADD COLUMN "deleted_by_name" TEXT;
CREATE INDEX "permanent_documents_restore_until_idx" ON "permanent_documents"("restore_until");
CREATE INDEX "indicator_evidence_restore_until_idx" ON "indicator_evidence"("restore_until");
