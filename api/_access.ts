import { FieldValue } from "firebase-admin/firestore";
import {
  ApiError,
  actorName,
  auditTimestamp,
  getAdminServices,
  handleApiError,
  jsonResponse,
  parseRequestBody,
  requireAdmin,
  type AppRole
} from "./_admin.js";

const ROLES: AppRole[] = ["VIEWER", "USER", "MODERATOR", "ADMIN", "SUPER_ADMIN"];

export async function decideAccess(request: Request, decision: "APPROVED" | "REJECTED"): Promise<Response> {
  try {
    const actor = await requireAdmin(request);
    const body = await parseRequestBody(request);
    const targetUid = typeof body.userId === "string" ? body.userId.trim() : "";
    if (!targetUid || targetUid.length > 128) throw new ApiError(400, "Informe uma solicitação válida.");
    if (targetUid === actor.uid) throw new ApiError(403, "Você não pode decidir sua própria solicitação.");

    const role = String(actor.role || "USER").toUpperCase() as AppRole;
    const targetRole = decision === "APPROVED"
      ? String(body.role || "USER").toUpperCase() as AppRole
      : undefined;
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 500) : "";
    if (decision === "APPROVED" && (!targetRole || !ROLES.includes(targetRole))) {
      throw new ApiError(400, "O papel inicial informado não é válido.");
    }
    if (decision === "APPROVED" && role !== "SUPER_ADMIN" && targetRole && ["ADMIN", "SUPER_ADMIN"].includes(targetRole)) {
      throw new ApiError(403, "Somente um SUPER_ADMIN pode conceder acesso administrativo.");
    }
    if (decision === "REJECTED" && !note && body.note !== undefined) {
      throw new ApiError(400, "O motivo da rejeição é inválido.");
    }

    const { auth, db } = getAdminServices();
    let targetUser;
    try {
      targetUser = await auth.getUser(targetUid);
    } catch {
      throw new ApiError(404, "A conta associada à solicitação não foi encontrada.");
    }
    const profileRef = db.collection("users").doc(targetUid);
    const requestRef = db.collection("accessRequests").doc(targetUid);
    const auditRef = db.collection("auditLogs").doc();
    const actorLabel = actorName(actor);

    const result = await db.runTransaction(async (transaction) => {
      const [requestSnapshot, profileSnapshot] = await Promise.all([
        transaction.get(requestRef),
        transaction.get(profileRef)
      ]);
      if (!requestSnapshot.exists) throw new ApiError(404, "A solicitação não existe mais.");
      const accessRequest = requestSnapshot.data()!;
      const profile = profileSnapshot.data() || {};
      if (accessRequest.status !== "PENDING" && accessRequest.status !== decision) {
        return {
          conflict: true,
          decidedByName: String(accessRequest.decidedByName || "outro administrador")
        };
      }

      const grantedRole = decision === "APPROVED"
        ? (accessRequest.status === "APPROVED" ? String(profile.role || targetRole || "USER") : targetRole)
        : String(profile.role || targetUser.customClaims?.role || "USER");
      if (accessRequest.status === "PENDING") {
        const commonDecision = {
          status: decision,
          decidedAt: FieldValue.serverTimestamp(),
          decidedBy: actor.uid,
          decidedByName: actorLabel
        };
        transaction.update(requestRef, {
          ...commonDecision,
          decisionNote: decision === "REJECTED" ? note : FieldValue.delete()
        });
        const profileUpdate: Record<string, unknown> = {
          displayName: String(accessRequest.displayName || targetUser.displayName || targetUser.email || "Usuário"),
          email: String(accessRequest.email || targetUser.email || ""),
          photoURL: String(accessRequest.photoURL || targetUser.photoURL || ""),
          provider: String(accessRequest.provider || "password"),
          status: decision,
          role: grantedRole,
          active: true,
          decidedAt: FieldValue.serverTimestamp(),
          decidedBy: actor.uid,
          decidedByName: actorLabel
        };
        if (decision === "REJECTED") profileUpdate.rejectionReason = note;
        transaction.set(profileRef, profileUpdate, { merge: true });
        transaction.set(auditRef, {
          userId: actor.uid,
          userName: actorLabel,
          userRole: role,
          action: decision === "APPROVED" ? "ACCESS_APPROVED" : "ACCESS_REJECTED",
          entity: "AccessRequest",
          entityId: targetUid,
          details: decision === "APPROVED"
            ? `Aprovou ${String(accessRequest.displayName || targetUid)} com papel ${grantedRole}.`
            : `Rejeitou ${String(accessRequest.displayName || targetUid)}.${note ? ` Motivo: ${note}` : ""}`,
          criadoEm: auditTimestamp()
        });
      }
      return {
        conflict: false,
        alreadyDecided: accessRequest.status === decision,
        decidedByName: String(accessRequest.decidedByName || actorLabel),
        role: grantedRole
      };
    });

    if (result.conflict) {
      return jsonResponse(409, { error: `Já decidido por ${result.decidedByName}.` });
    }

    const appliedRole = (result.role || targetRole || "USER") as AppRole;
    await auth.setCustomUserClaims(targetUid, {
      ...(targetUser.customClaims || {}),
      role: appliedRole,
      admin: appliedRole === "ADMIN" || appliedRole === "SUPER_ADMIN",
      approved: decision === "APPROVED",
      blocked: false
    });
    if (decision === "REJECTED") await auth.revokeRefreshTokens(targetUid);

    return jsonResponse(200, {
      status: decision,
      role: appliedRole,
      alreadyDecided: result.alreadyDecided === true,
      decidedByName: result.decidedByName
    });
  } catch (error) {
    return handleApiError(error);
  }
}
