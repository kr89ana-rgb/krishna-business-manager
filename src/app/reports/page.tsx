"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

type Customer = {
  id: string;
  name: string;
};

type Transaction = {
  id: string;
  customer_id: string;
  transaction_type: "received" | "paid";
  amount: number;
  payment_mode: string | null;
  description: string | null;
  transaction_date: string;
  category: string | null;
};

function getToday() {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000)
    .toISOString()
    .split("T")[0];
}

function formatDate(date: string) {
  if (!date) return "-";
  return new Date(date + "T00:00:00").toLocaleDateString("en-IN");
}

function money(amount: number) {
  return "\u20B9" + amount.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });
}

const cardClass =
  "bg-white border border-slate-200 rounded-2xl shadow-sm p-5";

const inputClass =
  "w-full border border-slate-200 rounded-xl p-3 text-sm outline-none focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37] bg-white";

const buttonClass =
  "px-4 py-2.5 rounded-xl text-sm font-semibold transition hover:opacity-90";

export default function ReportsPage() {
  const today = getToday();

  const [startDate, setStartDate] = useState(today.slice(0, 8) + "01");
  const [endDate, setEndDate] = useState(today);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadReports();

    // Refresh when the user returns to the Reports page, and periodically
    // while it remains open so newly added entries appear automatically.
    const refreshOnFocus = () => loadReports();
    const refreshOnVisible = () => {
      if (document.visibilityState === "visible") loadReports();
    };

    window.addEventListener("focus", refreshOnFocus);
    document.addEventListener("visibilitychange", refreshOnVisible);
    const refreshInterval = window.setInterval(() => loadReports(), 15000);

    return () => {
      window.removeEventListener("focus", refreshOnFocus);
      document.removeEventListener("visibilitychange", refreshOnVisible);
      window.clearInterval(refreshInterval);
    };
  }, []);

  async function loadReports() {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError("Please login first.");
        return;
      }

      const [customerResult, transactionResult, cashbookResult] =
        await Promise.all([
          supabase
            .from("customers")
            .select("id, name")
            .eq("user_id", user.id)
            .order("name"),

          supabase
            .from("transactions")
            .select(
              "id, customer_id, transaction_type, amount, payment_mode, description, transaction_date, category"
            )
            .eq("user_id", user.id)
            .order("transaction_date", { ascending: false }),

          supabase
            .from("cashbook_entries")
            .select("id, customer_id, entry_type, amount, description, entry_date, category")
            .eq("user_id", user.id)
            .order("entry_date", { ascending: false }),
        ]);

      if (customerResult.error) throw customerResult.error;
      if (transactionResult.error) throw transactionResult.error;
      if (cashbookResult.error) throw cashbookResult.error;

      const ledgerTransactions: Transaction[] = (transactionResult.data || []).map(
        (item) => ({ ...item, customer_id: item.customer_id || "" })
      );

      // Cashbook entries are also included in reports. Entries linked to a
      // customer appear in that customer's report; unlinked entries remain
      // visible in the overall and daily business reports.
      const cashbookTransactions: Transaction[] = (cashbookResult.data || []).map(
        (item) => ({
          id: `cashbook-${item.id}`,
          customer_id: item.customer_id || "",
          transaction_type: item.entry_type === "cash_in" ? "received" : "paid",
          amount: Number(item.amount),
          payment_mode: null,
          description: item.description || "Cashbook entry",
          transaction_date: item.entry_date,
          category: item.category || null,
        })
      );

      setCustomers(customerResult.data || []);
      setTransactions([...ledgerTransactions, ...cashbookTransactions]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load reports."
      );
    } finally {
      setLoading(false);
    }
  }

  const customerName = (id: string) =>
    customers.find((customer) => customer.id === id)?.name || "Unknown";

  const filteredTransactions = useMemo(() => {
    return transactions.filter(
      (item) =>
        (!startDate || item.transaction_date >= startDate) &&
        (!endDate || item.transaction_date <= endDate)
    );
  }, [transactions, startDate, endDate]);

  const totalReceived = filteredTransactions
    .filter((item) => item.transaction_type === "received")
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const totalPaid = filteredTransactions
    .filter((item) => item.transaction_type === "paid")
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const netAmount = totalReceived - totalPaid;

  const customerReport = useMemo(() => {
    return customers
      .map((customer) => {
        const entries = filteredTransactions.filter(
          (item) => item.customer_id === customer.id
        );

        const received = entries
          .filter((item) => item.transaction_type === "received")
          .reduce((sum, item) => sum + Number(item.amount), 0);

        const paid = entries
          .filter((item) => item.transaction_type === "paid")
          .reduce((sum, item) => sum + Number(item.amount), 0);

        return {
          name: customer.name,
          received,
          paid,
          balance: received - paid,
        };
      })
      .filter((item) => item.received > 0 || item.paid > 0);
  }, [customers, filteredTransactions]);

  const categoryReport = useMemo(() => {
    const grouped: Record<string, { type: "received" | "paid"; category: string; total: number; count: number }> = {};

    filteredTransactions.forEach((item) => {
      const category = item.category?.trim() || "Uncategorized";
      const key = `${item.transaction_type}::${category}`;
      if (!grouped[key]) {
        grouped[key] = { type: item.transaction_type, category, total: 0, count: 0 };
      }
      grouped[key].total += Number(item.amount);
      grouped[key].count += 1;
    });

    return Object.values(grouped).sort((a, b) =>
      a.type.localeCompare(b.type) || a.category.localeCompare(b.category)
    );
  }, [filteredTransactions]);

  const categoryIncome = categoryReport
    .filter((item) => item.type === "received")
    .reduce((sum, item) => sum + item.total, 0);
  const categoryExpense = categoryReport
    .filter((item) => item.type === "paid")
    .reduce((sum, item) => sum + item.total, 0);

  const dailyReport = useMemo(() => {
    const grouped: Record<string, { received: number; paid: number }> = {};

    filteredTransactions.forEach((item) => {
      const date = item.transaction_date;

      if (!grouped[date]) {
        grouped[date] = { received: 0, paid: 0 };
      }

      if (item.transaction_type === "received") {
        grouped[date].received += Number(item.amount);
      } else {
        grouped[date].paid += Number(item.amount);
      }
    });

    return Object.entries(grouped)
      .map(([date, values]) => ({ date, ...values }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredTransactions]);

  function downloadExcel() {
    const transactionRows = filteredTransactions.map((item) => ({
      Date: formatDate(item.transaction_date),
      Customer: customerName(item.customer_id),
      Type: item.transaction_type,
      Category: item.category || "Uncategorized",
      Amount: Number(item.amount),
      "Payment Mode": item.payment_mode || "",
      Description: item.description || "",
    }));

    const customerRows = customerReport.map((item) => ({
      Customer: item.name,
      Received: item.received,
      Paid: item.paid,
      Balance: item.balance,
    }));

    const categoryRows = categoryReport.map((item) => ({
      Type: item.type === "received" ? "Income" : "Expense",
      Category: item.category,
      Transactions: item.count,
      Total: item.total,
    }));

    const dailyRows = dailyReport.map((item) => ({
      Date: formatDate(item.date),
      Received: item.received,
      Paid: item.paid,
      Balance: item.received - item.paid,
    }));

    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(transactionRows),
      "Transactions"
    );

    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(customerRows),
      "Customer Report"
    );

    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(categoryRows),
      "Category Report"
    );

    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(dailyRows),
      "Daily Report"
    );

    XLSX.writeFile(workbook, "Krishna_Business_Report.xlsx");
  }

  function downloadPDF() {
    const doc = new jsPDF();

    doc.setFillColor(11, 31, 58);
    doc.rect(0, 0, 210, 32, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text("KRISHNA BUSINESS MANAGER", 14, 15);

    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.text("Business Transaction Report", 14, 24);

    doc.setTextColor(40, 40, 40);
    doc.setFontSize(10);
    doc.text(
      `Period: ${formatDate(startDate)} to ${formatDate(endDate)}`,
      14,
      42
    );

    doc.text(`Total Received: ${money(totalReceived)}`, 14, 51);
    doc.text(`Total Paid: ${money(totalPaid)}`, 14, 58);
    doc.text(`Net Amount: ${money(netAmount)}`, 14, 65);

    autoTable(doc, {
      startY: 73,
      head: [["Date", "Customer", "Type", "Category", "Amount"]],
      body: filteredTransactions.map((item) => [
        formatDate(item.transaction_date),
        customerName(item.customer_id),
        item.transaction_type,
        item.category || "Uncategorized",
        money(Number(item.amount)),
      ]),
      headStyles: {
        fillColor: [11, 31, 58],
        textColor: [255, 255, 255],
      },
      alternateRowStyles: {
        fillColor: [245, 247, 250],
      },
      styles: {
        fontSize: 8,
        cellPadding: 3,
      },
    });

    autoTable(doc, {
      startY: (doc as any).lastAutoTable?.finalY + 10 || 85,
      head: [["Income / Expense", "Category", "Transactions", "Total"]],
      body: categoryReport.map((item) => [
        item.type === "received" ? "Income" : "Expense",
        item.category,
        String(item.count),
        money(item.total),
      ]),
      headStyles: { fillColor: [11, 31, 58], textColor: [255, 255, 255] },
      styles: { fontSize: 8, cellPadding: 3 },
    });

    doc.save("Krishna_Business_Report.pdf");
  }

  return (
    <div className="min-h-screen bg-[#f4f6fb] p-4 md:p-7 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img
            src="/krishna-logo.svg"
            alt="Krishna Business Manager"
            className="w-12 h-12 object-contain"
          />
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-[#0B1F3A]">
              Business Reports
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Business transactions aur customer reports
            </p>
          </div>
        </div>

        <button
          onClick={loadReports}
          disabled={loading}
          className={`${buttonClass} bg-[#0B1F3A] text-white`}
        >
         {loading ? "Refreshing..." : "\u21BB Refresh Reports"}
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl">
          {error}
        </div>
      )}

      {/* Date Filter */}
      <div className={cardClass}>
        <div className="flex items-center gap-2 mb-4">
          <span className="text-xl">{"\uD83D\uDCC5"}</span>
          <h2 className="text-lg font-bold text-[#0B1F3A]">
            Report Date Filter
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-600 mb-2">
              From Date
            </label>
            <input
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(e) => setStartDate(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-600 mb-2">
              To Date
            </label>
            <input
              type="date"
              value={endDate === "9999-12-31" ? "" : endDate}
              min={startDate || undefined}
              onChange={(e) => setEndDate(e.target.value || "9999-12-31")}
              className={inputClass}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mt-4">
          <button
            onClick={() => {
              setStartDate(today.slice(0, 8) + "01");
              setEndDate(today);
            }}
            className={`${buttonClass} border border-[#D4AF37] text-[#0B1F3A]`}
          >
            This Month
          </button>

          <button
            onClick={() => {
              setStartDate(today);
              setEndDate(today);
            }}
            className={`${buttonClass} border border-[#D4AF37] text-[#0B1F3A]`}
          >
            Today
          </button>

          <button
            onClick={() => {
              setStartDate("");
              setEndDate("9999-12-31");
            }}
            className={`${buttonClass} bg-[#0B1F3A] text-white`}
          >
            All Time
          </button>
        </div>
      </div>

      {loading ? (
        <div className={`${cardClass} text-center py-12`}>
          <div className="text-3xl mb-3">{"\u23F3"}</div>
          <p className="text-slate-500 font-medium">Loading reports...</p>
        </div>
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            <div className="bg-white border-l-4 border-green-500 rounded-2xl shadow-sm p-5">
              <p className="text-sm font-semibold text-slate-500">
                Total Received
              </p>
              <h2 className="text-2xl font-extrabold text-green-600 mt-3">
                {money(totalReceived)}
              </h2>
              <p className="text-xs text-slate-400 mt-2">
                Total incoming payments
              </p>
            </div>

            <div className="bg-white border-l-4 border-red-500 rounded-2xl shadow-sm p-5">
              <p className="text-sm font-semibold text-slate-500">
                Total Paid
              </p>
              <h2 className="text-2xl font-extrabold text-red-600 mt-3">
                {money(totalPaid)}
              </h2>
              <p className="text-xs text-slate-400 mt-2">
                Total outgoing payments
              </p>
            </div>

            <div className="bg-white border-l-4 border-[#D4AF37] rounded-2xl shadow-sm p-5">
              <p className="text-sm font-semibold text-slate-500">
                Net Received / Paid Difference
              </p>
              <h2 className="text-2xl font-extrabold text-[#0B1F3A] mt-3">
                {money(netAmount)}
              </h2>
              <p className="text-xs text-slate-400 mt-2">
                Received minus paid
              </p>
            </div>
          </div>

          {/* Export Buttons */}
          <div className={`${cardClass} flex flex-wrap items-center justify-between gap-4`}>
            <div>
              <h2 className="font-bold text-[#0B1F3A] text-lg">
                Download Business Report
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Apni report PDF ya Excel format mein save karein.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={downloadPDF}
                className={`${buttonClass} bg-[#0B1F3A] text-white`}
              >
               {"\u2193"} Download PDF
              </button>

              <button
                onClick={downloadExcel}
                className={`${buttonClass} bg-[#D4AF37] text-[#0B1F3A]`}
              >
                {"\u2193"} Export Excel
              </button>
            </div>
          </div>

          {/* Category-wise Income & Expense Report */}
          <div className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-lg font-bold text-[#0B1F3A]">
                  Category-wise Income & Expense
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Selected date range ke hisaab se category-wise total
                </p>
              </div>
             <span className="text-2xl">{"\uD83D\uDCC2"}</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
           </div>


              <div className="rounded-xl border border-green-200 bg-green-50 p-4">
                <p className="text-sm font-semibold text-green-700">Category-wise Income</p>
                <p className="text-xl font-extrabold text-green-700 mt-1">{money(categoryIncome)}</p>
              </div>
              <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                <p className="text-sm font-semibold text-red-700">Category-wise Expense</p>
                <p className="text-xl font-extrabold text-red-700 mt-1">{money(categoryExpense)}</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#0B1F3A] text-white">
                  <tr>
                    <th className="p-3 rounded-tl-lg">Type</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Entries</th>
                    <th className="p-3 rounded-tr-lg">Total Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {categoryReport.map((item) => (
                    <tr key={`${item.type}-${item.category}`} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className={`p-3 font-semibold ${item.type === "received" ? "text-green-700" : "text-red-600"}`}>
                        {item.type === "received" ? "Income" : "Expense"}
                      </td>
                      <td className="p-3 font-medium text-slate-700">{item.category}</td>
                      <td className="p-3 text-slate-600">{item.count}</td>
                      <td className="p-3 font-bold text-[#0B1F3A]">{money(item.total)}</td>
                    </tr>
                  ))}
                  {categoryReport.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-8 text-center text-slate-500">
                        No categorized transactions found for this period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-500 mt-3">
              Old entries without a category are shown as Uncategorized.
            </p>
          </div>

          {/* Daily Report */}
          <div className={cardClass}>
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-lg font-bold text-[#0B1F3A]">
                  Daily Report
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Date-wise received aur paid details
                </p>
              </div>
             <span className="text-2xl">{"\uD83D\uDCCA"}</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#0B1F3A] text-white">
                  <tr>
                    <th className="p-3 rounded-tl-lg">Date</th>
                    <th className="p-3">Received</th>
                    <th className="p-3">Paid</th>
                    <th className="p-3 rounded-tr-lg">Difference</th>
                  </tr>
                </thead>
                <tbody>
                  {dailyReport.map((item) => (
                    <tr
                      key={item.date}
                      className="border-b border-slate-100 hover:bg-slate-50"
                    >
                      <td className="p-3 font-medium text-slate-700">
                        {formatDate(item.date)}
                      </td>
                      <td className="p-3 font-semibold text-green-700">
                        {money(item.received)}
                      </td>
                      <td className="p-3 font-semibold text-red-600">
                        {money(item.paid)}
                      </td>
                      <td className="p-3 font-semibold text-[#0B1F3A]">
                        {money(item.received - item.paid)}
                      </td>
                    </tr>
                  ))}

                  {dailyReport.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="p-8 text-center text-slate-500"
                      >
                        No transactions found for this period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Customer Report */}
          <div className={cardClass}>
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-lg font-bold text-[#0B1F3A]">
                  Customer-wise Report
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Har customer ka payment summary
                </p>
              </div>
             <span className="text-2xl">{"\uD83D\uDC65"}</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#0B1F3A] text-white">
                  <tr>
                    <th className="p-3 rounded-tl-lg">Customer</th>
                    <th className="p-3">Received</th>
                    <th className="p-3">Paid</th>
                    <th className="p-3 rounded-tr-lg">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {customerReport.map((item) => (
                    <tr
                      key={item.name}
                      className="border-b border-slate-100 hover:bg-slate-50"
                    >
                      <td className="p-3 font-semibold text-slate-700">
                        {item.name}
                      </td>
                      <td className="p-3 text-green-700 font-medium">
                        {money(item.received)}
                      </td>
                      <td className="p-3 text-red-600 font-medium">
                        {money(item.paid)}
                      </td>
                      <td className="p-3 font-bold text-[#0B1F3A]">
                        {money(item.balance)}
                      </td>
                    </tr>
                  ))}

                  {customerReport.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="p-8 text-center text-slate-500"
                      >
                        No customer transactions found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* All Transactions */}
          <div className={cardClass}>
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-lg font-bold text-[#0B1F3A]">
                  All Transactions
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Filtered transaction history
                </p>
              </div>
              <span className="text-2xl">{"\uD83D\uDCCB"}</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#0B1F3A] text-white">
                  <tr>
                    <th className="p-3 rounded-tl-lg">Date</th>
                    <th className="p-3">Customer</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3 rounded-tr-lg">Description</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTransactions.map((item) => (
                    <tr
                      key={item.id}
                      className="border-b border-slate-100 hover:bg-slate-50"
                    >
                      <td className="p-3 text-slate-600">
                        {formatDate(item.transaction_date)}
                      </td>
                      <td className="p-3 font-medium text-slate-700">
                        {customerName(item.customer_id)}
                      </td>
                      <td className="p-3">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${
                            item.transaction_type === "received"
                              ? "bg-green-100 text-green-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {item.transaction_type === "received"
                            ? "Received"
                            : "Paid"}
                        </span>
                      </td>
                      <td className="p-3 text-slate-600">
                        {item.category || "Uncategorized"}
                      </td>
                      <td className="p-3 font-bold text-[#0B1F3A]">
                        {money(Number(item.amount))}
                      </td>
                      <td className="p-3 text-slate-500">
                        {item.description || "-"}
                      </td>
                    </tr>
                  ))}

                  {filteredTransactions.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="p-8 text-center text-slate-500"
                      >
                        No transactions found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
