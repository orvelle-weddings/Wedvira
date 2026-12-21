import { redirect } from "next/navigation";

// The admin landing route delegates to the existing protected CRM page.
// Authorization remains enforced by the admin-leads Edge Function.
export default function AdminPage() {
  redirect("/admin/leads");
}
