import Link from "next/link";

export const metadata = {
  title: "Download KRISHNA BUSINESS MANAGER App",
  description:
    "Download the KRISHNA BUSINESS MANAGER Android app. Manage cashbook, customer ledger, payment reminders and business accounts.",
};

export default function DownloadPage() {
  return (
    <main className="min-h-screen bg-[#071A38] text-white">
      <header className="max-w-6xl mx-auto px-6 py-6 flex justify-between items-center">
        <Link href="/" className="text-xl font-extrabold tracking-wide">
          KRISHNA <span className="text-[#D4AF62]">BUSINESS MANAGER</span>
        </Link>

        <Link
          href="/login"
          className="border border-[#D4AF62] text-[#F8D477] px-5 py-2 rounded-xl font-bold"
        >
          Login
        </Link>
      </header>

      <section className="max-w-5xl mx-auto px-6 py-20 text-center">
        <div className="inline-block border border-[#D4AF62]/50 rounded-full px-5 py-2 text-sm text-[#F8D477] mb-7">
          ANDROID APPLICATION
        </div>

        <h1 className="text-4xl md:text-6xl font-extrabold leading-tight">
          Manage Your Business
          <span className="block text-[#D4AF62] mt-2">
            Anytime, Anywhere
          </span>
        </h1>

        <p className="text-slate-300 text-lg max-w-2xl mx-auto mt-7 leading-relaxed">
          Manage your daily cashbook, customer ledger, payment reminders
          and business reports with KRISHNA BUSINESS MANAGER.
        </p>

        <div className="mt-10">
          <a
            href="/downloads/krishna-business-manager.apk"
            download
            className="inline-block bg-gradient-to-r from-[#D4AF62] to-[#B8862B] text-[#071A38] font-extrabold px-9 py-4 rounded-2xl shadow-xl hover:scale-105 transition"
          >
            DOWNLOAD ANDROID APP ↓
          </a>

          <p className="text-xs text-slate-400 mt-4">
            Android APK • Free Download
          </p>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-6 pb-20">
        <h2 className="text-3xl font-bold text-center mb-10">
          Powerful Business Features
        </h2>

        <div className="grid sm:grid-cols-2 gap-5">
          {[
            {
              icon: "💰",
              title: "Digital Cashbook",
              desc: "Record daily cash in, cash out and closing balance.",
            },
            {
              icon: "👥",
              title: "Customer Ledger",
              desc: "Maintain customer-wise received and paid records.",
            },
            {
              icon: "🔔",
              title: "Payment Reminders",
              desc: "Keep track of pending and upcoming payments.",
            },
            {
              icon: "📊",
              title: "Business Reports",
              desc: "View business transactions and financial summaries.",
            },
          ].map((feature) => (
            <div
              key={feature.title}
              className="bg-white/5 border border-white/10 rounded-2xl p-7"
            >
              <div className="text-4xl mb-4">{feature.icon}</div>
              <h3 className="text-xl font-bold text-[#F8D477]">
                {feature.title}
              </h3>
              <p className="text-slate-300 mt-3 leading-relaxed">
                {feature.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="text-center px-6 pb-20">
        <h2 className="text-3xl font-bold">
          Start Managing Your Business Today
        </h2>

        <Link
          href="/login"
          className="inline-block mt-7 bg-white text-[#071A38] font-extrabold px-8 py-3 rounded-xl"
        >
          Login / Create Account
        </Link>
      </section>

      <footer className="border-t border-white/10 text-center py-7 text-sm text-slate-400">
        © 2027 KRISHNA BUSINESS MANAGER. All Rights Reserved.
      </footer>
    </main>
  );
}