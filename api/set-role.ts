import {
  actorName,
  ApiError,
  auditTimestamp,
  getAdminServices,
  handleApiError,
  isAppRole,
  isAdminRole,
  jsonResponse,
  parseRequestBody,
  requireAdmin,
  roleFromUser,
  type AppRole
} from "./_admin.js";

export default async function handler(request: Request): Promise<Response> {
  try {
    const actor = await requireAdmin(request);
    const body = await parseRequestBody(request);
    const targetUid = typeof body.targetUid === "string" ? body.targetUid.trim() : "";
    const requestedRole = typeof body.role === "string" ? body.role.toUpperCase() : "";
    if (!targetUid || targetUid.length > 128 || !isAppRole(requestedRole)) {
      throw new ApiError(400, "Informe um usuário e um papel válidos.");
    }
    const nextRole: AppRole = requestedRole;
    if (targetUid === actor.uid) throw new ApiError(400, "Você não pode alterar o próprio papel.");

    const callerRole = String(actor.role || "USER").toUpperCase() as AppRole;
    const { auth, db } = getAdminServices();
    const [target, profileSnapshot] = await Promise.all([
      auth.getUser(targetUid).catch(() => null),
      db.collection("users").doc(targetUid).get()
    ]);
    if (!target) throw new ApiError(404, "Usuário não encontrado.");
    if (!profileSnapshot.exists) throw new ApiError(409, "O perfil do usuário ainda não foi criado.");

    const profile = profileSnapshot.data() || {};
    const previousRole = roleFromUser(target, profile.role);
    if (profile.active === false || target.customClaims?.blocked === true) {
      throw new ApiError(409, "Desbloqueie o usuário antes de alterar seu papel.");
    }
    if (previousRole === nextRole) throw new ApiError(409, "O usuário já possui este papel.");
    if (previousRole === "SUPER_ADMIN") {
      throw new ApiError(403, "O papel de SUPER_ADMIN não pode ser alterado por esta tela.");
    }
    if (callerRole !== "SUPER_ADMIN" && (isAdminRole(previousRole) || isAdminRole(nextRole))) {
      throw new ApiError(403, "Somente SUPER_ADMIN pode promover ou rebaixar administradores.");
    }
    if (nextRole === "SUPER_ADMIN" && callerRole !== "SUPER_ADMIN") {
      throw new ApiError(403, "Somente SUPER_ADMIN pode conceder esse papel.");
    }
    const actorDisplayName = actorName(actor);
    const updatedClaims = {
      ...(target.customClaims || {}),
      role: nextRole,
      admin: isAdminRole(nextRole),
      blocked: false
    };
    await auth.setCustomUserClaims(targetUid, updatedClaims);
    await profileSnapshot.ref.set({
      role: nextRole,
      active: true,
      papelAlteradoPor: actor.uid,
      papelAlteradoPorNome: actorDisplayName,
      papelAlteradoEm: auditTimestamp()
    }, { merge: true });
    await db.collection("auditLogs").add({
      userId: actor.uid,
      userName: actorDisplayName,
      userRole: callerRole,
      action: "ROLE_CHANGE",
      entity: "User",
      entityId: targetUid,
      details: `Alterou o papel de ${target.email || targetUid}.`,
      changes: [{ field: "role", before: previousRole, after: nextRole }],
      criadoEm: auditTimestamp()
    });
    await auth.revokeRefreshTokens(targetUid);

    return jsonResponse(200, { ok: true, role: nextRole });
  } catch (error) {
    return handleApiError(error);
  }
}
