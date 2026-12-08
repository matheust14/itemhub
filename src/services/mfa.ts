import {
  getMultiFactorResolver,
  multiFactor,
  TotpMultiFactorGenerator,
  type MultiFactorError,
  type MultiFactorResolver,
  type TotpSecret,
  type User
} from "firebase/auth";
import { auth } from "../firebase/config.js";

export interface TotpEnrollment {
  secret: TotpSecret;
  authenticatorUri: string;
}

export async function beginTotpEnrollment(user: User): Promise<TotpEnrollment> {
  const secret = await TotpMultiFactorGenerator.generateSecret(multiFactor(user).getSession());
  return {
    secret,
    authenticatorUri: secret.generateQrCodeUrl(user.email || user.uid, "ItemHub")
  };
}

export async function finishTotpEnrollment(user: User, secret: TotpSecret, code: string): Promise<void> {
  if (!/^\d{6}$/.test(code)) {
    throw new Error("Informe o código de seis dígitos do aplicativo autenticador.");
  }
  const assertion = TotpMultiFactorGenerator.assertionForEnrollment(secret, code);
  await multiFactor(user).enroll(assertion, "ItemHub TOTP");
}

export function getTotpSignInResolver(error: unknown): MultiFactorResolver | null {
  if (
    !error
    || typeof error !== "object"
    || !("code" in error)
    || (error as { code?: string }).code !== "auth/multi-factor-auth-required"
  ) {
    return null;
  }
  return getMultiFactorResolver(auth, error as MultiFactorError);
}

export async function finishTotpSignIn(resolver: MultiFactorResolver, code: string): Promise<void> {
  if (!/^\d{6}$/.test(code)) {
    throw new Error("Informe o código de seis dígitos do aplicativo autenticador.");
  }
  const hint = resolver.hints.find(
    (factor) => factor.factorId === TotpMultiFactorGenerator.FACTOR_ID
  );
  if (!hint) {
    throw new Error("Esta conta não possui um fator TOTP disponível.");
  }
  await resolver.resolveSignIn(
    TotpMultiFactorGenerator.assertionForSignIn(hint.uid, code)
  );
}

export async function adminMfaAccessStatus(
  user: User,
  role: string
): Promise<"APPROVED" | "MFA_SETUP_REQUIRED" | "MFA_SIGN_IN_REQUIRED"> {
  if (import.meta.env.VITE_ADMIN_MFA_REQUIRED !== "true") return "APPROVED";
  if (role !== "ADMIN" && role !== "SUPER_ADMIN") return "APPROVED";
  const token = await user.getIdTokenResult();
  const firebaseClaim = token.claims.firebase;
  const secondFactor = firebaseClaim && typeof firebaseClaim === "object"
    ? (firebaseClaim as Record<string, unknown>).sign_in_second_factor
    : undefined;
  if (secondFactor === TotpMultiFactorGenerator.FACTOR_ID) return "APPROVED";
  const hasTotp = multiFactor(user).enrolledFactors.some(
    (factor) => factor.factorId === TotpMultiFactorGenerator.FACTOR_ID
  );
  return hasTotp ? "MFA_SIGN_IN_REQUIRED" : "MFA_SETUP_REQUIRED";
}
