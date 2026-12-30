"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

type Customer = {
  id: string;
  name: string;
};

type CashEntry = {
  id: string;
  entry_type: "cash_in" | "cash_out";
  amount: number;
  description: string;
  entry_date: string;
  customer_id: string | null;
  created_at?: string;
};

type CashSettings = {
  initial_opening_balance: number;
  start_date: string;
};

function todayDate() {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10);
}

export default function Home() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState<CashEntry[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [settings, setSettings] = useState<CashSettings | null>(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedMonth, setSelectedMonth] = useState("");
  const [initialBalance, setInitialBalance] = useState("");
  const [entryType, setEntryType] = useState<"cash_in" | "cash_out">("cash_in");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const currentDate = todayDate();
    setSelectedDate(currentDate);
    setSelectedMonth(currentDate.slice(0, 7));
  }, []);

  const money = (value: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(value);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      if (!data.session?.user) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
        if (!session?.user) setLoading(false);
      }
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  async function loadCashbook(userId: string) {
    setLoading(true);
    setMessage("");

    const [settingResult, customerResult] = await Promise.all([
      supabase
        .from("cashbook_settings")
        .select("initial_opening_balance, start_date")
        .eq("user_id", userId)
        .maybeSingle(),

      supabase
        .from("customers")
        .select("id, name")
        .eq("user_id", userId)
        .order("name"),
    ]);

    if (settingResult.error) {
      setMessage(settingResult.error.message);
      setLoading(false);
      return;
    }

    if (customerResult.error) {
      setMessage(customerResult.error.message);
      setLoading(false);
      return;
    }

    setCustomers(customerResult.data || []);

    if (!settingResult.data) {
      setSettings(null);
      setEntries([]);
      setLoading(false);
      return;
    }

    setSettings(settingResult.data);

    const { data: entryData, error: entryError } = await supabase
      .from("cashbook_entries")
      .select("*")
      .eq("user_id", userId)
      .gte("entry_date", settingResult.data.start_date)
      .order("entry_date", { ascending: true })
      .order("created_at", { ascending: true });

    if (entryError) {
      setMessage(entryError.message);
    } else {
      setEntries((entryData ?? []) as CashEntry[]);
    }

    setLoading(false);
  }

  useEffect(() => {
    if (user?.id) loadCashbook(user.id);
  }, [user?.id]);

  async function saveInitialBalance() {
    if (!user) return;

    const value = Number(initialBalance);

    if (initialBalance.trim() === "" || !Number.isFinite(value) || value < 0) {
      setMessage("Please enter a valid opening balance.");
      return;
    }

    setSaving(true);
    setMessage("");

    const { error } = await supabase.from("cashbook_settings").insert({
      user_id: user.id,
      initial_opening_balance: value,
      start_date: todayDate(),
    });

    if (error) {
      setMessage(error.message);
    } else {
      setSelectedDate(todayDate());
      await loadCashbook(user.id);
    }

    setSaving(false);
  }

  const previousEntries = entries.filter(
    (entry) => entry.entry_date < selectedDate
  );

  const todayEntries = entries.filter(
    (entry) => entry.entry_date === selectedDate
  );

  const previousNet = previousEntries.reduce(
    (total, entry) =>
      total +
      (entry.entry_type === "cash_in"
        ? Number(entry.amount)
        : -Number(entry.amount)),
    0
  );

  const openingBalance =
    Number(settings?.initial_opening_balance ?? 0) + previousNet;

  const cashIn = todayEntries
    .filter((entry) => entry.entry_type === "cash_in")
    .reduce((total, entry) => total + Number(entry.amount), 0);

  const cashOut = todayEntries
    .filter((entry) => entry.entry_type === "cash_out")
    .reduce((total, entry) => total + Number(entry.amount), 0);

  const closingBalance = openingBalance + cashIn - cashOut;

  const monthStart = `${selectedMonth}-01`;

  const monthlyEntries = entries.filter(
    (entry) => entry.entry_date.slice(0, 7) === selectedMonth
  );

  const entriesBeforeMonth = entries.filter(
    (entry) => entry.entry_date < monthStart
  );

  const monthlyOpening =
    Number(settings?.initial_opening_balance ?? 0) +
    entriesBeforeMonth.reduce(
      (total, entry) =>
        total +
        (entry.entry_type === "cash_in"
          ? Number(entry.amount)
          : -Number(entry.amount)),
      0
    );

  const monthlyCashIn = monthlyEntries
    .filter((entry) => entry.entry_type === "cash_in")
    .reduce((total, entry) => total + Number(entry.amount), 0);

  const monthlyCashOut = monthlyEntries
    .filter((entry) => entry.entry_type === "cash_out")
    .reduce((total, entry) => total + Number(entry.amount), 0);

  const monthlyClosing = monthlyOpening + monthlyCashIn - monthlyCashOut;

  function downloadExcel() {
    const summary = [
      { Particulars: "Firm Name", Amount: "KRISHNA AND MOTORS" },
      { Particulars: "Month", Amount: selectedMonth },
      { Particulars: "Opening Balance", Amount: monthlyOpening },
      { Particulars: "Total Cash In", Amount: monthlyCashIn },
      { Particulars: "Total Cash Out", Amount: monthlyCashOut },
      { Particulars: "Closing Balance", Amount: monthlyClosing },
    ];

    const rows = monthlyEntries.map((entry) => ({
      Date: entry.entry_date,
      Description: entry.description,
      Customer:
        customers.find((c) => c.id === entry.customer_id)?.name || "General",
      Type: entry.entry_type === "cash_in" ? "Cash In" : "Cash Out",
      Amount: Number(entry.amount),
    }));

    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(summary),
      "Monthly Summary"
    );

    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(rows),
      "Transactions"
    );

    XLSX.writeFile(workbook, `Krishna-Cashbook-${selectedMonth}.xlsx`);
  }

  function downloadPDF() {
    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.text("KRISHNA BUSINESS MANAGER", 105, 18, { align: "center" });

    doc.setFontSize(14);
    doc.text("KRISHNA AND MOTORS", 105, 28, { align: "center" });

    doc.setFontSize(11);
    doc.text(`Monthly Cashbook Report: ${selectedMonth}`, 14, 42);

    autoTable(doc, {
      startY: 48,
      head: [["Particulars", "Amount"]],
      body: [
        ["Opening Balance", money(monthlyOpening)],
        ["Total Cash Received", money(monthlyCashIn)],
        ["Total Cash Paid", money(monthlyCashOut)],
        ["Closing Balance", money(monthlyClosing)],
      ],
    });

    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 10,
      head: [["Date", "Description", "Customer", "Type", "Amount"]],
      body: monthlyEntries.map((entry) => [
        entry.entry_date,
        entry.description,
        customers.find((c) => c.id === entry.customer_id)?.name || "General",
        entry.entry_type === "cash_in" ? "Cash In" : "Cash Out",
        money(Number(entry.amount)),
      ]),
    });

    doc.save(`Krishna-Cashbook-${selectedMonth}.pdf`);
  }

  function resetEntryForm() {
    setAmount("");
    setDescription("");
    setEntryType("cash_in");
    setSelectedCustomerId("");
    setEditingId(null);
  }

  async function saveEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;

    const value = Number(amount);

    if (!Number.isFinite(value) || value <= 0 || !description.trim()) {
      setMessage("Please enter a valid amount and description.");
      return;
    }

    setSaving(true);
    setMessage("");

    const record = {
      user_id: user.id,
      entry_type: entryType,
      amount: value,
      description: description.trim(),
      entry_date: selectedDate,
      customer_id: selectedCustomerId || null,
    };

    const wasEditing = Boolean(editingId);

    const result = editingId
      ? await supabase
          .from("cashbook_entries")
          .update(record)
          .eq("id", editingId)
          .eq("user_id", user.id)
      : await supabase.from("cashbook_entries").insert(record);

    if (result.error) {
      setMessage(result.error.message);
    } else {
      resetEntryForm();
      await loadCashbook(user.id);
      setMessage(
        wasEditing
          ? "Entry updated successfully."
          : "Entry added successfully."
      );
    }

    setSaving(false);
  }

  function editEntry(entry: CashEntry) {
    setEditingId(entry.id);
    setEntryType(entry.entry_type);
    setAmount(String(entry.amount));
    setDescription(entry.description);
    setSelectedCustomerId(entry.customer_id || "");
    setMessage("Edit the entry and click Update Entry.");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteEntry(id: string) {
    if (!user || !window.confirm("Are you sure you want to delete this entry?")) {
      return;
    }

    const { error } = await supabase
      .from("cashbook_entries")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      setMessage(error.message);
    } else {
      if (editingId === id) resetEntryForm();
      await loadCashbook(user.id);
      setMessage("Entry deleted successfully.");
    }
  }

  async function logout() {
    await supabase.auth.signOut();
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100">
        <p className="text-lg font-semibold text-slate-600">Loading...</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100 p-5">
        <div className="rounded-xl bg-white p-8 text-center shadow">
          <h1 className="text-2xl font-bold">KRISHNA BUSINESS MANAGER</h1>
          <p className="mt-3 text-slate-600">Please login to continue.</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-5 rounded-lg bg-blue-600 px-6 py-3 text-white"
          >
            Go to Login
          </button>
        </div>
      </main>
    );
  }

  if (!settings) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100 p-5">
        <div className="w-full max-w-lg rounded-2xl bg-white p-8 shadow-xl">
          <h1 className="text-2xl font-bold text-slate-900">
            KRISHNA BUSINESS MANAGER
          </h1>
          <h2 className="mt-6 text-xl font-semibold">Set up your Cashbook</h2>
          <p className="mt-2 text-sm text-slate-600">
            Enter the cash balance you currently have. This will be your first
            day's opening balance.
          </p>
          <label className="mt-6 block text-sm font-semibold">
            Initial Opening Balance (₹)
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={initialBalance}
            onChange={(e) => setInitialBalance(e.target.value)}
            placeholder="e.g. 25000"
            className="mt-2 w-full rounded-lg border border-slate-300 p-3"
          />
          {message && <p className="mt-3 text-sm text-red-600">{message}</p>}
          <button
            onClick={saveInitialBalance}
            disabled={saving}
            className="mt-5 w-full rounded-lg bg-blue-600 p-3 font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save & Open Cashbook"}
          </button>
          <button
            onClick={logout}
            className="mt-3 w-full rounded-lg border border-slate-300 p-3"
          >
            Logout
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-4 md:p-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-5 shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              KRISHNA BUSINESS MANAGER
            </h1>
            <p className="mt-1 text-sm text-slate-500">Cashbook Management</p>
            <p className="mt-1 text-xs font-semibold text-blue-700">
              KRISHNA AND MOTORS
            </p>
          </div>
          <button
            onClick={logout}
            className="rounded-lg bg-red-600 px-5 py-2 font-semibold text-white"
          >
            Logout
          </button>
        </header>

        {message && (
          <div className="mb-5 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
            {message}
            <button onClick={() => setMessage("")} className="ml-3 font-bold">
              ×
            </button>
          </div>
        )}

        <section className="mb-6 rounded-2xl bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Daily Cashbook</h2>
              <p className="mt-1 text-sm text-slate-500">
                Select a date to view that day's cash position.
              </p>
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold">Date</label>
              <input
                type="date"
                min={settings.start_date}
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  resetEntryForm();
                  setMessage("");
                }}
                className="rounded-lg border border-slate-300 p-2"
              />
            </div>
          </div>
        </section>

        <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Opening Balance</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {money(openingBalance)}
            </p>
          </div>
          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Cash In</p>
            <p className="mt-2 text-2xl font-bold text-green-600">
              {money(cashIn)}
            </p>
          </div>
          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Cash Out</p>
            <p className="mt-2 text-2xl font-bold text-red-600">
              {money(cashOut)}
            </p>
          </div>
          <div className="rounded-2xl bg-blue-600 p-5 text-white shadow-sm">
            <p className="text-sm text-blue-100">Closing Balance</p>
            <p className="mt-2 text-2xl font-bold">{money(closingBalance)}</p>
          </div>
        </section>

        <section className="mb-6 rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-xl font-bold">
            {editingId ? "Edit Cash Entry" : "Add Cash Entry"}
          </h2>

          <form onSubmit={saveEntry} className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-semibold">Entry Type</label>
              <select
                value={entryType}
                onChange={(e) =>
                  setEntryType(e.target.value as "cash_in" | "cash_out")
                }
                className="w-full rounded-lg border border-slate-300 p-3"
              >
                <option value="cash_in">Cash In (Received)</option>
                <option value="cash_out">Cash Out (Paid)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold">Amount (₹)</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Enter amount"
                className="w-full rounded-lg border border-slate-300 p-3"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-semibold">
                Select Customer (Optional)
              </label>
              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-3"
              >
                <option value="">General Entry — No Customer</option>
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-slate-500">
                Select a customer to link this payment to their ledger.
              </p>
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-semibold">Description</label>
              <input
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Cash received from customer"
                className="w-full rounded-lg border border-slate-300 p-3"
              />
            </div>

            <div className="flex flex-wrap gap-3 md:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Entry"
                    : "Save Entry"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetEntryForm}
                  className="rounded-lg border border-slate-300 px-6 py-3"
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-xl font-bold">Cashbook Entries</h2>

          {todayEntries.length === 0 ? (
            <p className="rounded-lg bg-slate-50 p-6 text-center text-slate-500">
              No entries found for this date.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[750px] text-left text-sm">
                <thead>
                  <tr className="border-b bg-slate-50 text-slate-600">
                    <th className="p-3">Description</th>
                    <th className="p-3">Customer</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {todayEntries.map((entry) => (
                    <tr key={entry.id} className="border-b last:border-0">
                      <td className="p-3 font-medium">{entry.description}</td>
                      <td className="p-3">
                        {customers.find((c) => c.id === entry.customer_id)?.name ||
                          "General"}
                      </td>
                      <td className="p-3">
                        <span
                          className={
                            entry.entry_type === "cash_in"
                              ? "font-semibold text-green-600"
                              : "font-semibold text-red-600"
                          }
                        >
                          {entry.entry_type === "cash_in" ? "Cash In" : "Cash Out"}
                        </span>
                      </td>
                      <td className="p-3 font-semibold">
                        {money(Number(entry.amount))}
                      </td>
                      <td className="p-3">
                        <div className="flex gap-2">
                          <button
                            onClick={() => editEntry(entry)}
                            className="rounded bg-amber-100 px-3 py-1 font-medium text-amber-800"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => deleteEntry(entry.id)}
                            className="rounded bg-red-100 px-3 py-1 font-medium text-red-700"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Monthly Cashbook Report
              </h2>
              <p className="mt-1 text-sm text-slate-500">KRISHNA AND MOTORS</p>
            </div>
            <input
              type="month"
              min={settings.start_date.slice(0, 7)}
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="rounded-lg border border-slate-300 p-2"
            />
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Opening Balance</p>
              <p className="mt-2 text-xl font-bold">{money(monthlyOpening)}</p>
            </div>
            <div className="rounded-lg bg-green-50 p-4">
              <p className="text-sm text-green-700">Total Cash In</p>
              <p className="mt-2 text-xl font-bold text-green-700">
                {money(monthlyCashIn)}
              </p>
            </div>
            <div className="rounded-lg bg-red-50 p-4">
              <p className="text-sm text-red-700">Total Cash Out</p>
              <p className="mt-2 text-xl font-bold text-red-700">
                {money(monthlyCashOut)}
              </p>
            </div>
            <div className="rounded-lg bg-blue-600 p-4 text-white">
              <p className="text-sm text-blue-100">Closing Balance</p>
              <p className="mt-2 text-xl font-bold">{money(monthlyClosing)}</p>
            </div>
          </div>

          <p className="mt-4 text-sm text-slate-500">
            Total transactions: {monthlyEntries.length}
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              onClick={downloadPDF}
              className="rounded-lg bg-red-600 px-5 py-3 font-semibold text-white"
            >
              Download PDF
            </button>
            <button
              onClick={downloadExcel}
              className="rounded-lg bg-green-700 px-5 py-3 font-semibold text-white"
            >
              Export Excel
            </button>
          </div>
        </section>

        <p className="mt-6 text-center text-xs text-slate-400">
          Signed in as {user.email} · Your cashbook is stored securely in your account.
        </p>
      </div>
    </main>
  );
}