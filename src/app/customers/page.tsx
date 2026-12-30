
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

type Customer = {
  id: string;
  user_id: string;
  name: string;
  phone: string | null;
  address: string | null;
};

type Transaction = {
  id: string;
  user_id: string;
  customer_id: string;
  transaction_type: "received" | "paid";
  amount: number;
  payment_mode: string;
  description: string | null;
  transaction_date: string;
};

type CashbookEntry = {
  id: string;
  user_id: string;
  customer_id: string | null;
  entry_type: "cash_in" | "cash_out";
  amount: number;
  description: string | null;
  entry_date: string;
};

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100";

const primaryButton =
  "rounded-xl bg-[#0B1F3A] px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-[#16365d] disabled:cursor-not-allowed disabled:opacity-50";

const goldButton =
  "rounded-xl bg-[#D4AF37] px-5 py-3 font-semibold text-[#0B1F3A] shadow-sm transition hover:bg-[#c49b25]";

const cardClass =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6";

export default function CustomersPage() {
  const [userId, setUserId] = useState("");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedCustomer, setSelectedCustomer] =
    useState<Customer | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");

  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [editingId, setEditingId] = useState("");

  const [type, setType] =
    useState<"received" | "paid">("received");

  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [paymentMode, setPaymentMode] = useState("Cash");
  const [transactionDate, setTransactionDate] = useState("");

  useEffect(() => {
    setTransactionDate(new Date().toISOString().split("T")[0]);
  }, []);

  async function loadData(uid?: string) {
    const id = uid || userId;
    if (!id) return;

    const [
      customerResult,
      transactionResult,
      cashbookResult,
    ] = await Promise.all([
      supabase.from("customers").select("*")
        .eq("user_id", id).order("name"),

      supabase.from("transactions").select("*")
        .eq("user_id", id)
        .order("transaction_date", { ascending: false }),

      supabase.from("cashbook_entries")
        .select("id, user_id, customer_id, entry_type, amount, description, entry_date")
        .eq("user_id", id)
        .not("customer_id", "is", null)
        .order("entry_date", { ascending: false }),
    ]);

    if (customerResult.error) {
      setMessage(customerResult.error.message);
      return;
    }

    if (transactionResult.error) {
      setMessage(transactionResult.error.message);
      return;
    }

    if (cashbookResult.error) {
      setMessage(cashbookResult.error.message);
      return;
    }

    const cashbookTransactions: Transaction[] =
      ((cashbookResult.data || []) as CashbookEntry[])
        .filter((entry) => entry.customer_id)
        .map((entry) => ({
          id: `cashbook-${entry.id}`,
          user_id: entry.user_id,
          customer_id: entry.customer_id as string,
          transaction_type:
            entry.entry_type === "cash_in" ? "received" : "paid",
          amount: Number(entry.amount),
          payment_mode: "Cashbook",
          description: entry.description,
          transaction_date: entry.entry_date,
        }));

    const allTransactions = [
      ...((transactionResult.data || []) as Transaction[]),
      ...cashbookTransactions,
    ].sort((a, b) =>
      b.transaction_date.localeCompare(a.transaction_date)
    );

    const list = (customerResult.data || []) as Customer[];

    setCustomers(list);
    setTransactions(allTransactions);

    if (selectedCustomer) {
      const updated = list.find(
        (c) => c.id === selectedCustomer.id
      );
      setSelectedCustomer(updated || null);
    }
  }

  useEffect(() => {
    async function initialize() {
      const { data } = await supabase.auth.getUser();

      if (!data.user) {
        setMessage("Please login first.");
        setLoading(false);
        return;
      }

      setUserId(data.user.id);
      await loadData(data.user.id);
      setLoading(false);
    }

    initialize();
  }, []);

  const filteredCustomers = customers.filter((c) => {
    const details = String(c.name) + " " + String(c.phone || "");
    return details.toLowerCase().includes(search.toLowerCase());
  });

  const customerTransactions = selectedCustomer
    ? transactions.filter(
        (t) => t.customer_id === selectedCustomer.id
      )
    : [];

  const totalReceived = customerTransactions
    .filter((t) => t.transaction_type === "received")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const totalPaid = customerTransactions
    .filter((t) => t.transaction_type === "paid")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const balance = totalReceived - totalPaid;

  function resetCustomerForm() {
    setCustomerName("");
    setPhone("");
    setAddress("");
    setEditingId("");
  }

  async function saveCustomer(e: React.FormEvent) {
    e.preventDefault();

    if (!customerName.trim()) {
      setMessage("Customer name is required.");
      return;
    }

    setSaving(true);
    setMessage("");

    const customerData = {
      name: customerName.trim(),
      phone: phone.trim(),
      address: address.trim(),
    };

    const result = editingId
      ? await supabase.from("customers")
          .update(customerData)
          .eq("id", editingId)
          .eq("user_id", userId)
      : await supabase.from("customers").insert({
          ...customerData,
          user_id: userId,
        });

    if (result.error) {
      setMessage(result.error.message);
    } else {
      setMessage("Customer saved successfully!");
      resetCustomerForm();
      await loadData();
    }

    setSaving(false);
  }

  function editCustomer(customer: Customer) {
    setEditingId(customer.id);
    setCustomerName(customer.name);
    setPhone(customer.phone || "");
    setAddress(customer.address || "");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteCustomer(customer: Customer) {
    const hasTransactions = transactions.some(
      (t) => t.customer_id === customer.id
    );

    if (hasTransactions) {
      setMessage(
        "This customer has transactions. Delete is blocked to protect records."
      );
      return;
    }

    if (!window.confirm("Delete " + customer.name + "?")) return;

    const { error } = await supabase.from("customers")
      .delete()
      .eq("id", customer.id)
      .eq("user_id", userId);

    if (error) {
      setMessage(error.message);
    } else {
      if (selectedCustomer?.id === customer.id) {
        setSelectedCustomer(null);
      }
      setMessage("Customer deleted successfully!");
      await loadData();
    }
  }

  async function saveTransaction(e: React.FormEvent) {
    e.preventDefault();

    if (!selectedCustomer) {
      setMessage("Please select a customer.");
      return;
    }

    const value = Number(amount);

    if (!amount || !Number.isFinite(value) || value <= 0) {
      setMessage("Enter a valid amount.");
      return;
    }

    setSaving(true);
    setMessage("");

    const { error } = await supabase.from("transactions").insert({
      user_id: userId,
      customer_id: selectedCustomer.id,
      transaction_type: type,
      amount: value,
      payment_mode: paymentMode,
      description: description.trim(),
      transaction_date: transactionDate,
    });

    if (error) {
      setMessage(error.message);
    } else {
      setMessage("Ledger entry saved successfully!");
      setAmount("");
      setDescription("");
      await loadData();
    }

    setSaving(false);
  }

  function downloadExcel() {
    if (!selectedCustomer) return;

    const rows = customerTransactions.map((t) => ({
      Date: t.transaction_date,
      Type: t.transaction_type,
      Description: t.description || "",
      PaymentMode: t.payment_mode,
      Amount: Number(t.amount),
    }));

    const summary = [
      { Particulars: "Customer", Amount: selectedCustomer.name },
      { Particulars: "Received", Amount: totalReceived },
      { Particulars: "Paid", Amount: totalPaid },
      { Particulars: "Balance", Amount: balance },
    ];

    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(
      workbook, XLSX.utils.json_to_sheet(summary), "Summary"
    );

    XLSX.utils.book_append_sheet(
      workbook, XLSX.utils.json_to_sheet(rows), "Ledger"
    );

    XLSX.writeFile(
      workbook,
      selectedCustomer.name.replace(/\s+/g, "_") + "_Ledger.xlsx"
    );
  }

  function downloadPDF() {
    if (!selectedCustomer) return;

    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.text("KRISHNA AND MOTORS", 105, 15, { align: "center" });

    doc.setFontSize(14);
    doc.text("CUSTOMER LEDGER", 105, 24, { align: "center" });

    doc.setFontSize(10);
    doc.text("Customer: " + selectedCustomer.name, 14, 36);
    doc.text("Mobile: " + (selectedCustomer.phone || "-"), 14, 43);

    autoTable(doc, {
      startY: 50,
      head: [["Particulars", "Amount"]],
      body: [
        ["Total Received", "Rs. " + totalReceived.toFixed(2)],
        ["Total Paid", "Rs. " + totalPaid.toFixed(2)],
        ["Balance", "Rs. " + balance.toFixed(2)],
      ],
    });

    const finalY = (doc as any).lastAutoTable?.finalY || 90;

    autoTable(doc, {
      startY: finalY + 10,
      head: [["Date", "Type", "Description", "Mode", "Amount"]],
      body: customerTransactions.map((t) => [
        t.transaction_date,
        t.transaction_type,
        t.description || "-",
        t.payment_mode,
        "Rs. " + Number(t.amount).toFixed(2),
      ]),
      styles: { fontSize: 8 },
    });

    doc.save(
      selectedCustomer.name.replace(/\s+/g, "_") + "_Ledger.pdf"
    );
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#f4f6fb] text-[#0B1F3A]">
        <div className="text-center">
          <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-amber-400 border-t-transparent" />
          <p className="font-semibold">Loading Customer Management...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f4f6fb] p-4 text-slate-800 md:p-8">
      <div className="mx-auto max-w-7xl">

        <header className="mb-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0B1F3A] p-5 text-white shadow-lg md:p-7">
          <div className="flex items-center gap-4">
            <img
              src="/krishna-logo.svg"
              alt="Krishna Business Manager"
              className="h-14 w-14 rounded-xl bg-white p-1 object-contain"
            />
            <div>
              <h1 className="text-2xl font-bold md:text-3xl">
                Customer Management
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
          <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 font-medium text-[#0B1F3A]">
            {message}
          </div>
        )}

        <div className="mb-6 grid gap-5 md:grid-cols-2">

          <section className={cardClass}>
            <div className="mb-5 flex items-center gap-3">
              <div className="rounded-xl bg-amber-100 p-3 text-xl">♙</div>
              <div>
                <h2 className="text-xl font-bold text-[#0B1F3A]">
                  {editingId ? "Edit Customer" : "Add New Customer"}
                </h2>
                <p className="text-sm text-slate-500">
                  Customer contact details
                </p>
              </div>
            </div>

            <form onSubmit={saveCustomer} className="space-y-3">
              <input
                className={inputClass}
                placeholder="Customer Name *"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                required
              />

              <input
                className={inputClass}
                placeholder="Mobile Number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />

              <textarea
                className={inputClass}
                placeholder="Customer Address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                rows={3}
              />

              <div className="flex flex-wrap gap-2">
                <button type="submit" disabled={saving} className={primaryButton}>
                  {saving ? "Saving..." : editingId ? "Update Customer" : "Save Customer"}
                </button>

                {editingId && (
                  <button
                    type="button"
                    onClick={resetCustomerForm}
                    className="rounded-xl bg-slate-100 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-200"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </section>

          <section className={`${cardClass} flex flex-col justify-center`}>
            <h2 className="mb-5 text-xl font-bold text-[#0B1F3A]">
              Customer Overview
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
                <p className="text-sm font-medium text-slate-500">Total Customers</p>
                <p className="mt-2 text-3xl font-bold text-[#0B1F3A]">
                  {customers.length}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
                <p className="text-sm font-medium text-slate-500">Transactions</p>
                <p className="mt-2 text-3xl font-bold text-[#0B1F3A]">
                  {transactions.length}
                </p>
              </div>
            </div>
          </section>
        </div>

        <section className={`${cardClass} mb-6`}>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-[#0B1F3A]">Customer List</h2>
              <p className="text-sm text-slate-500">
                Search and manage your customers
              </p>
            </div>
            <span className="rounded-full bg-amber-100 px-4 py-2 text-sm font-bold text-[#0B1F3A]">
              {filteredCustomers.length} Customers
            </span>
          </div>

          <input
            className={`${inputClass} mb-5`}
            placeholder="Search customer by name or mobile..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {filteredCustomers.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-5 text-center text-slate-500">
              No customers found.
            </p>
          ) : (
            <div className="space-y-3">
              {filteredCustomers.map((customer) => {
                const received = transactions
                  .filter((t) => t.customer_id === customer.id && t.transaction_type === "received")
                  .reduce((sum, t) => sum + Number(t.amount), 0);

                const paid = transactions
                  .filter((t) => t.customer_id === customer.id && t.transaction_type === "paid")
                  .reduce((sum, t) => sum + Number(t.amount), 0);

                return (
                  <div
                    key={customer.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-amber-400 hover:shadow-md"
                  >
                    <div className="flex flex-wrap justify-between gap-4">
                      <div className="min-w-0">
                        <h3 className="text-lg font-bold text-[#0B1F3A]">
                          {customer.name}
                        </h3>
                        <p className="mt-1 text-sm text-slate-500">
                          ☎ {customer.phone || "No mobile number"}
                        </p>
                        {customer.address && (
                          <p className="mt-1 text-sm text-slate-500">
                            {customer.address}
                          </p>
                        )}
                        <p className="mt-3 font-bold text-[#0B1F3A]">
                          Balance: ₹{(received - paid).toFixed(2)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button onClick={() => setSelectedCustomer(customer)} className={primaryButton}>
                          View Ledger
                        </button>
                        <button onClick={() => editCustomer(customer)} className={goldButton}>
                          Edit
                        </button>
                        <button
                          onClick={() => deleteCustomer(customer)}
                          className="rounded-xl bg-red-50 px-4 py-3 font-semibold text-red-700 hover:bg-red-100"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {selectedCustomer && (
          <>
            <section className={`${cardClass} mb-6`}>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-amber-600">CUSTOMER LEDGER</p>
                  <h2 className="text-xl font-bold text-[#0B1F3A]">
                    {selectedCustomer.name}
                  </h2>
                  <p className="text-sm text-slate-500">
                    {selectedCustomer.phone || ""}
                  </p>
                </div>

                <button
                  onClick={() => setSelectedCustomer(null)}
                  className="rounded-xl bg-slate-100 px-4 py-3 font-semibold text-slate-700 hover:bg-slate-200"
                >
                  Close Ledger
                </button>
              </div>

              <div className="mb-5 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-green-200 bg-green-50 p-4">
                  <p className="text-sm text-green-700">Total Received</p>
                  <p className="mt-2 text-xl font-bold text-green-800">
                    ₹{totalReceived.toFixed(2)}
                  </p>
                </div>

                <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                  <p className="text-sm text-red-700">Total Paid</p>
                  <p className="mt-2 text-xl font-bold text-red-800">
                    ₹{totalPaid.toFixed(2)}
                  </p>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-sm text-[#0B1F3A]">Net Balance</p>
                  <p className="mt-2 text-xl font-bold text-[#0B1F3A]">
                    ₹{balance.toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="mb-6 flex flex-wrap gap-3">
                <button onClick={downloadPDF} className="rounded-xl bg-red-700 px-4 py-3 font-semibold text-white hover:bg-red-800">
                  Download PDF
                </button>
                <button onClick={downloadExcel} className={primaryButton}>
                  Export Excel
                </button>
              </div>

              <div className="mb-4 border-b border-amber-200 pb-3">
                <h3 className="text-lg font-bold text-[#0B1F3A]">
                  Add Ledger Entry
                </h3>
              </div>

              <form onSubmit={saveTransaction} className="grid gap-3 md:grid-cols-2">
                <select className={inputClass} value={type} onChange={(e) => setType(e.target.value as "received" | "paid")}>
                  <option value="received">Money Received (Jama)</option>
                  <option value="paid">Money Paid (Bhugtan)</option>
                </select>

                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  className={inputClass}
                  placeholder="Amount ₹"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />

                <select className={inputClass} value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}>
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Bank">Bank Transfer</option>
                  <option value="Cheque">Cheque</option>
                </select>

                <input
                  type="date"
                  className={inputClass}
                  value={transactionDate}
                  onChange={(e) => setTransactionDate(e.target.value)}
                  required
                />

                <input
                  className={`${inputClass} md:col-span-2`}
                  placeholder="Description / Remarks"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />

                <button type="submit" disabled={saving} className={`${primaryButton} md:col-span-2`}>
                  {saving ? "Saving..." : "Save Ledger Entry"}
                </button>
              </form>
            </section>

            <section className={cardClass}>
              <h2 className="mb-4 text-xl font-bold text-[#0B1F3A]">
                Transaction History
              </h2>

              {customerTransactions.length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-5 text-center text-slate-500">
                  No transactions found.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-[650px] text-left text-sm">
                    <thead className="bg-[#0B1F3A] text-white">
                      <tr>
                        <th className="p-3">Date</th>
                        <th className="p-3">Type</th>
                        <th className="p-3">Description</th>
                        <th className="p-3">Mode</th>
                        <th className="p-3 text-right">Amount</th>
                      </tr>
                    </thead>

                    <tbody>
                      {customerTransactions.map((t) => (
                        <tr key={t.id} className="border-b border-slate-100 hover:bg-amber-50/50">
                          <td className="p-3">{t.transaction_date}</td>
                          <td className="p-3">
                            <span className={`rounded-full px-3 py-1 text-xs font-bold ${
                              t.transaction_type === "received"
                                ? "bg-green-100 text-green-800"
                                : "bg-red-100 text-red-800"
                            }`}>
                              {t.transaction_type === "received" ? "Received" : "Paid"}
                            </span>
                          </td>
                          <td className="p-3">{t.description || "-"}</td>
                          <td className="p-3">{t.payment_mode}</td>
                          <td className="p-3 text-right font-bold text-[#0B1F3A]">
                            ₹{Number(t.amount).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
