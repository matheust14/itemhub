export async function archiveAuditRecord({ bucket, auditId, eventId, eventTime, data }) {
  const file = bucket.file(`audit/${auditId}.json`);
  const payload = JSON.stringify({
    auditId,
    eventId,
    eventTime,
    data,
  });

  try {
    await file.save(payload, {
      resumable: false,
      contentType: "application/json",
      preconditionOpts: { ifGenerationMatch: 0 },
      metadata: {
        metadata: {
          firebaseAuditId: auditId,
          firebaseEventId: eventId,
        },
      },
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && Number(error.code) === 412) {
      return;
    }
    throw error;
  }
}
