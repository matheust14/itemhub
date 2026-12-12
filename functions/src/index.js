import { getStorage } from "firebase-admin/storage";
import { logger } from "firebase-functions";
import { onDocumentCreated } from "firebase-functions/v2/firestore";

import { archiveAuditRecord } from "./archive.js";

export const archiveAuditLog = onDocumentCreated(
  {
    document: "auditLogs/{auditId}",
    region: process.env.FUNCTION_REGION || "us-central1",
    retry: true,
    maxInstances: 2,
  },
  async (event) => {
    const snapshot = event.data;
    if (!snapshot) throw new Error("Firestore delivered an audit event without a document snapshot.");
    const archiveBucketName = process.env.AUDIT_ARCHIVE_BUCKET;
    if (!archiveBucketName) {
      throw new Error("AUDIT_ARCHIVE_BUCKET must reference the locked audit archive bucket.");
    }

    await archiveAuditRecord({
      bucket: getStorage().bucket(archiveBucketName),
      auditId: event.params.auditId,
      eventId: event.id,
      eventTime: event.time,
      data: snapshot.data(),
    });
    logger.info("Archived immutable audit record", {
      auditId: event.params.auditId,
      eventId: event.id,
      action: snapshot.get("action") || "unknown",
      entity: snapshot.get("entity") || "unknown",
    });
  }
);
