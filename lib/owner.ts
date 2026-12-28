/* ==============================================================================
 * Copyright (c) 2024-2026 AXTO Digital Global. All rights reserved.
 * ==============================================================================
 * The platform owner's sign-in (owner, 28 Dec 2026: the user name and password live in the repository's GitHub Actions
 * secrets ADMIN_USERNAME and ADMIN_PASSWORD; the deploy installs them as Worker secrets of the same name).
 *
 * Whoever knows both is the administrator. The secret stays the authority: change it in GitHub, deploy, and the new one
 * is valid at once — nothing about it is stored in the records.
 * ============================================================================ */
import { secret } from "./db";
import { isEmail, normEmail } from "./auth";
import { SITE } from "./site";

function same(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return d === 0;
}

/** The address of the owner's account. ADMIN_USERNAME may also be a plain name; the platform inbox is then its address. */
const ownerAddress = () => {
  const name = normEmail(secret("ADMIN_USERNAME"));
  return isEmail(name) ? name : normEmail(secret("ADMIN_BOOTSTRAP_EMAIL") || SITE.email);
};
/** Nobody else may register a member account with that address. */
export const isOwnerAddress = (email: string) => normEmail(email) === ownerAddress();

/**
 * The e-mail address of the owner's account when user name and password are the ones from the secrets, otherwise "".
 */
export function ownerAccount(user: string, password: string): string {
  const pw = secret("ADMIN_PASSWORD").trim();
  if (pw.length < 8 || !same(password.trim(), pw)) return "";
  const name = normEmail(secret("ADMIN_USERNAME")), typed = normEmail(user), address = ownerAddress();
  return typed && (same(typed, name) || same(typed, address)) ? address : "";
}
