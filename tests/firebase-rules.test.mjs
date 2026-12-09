import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { deleteDoc, doc, getDoc, setDoc, Timestamp, updateDoc } from "firebase/firestore";
import { deleteObject, getBytes, ref, uploadBytes } from "firebase/storage";

const firestoreAddress = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
const storageAddress = process.env.FIREBASE_STORAGE_EMULATOR_HOST || "127.0.0.1:9199";
const [firestoreHost, firestorePort] = firestoreAddress.split(":");
const [storageHost, storagePort] = storageAddress.split(":");
const projectId = "demo-itemhub-rules";
let environment;

function itemFor(uid = "seed") {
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
    atualizadoEm: timestamp,
  };
}

function profileFor(uid, role = "USER", status = "APPROVED") {
  return {
    displayName: `${uid}@example.com`,
    email: `${uid}@example.com`,
    role,
    active: status === "APPROVED",
    status,
    criadoEm: Timestamp.now(),
  };
}

async function actor(uid, role = "USER", claims = {}, seedProfile = true) {
  if (seedProfile) {
    await environment.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "users", uid), profileFor(uid, role));
    });
  }
  return environment.authenticatedContext(uid, {
    email: `${uid}@example.com`,
    email_verified: true,
    approved: true,
    blocked: false,
    role,
    firebase: ["ADMIN", "SUPER_ADMIN"].includes(role) ? { sign_in_second_factor: "totp" } : {},
    ...claims,
  });
}

async function seed(collection, id, data) {
  await environment.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), collection, id), data);
  });
}

before(async () => {
  environment = await initializeTestEnvironment({
    projectId,
    firestore: {
      host: firestoreHost,
      port: Number(firestorePort),
      rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8"),
    },
    storage: {
      host: storageHost,
      port: Number(storagePort),
      rules: readFileSync(new URL("../storage.rules", import.meta.url), "utf8"),
    },
  });
});

after(async () => {
  await environment?.cleanup();
});

test("approved roles can read inventory but all direct writes are denied", async () => {
  await seed("items", "shared-item", itemFor());
  for (const [role, uid] of [
    ["VIEWER", "item-viewer"],
    ["USER", "item-user"],
    ["MODERATOR", "item-moderator"],
    ["ADMIN", "item-admin"],
    ["SUPER_ADMIN", "item-super"],
  ]) {
    const database = (await actor(uid, role)).firestore();
    const item = doc(database, "items", "shared-item");
    assert.equal((await assertSucceeds(getDoc(item))).exists(), true);
    await assertFails(setDoc(doc(database, "items", `write-${uid}`), itemFor(uid)));
    await assertFails(setDoc(item, { ...itemFor(uid), quantidade: 7 }));
    await assertFails(deleteDoc(item));
  }
});

test("unauthenticated users are denied and admin TOTP enforcement is staged", async () => {
  await seed("items", "mfa-protected-item", itemFor());
  const anonymous = environment.unauthenticatedContext().firestore();
  const adminWithoutTotp = (
    await actor("admin-without-totp", "ADMIN", {
      firebase: {},
    })
  ).firestore();

  await assertFails(getDoc(doc(anonymous, "items", "mfa-protected-item")));
  await assertSucceeds(getDoc(doc(adminWithoutTotp, "items", "mfa-protected-item")));
  await seed("auditLogs", "mfa-audit", { action: "ROLE_CHANGE", entity: "User" });
  await seed("system", "security-config", { requireAdminTotp: true });
  await assertFails(getDoc(doc(adminWithoutTotp, "auditLogs", "mfa-audit")));
  const adminWithTotp = (await actor("admin-with-totp", "ADMIN")).firestore();
  await assertSucceeds(getDoc(doc(adminWithTotp, "auditLogs", "mfa-audit")));
  await assertFails(
    setDoc(doc(adminWithoutTotp, "items", "extra-field"), {
      ...itemFor("admin-without-totp"),
      unexpectedField: "not allowed",
    })
  );
});

test("unverified, blocked, and missing-profile users cannot read protected data", async () => {
  await seed("items", "protected-item", itemFor());
  const unverified = environment
    .authenticatedContext("unverified", {
      email_verified: false,
      approved: true,
    })
    .firestore();
  const blocked = (await actor("blocked-user", "ADMIN", { blocked: true })).firestore();
  const noProfile = (await actor("no-profile", "ADMIN", {}, false)).firestore();

  await assertFails(getDoc(doc(unverified, "items", "protected-item")));
  await assertFails(getDoc(doc(blocked, "items", "protected-item")));
  await assertFails(getDoc(doc(noProfile, "items", "protected-item")));
  await assertFails(setDoc(doc(blocked, "items", "forged"), itemFor("blocked-user")));
});

test("live user profile status and role override stale token claims", async () => {
  await seed("items", "live-role-item", itemFor());
  const staleAdmin = (await actor("stale-admin", "ADMIN")).firestore();
  const item = doc(staleAdmin, "items", "live-role-item");
  await assertSucceeds(getDoc(item));

  await environment.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "users", "stale-admin"), {
      ...profileFor("stale-admin", "VIEWER"),
      status: "APPROVED",
      active: true,
    });
  });
  await assertSucceeds(getDoc(item));
  await assertFails(setDoc(doc(staleAdmin, "items", "viewer-write"), itemFor("stale-admin")));

  await environment.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "users", "stale-admin"), {
      ...profileFor("stale-admin", "ADMIN", "BLOCKED"),
      active: false,
    });
  });
  await assertFails(getDoc(item));
});

