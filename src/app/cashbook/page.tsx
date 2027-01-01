"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

type Customer = { id: string; name: string };
type CashEntry = {
  id: string;
  entry_type: "cash_in" | "cash_out";
  amount: number;
  description: string;
  entry_date: string;
  customer_id: string | null;
  category?: string | null;
  created_at?: string;
};
type CashSettings = {
  initial_opening_balance: number;
  start_date: string;
};

function todayDate() {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000).toISOString().slice(0, 10);
}

const inputStyle =
  "mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-[#C5A04D] focus:ring-2 focus:ring-[#C5A04D]/20";

const cardStyle =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

const incomeCategories = ["Sales", "Customer Payment", "Other Income"];
const expenseCategories = [
  "Rent",
  "Salary",
  "Fuel",
  "Maintenance",
  "Electricity",
  "Purchase",
  "Other Expense",
];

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
  const [category, setCategory] = useState("");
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

    if (entryError) setMessage(entryError.message);
    else setEntries((entryData ?? []) as CashEntry[]);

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

    if (error) setMessage(error.message);
    else {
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
      Category: entry.category || "Uncategorized",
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
      head: [["Date", "Description", "Customer", "Type", "Category", "Amount"]],
      body: monthlyEntries.map((entry) => [
        entry.entry_date,
        entry.description,
        customers.find((c) => c.id === entry.customer_id)?.name || "General",
        entry.entry_type === "cash_in" ? "Cash In" : "Cash Out",
        entry.category || "Uncategorized",
        money(Number(entry.amount)),
      ]),
    });

    doc.save(`Krishna-Cashbook-${selectedMonth}.pdf`);
  }

  function resetEntryForm() {
    setAmount("");
    setDescription("");
    setCategory("");
    setEntryType("cash_in");
    setSelectedCustomerId("");
    setEditingId(null);
  }

  async function saveEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;

    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0 || !description.trim() || !category) {
      setMessage("Please enter a valid amount, description and category.");
      return;
    }

    setSaving(true);
    setMessage("");

    const record = {
      user_id: user.id,
      entry_type: entryType,
      amount: value,
      description: description.trim(),
      category,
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

    if (result.error) setMessage(result.error.message);
    else {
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
    setCategory(entry.category || "");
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

    if (error) setMessage(error.message);
    else {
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
      <main className="flex min-h-screen items-center justify-center bg-[#071A38]">
        <div className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-[#D6B15E] border-t-transparent" />
          <p className="font-semibold text-white">Loading Cashbook...</p>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#071A38] p-5">
        <div className="w-full max-w-md rounded-2xl border border-[#D6B15E]/30 bg-white p-8 text-center shadow-xl">
          <h1 className="text-2xl font-extrabold text-[#071A38]">
            KRISHNA BUSINESS MANAGER
          </h1>
          <p className="mt-3 text-slate-600">Please login to continue.</p>
          <button
            onClick={() => (window.location.href = "/login")}
            className="mt-5 rounded-xl bg-[#071A38] px-6 py-3 font-semibold text-[#E7C878]"
          >
            Go to Login
          </button>
        </div>
      </main>
    );
  }

  if (!settings) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#071A38] p-5">
        <div className="w-full max-w-lg rounded-2xl border border-[#D6B15E]/30 bg-white p-8 shadow-xl">
          <p className="text-xs font-bold uppercase tracking-widest text-[#B58A32]">
            KRISHNA AND MOTORS
          </p>
          <h1 className="mt-2 text-2xl font-extrabold text-[#071A38]">
            Set up your Cashbook
          </h1>
          <p className="mt-3 text-sm text-slate-600">
            Enter the cash balance you currently have. This will be your first
            day's opening balance.
          </p>
          <label className="mt-6 block text-sm font-semibold text-[#071A38]">
            Initial Opening Balance (₹)
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={initialBalance}
            onChange={(e) => setInitialBalance(e.target.value)}
            placeholder="e.g. 25000"
            className={inputStyle}
          />
          {message && <p className="mt-3 text-sm text-red-600">{message}</p>}
          <button
            onClick={saveInitialBalance}
            disabled={saving}
            className="mt-5 w-full rounded-xl bg-[#071A38] p-3 font-bold text-[#E7C878] hover:bg-[#102B52] disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save & Open Cashbook"}
          </button>
          <button
            onClick={logout}
            className="mt-3 w-full rounded-xl border border-slate-200 p-3 font-semibold text-slate-600"
          >
            Logout
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F4F6FA] p-4 text-[#17243A] md:p-8">
      <div className="mx-auto max-w-6xl">
        <header className="relative mb-6 overflow-hidden rounded-2xl bg-[#071A38] p-6 text-white shadow-lg md:p-8">
          <div className="absolute -right-12 -top-20 h-56 w-56 rounded-full border border-[#D6B15E]/20" />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#D6B15E]">
                KRISHNA AND MOTORS
              </p>
              <h1 className="text-2xl font-extrabold md:text-3xl">
                KRISHNA BUSINESS MANAGER
              </h1>
              <p className="mt-2 text-sm text-blue-100/70">
                Cashbook Management
              </p>
              <div className="mt-5 h-1 w-20 rounded-full bg-[#D6B15E]" />
            </div>
            <button
              onClick={logout}
              className="rounded-xl border border-red-300/30 bg-red-500/15 px-5 py-2.5 text-sm font-bold text-red-100 transition hover:bg-red-500/30"
            >
              Logout
            </button>
          </div>
        </header>

        {message && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-[#D6B15E]/40 bg-[#FFF9E9] p-4 text-sm text-[#765819]">
            <span>{message}</span>
            <button onClick={() => setMessage("")} className="text-lg font-bold">
              ×
            </button>
          </div>
        )}

        <section className={`${cardStyle} mb-6`}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#B58A32]">
                Daily records
              </p>
              <h2 className="mt-1 text-xl font-extrabold text-[#071A38]">
                Daily Cashbook
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Select a date to view that day's cash position.
              </p>
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#071A38]">
                Select Date
              </label>
              <input
                type="date"
                min={settings.start_date}
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  resetEntryForm();
                  setMessage("");
                }}
                className={inputStyle}
              />
            </div>
          </div>
        </section>

        <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: "Opening Balance",
              value: money(openingBalance),
              icon: "₹",
              color: "text-[#071A38]",
            },
            {
              title: "Cash In",
              value: money(cashIn),
              icon: "↙",
              color: "text-emerald-600",
            },
            {
              title: "Cash Out",
              value: money(cashOut),
              icon: "↗",
              color: "text-red-600",
            },
          ].map((item) => (
            <div key={item.title} className={`${cardStyle} relative overflow-hidden`}>
              <div className="absolute left-0 right-0 top-0 h-1 bg-[#D6B15E]" />
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-500">{item.title}</p>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F8F2E4] text-lg font-bold text-[#A77D27]">
                  {item.icon}
                </span>
              </div>
              <p className={`mt-4 break-words text-2xl font-extrabold ${item.color}`}>
                {item.value}
              </p>
            </div>
          ))}
          <div className="relative overflow-hidden rounded-2xl bg-[#071A38] p-5 text-white shadow-md">
            <div className="absolute right-0 top-0 h-24 w-24 rounded-full border border-[#D6B15E]/30" />
            <div className="relative flex items-center justify-between">
              <p className="text-sm font-semibold text-blue-100">Closing Balance</p>
              <span className="text-xl font-bold text-[#D6B15E]">₹</span>
            </div>
            <p className="relative mt-4 break-words text-2xl font-extrabold text-[#F0D58F]">
              {money(closingBalance)}
            </p>
          </div>
        </section>

        <section className={`${cardStyle} mb-6`}>
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-widest text-[#B58A32]">
              Cash management
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-[#071A38]">
              {editingId ? "Edit Cash Entry" : "Add Cash Entry"}
            </h2>
          </div>

          <form onSubmit={saveEntry} className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-[#071A38]">
                Entry Type
              </label>
              <select
                value={entryType}
                onChange={(e) => {
                  setEntryType(e.target.value as "cash_in" | "cash_out");
                  setCategory("");
                }}
                className={inputStyle}
              >
                <option value="cash_in">Cash In (Received)</option>
                <option value="cash_out">Cash Out (Paid)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#071A38]">
                Category
              </label>
              <select
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputStyle}
              >
                <option value="">Select Category</option>
                {(entryType === "cash_in" ? incomeCategories : expenseCategories).map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#071A38]">
                Amount (₹)
              </label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Enter amount"
                className={inputStyle}
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-[#071A38]">
                Select Customer (Optional)
              </label>
              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className={inputStyle}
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
              <label className="block text-sm font-semibold text-[#071A38]">
                Description
              </label>
              <input
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Cash received from customer"
                className={inputStyle}
              />
            </div>

            <div className="flex flex-wrap gap-3 md:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#071A38] px-6 py-3 font-bold text-[#F0D58F] shadow-sm transition hover:bg-[#102B52] disabled:opacity-50"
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
                  className="rounded-xl border border-slate-300 px-6 py-3 font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </section>

        <section className={`${cardStyle} mb-6`}>
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-widest text-[#B58A32]">
              Daily record
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-[#071A38]">
              Cashbook Entries
            </h2>
          </div>

          {todayEntries.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-8 text-center text-slate-500">
              No entries found for this date.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-100">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-[#071A38] text-white">
                  <tr>
                    <th className="p-4">Description</th>
                    <th className="p-4">Customer</th>
                    <th className="p-4">Type</th>
                    <th className="p-4">Category</th>
                    <th className="p-4">Amount</th>
                    <th className="p-4">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {todayEntries.map((entry) => (
                    <tr
                      key={entry.id}
                      className="border-b border-slate-100 transition hover:bg-[#FFFCF5]"
                    >
                      <td className="p-4 font-semibold text-[#071A38]">
                        {entry.description}
                      </td>
                      <td className="p-4">
                        {customers.find((c) => c.id === entry.customer_id)?.name ||
                          "General"}
                      </td>
                      <td className="p-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            entry.entry_type === "cash_in"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-red-50 text-red-700"
                          }`}
                        >
                          {entry.entry_type === "cash_in" ? "Cash In" : "Cash Out"}
                        </span>
                      </td>
                      <td className="p-4">
                        {entry.category || "Uncategorized"}
                      </td>
                      <td className="p-4 font-bold text-[#071A38]">
                        {money(Number(entry.amount))}
                      </td>
                      <td className="p-4">
                        <div className="flex gap-2">
                          <button
                            onClick={() => editEntry(entry)}
                            className="rounded-lg bg-[#FFF4D8] px-3 py-2 text-xs font-bold text-[#8B671E] hover:bg-[#F8E8BB]"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => deleteEntry(entry.id)}
                            className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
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

        <section className={cardStyle}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#B58A32]">
                Business statement
              </p>
              <h2 className="mt-1 text-xl font-extrabold text-[#071A38]">
                Monthly Cashbook Report
              </h2>
              <p className="mt-1 text-sm text-slate-500">KRISHNA AND MOTORS</p>
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#071A38]">
                Select Month
              </label>
              <input
                type="month"
                min={settings.start_date.slice(0, 7)}
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className={inputStyle}
              />
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Opening Balance</p>
              <p className="mt-2 text-xl font-extrabold text-[#071A38]">
                {money(monthlyOpening)}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
              <p className="text-sm text-emerald-700">Total Cash In</p>
              <p className="mt-2 text-xl font-extrabold text-emerald-700">
                {money(monthlyCashIn)}
              </p>
            </div>
            <div className="rounded-xl border border-red-100 bg-red-50 p-4">
              <p className="text-sm text-red-700">Total Cash Out</p>
              <p className="mt-2 text-xl font-extrabold text-red-700">
                {money(monthlyCashOut)}
              </p>
            </div>
            <div className="rounded-xl bg-[#071A38] p-4 text-white">
              <p className="text-sm text-blue-100">Closing Balance</p>
              <p className="mt-2 text-xl font-extrabold text-[#F0D58F]">
                {money(monthlyClosing)}
              </p>
            </div>
          </div>

          <p className="mt-5 text-sm text-slate-500">
            Total transactions:{" "}
            <span className="font-bold text-[#071A38]">
              {monthlyEntries.length}
            </span>
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              onClick={downloadPDF}
              className="rounded-xl bg-[#071A38] px-5 py-3 font-bold text-[#F0D58F] transition hover:bg-[#102B52]"
            >
              Download PDF
            </button>
            <button
              onClick={downloadExcel}
              className="rounded-xl border border-[#C5A04D] bg-[#FFF9E9] px-5 py-3 font-bold text-[#8B671E] transition hover:bg-[#F8E8BB]"
            >
              Export Excel
            </button>
          </div>
        </section>

        <footer className="pb-5 pt-8 text-center text-xs text-slate-400">
          <span className="text-[#B58A32]">✦</span>{" "}
          KRISHNA BUSINESS MANAGER © {new Date().getFullYear()}{" "}
          <span className="text-[#B58A32]">✦</span>
          <p className="mt-1">
            Signed in as {user.email} · Your cashbook is stored securely in your
            account.
          </p>
        </footer>
      </div>
    </main>
  );
}
