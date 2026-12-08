import {
  actorName,
  ApiError,
  auditTimestamp,
  getAdminServices,
  handleApiError,
  jsonResponse,
  parseRequestBody,
  requireAdmin,
  roleFromUser
} from "./_admin.js";

async function handler(request: Request): Promise<Response> {
  try {
    const actor = await requireAdmin(request);
    if (actor.role !== "SUPER_ADMIN") {
      throw new ApiError(403, "Somente SUPER_ADMIN pode remover o acesso de uma conta.");
    }

    const body = await parseRequestBody(request);
    const targetUid = typeof body.targetUid === "string" ? body.targetUid.trim() : "";
    if (!targetUid || targetUid.length > 128) throw new ApiError(400, "Informe um usuário válido.");
    if (targetUid === actor.uid) throw new ApiError(400, "Você não pode remover seu próprio acesso.");

    const { auth, db } = getAdminServices();
    const [target, profileSnapshot] = await Promise.all([
      auth.getUser(targetUid).catch(() => null),
      db.collection("users").doc(targetUid).get()
    ]);
    if (!target) throw new ApiError(404, "Usuário não encontrado.");
    if (!profileSnapshot.exists) throw new ApiError(409, "O perfil do usuário ainda não foi criado.");

    const targetRole = roleFromUser(target, profileSnapshot.data()?.role);
    if (targetRole === "SUPER_ADMIN") {
      throw new ApiError(403, "Uma conta SUPER_ADMIN não pode ser removida.");
    }

    const actorDisplayName = actorName(actor);
    await auth.setCustomUserClaims(targetUid, {
      ...(target.customClaims || {}),
      role: targetRole,
      admin: targetRole === "ADMIN",
      blocked: true
    });
    await profileSnapshot.ref.set({
      active: false,
      removido: true,
      removidoPor: actor.uid,
      removidoPorNome: actorDisplayName,
      removidoEm: auditTimestamp()
    }, { merge: true });
    await db.collection("auditLogs").add({
      userId: actor.uid,
      userName: actorDisplayName,
      userRole: "SUPER_ADMIN",
      action: "USER_REMOVAL",
      entity: "User",
      entityId: targetUid,
      details: `Removeu o acesso de ${target.displayName || targetUid}.`,
      changes: [
        { field: "role", before: targetRole, after: targetRole },
        { field: "active", before: "true", after: "false" }
      ],
      criadoEm: auditTimestamp()
    });
    await auth.revokeRefreshTokens(targetUid);
    await auth.deleteUser(targetUid);

    return jsonResponse(200, { ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}

export default { fetch: handler };
