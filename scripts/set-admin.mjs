// Define o papel (custom claims) de uma conta Firebase existente.
//
// Uso (na pasta do projeto):
//   GOOGLE_APPLICATION_CREDENTIALS=./serviceAccount.json \
//   ADMIN_EMAIL=voce@exemplo.com ADMIN_ROLE=ADMIN npm run admin:promote
//
// ADMIN_ROLE aceita: USER, MODERATOR (edita estoque/taxonomia), ADMIN, SUPER_ADMIN.
// A conta precisa já ter entrado no app e ter o e-mail verificado.
// Depois de rodar, a pessoa deve sair e entrar de novo para receber o novo papel.
import { applicationDefault, cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const ROLES = ["VIEWER", "USER", "MODERATOR", "ADMIN", "SUPER_ADMIN"];

function credential() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    return cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON));
  }
  return applicationDefault(); // usa GOOGLE_APPLICATION_CREDENTIALS
}

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const role = (process.env.ADMIN_ROLE || "ADMIN").toUpperCase();
  if (!email || !ROLES.includes(role)) {
    throw new Error(`Defina ADMIN_EMAIL e ADMIN_ROLE (${ROLES.join(", ")}).`);
  }

  initializeApp({ credential: credential() });
  const auth = getAuth();

  const user = await auth.getUserByEmail(email);
  if (!user.emailVerified) {
    throw new Error("A conta precisa ter o e-mail confirmado antes de receber um papel.");
  }

  if (user.customClaims?.role === "SUPER_ADMIN" && role !== "SUPER_ADMIN") {
    throw new Error("Uma conta SUPER_ADMIN não pode ser rebaixada.");
  }

  const isAdmin = role === "ADMIN" || role === "SUPER_ADMIN";
  await auth.setCustomUserClaims(user.uid, {
    ...(user.customClaims || {}),
    role,
    admin: isAdmin,
    approved: true,
    blocked: false,
  });
  const db = getFirestore();
  await db.collection("users").doc(user.uid).set(
    {
      role,
      active: true,
      status: "APPROVED",
      decidedAt: FieldValue.serverTimestamp(),
      decidedByName: "Configuração inicial",
      papelAlteradoPorNome: "Configuração inicial",
      papelAlteradoEm: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );
  await auth.revokeRefreshTokens(user.uid);
  console.log(`Papel ${role} atribuído a ${email}. A pessoa deve entrar novamente no app.`);
}

main().catch((error) => {
  console.error("Não foi possível definir o papel:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
