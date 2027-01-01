
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import AppShell from "./components/AppShell";
import PWARegister from "./components/PWARegister";
import SplashScreen from "./components/SplashScreen";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl = "https://krishna-business-manager-app.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "KRISHNA BUSINESS MANAGER | Business Accounting App",
    template: "%s | KRISHNA BUSINESS MANAGER",
  },
  description:
    "Manage your business with KRISHNA BUSINESS MANAGER. Digital cashbook, customer ledger, payment reminders and business reports in one app.",
  applicationName: "KRISHNA BUSINESS MANAGER",
  keywords: [
    "business management app",
    "cashbook app",
    "customer ledger app",
    "udhar khata app",
    "business accounting software",
    "payment reminder app",
    "digital hisab kitab",
    "business expense management",
    "cash in cash out",
    "KRISHNA BUSINESS MANAGER",
    "KRISHNA AND MOTORS",
  ],
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "KRISHNA BUSINESS MANAGER",
    title: "KRISHNA BUSINESS MANAGER - Business Accounting App",
    description:
      "Manage cashbook, customer ledger, payment reminders and business records in one place.",
    locale: "en_IN",
  },
  twitter: {
    card: "summary",
    title: "KRISHNA BUSINESS MANAGER",
    description:
      "Digital cashbook, customer ledger and business management app.",
  },
  manifest: "/manifest.json",
  icons: {
    icon: "/icon-192.png",
    shortcut: "/icon-192.png",
    apple: "/icon-192.png",
  },
  verification: {
    google: "50dqdQj2jabeOiE0gKMG93t-bgum7-onWPtQar28bek",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f172a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-slate-100">
        <PWARegister />
        <SplashScreen />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}

