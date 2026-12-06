"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { getSupabaseAdminClient, getSupabaseAnonClient, supabaseRestInsert } from "@/lib/supabase/admin";
import { SESSION_COOKIE_NAME } from "@/lib/supabase/auth";

export interface AuthActionState {
  ok: boolean;
  error?: string;
}

const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

const signUpSchema = signInSchema.extend({
  fullName: z.string().trim().min(2, "Full name is required.").max(80),
});

async function setSessionCookie(accessToken: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24,
  });
}

export async function signInWithPasswordAction(
  _prev: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid credentials." };
  }

  const anon = getSupabaseAnonClient();
  const admin = getSupabaseAdminClient();
  if (!anon || !admin) {
    return { ok: false, error: "Supabase Auth is not configured." };
  }

  const { data, error } = await anon.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.session?.access_token || !data.user) {
    return { ok: false, error: error?.message ?? "Invalid email or password." };
  }

  await admin.from("profiles").upsert({
    id: data.user.id,
    full_name:
      typeof data.user.user_metadata?.full_name === "string"
        ? data.user.user_metadata.full_name
        : parsed.data.email.split("@")[0],
  });

  await setSessionCookie(data.session.access_token);
  revalidatePath("/incidents");
  revalidatePath("/dashboard");
  revalidatePath("/discover");
  return { ok: true };
}

export async function signUpCitizenAction(
  _prev: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = signUpSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid registration input." };
  }

  const anon = getSupabaseAnonClient();
  const admin = getSupabaseAdminClient();
  if (!anon || !admin) {
    return { ok: false, error: "Supabase Auth is not configured." };
  }

  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: { full_name: parsed.data.fullName },
  });

  if (createErr || !created.user) {
    return { ok: false, error: createErr?.message ?? "Could not create user account." };
  }

  await admin.from("profiles").upsert({
    id: created.user.id,
    full_name: parsed.data.fullName,
    global_role: "citizen",
  });

  const { data: sessionData, error: loginErr } = await anon.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (loginErr || !sessionData.session?.access_token) {
    return { ok: false, error: loginErr?.message ?? "Account created; please sign in." };
  }

  await setSessionCookie(sessionData.session.access_token);
  revalidatePath("/incidents");
  revalidatePath("/dashboard");
  revalidatePath("/discover");
  return { ok: true };
}

export async function signInDemoModeratorAction(): Promise<void> {
  const anon = getSupabaseAnonClient();
  const admin = getSupabaseAdminClient();
  if (!anon || !admin) return;

  const demoEmail = "coordinator@supermcp.demo";
  const demoPassword = process.env.DEMO_OPERATOR_PASSWORD?.trim() || "SuperMcp#2026Demo";

  let { data: signInData } = await anon.auth.signInWithPassword({
    email: demoEmail,
    password: demoPassword,
  });

  if (!signInData.session) {
    const { data: listed } = await admin.auth.admin.listUsers();
    const existing = listed?.users?.find((u) => u.email === demoEmail);

    if (existing) {
      await admin.auth.admin.updateUserById(existing.id, {
        password: demoPassword,
        email_confirm: true,
        user_metadata: { full_name: "Lead Civic Coordinator" },
      });
    } else {
      await admin.auth.admin.createUser({
        email: demoEmail,
        password: demoPassword,
        email_confirm: true,
        user_metadata: { full_name: "Lead Civic Coordinator" },
      });
    }

    const retry = await anon.auth.signInWithPassword({
      email: demoEmail,
      password: demoPassword,
    });
    signInData = retry.data;
  }

  if (signInData.session?.access_token && signInData.user) {
    await admin.from("profiles").upsert({
      id: signInData.user.id,
      full_name: "Lead Civic Coordinator",
      global_role: "moderator",
    });

    await supabaseRestInsert("audit_logs", {
      actor_profile_id: signInData.user.id,
      actor_type: "user",
      entity_table: "profiles",
      entity_id: signInData.user.id,
      action: "operator_session_authenticated",
      after_state: { role: "moderator", email: demoEmail },
    });

    await setSessionCookie(signInData.session.access_token);
  }

  revalidatePath("/incidents");
  revalidatePath("/dashboard");
  revalidatePath("/trace");
}

export async function signOutAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  revalidatePath("/incidents");
  revalidatePath("/dashboard");
}
