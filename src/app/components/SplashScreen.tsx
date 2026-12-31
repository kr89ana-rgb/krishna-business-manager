"use client";

import { useEffect, useState } from "react";

export default function SplashScreen() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
    }, 2200);

    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#07152f] text-white">
      <div className="flex h-36 w-36 items-center justify-center rounded-full border-4 border-[#d6a84c] shadow-[0_0_35px_rgba(214,168,76,0.25)]">
        <span className="text-4xl font-bold tracking-widest text-[#f8df91]">
          KBM
        </span>
      </div>

      <h1 className="mt-8 text-2xl font-bold tracking-[0.2em] text-[#f8df91]">
        KRISHNA
      </h1>

      <p className="mt-2 text-sm tracking-[0.25em]">
        BUSINESS MANAGER
      </p>

      <div className="mt-10 h-1.5 w-40 overflow-hidden rounded-full bg-white/20">
        <div className="h-full w-full origin-left animate-[loading_2s_ease-in-out] rounded-full bg-[#d6a84c]" />
      </div>

      <p className="mt-4 text-xs tracking-widest text-slate-400">
        SMART • SIMPLE • SECURE
      </p>
    </div>
  );
}