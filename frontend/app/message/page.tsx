import { redirect } from "next/navigation";

/** Keep legacy links on the single canonical anonymous-message route. */
export default function MessageAliasPage() {
  redirect("/say");
}
