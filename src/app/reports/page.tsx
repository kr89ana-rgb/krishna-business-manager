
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
};

function getToday() {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000)
    .toISOString()
    .split("T")[0];
}

function formatDate(date: string) {
  return new Date(date + "T00:00:00").toLocaleDateString("en-IN");
}

function money(amount: number) {
  return "₹" + amount.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });
}

export default function ReportsPage() {
  const today = getToday();

  const [startDate, setStartDate] = useState(
    today.slice(0, 8) + "01"
  );
  const [endDate, setEndDate] = useState(today);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadReports();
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
        setLoading(false);
        return;
      }

      const [customerResult, transactionResult] = await Promise.all([
        supabase
          .from("customers")
          .select("id, name")
          .eq("user_id", user.id)
          .order("name"),

        supabase
          .from("transactions")
          .select(
            "id, customer_id, transaction_type, amount, payment_mode, description, transaction_date"
          )
          .eq("user_id", user.id)
          .order("transaction_date", { ascending: false }),
      ]);

      if (customerResult.error) throw customerResult.error;
      if (transactionResult.error) throw transactionResult.error;

      setCustomers(customerResult.data || []);
      setTransactions(transactionResult.data || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load reports."
      );
    } finally {
      setLoading(false);
    }
  }

  const filteredTransactions = useMemo(() => {
    return transactions.filter(
      (item) =>
        item.transaction_date >= startDate &&
        item.transaction_date <= endDate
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
    return customers.map((customer) => {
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
    }).filter(
      (item) => item.received > 0 || item.paid > 0
    );
  }, [customers, filteredTransactions]);

  const dailyReport = useMemo(() => {
    const grouped: Record<
      string,
      { received: number; paid: number }
    > = {};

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
      Customer:
        customers.find((customer) => customer.id === item.customer_id)
          ?.name || "Unknown",
      Type: item.transaction_type,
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
      XLSX.utils.json_to_sheet(dailyRows),
      "Daily Report"
    );

    XLSX.writeFile(workbook, "Krishna_Business_Report.xlsx");
  }

  function downloadPDF() {
    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.text("KRISHNA BUSINESS MANAGER", 14, 18);

    doc.setFontSize(12);
    doc.text("Business Transaction Report", 14, 27);

    doc.setFontSize(10);
    doc.text(
      `Period: ${formatDate(startDate)} to ${formatDate(endDate)}`,
      14,
      35
    );

    doc.text(`Total Received: ${money(totalReceived)}`, 14, 44);
    doc.text(`Total Paid: ${money(totalPaid)}`, 14, 51);
    doc.text(`Net Amount: ${money(netAmount)}`, 14, 58);

    autoTable(doc, {
      startY: 66,
      head: [["Date", "Customer", "Type", "Amount"]],
      body: filteredTransactions.map((item) => [
        formatDate(item.transaction_date),
        customers.find((c) => c.id === item.customer_id)?.name || "Unknown",
        item.transaction_type,
        money(Number(item.amount)),
      ]),
      styles: { fontSize: 8 },
    });

    doc.save("Krishna_Business_Report.pdf");
  }

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Business Reports
          </h1>
          <p className="text-sm text-slate-500">
            View your business transactions and customer reports.
          </p>
        </div>

        <button
          onClick={loadReports}
          className="bg-slate-800 text-white px-4 py-2 rounded-lg"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="bg-red-100 text-red-700 p-3 rounded-lg">
          {error}
        </div>
      )}

      <div className="bg-white p-4 rounded-xl shadow-sm space-y-4">
        <h2 className="font-semibold text-slate-800">Date Filter</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm mb-1 text-slate-600">
              From Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full border rounded-lg p-2"
            />
          </div>

          <div>
            <label className="block text-sm mb-1 text-slate-600">
              To Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full border rounded-lg p-2"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              setStartDate(today.slice(0, 8) + "01");
              setEndDate(today);
            }}
            className="border px-3 py-2 rounded-lg text-sm"
          >
            This Month
          </button>

          <button
            onClick={() => {
              setStartDate(today);
              setEndDate(today);
            }}
            className="border px-3 py-2 rounded-lg text-sm"
          >
            Today
          </button>

          <button
            onClick={() => {
              setStartDate("");
              setEndDate("9999-12-31");
            }}
            className="border px-3 py-2 rounded-lg text-sm"
          >
            All Time
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-slate-500">Loading reports...</p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-xl shadow-sm">
              <p className="text-sm text-slate-500">Total Received</p>
              <h2 className="text-2xl font-bold text-green-600 mt-2">
                {money(totalReceived)}
              </h2>
            </div>

            <div className="bg-white p-5 rounded-xl shadow-sm">
              <p className="text-sm text-slate-500">Total Paid</p>
              <h2 className="text-2xl font-bold text-red-600 mt-2">
                {money(totalPaid)}
              </h2>
            </div>

            <div className="bg-white p-5 rounded-xl shadow-sm">
              <p className="text-sm text-slate-500">
                Net Received / Paid Difference
              </p>
              <h2 className="text-2xl font-bold text-blue-600 mt-2">
                {money(netAmount)}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={downloadPDF}
              className="bg-red-600 text-white px-5 py-3 rounded-lg"
            >
              Download PDF
            </button>

            <button
              onClick={downloadExcel}
              className="bg-green-700 text-white px-5 py-3 rounded-lg"
            >
              Export Excel
            </button>
          </div>

          <div className="bg-white p-4 rounded-xl shadow-sm">
            <h2 className="text-lg font-bold mb-4">Daily Report</h2>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="p-3">Date</th>
                    <th className="p-3">Received</th>
                    <th className="p-3">Paid</th>
                    <th className="p-3">Difference</th>
                  </tr>
                </thead>
                <tbody>
                  {dailyReport.map((item) => (
                    <tr key={item.date} className="border-b">
                      <td className="p-3">{formatDate(item.date)}</td>
                      <td className="p-3 text-green-700">
                        {money(item.received)}
                      </td>
                      <td className="p-3 text-red-600">
                        {money(item.paid)}
                      </td>
                      <td className="p-3">
                        {money(item.received - item.paid)}
                      </td>
                    </tr>
                  ))}

                  {dailyReport.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-4 text-center text-slate-500">
                        No transactions found for this period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl shadow-sm">
            <h2 className="text-lg font-bold mb-4">Customer-wise Report</h2>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="p-3">Customer</th>
                    <th className="p-3">Received</th>
                    <th className="p-3">Paid</th>
                    <th className="p-3">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {customerReport.map((item) => (
                    <tr key={item.name} className="border-b">
                      <td className="p-3 font-medium">{item.name}</td>
                      <td className="p-3 text-green-700">
                        {money(item.received)}
                      </td>
                      <td className="p-3 text-red-600">
                        {money(item.paid)}
                      </td>
                      <td className="p-3 font-semibold">
                        {money(item.balance)}
                      </td>
                    </tr>
                  ))}

                  {customerReport.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-4 text-center text-slate-500">
                        No customer transactions found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl shadow-sm">
            <h2 className="text-lg font-bold mb-4">All Transactions</h2>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="p-3">Date</th>
                    <th className="p-3">Customer</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3">Description</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTransactions.map((item) => (
                    <tr key={item.id} className="border-b">
                      <td className="p-3">
                        {formatDate(item.transaction_date)}
                      </td>
                      <td className="p-3">
                        {customers.find((c) => c.id === item.customer_id)?.name ||
                          "Unknown"}
                      </td>
                      <td className="p-3 capitalize">
                        {item.transaction_type}
                      </td>
                      <td className="p-3 font-medium">
                        {money(Number(item.amount))}
                      </td>
                      <td className="p-3">
                        {item.description || "-"}
                      </td>
                    </tr>
                  ))}

                  {filteredTransactions.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-4 text-center text-slate-500">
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
