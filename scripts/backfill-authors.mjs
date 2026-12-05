import { applicationDefault, cert, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

function credential() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    return cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON));
  }
  return applicationDefault();
}

function normalizedActorName(value) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 160) : "Usuário desconhecido";
}

async function main() {
  initializeApp({ credential: credential() });
  const db = getFirestore();
  const [usersSnapshot, logsSnapshot] = await Promise.all([
    db.collection("users").get(),
    db.collection("auditLogs").orderBy("criadoEm", "desc").get()
  ]);
  const userNames = new Map(usersSnapshot.docs.map((entry) => [
    entry.id,
    normalizedActorName(entry.data().displayName || entry.data().email)
  ]));

  const latestUpdates = new Map();
  for (const log of logsSnapshot.docs) {
    const data = log.data();
    if (!data.entityId || !data.userId || data.action !== "UPDATE") continue;
    const collectionName = data.entity === "Item"
      ? "items"
      : data.entity === "Categoria"
        ? "categories"
        : data.entity === "Estante"
          ? "locations"
          : "";
    if (!collectionName) continue;
    const key = `${collectionName}/${data.entityId}`;
    if (!latestUpdates.has(key)) {
      latestUpdates.set(key, {
        uid: String(data.userId),
        name: normalizedActorName(data.userName)
      });
    }
  }

  let batch = db.batch();
  let pending = 0;
  let updated = 0;
  const commitIfFull = async () => {
    if (pending < 400) return;
    await batch.commit();
    batch = db.batch();
    pending = 0;
  };

  for (const collectionName of ["items", "categories", "locations"]) {
    const snapshot = await db.collection(collectionName).get();
    for (const entry of snapshot.docs) {
      const data = entry.data();
      const creatorId = typeof data.criadoPor === "string" ? data.criadoPor : "";
      const creatorName = userNames.get(creatorId) || "Usuário desconhecido";
      const latestUpdate = latestUpdates.get(`${collectionName}/${entry.id}`);
      const patch = {};

      if (!data.criadoPorNome) patch.criadoPorNome = creatorName;
      if (!data.atualizadoPor) patch.atualizadoPor = latestUpdate?.uid || creatorId || "unknown";
      if (!data.atualizadoPorNome) {
        patch.atualizadoPorNome = latestUpdate?.name || creatorName;
      }
      if (!data.atualizadoEm) {
        patch.atualizadoEm = data.criadoEm || FieldValue.serverTimestamp();
      }

      if (Object.keys(patch).length) {
        batch.update(entry.ref, patch);
        pending += 1;
        updated += 1;
        await commitIfFull();
      }
    }
  }
  if (pending) await batch.commit();
  console.log(`Registros atualizados: ${updated}.`);
}

main().catch((error) => {
  console.error("Falha ao preencher autoria dos dados:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
