import { redirect } from "next/navigation";
import { getSupabaseServer } from "@/lib/supabase-server";
import AICommanderClient from "./commander-client";

export const dynamic = "force-dynamic";

export default async function AICommanderPage() {
  const supabase = await getSupabaseServer();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login?next=%2Fai-commander");

  const { data: organization, error: organizationError } = await supabase
    .from("organizations")
    .select("id")
    .eq("slug", "wedvira")
    .eq("created_by", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (organizationError || !organization) redirect("/");

  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("role")
    .eq("organization_id", organization.id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membershipError || membership?.role !== "owner") redirect("/");

  return <AICommanderClient />;
}
