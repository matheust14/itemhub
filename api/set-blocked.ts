import {
  actorName,
  ApiError,
  auditTimestamp,
  getAdminServices,
  handleApiError,
  isAdminRole,
  jsonResponse,
  parseRequestBody,
  requireAdmin,
  roleFromUser,
  type AppRole
} from "./_admin.js";

async function handler(request: Request): Promise<Response> {
  try {
    const actor = await requireAdmin(request);
    const body = await parseRequestBody(request);
    const targetUid = typeof body.targetUid === "string" ? body.targetUid.trim() : "";
    if (!targetUid || targetUid.length > 128 || typeof body.blocked !== "boolean") {
      throw new ApiError(400, "Informe um usuário e um estado de acesso válidos.");
    }
    if (targetUid === actor.uid) throw new ApiError(400, "Você não pode bloquear a própria conta.");

    const callerRole = String(actor.role || "USER").toUpperCase() as AppRole;
    const { auth, db } = getAdminServices();
    const [target, profileSnapshot] = await Promise.all([
      auth.getUser(targetUid).catch(() => null),
      db.collection("users").doc(targetUid).get()
    ]);
    if (!target) throw new ApiError(404, "Usuário não encontrado.");
    if (!profileSnapshot.exists) throw new ApiError(409, "O perfil do usuário ainda não foi criado.");

    const profile = profileSnapshot.data() || {};
    const targetRole = roleFromUser(target, profile.role);
    if (targetRole === "SUPER_ADMIN") {
      throw new ApiError(403, "Uma conta SUPER_ADMIN não pode ser bloqueada.");
    }
    if (callerRole !== "SUPER_ADMIN" && isAdminRole(targetRole)) {
      throw new ApiError(403, "Somente SUPER_ADMIN pode bloquear ou desbloquear administradores.");
    }
    const currentlyActive = profile.active !== false;
    if (!currentlyActive === body.blocked) {
      throw new ApiError(409, body.blocked ? "Este usuário já está bloqueado." : "Este usuário já está ativo.");
    }

    const actorDisplayName = actorName(actor);
    await auth.setCustomUserClaims(targetUid, {
      ...(target.customClaims || {}),
      role: targetRole,
      admin: isAdminRole(targetRole),
      blocked: body.blocked
    });
    await profileSnapshot.ref.set({
      role: targetRole,
      active: !body.blocked,
      bloqueioAlteradoPor: actor.uid,
      bloqueioAlteradoPorNome: actorDisplayName,
      bloqueioAlteradoEm: auditTimestamp()
    }, { merge: true });
    await db.collection("auditLogs").add({
      userId: actor.uid,
      userName: actorDisplayName,
      userRole: callerRole,
      action: body.blocked ? "BLOCK" : "UNBLOCK",
      entity: "User",
      entityId: targetUid,
      details: `${body.blocked ? "Bloqueou" : "Desbloqueou"} ${target.displayName || targetUid}.`,
      changes: [
        { field: "role", before: targetRole, after: targetRole },
        { field: "active", before: String(currentlyActive), after: String(!body.blocked) }
      ],
      criadoEm: auditTimestamp()
    });
    await auth.revokeRefreshTokens(targetUid);

    return jsonResponse(200, { ok: true, active: !body.blocked });
  } catch (error) {
    return handleApiError(error);
  }
}

export default { fetch: handler };
