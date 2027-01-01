
import Image from "next/image";
import Link from "next/link";

const features = [
  {
    icon: "₹",
    title: "Digital Cashbook",
    description: "Record daily cash in, cash out and closing balance.",
  },
  {
    icon: "♙",
    title: "Customer Ledger",
    description: "Maintain customer-wise payment and transaction records.",
  },
  {
    icon: "◷",
    title: "Payment Reminders",
    description: "Track pending payments, due dates and reminders.",
  },
  {
    icon: "▤",
    title: "Business Reports",
    description: "View business records and download reports.",
  },
];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-white text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3">
          <div className="flex items-center gap-3">
            <Image
              src="/krishna-logo.svg"
              alt="KRISHNA BUSINESS MANAGER"
              width={55}
              height={55}
              priority
              className="h-12 w-12 object-contain"
            />
            <div>
              <p className="text-sm font-extrabold tracking-wide text-[#071A38]">
                KRISHNA
              </p>
              <p className="text-[10px] font-bold tracking-widest text-amber-600">
                BUSINESS MANAGER
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg bg-[#071A38] px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-900"
            >
              Login
            </Link>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden bg-[#071A38]">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 md:grid-cols-2 md:py-28">
          <div>
            <p className="mb-5 inline-block rounded-full border border-amber-400/40 bg-amber-400/10 px-4 py-2 text-xs font-bold tracking-wider text-amber-300">
              SMART BUSINESS. BETTER CONTROL.
            </p>

            <h1 className="text-4xl font-black leading-tight text-white md:text-6xl">
              Manage Your Business
              <span className="block text-amber-400">
                The Smarter Way.
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-8 text-slate-300 md:text-lg">
              Manage your daily cashbook, customer ledger, payment
              reminders and business records with KRISHNA BUSINESS
              MANAGER.
            </p>

            <div className="mt-9 flex flex-wrap gap-4">
              <a
                href="/downloads/krishna-business-manager.apk"
                download
                className="rounded-xl bg-amber-400 px-6 py-4 font-extrabold text-[#071A38] shadow-lg transition hover:bg-amber-300"
              >
                ↓ Download Android App
              </a>

              <Link
                href="/login"
                className="rounded-xl border border-white/40 px-6 py-4 font-bold text-white hover:bg-white/10"
              >
                Login to Account
              </Link>
            </div>

            <p className="mt-5 text-xs text-slate-400">
              Android APK download • Internet connection required
            </p>
          </div>

          <div className="flex justify-center">
            <div className="w-full max-w-md rounded-3xl border border-amber-400/30 bg-white/10 p-7 text-center shadow-2xl backdrop-blur">
              <Image
                src="/krishna-logo.svg"
                alt="KRISHNA BUSINESS MANAGER Logo"
                width={260}
                height={260}
                className="mx-auto h-52 w-52 object-contain"
              />
              <h2 className="mt-4 text-2xl font-extrabold text-white">
                KRISHNA BUSINESS MANAGER
              </h2>
              <p className="mt-2 text-sm text-amber-300">
                Your Business. Your Records. Your Control.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-20">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <p className="text-sm font-bold uppercase tracking-widest text-amber-600">
            Everything in one place
          </p>
          <h2 className="mt-3 text-3xl font-black text-[#071A38] md:text-4xl">
            Manage Your Business Easily
          </h2>
          <p className="mt-4 text-slate-600">
            Useful tools to keep your business financial records organised.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-xl bg-[#071A38] text-2xl font-bold text-amber-400">
                {feature.icon}
              </div>
              <h3 className="text-lg font-extrabold text-[#071A38]">
                {feature.title}
              </h3>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-slate-100 px-5 py-16">
        <div className="mx-auto max-w-4xl text-center">
          <h2 className="text-3xl font-black text-[#071A38]">
            Start Managing Your Business Better
          </h2>
          <p className="mx-auto mt-4 max-w-xl leading-7 text-slate-600">
            Access your business records from the KRISHNA BUSINESS
            MANAGER web application or Android APK.
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <a
              href="/downloads/krishna-business-manager.apk"
              download
              className="rounded-xl bg-[#071A38] px-7 py-4 font-bold text-white hover:bg-blue-900"
            >
              Download APK
            </a>
            <Link
              href="/login"
              className="rounded-xl border border-[#071A38] px-7 py-4 font-bold text-[#071A38] hover:bg-white"
            >
              Open Web App
            </Link>
          </div>
        </div>
      </section>

      <footer className="bg-[#071A38] px-5 py-8 text-center text-sm text-slate-300">
        <p className="font-bold tracking-wide text-white">
          KRISHNA BUSINESS MANAGER
        </p>
        <p className="mt-2">
          Smart Business. Better Control.
        </p>
        <p className="mt-4 text-xs text-slate-400">
          © {new Date().getFullYear()} KRISHNA BUSINESS MANAGER. All rights reserved.
        </p>
      </footer>
    </main>
  );
}

