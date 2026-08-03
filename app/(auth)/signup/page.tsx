import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Create an account" };

export default function SignupPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Create your workspace</CardTitle>
        <CardDescription>Each business gets its own private workspace. The first month is free.</CardDescription>
      </CardHeader>
      <CardContent className="pt-4">
        <AuthForm mode="signup" />
      </CardContent>
    </Card>
  );
}
