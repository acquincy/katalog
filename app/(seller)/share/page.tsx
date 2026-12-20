import { redirect } from "next/navigation";

/** Sharing now lives on the home screen's Share tab. */
export default function SharePage() {
  redirect("/?tab=share");
}
