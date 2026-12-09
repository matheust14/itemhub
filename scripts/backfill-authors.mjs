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
    db.collection("auditLogs").orderBy("criadoEm", "desc").get(),
  ]);
  const userNames = new Map(
    usersSnapshot.docs.map((entry) => [
      entry.id,
      normalizedActorName(entry.data().displayName || entry.data().email),
    ])
  );

  const auditActors = new Map();
  for (const log of logsSnapshot.docs) {
    const data = log.data();
    if (!data.entityId || !data.userId) continue;
    const collectionName =
      data.entity === "Item"
        ? "items"
        : data.entity === "Categoria"
          ? "categories"
          : data.entity === "Estante"
            ? "locations"
            : "";
    if (!collectionName) continue;
    const key = `${collectionName}/${data.entityId}`;
    const actors = auditActors.get(key) || {};
    const actor = {
      uid: String(data.userId),
      name: normalizedActorName(data.userName),
      createdAt: data.criadoEm,
    };
    if (data.action === "UPDATE" && !actors.updated) actors.updated = actor;
    if (data.action === "CREATE" && !actors.created) actors.created = actor;
    auditActors.set(key, actors);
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
      const actors = auditActors.get(`${collectionName}/${entry.id}`) || {};
      const creatorId = typeof data.criadoPor === "string" ? data.criadoPor : actors.created?.uid || "";
      const creatorName =
        userNames.get(creatorId) ||
        (actors.created?.uid === creatorId ? actors.created.name : "") ||
        "Usuário desconhecido";
      const latestUpdate = actors.updated;
      const patch = {};

      if (!data.criadoPor && creatorId) patch.criadoPor = creatorId;
      if (!data.criadoPorNome) patch.criadoPorNome = creatorName;
      if (!data.atualizadoPor) patch.atualizadoPor = latestUpdate?.uid || creatorId || "unknown";
      if (!data.atualizadoPorNome) {
        patch.atualizadoPorNome = latestUpdate?.name || creatorName;
      }
      if (!data.criadoEm && actors.created?.createdAt) patch.criadoEm = actors.created.createdAt;
      if (!data.atualizadoEm) {
        patch.atualizadoEm = latestUpdate?.createdAt || data.criadoEm || FieldValue.serverTimestamp();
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
