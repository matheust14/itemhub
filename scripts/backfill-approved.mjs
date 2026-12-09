import { applicationDefault, cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldPath, FieldValue, getFirestore } from "firebase-admin/firestore";

const ROLES = ["VIEWER", "USER", "MODERATOR", "ADMIN", "SUPER_ADMIN"];
const dryRun = process.argv.includes("--dry-run");

function credential() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    return cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON));
  }
  return applicationDefault();
}

async function main() {
  initializeApp({ credential: credential() });
  const auth = getAuth();
  const db = getFirestore();
  let pageToken;
  let updated = 0;
  let wouldUpdate = 0;
  let migratedNotifications = 0;

  do {
    const page = await auth.listUsers(1000, pageToken);
    for (const user of page.users) {
      const profileRef = db.collection("users").doc(user.uid);
      const profileSnapshot = await profileRef.get();
      const existingProfile = profileSnapshot.data() || {};
      const currentRole = String(user.customClaims?.role || existingProfile.role || "USER").toUpperCase();
      const role = ROLES.includes(currentRole) ? currentRole : "USER";
      const email = user.email || "";
      const displayName = user.displayName || existingProfile.displayName || email || "Usuário";
      const photoURL = user.photoURL || existingProfile.photoURL || "";
      const blocked =
        user.customClaims?.blocked === true ||
        existingProfile.active === false ||
        existingProfile.status === "BLOCKED";
      const active = !blocked;
      const status = blocked ? "BLOCKED" : "APPROVED";
      const decidedAt = existingProfile.decidedAt || FieldValue.serverTimestamp();
      const decidedByName = existingProfile.decidedByName || "Migração automática";
      const needsClaimsUpdate =
        user.customClaims?.approved !== true ||
        user.customClaims?.role !== role ||
        user.customClaims?.admin !== (role === "ADMIN" || role === "SUPER_ADMIN") ||
        user.customClaims?.blocked !== blocked;
      const needsProfileUpdate =
        !profileSnapshot.exists ||
        existingProfile.displayName !== displayName ||
        existingProfile.email !== email ||
        existingProfile.photoURL !== photoURL ||
        existingProfile.role !== role ||
        existingProfile.active !== active ||
        existingProfile.status !== status ||
        !existingProfile.decidedAt ||
        !existingProfile.decidedByName;
      if (!needsClaimsUpdate && !needsProfileUpdate) continue;

      wouldUpdate++;
      if (dryRun) {
        console.log(`[dry-run] ${email || user.uid}: approved=true, status=${status}, role=${role}`);
        continue;
      }

      if (needsClaimsUpdate) {
        await auth.setCustomUserClaims(user.uid, {
          ...(user.customClaims || {}),
          role,
          admin: role === "ADMIN" || role === "SUPER_ADMIN",
          approved: true,
          blocked,
        });
      }
      if (needsProfileUpdate) {
        await profileRef.set(
          {
            displayName,
            email,
            photoURL,
            role,
            active,
            status,
            decidedAt,
            decidedByName,
          },
          { merge: true }
        );
      }
      updated++;
      console.log(`Acesso aprovado para ${email || user.uid} (papel ${role}).`);
    }
    pageToken = page.pageToken;
  } while (pageToken);

  let notificationCursor;
  for (;;) {
    let notificationsQuery = db.collection("notifications").orderBy(FieldPath.documentId()).limit(400);
    if (notificationCursor) notificationsQuery = notificationsQuery.startAfter(notificationCursor);
    const snapshot = await notificationsQuery.get();
    if (snapshot.empty) break;
    const batch = db.batch();
    let batchHasWrites = false;
    snapshot.docs.forEach((entry) => {
      if (Object.prototype.hasOwnProperty.call(entry.data(), "audience")) return;
      migratedNotifications++;
      if (dryRun) {
        console.log(`[dry-run] notificação ${entry.id}: audience=ALL`);
      } else {
        batch.update(entry.ref, { audience: "ALL" });
        batchHasWrites = true;
      }
    });
    if (batchHasWrites) await batch.commit();
    notificationCursor = snapshot.docs[snapshot.docs.length - 1];
    if (snapshot.size < 400) break;
  }

  console.log(
    dryRun
      ? `Prévia concluída. Nenhum dado foi alterado; ${wouldUpdate} conta(s) e ${migratedNotifications} notificação(ões) legada(s) seriam atualizadas.`
      : `Backfill concluído: ${updated} conta(s) atualizada(s) e ${migratedNotifications} notificação(ões) migrada(s).`
  );
}

main().catch((error) => {
  console.error(
    "Não foi possível concluir o backfill de aprovação:",
    error instanceof Error ? error.message : error
  );
  process.exitCode = 1;
});
