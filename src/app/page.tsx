
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Customer = {
  id: string;
  name: string;
};

type Transaction = {
  id: string;
  customer_id: string;
  transaction_type: "received" | "paid";
  amount: number;
  description: string | null;
  transaction_date: string;
  created_at: string;
};

type PaymentReminder = {
  id: string;
  amount: number;
  due_date: string;
  note: string | null;
  status: "pending" | "paid" | "cancelled";
  customers: { name: string } | null;
};

type BusinessProfile = {
  business_name: string;
  owner_name: string | null;
  mobile_number: string | null;
  business_address: string | null;
};

export default function Home() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [reminders, setReminders] = useState<PaymentReminder[]>([]);
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [today, setToday] = useState<Date | null>(null);

  useEffect(() => {
    setToday(new Date());
  }, []);

  const todayString = today
    ? `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`
    : "";

  const monthString = today
    ? `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`
    : "";

  useEffect(() => {
    async function loadDashboard() {
      setLoading(true);
      setError("");

      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        setError("Please login to view your dashboard.");
        setLoading(false);
        return;
      }

      const userId = authData.user.id;

      const [
        customerResult,
        transactionResult,
        reminderResult,
        profileResult,
      ] = await Promise.all([
        supabase
          .from("customers")
          .select("id, name")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),

        supabase
          .from("transactions")
          .select(
            "id, customer_id, transaction_type, amount, description, transaction_date, created_at"
          )
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),

        supabase
          .from("payment_reminders")
          .select("id, amount, due_date, note, status, customers(name)")
          .eq("user_id", userId)
          .eq("status", "pending")
          .order("due_date", { ascending: true }),

        supabase
          .from("business_profiles")
          .select(
            "business_name, owner_name, mobile_number, business_address"
          )
          .eq("user_id", userId)
          .maybeSingle(),
      ]);

      if (customerResult.error) {
        setError(customerResult.error.message);
        setLoading(false);
        return;
      }

      if (transactionResult.error) {
        setError(transactionResult.error.message);
        setLoading(false);
        return;
      }

      if (reminderResult.error) {
        setError(reminderResult.error.message);
        setLoading(false);
        return;
      }

      if (profileResult.error) {
        setError(profileResult.error.message);
        setLoading(false);
        return;
      }

      setCustomers(customerResult.data || []);
      setTransactions(transactionResult.data || []);
      setReminders(
        (reminderResult.data || []) as unknown as PaymentReminder[]
      );
      setProfile(profileResult.data);

      setLoading(false);
    }

    loadDashboard();
  }, []);

  const totalReceived = transactions
    .filter((t) => t.transaction_type === "received")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const totalPaid = transactions
    .filter((t) => t.transaction_type === "paid")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const outstandingBalance = totalReceived - totalPaid;

  const todayTransactions = transactions.filter(
    (t) => t.transaction_date === todayString
  );

  const todayReceived = todayTransactions
    .filter((t) => t.transaction_type === "received")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const todayPaid = todayTransactions
    .filter((t) => t.transaction_type === "paid")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const monthlyTransactions = transactions.filter((t) =>
    t.transaction_date.startsWith(monthString)
  );

  const monthlyReceived = monthlyTransactions
    .filter((t) => t.transaction_type === "received")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const monthlyPaid = monthlyTransactions
    .filter((t) => t.transaction_type === "paid")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const customerName = (customerId: string) =>
    customers.find((c) => c.id === customerId)?.name || "Unknown Customer";

  const money = (amount: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);

  const dateFormat = (date: string) => {
    const [year, month, day] = date.split("-");
    return `${day}/${month}/${year}`;
  };

  const overdueReminders = reminders.filter(
    (r) => r.due_date < todayString
  );

  const dueTodayReminders = reminders.filter(
    (r) => r.due_date === todayString
  );

  const upcomingReminders = reminders.filter(
    (r) => r.due_date > todayString
  );

  const totalPendingAmount = reminders.reduce(
    (sum, r) => sum + Number(r.amount),
    0
  );

  if (loading) {
    return (
      <main className="min-h-screen bg-[#071A38] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-[#D6B15E] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-lg font-semibold text-white">
            Loading Dashboard...
          </p>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-[#F5F7FB] p-8 flex items-center justify-center">
        <div className="max-w-xl w-full bg-white rounded-2xl p-8 shadow-xl border border-slate-200">
          <h1 className="text-xl font-bold text-red-600">
            Dashboard Error
          </h1>
          <p className="mt-3 text-slate-700">{error}</p>
          <Link
            href="/login"
            className="inline-block mt-5 bg-[#071A38] hover:bg-[#102B52] text-[#E7C878] px-5 py-3 rounded-xl font-semibold"
          >
            Go to Login
          </Link>
        </div>
      </main>
    );
  }

  const summaryCards = [
    {
      title: "Total Customers",
      value: String(customers.length),
      subtitle: "Registered customers",
      icon: "👥",
      color: "text-[#173B68]",
    },
    {
      title: "Total Received",
      value: money(totalReceived),
      subtitle: "All customer receipts",
      icon: "↙",
      color: "text-emerald-600",
    },
    {
      title: "Total Paid",
      value: money(totalPaid),
      subtitle: "All customer payments",
      icon: "↗",
      color: "text-red-600",
    },
    {
      title: "Outstanding Balance",
      value: money(outstandingBalance),
      subtitle: "Net ledger balance",
      icon: "₹",
      color: "text-[#B58A32]",
    },
  ];

  return (
    <main className="min-h-screen bg-[#F4F6FA] text-[#17243A]">
      <header className="relative overflow-hidden bg-[#071A38] text-white shadow-xl">
        <div className="absolute -right-16 -top-24 w-72 h-72 rounded-full border border-[#D6B15E]/20" />
        <div className="absolute -right-4 -top-12 w-48 h-48 rounded-full border border-[#D6B15E]/20" />

        <div className="relative max-w-7xl mx-auto px-5 md:px-8 py-8">
          <div className="flex flex-wrap justify-between items-center gap-5">
            <div>
              <p className="text-[#D6B15E] text-xs font-bold tracking-[0.25em] uppercase mb-2">
                Welcome to your workspace
              </p>

              <h1 className="text-2xl md:text-3xl font-extrabold tracking-wide">
                {profile?.business_name || "KRISHNA BUSINESS MANAGER"}
              </h1>

              <p className="text-blue-100/70 mt-2 text-sm">
                Your business, beautifully organised.
              </p>
            </div>

            <div className="bg-white/10 border border-[#D6B15E]/30 rounded-xl px-5 py-3">
              <p className="text-xs text-[#D6B15E] font-semibold mb-1">
                TODAY
              </p>
              <p className="text-sm font-semibold">
                {today
                  ? today.toLocaleDateString("en-IN", {
                      weekday: "long",
                      day: "2-digit",
                      month: "long",
                      year: "numeric",
                    })
                  : ""}
              </p>
            </div>
          </div>

          <div className="h-1 w-24 bg-[#D6B15E] rounded-full mt-7" />
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-5 md:px-8 py-8">

        {/* BUSINESS PROFILE */}
        <section className="bg-white rounded-2xl p-6 shadow-sm border border-[#D6B15E]/40 mb-8">
          <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
            <div>
              <p className="text-xs font-bold tracking-widest text-[#B58A32] uppercase">
                Your business identity
              </p>
              <h2 className="text-xl font-extrabold text-[#071A38] mt-1">
                Business Profile
              </h2>
            </div>

            <Link
              href="/profile"
              className="bg-[#071A38] text-[#E7C878] px-4 py-2.5 rounded-xl text-sm font-bold hover:bg-[#102B52] transition"
            >
              Edit Profile →
            </Link>
          </div>

          {profile ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <p className="text-xs text-slate-500 font-semibold">
                  BUSINESS NAME
                </p>
                <p className="text-base font-bold text-[#071A38] mt-1">
                  {profile.business_name}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500 font-semibold">
                  OWNER NAME
                </p>
                <p className="text-base font-semibold text-slate-700 mt-1">
                  {profile.owner_name || "Not added"}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500 font-semibold">
                  MOBILE NUMBER
                </p>
                <p className="text-base font-semibold text-slate-700 mt-1">
                  {profile.mobile_number || "Not added"}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500 font-semibold">
                  BUSINESS ADDRESS
                </p>
                <p className="text-sm font-semibold text-slate-700 mt-1">
                  {profile.business_address || "Not added"}
                </p>
              </div>
            </div>
          ) : (
            <div className="bg-[#FBF6E9] rounded-xl p-5">
              <p className="text-sm text-slate-700">
                Your business profile has not been added yet.
              </p>
              <Link
                href="/profile"
                className="inline-block mt-3 text-sm font-bold text-[#9A7427]"
              >
                Complete Business Profile →
              </Link>
            </div>
          )}
        </section>

        <div className="mb-6 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-widest text-[#B58A32] uppercase">
              Business at a glance
            </p>
            <h2 className="text-2xl font-extrabold text-[#071A38] mt-1">
              Dashboard Overview
            </h2>
          </div>
          <span className="hidden sm:inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-full px-3 py-2">
            <span className="w-2 h-2 bg-emerald-500 rounded-full" />
            Account overview
          </span>
        </div>

        {/* MAIN SUMMARY */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {summaryCards.map((card, index) => (
            <div
              key={card.title}
              className="relative overflow-hidden bg-white rounded-2xl p-6 shadow-sm border border-slate-200 hover:shadow-lg hover:-translate-y-1 transition-all duration-200"
            >
              <div className="absolute top-0 left-0 right-0 h-1 bg-[#D6B15E]" />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm text-slate-500 font-semibold">
                    {card.title}
                  </p>
                  <h2 className={`text-2xl font-extrabold mt-4 break-words ${card.color}`}>
                    {card.value}
                  </h2>
                  <p className="text-xs text-slate-400 mt-2">
                    {card.subtitle}
                  </p>
                </div>
                <div className="w-11 h-11 shrink-0 rounded-xl bg-[#F8F2E4] text-[#A77D27] flex items-center justify-center text-xl font-bold">
                  {card.icon}
                </div>
              </div>
              <div className="mt-5 h-1 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#D6B15E] rounded-full"
                  style={{ width: `${75 - index * 10}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* QUICK ACCESS */}
        <section className="mt-9">
          <div className="mb-4">
            <p className="text-xs font-bold tracking-widest text-[#B58A32] uppercase">
              Shortcuts
            </p>
            <h2 className="text-xl font-extrabold text-[#071A38] mt-1">
              Quick Access
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <Link
              href="/cashbook"
              className="group bg-[#071A38] hover:bg-[#102B52] text-white rounded-2xl p-6 shadow-md transition-all hover:-translate-y-1 border border-[#D6B15E]/30"
            >
              <div className="flex justify-between items-center">
                <span className="text-3xl">📒</span>
                <span className="text-[#D6B15E] text-xl group-hover:translate-x-1 transition">→</span>
              </div>
              <h3 className="text-lg font-bold mt-5 text-[#F0D58F]">Cashbook</h3>
              <p className="text-sm text-blue-100/70 mt-2">
                Manage daily cash entries and balances
              </p>
            </Link>

            <Link
              href="/customers"
              className="group bg-white hover:bg-[#FFFCF5] text-[#071A38] rounded-2xl p-6 shadow-sm border border-slate-200 hover:border-[#D6B15E] transition-all hover:-translate-y-1"
            >
              <div className="flex justify-between items-center">
                <span className="text-3xl">👥</span>
                <span className="text-[#B58A32] text-xl group-hover:translate-x-1 transition">→</span>
              </div>
              <h3 className="text-lg font-bold mt-5">Customers</h3>
              <p className="text-sm text-slate-500 mt-2">
                Manage customer accounts and ledgers
              </p>
            </Link>

            <Link
              href="/reports"
              className="group bg-white hover:bg-[#FFFCF5] text-[#071A38] rounded-2xl p-6 shadow-sm border border-slate-200 hover:border-[#D6B15E] transition-all hover:-translate-y-1"
            >
              <div className="flex justify-between items-center">
                <span className="text-3xl">📊</span>
                <span className="text-[#B58A32] text-xl group-hover:translate-x-1 transition">→</span>
              </div>
              <h3 className="text-lg font-bold mt-5">Customer Reports</h3>
              <p className="text-sm text-slate-500 mt-2">
                View business reports and exports
              </p>
            </Link>
          </div>
        </section>

        {/* PAYMENT NOTIFICATIONS */}
        <section className="bg-white rounded-2xl p-6 md:p-7 shadow-sm border border-slate-200 mt-9">
          <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
            <div>
              <p className="text-xs font-bold tracking-widest text-[#B58A32] uppercase">
                Stay up to date
              </p>
              <h2 className="text-xl font-extrabold text-[#071A38] mt-1">
                Payment Notifications
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Customer payment reminders
              </p>
            </div>

            <Link
              href="/reminders"
              className="text-sm text-[#9A7427] font-bold hover:text-[#071A38] bg-[#FBF6E9] border border-[#E9D8A8] px-4 py-2.5 rounded-xl transition"
            >
              Manage Reminders →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="bg-[#F0F5FC] border border-blue-100 rounded-xl p-5">
              <p className="text-sm text-slate-600 font-medium">
                Total Pending Amount
              </p>
              <h3 className="text-2xl font-extrabold text-[#173B68] mt-2">
                {money(totalPendingAmount)}
              </h3>
            </div>

            <div className="bg-red-50 border border-red-100 rounded-xl p-5">
              <p className="text-sm text-red-600 font-medium">
                Overdue Reminders
              </p>
              <h3 className="text-2xl font-extrabold text-red-700 mt-2">
                {overdueReminders.length}
              </h3>
            </div>

            <div className="bg-[#FFF8E9] border border-amber-100 rounded-xl p-5">
              <p className="text-sm text-amber-700 font-medium">
                Due Today
              </p>
              <h3 className="text-2xl font-extrabold text-[#A77D27] mt-2">
                {dueTodayReminders.length}
              </h3>
            </div>
          </div>

          {reminders.length === 0 ? (
            <p className="text-center text-slate-500 py-8 bg-slate-50 rounded-xl">
              No pending payment reminders.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {reminders.slice(0, 5).map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap justify-between items-center gap-3 py-4"
                >
                  <div>
                    <p className="font-bold text-[#071A38]">
                      {r.customers?.name || "Customer"}
                    </p>
                    <p className="text-sm text-slate-500 mt-1">
                      Due: {dateFormat(r.due_date)}
                    </p>
                    {r.note && (
                      <p className="text-xs text-slate-400 mt-1">{r.note}</p>
                    )}
                  </div>

                  <div className="text-right">
                    <p className="font-extrabold text-[#071A38]">
                      {money(Number(r.amount))}
                    </p>
                    <span
                      className={`inline-block mt-1 text-[10px] tracking-wide font-extrabold rounded-full px-2.5 py-1 ${
                        r.due_date < todayString
                          ? "text-red-700 bg-red-50"
                          : r.due_date === todayString
                          ? "text-amber-700 bg-amber-50"
                          : "text-blue-700 bg-blue-50"
                      }`}
                    >
                      {r.due_date < todayString
                        ? "OVERDUE"
                        : r.due_date === todayString
                        ? "DUE TODAY"
                        : "UPCOMING"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {upcomingReminders.length > 0 && (
            <p className="text-xs text-slate-400 mt-4">
              {upcomingReminders.length} upcoming reminders.
            </p>
          )}
        </section>

        {/* TODAY AND MONTHLY SUMMARY */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-9">
          <section className="bg-white rounded-2xl p-6 md:p-7 shadow-sm border border-slate-200">
            <div className="border-b border-slate-100 pb-4 mb-3">
              <p className="text-xs font-bold tracking-widest text-[#B58A32] uppercase">
                Daily activity
              </p>
              <h2 className="text-lg font-extrabold text-[#071A38] mt-1">
                Today&apos;s Summary
              </h2>
            </div>

            <div className="flex justify-between items-center py-4 border-b border-slate-100">
              <span className="text-slate-600">Cash Received</span>
              <span className="font-extrabold text-emerald-600">{money(todayReceived)}</span>
            </div>

            <div className="flex justify-between items-center py-4 border-b border-slate-100">
              <span className="text-slate-600">Cash Paid</span>
              <span className="font-extrabold text-red-600">{money(todayPaid)}</span>
            </div>

            <div className="flex justify-between items-center py-4">
              <span className="text-slate-600">Today's Transactions</span>
              <span className="font-extrabold text-[#071A38]">{todayTransactions.length}</span>
            </div>
          </section>

          <section className="bg-white rounded-2xl p-6 md:p-7 shadow-sm border border-slate-200">
            <div className="border-b border-slate-100 pb-4 mb-3">
              <p className="text-xs font-bold tracking-widest text-[#B58A32] uppercase">
                Monthly activity
              </p>
              <h2 className="text-lg font-extrabold text-[#071A38] mt-1">
                This Month&apos;s Summary
              </h2>
            </div>

            <div className="flex justify-between items-center py-4 border-b border-slate-100">
              <span className="text-slate-600">Monthly Received</span>
              <span className="font-extrabold text-emerald-600">{money(monthlyReceived)}</span>
            </div>

            <div className="flex justify-between items-center py-4 border-b border-slate-100">
              <span className="text-slate-600">Monthly Paid</span>
              <span className="font-extrabold text-red-600">{money(monthlyPaid)}</span>
            </div>

            <div className="flex justify-between items-center py-4">
              <span className="text-slate-600">Monthly Transactions</span>
              <span className="font-extrabold text-[#071A38]">{monthlyTransactions.length}</span>
            </div>
          </section>
        </div>

        {/* RECENT TRANSACTIONS */}
        <section className="bg-white rounded-2xl p-6 md:p-7 shadow-sm border border-slate-200 mt-9">
          <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
            <div>
              <p className="text-xs font-bold tracking-widest text-[#B58A32] uppercase">
                Latest activity
              </p>
              <h2 className="text-xl font-extrabold text-[#071A38] mt-1">
                Recent Transactions
              </h2>
            </div>

            <Link
              href="/customers"
              className="text-sm text-[#9A7427] font-bold hover:text-[#071A38] bg-[#FBF6E9] border border-[#E9D8A8] px-4 py-2.5 rounded-xl transition"
            >
              View Customers →
            </Link>
          </div>

          {transactions.length === 0 ? (
            <p className="text-center text-slate-500 py-8 bg-slate-50 rounded-xl">
              No transactions found.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-100">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#071A38] text-white">
                  <tr>
                    <th className="p-4 font-semibold">Date</th>
                    <th className="p-4 font-semibold">Customer</th>
                    <th className="p-4 font-semibold">Type</th>
                    <th className="p-4 font-semibold text-right">Amount</th>
                  </tr>
                </thead>

                <tbody>
                  {transactions.slice(0, 10).map((transaction) => (
                    <tr
                      key={transaction.id}
                      className="border-b border-slate-100 hover:bg-[#FFFCF5] transition"
                    >
                      <td className="p-4 whitespace-nowrap text-slate-600">
                        {dateFormat(transaction.transaction_date)}
                      </td>

                      <td className="p-4 font-semibold text-[#071A38]">
                        {customerName(transaction.customer_id)}
                      </td>

                      <td className="p-4">
                        <span
                          className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${
                            transaction.transaction_type === "received"
                              ? "text-emerald-700 bg-emerald-50"
                              : "text-red-700 bg-red-50"
                          }`}
                        >
                          {transaction.transaction_type === "received"
                            ? "Received"
                            : "Paid"}
                        </span>
                      </td>

                      <td className="p-4 text-right font-extrabold text-[#071A38] whitespace-nowrap">
                        {money(Number(transaction.amount))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <footer className="text-center text-xs text-slate-400 mt-10 pb-5">
          <span className="text-[#B58A32]">✦</span>{" "}
          {profile?.business_name || "KRISHNA BUSINESS MANAGER"} ©{" "}
          {today ? today.getFullYear() : ""}{" "}
          <span className="text-[#B58A32]">✦</span>
          <p className="mt-1">Designed for smarter business management.</p>
        </footer>
      </div>
    </main>
  );
}
