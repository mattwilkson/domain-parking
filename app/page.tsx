import { redirect } from "next/navigation";

// Primary-host root: the dashboard is the only thing served here.
// (Parked domains never reach this page; the proxy rewrites them.)
export default function Home() {
  redirect("/admin");
}
