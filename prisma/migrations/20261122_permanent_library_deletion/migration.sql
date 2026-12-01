ALTER TABLE "permanent_documents" ADD COLUMN "deleted_at" TIMESTAMP(3);
CREATE INDEX "permanent_documents_school_id_deleted_at_idx" ON "permanent_documents"("school_id", "deleted_at");
