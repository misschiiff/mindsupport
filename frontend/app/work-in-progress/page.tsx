import { redirect } from "next/navigation";

export default function WorkInProgressRedirect() {
  redirect("/manager");
}
