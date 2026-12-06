import { cookies } from "next/headers";
import { getSupabaseAdminClient, getSupabaseAnonClient } from "./admin";

export const SESSION_COOKIE_NAME = "supermcp_access_token";

export interface AuthenticatedOperator {
  userId: string;
  email: string;
  fullName: string;
  globalRole: "citizen" | "moderator" | "super_admin";
  isModerator: boolean;
}

export async function getAuthenticatedOperator(): Promise<AuthenticatedOperator | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value?.trim();
  if (!token) return null;

  const anon = getSupabaseAnonClient();
  const admin = getSupabaseAdminClient();
  if (!anon || !admin) return null;

  const { data: userData, error: userErr } = await anon.auth.getUser(token);
  if (userErr || !userData.user) return null;

  const user = userData.user;
  const { data: profile } = await admin
    .from("profiles")
    .select("full_name, global_role")
    .eq("id", user.id)
    .maybeSingle();

  const globalRole =
    profile?.global_role === "moderator" || profile?.global_role === "super_admin"
      ? profile.global_role
      : "citizen";

  return {
    userId: user.id,
    email: user.email ?? "unknown@supermcp.local",
    fullName:
      profile?.full_name ||
      (typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : "Verified User"),
    globalRole,
    isModerator: globalRole === "moderator" || globalRole === "super_admin",
  };
}
