/* AXTO — POST /api/auth/login · email + password sign-in for members and admins. */
import { NextRequest, NextResponse } from "next/server";
import { safeRedirect } from "@/lib/safe-redirect";
import { getData, newId, now, secret } from "@/lib/db";
import { verifyPassword, normEmail, issueSession, loadEntitlement } from "@/lib/auth";
import { ownerAccount } from "@/lib/owner";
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
  // The platform owner (lib/owner.ts): ADMIN_USERNAME + ADMIN_PASSWORD from the deployment's secrets. The account is
  // created on the first sign-in; an existing one (say, registered as a member before) becomes the administrator, and the
  // password and sessions it had until then are void, whoever set them.
  const owner = ownerAccount(email, password);
  let u = await db.users.find("email", owner || email);
  if (owner && !u) {
    const at = now();
    const id = newId();
    await db.users.create({
      id, email: owner, role: "admin", password_hash: "", name: SITE.name, organization: SITE.name, country: "", status: "active",
      last_login_at: at, storage_bytes: 0, ai_provider: "", sessions_valid_after: "", created_at: at, updated_at: at,
    }).catch(() => null);
    await audit(db, { sub: id, email: owner }, "admin.bootstrap", "user", id, {}, req).catch(() => {});
    u = await db.users.find("email", owner);
  } else if (owner && u && (u.role !== "admin" || (u.status && u.status !== "active"))) {
    await db.users.update(u.id, (x) => ({
      ...x, role: "admin", status: "active", password_hash: "", sessions_valid_after: String(Math.floor(Date.now() / 1000)), updated_at: now(),
    }));
    await audit(db, { sub: u.id, email: owner }, "admin.bootstrap", "user", u.id, {}, req).catch(() => {});
    u = await db.users.find("email", owner);
  }
  let valid = !!u && (!!owner || await verifyPassword(password, u.password_hash));
  // Break-glass admin password (Pages secret ADMIN_PASSWORD) for admin accounts only.
  const envAdmin = secret("ADMIN_PASSWORD");
  if (!valid && u?.role === "admin" && envAdmin && password === envAdmin) valid = true;
  if (!u || !valid) {
    await new Promise((r) => setTimeout(r, 400));
    return fail("Incorrect email or password.", 401);
  }
  if (u.status && u.status !== "active") return fail("This account is suspended. Contact support.", 403);

  await db.users.update(u.id, (x) => ({ ...x, last_login_at: now() })).catch(() => {});
  await audit(db, { sub: u.id, email: u.email }, "user.login", "user", u.id, {}, req);
  const ent = await loadEntitlement(db, u.id);
  const redirect = safeRedirect(b?.redirect, ent!.role === "admin" ? "/admin" : "/app");
  return issueSession(NextResponse.json({ ok: true, redirect }), ent!);
}
