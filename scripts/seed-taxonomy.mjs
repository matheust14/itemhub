// Cria as categorias e estantes iniciais no Firestore (idempotente: não duplica nomes).
//
// Uso:
//   GOOGLE_APPLICATION_CREDENTIALS=./serviceAccount.json npm run seed:taxonomy
import { applicationDefault, cert, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const CATEGORIES = [
  "Bíblias",
  "Revistas",
  "Livros",
  "Brochuras e Folhetos",
  "Apostilas de Reunião",
  "Tratados",
  "Convites",
  "Cartões de Contato",
];
const LOCATIONS = [
  "Estante Principal",
  "Balcão de Atendimento",
  "Depósito de Revistas",
  "Carrinho de Testemunho",
];

const normalize = (name) =>
  name
    .trim()
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

function credential() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    return cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON));
  }
  return applicationDefault();
}

async function seed(db, collectionName, names) {
  const existing = await db.collection(collectionName).get();
  const known = new Set(existing.docs.map((entry) => entry.data().nomeNormalizado));
  let created = 0;
  for (const name of names) {
    if (known.has(normalize(name))) continue;
    await db.collection(collectionName).add({
      nome: name,
      nomeNormalizado: normalize(name),
      criadoPor: "seed",
      criadoEm: FieldValue.serverTimestamp(),
      atualizadoEm: FieldValue.serverTimestamp(),
    });
    created += 1;
  }
  console.log(`${collectionName}: ${created} criado(s), ${names.length - created} já existiam.`);
}

async function main() {
  initializeApp({ credential: credential() });
  const db = getFirestore();
  await seed(db, "categories", CATEGORIES);
  await seed(db, "locations", LOCATIONS);
}

main().catch((error) => {
  console.error("Falha ao popular o Firestore:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
