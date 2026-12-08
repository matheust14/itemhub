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
import { can } from "../src/permissions.js";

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
    const target = await auth.getUser(targetUid).catch(() => null);
    if (!target) throw new ApiError(404, "Usuário não encontrado.");

    const profileRef = db.collection("users").doc(targetUid);
    const auditRef = db.collection("auditLogs").doc();
    const roleLockRef = db.collection("system").doc("admin-access-control");
    const activeAdminsQuery = db.collection("users")
      .where("role", "==", "ADMIN")
      .where("active", "==", true);
    const result = await db.runTransaction(async (transaction) => {
      await transaction.get(roleLockRef);
      const profileSnapshot = await transaction.get(profileRef);
      if (!profileSnapshot.exists) throw new ApiError(409, "O perfil do usuário ainda não foi criado.");
      const profile = profileSnapshot.data() || {};
      if (profile.removido === true || profile.status === "REMOVED") {
        throw new ApiError(409, "O acesso deste usuário já foi removido.");
      }
      const targetRole = roleFromUser(target, profile.role);
      const currentlyActive = profile.active !== false
        && profile.status !== "BLOCKED"
        && profile.removido !== true;
      if (!currentlyActive === body.blocked) {
        throw new ApiError(409, body.blocked ? "Este usuário já está bloqueado." : "Este usuário já está ativo.");
      }
      if (targetRole === "SUPER_ADMIN") {
        throw new ApiError(403, "Uma conta SUPER_ADMIN não pode ser bloqueada.");
      }
      if (!can(callerRole, "manageAdmins") && isAdminRole(targetRole)) {
        throw new ApiError(403, "Somente SUPER_ADMIN pode bloquear ou desbloquear administradores.");
      }
      if (
        body.blocked
        && targetRole === "ADMIN"
        && currentlyActive
        && !["PENDING", "REJECTED", "BLOCKED", "REMOVED"].includes(String(profile.status || ""))
      ) {
        const admins = await transaction.get(activeAdminsQuery);
        const availableAdmins = admins.docs.filter((entry) => {
          const data = entry.data();
          return entry.id !== targetUid
            && data.active === true
            && data.removido !== true
            && !["PENDING", "REJECTED", "BLOCKED", "REMOVED"].includes(String(data.status || ""));
        });
        if (availableAdmins.length === 0) {
          throw new ApiError(409, "Não é possível bloquear o último administrador ativo.");
        }
      }

      const actorDisplayName = actorName(actor);
      const statusUpdate = body.blocked
        ? { status: "BLOCKED" }
        : profile.status === "BLOCKED" ? { status: "APPROVED" } : {};
      transaction.set(roleLockRef, { updatedAt: auditTimestamp() }, { merge: true });
      transaction.set(profileRef, {
        ...statusUpdate,
        role: targetRole,
        active: !body.blocked,
        bloqueioAlteradoPor: actor.uid,
        bloqueioAlteradoPorNome: actorDisplayName,
        bloqueioAlteradoEm: auditTimestamp()
      }, { merge: true });
      transaction.set(auditRef, {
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
      return targetRole;
    });

    const targetRole = result;
    await auth.setCustomUserClaims(targetUid, {
      ...(target.customClaims || {}),
      role: targetRole,
      admin: isAdminRole(targetRole),
      blocked: body.blocked
    });
    await auth.revokeRefreshTokens(targetUid);

    return jsonResponse(200, { ok: true, active: !body.blocked });
  } catch (error) {
    return handleApiError(error);
  }
}

export default { fetch: handler };
