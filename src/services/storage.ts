import { backendRequest } from "./backend.js";
import { trackSyncOperation } from "./syncStatus.js";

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
  const form = new FormData();
  form.append("file", file, file.name);
  const response = await trackSyncOperation(() =>
    backendRequest<{ url: string }>(`/api/items/${encodeURIComponent(itemId)}/image`, {
      method: "POST",
      body: form,
    })
  );
  return response.url;
}
