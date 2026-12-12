"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  createSessionToken,
  isAllowedEmail,
  roleForEmail,
  SESSION_COOKIE,
  sessionCookieOptions,
  verifyPassword,
} from "@/auth";
import { db, schema } from "@/lib/db";

export async function credentialsLogin(
  _prev: { error: string } | null,
  formData: FormData,
): Promise<{ error: string } | null> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Email and password are required." };
  }
  if (!process.env.AUTH_SECRET?.trim()) {
    return { error: "AUTH_SECRET is not configured on the server." };
  }
  if (!process.env.AUTH_PASSWORD?.trim()) {
    return { error: "AUTH_PASSWORD is not configured on the server." };
  }
  if (!isAllowedEmail(email)) {
    return { error: "This email is not on the allowlist." };
  }
  if (!verifyPassword(password)) {
    return { error: "Invalid email or password." };
  }

  const name = email.split("@")[0] ?? email;
  const role = roleForEmail(email);

  try {
    await db
      .insert(schema.operators)
      .values({ id: email, email, name, role })
      .onConflictDoUpdate({
        target: schema.operators.id,
        set: { name, role },
      });
  } catch (err) {
    // Auth should still work if the operators table is unreachable locally.
    console.error("Failed to upsert operator on sign-in:", err);
  }

  const token = createSessionToken({ email, name, role });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, sessionCookieOptions());

  redirect("/");
}

export async function signOutAction() {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", sessionCookieOptions(0));
  redirect("/sign-in");
}
