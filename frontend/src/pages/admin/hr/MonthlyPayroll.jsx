import { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw, Wand2, CheckCircle2, Printer, Undo2, Trash2, Wallet, Users, Banknote, Clock3, Search, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../components/ui/card";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Badge } from "../../../components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../../../components/ui/dialog";
import { FeeMsg, KpiCard } from "../../../components/fees/FeeCommon";
import { money, monthLabel } from "../../../components/fees/feeUtils";
import PayslipPrintModal from "../../../components/payroll/PayslipPrintModal";
import SchoolSelector, { SelectSchoolPrompt, useFinanceSchool } from "../../../components/finance/SchoolSelector";
import { generatePayroll, listPayroll, getPayslip, setPayslipStatus, bulkPayPayroll, deletePayslip } from "../../../api/payroll";

const METHODS = ["CASH", "BANK", "BKASH", "NAGAD", "ROCKET", "CHEQUE"];
const thisMonth = () => new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 7);

// Pay dialog — one payslip, or every unpaid payslip of the month ("bulk").
function PayDialog({ target, onClose, onDone, onMsg }) {
  const [method, setMethod] = useState("CASH");
  const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (target) { setMethod("CASH"); setRef(""); } }, [target]);
  if (!target) return null;
  const submit = async () => {
    setBusy(true);
    try {
      if (target.bulk) {
        const r = await bulkPayPayroll({ month: target.month, paymentMethod: method, paymentRef: ref });
        onMsg({ type: "success", text: r.data?.message || "Marked paid." });
      } else {
        await setPayslipStatus(target.row._id, { status: "PAID", paymentMethod: method, paymentRef: ref });
        onMsg({ type: "success", text: `${target.row.name} marked paid.` });
      }
      onDone();
    } catch (e) { onMsg({ type: "error", text: e?.response?.data?.message || "Could not update payment status." }); }
    finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{target.bulk ? `Pay all unpaid — ${monthLabel(target.month)}` : `Pay ${target.row.name}`}</DialogTitle>
          <DialogDescription>{target.bulk ? `${target.count} payslip(s) · ${money(target.total)}` : `${money(target.row.netPay)} · ${target.row.payslipNo}`}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5"><Label>Payment method</Label>
            <select value={method} onChange={(e) => setMethod(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">{METHODS.map((m) => <option key={m}>{m}</option>)}</select></div>
          <div className="space-y-1.5"><Label>Reference / TrxID (optional)</Label><Input value={ref} maxLength={80} onChange={(e) => setRef(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={submit} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Confirm paid</Button></div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// HR & Payroll → Monthly Payroll & Payslips (superAdmin only).
export default function MonthlyPayroll() {
  const ctrl = useFinanceSchool();
  const { schoolId, school } = ctrl;
  const [month, setMonth] = useState(thisMonth());
  const [status, setStatus] = useState("");
  const [role, setRole] = useState("");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [gen, setGen] = useState(null);
  const [payTarget, setPayTarget] = useState(null);
  const [print, setPrint] = useState(null);

  const load = useCallback(async () => {
    if (!schoolId || !month) { setRows([]); setSummary(null); return; }
    setLoading(true);
    try {
      const res = await listPayroll({ month, status: status || undefined, role: role || undefined, search: search || undefined });
      setRows(res.data?.payroll || []); setSummary(res.data?.summary || null);
    } catch (e) { setMsg({ type: "error", text: e?.response?.data?.message || "Failed to load payroll." }); }
    finally { setLoading(false); }
  }, [schoolId, month, status, role, search]);

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  useEffect(() => { setGen(null); }, [schoolId, month]);

  const generate = async () => {
    setBusy(true); setGen(null);
    try {
      const res = await generatePayroll({ month });
      setGen(res.data?.result || null);
      setMsg({ type: "success", text: res.data?.message || "Payroll generated." });
      await load();
    } catch (e) { setMsg({ type: "error", text: e?.response?.data?.message || "Could not generate payroll." }); }
    finally { setBusy(false); }
  };

  const openPayslip = async (row) => {
    try { const res = await getPayslip(row._id); setPrint({ payslip: res.data.payslip, school: res.data.school }); }
    catch (e) { setMsg({ type: "error", text: e?.response?.data?.message || "Could not open the payslip." }); }
  };
  const unpay = async (row) => {
    if (!window.confirm(`Mark ${row.name}'s payslip as UNPAID again?`)) return;
    try { await setPayslipStatus(row._id, { status: "UNPAID" }); setMsg({ type: "success", text: "Marked unpaid." }); load(); }
    catch (e) { setMsg({ type: "error", text: e?.response?.data?.message || "Failed." }); }
  };
  const remove = async (row) => {
    if (!window.confirm(`Delete ${row.name}'s unpaid payslip for ${monthLabel(row.month)}?`)) return;
    try { await deletePayslip(row._id); setMsg({ type: "success", text: "Payslip deleted." }); load(); }
    catch (e) { setMsg({ type: "error", text: e?.response?.data?.message || "Failed." }); }
  };

  const unpaidRows = rows.filter((r) => r.status === "UNPAID" && r.netPay > 0);

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Monthly Payroll &amp; Payslips</h1>
        <p className="mt-1 text-muted-foreground">Payroll is calculated from the attendance the school admin entered. Paid payslips are locked.</p>
      </div>
      <SchoolSelector ctrl={ctrl} />
      <FeeMsg msg={msg} onClose={() => setMsg(null)} />

      {!schoolId ? <SelectSchoolPrompt /> : (
        <>
          <Card>
            <CardContent className="flex flex-wrap items-end gap-3 p-4">
              <div className="space-y-1.5"><Label>Month</Label><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-44" /></div>
              <Button onClick={generate} disabled={busy || !month}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />} Generate / refresh payroll</Button>
              <Button variant="outline" onClick={load} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Reload</Button>
              <Button variant="outline" disabled={unpaidRows.length === 0} onClick={() => setPayTarget({ bulk: true, month, count: unpaidRows.length, total: unpaidRows.reduce((s, r) => s + r.netPay, 0) })}><Wallet className="h-4 w-4" /> Pay all unpaid ({unpaidRows.length})</Button>
            </CardContent>
          </Card>

          {gen ? (
            <div className="space-y-2 rounded-lg border bg-muted/40 p-4 text-sm">
              <div><b>{gen.created}</b> created · <b>{gen.updated}</b> refreshed · <b>{gen.locked}</b> locked (already paid) · <b>{gen.skipped.length}</b> skipped · {gen.workingDays} working days</div>
              {!gen.monthComplete ? <div className="flex items-center gap-1.5 text-amber-700"><AlertTriangle className="h-4 w-4" /> This month is not over yet — days that have not happened are not counted as absent. Refresh again after attendance is complete.</div> : null}
              {gen.unmarkedPeople?.length ? <div className="flex items-start gap-1.5 text-amber-700"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Attendance was never entered for some working days of: {gen.unmarkedPeople.map((u) => `${u.name} (${u.days})`).join(", ")}. These days are NOT deducted — ask the school admin to enter attendance, then refresh.</div> : null}
              {gen.skipped.length ? <div className="text-muted-foreground">Skipped (set up a salary structure first): {gen.skipped.map((s) => s.name).join(", ")}</div> : null}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Employees" value={summary?.employees || 0} sub={school?.name} icon={Users} tone="info" />
            <KpiCard label="Total net payroll" value={money(summary?.totalNet || 0)} sub={`Gross ${money(summary?.totalGross || 0)}`} icon={Banknote} />
            <KpiCard label="Paid" value={money(summary?.paidAmount || 0)} sub={`${summary?.paidCount || 0} payslip(s)`} icon={CheckCircle2} tone="success" />
            <KpiCard label="Unpaid" value={money(summary?.unpaidAmount || 0)} sub={`${summary?.unpaidCount || 0} payslip(s)`} icon={Clock3} tone={(summary?.unpaidCount || 0) > 0 ? "warning" : "default"} />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>{monthLabel(month)} payslips</CardTitle>
              <CardDescription>Attendance columns: Present · Late · Leave · Absent · ? = working days with no attendance entered (never deducted).</CardDescription>
              <div className="flex flex-wrap gap-2 pt-2">
                <div className="relative"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="w-60 pl-8" placeholder="Search name" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 rounded-md border border-input bg-background px-3 text-sm"><option value="">All status</option><option value="UNPAID">Unpaid</option><option value="PAID">Paid</option></select>
                <select value={role} onChange={(e) => setRole(e.target.value)} className="h-9 rounded-md border border-input bg-background px-3 text-sm"><option value="">Teachers & staff</option><option value="teacher">Teachers</option><option value="staff">Staff</option></select>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? <div className="flex items-center justify-center gap-2 p-10 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> Loading...</div> : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader><TableRow><TableHead>Employee</TableHead><TableHead>Payslip</TableHead><TableHead className="text-center">P · L · Lv · A · ?</TableHead><TableHead className="text-right">Gross</TableHead><TableHead className="text-right">Deductions</TableHead><TableHead className="text-right">Net pay</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {rows.length === 0 ? <TableRow><TableCell colSpan={8} className="p-8 text-center text-muted-foreground">No payslips for this month yet — press “Generate / refresh payroll”.</TableCell></TableRow> : null}
                      {rows.map((r) => (
                        <TableRow key={r._id}>
                          <TableCell><div className="font-medium">{r.name}</div><div className="text-xs text-muted-foreground">{r.designation} · {r.role}</div></TableCell>
                          <TableCell className="text-xs">{r.payslipNo}</TableCell>
                          <TableCell className="text-center text-xs">{r.attendance?.presentDays - r.attendance?.lateDays} · {r.attendance?.lateDays} · {r.attendance?.leaveDays} · <span className={r.attendance?.absentDays ? "font-bold text-red-600" : ""}>{r.attendance?.absentDays}</span> · <span title="Working days with no attendance entered (not deducted)" className={r.attendance?.unmarkedDays ? "font-bold text-amber-600" : ""}>{r.attendance?.unmarkedDays || 0}</span></TableCell>
                          <TableCell className="text-right">{money(r.grossPay)}</TableCell>
                          <TableCell className="text-right">{money(r.totalDeductions)}</TableCell>
                          <TableCell className="text-right font-semibold">{money(r.netPay)}</TableCell>
                          <TableCell>{r.status === "PAID" ? <Badge variant="success">Paid</Badge> : <Badge variant="warning">Unpaid</Badge>}</TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1.5">
                              <Button size="sm" variant="outline" onClick={() => openPayslip(r)} title="View / print payslip"><Printer className="h-3.5 w-3.5" /></Button>
                              {r.status === "UNPAID" ? (
                                <>
                                  <Button size="sm" disabled={r.netPay <= 0} onClick={() => setPayTarget({ row: r })}><CheckCircle2 className="h-3.5 w-3.5" /> Pay</Button>
                                  <Button size="sm" variant="outline" className="text-red-600" onClick={() => remove(r)} title="Delete"><Trash2 className="h-3.5 w-3.5" /></Button>
                                </>
                              ) : <Button size="sm" variant="outline" onClick={() => unpay(r)} title="Mark unpaid"><Undo2 className="h-3.5 w-3.5" /></Button>}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <PayDialog target={payTarget} onClose={() => setPayTarget(null)} onMsg={setMsg} onDone={() => { setPayTarget(null); load(); }} />
      <PayslipPrintModal open={Boolean(print)} onClose={() => setPrint(null)} payslip={print?.payslip} school={print?.school} />
    </div>
  );
}
