
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Customer = {
  id: string;
  name: string;
  phone: string | null;
};

type Reminder = {
  id: string;
  customer_id: string;
  amount: number;
  due_date: string;
  note: string | null;
  status: "pending" | "paid" | "cancelled";
  customers?: Customer;
};

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100";

const cardClass =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6";

export default function RemindersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermission | "unsupported">("default");
  const [remindersLoaded, setRemindersLoaded] = useState(false);
  const [today, setToday] = useState("");

  function getToday() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  async function loadData() {
    const { data: auth } = await supabase.auth.getUser();
    const user = auth.user;

    if (!user) {
      setRemindersLoaded(true);
      return;
    }

    const { data: customerData } = await supabase
      .from("customers")
      .select("id, name, phone")
      .eq("user_id", user.id)
      .order("name");

    setCustomers(customerData || []);

    const { data: reminderData, error } = await supabase
      .from("payment_reminders")
      .select(
        "id, customer_id, amount, due_date, note, status, customers(id, name, phone)"
      )
      .eq("user_id", user.id)
      .order("due_date", { ascending: true });

    if (error) {
      setMessage(error.message);
      setRemindersLoaded(true);
      return;
    }

    setReminders((reminderData || []) as unknown as Reminder[]);
    setRemindersLoaded(true);
  }

  useEffect(() => {
    setToday(getToday());

    if (!("Notification" in window)) {
      setNotificationPermission("unsupported");
    } else {
      setNotificationPermission(Notification.permission);
    }

    loadData();
  }, []);

  useEffect(() => {
    if (
      !today ||
      !remindersLoaded ||
      notificationPermission !== "granted"
    ) return;

    const pendingReminders = reminders.filter(
      (r) => r.status === "pending"
    );
    const overdueReminders = pendingReminders.filter(
      (r) => r.due_date < today
    );
    const dueTodayReminders = pendingReminders.filter(
      (r) => r.due_date === today
    );

    const alertReminders = [
      ...overdueReminders,
      ...dueTodayReminders,
    ];

    if (alertReminders.length === 0) return;

    const storageKey = `krishna_daily_reminder_${today}`;

    if (localStorage.getItem(storageKey) === "sent") return;

    const totalAmount = alertReminders.reduce(
      (sum, r) => sum + Number(r.amount),
      0
    );

    const notification = new Notification(
      "KRISHNA BUSINESS MANAGER",
      {
        body: `${overdueReminders.length} overdue and ${dueTodayReminders.length} due today. Total pending: ₹${totalAmount.toLocaleString("en-IN")}`,
        icon: "/favicon.ico",
        tag: "daily-payment-reminder",
      }
    );

    localStorage.setItem(storageKey, "sent");

    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  }, [reminders, remindersLoaded, notificationPermission, today]);

  async function enableNotifications() {
    if (!("Notification" in window)) {
      setMessage("Your browser does not support notifications.");
      setNotificationPermission("unsupported");
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);

      if (permission === "granted") {
        setMessage("Browser notifications enabled successfully!");
      } else if (permission === "denied") {
        setMessage(
          "Notifications blocked. Please allow them in browser site settings."
        );
      } else {
        setMessage("Notification permission was not granted.");
      }
    } catch {
      setMessage("Unable to enable browser notifications.");
    }
  }

  async function addReminder(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (!customerId || !amount || !dueDate) {
      setMessage("Please fill all required fields.");
      return;
    }

    const value = Number(amount);

    if (!Number.isFinite(value) || value <= 0) {
      setMessage("Enter a valid amount.");
      return;
    }

    setLoading(true);

    const { data: auth } = await supabase.auth.getUser();
    const user = auth.user;

    if (!user) {
      setMessage("Please login first.");
      setLoading(false);
      return;
    }

    const { error } = await supabase.from("payment_reminders").insert({
      user_id: user.id,
      customer_id: customerId,
      amount: value,
      due_date: dueDate,
      note: note.trim() || null,
    });

    if (error) {
      setMessage(error.message);
    } else {
      setMessage("Payment reminder added successfully!");
      setCustomerId("");
      setAmount("");
      setDueDate("");
      setNote("");
      await loadData();
    }

    setLoading(false);
  }

  async function updateStatus(
    id: string,
    status: "paid" | "cancelled"
  ) {
    const { data: auth } = await supabase.auth.getUser();

    if (!auth.user) return;

    const { error } = await supabase
      .from("payment_reminders")
      .update({ status })
      .eq("id", id)
      .eq("user_id", auth.user.id);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage("Reminder updated successfully.");
      await loadData();
    }
  }

  function sendWhatsApp(reminder: Reminder) {
    const phone = reminder.customers?.phone?.replace(/\D/g, "");

    if (!phone) {
      setMessage("This customer has no phone number.");
      return;
    }

    const indianPhone =
      phone.length === 10 ? "91" + phone : phone;

    const text =
      `Hello ${reminder.customers?.name || "Customer"}, this is a payment reminder from KRISHNA BUSINESS MANAGER. Pending amount: Rs. ${Number(reminder.amount).toLocaleString("en-IN")}. Due date: ${reminder.due_date}.${reminder.note ? " Note: " + reminder.note : ""} Kindly make the payment. Thank you.`;

    window.open(
      `https://wa.me/${indianPhone}?text=${encodeURIComponent(text)}`,
      "_blank"
    );
  }

  const pending = reminders.filter(
    (r) => r.status === "pending"
  );

  const overdue = today
    ? pending.filter((r) => r.due_date < today)
    : [];

  const dueToday = today
    ? pending.filter((r) => r.due_date === today)
    : [];

  function formatDate(date: string) {
    const [year, month, day] = date.split("-");
    return `${day}/${month}/${year}`;
  }

  return (
    <main className="min-h-screen bg-[#f4f6fb] p-4 text-slate-800 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">

        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0B1F3A] p-5 text-white shadow-lg md:p-7">
          <div className="flex items-center gap-4">
            <img
              src="/krishna-logo.svg"
              alt="Krishna Business Manager"
              className="h-14 w-14 rounded-xl bg-white p-1 object-contain"
            />
            <div>
              <h1 className="text-2xl font-bold md:text-3xl">
                Payment Reminders
              </h1>
              <p className="mt-1 text-sm text-amber-300">
                KRISHNA BUSINESS MANAGER
              </p>
            </div>
          </div>

          <a
            href="/"
            className="rounded-xl border border-amber-400 px-5 py-3 font-semibold text-amber-300 transition hover:bg-amber-400 hover:text-[#0B1F3A]"
          >
            ← Back to Dashboard
          </a>
        </header>

        {message && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 font-medium text-[#0B1F3A]">
            {message}
          </div>
        )}

        <section className={cardClass}>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-[#0B1F3A]">
                🔔 Browser Notifications
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Receive daily alerts for overdue and today's payments.
              </p>
              <p className="mt-2 text-sm font-semibold text-[#0B1F3A]">
                Status:{" "}
                {notificationPermission === "granted"
                  ? "Enabled"
                  : notificationPermission === "denied"
                    ? "Blocked"
                    : notificationPermission === "unsupported"
                      ? "Not supported"
                      : "Not enabled"}
              </p>
            </div>

            <button
              type="button"
              onClick={enableNotifications}
              disabled={
                notificationPermission === "granted" ||
                notificationPermission === "unsupported"
              }
              className="rounded-xl bg-[#0B1F3A] px-5 py-3 font-semibold text-white transition hover:bg-[#16365d] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {notificationPermission === "granted"
                ? "Notifications Enabled"
                : "Enable Notifications"}
            </button>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold text-slate-500">
              Total Pending
            </p>
            <h2 className="mt-2 text-2xl font-bold text-[#0B1F3A]">
              ₹{pending.reduce((s, r) => s + Number(r.amount), 0).toLocaleString("en-IN")}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {pending.length} reminders
            </p>
          </div>

          <div className="rounded-2xl border border-red-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold text-red-600">
              Overdue
            </p>
            <h2 className="mt-2 text-2xl font-bold text-red-600">
              {overdue.length}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Past due date
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold text-amber-700">
              Due Today
            </p>
            <h2 className="mt-2 text-2xl font-bold text-[#0B1F3A]">
              {dueToday.length}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Payments due today
            </p>
          </div>
        </div>

        <form
          onSubmit={addReminder}
          className={cardClass + " space-y-5"}
        >
          <div className="border-b border-amber-200 pb-4">
            <h2 className="text-xl font-bold text-[#0B1F3A]">
              Add Payment Reminder
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Create a payment follow-up for your customer.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-semibold text-[#0B1F3A]">
                Select Customer *
              </label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className={inputClass}
                required
              >
                <option value="">Choose customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-[#0B1F3A]">
                Amount (₹) *
              </label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={inputClass}
                placeholder="Enter amount"
                required
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-[#0B1F3A]">
                Due Date *
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={inputClass}
                required
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-[#0B1F3A]">
                Note (Optional)
              </label>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className={inputClass}
                placeholder="Payment details"
              />
            </div>
          </div>

          <button
            disabled={loading}
            className="rounded-xl bg-[#D4AF37] px-6 py-3 font-bold text-[#0B1F3A] shadow-sm transition hover:bg-[#c49b25] disabled:opacity-50"
          >
            {loading ? "Saving..." : "+ Add Reminder"}
          </button>
        </form>

        <section className={cardClass}>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-amber-200 pb-4">
            <div>
              <h2 className="text-xl font-bold text-[#0B1F3A]">
                All Reminders
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Manage customer payment follow-ups
              </p>
            </div>
            <span className="rounded-full bg-amber-100 px-4 py-2 text-sm font-bold text-[#0B1F3A]">
              {reminders.length} Reminders
            </span>
          </div>

          {reminders.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-5 text-center text-slate-500">
              No payment reminders found.
            </p>
          ) : (
            <div className="space-y-3">
              {reminders.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-amber-400 hover:shadow-md"
                >
                  <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                    <div>
                      <h3 className="text-lg font-bold text-[#0B1F3A]">
                        {r.customers?.name || "Customer"}
                      </h3>

                      <p className="mt-1 text-xl font-bold text-[#0B1F3A]">
                        ₹{Number(r.amount).toLocaleString("en-IN")}
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        Due: {formatDate(r.due_date)}
                      </p>

                      {r.note && (
                        <p className="mt-1 text-sm text-slate-500">
                          Note: {r.note}
                        </p>
                      )}

                      <span
                        className={`mt-3 inline-block rounded-full px-3 py-1 text-xs font-bold ${
                          r.status === "paid"
                            ? "bg-green-100 text-green-700"
                            : r.status === "cancelled"
                              ? "bg-slate-100 text-slate-600"
                              : today && r.due_date < today
                                ? "bg-red-100 text-red-700"
                                : today && r.due_date === today
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-blue-100 text-blue-700"
                        }`}
                      >
                        {r.status === "paid"
                          ? "Paid"
                          : r.status === "cancelled"
                            ? "Cancelled"
                            : !today
                              ? "Pending"
                              : r.due_date < today
                                ? "Overdue"
                                : r.due_date === today
                                  ? "Due Today"
                                  : "Pending"}
                      </span>
                    </div>

                    {r.status === "pending" && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => sendWhatsApp(r)}
                          className="rounded-xl bg-green-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-green-700"
                        >
                          WhatsApp
                        </button>

                        <button
                          type="button"
                          onClick={() => updateStatus(r.id, "paid")}
                          className="rounded-xl bg-[#0B1F3A] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#16365d]"
                        >
                          Mark Paid
                        </button>

                        <button
                          type="button"
                          onClick={() => updateStatus(r.id, "cancelled")}
                          className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
