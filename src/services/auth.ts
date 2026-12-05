import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  updateProfile,
  type User
} from "firebase/auth";
import { auth } from "../firebase/config.js";
import { detectDevice } from "../device/DeviceContext.js";

export function getAuthErrorMessage(error: unknown): string {
  const code = (error as { code?: string })?.code;
  const messages: Record<string, string> = {
    "auth/email-already-in-use": "Este e-mail já possui uma conta.",
    "auth/invalid-email": "Informe um endereço de e-mail válido.",
    "auth/invalid-credential": "E-mail ou senha incorretos.",
    "auth/user-disabled": "Esta conta foi desativada.",
    "auth/user-not-found": "Não encontramos uma conta com este e-mail.",
    "auth/wrong-password": "E-mail ou senha incorretos.",
    "auth/weak-password": "A senha deve ter pelo menos 6 caracteres.",
    "auth/too-many-requests": "Muitas tentativas. Aguarde um pouco e tente novamente.",
    "auth/network-request-failed": "Falha de conexão. Verifique sua internet e tente novamente.",
    "auth/popup-closed-by-user": "A janela de login do Google foi fechada antes da conclusão.",
    "auth/popup-blocked": "O navegador bloqueou a janela de login. Permita pop-ups para este site ou entre com e-mail e senha.",
    "auth/cancelled-popup-request": "O login foi cancelado. Tente novamente.",
    "auth/account-exists-with-different-credential": "Este e-mail já está associado a outro método de login."
  };

  if (code && messages[code]) return messages[code];
  if (error instanceof Error) return error.message;
  return "Não foi possível concluir a autenticação. Tente novamente.";
}

export async function registerWithEmail(name: string, email: string, password: string): Promise<User> {
  if (password.length < 12 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    throw new Error("A senha deve ter ao menos 12 caracteres, incluindo maiúscula, minúscula e número.");
  }
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  try {
    await updateProfile(credential.user, { displayName: name.trim() });
    await sendEmailVerification(credential.user);
    await firebaseSignOut(auth);
  } catch (error) {
    await firebaseSignOut(auth);
    throw error;
  }
  return credential.user;
}

export async function loginWithEmail(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  if (!credential.user.emailVerified) {
    await firebaseSignOut(auth);
    throw new Error("Confirme seu endereço de e-mail pelo link enviado antes de entrar.");
  }
  return credential.user;
}

/**
 * Login com Google adaptado ao dispositivo.
 * - Padrão: janela popup em qualquer aparelho (funciona sem configuração extra).
 * - Opcional: com VITE_AUTH_USE_REDIRECT_ON_MOBILE=true, celular/tablet usam redirecionamento
 *   de página inteira. Em navegadores que bloqueiam armazenamento de terceiros isso exige o proxy
 *   /__/auth descrito no README; por isso não é o padrão.
 * O resultado do redirecionamento é tratado no AuthContext (getRedirectResult).
 */
export async function loginWithGoogle(): Promise<User | null> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  if (import.meta.env.VITE_AUTH_USE_REDIRECT_ON_MOBILE === "true" && detectDevice().isCompact) {
    await signInWithRedirect(auth, provider);
    // A página será descarregada; esta promessa nunca conclui o fluxo de login atual.
    return new Promise<null>(() => {});
  }

  const credential = await signInWithPopup(auth, provider);
  return credential.user;
}

export async function requestPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function logout(): Promise<void> {
  await firebaseSignOut(auth);
}
