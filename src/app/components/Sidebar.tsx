
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  const menu = [
    { name: "Dashboard", href: "/", icon: "🏠" },
    { name: "Cashbook", href: "/cashbook", icon: "💰" },
    { name: "Customers", href: "/customers", icon: "👥" },
    { name: "Reminders", href: "/reminders", icon: "🔔" },
    { name: "Reports", href: "/reports", icon: "📊" },
  ];

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  return (
    <aside className="w-64 min-h-screen bg-slate-900 text-white p-4">
      <h1 className="text-xl font-bold mb-8">
        KRISHNA BUSINESS MANAGER
      </h1>

      <nav className="space-y-2">
        {menu.map((item) => {
          const active = pathname === item.href;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg ${
                active
                  ? "bg-blue-600 text-white"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              <span>{item.icon}</span>
              <span className="text-sm">{item.name}</span>
            </Link>
          );
        })}
      </nav>

      <button
        onClick={handleLogout}
        className="w-full text-left mt-8 px-4 py-3 rounded-lg text-red-400 hover:bg-slate-800"
      >
        🚪 Logout
      </button>
    </aside>
  );
}
