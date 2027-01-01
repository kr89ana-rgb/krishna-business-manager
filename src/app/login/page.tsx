
"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();

  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    const cleanEmail = email.trim().toLowerCase();

    if (mode === "signup") {
      if (password.length < 6) {
        setError("Password must be at least 6 characters.");
        setLoading(false);
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
      });

      if (error) {
        setError(error.message);
        setLoading(false);
        return;
      }

      if (data.session) {
       window.location.href = "/dashboard";
        router.refresh();
        return;
      }

      setMessage(
        "Account created! Please check your email and verify your account before logging in."
      );
      setMode("login");
      setPassword("");
      setLoading(false);
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    window.location.href = "/dashboard";
    router.refresh();
  }

  function changeMode(nextMode: "login" | "signup") {
    setMode(nextMode);
    setError("");
    setMessage("");
    setPassword("");
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#071A38] p-5 relative overflow-hidden">

      <div className="absolute w-96 h-96 bg-[#D4AF62]/10 rounded-full blur-3xl -top-32 -left-32" />
      <div className="absolute w-96 h-96 bg-blue-500/10 rounded-full blur-3xl -bottom-32 -right-32" />

      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden border border-[#D4AF62]/50">

        <div className="h-2 bg-gradient-to-r from-[#A87520] via-[#F8D477] to-[#A87520]" />

        <div className="p-7 sm:p-9">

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
              {mode === "login" ? "Welcome Back!" : "Create Your Account"}
            </h1>

            <p className="text-sm text-slate-500 mt-2">
              {mode === "login"
                ? "Login to your business dashboard"
                : "Register your business account"}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">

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
                  minLength={6}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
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
              {mode === "signup" && (
                <p className="text-xs text-slate-500 mt-2">
                  Password must contain at least 6 characters.
                </p>
              )}
            </div>

            {error && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-200 p-3 rounded-xl">
                {error}
              </p>
            )}

            {message && (
              <p className="text-sm text-green-700 bg-green-50 border border-green-200 p-3 rounded-xl">
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-[#D4AF62] to-[#B8862B] hover:from-[#E8C778] hover:to-[#C9973D] disabled:opacity-60 text-[#101F3C] font-extrabold rounded-xl p-3.5 shadow-lg transition-all"
            >
              {loading
                ? "Please wait..."
                : mode === "login"
                  ? "LOGIN TO DASHBOARD →"
                  : "CREATE NEW ACCOUNT →"}
            </button>

          </form>

          <div className="text-center mt-6">
            {mode === "login" ? (
              <p className="text-sm text-slate-600">
                New to Krishna Business Manager?{" "}
                <button
                  type="button"
                  onClick={() => changeMode("signup")}
                  className="font-bold text-[#A87520] hover:underline"
                >
                  Create Account
                </button>
              </p>
            ) : (
              <p className="text-sm text-slate-600">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => changeMode("login")}
                  className="font-bold text-[#A87520] hover:underline"
                >
                  Login Here
                </button>
              </p>
            )}
          </div>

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
