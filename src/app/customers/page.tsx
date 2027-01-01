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
  category: string | null;
};

type BusinessProfile = {
  business_name: string | null;
  owner_name: string | null;
  mobile_number: string | null;
  business_address: string | null;
  logo_url: string | null;
};

type CashbookEntry = {
  id: string;
  user_id: string;
  customer_id: string | null;
  entry_type: "cash_in" | "cash_out";
  amount: number;
  description: string | null;
  entry_date: string;
  category: string | null;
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
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile | null>(null);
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
  const [category, setCategory] = useState("Customer Payment");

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
        .select("id, user_id, customer_id, entry_type, amount, description, entry_date, category")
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
          category: entry.category,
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

      const { data: profileData } = await supabase
        .from("business_profiles")
        .select("business_name, owner_name, mobile_number, business_address, logo_url")
        .eq("user_id", data.user.id)
        .maybeSingle();

      setBusinessProfile((profileData as BusinessProfile | null) || null);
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
      category,
    });

    if (error) {
      setMessage(error.message);
    } else {
      setMessage("Ledger entry saved successfully!");
      setAmount("");
      setDescription("");
      setCategory(type === "received" ? "Customer Payment" : "Other Expense");
      await loadData();
    }

    setSaving(false);
  }

  function downloadExcel() {
    if (!selectedCustomer) return;

    const rows = customerTransactions.map((t) => ({
      Date: t.transaction_date,
      Type: t.transaction_type,
      Category: t.category || "Uncategorized",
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

  async function getImageData(url: string): Promise<string | null> {
    try {
      const response = await fetch(url);
      if (!response.ok) return null;
      const blob = await response.blob();
      return await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : null);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      });
    } catch {
      return null;
    }
  }

  async function createLedgerPDF() {
    if (!selectedCustomer) return null;

    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const businessName = businessProfile?.business_name?.trim() || "KRISHNA AND MOTORS";
    const logoData = businessProfile?.logo_url ? await getImageData(businessProfile.logo_url) : null;

    // Professional business header
    doc.setFillColor(11, 31, 58);
    doc.rect(0, 0, pageWidth, 39, "F");
    if (logoData) {
      try {
        const format = logoData.startsWith("data:image/png") ? "PNG" : "JPEG";
        doc.addImage(logoData, format, 14, 7, 24, 24, undefined, "FAST");
      } catch {
        // Continue generating the statement if the uploaded logo cannot be embedded.
      }
    }
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(17);
    doc.text(businessName, logoData ? 43 : 14, 16);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    if (businessProfile?.owner_name) doc.text("Owner: " + businessProfile.owner_name, logoData ? 43 : 14, 23);
    if (businessProfile?.mobile_number) doc.text("Phone: " + businessProfile.mobile_number, logoData ? 43 : 14, 29);
    if (businessProfile?.business_address) {
      const addressLines = doc.splitTextToSize(businessProfile.business_address, pageWidth - 28);
      doc.text(addressLines.slice(0, 2), 14, 35);
    }

    doc.setTextColor(11, 31, 58);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text("CUSTOMER LEDGER STATEMENT", pageWidth / 2, 49, { align: "center" });

    const generatedOn = new Date().toLocaleDateString("en-IN");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("Statement Date: " + generatedOn, pageWidth - 14, 56, { align: "right" });

    autoTable(doc, {
      startY: 61,
      theme: "grid",
      head: [["CUSTOMER DETAILS", ""]],
      body: [
        ["Customer Name", selectedCustomer.name],
        ["Mobile Number", selectedCustomer.phone || "-"],
        ["Address", selectedCustomer.address || "-"],
      ],
      headStyles: { fillColor: [11, 31, 58], textColor: 255, fontStyle: "bold" },
      styles: { fontSize: 9, cellPadding: 3 },
      columnStyles: { 0: { fontStyle: "bold", cellWidth: 48 } },
    });

    const summaryY = ((doc as any).lastAutoTable?.finalY || 95) + 7;
    autoTable(doc, {
      startY: summaryY,
      theme: "grid",
      head: [["TOTAL RECEIVED", "TOTAL PAID", "NET BALANCE"]],
      body: [[
        "Rs. " + totalReceived.toFixed(2),
        "Rs. " + totalPaid.toFixed(2),
        "Rs. " + balance.toFixed(2),
      ]],
      headStyles: { fillColor: [11, 31, 58], textColor: 255, halign: "center", fontSize: 8 },
      bodyStyles: { halign: "center", fontStyle: "bold", fontSize: 10, cellPadding: 4 },
      columnStyles: {
        0: { textColor: [22, 128, 75] },
        1: { textColor: [185, 28, 28] },
        2: { textColor: [11, 31, 58] },
      },
    });

    const ledgerRows = [...customerTransactions]
      .sort((a, b) => a.transaction_date.localeCompare(b.transaction_date))
      .map((t) => [
        t.transaction_date,
        t.transaction_type === "received" ? "Received" : "Paid",
        t.category || "Uncategorized",
        t.description || "-",
        t.payment_mode || "-",
        "Rs. " + Number(t.amount).toFixed(2),
      ]);

    const ledgerStartY = ((doc as any).lastAutoTable?.finalY || summaryY + 25) + 8;
    autoTable(doc, {
      startY: ledgerStartY,
      head: [["Date", "Type", "Category", "Description", "Payment Mode", "Amount"]],
      body: ledgerRows.length ? ledgerRows : [["-", "-", "-", "No transactions", "-", "Rs. 0.00"]],
      theme: "striped",
      headStyles: { fillColor: [11, 31, 58], textColor: 255, fontSize: 8 },
      styles: { fontSize: 8, cellPadding: 3, overflow: "linebreak" },
      columnStyles: {
        0: { cellWidth: 25 },
        1: { cellWidth: 25 },
        2: { cellWidth: 27 },
        3: { cellWidth: "auto" },
        4: { cellWidth: 25 },
        5: { cellWidth: 25, halign: "right" },
      },
      didDrawPage: () => {
        const pageHeight = doc.internal.pageSize.getHeight();
        doc.setDrawColor(212, 175, 55);
        doc.line(14, pageHeight - 15, pageWidth - 14, pageHeight - 15);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text("Generated by KRISHNA BUSINESS MANAGER", 14, pageHeight - 9);
        doc.text("Page " + doc.getCurrentPageInfo().pageNumber, pageWidth - 14, pageHeight - 9, { align: "right" });
      },
    });

    return doc;
  }

  async function downloadPDF() {
    if (!selectedCustomer) return;
    setMessage("Preparing customer statement...");
    const doc = await createLedgerPDF();
    if (!doc) return;
    doc.save(selectedCustomer.name.replace(/[^a-z0-9]/gi, "_") + "_Ledger_Statement.pdf");
    setMessage("Professional customer statement downloaded successfully!");
  }

  async function sharePDF() {
    if (!selectedCustomer) return;
    setMessage("Preparing PDF for sharing...");
    const doc = await createLedgerPDF();
    if (!doc) return;

    const fileName = selectedCustomer.name.replace(/[^a-z0-9]/gi, "_") + "_Ledger_Statement.pdf";
    const blob = doc.output("blob");
    const file = new File([blob], fileName, { type: "application/pdf" });

    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          title: "Customer Ledger - " + selectedCustomer.name,
          text: "Customer ledger statement from " + (businessProfile?.business_name || "KRISHNA AND MOTORS"),
          files: [file],
        });
        setMessage("Share window opened successfully.");
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          setMessage("Sharing cancelled.");
          return;
        }
      }
    }

    doc.save(fileName);
    const phoneNumber = (selectedCustomer.phone || "").replace(/\D/g, "");
    const text = encodeURIComponent("Namaste " + selectedCustomer.name + ", your ledger statement from " + (businessProfile?.business_name || "KRISHNA AND MOTORS") + " is attached. Please find the PDF downloaded on your device.");
    window.open(phoneNumber ? "https://wa.me/91" + phoneNumber.replace(/^91/, "") + "?text=" + text : "https://wa.me/?text=" + text, "_blank");
    setMessage("PDF downloaded. WhatsApp opened; please attach the downloaded PDF before sending.");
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
                <button onClick={sharePDF} className="rounded-xl bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800">
                  Share PDF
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
                <select className={inputClass} value={type} onChange={(e) => { const nextType = e.target.value as "received" | "paid"; setType(nextType); setCategory(nextType === "received" ? "Customer Payment" : "Other Expense"); }}>
                  <option value="received">Money Received (Jama)</option>
                  <option value="paid">Money Paid (Bhugtan)</option>
                </select>

                <select
                  className={inputClass}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {type === "received" ? (
                    <>
                      <option value="Sales">Sales</option>
                      <option value="Customer Payment">Customer Payment</option>
                      <option value="Other Income">Other Income</option>
                    </>
                  ) : (
                    <>
                      <option value="Rent">Rent</option>
                      <option value="Salary">Salary</option>
                      <option value="Fuel">Fuel</option>
                      <option value="Maintenance">Maintenance</option>
                      <option value="Electricity">Electricity</option>
                      <option value="Purchase">Purchase</option>
                      <option value="Other Expense">Other Expense</option>
                    </>
                  )}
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
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="bg-[#0B1F3A] text-white">
                      <tr>
                        <th className="p-3">Date</th>
                        <th className="p-3">Type</th>
                        <th className="p-3">Category</th>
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
                          <td className="p-3">{t.category || "Uncategorized"}</td>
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
