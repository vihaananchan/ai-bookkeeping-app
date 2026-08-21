import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Log in" };

const MESSAGES: Record<string, string> = {
  confirm: "That confirmation link did not work. It may have expired. Try logging in, or sign up again.",
  workspace: "This account has no workspace yet. Please contact support.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const message = error ? MESSAGES[error] : undefined;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Log in</CardTitle>
        <CardDescription>Welcome back.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 pt-4">
        {message && (
          <p role="alert" className="text-sm text-critical">
            {message}
          </p>
        )}
        <AuthForm mode="login" />
      </CardContent>
    </Card>
  );
}
