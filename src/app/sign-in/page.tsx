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
  const available = Boolean(
    process.env.AUTH_ALLOWED_EMAILS?.trim() && process.env.AUTH_SECRET?.trim() && process.env.AUTH_PASSWORD?.trim(),
  );

  return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-8 text-center shadow-sm">
        <LogoMark className="mx-auto size-14" />
        <p className="mt-5 text-sm font-medium text-brand">Elevate Pay</p>
        <h1 className="text-2xl font-bold tracking-tight">Control Centre</h1>
        {available ? (
          <SignInForm nextPath={params.next ?? "/"} />
        ) : (
          <p role="alert" className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Sign-in is unavailable. Contact your team administrator.
          </p>
        )}
      </div>
    </div>
  );
}
