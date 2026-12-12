import { redirect } from "next/navigation";
import { getSessionUser } from "@/auth";
import { LogoMark } from "@/components/Logo";
import SignInForm from "./SignInForm";

export const metadata = {
  title: "Sign in — Elevate Pay Control Centre",
  robots: { index: false, follow: false },
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const user = await getSessionUser();
  if (user) redirect("/");

  const params = await searchParams;
  const allowlistConfigured = Boolean(process.env.AUTH_ALLOWED_EMAILS?.trim());

  return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-8 text-center shadow-sm">
        <LogoMark className="mx-auto size-14" />
        <h1 className="mt-5 text-2xl font-bold tracking-tight">Elevate Pay</h1>
        <p className="text-sm font-medium text-brand">Content &amp; Creator Control Centre</p>
        <p className="mt-4 text-sm text-neutral-600">
          Sign in with an allowlisted work email and the shared team password.
        </p>
        {!allowlistConfigured && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-left text-xs text-amber-900">
            AUTH_ALLOWED_EMAILS is not set. Add comma-separated emails in the environment before
            anyone can sign in.
          </p>
        )}
        <SignInForm nextPath={params.next ?? "/"} />
      </div>
    </div>
  );
}
