import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { auth, storage } from "../firebase/config.js";

export const MAX_ITEM_IMAGE_SIZE = 5 * 1024 * 1024;

export function validateItemImage(file: File): void {
  if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
    throw new Error("Selecione uma imagem JPEG, PNG, WebP ou GIF.");
  }
  if (file.size > MAX_ITEM_IMAGE_SIZE) {
    throw new Error("A imagem deve ter no máximo 5 MB.");
  }
}

export async function uploadItemImage(file: File, itemId: string): Promise<string> {
  validateItemImage(file);
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Entre na sua conta antes de enviar uma imagem.");
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const imageRef = ref(storage, `item-images/${user.uid}/${itemId}/${Date.now()}-${safeName}`);
  const snapshot = await uploadBytes(imageRef, file, { contentType: file.type });
  return getDownloadURL(snapshot.ref);
}
