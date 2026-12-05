import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import {
  deleteDoc,
  doc,
  getDoc,
  setDoc,
  Timestamp,
  updateDoc
} from "firebase/firestore";
import { ref, uploadBytes } from "firebase/storage";

const firestoreAddress = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
const storageAddress = process.env.FIREBASE_STORAGE_EMULATOR_HOST || "127.0.0.1:9199";
const [firestoreHost, firestorePort] = firestoreAddress.split(":");
const [storageHost, storagePort] = storageAddress.split(":");
const projectId = "demo-itemhub-rules";
let environment;

function itemFor(uid) {
  const timestamp = Timestamp.now();
  const name = `${uid}@example.com`;
  return {
    nome: "Item de teste",
    nomeNormalizado: "item de teste",
    descricao: "",
    categoria: "Geral",
    categoriaId: "cat-1",
    localizacao: "Estante",
    localizacaoId: "loc-1",
    preco: null,
    quantidade: 5,
    quantidadeMinima: 2,
    unidade: "un",
    fornecedor: "",
    code: "IT-1",
    status: "DISPONIVEL",
    imagemUrl: null,
    criadoPor: uid,
    criadoPorNome: name,
    atualizadoPor: uid,
    atualizadoPorNome: name,
    criadoEm: timestamp,
    atualizadoEm: timestamp
  };
}

function actor(uid, role = "USER", extra = {}) {
  return environment.authenticatedContext(uid, {
    email: `${uid}@example.com`,
    email_verified: true,
    role,
    blocked: false,
    ...extra
  });
}

function itemUpdate(uid, quantity) {
  return {
    quantidade: quantity,
    atualizadoPor: uid,
    atualizadoPorNome: `${uid}@example.com`,
    atualizadoEm: Timestamp.now()
  };
}

function taxonomyFor(uid) {
  const timestamp = Timestamp.now();
  const name = `${uid}@example.com`;
  return {
    nome: "Registro de teste",
    nomeNormalizado: "registro de teste",
    criadoPor: uid,
    criadoPorNome: name,
    atualizadoPor: uid,
    atualizadoPorNome: name,
    criadoEm: timestamp,
    atualizadoEm: timestamp
  };
}

before(async () => {
  environment = await initializeTestEnvironment({
    projectId,
    firestore: {
      host: firestoreHost,
      port: Number(firestorePort),
      rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8")
    },
    storage: {
      host: storageHost,
      port: Number(storagePort),
      rules: readFileSync(new URL("../storage.rules", import.meta.url), "utf8")
    }
  });
});

after(async () => {
  await environment?.cleanup();
});

test("items: authorized accounts share edits; only moderator and admin can delete", async () => {
  const owner = actor("owner").firestore();
  const other = actor("other").firestore();
  const viewer = actor("viewer", "VIEWER").firestore();
  const moderator = actor("moderator", "MODERATOR").firestore();
  const admin = actor("item-admin", "ADMIN").firestore();
  const superAdmin = actor("item-super", "SUPER_ADMIN").firestore();
  const itemRef = doc(owner, "items", "owned-item");

  await assertSucceeds(setDoc(itemRef, itemFor("owner")));
  await assertSucceeds(getDoc(doc(other, "items", "owned-item")));
  await assertSucceeds(updateDoc(doc(other, "items", "owned-item"), itemUpdate("other", 6)));
  await assertFails(updateDoc(doc(viewer, "items", "owned-item"), itemUpdate("viewer", 7)));
  await assertFails(deleteDoc(doc(other, "items", "owned-item")));
  await assertSucceeds(updateDoc(doc(admin, "items", "owned-item"), itemUpdate("item-admin", 8)));
  await assertSucceeds(updateDoc(doc(superAdmin, "items", "owned-item"), itemUpdate("item-super", 9)));
  for (const [role, context] of [
    ["USER", other],
    ["VIEWER", viewer],
    ["MODERATOR", moderator],
    ["ADMIN", admin],
    ["SUPER_ADMIN", superAdmin]
  ]) {
    const ref = doc(context, "items", `delete-${role.toLowerCase()}`);
    await environment.withSecurityRulesDisabled(async disabled => {
      await setDoc(doc(disabled.firestore(), "items", `delete-${role.toLowerCase()}`), itemFor("owner"));
    });
    if (["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(role)) {
      await assertSucceeds(deleteDoc(ref));
    } else {
      await assertFails(deleteDoc(ref));
    }
  }
});

test("item: unverified users, forged ownership, and unknown collections are denied", async () => {
  const unverified = environment.authenticatedContext("unverified", {
    email_verified: false
  }).firestore();
  const blocked = environment.authenticatedContext("blocked", {
    email_verified: true,
    blocked: true
  }).firestore();
  const attacker = actor("attacker").firestore();

  await assertFails(getDoc(doc(unverified, "items", "owned-item")));
  await assertFails(getDoc(doc(blocked, "items", "owned-item")));
  await assertFails(setDoc(doc(attacker, "items", "forged-item"), itemFor("owner")));
  await assertFails(setDoc(doc(attacker, "private-data", "probe"), { value: "x" }));
});

test("taxonomy: only moderators and admins can create, edit, or delete", async () => {
  const user = actor("taxonomy-user").firestore();
  const viewer = actor("taxonomy-viewer", "VIEWER").firestore();
  const moderator = actor("taxonomy-moderator", "MODERATOR").firestore();
  const admin = actor("taxonomy-admin", "ADMIN").firestore();
  const superAdmin = actor("taxonomy-super", "SUPER_ADMIN").firestore();
  const categoryRef = doc(moderator, "categories", "category-1");

  await assertFails(setDoc(doc(user, "categories", "denied"), taxonomyFor("taxonomy-user")));
  await assertFails(setDoc(doc(viewer, "locations", "denied"), taxonomyFor("taxonomy-viewer")));
  await assertSucceeds(setDoc(categoryRef, taxonomyFor("taxonomy-moderator")));
  await assertSucceeds(updateDoc(categoryRef, {
    nome: "Categoria renomeada",
    nomeNormalizado: "categoria renomeada",
    atualizadoPor: "taxonomy-moderator",
    atualizadoPorNome: "taxonomy-moderator@example.com",
    atualizadoEm: Timestamp.now()
  }));
  await assertFails(updateDoc(categoryRef, {
    criadoPor: "forged",
    nome: "Alteração inválida"
  }));
  await assertSucceeds(deleteDoc(categoryRef));
  await assertSucceeds(setDoc(doc(admin, "locations", "admin-location"), taxonomyFor("taxonomy-admin")));
  await assertSucceeds(setDoc(doc(superAdmin, "categories", "super-category"), taxonomyFor("taxonomy-super")));
  await assertSucceeds(deleteDoc(doc(admin, "locations", "admin-location")));
  await assertSucceeds(deleteDoc(doc(superAdmin, "categories", "super-category")));
});

test("stock movements: users can add shared records but cannot edit or delete", async () => {
  const user = actor("movement-user").firestore();
  const moderator = actor("movement-moderator", "MODERATOR").firestore();
  const admin = actor("movement-admin", "ADMIN").firestore();
  const movement = {
    itemId: "movement-item",
    itemName: "Item de teste",
    quantity: 1,
    prevQuantity: 5,
    nextQuantity: 4,
    type: "SAIDA",
    reason: "Uso",
    criadoPor: "movement-user",
    userName: "movement-user@example.com",
    criadoEm: Timestamp.now()
  };

  await environment.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "items", "movement-item"), itemFor("movement-user"));
  });
  await assertSucceeds(setDoc(doc(user, "stockMovements", "movement-1"), movement));
  await assertFails(updateDoc(doc(user, "stockMovements", "movement-1"), { reason: "edited" }));
  await assertFails(deleteDoc(doc(moderator, "stockMovements", "movement-1")));
  await assertSucceeds(deleteDoc(doc(admin, "stockMovements", "movement-1")));
});

