import { FieldValue } from "firebase-admin/firestore";
import {
  ApiError,
  auditTimestamp,
  getAdminServices,
  handleApiError,
  jsonResponse,
  requireVerifiedUser
} from "./_admin.js";

const RESUBMISSION_DELAY_MS = 24 * 60 * 60 * 1000;
const MAX_REQUESTS = 3;

async function sendAdminAccessRequestEmail(input: {
  uid: string;
  requestCount: number;
  displayName: string;
  email: string;
  provider: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim();
  const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL?.trim();
  if (!apiKey || !from || !adminEmail) {
    throw new ApiError(503, "Notificação por e-mail não configurada. Configure o Resend na Vercel.");
  }

  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `itemhub-access-${input.uid}-${input.requestCount}`
      },
      body: JSON.stringify({
        from,
        to: [adminEmail],
        subject: "Nova solicitação de acesso ao ItemHub",
        text: [
          "Uma nova solicitação de acesso aguarda aprovação no ItemHub.",
          "",
          `Nome: ${input.displayName}`,
          `E-mail: ${input.email || "não informado"}`,
          `Método de cadastro: ${input.provider === "google" ? "Google" : "E-mail e senha"}`,
          `Solicitação: ${input.requestCount}`,
          "",
          "Entre no ItemHub com uma conta administradora e abra Administração > Aprovações."
        ].join("\n")
      })
    });
  } catch (error) {
    console.error("Não foi possível conectar à API do Resend.", error);
    throw new ApiError(502, "A solicitação foi registrada, mas o serviço de e-mail está indisponível.");
  }

  if (!response.ok) {
    console.error(`Resend recusou o e-mail de solicitação de acesso (HTTP ${response.status}).`);
    throw new ApiError(502, "A solicitação foi registrada, mas o e-mail para o administrador não foi enviado.");
  }
}

async function handler(request: Request): Promise<Response> {
  try {
    const token = await requireVerifiedUser(request);
    const { auth, db } = getAdminServices();
    const authUser = await auth.getUser(token.uid);
    const profileRef = db.collection("users").doc(token.uid);
    const requestRef = db.collection("accessRequests").doc(token.uid);
    const auditRef = db.collection("auditLogs").doc();
    const notificationRef = db.collection("notifications").doc();
    const displayName = String(authUser.displayName || token.name || token.email || "Usuário").slice(0, 160);
    const email = String(authUser.email || token.email || "").slice(0, 320);
    const photoURL = String(authUser.photoURL || token.picture || "").slice(0, 2048);
    const provider = String(token.firebase?.sign_in_provider || "password") === "google.com" ? "google" : "password";

    const result = await db.runTransaction(async (transaction) => {
      const [profileSnapshot, requestSnapshot] = await Promise.all([
        transaction.get(profileRef),
        transaction.get(requestRef)
      ]);
      const profile = profileSnapshot.data();
      const existing = requestSnapshot.data();

      if (token.approved === true || profile?.status === "APPROVED") {
        return { status: "APPROVED" as const };
      }
      if (token.blocked === true || profile?.status === "BLOCKED" || profile?.active === false) {
        return { status: "BLOCKED" as const };
      }
      if (existing?.status === "PENDING") {
        return {
          status: "PENDING" as const,
          shouldNotifyAdmin: !existing.notificationEmailSentAt,
          requestCount: Number(existing.requestCount || 1)
        };
      }

      const requestCount = Number(existing?.requestCount || 0);
      const currentRole = String(profile?.role || "");
      if (existing?.status === "REJECTED") {
        const lastRequestAt = existing.lastRequestAt?.toDate?.();
        if (requestCount >= MAX_REQUESTS) {
          throw new ApiError(429, "O limite de solicitações foi atingido. Entre em contato com um administrador.");
        }
        if (lastRequestAt && Date.now() - lastRequestAt.getTime() < RESUBMISSION_DELAY_MS) {
          throw new ApiError(429, "Aguarde 24 horas antes de enviar uma nova solicitação.");
        }
      }

      const nextRequestCount = requestCount + 1;
      const requestedFields = {
        userId: token.uid,
        displayName,
        email,
        photoURL,
        provider,
        status: "PENDING",
        requestedAt: FieldValue.serverTimestamp(),
        requestCount: nextRequestCount,
        lastRequestAt: FieldValue.serverTimestamp(),
        decidedAt: FieldValue.delete(),
        decidedBy: FieldValue.delete(),
        decidedByName: FieldValue.delete(),
        notificationEmailSentAt: FieldValue.delete(),
        decisionNote: FieldValue.delete()
      };
      transaction.set(requestRef, requestedFields, { merge: true });

      const profileFields = {
        displayName,
        email,
        photoURL,
        provider,
        status: "PENDING",
        role: ["VIEWER", "USER"].includes(currentRole) ? currentRole : "USER",
        active: true,
        requestedAt: FieldValue.serverTimestamp(),
        ultimoAcessoEm: FieldValue.serverTimestamp()
      };
      if (profileSnapshot.exists) {
        transaction.update(profileRef, {
          ...profileFields,
          decidedAt: FieldValue.delete(),
          decidedBy: FieldValue.delete(),
          decidedByName: FieldValue.delete(),
          rejectionReason: FieldValue.delete()
        });
      } else {
        transaction.set(profileRef, {
          ...profileFields,
          criadoEm: FieldValue.serverTimestamp()
        });
      }

      transaction.set(auditRef, {
        userId: token.uid,
        userName: displayName,
        userRole: String(profile?.role || "USER"),
        action: "LOGIN_REQUEST",
        entity: "AccessRequest",
        entityId: token.uid,
        details: `Solicitou acesso ao ItemHub (tentativa ${nextRequestCount}).`,
        criadoEm: auditTimestamp()
      });
      transaction.set(notificationRef, {
        title: "Nova solicitação de acesso",
        message: `${displayName} pediu acesso ao ItemHub.`,
        type: "INFO",
        isRead: false,
        audience: "ADMIN",
        criadoPor: token.uid,
        criadoEm: auditTimestamp()
      });
      return { status: "PENDING" as const, shouldNotifyAdmin: true, requestCount: nextRequestCount };
    });

    let notificationWarning: string | undefined;
    if (result.status === "PENDING" && result.shouldNotifyAdmin) {
      try {
        await sendAdminAccessRequestEmail({
          uid: token.uid,
          requestCount: result.requestCount,
          displayName,
          email,
          provider
        });
      } catch (error) {
        console.error("A solicitação foi registrada, mas a notificação por e-mail falhou.", error);
        notificationWarning = error instanceof Error
          ? error.message
          : "A solicitação foi registrada, mas a notificação por e-mail falhou.";
      }

      if (!notificationWarning) {
        try {
          await requestRef.update({ notificationEmailSentAt: FieldValue.serverTimestamp() });
        } catch (error) {
          console.error("O e-mail foi enviado, mas não foi possível registrar a confirmação.", error);
          notificationWarning = "Solicitação registrada e e-mail enviado, mas não foi possível salvar a confirmação do envio.";
        }
      }
    }

    return jsonResponse(200, {
      ...result,
      ...(notificationWarning ? { notificationWarning } : {})
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export default { fetch: handler };
