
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
      .select("id, customer_id, amount, due_date, note, status, customers(id, name, phone)")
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
    const pending = reminders.filter(r => r.status === "pending");
    const overdue = pending.filter(r => r.due_date < today);
    const dueToday = pending.filter(r => r.due_date === today);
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

  async function updateStatus(id: string, status: "paid" | "cancelled") {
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
      setMessage("This customer has no phone number. Please update customer details.");
      return;
    }

    if (phone.length !== 10 && !(phone.length === 12 && phone.startsWith("91"))) {
      setMessage("Please check the customer's mobile number. Enter a valid Indian mobile number.");
      return;
    }

    const smsPhone = phone.length === 10 ? "+91" + phone : "+" + phone;
    const text = createReminderMessage(r);

    setMessage("Opening SMS application...");

    window.location.href = `sms:${smsPhone}?body=${encodeURIComponent(text)}`;
  }

  const today = getToday();
  const pending = reminders.filter(r => r.status === "pending");
  const overdue = pending.filter(r => r.due_date < today);
  const dueToday = pending.filter(r => r.due_date === today);

  function formatDate(date: string) {
    return new Date(date + "T00:00:00").toLocaleDateString("en-IN");
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">

      <div>
        <h1 className="text-3xl font-bold text-gray-900">Payment Reminders</h1>
        <p className="mt-1 text-gray-500">
          Manage customer pending payments and reminders.
        </p>
      </div>

      <section className="rounded-xl border bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold">🔔 Browser Notifications</h2>
        <p className="mt-2 text-sm text-gray-500">
          Receive daily alerts for overdue and today's payments.
        </p>
        <p className="mt-2 text-sm font-medium">
          Status: {permission === "granted" ? "Enabled" : permission === "denied" ? "Blocked" : permission === "unsupported" ? "Not supported" : "Not enabled"}
        </p>
        <button
          type="button"
          onClick={enableNotifications}
          disabled={permission === "granted" || permission === "unsupported"}
          className="mt-3 rounded-lg bg-blue-600 px-5 py-3 font-medium text-white disabled:opacity-50"
        >
          {permission === "granted" ? "Notifications Enabled" : "Enable Notifications"}
        </button>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Total Pending</p>
          <h2 className="mt-2 text-2xl font-bold">
            ₹{pending.reduce((s, r) => s + Number(r.amount), 0).toLocaleString("en-IN")}
          </h2>
          <p className="text-xs text-gray-500">{pending.length} reminders</p>
        </div>

        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <p className="text-sm text-red-600">Overdue</p>
          <h2 className="mt-2 text-2xl font-bold text-red-600">{overdue.length}</h2>
          <p className="text-xs text-gray-500">Past due date</p>
        </div>

        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <p className="text-sm text-orange-600">Due Today</p>
          <h2 className="mt-2 text-2xl font-bold text-orange-600">{dueToday.length}</h2>
          <p className="text-xs text-gray-500">Payments due today</p>
        </div>
      </div>

      <form onSubmit={addReminder} className="space-y-4 rounded-xl border bg-white p-5 shadow-sm">
        <h2 className="text-xl font-semibold">Add Payment Reminder</h2>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium">Select Customer *</label>
            <select
              value={customerId}
              onChange={e => setCustomerId(e.target.value)}
              className="w-full rounded-lg border p-3"
              required
            >
              <option value="">Choose customer</option>
              {customers.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Amount (₹) *</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={e => setAmount(e.target.value)}
              className="w-full rounded-lg border p-3"
              placeholder="Enter amount"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Due Date *</label>
            <input
              type="date"
              value={dueDate}
              onChange={e => setDueDate(e.target.value)}
              className="w-full rounded-lg border p-3"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Note (Optional)</label>
            <input
              value={note}
              onChange={e => setNote(e.target.value)}
              className="w-full rounded-lg border p-3"
              placeholder="Payment details"
            />
          </div>
        </div>

        <button
          disabled={loading}
          className="rounded-lg bg-blue-600 px-6 py-3 font-medium text-white disabled:opacity-50"
        >
          {loading ? "Saving..." : "Add Reminder"}
        </button>

        {message && <p className="text-sm text-blue-700">{message}</p>}
      </form>

      <section className="rounded-xl border bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-xl font-semibold">All Reminders</h2>

        {reminders.length === 0 ? (
          <p className="text-gray-500">No payment reminders found.</p>
        ) : (
          <div className="space-y-3">
            {reminders.map(r => (
              <div key={r.id} className="rounded-lg border p-4">
                <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
                  <div>
                    <h3 className="font-semibold">
                      {r.customers?.name || "Customer"}
                    </h3>
                    <p className="text-lg font-bold">
                      ₹{Number(r.amount).toLocaleString("en-IN")}
                    </p>
                    <p className="text-sm text-gray-500">
                      Due: {formatDate(r.due_date)}
                    </p>
                    {r.note && (
                      <p className="text-sm text-gray-500">Note: {r.note}</p>
                    )}

                    <span className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-semibold ${
                      r.status === "paid" ? "bg-green-100 text-green-700" :
                      r.status === "cancelled" ? "bg-gray-100 text-gray-600" :
                      r.due_date < today ? "bg-red-100 text-red-700" :
                      r.due_date === today ? "bg-orange-100 text-orange-700" :
                      "bg-blue-100 text-blue-700"
                    }`}>
                      {r.status === "paid" ? "Paid" :
                       r.status === "cancelled" ? "Cancelled" :
                       r.due_date < today ? "Overdue" :
                       r.due_date === today ? "Due Today" : "Pending"}
                    </span>
                  </div>

                  {r.status === "pending" && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => sendWhatsApp(r)}
                        className="rounded-lg bg-green-600 px-3 py-2 text-sm font-medium text-white"
                      >
                        WhatsApp
                      </button>

                      <button
                        type="button"
                        onClick={() => sendSMS(r)}
                        className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white"
                      >
                        SMS
                      </button>

                      <button
                        type="button"
                        onClick={() => updateStatus(r.id, "paid")}
                        className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white"
                      >
                        Mark Paid
                      </button>

                      <button
                        type="button"
                        onClick={() => updateStatus(r.id, "cancelled")}
                        className="rounded-lg bg-gray-600 px-3 py-2 text-sm font-medium text-white"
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
    </main>
  );
}

