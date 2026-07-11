import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdminSession } from "@/lib/auth";
import { logout } from "@/lib/actions/auth";

const NAV = [
  { href: "/admin", label: "Listings" },
  { href: "/admin/offers", label: "Offers" },
  { href: "/admin/transactions", label: "Transactions" },
  { href: "/admin/analytics", label: "Analytics" },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Defense in depth: the proxy already gates /admin, but never rely on it alone.
  if (!(await isAdminSession())) redirect("/login");

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 py-3">
          <nav className="flex items-center gap-1 overflow-x-auto">
            <span className="mr-3 hidden sm:block text-sm font-semibold">
              Portfolio
            </span>
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-lg px-3 py-1.5 text-sm text-stone-600 hover:bg-stone-100 hover:text-stone-900 whitespace-nowrap"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <form action={logout}>
            <button className="text-sm text-stone-400 hover:text-stone-700">
              Sign out
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-8">
        {children}
      </main>
    </div>
  );
}
