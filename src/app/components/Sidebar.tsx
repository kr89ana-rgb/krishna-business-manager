
"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  const menu = [
    { name: "Dashboard", href: "/", icon: "⌂" },
    { name: "Cashbook", href: "/cashbook", icon: "₹" },
    { name: "Customers", href: "/customers", icon: "♙" },
    { name: "Reminders", href: "/reminders", icon: "◷" },
    { name: "Reports", href: "/reports", icon: "▤" },
  ];

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  return (
    <aside className="w-full md:w-64 md:min-h-screen md:h-screen md:sticky md:top-0 shrink-0 bg-[#071A38] text-white p-4 md:p-5 flex flex-col border-r border-[#D4AF62]">

      {/* PREMIUM KRISHNA LOGO */}
      <div className="flex flex-col items-center mb-8">
        <Image
          src="/krishna-logo.svg"
          alt="KRISHNA BUSINESS MANAGER Logo"
          width={220}
          height={220}
          priority
          className="w-full max-w-[210px] h-auto object-contain"
        />

        <div className="w-full h-px bg-gradient-to-r from-transparent via-[#D4AF62] to-transparent mt-3" />
      </div>

      {/* NAVIGATION */}
      <div>
        <p className="text-[10px] font-bold tracking-[2px] text-[#D4AF62] px-3 mb-3">
          MAIN MENU
        </p>

        <nav className="flex flex-wrap md:flex-col gap-2">
          {menu.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href ||
                  pathname.startsWith(item.href + "/");

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200 ${
                  active
                    ? "bg-gradient-to-r from-[#F8D477] to-[#C99432] text-[#071A38] shadow-lg font-bold"
                    : "text-slate-300 hover:bg-white/10 hover:text-[#F8D477]"
                }`}
              >
                <span className="text-xl w-6 text-center">
                  {item.icon}
                </span>

                <span className="text-sm font-semibold">
                  {item.name}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* BOTTOM BRANDING */}
      <div className="hidden md:block mt-auto">
        <div className="border-t border-[#D4AF62]/40 pt-5 mb-4">
          <p className="text-xs text-slate-400 text-center">
            SMART BUSINESS.
          </p>
          <p className="text-xs text-[#D4AF62] text-center font-semibold mt-1">
            BETTER CONTROL.
          </p>
        </div>

        <button
          onClick={handleLogout}
          className="w-full text-left px-4 py-3 rounded-xl text-red-300 hover:bg-red-500/10 transition-colors"
        >
          ↪ <span className="ml-2 text-sm font-semibold">Logout</span>
        </button>
      </div>

      {/* MOBILE LOGOUT */}
      <button
        onClick={handleLogout}
        className="md:hidden mt-3 px-3 py-2 rounded-xl text-red-300 hover:bg-red-500/10 text-sm text-left"
      >
        ↪ Logout
      </button>

    </aside>
  );
}
