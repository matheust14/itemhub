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
import { can } from "../src/permissions.js";

async function handler(request: Request): Promise<Response> {
  try {
    const actor = await requireAdmin(request);
    if (!can(actor.role, "removeUsers")) {
      throw new ApiError(403, "Somente SUPER_ADMIN pode remover o acesso de uma conta.");
    }

    const body = await parseRequestBody(request);
    const targetUid = typeof body.targetUid === "string" ? body.targetUid.trim() : "";
    if (!targetUid || targetUid.length > 128) throw new ApiError(400, "Informe um usuário válido.");
    if (targetUid === actor.uid) throw new ApiError(400, "Você não pode remover seu próprio acesso.");

    const { auth, db } = getAdminServices();
    const target = await auth.getUser(targetUid).catch(() => null);
    if (!target) throw new ApiError(404, "Usuário não encontrado.");

    const actorDisplayName = actorName(actor);
    const profileRef = db.collection("users").doc(targetUid);
    const auditRef = db.collection("auditLogs").doc();
    const roleLockRef = db.collection("system").doc("admin-access-control");
    const activeAdminsQuery = db.collection("users")
      .where("role", "==", "ADMIN")
      .where("active", "==", true);
    const targetRole = await db.runTransaction(async (transaction) => {
      await transaction.get(roleLockRef);
      const profileSnapshot = await transaction.get(profileRef);
      if (!profileSnapshot.exists) throw new ApiError(409, "O perfil do usuário ainda não foi criado.");
      const profile = profileSnapshot.data() || {};
      const role = roleFromUser(target, profile.role);
      if (role === "SUPER_ADMIN") {
        throw new ApiError(403, "Uma conta SUPER_ADMIN não pode ser removida.");
      }
      if (
        role === "ADMIN"
        && profile.active !== false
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
          throw new ApiError(409, "Não é possível remover o último administrador ativo.");
        }
      }

      transaction.set(roleLockRef, { updatedAt: auditTimestamp() }, { merge: true });
      transaction.set(profileRef, {
        active: false,
        status: "REMOVED",
        removido: true,
        removidoPor: actor.uid,
        removidoPorNome: actorDisplayName,
        removidoEm: auditTimestamp()
      }, { merge: true });
      transaction.set(auditRef, {
        userId: actor.uid,
        userName: actorDisplayName,
        userRole: actor.role,
        action: "USER_REMOVAL",
        entity: "User",
        entityId: targetUid,
        details: `Removeu o acesso de ${target.displayName || targetUid}.`,
        changes: [
          { field: "role", before: role, after: role },
          { field: "active", before: "true", after: "false" }
        ],
        criadoEm: auditTimestamp()
      });
      return role;
    });
    await auth.setCustomUserClaims(targetUid, {
      ...(target.customClaims || {}),
      role: targetRole,
      admin: targetRole === "ADMIN",
      blocked: true
    });
    await auth.revokeRefreshTokens(targetUid);
    await auth.deleteUser(targetUid);

    return jsonResponse(200, { ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}

export default { fetch: handler };
