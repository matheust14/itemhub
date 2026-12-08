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
import { can } from "../src/permissions.js";

async function handler(request: Request): Promise<Response> {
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
    const target = await auth.getUser(targetUid).catch(() => null);
    if (!target) throw new ApiError(404, "Usuário não encontrado.");

    const actorDisplayName = actorName(actor);
    const profileRef = db.collection("users").doc(targetUid);
    const auditRef = db.collection("auditLogs").doc();
    const roleLockRef = db.collection("system").doc("admin-access-control");
    const activeAdminsQuery = db.collection("users")
      .where("role", "==", "ADMIN")
      .where("active", "==", true);
    await db.runTransaction(async (transaction) => {
      await transaction.get(roleLockRef);
      const profileSnapshot = await transaction.get(profileRef);
      if (!profileSnapshot.exists) throw new ApiError(409, "O perfil do usuário ainda não foi criado.");
      const profile = profileSnapshot.data() || {};
      const roleBeforeChange = roleFromUser(target, profile.role);
      if (
        profile.active === false
        || profile.removido === true
        || ["PENDING", "REJECTED", "BLOCKED", "REMOVED"].includes(String(profile.status || ""))
        || target.customClaims?.blocked === true
      ) {
        throw new ApiError(409, "O papel só pode ser alterado para uma conta aprovada e ativa.");
      }
      if (roleBeforeChange === nextRole) throw new ApiError(409, "O usuário já possui este papel.");
      if (roleBeforeChange === "SUPER_ADMIN") {
        throw new ApiError(403, "O papel de SUPER_ADMIN não pode ser alterado por esta tela.");
      }
      if (!can(callerRole, "manageAdmins") && (isAdminRole(roleBeforeChange) || isAdminRole(nextRole))) {
        throw new ApiError(403, "Somente SUPER_ADMIN pode promover ou rebaixar administradores.");
      }
      if (roleBeforeChange === "ADMIN" && nextRole !== "ADMIN") {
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
        role: nextRole,
        active: true,
        papelAlteradoPor: actor.uid,
        papelAlteradoPorNome: actorDisplayName,
        papelAlteradoEm: auditTimestamp()
      }, { merge: true });
      transaction.set(auditRef, {
        userId: actor.uid,
        userName: actorDisplayName,
        userRole: callerRole,
        action: "ROLE_CHANGE",
        entity: "User",
        entityId: targetUid,
        details: `Alterou o papel de ${target.displayName || targetUid}.`,
        changes: [{ field: "role", before: roleBeforeChange, after: nextRole }],
        criadoEm: auditTimestamp()
      });
    });
    await auth.setCustomUserClaims(targetUid, {
      ...(target.customClaims || {}),
      role: nextRole,
      admin: isAdminRole(nextRole),
      blocked: false
    });

    return jsonResponse(200, { ok: true, role: nextRole });
  } catch (error) {
    return handleApiError(error);
  }
}

export default { fetch: handler };
