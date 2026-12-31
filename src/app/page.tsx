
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

type CashbookEntry = {
  id: string;
  customer_id: string | null;
  entry_type: "cash_in" | "cash_out";
  amount: number;
  description: string | null;
  entry_date: string;
  created_at: string;
};

type BusinessProfile = {
  business_name: string | null;
  owner_name: string | null;
  mobile_number: string | null;
  business_address: string | null;
  logo_url: string | null;
};

type PaymentReminder = {
  id: string;
  customer_id?: string;
  amount: number;
  due_date: string;
  note: string | null;
  status: "pending" | "paid" | "cancelled";
  customers: {
    name: string;
  } | null;
};

type CustomerDue = {
  id: string;
  name: string;
  received: number;
  paid: number;
  due: number;
};

type RecentActivity = {
  id: string;
  customer_id: string | null;
  transaction_type: "received" | "paid";
  amount: number;
  description: string | null;
  transaction_date: string;
  created_at: string;
  source: "Customer" | "Cashbook";
};

export default function Home() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [cashbookEntries, setCashbookEntries] = useState<CashbookEntry[]>([]);
  const [reminders, setReminders] = useState<PaymentReminder[]>([]);
  const [businessProfile, setBusinessProfile] =
    useState<BusinessProfile | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [today, setToday] = useState<Date | null>(null);

  useEffect(() => {
    setToday(new Date());

    const clock = window.setInterval(() => {
      setToday(new Date());
    }, 60000);

    return () => window.clearInterval(clock);
  }, []);

  useEffect(() => {
    let active = true;
    let requestRunning = false;
    let firstLoad = true;

    async function loadDashboard() {
      if (requestRunning || !active) return;

      requestRunning = true;

      if (firstLoad) setLoading(true);

      try {
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (!active) return;

        if (authError || !authData.user) {
          setError("Please login to view your dashboard.");
          return;
        }

        const userId = authData.user.id;

        const [
          customerResult,
          transactionResult,
          cashbookResult,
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
            .from("cashbook_entries")
            .select(
              "id, customer_id, entry_type, amount, description, entry_date, created_at"
            )
            .eq("user_id", userId)
            .order("created_at", { ascending: false }),

          supabase
            .from("payment_reminders")
            .select("id, customer_id, amount, due_date, note, status, customers(name)")
            .eq("user_id", userId)
            .order("due_date", { ascending: true }),

          supabase
            .from("business_profiles")
            .select(
              "business_name, owner_name, mobile_number, business_address, logo_url"
            )
            .eq("user_id", userId)
            .maybeSingle(),
        ]);

        if (!active) return;

        if (
          customerResult.error ||
          transactionResult.error ||
          cashbookResult.error ||
          reminderResult.error
        ) {
          setError(
            customerResult.error?.message ||
              transactionResult.error?.message ||
              cashbookResult.error?.message ||
              reminderResult.error?.message ||
              "Unable to load dashboard."
          );
          return;
        }

        setCustomers(customerResult.data || []);
        setTransactions(transactionResult.data || []);
        setCashbookEntries(cashbookResult.data || []);

        setReminders(
          (reminderResult.data || []) as unknown as PaymentReminder[]
        );

        if (!profileResult.error) {
          setBusinessProfile(
            profileResult.data as BusinessProfile | null
          );
        }

        setError("");
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Dashboard refresh failed."
          );
        }
      } finally {
        requestRunning = false;

        if (active) {
          setLoading(false);
          firstLoad = false;
        }
      }
    }

    void loadDashboard();

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadDashboard();
      }
    }, 10000);

    const handleFocus = () => void loadDashboard();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void loadDashboard();
      }
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  const todayString = today
    ? `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`
    : "";

  const monthString = today
    ? `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`
    : "";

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

  // Customer transactions
  const customerReceived = transactions
    .filter((t) => t.transaction_type === "received")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const customerPaid = transactions
    .filter((t) => t.transaction_type === "paid")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  // Cashbook totals
  const cashbookReceived = cashbookEntries
    .filter((e) => e.entry_type === "cash_in")
    .reduce((sum, e) => sum + Number(e.amount), 0);

  const cashbookPaid = cashbookEntries
    .filter((e) => e.entry_type === "cash_out")
    .reduce((sum, e) => sum + Number(e.amount), 0);

  const totalReceived = customerReceived + cashbookReceived;
  const totalPaid = customerPaid + cashbookPaid;
  const outstandingBalance = totalReceived - totalPaid;

  // Customer-wise actual ledger balance
  const customerDues: CustomerDue[] = customers
    .map((customer) => {
      const receivedFromTransactions = transactions
        .filter(
          (t) =>
            t.customer_id === customer.id &&
            t.transaction_type === "received"
        )
        .reduce((sum, t) => sum + Number(t.amount), 0);

      const paidFromTransactions = transactions
        .filter(
          (t) =>
            t.customer_id === customer.id &&
            t.transaction_type === "paid"
        )
        .reduce((sum, t) => sum + Number(t.amount), 0);

      const receivedFromCashbook = cashbookEntries
        .filter(
          (e) =>
            e.customer_id === customer.id &&
            e.entry_type === "cash_in"
        )
        .reduce((sum, e) => sum + Number(e.amount), 0);

      const paidFromCashbook = cashbookEntries
        .filter(
          (e) =>
            e.customer_id === customer.id &&
            e.entry_type === "cash_out"
        )
        .reduce((sum, e) => sum + Number(e.amount), 0);

      const received =
        receivedFromTransactions + receivedFromCashbook;

      const paid =
        paidFromTransactions + paidFromCashbook;

      return {
        id: customer.id,
        name: customer.name,
        received,
        paid,
        due: received - paid,
      };
    })
    .filter((customer) => customer.due > 0)
    .sort((a, b) => b.due - a.due);

  const totalCustomerDue = customerDues.reduce(
    (sum, customer) => sum + customer.due,
    0
  );

  // Today's data
  const todayTransactions = transactions.filter(
    (t) => t.transaction_date === todayString
  );

  const todayCashbook = cashbookEntries.filter(
    (e) => e.entry_date === todayString
  );

  const todayReceived =
    todayTransactions
      .filter((t) => t.transaction_type === "received")
      .reduce((sum, t) => sum + Number(t.amount), 0) +
    todayCashbook
      .filter((e) => e.entry_type === "cash_in")
      .reduce((sum, e) => sum + Number(e.amount), 0);

  const todayPaid =
    todayTransactions
      .filter((t) => t.transaction_type === "paid")
      .reduce((sum, t) => sum + Number(t.amount), 0) +
    todayCashbook
      .filter((e) => e.entry_type === "cash_out")
      .reduce((sum, e) => sum + Number(e.amount), 0);

  const todayCount = todayTransactions.length + todayCashbook.length;

  // Monthly data
  const monthlyTransactions = transactions.filter((t) =>
    t.transaction_date.startsWith(monthString)
  );

  const monthlyCashbook = cashbookEntries.filter((e) =>
    e.entry_date.startsWith(monthString)
  );

  const monthlyReceived =
    monthlyTransactions
      .filter((t) => t.transaction_type === "received")
      .reduce((sum, t) => sum + Number(t.amount), 0) +
    monthlyCashbook
      .filter((e) => e.entry_type === "cash_in")
      .reduce((sum, e) => sum + Number(e.amount), 0);

  const monthlyPaid =
    monthlyTransactions
      .filter((t) => t.transaction_type === "paid")
      .reduce((sum, t) => sum + Number(t.amount), 0) +
    monthlyCashbook
      .filter((e) => e.entry_type === "cash_out")
      .reduce((sum, e) => sum + Number(e.amount), 0);

  const monthlyCount =
    monthlyTransactions.length + monthlyCashbook.length;

  // Reminder calculations
  const pendingReminders = reminders.filter(
    (r) => r.status === "pending"
  );

  const paidReminders = reminders.filter(
    (r) => r.status === "paid"
  );

  const overdueReminders = pendingReminders.filter(
    (r) => r.due_date < todayString
  );

  const dueTodayReminders = pendingReminders.filter(
    (r) => r.due_date === todayString
  );

  const upcomingReminders = pendingReminders.filter(
    (r) => r.due_date > todayString
  );

  const totalPendingAmount = pendingReminders.reduce(
    (sum, r) => sum + Number(r.amount),
    0
  );

  const overdueAmount = overdueReminders.reduce(
    (sum, r) => sum + Number(r.amount),
    0
  );

  const dueTodayAmount = dueTodayReminders.reduce(
    (sum, r) => sum + Number(r.amount),
    0
  );

  const upcomingAmount = upcomingReminders.reduce(
    (sum, r) => sum + Number(r.amount),
    0
  );

  const paidReminderAmount = paidReminders.reduce(
    (sum, r) => sum + Number(r.amount),
    0
  );

  const customerName = (customerId: string | null) =>
    customerId
      ? customers.find((c) => c.id === customerId)?.name ||
        "Unknown Customer"
      : "General Cashbook Entry";

  // Recent activity
  const recentActivities: RecentActivity[] = [
    ...transactions.map((t) => ({
      id: `transaction-${t.id}`,
      customer_id: t.customer_id,
      transaction_type: t.transaction_type,
      amount: Number(t.amount),
      description: t.description,
      transaction_date: t.transaction_date,
      created_at: t.created_at,
      source: "Customer" as const,
    })),

    ...cashbookEntries.map((e) => ({
      id: `cashbook-${e.id}`,
      customer_id: e.customer_id,
      transaction_type:
        e.entry_type === "cash_in"
          ? ("received" as const)
          : ("paid" as const),
      amount: Number(e.amount),
      description: e.description,
      transaction_date: e.entry_date,
      created_at: e.created_at,
      source: "Cashbook" as const,
    })),
  ].sort((a, b) => {
    const dateCompare = b.transaction_date.localeCompare(
      a.transaction_date
    );
    if (dateCompare !== 0) return dateCompare;
    return b.created_at.localeCompare(a.created_at);
  });

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-100 flex items-center justify-center">
        <p className="text-lg font-semibold text-slate-600">
          Loading Dashboard...
        </p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-slate-100 p-8">
        <div className="max-w-xl mx-auto bg-white rounded-xl p-6 shadow">
          <h1 className="text-xl font-bold text-red-600">
            Dashboard Error
          </h1>
          <p className="mt-3 text-slate-700">{error}</p>
          <Link
            href="/login"
            className="inline-block mt-5 bg-blue-600 text-white px-5 py-2 rounded-lg"
          >
            Go to Login
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-800">
      <header className="bg-slate-900 text-white px-6 py-6 shadow-lg">
        <div className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-4">
          <div className="flex items-center gap-4 min-w-0">
            {businessProfile?.logo_url ? (
              <img
                src={businessProfile.logo_url}
                alt={`${businessProfile.business_name || "Business"} logo`}
                className="h-16 w-16 md:h-20 md:w-20 rounded-xl object-contain bg-white p-1 shadow-md"
              />
            ) : null}

            <div className="min-w-0">
              <h1 className="text-2xl md:text-3xl font-bold">
                {businessProfile?.business_name ||
                  "KRISHNA BUSINESS MANAGER"}
              </h1>
              <p className="text-slate-300 mt-1">
                Business Overview Dashboard
              </p>

              {businessProfile?.owner_name ? (
                <p className="text-xs text-slate-300 mt-1">
                  Owner: {businessProfile.owner_name}
                </p>
              ) : null}
            </div>
          </div>

          <div className="text-sm text-slate-300">
            {today
              ? today.toLocaleDateString("en-IN", {
                  weekday: "long",
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                })
              : ""}
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-5 md:p-8">
        {/* MAIN SUMMARY */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
            <p className="text-sm text-slate-500 font-medium">
              Total Customers
            </p>
            <h2 className="text-3xl font-bold mt-3 text-slate-900">
              {customers.length}
            </h2>
            <p className="text-xs text-slate-400 mt-2">
              Registered customers
            </p>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
            <p className="text-sm text-slate-500 font-medium">
              Total Received
            </p>
            <h2 className="text-2xl font-bold mt-3 text-green-600">
              {money(totalReceived)}
            </h2>
            <p className="text-xs text-slate-400 mt-2">
              Customer receipts + Cashbook cash in
            </p>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
            <p className="text-sm text-slate-500 font-medium">
              Total Paid
            </p>
            <h2 className="text-2xl font-bold mt-3 text-red-600">
              {money(totalPaid)}
            </h2>
            <p className="text-xs text-slate-400 mt-2">
              Customer payments + Cashbook cash out
            </p>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
            <p className="text-sm text-slate-500 font-medium">
              Outstanding Balance
            </p>
            <h2 className="text-2xl font-bold mt-3 text-blue-600">
              {money(outstandingBalance)}
            </h2>
            <p className="text-xs text-slate-400 mt-2">
              Combined net balance
            </p>
          </div>
        </div>

        {/* QUICK ACCESS */}
        <div className="mt-8">
          <h2 className="text-xl font-bold text-slate-900 mb-4">
            Quick Access
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Link
              href="/cashbook"
              className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl p-5 shadow-sm transition"
            >
              <h3 className="text-lg font-bold">Cashbook</h3>
              <p className="text-sm text-blue-100 mt-1">
                Manage daily cash entries and balances
              </p>
            </Link>

            <Link
              href="/customers"
              className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl p-5 shadow-sm transition"
            >
              <h3 className="text-lg font-bold">Customers</h3>
              <p className="text-sm text-indigo-100 mt-1">
                Manage customer accounts and ledgers
              </p>
            </Link>

            <Link
              href="/customers"
              className="bg-slate-800 hover:bg-slate-900 text-white rounded-xl p-5 shadow-sm transition"
            >
              <h3 className="text-lg font-bold">Customer Reports</h3>
              <p className="text-sm text-slate-300 mt-1">
                View customer transactions and exports
              </p>
            </Link>
          </div>
        </div>

        {/* PAYMENT NOTIFICATIONS */}
        <section className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 mt-8">
          <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                🔔 Payment Notifications
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Customer outstanding balances and payment reminders
              </p>
            </div>

            <Link
              href="/reminders"
              className="text-sm text-blue-600 font-semibold hover:underline"
            >
              Manage Reminders →
            </Link>
          </div>

          {/* ACTUAL CUSTOMER DUE */}
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-5 mb-5">
            <p className="text-sm text-blue-700 font-semibold">
              Total Customer Ledger Due
            </p>
            <h3 className="text-3xl font-bold text-blue-800 mt-2">
              {money(totalCustomerDue)}
            </h3>
            <p className="text-xs text-blue-600 mt-2">
              Actual outstanding from customer ledgers (Received − Paid)
            </p>
          </div>

          {/* REMINDER AMOUNTS */}
          <h3 className="font-bold text-slate-800 mb-3">
            Payment Reminder Summary
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-sm text-slate-600">
                Total Pending Reminders
              </p>
              <h3 className="text-xl font-bold text-slate-800 mt-2">
                {money(totalPendingAmount)}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {pendingReminders.length} pending reminders
              </p>
            </div>

            <div className="bg-red-50 rounded-xl p-4">
              <p className="text-sm text-red-600">
                Overdue Amount
              </p>
              <h3 className="text-xl font-bold text-red-700 mt-2">
                {money(overdueAmount)}
              </h3>
              <p className="text-xs text-red-500 mt-1">
                {overdueReminders.length} overdue reminders
              </p>
            </div>

            <div className="bg-orange-50 rounded-xl p-4">
              <p className="text-sm text-orange-600">
                Due Today
              </p>
              <h3 className="text-xl font-bold text-orange-700 mt-2">
                {money(dueTodayAmount)}
              </h3>
              <p className="text-xs text-orange-500 mt-1">
                {dueTodayReminders.length} reminders due today
              </p>
            </div>

            <div className="bg-indigo-50 rounded-xl p-4">
              <p className="text-sm text-indigo-600">
                Upcoming Due
              </p>
              <h3 className="text-xl font-bold text-indigo-700 mt-2">
                {money(upcomingAmount)}
              </h3>
              <p className="text-xs text-indigo-500 mt-1">
                {upcomingReminders.length} upcoming reminders
              </p>
            </div>

            <div className="bg-green-50 rounded-xl p-4">
              <p className="text-sm text-green-600">
                Paid Reminders
              </p>
              <h3 className="text-xl font-bold text-green-700 mt-2">
                {money(paidReminderAmount)}
              </h3>
              <p className="text-xs text-green-500 mt-1">
                {paidReminders.length} paid reminders
              </p>
            </div>
          </div>

          {/* CUSTOMER-WISE DUE LIST */}
          <div className="border border-slate-200 rounded-xl overflow-hidden mb-6">
            <div className="bg-slate-50 px-4 py-3 flex justify-between items-center">
              <h3 className="font-bold text-slate-800">
                Customer-wise Outstanding
              </h3>
              <Link
                href="/customers"
                className="text-sm text-blue-600 font-semibold hover:underline"
              >
                View All →
              </Link>
            </div>

            {customerDues.length === 0 ? (
              <p className="text-center text-slate-500 py-6">
                No customer outstanding balance.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {customerDues.slice(0, 8).map((customer) => (
                  <div
                    key={customer.id}
                    className="flex flex-wrap justify-between items-center gap-3 px-4 py-3"
                  >
                    <div>
                      <p className="font-semibold text-slate-800">
                        {customer.name}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Received: {money(customer.received)} · Paid:{" "}
                        {money(customer.paid)}
                      </p>
                    </div>

                    <p className="font-bold text-red-600">
                      {money(customer.due)}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {customerDues.length > 8 && (
              <p className="text-xs text-slate-500 px-4 py-3 bg-slate-50">
                Showing 8 of {customerDues.length} customers with outstanding
                balances.
              </p>
            )}
          </div>

          {/* PENDING REMINDER LIST */}
          <h3 className="font-bold text-slate-800 mb-3">
            Pending Reminder Details
          </h3>

          {pendingReminders.length === 0 ? (
            <p className="text-center text-slate-500 py-6">
              No pending payment reminders.
            </p>
          ) : (
            <div className="space-y-3">
              {pendingReminders.slice(0, 5).map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-100 py-3"
                >
                  <div>
                    <p className="font-semibold text-slate-800">
                      {r.customers?.name || "Customer"}
                    </p>
                    <p className="text-sm text-slate-500">
                      Due: {dateFormat(r.due_date)}
                    </p>
                    {r.note && (
                      <p className="text-xs text-slate-400 mt-1">
                        {r.note}
                      </p>
                    )}
                  </div>

                  <div className="text-right">
                    <p className="font-bold text-slate-900">
                      {money(Number(r.amount))}
                    </p>
                    <span
                      className={`text-xs font-semibold ${
                        r.due_date < todayString
                          ? "text-red-600"
                          : r.due_date === todayString
                            ? "text-orange-600"
                            : "text-blue-600"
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
        </section>

        {/* TODAY AND MONTHLY SUMMARY */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-8">
          <section className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
            <h2 className="text-lg font-bold text-slate-900 mb-5">
              Today&apos;s Summary
            </h2>

            <div className="flex justify-between items-center py-3 border-b border-slate-100">
              <span className="text-slate-600">Cash Received</span>
              <span className="font-bold text-green-600">
                {money(todayReceived)}
              </span>
            </div>

            <div className="flex justify-between items-center py-3 border-b border-slate-100">
              <span className="text-slate-600">Cash Paid</span>
              <span className="font-bold text-red-600">
                {money(todayPaid)}
              </span>
            </div>

            <div className="flex justify-between items-center py-3">
              <span className="text-slate-600">
                Today&apos;s Transactions
              </span>
              <span className="font-bold text-slate-900">
                {todayCount}
              </span>
            </div>
          </section>

          <section className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
            <h2 className="text-lg font-bold text-slate-900 mb-5">
              This Month&apos;s Summary
            </h2>

            <div className="flex justify-between items-center py-3 border-b border-slate-100">
              <span className="text-slate-600">Monthly Received</span>
              <span className="font-bold text-green-600">
                {money(monthlyReceived)}
              </span>
            </div>

            <div className="flex justify-between items-center py-3 border-b border-slate-100">
              <span className="text-slate-600">Monthly Paid</span>
              <span className="font-bold text-red-600">
                {money(monthlyPaid)}
              </span>
            </div>

            <div className="flex justify-between items-center py-3">
              <span className="text-slate-600">
                Monthly Transactions
              </span>
              <span className="font-bold text-slate-900">
                {monthlyCount}
              </span>
            </div>
          </section>
        </div>

        {/* RECENT TRANSACTIONS */}
        <section className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 mt-8">
          <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
            <h2 className="text-lg font-bold text-slate-900">
              Recent Transactions
            </h2>

            <Link
              href="/customers"
              className="text-sm text-blue-600 font-semibold hover:underline"
            >
              View Customers
            </Link>
          </div>

          {recentActivities.length === 0 ? (
            <p className="text-center text-slate-500 py-8">
              No transactions found.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="p-3">Date</th>
                    <th className="p-3">Customer / Details</th>
                    <th className="p-3">Source</th>
                    <th className="p-3">Type</th>
                    <th className="p-3 text-right">Amount</th>
                  </tr>
                </thead>

                <tbody>
                  {recentActivities.slice(0, 10).map((activity) => (
                    <tr
                      key={activity.id}
                      className="border-b border-slate-100"
                    >
                      <td className="p-3 whitespace-nowrap">
                        {dateFormat(activity.transaction_date)}
                      </td>

                      <td className="p-3">
                        <p className="font-medium">
                          {customerName(activity.customer_id)}
                        </p>
                        {activity.description && (
                          <p className="text-xs text-slate-400 mt-1">
                            {activity.description}
                          </p>
                        )}
                      </td>

                      <td className="p-3">
                        <span className="text-xs text-slate-500">
                          {activity.source}
                        </span>
                      </td>

                      <td className="p-3">
                        <span
                          className={
                            activity.transaction_type === "received"
                              ? "text-green-600 font-semibold"
                              : "text-red-600 font-semibold"
                          }
                        >
                          {activity.transaction_type === "received"
                            ? "Received"
                            : "Paid"}
                        </span>
                      </td>

                      <td className="p-3 text-right font-semibold">
                        {money(activity.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <footer className="text-center text-sm text-slate-400 mt-10 pb-5">
          KRISHNA BUSINESS MANAGER © {today ? today.getFullYear() : ""}
        </footer>
      </div>
    </main>
  );
}


