import type { Metadata } from "next";
import { SignupForm } from "@/components/auth/signup-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = {
  title: "Create account",
  description: "Join BidBlitz. Create an account with your email and a password.",
  robots: { index: false, follow: false },
};

export default async function SignupPage({ searchParams }: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  const redirectTo = safeNext(typeof next === "string" ? next : undefined, "");
  return (
    <AuthShell
      eyebrow="Join BidBlitz"
      title="Sell what you no longer need."
      description="Browse without an account. Create a free account to post items, save listings and contact sellers."
    >
      <SignupForm redirectTo={redirectTo} />
    </AuthShell>
  );
}
