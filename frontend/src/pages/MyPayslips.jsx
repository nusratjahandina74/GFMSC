import { useEffect, useMemo, useState } from "react";
import { Loader2, Printer, Banknote, CheckCircle2, Clock3, Info, FileText } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { FeeMsg, KpiCard } from "../components/fees/FeeCommon";
import { money, monthLabel, fmtDate } from "../components/fees/feeUtils";
import PayslipPrintModal from "../components/payroll/PayslipPrintModal";
import { listMyPayslips, getMyPayslip } from "../api/payroll";

// Teacher + Staff — My Payslips. STRICTLY READ-ONLY: payslips are generated and paid by the super admin;
// the backend returns only the signed-in person's own rows.
export default function MyPayslips() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState(null);
  const [year, setYear] = useState("");
  const [print, setPrint] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      try { const res = await listMyPayslips(); if (alive) setData(res.data); }
      catch (e) { if (alive) setMsg({ type: "error", text: e?.response?.data?.message || "Could not load your payslips." }); }
      finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, []);

  const all = useMemo(() => data?.payslips || [], [data]);
  const years = useMemo(() => [...new Set(all.map((p) => p.month.slice(0, 4)))], [all]);
  const rows = year ? all.filter((p) => p.month.startsWith(year)) : all;
  const ytd = rows.filter((p) => p.status === "PAID").reduce((s, p) => s + p.netPay, 0);
  const pending = all.filter((p) => p.status === "UNPAID").length;

  const open = async (p) => {
    try { const res = await getMyPayslip(p._id); setPrint({ payslip: res.data.payslip, school: res.data.school }); }
    catch (e) { setMsg({ type: "error", text: e?.response?.data?.message || "Could not open the payslip." }); }
  };

  if (loading) return <div className="flex items-center justify-center py-24 text-muted-foreground"><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading your payslips…</div>;

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <div className="fee-no-print">
        <h1 className="text-3xl font-bold tracking-tight">My Payslips</h1>
        <p className="text-muted-foreground">Your monthly salary statements. This page is view-only.</p>
      </div>
      <FeeMsg msg={msg} onClose={() => setMsg(null)} />

      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard label={year ? `Received in ${year}` : "Total received"} value={money(ytd)} sub={`${rows.filter((p) => p.status === "PAID").length} paid payslip(s)`} icon={Banknote} tone="success" />
        <KpiCard label="Last payment" value={data?.summary?.lastPaid ? money(data.summary.lastPaid.netPay) : "—"} sub={data?.summary?.lastPaid ? monthLabel(data.summary.lastPaid.month) : "Nothing paid yet"} icon={CheckCircle2} tone="info" />
        <KpiCard label="Awaiting payment" value={pending} sub="Generated, not yet paid" icon={Clock3} tone={pending ? "warning" : "default"} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Payslip history</CardTitle>
          <CardDescription>Open a payslip to print it or save it as a PDF.</CardDescription>
          {years.length > 1 ? (
            <div className="pt-2"><select value={year} onChange={(e) => setYear(e.target.value)} className="h-9 rounded-md border border-input bg-background px-3 text-sm"><option value="">All years</option>{years.map((y) => <option key={y}>{y}</option>)}</select></div>
          ) : null}
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Month</TableHead><TableHead>Payslip</TableHead><TableHead className="text-right">Gross</TableHead><TableHead className="text-right">Deductions</TableHead><TableHead className="text-right">Net pay</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Payslip</TableHead></TableRow></TableHeader>
              <TableBody>
                {rows.length === 0 ? <TableRow><TableCell colSpan={7} className="h-24 text-center text-muted-foreground"><FileText className="mx-auto mb-1 h-5 w-5" />No payslips have been generated for you yet.</TableCell></TableRow> : null}
                {rows.map((p) => (
                  <TableRow key={p._id}>
                    <TableCell className="font-medium">{monthLabel(p.month)}</TableCell>
                    <TableCell className="font-mono text-xs">{p.payslipNo}</TableCell>
                    <TableCell className="text-right">{money(p.grossPay)}</TableCell>
                    <TableCell className="text-right">{money(p.totalDeductions)}</TableCell>
                    <TableCell className="text-right font-semibold">{money(p.netPay)}</TableCell>
                    <TableCell>{p.status === "PAID" ? <Badge variant="success">Paid {fmtDate(p.paidAt)}</Badge> : <Badge variant="warning">Unpaid</Badge>}</TableCell>
                    <TableCell className="text-right"><Button size="sm" variant="outline" onClick={() => open(p)}><Printer className="h-4 w-4" /> View</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground fee-no-print">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <span>Deductions for absence are calculated from the attendance your school recorded. If something looks wrong, ask your school office to correct the attendance — the payslip is then refreshed.</span>
      </div>
      <PayslipPrintModal open={Boolean(print)} onClose={() => setPrint(null)} payslip={print?.payslip} school={print?.school} />
    </div>
  );
}
