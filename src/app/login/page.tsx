
"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    router.replace("/");
    router.refresh();
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#071A38] p-5 relative overflow-hidden">

      {/* Background Decoration */}
      <div className="absolute w-96 h-96 bg-[#D4AF62]/10 rounded-full blur-3xl -top-32 -left-32" />
      <div className="absolute w-96 h-96 bg-blue-500/10 rounded-full blur-3xl -bottom-32 -right-32" />

      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden border border-[#D4AF62]/50">

        {/* Gold Header */}
        <div className="h-2 bg-gradient-to-r from-[#A87520] via-[#F8D477] to-[#A87520]" />

        <div className="p-7 sm:p-9">

          {/* Logo */}
          <div className="flex justify-center mb-5">
            <Image
              src="/krishna-logo.svg"
              alt="KRISHNA BUSINESS MANAGER"
              width={220}
              height={220}
              priority
              className="w-48 h-auto object-contain"
            />
          </div>

          <div className="text-center mb-8">
            <h1 className="text-2xl font-extrabold text-[#101F3C]">
              Welcome Back!
            </h1>

            <p className="text-sm text-slate-500 mt-2">
              Login to your business dashboard
            </p>
          </div>

          {/* Login Form */}
          <form onSubmit={handleLogin} className="space-y-5">

            <div>
              <label className="block text-sm font-bold text-[#101F3C] mb-2">
                Email Address
              </label>

              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="w-full border border-slate-300 rounded-xl p-3.5 text-slate-800 outline-none focus:border-[#D4AF62] focus:ring-2 focus:ring-[#D4AF62]/20 transition"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#101F3C] mb-2">
                Password
              </label>

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full border border-slate-300 rounded-xl p-3.5 pr-16 text-slate-800 outline-none focus:border-[#D4AF62] focus:ring-2 focus:ring-[#D4AF62]/20 transition"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#A87520]"
                >
                  {showPassword ? "HIDE" : "SHOW"}
                </button>
              </div>
            </div>

            {error && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-200 p-3 rounded-xl">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-[#D4AF62] to-[#B8862B] hover:from-[#E8C778] hover:to-[#C9973D] disabled:opacity-60 text-[#101F3C] font-extrabold rounded-xl p-3.5 shadow-lg transition-all"
            >
              {loading ? "Logging in..." : "LOGIN TO DASHBOARD →"}
            </button>

          </form>

          <div className="border-t border-slate-200 mt-7 pt-5 text-center">
            <p className="text-xs text-slate-500">
              🔒 Secure Business Management
            </p>

            <p className="text-[10px] text-[#A87520] font-bold tracking-widest mt-2">
              SMART BUSINESS. BETTER CONTROL.
            </p>
          </div>

        </div>
      </div>
    </main>
  );
}