test("user profiles: users cannot change their own role; admins can read profiles", async () => {
  const user = actor("profile-user").firestore();
  const other = actor("profile-other").firestore();
  const admin = actor("profile-admin", "ADMIN", { admin: true }).firestore();
  const profile = {
    displayName: "profile-user@example.com",
    email: "profile-user@example.com",
    photoURL: "",
    role: "USER",
    active: true,
    criadoEm: Timestamp.now(),
    ultimoAcessoEm: Timestamp.now()
  };

  await assertSucceeds(setDoc(doc(user, "users", "profile-user"), profile));
  await assertSucceeds(getDoc(doc(user, "users", "profile-user")));
  await assertFails(getDoc(doc(other, "users", "profile-user")));
  await assertSucceeds(getDoc(doc(admin, "users", "profile-user")));
  await assertFails(updateDoc(doc(user, "users", "profile-user"), { role: "ADMIN" }));
});

test("audit logs: admin reads; only super admin can delete", async () => {
  const user = actor("audit-user").firestore();
  const admin = actor("audit-admin", "ADMIN", { admin: true }).firestore();
  const superAdmin = actor("audit-super", "SUPER_ADMIN", { admin: true }).firestore();
  const record = {
    userId: "audit-user",
    userName: "audit-user@example.com",
    userRole: "USER",
    action: "CREATE",
    entity: "Item",
    entityId: "item-1",
    details: "Criou um item",
    changes: [],
    criadoEm: Timestamp.now()
  };

  await assertSucceeds(setDoc(doc(user, "auditLogs", "audit-1"), record));
  await assertSucceeds(getDoc(doc(admin, "auditLogs", "audit-1")));
  await assertFails(deleteDoc(doc(admin, "auditLogs", "audit-1")));
  await assertSucceeds(deleteDoc(doc(superAdmin, "auditLogs", "audit-1")));
});

test("storage: ownership, MIME allowlist, and 5 MiB limit are enforced", async () => {
  const owner = environment.authenticatedContext("owner", {
    email_verified: true
  }).storage();
  const other = environment.authenticatedContext("other", {
    email_verified: true
  }).storage();
  const blocked = environment.authenticatedContext("blocked", {
    email_verified: true,
    blocked: true
  }).storage();

  await assertSucceeds(uploadBytes(
    ref(owner, "item-images/owner/item-1/photo.png"),
    new Uint8Array([0x89, 0x50, 0x4e, 0x47]),
    { contentType: "image/png" }
  ));
  await assertFails(uploadBytes(
    ref(other, "item-images/owner/item-1/other.png"),
    new Uint8Array([1, 2, 3]),
    { contentType: "image/png" }
  ));
  await assertFails(uploadBytes(
    ref(blocked, "item-images/blocked/item-1/blocked.png"),
    new Uint8Array([1, 2, 3]),
    { contentType: "image/png" }
  ));
  await assertFails(uploadBytes(
    ref(owner, "item-images/owner/item-1/active.svg"),
    new Uint8Array([1, 2, 3]),
    { contentType: "image/svg+xml" }
  ));
  await assertFails(uploadBytes(
    ref(owner, "item-images/owner/item-1/large.png"),
    new Uint8Array(5 * 1024 * 1024 + 1),
    { contentType: "image/png" }
  ));
});
