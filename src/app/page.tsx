
import Image from "next/image";
import Link from "next/link";

export const metadata = {
  title: "KRISHNA BUSINESS MANAGER | Free Business Accounting App",
  description:
    "KRISHNA BUSINESS MANAGER helps you manage daily cashbook, customer ledger, payment reminders and business reports. Download the Android business management app.",
  keywords: [
    "KRISHNA BUSINESS MANAGER",
    "business accounting app",
    "digital cashbook app",
    "customer ledger app",
    "business management software",
    "payment reminder app",
    "Android business app",
    "digital hisab kitab",
    "free business accounting software",
  ],
  alternates: {
    canonical: "/",
  },
};

const features = [
  {
    icon: "₹",
    title: "Digital Cashbook",
    description:
      "Record daily cash in, cash out and closing balance. Keep your business cash records organised.",
  },
  {
    icon: "♙",
    title: "Customer Ledger",
    description:
      "Maintain customer-wise payment records, received amounts and outstanding balances.",
  },
  {
    icon: "◷",
    title: "Payment Reminders",
    description:
      "Track pending payments, due dates and upcoming payment reminders.",
  },
  {
    icon: "▤",
    title: "Business Reports",
    description:
      "View business records and download useful financial reports.",
  },
];

const faqs = [
  {
    question: "What is KRISHNA BUSINESS MANAGER?",
    answer:
      "KRISHNA BUSINESS MANAGER is a business management application for maintaining digital cashbook, customer ledger, payment reminders and business reports.",
  },
  {
    question: "Can I download the Android app?",
    answer:
      "Yes. You can download the KRISHNA BUSINESS MANAGER Android APK from the official download page.",
  },
  {
    question: "Can I maintain customer payment records?",
    answer:
      "Yes. The customer ledger helps you maintain customer-wise received and paid transaction records.",
  },
  {
    question: "Can I use the application online?",
    answer:
      "Yes. You can access the web application and Android app using an internet connection.",
  },
];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-white text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3">
          <Link href="/" className="flex items-center gap-3">
            <Image
              src="/krishna-logo.svg"
              alt="KRISHNA BUSINESS MANAGER Logo"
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
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/download"
              className="hidden rounded-lg border border-amber-500 px-4 py-2.5 text-sm font-bold text-[#071A38] sm:block"
            >
              Download App
            </Link>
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
              Business Accounting &amp; Management
              <span className="block text-amber-400">
                Made Simpler.
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-8 text-slate-300 md:text-lg">
              KRISHNA BUSINESS MANAGER is a digital business
              management app to manage your daily cashbook,
              customer ledger, payment reminders and business
              financial records in one place.
            </p>

            <div className="mt-9 flex flex-wrap gap-4">
              <Link
                href="/download"
                className="rounded-xl bg-amber-400 px-6 py-4 font-extrabold text-[#071A38] shadow-lg transition hover:bg-amber-300"
              >
                Download Android App ↓
              </Link>

              <Link
                href="/login"
                className="rounded-xl border border-white/40 px-6 py-4 font-bold text-white hover:bg-white/10"
              >
                Login to Account
              </Link>
            </div>

            <p className="mt-5 text-xs text-slate-400">
              Android APK • Internet connection required
            </p>
          </div>

          <div className="flex justify-center">
            <div className="w-full max-w-md rounded-3xl border border-amber-400/30 bg-white/10 p-7 text-center shadow-2xl backdrop-blur">
              <Image
                src="/krishna-logo.svg"
                alt="KRISHNA BUSINESS MANAGER"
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
            Business Accounting App Features
          </h2>
          <p className="mt-4 text-slate-600">
            Useful digital tools to keep your business financial
            records organised.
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
            Download KRISHNA BUSINESS MANAGER APK
          </h2>
          <p className="mx-auto mt-4 max-w-xl leading-7 text-slate-600">
            Get the Android business management application
            and manage your cashbook, customer ledger and
            payment records online.
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link
              href="/download"
              className="rounded-xl bg-[#071A38] px-7 py-4 font-bold text-white hover:bg-blue-900"
            >
              Download Android App
            </Link>
            <Link
              href="/login"
              className="rounded-xl border border-[#071A38] px-7 py-4 font-bold text-[#071A38] hover:bg-white"
            >
              Open Web App
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-5 py-20">
        <h2 className="mb-10 text-center text-3xl font-black text-[#071A38]">
          Frequently Asked Questions
        </h2>

        <div className="space-y-6">
          {faqs.map((faq) => (
            <div
              key={faq.question}
              className="rounded-xl border border-slate-200 p-6"
            >
              <h3 className="font-extrabold text-[#071A38]">
                {faq.question}
              </h3>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                {faq.answer}
              </p>
            </div>
          ))}
        </div>
      </section>

      <footer className="bg-[#071A38] px-5 py-8 text-center text-sm text-slate-300">
        <p className="font-bold tracking-wide text-white">
          KRISHNA BUSINESS MANAGER
        </p>
        <p className="mt-2">
          Smart Business. Better Control.
        </p>
        <p className="mt-3">
          <Link href="/download" className="text-amber-300 hover:underline">
            Download Android App
          </Link>
          {" | "}
          <Link href="/login" className="text-amber-300 hover:underline">
            Login
          </Link>
        </p>
        <p className="mt-4 text-xs text-slate-400">
          © {new Date().getFullYear()} KRISHNA BUSINESS MANAGER. All rights reserved.
        </p>
      </footer>
    </main>
  );
}


