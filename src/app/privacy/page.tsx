import { redirect } from "next/navigation";

/** The old English template is replaced by the written Turkish Gizlilik Politikası. */
export default function Privacy() {
  redirect("/gizlilik");
}
