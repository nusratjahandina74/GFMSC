import { useCallback, useEffect, useState } from "react";
import { Loader2, Download, TrendingUp, TrendingDown, Scale, AlertCircle, Banknote } from "lucide-react";
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../components/ui/card";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { FeeMsg, KpiCard } from "../../../components/fees/FeeCommon";
import { money, monthLabel } from "../../../components/fees/feeUtils";
import SchoolSelector, { SelectSchoolPrompt, useFinanceSchool } from "../../../components/finance/SchoolSelector";
import { getFinancialReport } from "../../../api/accounts";

const thisYear = () => String(new Date(Date.now() + 6 * 3600 * 1000).getUTCFullYear());
const thisMonth = () => new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 7);

const csv = (report, school) => {
  const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [
    [`${school?.name || "School"} — financial report (${report.period.label})`],
    [],
    ["Month", "Fee collection", "Other income", "Salaries paid", "Other expense", "Total income", "Total expense", "Net"],
    ...report.monthly.map((m) => [m.month, m.fees, m.otherIncome, m.salaries, m.otherExpense, m.income, m.expense, m.net]),
    ["TOTAL", report.totals.fees, report.totals.otherIncome, report.totals.salaries, report.totals.otherExpense, report.totals.income, report.totals.expense, report.totals.net],
  ];
  const blob = new Blob(["\ufeff" + lines.map((l) => l.map(q).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `financial-report-${report.period.label.replace(/\W+/g, "_")}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
};

// Accounts → School-wise Financial Report (superAdmin only).
export default function FinancialReports() {
  const ctrl = useFinanceSchool();
  const { schoolId, school } = ctrl;
  const [mode, setMode] = useState("year");
  const [year, setYear] = useState(thisYear());
  const [month, setMonth] = useState(thisMonth());
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState(null);

  const load = useCallback(async () => {
    if (!schoolId) { setReport(null); return; }
    setLoading(true);
    try {
      const res = await getFinancialReport(mode === "year" ? { year } : { month });
      setReport(res.data);
    } catch (e) { setMsg({ type: "error", text: e?.response?.data?.message || "Failed to build the report." }); }
    finally { setLoading(false); }
  }, [schoolId, mode, year, month]);
  useEffect(() => { load(); }, [load]);

  const t = report?.totals;
  const chart = (report?.monthly || []).map((m) => ({ name: monthLabel(m.month), Income: m.income, Expense: m.expense, Net: m.net }));

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Financial Reports</h1>
          <p className="mt-1 text-muted-foreground">Income = fee receipts + other income. Expense = salaries paid + other expenses.</p>
        </div>
        {report ? <Button variant="outline" onClick={() => csv(report, school)}><Download className="h-4 w-4" /> Export CSV</Button> : null}
      </div>
      <SchoolSelector ctrl={ctrl} />
      <FeeMsg msg={msg} onClose={() => setMsg(null)} />

      {!schoolId ? <SelectSchoolPrompt /> : (
        <>
          <Card><CardContent className="flex flex-wrap items-center gap-3 p-4">
            <div className="flex overflow-hidden rounded-md border text-sm">
              {[["year", "Yearly"], ["month", "Monthly"]].map(([k, l]) => <button key={k} type="button" onClick={() => setMode(k)} className={`px-4 py-1.5 font-semibold ${mode === k ? "bg-primary text-primary-foreground" : ""}`}>{l}</button>)}
            </div>
            {mode === "year" ? <Input type="number" className="w-28" min="2000" max="2100" value={year} onChange={(e) => setYear(e.target.value)} /> : <Input type="month" className="w-44" value={month} onChange={(e) => setMonth(e.target.value)} />}
            {loading ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> : null}
          </CardContent></Card>

          {report ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <KpiCard label="Total income" value={money(t.income)} sub={`Fees ${money(t.fees)} · Other ${money(t.otherIncome)}`} icon={TrendingUp} tone="success" />
                <KpiCard label="Total expense" value={money(t.expense)} sub={`Salaries ${money(t.salaries)} · Other ${money(t.otherExpense)}`} icon={TrendingDown} tone="danger" />
                <KpiCard label={t.net >= 0 ? "Net profit" : "Net loss"} value={money(Math.abs(t.net))} sub={report.period.label} icon={Scale} tone={t.net >= 0 ? "info" : "warning"} />
                <KpiCard label="Outstanding fee dues" value={money(report.outstandingDues.amount)} sub={`${report.outstandingDues.invoices} unpaid invoice(s) · now`} icon={AlertCircle} tone={report.outstandingDues.amount > 0 ? "warning" : "default"} />
              </div>

              <Card>
                <CardHeader><CardTitle>Income vs expense</CardTitle><CardDescription>Month by month — the line is the net result.</CardDescription></CardHeader>
                <CardContent style={{ height: 320 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={chart}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                      <XAxis dataKey="name" fontSize={11} /><YAxis fontSize={11} tickFormatter={(v) => (Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
                      <Tooltip formatter={(v) => money(v)} /><Legend />
                      <Bar dataKey="Income" fill="#10b981" radius={[3, 3, 0, 0]} /><Bar dataKey="Expense" fill="#ef4444" radius={[3, 3, 0, 0]} />
                      <Line dataKey="Net" stroke="#3b82f6" strokeWidth={2} dot={false} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader><CardTitle>Income sources</CardTitle></CardHeader>
                  <CardContent className="p-0"><Table><TableBody>
                    <TableRow><TableCell>Student fee receipts ({report.feeReceipts.count})</TableCell><TableCell className="text-right font-semibold">{money(t.fees)}</TableCell></TableRow>
                    {report.feeReceipts.byMethod.map((m) => <TableRow key={m.method}><TableCell className="pl-8 text-xs text-muted-foreground">via {m.method}</TableCell><TableCell className="text-right text-xs text-muted-foreground">{money(m.amount)}</TableCell></TableRow>)}
                    {report.incomeByCategory.map((c) => <TableRow key={c.category}><TableCell>{c.category} ({c.count})</TableCell><TableCell className="text-right font-semibold">{money(c.amount)}</TableCell></TableRow>)}
                  </TableBody></Table></CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle>Expense breakdown</CardTitle></CardHeader>
                  <CardContent className="p-0"><Table><TableBody>
                    <TableRow><TableCell>Salaries paid ({report.payroll.paidCount})</TableCell><TableCell className="text-right font-semibold">{money(t.salaries)}</TableCell></TableRow>
                    {report.expenseByCategory.map((c) => <TableRow key={c.category}><TableCell>{c.category} ({c.count})</TableCell><TableCell className="text-right font-semibold">{money(c.amount)}</TableCell></TableRow>)}
                    <TableRow><TableCell className="text-amber-700"><Banknote className="mr-1 inline h-3.5 w-3.5" />Salaries generated but unpaid ({report.payroll.unpaidCount})</TableCell><TableCell className="text-right text-amber-700">{money(report.payroll.unpaidAmount)}</TableCell></TableRow>
                  </TableBody></Table></CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader><CardTitle>Monthly statement</CardTitle></CardHeader>
                <CardContent className="overflow-x-auto p-0">
                  <Table>
                    <TableHeader><TableRow><TableHead>Month</TableHead><TableHead className="text-right">Fees</TableHead><TableHead className="text-right">Other income</TableHead><TableHead className="text-right">Salaries</TableHead><TableHead className="text-right">Other expense</TableHead><TableHead className="text-right">Net</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {report.monthly.map((m) => <TableRow key={m.month}><TableCell>{monthLabel(m.month)}</TableCell><TableCell className="text-right">{money(m.fees)}</TableCell><TableCell className="text-right">{money(m.otherIncome)}</TableCell><TableCell className="text-right">{money(m.salaries)}</TableCell><TableCell className="text-right">{money(m.otherExpense)}</TableCell><TableCell className={`text-right font-semibold ${m.net < 0 ? "text-red-600" : "text-emerald-600"}`}>{money(m.net)}</TableCell></TableRow>)}
                      <TableRow className="font-bold"><TableCell>Total</TableCell><TableCell className="text-right">{money(t.fees)}</TableCell><TableCell className="text-right">{money(t.otherIncome)}</TableCell><TableCell className="text-right">{money(t.salaries)}</TableCell><TableCell className="text-right">{money(t.otherExpense)}</TableCell><TableCell className={`text-right ${t.net < 0 ? "text-red-600" : "text-emerald-600"}`}>{money(t.net)}</TableCell></TableRow>
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
