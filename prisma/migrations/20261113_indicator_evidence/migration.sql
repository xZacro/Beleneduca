BEGIN;

CREATE TABLE "permanent_documents" (
    "id" TEXT NOT NULL,
    "school_id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "upload_key" TEXT,
    "supersedes_id" TEXT,
    CONSTRAINT "permanent_documents_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "permanent_documents_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "permanent_documents_supersedes_id_fkey" FOREIGN KEY ("supersedes_id") REFERENCES "permanent_documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "permanent_documents_supersedes_id_key" ON "permanent_documents"("supersedes_id");
CREATE UNIQUE INDEX "permanent_documents_school_id_upload_key_key" ON "permanent_documents"("school_id", "upload_key");
CREATE INDEX "permanent_documents_school_id_category_uploaded_at_idx" ON "permanent_documents"("school_id", "category", "uploaded_at");

CREATE TABLE "indicator_evidence" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "indicator_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "upload_key" TEXT,
    "legacy_storage_key" TEXT,
    "permanent_document_id" TEXT,
    CONSTRAINT "indicator_evidence_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "indicator_evidence_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "fni_workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "indicator_evidence_indicator_id_fkey" FOREIGN KEY ("indicator_id") REFERENCES "indicators"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "indicator_evidence_permanent_document_id_fkey" FOREIGN KEY ("permanent_document_id") REFERENCES "permanent_documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "indicator_evidence_workspace_id_indicator_id_upload_key_key" ON "indicator_evidence"("workspace_id", "indicator_id", "upload_key");
CREATE UNIQUE INDEX "indicator_evidence_workspace_id_indicator_id_permanent_doc_key" ON "indicator_evidence"("workspace_id", "indicator_id", "permanent_document_id");
CREATE INDEX "indicator_evidence_workspace_id_indicator_id_uploaded_at_idx" ON "indicator_evidence"("workspace_id", "indicator_id", "uploaded_at");
CREATE INDEX "indicator_evidence_permanent_document_id_idx" ON "indicator_evidence"("permanent_document_id");

INSERT INTO "indicator_evidence" (
    "id", "workspace_id", "indicator_id", "name", "size_bytes", "uploaded_at", "legacy_storage_key"
)
SELECT
    'legacy:' || "id", "workspace_id", "indicator_id", "file_name", COALESCE("file_size_bytes", 0),
    COALESCE("uploaded_at", "updated_at", CURRENT_TIMESTAMP), COALESCE("file_storage_key", '')
FROM "indicator_responses"
WHERE NULLIF(BTRIM("file_name"), '') IS NOT NULL;

COMMIT;
