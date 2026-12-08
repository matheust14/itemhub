import {
  actorName,
  ApiError,
  auditTimestamp,
  getAdminServices,
  handleApiError,
  jsonResponse,
  requireAdmin
} from "./_admin.js";

async function handler(request: Request): Promise<Response> {
  try {
    const actor = await requireAdmin(request);
    if (actor.role !== "SUPER_ADMIN") {
      throw new ApiError(403, "Somente SUPER_ADMIN pode limpar a auditoria.");
    }

    const { db } = getAdminServices();
    let deleted = 0;
    for (;;) {
      const snapshot = await db.collection("auditLogs").limit(400).get();
      if (snapshot.empty) break;
      const batch = db.batch();
      snapshot.docs.forEach((entry) => batch.delete(entry.ref));
      await batch.commit();
      deleted += snapshot.size;
    }

    await db.collection("auditLogs").add({
      userId: actor.uid,
      userName: actorName(actor),
      userRole: "SUPER_ADMIN",
      action: "DELETE",
      entity: "AuditLog",
      entityId: "",
      details: `Limpou a trilha de auditoria (${deleted} registros removidos).`,
      changes: [],
      criadoEm: auditTimestamp()
    });

    return jsonResponse(200, { ok: true, deleted });
  } catch (error) {
    return handleApiError(error);
  }
}

export default { fetch: handler };
