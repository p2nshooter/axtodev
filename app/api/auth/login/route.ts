/* AXTO — POST /api/auth/login · email + password sign-in for members and admins. */
import { NextRequest, NextResponse } from "next/server";
import { safeRedirect } from "@/lib/safe-redirect";
import { getData, newId, now, secret } from "@/lib/db";
import { verifyPassword, hashPassword, normEmail, issueSession, loadEntitlement } from "@/lib/auth";
import { SITE } from "@/lib/site";
import { readJson, fail, ipOf, audit } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";


export async function POST(req: NextRequest) {
  const b = await readJson(req);
  const email = normEmail(b?.email);
  const password = String(b?.password || "");
  if (!email || !password) return fail("Enter your email and password.");

  const ip = ipOf(req) || "anon";
  const rlIp = await rateLimit(req, "login-ip", ip, { max: 20, windowSeconds: 900 });
  const rlEmail = await rateLimit(req, "login-email", email, { max: 10, windowSeconds: 900 });
  if (rlIp.limited || rlEmail.limited) return fail("Too many attempts. Please wait 15 minutes and try again.", 429);

  const db = getData(req);
  let u = await db.users.find("email", email);
  // First administrator of a fresh axto.dev (owner, 28 Dec 2026: the platform moved here from guardian-ai with an
  // empty data store). Only while no administrator exists: the platform inbox (SITE.email) with the break-glass
  // password (Worker secret ADMIN_PASSWORD) creates the administrator once. Change the password after signing in.
  const bootPw = secret("ADMIN_PASSWORD");
  if (!u && bootPw && email === normEmail(secret("ADMIN_BOOTSTRAP_EMAIL") || SITE.email) && password === bootPw
      && (await db.users.listAll("role", "admin")).length === 0) {
    const at = now();
    const id = newId();
    try {
      await db.users.create({
        id, email, role: "admin", password_hash: await hashPassword(password), name: SITE.name, organization: SITE.name, country: "", status: "active",
        last_login_at: at, storage_bytes: 0, ai_provider: "", sessions_valid_after: "", created_at: at, updated_at: at,
      });
      await audit(db, { sub: id, email }, "admin.bootstrap", "user", id, {}, req);
    } catch {}
    u = await db.users.find("email", email);
  }
  let valid = !!u && await verifyPassword(password, u.password_hash);
  // Break-glass admin password (Pages secret ADMIN_PASSWORD) for admin accounts only.
  const envAdmin = secret("ADMIN_PASSWORD");
  if (!valid && u?.role === "admin" && envAdmin && password === envAdmin) valid = true;
  if (!u || !valid) {
    await new Promise((r) => setTimeout(r, 400));
    return fail("Incorrect email or password.", 401);
  }
  if (u.status && u.status !== "active") return fail("This account is suspended. Contact support.", 403);

  await db.users.update(u.id, (x) => ({ ...x, last_login_at: now() })).catch(() => {});
  await audit(db, { sub: u.id, email }, "user.login", "user", u.id, {}, req);
  const ent = await loadEntitlement(db, u.id);
  const redirect = safeRedirect(b?.redirect, ent!.role === "admin" ? "/admin" : "/app");
  return issueSession(NextResponse.json({ ok: true, redirect }), ent!);
}
