CREATE INDEX IF NOT EXISTS "audit_events_at_id_idx" ON "audit_events" ("at" DESC, "id" DESC);
CREATE INDEX IF NOT EXISTS "audit_events_transfer_operation_idx" ON "audit_events" (("meta"->>'operationId'))
  WHERE "meta"->>'action' = 'DOCUMENT_TRANSFER_RESULT';
