"use client";

import { useActionState } from "react";
import { credentialsLogin } from "@/lib/auth-actions";

export default function SignInForm({ nextPath }: { nextPath: string }) {
  const [state, formAction, isPending] = useActionState(credentialsLogin, null);

  return (
    <form action={formAction} className="mt-6 space-y-4 text-left">
      <input type="hidden" name="next" value={nextPath} />
      <label className="block">
        <span className="text-sm font-medium">Work email</span>
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@elevatepay.co"
          className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand-100"
        />
      </label>
      <label className="block">
        <span className="text-sm font-medium">Team password</span>
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand-100"
        />
      </label>
      {!isPending && state?.error && (
        <p role="alert" className="text-sm text-red-600">
          Couldn’t sign in. Check your work email and team password, or ask your administrator for access.
        </p>
      )}
      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-dark disabled:opacity-50"
      >
        {isPending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
