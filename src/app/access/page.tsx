import Link from "next/link";
import { AccessClient } from "@/components/AccessClient";
import { canEnableDemoOperatorLogin } from "@/lib/domain/auth";
import { getAuthenticatedOperator } from "@/lib/supabase/auth";

export const instant = false;

export default async function AccessPage() {
  const operator = await getAuthenticatedOperator();
  const showDemoLogin = canEnableDemoOperatorLogin(
    process.env.NODE_ENV,
    process.env.DEMO_OPERATOR_PASSWORD
  );

  return (
    <main className="mx-auto max-w-xl space-y-6">
      <div className="border-b border-stone-200 pb-5">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-stone-500">
          Identity · RBAC
        </p>
        <h1 className="font-editorial mt-1 text-3xl font-medium tracking-tight text-stone-900">
          Operator Access
        </h1>
        <p className="mt-1 text-xs text-stone-600">
          Citizens can report hazards after signing in. Moderators unlock Approve, Reject, and
          Proof-of-Resolution locks at the Governance Gate.
        </p>
      </div>
      <AccessClient operator={operator} showDemoLogin={showDemoLogin} />
      <p className="text-center text-[11px] text-stone-500">
        Prefer the queue? Continue to{" "}
        <Link href="/incidents" className="font-medium text-amber-800 underline underline-offset-4">
          Governance Gate
        </Link>
        .
      </p>
    </main>
  );
}
