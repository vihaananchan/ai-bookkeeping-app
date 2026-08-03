import { redirect } from "next/navigation";
import { signOut } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";

export default async function InboxPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-4 px-6">
      <h1 className="text-2xl font-semibold">Inbox</h1>
      <p className="text-ink-2">Signed in as {data.user.email}.</p>
      <form action={signOut}>
        <Button variant="secondary" type="submit">
          Log out
        </Button>
      </form>
    </main>
  );
}
