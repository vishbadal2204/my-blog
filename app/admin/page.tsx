import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getUserBySessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import AdminClient from "./AdminClient";

export default async function AdminPage() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = token ? await getUserBySessionToken(token) : null;

  if (!user || user.role !== "admin") {
    redirect("/login");
  }

  return <AdminClient user={{ id: user.id, name: user.name, email: user.email, role: user.role }} />;
}
