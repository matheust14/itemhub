import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import {
  deleteDoc,
  doc,
  collection,
  deleteField,
  getDocs,
  getDoc,
  query,
  setDoc,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch
} from "firebase/firestore";
import { deleteObject, getBytes, ref, uploadBytes } from "firebase/storage";

const firestoreAddress = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
const storageAddress = process.env.FIREBASE_STORAGE_EMULATOR_HOST || "127.0.0.1:9199";
const [firestoreHost, firestorePort] = firestoreAddress.split(":");
const [storageHost, storagePort] = storageAddress.split(":");
const projectId = "demo-itemhub-rules";
let environment;

function itemFor(uid) {
  const timestamp = serverTimestamp();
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

async function actor(uid, role = "USER", extra = {}, seedProfile = true) {
  if (seedProfile) {
    await environment.withSecurityRulesDisabled(async context => {
      const profileRef = doc(context.firestore(), "users", uid);
      if ((await getDoc(profileRef)).exists()) return;
      await setDoc(profileRef, {
        ...profileFor(uid, role),
        status: "APPROVED"
      });
    });
  }
  return environment.authenticatedContext(uid, {
    email: `${uid}@example.com`,
    email_verified: true,
    approved: true,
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
    atualizadoEm: serverTimestamp()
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

function movementFor(uid) {
  return {
    itemId: "movement-item",
    itemName: "Item de teste",
    quantity: 1,
    prevQuantity: 5,
    nextQuantity: 4,
    type: "SAIDA",
    reason: "Uso",
    criadoPor: uid,
    userName: `${uid}@example.com`,
    criadoEm: Timestamp.now()
  };
}

function profileFor(uid, role) {
  const timestamp = Timestamp.now();
  return {
    displayName: `${uid}@example.com`,
    email: `${uid}@example.com`,
    photoURL: "",
    role,
    active: true,
    criadoEm: timestamp,
    ultimoAcessoEm: timestamp
  };
}

function pendingProfileFor(uid) {
  const timestamp = Timestamp.now();
  return {
    displayName: `${uid}@example.com`,
    email: `${uid}@example.com`,
    photoURL: "",
    provider: "password",
    status: "PENDING",
    role: "USER",
    active: true,
    requestedAt: timestamp,
    criadoEm: timestamp
  };
}

function accessRequestFor(uid) {
  const timestamp = Timestamp.now();
  return {
    userId: uid,
    displayName: `${uid}@example.com`,
    email: `${uid}@example.com`,
    photoURL: "",
    provider: "password",
    status: "PENDING",
    requestedAt: timestamp,
    requestCount: 1,
    lastRequestAt: timestamp
  };
}

function auditFor(uid, role = "USER", action = "CREATE", entity = "Item", entityId) {
  return {
    userId: uid,
    userName: `${uid}@example.com`,
    userRole: role,
    action,
    entity,
    entityId: entityId || (action === "LOGIN" ? uid : "entity-1"),
    details: "Evento de teste",
    changes: [],
    criadoEm: serverTimestamp()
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
  const viewer = (await actor("viewer", "VIEWER")).firestore();
  const owner = (await actor("owner")).firestore();
  const other = (await actor("other")).firestore();
  const moderator = (await actor("moderator", "MODERATOR")).firestore();
  const admin = (await actor("item-admin", "ADMIN")).firestore();
  const superAdmin = (await actor("item-super", "SUPER_ADMIN")).firestore();
  const itemRef = doc(owner, "items", "owned-item");

  await assertSucceeds(setDoc(itemRef, itemFor("owner")));
  await assertSucceeds(getDoc(doc(other, "items", "owned-item")));
  await assertSucceeds(updateDoc(doc(other, "items", "owned-item"), itemUpdate("other", 6)));
  await assertFails(updateDoc(doc(viewer, "items", "owned-item"), itemUpdate("viewer", 7)));
  await assertFails(updateDoc(doc(other, "items", "owned-item"), {
    ...itemUpdate("other", 7),
    criadoPorNome: "other@example.com"
  }));
  await assertFails(updateDoc(doc(other, "items", "owned-item"), {
    ...itemUpdate("other", 7),
    criadoPor: "other"
  }));
  await assertFails(updateDoc(doc(other, "items", "owned-item"), {
    ...itemUpdate("other", 7),
    criadoEm: Timestamp.now()
  }));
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

  for (const [role, uid] of [
    ["VIEWER", "item-create-viewer"],
    ["USER", "item-create-user"],
    ["MODERATOR", "item-create-moderator"],
    ["ADMIN", "item-create-admin"],
    ["SUPER_ADMIN", "item-create-super"]
  ]) {
    const ref = doc((await actor(uid, role)).firestore(), "items", `create-${role.toLowerCase()}`);
    if (role === "VIEWER") await assertFails(setDoc(ref, itemFor(uid)));
    else {
      await assertSucceeds(setDoc(ref, itemFor(uid)));
      await assertSucceeds(updateDoc(ref, itemUpdate(uid, 6)));
      await assertSucceeds(getDoc(ref));
    }
  }
  for (const [role, uid] of [
    ["VIEWER", "item-read-viewer"],
    ["USER", "item-read-user"],
    ["MODERATOR", "item-read-moderator"],
    ["ADMIN", "item-read-admin"],
    ["SUPER_ADMIN", "item-read-super"]
  ]) {
    await assertSucceeds(getDoc(doc((await actor(uid, role)).firestore(), "items", "owned-item")));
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
  const attacker = (await actor("attacker")).firestore();

  await assertFails(getDoc(doc(unverified, "items", "owned-item")));
  await assertFails(getDoc(doc(blocked, "items", "owned-item")));
  await assertFails(setDoc(doc(attacker, "items", "forged-item"), itemFor("owner")));
  const missingAuthors = itemFor("attacker");
  delete missingAuthors.criadoPorNome;
  delete missingAuthors.atualizadoPor;
  delete missingAuthors.atualizadoPorNome;
  await assertFails(setDoc(doc(attacker, "items", "missing-authors"), missingAuthors));
  await assertFails(setDoc(doc(attacker, "private-data", "probe"), { value: "x" }));
});

test("live user profiles override stale claims for Firestore and Storage", async () => {
  const uid = "stale-admin";
  const database = (await actor(uid, "ADMIN")).firestore();
  const objectRef = ref((await actor(uid, "ADMIN")).storage(), `item-images/${uid}/item-1/test.png`);
  const profileRef = doc(database, "users", uid);
  const itemRef = doc(database, "items", "live-role-item");

  await environment.withSecurityRulesDisabled(async context => {
    const disabled = context.firestore();
    await setDoc(doc(disabled, "users", uid), {
      ...profileFor(uid, "ADMIN"),
      status: "APPROVED"
    });
    await setDoc(doc(disabled, "items", "live-role-item"), itemFor("owner"));
  });
  await assertSucceeds(uploadBytes(objectRef, new Uint8Array([1, 2, 3]), { contentType: "image/png" }));

  await environment.withSecurityRulesDisabled(async context => {
    await updateDoc(doc(context.firestore(), "users", uid), { role: "VIEWER" });
  });
  await assertSucceeds(getDoc(itemRef));
  await assertFails(updateDoc(itemRef, itemUpdate(uid, 10)));
  const viewerUploadRef = ref(
    (await actor(uid, "ADMIN")).storage(),
    `item-images/${uid}/item-1/viewer-upload.png`
  );
  await assertFails(uploadBytes(viewerUploadRef, new Uint8Array([4, 5, 6]), { contentType: "image/png" }));
  await assertFails(deleteObject(objectRef));

  await environment.withSecurityRulesDisabled(async context => {
    await updateDoc(doc(context.firestore(), "users", uid), {
      role: "ADMIN",
      active: false,
      status: "BLOCKED"
    });
  });
  await assertFails(getDoc(itemRef));
  await assertFails(getBytes(objectRef));
  await assertFails(setDoc(doc(database, "items", "blocked-write"), itemFor(uid)));
});

test("approved claims cannot bypass a missing user profile", async () => {
  const uid = "missing-profile";
  const database = (await actor(uid, "ADMIN", {}, false)).firestore();
  const storage = (await actor(uid, "ADMIN", {}, false)).storage();
  const itemRef = doc(database, "items", "missing-profile-item");
  const imageRef = ref(storage, `item-images/${uid}/item-1/test.png`);

  await environment.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "items", "missing-profile-item"), itemFor("owner"));
  });

  await assertFails(getDoc(itemRef));
  await assertFails(uploadBytes(imageRef, new Uint8Array([1, 2, 3]), { contentType: "image/png" }));
});

test("pending users are isolated from business data and can only create/read their own request", async () => {
  const pending = environment.authenticatedContext("pending-user", {
    email: "pending-user@example.com",
    email_verified: true,
    approved: false,
    blocked: false,
    role: "USER"
  });
  const pendingDb = pending.firestore();
  const pendingStorage = pending.storage();
  const approvedDb = (await actor("approved-reader")).firestore();
  await environment.withSecurityRulesDisabled(async context => {
    const disabled = context.firestore();
    await setDoc(doc(disabled, "items", "pending-test-item"), itemFor("approved-reader"));
    await setDoc(doc(disabled, "stockMovements", "pending-test-movement"), movementFor("approved-reader"));
    await setDoc(doc(disabled, "categories", "pending-test-category"), taxonomyFor("approved-reader"));
    await setDoc(doc(disabled, "locations", "pending-test-location"), taxonomyFor("approved-reader"));
    await setDoc(doc(disabled, "notifications", "admin-only"), {
      title: "Solicitação", message: "Pedido de acesso", type: "INFO", isRead: false,
      audience: "ADMIN", criadoPor: "pending-user", criadoEm: Timestamp.now()
    });
    await setDoc(doc(disabled, "notifications", "shared"), {
      title: "Compartilhada", message: "Aviso geral", type: "INFO", isRead: false,
      audience: "ALL", criadoPor: "approved-reader", criadoEm: Timestamp.now()
    });
    await setDoc(doc(disabled, "auditLogs", "pending-test-audit"), auditFor("approved-reader"));
  });

  for (const [collectionName, id] of [
    ["items", "pending-test-item"],
    ["stockMovements", "pending-test-movement"],
    ["categories", "pending-test-category"],
    ["locations", "pending-test-location"],
    ["notifications", "shared"],
    ["notifications", "admin-only"],
    ["auditLogs", "pending-test-audit"]
  ]) {
    await assertFails(getDoc(doc(pendingDb, collectionName, id)));
  }
  await assertFails(setDoc(doc(pendingDb, "items", "pending-write"), itemFor("pending-user")));
  await assertFails(setDoc(doc(pendingDb, "stockMovements", "pending-write"), movementFor("pending-user")));
  await assertFails(uploadBytes(
    ref(pendingStorage, "item-images/pending-user/item-1/pending.png"),
    new Uint8Array([1, 2, 3]),
    { contentType: "image/png" }
  ));

  await assertFails(setDoc(doc(pendingDb, "users", "pending-user"), {
    ...pendingProfileFor("pending-user"),
    status: "APPROVED",
    role: "ADMIN",
    decidedBy: "pending-user"
  }));
  await assertSucceeds(setDoc(doc(pendingDb, "users", "pending-user"), pendingProfileFor("pending-user")));
  await assertSucceeds(getDoc(doc(pendingDb, "users", "pending-user")));
  await assertFails(updateDoc(doc(pendingDb, "users", "pending-user"), { role: "ADMIN" }));
  await assertFails(updateDoc(doc(pendingDb, "users", "pending-user"), { status: "APPROVED" }));
  await assertFails(updateDoc(doc(pendingDb, "users", "pending-user"), { decidedBy: "pending-user" }));

  await assertFails(setDoc(doc(pendingDb, "accessRequests", "pending-user"), {
    ...accessRequestFor("pending-user"),
    decidedBy: "pending-user"
  }));
  await assertSucceeds(setDoc(doc(pendingDb, "accessRequests", "pending-user"), accessRequestFor("pending-user")));
  await assertSucceeds(getDoc(doc(pendingDb, "accessRequests", "pending-user")));
  await assertFails(updateDoc(doc(pendingDb, "accessRequests", "pending-user"), { status: "APPROVED" }));
  await assertFails(updateDoc(doc(pendingDb, "accessRequests", "pending-user"), { decidedBy: "pending-user" }));
  await assertFails(deleteDoc(doc(pendingDb, "accessRequests", "pending-user")));
  await assertFails(getDoc(doc(pendingDb, "accessRequests", "someone-else")));
  await assertFails(setDoc(doc(pendingDb, "accessRequests", "someone-else"), accessRequestFor("someone-else")));

  const admin = (await actor("approval-admin", "ADMIN")).firestore();
  await assertSucceeds(getDoc(doc(admin, "accessRequests", "pending-user")));
  await assertFails(updateDoc(doc(admin, "accessRequests", "pending-user"), { status: "APPROVED" }));
  await assertFails(getDoc(doc(approvedDb, "notifications", "admin-only")));
  await assertFails(updateDoc(doc(approvedDb, "notifications", "admin-only"), { isRead: true }));
  await assertSucceeds(getDoc(doc(admin, "notifications", "admin-only")));
  await assertSucceeds(updateDoc(doc(admin, "notifications", "admin-only"), { isRead: true }));
  await assertSucceeds(getDoc(doc(approvedDb, "notifications", "shared")));
  const generalNotifications = await getDocs(query(
    collection(approvedDb, "notifications"),
    where("audience", "==", "ALL")
  ));
  assert.equal(generalNotifications.docs.some((entry) => entry.id === "admin-only"), false);
});

test("taxonomy: only moderators and admins can create, edit, or delete", async () => {
  const user = (await actor("taxonomy-user")).firestore();
  const viewer = (await actor("taxonomy-viewer", "VIEWER")).firestore();
  const moderator = (await actor("taxonomy-moderator", "MODERATOR")).firestore();
  const admin = (await actor("taxonomy-admin", "ADMIN")).firestore();
  const superAdmin = (await actor("taxonomy-super", "SUPER_ADMIN")).firestore();
  const categoryRef = doc(moderator, "categories", "category-1");

  await assertFails(setDoc(doc(user, "categories", "denied"), taxonomyFor("taxonomy-user")));
  await assertFails(setDoc(doc(viewer, "locations", "denied"), taxonomyFor("taxonomy-viewer")));
  const missingTaxonomyAuthors = taxonomyFor("taxonomy-moderator");
  delete missingTaxonomyAuthors.criadoPorNome;
  delete missingTaxonomyAuthors.atualizadoPor;
  delete missingTaxonomyAuthors.atualizadoPorNome;
  await assertFails(setDoc(doc(moderator, "categories", "missing-authors"), missingTaxonomyAuthors));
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
  await assertFails(updateDoc(categoryRef, {
    criadoEm: Timestamp.now(),
    nome: "Data de criação alterada"
  }));
  await assertSucceeds(deleteDoc(categoryRef));
  await assertSucceeds(setDoc(doc(admin, "locations", "admin-location"), taxonomyFor("taxonomy-admin")));
  await assertSucceeds(setDoc(doc(superAdmin, "categories", "super-category"), taxonomyFor("taxonomy-super")));
  await assertSucceeds(deleteDoc(doc(admin, "locations", "admin-location")));
  await assertSucceeds(deleteDoc(doc(superAdmin, "categories", "super-category")));

  for (const [role, uid] of [
    ["VIEWER", "tax-viewer"],
    ["USER", "tax-user"],
    ["MODERATOR", "tax-moderator"],
    ["ADMIN", "tax-admin"],
    ["SUPER_ADMIN", "tax-super"]
  ]) {
    const context = (await actor(uid, role)).firestore();
    const category = doc(context, "categories", `matrix-${role.toLowerCase()}`);
    const location = doc(context, "locations", `matrix-${role.toLowerCase()}`);
    const allowed = ["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(role);
    await assertSucceeds(getDoc(doc(context, "categories", "category-1")));
    await assertSucceeds(getDoc(doc(context, "locations", "admin-location")));
    if (allowed) {
      await assertSucceeds(setDoc(category, taxonomyFor(uid)));
      await assertSucceeds(setDoc(location, taxonomyFor(uid)));
      await assertSucceeds(updateDoc(category, {
        nome: "Categoria atualizada",
        nomeNormalizado: "categoria atualizada",
        atualizadoPor: uid,
        atualizadoPorNome: `${uid}@example.com`,
        atualizadoEm: Timestamp.now()
      }));
      await assertSucceeds(deleteDoc(category));
      await assertSucceeds(deleteDoc(location));
    } else {
      await assertFails(setDoc(category, taxonomyFor(uid)));
      await assertFails(setDoc(location, taxonomyFor(uid)));
      await assertFails(updateDoc(doc(context, "categories", "category-1"), {
        nome: "Alteração não autorizada",
        nomeNormalizado: "alteracao nao autorizada",
        atualizadoPor: uid,
        atualizadoPorNome: `${uid}@example.com`,
        atualizadoEm: Timestamp.now()
      }));
      await assertFails(deleteDoc(doc(context, "categories", "category-1")));
      await assertFails(deleteDoc(doc(context, "locations", "admin-location")));
    }
  }
});

test("stock movements: users can add shared records but cannot edit or delete", async () => {
  const user = (await actor("movement-user")).firestore();
  const moderator = (await actor("movement-moderator", "MODERATOR")).firestore();
  const admin = (await actor("movement-admin", "ADMIN")).firestore();
  await environment.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "items", "movement-item"), itemFor("movement-user"));
  });
  await assertSucceeds(setDoc(doc(user, "stockMovements", "movement-1"), movementFor("movement-user")));
  await assertSucceeds(setDoc(doc(user, "stockMovements", "zero-adjustment"), {
    ...movementFor("movement-user"),
    quantity: 0,
    nextQuantity: 0,
    type: "AJUSTE"
  }));
  await assertFails(setDoc(doc(user, "stockMovements", "zero-entry"), {
    ...movementFor("movement-user"),
    quantity: 0,
    type: "ENTRADA"
  }));
  await assertFails(updateDoc(doc(user, "stockMovements", "movement-1"), { reason: "edited" }));
  await assertFails(setDoc(doc((await actor("movement-viewer", "VIEWER")).firestore(), "stockMovements", "viewer"), movementFor("movement-viewer")));
  await assertFails(deleteDoc(doc(moderator, "stockMovements", "movement-1")));
  await assertSucceeds(deleteDoc(doc(admin, "stockMovements", "movement-1")));
  for (const [role, uid] of [
    ["VIEWER", "movement-read-viewer"],
    ["USER", "movement-matrix-user"],
    ["MODERATOR", "movement-matrix-moderator"],
    ["ADMIN", "movement-matrix-admin"],
    ["SUPER_ADMIN", "movement-matrix-super"]
  ]) {
    const context = (await actor(uid, role)).firestore();
    const ref = doc(context, "stockMovements", `matrix-${role.toLowerCase()}`);
    await assertSucceeds(getDoc(doc(context, "stockMovements", "movement-1")));
    if (role !== "VIEWER") {
      await assertSucceeds(setDoc(ref, movementFor(uid)));
      await assertSucceeds(getDoc(ref));
    }
  }
  await environment.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "stockMovements", "movement-super-delete"), movementFor("movement-user"));
  });
  await assertSucceeds(deleteDoc(doc((await actor("movement-super", "SUPER_ADMIN")).firestore(), "stockMovements", "movement-super-delete")));
});

