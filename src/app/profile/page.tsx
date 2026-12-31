
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function BusinessProfilePage() {
  const router = useRouter();

  const [businessName, setBusinessName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [businessAddress, setBusinessAddress] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [logoFile, setLogoFile] = useState<File | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    loadProfile();
  }, []);

  async function loadProfile() {
    const { data: authData } = await supabase.auth.getUser();

    if (!authData.user) {
      router.replace("/login");
      return;
    }

    const { data, error } = await supabase
      .from("business_profiles")
      .select("*")
      .eq("user_id", authData.user.id)
      .maybeSingle();

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    if (data) {
      setBusinessName(data.business_name || "");
      setOwnerName(data.owner_name || "");
      setMobileNumber(data.mobile_number || "");
      setBusinessAddress(data.business_address || "");
      setLogoUrl(data.logo_url || "");
    }

    setLoading(false);
  }

  async function saveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError("");
    setMessage("");

    if (!businessName.trim()) {
      setError("Business name is required.");
      return;
    }

    setSaving(true);

    const { data: authData } = await supabase.auth.getUser();

    if (!authData.user) {
      setError("Please login again.");
      setSaving(false);
      router.replace("/login");
      return;
    }

    let finalLogoUrl = logoUrl;

    if (logoFile) {
      const extension = logoFile.type === "image/png" ? "png" : "jpg";
      const filePath = `${authData.user.id}/${Date.now()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("business-logos")
        .upload(filePath, logoFile, {
          upsert: true,
          contentType: logoFile.type,
        });

      if (uploadError) {
        setError("Logo upload failed: " + uploadError.message);
        setSaving(false);
        return;
      }

      const { data: publicData } = supabase.storage
        .from("business-logos")
        .getPublicUrl(filePath);

      finalLogoUrl = publicData.publicUrl;
    }

    const { error: saveError } = await supabase
      .from("business_profiles")
      .upsert(
        {
          user_id: authData.user.id,
          business_name: businessName.trim(),
          owner_name: ownerName.trim(),
          mobile_number: mobileNumber.trim(),
          business_address: businessAddress.trim(),
          logo_url: finalLogoUrl,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );

    if (saveError) {
      setError(saveError.message);
      setSaving(false);
      return;
    }

    setLogoUrl(finalLogoUrl);
    setLogoFile(null);
    setMessage("Business profile and logo saved successfully!");
    setSaving(false);
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-100">
        <p className="text-slate-600 font-semibold">
          Loading Business Profile...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#071A38] p-5 flex items-center justify-center">
      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-[#A87520] via-[#F8D477] to-[#A87520]" />

        <div className="p-6 sm:p-9">
          <div className="text-center mb-8">
            <div className="text-4xl mb-3">🏢</div>
            <h1 className="text-2xl font-extrabold text-[#101F3C]">
              Business Profile
            </h1>
            <p className="text-sm text-slate-500 mt-2">
              Enter your business details and upload your logo
            </p>
          </div>

          <form onSubmit={saveProfile} className="space-y-5">
            <div>
              <label className="block text-sm font-bold text-[#101F3C] mb-2">
                Business Logo
              </label>

              <div className="flex flex-col items-center gap-3 border-2 border-dashed border-slate-300 rounded-2xl p-5">
                {logoFile ? (
                  <img
                    src={URL.createObjectURL(logoFile)}
                    alt="Selected business logo"
                    className="w-28 h-28 object-contain rounded-xl"
                  />
                ) : logoUrl ? (
                  <img
                    src={logoUrl}
                    alt="Business logo"
                    className="w-28 h-28 object-contain rounded-xl"
                  />
                ) : (
                  <div className="w-28 h-28 rounded-xl bg-slate-100 flex items-center justify-center text-5xl">
                    🏢
                  </div>
                )}

                <label className="cursor-pointer bg-[#101F3C] text-white px-5 py-2.5 rounded-xl font-bold text-sm">
                  Choose Logo
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;

                      if (!["image/jpeg", "image/png"].includes(file.type)) {
                        setError("Only JPG and PNG files are allowed.");
                        e.target.value = "";
                        return;
                      }

                      if (file.size > 2 * 1024 * 1024) {
                        setError("Logo size must be less than 2 MB.");
                        e.target.value = "";
                        return;
                      }

                      setError("");
                      setLogoFile(file);
                    }}
                  />
                </label>

                <p className="text-xs text-slate-500">
                  JPG or PNG • Maximum size 2 MB
                </p>
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-[#101F3C] mb-2">
                Business / Firm Name *
              </label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Enter business name"
                className="w-full border border-slate-300 rounded-xl p-3.5 text-slate-800 outline-none focus:border-[#D4AF62]"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#101F3C] mb-2">
                Owner Name
              </label>
              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Enter owner name"
                className="w-full border border-slate-300 rounded-xl p-3.5 text-slate-800 outline-none focus:border-[#D4AF62]"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#101F3C] mb-2">
                Mobile Number
              </label>
              <input
                type="tel"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="Enter mobile number"
                className="w-full border border-slate-300 rounded-xl p-3.5 text-slate-800 outline-none focus:border-[#D4AF62]"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#101F3C] mb-2">
                Business Address
              </label>
              <textarea
                rows={3}
                value={businessAddress}
                onChange={(e) => setBusinessAddress(e.target.value)}
                placeholder="Enter complete business address"
                className="w-full border border-slate-300 rounded-xl p-3.5 text-slate-800 outline-none focus:border-[#D4AF62] resize-none"
              />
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
              disabled={saving}
              className="w-full bg-gradient-to-r from-[#D4AF62] to-[#B8862B] hover:from-[#E8C778] hover:to-[#C9973D] disabled:opacity-60 text-[#101F3C] font-extrabold rounded-xl p-3.5 shadow-lg transition-all"
            >
              {saving ? "Saving..." : "SAVE BUSINESS PROFILE"}
            </button>
          </form>

          <button
            type="button"
            onClick={() => router.push("/")}
            className="w-full mt-4 border border-slate-300 text-slate-700 font-bold rounded-xl p-3 hover:bg-slate-50"
          >
            ← Back to Dashboard
          </button>
        </div>
      </div>
    </main>
  );
}
