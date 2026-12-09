import { auth } from "@/core/firebase";

export function getItemServiceError(error: unknown): string {
  const code = (error as { code?: string })?.code;
  const messages: Record<string, string> = {
    "permission-denied": "Você não tem permissão para realizar esta operação.",
    "storage/unauthorized": "Você não tem permissão para enviar esta imagem.",
    unavailable: "Serviço temporariamente indisponível. Tente novamente.",
    "network-request-failed": "Falha de conexão. Verifique sua internet e tente novamente.",
  };
  if (code && messages[code]) return messages[code];
  if (error instanceof Error) return error.message;
  return "Não foi possível concluir a operação com a publicação.";
}

export function requireUser() {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Sua sessão expirou. Entre novamente para continuar.");
  }
  return user;
}