test("user profiles: users cannot change their own role; admins can read profiles", async () => {
  const user = (await actor("profile-user", "USER", {}, false)).firestore();
  const other = (await actor("profile-other")).firestore();
  const admin = (await actor("profile-admin", "ADMIN", { admin: true })).firestore();
  const profile = profileFor("profile-user", "USER");

  await environment.withSecurityRulesDisabled(async context => {
    const disabled = context.firestore();
    await setDoc(doc(disabled, "users", "profile-user"), { ...profile, status: "APPROVED" });
    await setDoc(doc(disabled, "items", "profile-role-item"), itemFor("owner"));
  });
  await assertFails(setDoc(doc(user, "users", "profile-new"), profileFor("profile-new", "USER")));
  await assertSucceeds(getDoc(doc(user, "users", "profile-user")));
  await assertFails(getDoc(doc(other, "users", "profile-user")));
  await assertSucceeds(getDoc(doc(admin, "users", "profile-user")));
  await assertSucceeds(updateDoc(doc(user, "users", "profile-user"), {
    ultimoAcessoEm: Timestamp.now()
  }));
  await assertFails(updateDoc(doc(user, "users", "profile-user"), { role: "ADMIN" }));
  await assertFails(updateDoc(doc(user, "users", "profile-user"), { active: false }));
  await environment.withSecurityRulesDisabled(async context => {
    await updateDoc(doc(context.firestore(), "users", "profile-user"), { role: deleteField() });
  });
  await assertFails(updateDoc(doc(user, "items", "profile-role-item"), itemUpdate("profile-user", 10)));
  await assertFails(deleteDoc(doc(user, "users", "profile-user")));
  await assertFails(setDoc(doc(user, "users", "other-user"), profileFor("other-user", "USER")));
  await assertFails(setDoc(doc((await actor("profile-mismatch", "VIEWER", {}, false)).firestore(), "users", "profile-mismatch"),
    profileFor("profile-mismatch", "USER")));
  await assertFails(updateDoc(doc(admin, "users", "profile-user"), { role: "ADMIN" }));
  await assertFails(updateDoc(doc(admin, "users", "profile-user"), { active: false }));
  for (const role of ["VIEWER", "MODERATOR", "ADMIN", "SUPER_ADMIN"]) {
    const uid = `profile-${role.toLowerCase()}`;
    const context = (await actor(uid, role, {}, false)).firestore();
    await environment.withSecurityRulesDisabled(async disabled => {
      await setDoc(doc(disabled.firestore(), "users", uid), {
        ...profileFor(uid, role),
        status: "APPROVED"
      });
    });
    await assertSucceeds(getDoc(doc(context, "users", uid)));
    await assertFails(updateDoc(doc(context, "users", uid), { role: "USER" }));
    await assertFails(updateDoc(doc(context, "users", uid), { active: false }));
  }
  await assertFails(getDoc(doc((await actor("profile-moderator", "MODERATOR")).firestore(), "users", "profile-user")));
  await assertFails(getDoc(doc((await actor("profile-viewer", "VIEWER")).firestore(), "users", "profile-user")));
  await assertFails(getDoc(doc((await actor("profile-other", "USER")).firestore(), "users", "profile-user")));
  await assertSucceeds(getDoc(doc((await actor("profile-admin", "ADMIN")).firestore(), "users", "profile-user")));
  await assertSucceeds(getDoc(doc((await actor("profile-super", "SUPER_ADMIN")).firestore(), "users", "profile-user")));
});

