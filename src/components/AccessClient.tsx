"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  signInDemoModeratorAction,
  signInWithPasswordAction,
  signOutAction,
  signUpCitizenAction,
  type AuthActionState,
} from "@/app/auth/actions";
import type { AuthenticatedOperator } from "@/lib/supabase/auth";

const initialAuthState: AuthActionState = { ok: false };

function PendingButton({
  idleLabel,
  pendingLabel,
  className,
}: {
  idleLabel: string;
  pendingLabel: string;
  className: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? pendingLabel : idleLabel}
    </button>
  );
}

export function AccessClient({
  operator,
  showDemoLogin,
}: {
  operator: AuthenticatedOperator | null;
  showDemoLogin: boolean;
}) {
  const [authTab, setAuthTab] = useState<"signin" | "signup">("signin");
  const [signInState, signInAction] = useActionState(signInWithPasswordAction, initialAuthState);
  const [signUpState, signUpAction] = useActionState(signUpCitizenAction, initialAuthState);
  const [demoState, demoAction] = useActionState(signInDemoModeratorAction, initialAuthState);

  if (operator) {
    return (
      <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-700 font-mono text-xs font-semibold text-white">
            {operator.fullName.slice(0, 2).toUpperCase()}
          </span>
          <div>
            <div className="text-sm font-semibold text-stone-900">{operator.fullName}</div>
            <div className="font-mono text-[11px] text-stone-500">
              {operator.email} · {operator.globalRole}
            </div>
          </div>
        </div>
        <p className="text-xs text-stone-600">
          {operator.isModerator
            ? "Moderator session active. You can approve AI proposals and lock Proof of Resolution."
            : "Citizen session active. You can ingest hazards; governance actions stay view-only."}
        </p>
        <form action={signOutAction}>
          <PendingButton
            idleLabel="Sign Out"
            pendingLabel="Signing out..."
            className="rounded-full border border-stone-300 bg-[#FAF9F6] px-4 py-2 text-xs font-medium text-stone-700 cursor-pointer"
          />
        </form>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs space-y-5">
      {showDemoLogin && (
        <form action={demoAction}>
          <PendingButton
            idleLabel="Sign in as Demo Coordinator"
            pendingLabel="Authenticating..."
            className="w-full rounded-full bg-stone-950 px-4 py-2.5 text-xs font-semibold text-white cursor-pointer"
          />
          {demoState.error && (
            <p className="mt-2 font-mono text-[11px] text-rose-700">{demoState.error}</p>
          )}
        </form>
      )}

      <div className="inline-flex rounded-full border border-stone-200 bg-[#FAF9F6] p-0.5 text-[11px]">
        <button
          type="button"
          onClick={() => setAuthTab("signin")}
          className={`rounded-full px-3 py-1 font-medium cursor-pointer ${
            authTab === "signin" ? "bg-white text-stone-900 shadow-2xs" : "text-stone-500"
          }`}
        >
          Email Sign In
        </button>
        <button
          type="button"
          onClick={() => setAuthTab("signup")}
          className={`rounded-full px-3 py-1 font-medium cursor-pointer ${
            authTab === "signup" ? "bg-white text-stone-900 shadow-2xs" : "text-stone-500"
          }`}
        >
          Register Citizen
        </button>
      </div>

      {authTab === "signin" ? (
        <form action={signInAction} className="space-y-3">
          <input
            name="email"
            type="email"
            required
            placeholder="Email"
            className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-sm"
          />
          <input
            name="password"
            type="password"
            required
            placeholder="Password"
            className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-sm"
          />
          <PendingButton
            idleLabel="Sign In"
            pendingLabel="Signing in..."
            className="rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-800 cursor-pointer"
          />
          {signInState.error && (
            <p className="font-mono text-[11px] text-rose-700">{signInState.error}</p>
          )}
        </form>
      ) : (
        <form action={signUpAction} className="space-y-3">
          <input
            name="fullName"
            required
            placeholder="Full name"
            className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-sm"
          />
          <input
            name="email"
            type="email"
            required
            placeholder="Email"
            className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-sm"
          />
          <input
            name="password"
            type="password"
            required
            placeholder="Password (6+ characters)"
            className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-sm"
          />
          <PendingButton
            idleLabel="Create Citizen Account"
            pendingLabel="Creating..."
            className="rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-800 cursor-pointer"
          />
          {signUpState.error && (
            <p className="font-mono text-[11px] text-rose-700">{signUpState.error}</p>
          )}
        </form>
      )}
    </section>
  );
}
