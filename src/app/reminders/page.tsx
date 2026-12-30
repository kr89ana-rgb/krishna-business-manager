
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

const cardClass =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white p-3 text-sm outline-none transition focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/30";

const buttonClass =
  "rounded-xl px-4 py-2.5 text-sm font-semibold transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";

export default function RemindersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [permission, setPermission] =
    useState<NotificationPermission | "unsupported">("default");
  const [loaded, setLoaded] = useState(false);

  function getToday() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function money(value: number) {
    return "₹" + Number(value).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    });
  }

  function formatDate(date: string) {
    return new Date(date + "T00:00:00").toLocaleDateString("en-IN");
  }

  async function loadData() {
    const { data: auth } = await supabase.auth.getUser();
    const user = auth.user;

    if (!user) {
      setLoaded(true);
      return;
    }

    const { data: customerData } = await supabase
      .from("customers")
      .select("id, name, phone")
      .eq("user_id", user.id)
      .order("name");

    setCustomers(customerData || []);

    const { data, error } = await supabase
      .from("payment_reminders")
      .select(
        "id, customer_id, amount, due_date, note, status, customers(id, name, phone)"
      )
      .eq("user_id", user.id)
      .order("due_date", { ascending: true });

    if (error) {
      setMessage(error.message);
    } else {
      setReminders((data || []) as unknown as Reminder[]);
    }

    setLoaded(true);
  }

  useEffect(() => {
    if ("Notification" in window) {
      setPermission(Notification.permission);
    } else {
      setPermission("unsupported");
    }

    loadData();
  }, []);

  useEffect(() => {
    if (!loaded || permission !== "granted") return;

    const today = getToday();
    const pending = reminders.filter((r) => r.status === "pending");
    const overdue = pending.filter((r) => r.due_date < today);
    const dueToday = pending.filter((r) => r.due_date === today);
    const alerts = [...overdue, ...dueToday];

    if (alerts.length === 0) return;

    const key = `krishna_daily_reminder_${today}`;

    if (localStorage.getItem(key) === "sent") return;

    const total = alerts.reduce((sum, r) => sum + Number(r.amount), 0);

    const notification = new Notification(
      "KRISHNA BUSINESS MANAGER",
      {
        body: `${overdue.length} overdue, ${dueToday.length} due today. Total pending: ₹${total.toLocaleString("en-IN")}`,
        icon: "/favicon.ico",
        tag: "daily-payment-reminder",
      }
    );

    localStorage.setItem(key, "sent");

    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  }, [loaded, reminders, permission]);

  async function enableNotifications() {
    if (!("Notification" in window)) {
      setMessage("Your browser does not support notifications.");
      setPermission("unsupported");
      return;
    }

    try {
      const result = await Notification.requestPermission();
      setPermission(result);

      if (result === "granted") {
        setMessage("Browser notifications enabled successfully!");
      } else {
        setMessage("Please allow notifications in browser settings.");
      }
    } catch {
      setMessage("Unable to enable notifications.");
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

    if (!auth.user) {
      setMessage("Please login first.");
      setLoading(false);
      return;
    }

    const { error } = await supabase.from("payment_reminders").insert({
      user_id: auth.user.id,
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

  function createReminderMessage(r: Reminder) {
    return `Hello ${r.customers?.name || "Customer"}, this is a payment reminder from KRISHNA BUSINESS MANAGER. Pending amount: Rs. ${Number(r.amount).toLocaleString("en-IN")}. Due date: ${r.due_date}.${r.note ? " Note: " + r.note : ""} Kindly make the payment. Thank you.`;
  }

  function sendWhatsApp(r: Reminder) {
    const phone = r.customers?.phone?.replace(/\D/g, "");

    if (!phone) {
      setMessage("This customer has no phone number.");
      return;
    }

    const indianPhone = phone.length === 10 ? "91" + phone : phone;
    const text = createReminderMessage(r);

    window.open(
      `https://wa.me/${indianPhone}?text=${encodeURIComponent(text)}`,
      "_blank"
    );
  }

  function sendSMS(r: Reminder) {
    const phone = r.customers?.phone?.replace(/\D/g, "");

    if (!phone) {
      setMessage(
        "This customer has no phone number. Please update customer details."
      );
      return;
    }

    if (
      phone.length !== 10 &&
      !(phone.length === 12 && phone.startsWith("91"))
    ) {
      setMessage(
        "Please check the customer's mobile number. Enter a valid Indian mobile number."
      );
      return;
    }

    const smsPhone = phone.length === 10 ? "+91" + phone : "+" + phone;
    const text = createReminderMessage(r);

    setMessage("Opening SMS application...");

    window.location.href = `sms:${smsPhone}?body=${encodeURIComponent(text)}`;
  }

  const today = getToday();
  const pending = reminders.filter((r) => r.status === "pending");
  const overdue = pending.filter((r) => r.due_date < today);
  const dueToday = pending.filter((r) => r.due_date === today);

  const totalPending = pending.reduce(
    (sum, r) => sum + Number(r.amount),
    0
  );

  function getStatus(r: Reminder) {
    if (r.status === "paid") return "Paid";
    if (r.status === "cancelled") return "Cancelled";
    if (r.due_date < today) return "Overdue";
    if (r.due_date === today) return "Due Today";
    return "Pending";
  }

  function getStatusClass(r: Reminder) {
    if (r.status === "paid") {
      return "bg-green-100 text-green-700";
    }
    if (r.status === "cancelled") {
      return "bg-slate-100 text-slate-600";
    }
    if (r.due_date < today) {
      return "bg-red-100 text-red-700";
    }
    if (r.due_date === today) {
      return "bg-amber-100 text-amber-800";
    }
    return "bg-blue-100 text-blue-700";
  }

  const notificationStatus =
    permission === "granted"
      ? "Enabled"
      : permission === "denied"
        ? "Blocked"
        : permission === "unsupported"
          ? "Not supported"
          : "Not enabled";

  return (
    <main className="min-h-screen bg-[#f4f6fb] p-4 md:p-7">
      <div className="mx-auto max-w-6xl space-y-6">

        {/* Header */}
        <div className="flex flex-wrap items-center gap-3">
          <img
            src="/krishna-logo.svg"
            alt="Krishna Business Manager"
            className="h-12 w-12 object-contain"
          />
          <div>
            <h1 className="text-2xl font-extrabold text-[#0B1F3A] md:text-3xl">
              Payment Reminders
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage customer pending payments and reminders.
            </p>
          </div>
        </div>

        {/* Notifications */}
        <section className={`${cardClass} border-l-4 border-l-[#D4AF37]`}>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#fff7df] text-xl">
              🔔
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#0B1F3A]">
                Browser Notifications
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Receive daily alerts for overdue and today's payments.
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium text-slate-600">
              Status:
              <span
                className={`ml-2 font-bold ${
                  permission === "granted"
                    ? "text-green-600"
                    : permission === "denied"
                      ? "text-red-600"
                      : "text-amber-600"
                }`}
              >
                {notificationStatus}
              </span>
            </p>

            <button
              type="button"
              onClick={enableNotifications}
              disabled={
                permission === "granted" ||
                permission === "unsupported" ||
                permission === "denied"
              }
              className={`${buttonClass} bg-[#0B1F3A] text-white`}
            >
              {permission === "granted"
                ? "✓ Notifications Enabled"
                : permission === "denied"
                  ? "Blocked in Browser"
                  : "Enable Notifications"}
            </button>
          </div>
        </section>

        {/* Summary */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border-l-4 border-l-[#D4AF37] bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold text-slate-500">
              Total Pending
            </p>
            <h2 className="mt-3 text-2xl font-extrabold text-[#0B1F3A]">
              {money(totalPending)}
            </h2>
            <p className="mt-2 text-xs text-slate-400">
              {pending.length} reminders
            </p>
          </div>

          <div className="rounded-2xl border-l-4 border-l-red-500 bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold text-red-600">
              Overdue
            </p>
            <h2 className="mt-3 text-2xl font-extrabold text-red-600">
              {overdue.length}
            </h2>
            <p className="mt-2 text-xs text-slate-400">
              Past due date
            </p>
          </div>

          <div className="rounded-2xl border-l-4 border-l-[#D4AF37] bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold text-amber-700">
              Due Today
            </p>
            <h2 className="mt-3 text-2xl font-extrabold text-[#0B1F3A]">
              {dueToday.length}
            </h2>
            <p className="mt-2 text-xs text-slate-400">
              Payments due today
            </p>
          </div>
        </div>

        {/* Add Reminder */}
        <form
          onSubmit={addReminder}
          className={`${cardClass} border-t-4 border-t-[#D4AF37] space-y-5`}
        >
          <div>
            <h2 className="text-xl font-extrabold text-[#0B1F3A]">
              Add Payment Reminder
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Create a new customer payment reminder.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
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
              <label className="mb-2 block text-sm font-semibold text-slate-700">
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
              <label className="mb-2 block text-sm font-semibold text-slate-700">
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
              <label className="mb-2 block text-sm font-semibold text-slate-700">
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
            className={`${buttonClass} bg-[#0B1F3A] px-6 py-3 text-white`}
          >
            {loading ? "Saving..." : "+ Add Reminder"}
          </button>

          {message && (
            <div
              className={`rounded-xl border p-3 text-sm font-medium ${
                message.toLowerCase().includes("successfully")
                  ? "border-green-200 bg-green-50 text-green-700"
                  : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              {message}
            </div>
          )}
        </form>

        {/* All Reminders */}
        <section className={cardClass}>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-[#0B1F3A]">
                All Reminders
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Manage customer payment reminders.
              </p>
            </div>

            <span className="rounded-full bg-[#fff7df] px-4 py-2 text-sm font-bold text-[#0B1F3A]">
              {reminders.length} Total
            </span>
          </div>

          {!loaded ? (
            <div className="py-10 text-center text-slate-500">
              Loading reminders...
            </div>
          ) : reminders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-12 text-center">
              <div className="mb-3 text-4xl">🔔</div>
              <p className="font-semibold text-[#0B1F3A]">
                No payment reminders found.
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Add your first payment reminder using the form above.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {reminders.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-[#D4AF37] hover:shadow-sm"
                >
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-[#0B1F3A]">
                        {r.customers?.name || "Customer"}
                      </h3>

                      <p className="mt-1 text-xl font-extrabold text-[#0B1F3A]">
                        {money(Number(r.amount))}
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        Due: {formatDate(r.due_date)}
                      </p>

                      {r.note && (
                        <p className="mt-1 break-words text-sm text-slate-500">
                          Note: {r.note}
                        </p>
                      )}

                      <span
                        className={`mt-3 inline-block rounded-full px-3 py-1 text-xs font-bold ${getStatusClass(r)}`}
                      >
                        {getStatus(r)}
                      </span>
                    </div>

                    {r.status === "pending" && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => sendWhatsApp(r)}
                          className={`${buttonClass} bg-green-600 text-white`}
                        >
                          WhatsApp
                        </button>

                        <button
                          type="button"
                          onClick={() => sendSMS(r)}
                          className={`${buttonClass} bg-[#0B1F3A] text-white`}
                        >
                          SMS
                        </button>

                        <button
                          type="button"
                          onClick={() => updateStatus(r.id, "paid")}
                          className={`${buttonClass} bg-[#D4AF37] text-[#0B1F3A]`}
                        >
                          ✓ Mark Paid
                        </button>

                        <button
                          type="button"
                          onClick={() => updateStatus(r.id, "cancelled")}
                          className={`${buttonClass} border border-slate-300 bg-slate-100 text-slate-700`}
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

        <div className="pb-4 text-center text-xs font-medium text-slate-400">
          KRISHNA BUSINESS MANAGER • SMART BUSINESS. BETTER CONTROL.
        </div>
      </div>
    </main>
  );
}