test("audit logs: admin reads; only super admin can delete", async () => {
  const viewer = (await actor("audit-viewer", "VIEWER")).firestore();
  const user = (await actor("audit-user")).firestore();
  const moderator = (await actor("audit-moderator", "MODERATOR")).firestore();
  const admin = (await actor("audit-admin", "ADMIN", { admin: true })).firestore();
  const superAdmin = (await actor("audit-super", "SUPER_ADMIN", { admin: true })).firestore();

  const auditItem = doc(user, "items", "audit-item");
  await assertFails(setDoc(doc(user, "auditLogs", "unpaired-create"), auditFor("audit-user")));
  const createBatch = writeBatch(user);
  createBatch.set(auditItem, itemFor("audit-user"));
  createBatch.set(
    doc(user, "auditLogs", "audit-1"),
    auditFor("audit-user", "USER", "CREATE", "Item", "audit-item")
  );
  await assertSucceeds(createBatch.commit());
  await assertSucceeds(setDoc(doc(viewer, "auditLogs", "audit-login"), auditFor("audit-viewer", "VIEWER", "LOGIN", "User")));
  await assertSucceeds(getDoc(doc(admin, "auditLogs", "audit-1")));
  await assertSucceeds(getDoc(doc(superAdmin, "auditLogs", "audit-1")));
  await assertFails(getDoc(doc(user, "auditLogs", "audit-1")));
  await assertFails(getDoc(doc(viewer, "auditLogs", "audit-1")));
  await assertFails(getDoc(doc(moderator, "auditLogs", "audit-1")));
  await assertFails(setDoc(doc(user, "auditLogs", "forged-action"), {
    ...auditFor("audit-user"),
    action: "ADMIN_GRANTED"
  }));
  await assertFails(setDoc(doc(user, "auditLogs", "forged-role-change"), auditFor("audit-user", "USER", "ROLE_CHANGE", "User")));
  await assertFails(setDoc(doc(user, "auditLogs", "forged-login"), auditFor("someone-else", "USER", "LOGIN", "User")));
  await assertFails(setDoc(doc(user, "auditLogs", "unpaired-update"), {
    ...auditFor("audit-user", "USER", "UPDATE", "Item"),
    changes: [{ field: "quantity", before: "5", after: "7" }]
  }));
  const updateBatch = writeBatch(user);
  updateBatch.update(auditItem, {
    ...itemUpdate("audit-user", 7),
    status: "DISPONIVEL"
  });
  updateBatch.set(doc(user, "auditLogs", "item-update"), {
    ...auditFor("audit-user", "USER", "UPDATE", "Item", "audit-item"),
    changes: [{ field: "quantity", before: "5", after: "7" }]
  });
  await assertSucceeds(updateBatch.commit());
  const category = doc(moderator, "categories", "audit-category");
  const categoryData = taxonomyFor("audit-moderator");
  categoryData.criadoEm = serverTimestamp();
  categoryData.atualizadoEm = serverTimestamp();
  const taxonomyCreateBatch = writeBatch(moderator);
  taxonomyCreateBatch.set(category, categoryData);
  taxonomyCreateBatch.set(
    doc(moderator, "auditLogs", "category-create"),
    auditFor("audit-moderator", "MODERATOR", "CREATE", "Categoria", "audit-category")
  );
  await assertSucceeds(taxonomyCreateBatch.commit());
  const taxonomyUpdateBatch = writeBatch(moderator);
  taxonomyUpdateBatch.update(category, {
    nome: "Categoria renomeada",
    nomeNormalizado: "categoria renomeada",
    atualizadoPor: "audit-moderator",
    atualizadoPorNome: "audit-moderator@example.com",
    atualizadoEm: serverTimestamp()
  });
  taxonomyUpdateBatch.set(doc(moderator, "auditLogs", "category-update"), {
    ...auditFor("audit-moderator", "MODERATOR", "UPDATE", "Categoria", "audit-category"),
    changes: [{ field: "name", before: "Registro de teste", after: "Categoria renomeada" }]
  });
  await assertSucceeds(taxonomyUpdateBatch.commit());
  const taxonomyDeleteBatch = writeBatch(moderator);
  taxonomyDeleteBatch.delete(category);
  taxonomyDeleteBatch.set(
    doc(moderator, "auditLogs", "category-delete"),
    auditFor("audit-moderator", "MODERATOR", "DELETE", "Categoria", "audit-category")
  );
  await assertSucceeds(taxonomyDeleteBatch.commit());
  await assertFails(setDoc(doc(user, "auditLogs", "unpaired-movement"), {
    ...auditFor("audit-user", "USER", "STOCK_MOVEMENT", "StockMovement", "missing-movement")
  }));
  const movementRef = doc(user, "stockMovements", "audit-movement");
  const movementBatch = writeBatch(user);
  movementBatch.update(auditItem, {
    ...itemUpdate("audit-user", 6),
    status: "DISPONIVEL"
  });
  movementBatch.set(movementRef, {
    ...movementFor("audit-user"),
    itemId: "audit-item",
    prevQuantity: 7,
    nextQuantity: 6,
    criadoEm: serverTimestamp()
  });
  movementBatch.set(
    doc(user, "auditLogs", "movement-audit"),
    auditFor("audit-user", "USER", "STOCK_MOVEMENT", "StockMovement", "audit-movement")
  );
  await assertSucceeds(movementBatch.commit());
  await assertFails(setDoc(doc(user, "auditLogs", "update-without-changes"), auditFor("audit-user", "USER", "UPDATE", "Item")));
  await assertFails(setDoc(doc(user, "auditLogs", "sensitive-change"), {
    ...auditFor("audit-user", "USER", "UPDATE", "Item"),
    changes: [{ field: "description", before: "texto confidencial", after: "outro texto" }]
  }));
  await assertFails(setDoc(doc(user, "auditLogs", "unknown-change-field"), {
    ...auditFor("audit-user", "USER", "UPDATE", "Item"),
    changes: [{ field: "password", before: "x", after: "y" }]
  }));
  await assertFails(setDoc(doc(user, "auditLogs", "oversized-change"), {
    ...auditFor("audit-user", "USER", "UPDATE", "Item"),
    changes: [{ field: "name", before: "x".repeat(201), after: "ok" }]
  }));
  await assertSucceeds(setDoc(doc(admin, "auditLogs", "admin-export"), auditFor("audit-admin", "ADMIN", "EXPORT", "AuditLog")));
  await assertFails(setDoc(doc(user, "auditLogs", "user-export"), auditFor("audit-user", "USER", "EXPORT", "AuditLog")));
  await assertFails(setDoc(doc(superAdmin, "auditLogs", "super-clear"), auditFor("audit-super", "SUPER_ADMIN", "DELETE", "AuditLog")));
  await assertFails(setDoc(doc(admin, "auditLogs", "admin-clear"), auditFor("audit-admin", "ADMIN", "DELETE", "AuditLog")));
  for (const role of ["USER", "MODERATOR", "ADMIN", "SUPER_ADMIN"]) {
    const uid = `audit-create-${role.toLowerCase()}`;
    const context = (await actor(uid, role)).firestore();
    const record = doc(context, "auditLogs", `matrix-${role.toLowerCase()}`);
    const matrixItem = doc(context, "items", `audit-item-${role.toLowerCase()}`);
    const matrixBatch = writeBatch(context);
    matrixBatch.set(matrixItem, itemFor(uid));
    matrixBatch.set(record, auditFor(uid, role, "CREATE", "Item", `audit-item-${role.toLowerCase()}`));
    await assertSucceeds(matrixBatch.commit());
    if (role === "ADMIN" || role === "SUPER_ADMIN") {
      await assertSucceeds(getDoc(record));
    } else {
      await assertFails(getDoc(record));
    }
    if (role === "SUPER_ADMIN") await assertSucceeds(deleteDoc(record));
    else await assertFails(deleteDoc(record));
  }
  await assertSucceeds(setDoc(doc(admin, "auditLogs", "admin-reset"), auditFor("audit-admin", "ADMIN", "RESET", "Sistema")));
  await assertSucceeds(setDoc(doc(superAdmin, "auditLogs", "super-reset"), auditFor("audit-super", "SUPER_ADMIN", "RESET", "Sistema")));
  await assertFails(setDoc(doc(user, "auditLogs", "user-reset"), auditFor("audit-user", "USER", "RESET", "Sistema")));
  await assertFails(setDoc(doc(user, "auditLogs", "forged-time"), {
    ...auditFor("audit-user"),
    criadoEm: Timestamp.fromMillis(Date.now() - 60_000)
  }));
  await assertFails(deleteDoc(doc(admin, "auditLogs", "audit-1")));
  await assertFails(deleteDoc(doc(viewer, "auditLogs", "audit-1")));
  await assertFails(deleteDoc(doc(user, "auditLogs", "audit-1")));
  await assertFails(deleteDoc(doc(moderator, "auditLogs", "audit-1")));
  await assertSucceeds(deleteDoc(doc(superAdmin, "auditLogs", "audit-1")));
});

test("storage: ownership, MIME allowlist, and 5 MiB limit are enforced", async () => {
  const owner = environment.authenticatedContext("owner", {
    email_verified: true,
    approved: true
  }).storage();
  const other = environment.authenticatedContext("other", {
    email_verified: true,
    approved: true
  }).storage();
  const blocked = environment.authenticatedContext("blocked", {
    email_verified: true,
    approved: true,
    blocked: true
  }).storage();
  const pending = environment.authenticatedContext("pending-storage", {
    email_verified: true,
    approved: false
  }).storage();
  await assertSucceeds(uploadBytes(
    ref(owner, "item-images/owner/item-1/read-test.png"),
    new Uint8Array([0x89, 0x50, 0x4e, 0x47]),
    { contentType: "image/png" }
  ));
  await assertFails(getBytes(ref(pending, "item-images/owner/item-1/read-test.png")));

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
    ref(pending, "item-images/pending-storage/item-1/pending.png"),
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
