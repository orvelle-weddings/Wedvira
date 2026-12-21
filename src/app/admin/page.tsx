import { redirect } from "next/navigation";

// The command center reads live metrics through the admin-authorized
// admin-dashboard Edge Function. Existing operational screens remain intact.
export default function AdminPage() {
  redirect("/admin/control");
}
