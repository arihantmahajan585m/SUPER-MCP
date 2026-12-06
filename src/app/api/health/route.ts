import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const supabase = getSupabaseAdminClient();
  let database: "connected" | "unconfigured" | "error" = supabase ? "connected" : "unconfigured";

  if (supabase) {
    const { error } = await supabase.from("incidents").select("id").limit(1);
    if (error) database = "error";
  }

  const ok = database === "connected";
  return NextResponse.json(
    {
      ok,
      service: "super-mcp",
      time: new Date().toISOString(),
      adapters: {
        database,
        olostep: Boolean(process.env.OLOSTEP_API_KEY?.trim()),
        groq: Boolean(process.env.GROQ_API_KEY?.trim()),
        crustdata: Boolean(process.env.CRUSTDATA_API_KEY?.trim()),
        cyberwave: Boolean(process.env.CYBERWAVE_API_KEY?.trim()),
      },
    },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
}
