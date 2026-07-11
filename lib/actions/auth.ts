"use server";

import { redirect } from "next/navigation";
import {
  createSessionToken,
  setSessionCookie,
  clearSessionCookie,
} from "@/lib/auth";
import { checkCredentials } from "@/lib/credentials";
import { rateLimit } from "@/lib/ratelimit";
import { clientIp } from "@/lib/client-ip";
import type { FormState } from "./offers";

export async function login(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const rl = await rateLimit(`login:${await clientIp()}`, 10, 15 * 60);
  if (!rl.ok) return { ok: false, error: "Too many attempts. Try again later." };

  const email = String(formData.get("email") || "");
  const password = String(formData.get("password") || "");

  if (!checkCredentials(email, password)) {
    return { ok: false, error: "Invalid email or password." };
  }

  await setSessionCookie(await createSessionToken(email));
  redirect("/admin");
}

export async function logout(): Promise<void> {
  await clearSessionCookie();
  redirect("/login");
}
