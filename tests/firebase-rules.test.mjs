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

test("item: reads are authenticated; only its owner or admin can update/delete", async () => {
  const owner = environment.authenticatedContext("owner", {
    email_verified: true
  }).firestore();
  const other = environment.authenticatedContext("other", {
    email_verified: true,
    role: "USER",
    admin: false,
    blocked: false
  }).firestore();
  const itemRef = doc(owner, "items", "owned-item");

  await assertSucceeds(setDoc(itemRef, itemFor("owner")));
  await assertSucceeds(getDoc(doc(other, "items", "owned-item")));
  await assertFails(updateDoc(doc(other, "items", "owned-item"), { quantidade: 6 }));
  await assertFails(deleteDoc(doc(other, "items", "owned-item")));
  await assertSucceeds(updateDoc(itemRef, {
    quantidade: 6,
    atualizadoEm: Timestamp.now()
  }));
});

test("item: unverified users, forged ownership, and unknown collections are denied", async () => {
  const unverified = environment.authenticatedContext("unverified", {
    email_verified: false
  }).firestore();
  const blocked = environment.authenticatedContext("blocked", {
    email_verified: true,
    blocked: true
  }).firestore();
  const attacker = environment.authenticatedContext("attacker", {
    email_verified: true
  }).firestore();

  await assertFails(getDoc(doc(unverified, "items", "owned-item")));
  await assertFails(getDoc(doc(blocked, "items", "owned-item")));
  await assertFails(setDoc(doc(attacker, "items", "forged-item"), itemFor("owner")));
  await assertFails(setDoc(doc(attacker, "private-data", "probe"), { value: "x" }));
});

test("item: custom admin claim permits controlled inventory administration", async () => {
  const admin = environment.authenticatedContext("admin", {
    email_verified: true,
    role: "ADMIN",
    admin: true
  }).firestore();
  const itemRef = doc(admin, "items", "owner-item");

  await environment.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "items", "owner-item"), itemFor("owner"));
  });
  await assertSucceeds(updateDoc(itemRef, {
    quantidade: 7,
    atualizadoEm: Timestamp.now()
  }));
  await assertSucceeds(deleteDoc(itemRef));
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
