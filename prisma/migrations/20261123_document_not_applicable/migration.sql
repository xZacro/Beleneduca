CREATE TABLE "indicator_document_requirements" (
  "workspace_id" TEXT NOT NULL,
  "indicator_id" TEXT NOT NULL,
  "not_applicable" BOOLEAN NOT NULL DEFAULT false,
  "reason" TEXT NOT NULL DEFAULT '',
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_by_name" TEXT NOT NULL,
  CONSTRAINT "indicator_document_requirements_pkey" PRIMARY KEY ("workspace_id", "indicator_id"),
  CONSTRAINT "indicator_document_requirements_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "fni_workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "indicator_document_requirements_indicator_id_fkey" FOREIGN KEY ("indicator_id") REFERENCES "indicators"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