test("pending users can read their own request but cannot write protected records", async () => {
  const uid = "pending-user";
  await seed("users", uid, profileFor(uid, "USER", "PENDING"));
  await seed("accessRequests", uid, {
    userId: uid,
    status: "PENDING",
    requestedAt: Timestamp.now(),
  });
  const pending = environment
    .authenticatedContext(uid, {
      email: `${uid}@example.com`,
      email_verified: true,
      approved: false,
      role: "USER",
    })
    .firestore();

  assert.equal((await assertSucceeds(getDoc(doc(pending, "users", uid)))).exists(), true);
  assert.equal((await assertSucceeds(getDoc(doc(pending, "accessRequests", uid)))).exists(), true);
  await assertFails(getDoc(doc(pending, "accessRequests", "someone-else")));
  await assertFails(setDoc(doc(pending, "users", uid), profileFor(uid, "ADMIN")));
  await assertFails(setDoc(doc(pending, "accessRequests", uid), { status: "APPROVED" }));
  await assertFails(setDoc(doc(pending, "items", "pending-write"), itemFor(uid)));
});

test("taxonomy and stock movement client writes are blocked", async () => {
  await seed("categories", "visible-category", { nome: "Geral" });
  await seed("stockMovements", "visible-movement", { itemId: "shared-item" });
  const user = (await actor("taxonomy-user", "USER")).firestore();
  const moderator = (await actor("taxonomy-moderator", "MODERATOR")).firestore();
  const admin = (await actor("taxonomy-admin", "ADMIN")).firestore();

  await assertSucceeds(getDoc(doc(user, "categories", "visible-category")));
  await assertSucceeds(getDoc(doc(user, "stockMovements", "visible-movement")));
  for (const [index, database] of [user, moderator, admin].entries()) {
    await assertFails(setDoc(doc(database, "categories", `new-category-${index}`), { nome: "Nope" }));
    await assertFails(setDoc(doc(database, "locations", `new-location-${index}`), { nome: "Nope" }));
    await assertFails(
      setDoc(doc(database, "stockMovements", `new-movement-${index}`), { itemId: "shared-item" })
    );
  }
});

test("user profiles are readable by owner/admin and immutable to clients", async () => {
  await seed("users", "profile-user", profileFor("profile-user"));
  const owner = (await actor("profile-user")).firestore();
  const other = (await actor("profile-other")).firestore();
  const admin = (await actor("profile-admin", "ADMIN")).firestore();

  await assertSucceeds(getDoc(doc(owner, "users", "profile-user")));
  await assertSucceeds(getDoc(doc(admin, "users", "profile-user")));
  await assertFails(getDoc(doc(other, "users", "profile-user")));
  await assertFails(setDoc(doc(owner, "users", "profile-user"), { role: "ADMIN" }));
  await assertFails(setDoc(doc(admin, "users", "profile-user"), { role: "VIEWER" }));
  await assertFails(deleteDoc(doc(admin, "users", "profile-user")));
});

test("audit records are admin-readable and immutable to all clients", async () => {
  await seed("auditLogs", "audit-1", {
    userId: "actor",
    action: "CREATE",
    entity: "Item",
    criadoEm: Timestamp.now(),
  });
  const viewer = (await actor("audit-viewer", "VIEWER")).firestore();
  const user = (await actor("audit-user", "USER")).firestore();
  const admin = (await actor("audit-admin", "ADMIN")).firestore();
  const superAdmin = (await actor("audit-super", "SUPER_ADMIN")).firestore();

  await assertSucceeds(getDoc(doc(admin, "auditLogs", "audit-1")));
  await assertSucceeds(getDoc(doc(superAdmin, "auditLogs", "audit-1")));
  await assertFails(getDoc(doc(viewer, "auditLogs", "audit-1")));
  await assertFails(getDoc(doc(user, "auditLogs", "audit-1")));
  for (const [index, database] of [viewer, user, admin, superAdmin].entries()) {
    await assertFails(
      setDoc(doc(database, "auditLogs", `forged-${index}`), {
        userId: "attacker",
        action: "ROLE_CHANGE",
      })
    );
    await assertFails(deleteDoc(doc(database, "auditLogs", "audit-1")));
  }
});

test("notifications retain scoped reads while item image writes remain server-only", async () => {
  await seed("notifications", "shared", { title: "Aviso", audience: "ALL", isRead: false });
  await seed("notifications", "admin-only", { title: "Admin", audience: "ADMIN", isRead: false });
  const user = (await actor("notification-user", "USER")).firestore();
  const admin = (await actor("notification-admin", "ADMIN")).firestore();
  await assertSucceeds(getDoc(doc(user, "notifications", "shared")));
  await assertFails(getDoc(doc(user, "notifications", "admin-only")));
  await assertSucceeds(getDoc(doc(admin, "notifications", "admin-only")));
  await assertSucceeds(updateDoc(doc(user, "notifications", "shared"), { isRead: true }));
  await assertFails(
    updateDoc(doc(user, "notifications", "shared"), {
      isRead: true,
      audience: "ADMIN",
    })
  );

  const ownerStorage = (await actor("image-owner", "USER")).storage();
  const pendingStorage = environment
    .authenticatedContext("image-pending", {
      email_verified: true,
      approved: false,
    })
    .storage();
  const image = ref(ownerStorage, "item-images/image-owner/item-1/photo.png");
  await assertFails(
    uploadBytes(image, new Uint8Array([0x89, 0x50, 0x4e, 0x47]), {
      contentType: "image/png",
    })
  );
  await assertFails(deleteObject(image));
  await assertFails(getBytes(ref(pendingStorage, "item-images/image-owner/item-1/photo.png")));
});
