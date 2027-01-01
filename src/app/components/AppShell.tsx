

"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import Sidebar from "./Sidebar";

export default function AppShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const isPublicPage =
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/download";

  const [authorized, setAuthorized] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (isPublicPage) {
      setChecking(false);
      return;
    }

    let active = true;

    setChecking(true);
    setAuthorized(false);

    async function checkSession() {
      const { data, error } = await supabase.auth.getSession();

      if (!active) return;

      if (error || !data.session) {
        setAuthorized(false);
        setChecking(false);
        router.replace("/login");
        return;
      }

      setAuthorized(true);
      setChecking(false);
    }

    void checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;

      if (session) {
        setAuthorized(true);
        setChecking(false);
      } else {
        setAuthorized(false);
        setChecking(false);
        router.replace("/login");
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [isPublicPage, router]);

  // Public pages par login ki zarurat nahi
  if (isPublicPage) {
    return <>{children}</>;
  }

  // Login check
  if (checking || !authorized) {
    return (
      <main className="min-h-screen bg-slate-100 flex items-center justify-center">
        <p className="text-lg font-semibold text-slate-600">
          Checking login...
        </p>
      </main>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <Sidebar />
      <main className="flex-1 min-w-0">{children}</main>
    </div>
  );
}