"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login, signup, type AuthState } from "@/app/(auth)/actions";
import { DEMO } from "@/lib/utils";

const DEMO_LOGINS = [
  { label: "Open the bakery", email: process.env.NEXT_PUBLIC_DEMO_BAKERY_EMAIL },
  { label: "Open the joinery", email: process.env.NEXT_PUBLIC_DEMO_JOINERY_EMAIL },
];

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(mode === "login" ? login : signup, undefined);
  const isSignup = mode === "signup";

  return (
    <div className="flex flex-col gap-4">
      {DEMO && !isSignup && (
        <div className="flex flex-col gap-2">
          {DEMO_LOGINS.map((demo) => (
            <form key={demo.label} action={action}>
              <input type="hidden" name="email" value={demo.email ?? ""} />
              <input type="hidden" name="password" value={process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? ""} />
              <Button type="submit" variant="secondary" className="w-full" disabled={pending}>
                {demo.label}
              </Button>
            </form>
          ))}
        </div>
      )}

      <form action={action} className="flex flex-col gap-4">
        {isSignup && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="business_name">Business name</Label>
            <Input id="business_name" name="business_name" autoComplete="organization" required />
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            minLength={isSignup ? 8 : undefined}
            required
          />
          {isSignup && <p className="text-xs text-ink-2">At least 8 characters.</p>}
        </div>

        {state?.error && (
          <p role="alert" className="text-sm text-critical">
            {state.error}
          </p>
        )}
        {state?.notice && (
          <p role="status" className="text-sm text-good">
            {state.notice}
          </p>
        )}

        <Button type="submit" disabled={pending}>
          {pending ? "One moment" : isSignup ? "Create account" : "Log in"}
        </Button>

        {!DEMO && (
          <p className="text-sm text-ink-2">
            {isSignup ? (
              <>
                Already have an account?{" "}
                <Link href="/login" className="text-primary underline underline-offset-2">
                  Log in
                </Link>
              </>
            ) : (
              <>
                New to Docket?{" "}
                <Link href="/signup" className="text-primary underline underline-offset-2">
                  Create an account
                </Link>
              </>
            )}
          </p>
        )}
      </form>
    </div>
  );
}
