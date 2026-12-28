/* The platform owner's sign-in from the deployment's secrets (lib/owner.ts). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { ownerAccount, isOwnerAddress } from "../lib/owner";
import { SITE } from "../lib/site";

const env = (user: string, pw: string) => { process.env.ADMIN_USERNAME = user; process.env.ADMIN_PASSWORD = pw; };

test("the owner's e-mail address and password from the secrets", () => {
  env("Owner@Example.com", "rahasia-123");
  assert.equal(ownerAccount("owner@example.com", "rahasia-123"), "owner@example.com");
  assert.equal(ownerAccount("  OWNER@example.com ", " rahasia-123 "), "owner@example.com", "spaces and capitals from a phone keyboard");
  assert.equal(ownerAccount("owner@example.com", "rahasia-124"), "");
  assert.equal(ownerAccount("other@example.com", "rahasia-123"), "");
  assert.equal(isOwnerAddress("OWNER@example.com"), true);
  assert.equal(isOwnerAddress("other@example.com"), false);
});

test("a plain user name uses the platform inbox as the account's address", () => {
  env("pemilik", "rahasia-123");
  assert.equal(ownerAccount("Pemilik", "rahasia-123"), SITE.email);
  assert.equal(ownerAccount(SITE.email, "rahasia-123"), SITE.email);
  assert.equal(ownerAccount("pemilik", "salah-salah"), "");
});

test("no secret or a short one lets nobody in", () => {
  env("owner@example.com", "");
  assert.equal(ownerAccount("owner@example.com", ""), "");
  env("owner@example.com", "pendek");
  assert.equal(ownerAccount("owner@example.com", "pendek"), "");
  env("", "rahasia-123");
  assert.equal(ownerAccount("", "rahasia-123"), "");
});
