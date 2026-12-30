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
      supabase
        .from("customers")
        .select("*")
        .eq("user_id", id)
        .order("name"),

      supabase
        .from("transactions")
        .select("*")
        .eq("user_id", id)
        .order("transaction_date", { ascending: false }),

      supabase
        .from("cashbook_entries")
        .select(
          "id, user_id, customer_id, entry_type, amount, description, entry_date"
        )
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

    const cashbookTransactions: Transaction[] = (
      (cashbookResult.data || []) as CashbookEntry[]
    )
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

    const manualTransactions =
      (transactionResult.data || []) as Transaction[];

    const allTransactions = [
      ...manualTransactions,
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
    const details =
      String(c.name) + " " + String(c.phone || "");

    return details
      .toLowerCase()
      .includes(search.toLowerCase());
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
      ? await supabase
          .from("customers")
          .update(customerData)
          .eq("id", editingId)
          .eq("user_id", userId)
      : await supabase
          .from("customers")
          .insert({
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

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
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

    if (!window.confirm("Delete " + customer.name + "?")) {
      return;
    }

    const { error } = await supabase
      .from("customers")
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

    const { error } = await supabase
      .from("transactions")
      .insert({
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
      workbook,
      XLSX.utils.json_to_sheet(summary),
      "Summary"
    );

    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(rows),
      "Ledger"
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
    doc.text("KRISHNA AND MOTORS", 105, 15, {
      align: "center",
    });

    doc.setFontSize(14);
    doc.text("CUSTOMER LEDGER", 105, 24, {
      align: "center",
    });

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

    const finalY =
      (doc as any).lastAutoTable?.finalY || 90;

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
      <main className="min-h-screen flex items-center justify-center">
        Loading Customer Management...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-100 p-4 md:p-8 text-gray-800">
      <div className="max-w-7xl mx-auto">
        <header className="flex flex-wrap justify-between items-center gap-3 mb-6">
          <div>
            <h1 className="text-3xl font-bold">
              Customer Management
            </h1>
            <p className="text-gray-500">
              KRISHNA BUSINESS MANAGER
            </p>
          </div>

          <a
            href="/"
            className="bg-gray-800 text-white px-5 py-2 rounded-lg"
          >
            Back to Cashbook
          </a>
        </header>

        {message && (
          <div className="bg-blue-100 text-blue-800 p-3 rounded-lg mb-5">
            {message}
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-5 mb-6">
          <section className="bg-white p-5 rounded-xl shadow">
            <h2 className="text-xl font-bold mb-4">
              {editingId ? "Edit Customer" : "Add New Customer"}
            </h2>

            <form onSubmit={saveCustomer} className="space-y-3">
              <input
                className="w-full border p-3 rounded-lg"
                placeholder="Customer Name *"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                required
              />

              <input
                className="w-full border p-3 rounded-lg"
                placeholder="Mobile Number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />

              <textarea
                className="w-full border p-3 rounded-lg"
                placeholder="Customer Address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-blue-600 text-white px-5 py-3 rounded-lg"
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Update Customer"
                      : "Save Customer"}
                </button>

                {editingId && (
                  <button
                    type="button"
                    onClick={resetCustomerForm}
                    className="bg-gray-200 px-5 py-3 rounded-lg"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </section>

          <section className="bg-white p-5 rounded-xl shadow">
            <h2 className="text-xl font-bold mb-4">
              Customer Overview
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-blue-50 p-4 rounded-lg">
                <p className="text-sm text-gray-500">
                  Total Customers
                </p>
                <p className="text-2xl font-bold">
                  {customers.length}
                </p>
              </div>

              <div className="bg-green-50 p-4 rounded-lg">
                <p className="text-sm text-gray-500">
                  Transactions
                </p>
                <p className="text-2xl font-bold">
                  {transactions.length}
                </p>
              </div>
            </div>
          </section>
        </div>

        <section className="bg-white p-5 rounded-xl shadow mb-6">
          <h2 className="text-xl font-bold mb-4">
            Customer List
          </h2>

          <input
            className="w-full border p-3 rounded-lg mb-4"
            placeholder="Search customer by name or mobile..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {filteredCustomers.length === 0 ? (
            <p className="text-gray-500">No customers found.</p>
          ) : (
            <div className="space-y-3">
              {filteredCustomers.map((customer) => {
                const received = transactions
                  .filter(
                    (t) =>
                      t.customer_id === customer.id &&
                      t.transaction_type === "received"
                  )
                  .reduce((sum, t) => sum + Number(t.amount), 0);

                const paid = transactions
                  .filter(
                    (t) =>
                      t.customer_id === customer.id &&
                      t.transaction_type === "paid"
                  )
                  .reduce((sum, t) => sum + Number(t.amount), 0);

                return (
                  <div
                    key={customer.id}
                    className="border rounded-lg p-4"
                  >
                    <div className="flex flex-wrap justify-between gap-3">
                      <div>
                        <h3 className="font-bold text-lg">
                          {customer.name}
                        </h3>

                        <p className="text-sm text-gray-500">
                          {customer.phone || "No mobile number"}
                        </p>

                        <p className="text-sm text-gray-500">
                          {customer.address || ""}
                        </p>

                        <p className="mt-2 font-semibold">
                          Balance: ₹
                          {(received - paid).toFixed(2)}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2 items-center">
                        <button
                          onClick={() => setSelectedCustomer(customer)}
                          className="bg-blue-600 text-white px-3 py-2 rounded-lg"
                        >
                          View Ledger
                        </button>

                        <button
                          onClick={() => editCustomer(customer)}
                          className="bg-yellow-500 text-white px-3 py-2 rounded-lg"
                        >
                          Edit
                        </button>

                        <button
                          onClick={() => deleteCustomer(customer)}
                          className="bg-red-600 text-white px-3 py-2 rounded-lg"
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
            <section className="bg-white p-5 rounded-xl shadow mb-6">
              <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
                <div>
                  <h2 className="text-xl font-bold">
                    Ledger: {selectedCustomer.name}
                  </h2>
                  <p className="text-gray-500">
                    {selectedCustomer.phone || ""}
                  </p>
                </div>

                <button
                  onClick={() => setSelectedCustomer(null)}
                  className="bg-gray-200 px-4 py-2 rounded-lg"
                >
                  Close Ledger
                </button>
              </div>

              <div className="grid sm:grid-cols-3 gap-3 mb-5">
                <div className="bg-green-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-500">
                    Total Received
                  </p>
                  <p className="text-xl font-bold text-green-700">
                    ₹{totalReceived.toFixed(2)}
                  </p>
                </div>

                <div className="bg-red-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-500">
                    Total Paid
                  </p>
                  <p className="text-xl font-bold text-red-700">
                    ₹{totalPaid.toFixed(2)}
                  </p>
                </div>

                <div className="bg-blue-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-500">
                    Net Balance
                  </p>
                  <p className="text-xl font-bold text-blue-700">
                    ₹{balance.toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 mb-6">
                <button
                  onClick={downloadPDF}
                  className="bg-red-600 text-white px-4 py-2 rounded-lg"
                >
                  Download PDF
                </button>

                <button
                  onClick={downloadExcel}
                  className="bg-green-700 text-white px-4 py-2 rounded-lg"
                >
                  Export Excel
                </button>
              </div>

              <h3 className="font-bold text-lg mb-3">
                Add Ledger Entry
              </h3>

              <form
                onSubmit={saveTransaction}
                className="grid md:grid-cols-2 gap-3"
              >
                <select
                  className="border p-3 rounded-lg"
                  value={type}
                  onChange={(e) =>
                    setType(e.target.value as "received" | "paid")
                  }
                >
                  <option value="received">
                    Money Received (Jama)
                  </option>
                  <option value="paid">
                    Money Paid (Bhugtan)
                  </option>
                </select>

                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  className="border p-3 rounded-lg"
                  placeholder="Amount ₹"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />

                <select
                  className="border p-3 rounded-lg"
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Bank">Bank Transfer</option>
                  <option value="Cheque">Cheque</option>
                </select>

                <input
                  type="date"
                  className="border p-3 rounded-lg"
                  value={transactionDate}
                  onChange={(e) => setTransactionDate(e.target.value)}
                  required
                />

                <input
                  className="border p-3 rounded-lg md:col-span-2"
                  placeholder="Description / Remarks"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />

                <button
                  type="submit"
                  disabled={saving}
                  className="bg-blue-600 text-white p-3 rounded-lg md:col-span-2"
                >
                  {saving ? "Saving..." : "Save Ledger Entry"}
                </button>
              </form>
            </section>

            <section className="bg-white p-5 rounded-xl shadow">
              <h2 className="text-xl font-bold mb-4">
                Transaction History
              </h2>

              {customerTransactions.length === 0 ? (
                <p className="text-gray-500">
                  No transactions found.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-gray-100">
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
                        <tr key={t.id} className="border-b">
                          <td className="p-3">
                            {t.transaction_date}
                          </td>

                          <td className="p-3">
                            {t.transaction_type === "received"
                              ? "Received"
                              : "Paid"}
                          </td>

                          <td className="p-3">
                            {t.description || "-"}
                          </td>

                          <td className="p-3">
                            {t.payment_mode}
                          </td>

                          <td className="p-3 text-right font-semibold">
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