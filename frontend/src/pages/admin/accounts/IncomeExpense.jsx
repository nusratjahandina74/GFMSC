import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, Pencil, Trash2, Search, TrendingUp, TrendingDown, Scale } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../components/ui/card";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Badge } from "../../../components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../../../components/ui/dialog";
import { FeeMsg, KpiCard, Pager } from "../../../components/fees/FeeCommon";
import { money, fmtDate } from "../../../components/fees/feeUtils";
import SchoolSelector, { SelectSchoolPrompt, useFinanceSchool } from "../../../components/finance/SchoolSelector";
import { listEntries, getCategories, createEntry, updateEntry, deleteEntry } from "../../../api/accounts";

const METHODS = ["CASH", "BANK", "BKASH", "NAGAD", "ROCKET", "CHEQUE", "OTHER"];
const today = () => new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 10);
const blank = (type = "EXPENSE") => ({ type, title: "", category: "", amount: "", date: today(), method: "CASH", reference: "", note: "" });

function EntryDialog({ entry, categories, onClose, onSaved, onMsg }) {
  const [f, setF] = useState(blank());
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!entry) return;
    setF(entry._id ? { ...entry, date: String(entry.date).slice(0, 10), amount: String(entry.amount) } : { ...blank(entry.type) });
  }, [entry]);
  if (!entry) return null;
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const save = async () => {
    setBusy(true);
    try {
      const body = { type: f.type, title: f.title, category: f.category, amount: Number(f.amount), date: f.date, method: f.method, reference: f.reference, note: f.note };
      if (entry._id) await updateEntry(entry._id, body); else await createEntry(body);
      onMsg({ type: "success", text: entry._id ? "Entry updated." : "Entry saved." });
      onSaved();
    } catch (e) { onMsg({ type: "error", text: e?.response?.data?.message || "Could not save the entry." }); }
    finally { setBusy(false); }
  };
  const cats = categories[f.type] || [];
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{entry._id ? "Edit" : "New"} {f.type === "INCOME" ? "income" : "expense"}</DialogTitle>
          <DialogDescription>Fee receipts and salaries are recorded automatically — add everything else here.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5"><Label>Type</Label>
            <select value={f.type} onChange={(e) => { set("type", e.target.value); set("category", ""); }} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="INCOME">Income</option><option value="EXPENSE">Expense</option></select></div>
          <div className="space-y-1.5"><Label>Date</Label><Input type="date" value={f.date} onChange={(e) => set("date", e.target.value)} /></div>
          <div className="space-y-1.5 sm:col-span-2"><Label>Title</Label><Input value={f.title} maxLength={120} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Electricity bill — November" /></div>
          <div className="space-y-1.5"><Label>Category</Label><Input list="acc-cats" value={f.category} maxLength={60} onChange={(e) => set("category", e.target.value)} placeholder="Pick or type" /><datalist id="acc-cats">{cats.map((c) => <option key={c} value={c} />)}</datalist></div>
          <div className="space-y-1.5"><Label>Amount (৳)</Label><Input type="number" min="0" step="0.01" value={f.amount} onChange={(e) => set("amount", e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Method</Label><select value={f.method} onChange={(e) => set("method", e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">{METHODS.map((m) => <option key={m}>{m}</option>)}</select></div>
          <div className="space-y-1.5"><Label>Reference / voucher no.</Label><Input value={f.reference} maxLength={80} onChange={(e) => set("reference", e.target.value)} /></div>
          <div className="space-y-1.5 sm:col-span-2"><Label>Note</Label><Input value={f.note} maxLength={300} onChange={(e) => set("note", e.target.value)} /></div>
        </div>
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save</Button></div>
      </DialogContent>
    </Dialog>
  );
}

// Accounts → General Income & Expense (superAdmin only).
export default function IncomeExpense() {
  const ctrl = useFinanceSchool();
  const { schoolId } = ctrl;
  const [rows, setRows] = useState([]);
  const [totals, setTotals] = useState({ income: 0, expense: 0, net: 0 });
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [type, setType] = useState("");
  const [month, setMonth] = useState("");
  const [search, setSearch] = useState("");
  const [categories, setCategories] = useState({ INCOME: [], EXPENSE: [] });
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState(null);
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    if (!schoolId) { setRows([]); return; }
    setLoading(true);
    try {
      const res = await listEntries({ page, limit: 20, type: type || undefined, month: month || undefined, search: search || undefined });
      setRows(res.data?.entries || []); setTotals(res.data?.totals || { income: 0, expense: 0, net: 0 }); setPages(res.data?.totalPages || 1);
    } catch (e) { setMsg({ type: "error", text: e?.response?.data?.message || "Failed to load entries." }); }
    finally { setLoading(false); }
  }, [schoolId, page, type, month, search]);

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  useEffect(() => { setPage(1); }, [schoolId, type, month, search]);
  useEffect(() => { if (schoolId) getCategories().then((r) => setCategories(r.data?.categories || { INCOME: [], EXPENSE: [] })).catch(() => {}); }, [schoolId, rows.length]);

  const remove = async (r) => {
    if (!window.confirm(`Delete ${r.entryNo} — ${r.title}?`)) return;
    try { await deleteEntry(r._id); setMsg({ type: "success", text: "Entry deleted." }); load(); }
    catch (e) { setMsg({ type: "error", text: e?.response?.data?.message || "Delete failed." }); }
  };

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Income &amp; Expense</h1>
          <p className="mt-1 text-muted-foreground">Day-to-day income and expenses of the school (donations, bills, repairs, events...).</p>
        </div>
        {schoolId ? <div className="flex gap-2"><Button onClick={() => setEditing(blank("INCOME"))}><Plus className="h-4 w-4" /> Income</Button><Button variant="outline" onClick={() => setEditing(blank("EXPENSE"))}><Plus className="h-4 w-4" /> Expense</Button></div> : null}
      </div>
      <SchoolSelector ctrl={ctrl} />
      <FeeMsg msg={msg} onClose={() => setMsg(null)} />

      {!schoolId ? <SelectSchoolPrompt /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <KpiCard label="Income (filtered)" value={money(totals.income)} icon={TrendingUp} tone="success" />
            <KpiCard label="Expense (filtered)" value={money(totals.expense)} icon={TrendingDown} tone="danger" />
            <KpiCard label={totals.net >= 0 ? "Surplus" : "Deficit"} value={money(Math.abs(totals.net))} icon={Scale} tone={totals.net >= 0 ? "info" : "warning"} />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Entries</CardTitle>
              <CardDescription>Filter by type, month or text.</CardDescription>
              <div className="flex flex-wrap gap-2 pt-2">
                <div className="relative"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="w-60 pl-8" placeholder="Search title / note / ref" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
                <select value={type} onChange={(e) => setType(e.target.value)} className="h-9 rounded-md border border-input bg-background px-3 text-sm"><option value="">Income & expense</option><option value="INCOME">Income</option><option value="EXPENSE">Expense</option></select>
                <Input type="month" className="w-44" value={month} onChange={(e) => setMonth(e.target.value)} />
                {month ? <Button variant="outline" size="sm" onClick={() => setMonth("")}>All time</Button> : null}
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? <div className="flex items-center justify-center gap-2 p-10 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> Loading...</div> : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader><TableRow><TableHead>No.</TableHead><TableHead>Date</TableHead><TableHead>Title</TableHead><TableHead>Category</TableHead><TableHead>Method</TableHead><TableHead className="text-right">Amount</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {rows.length === 0 ? <TableRow><TableCell colSpan={7} className="p-8 text-center text-muted-foreground">No entries.</TableCell></TableRow> : null}
                      {rows.map((r) => (
                        <TableRow key={r._id}>
                          <TableCell className="text-xs">{r.entryNo}</TableCell>
                          <TableCell>{fmtDate(r.date)}</TableCell>
                          <TableCell><div className="font-medium">{r.title}</div>{r.note ? <div className="text-xs text-muted-foreground">{r.note}</div> : null}</TableCell>
                          <TableCell><Badge variant={r.type === "INCOME" ? "success" : "warning"}>{r.category}</Badge></TableCell>
                          <TableCell className="text-xs">{r.method}{r.reference ? ` · ${r.reference}` : ""}</TableCell>
                          <TableCell className={`text-right font-semibold ${r.type === "INCOME" ? "text-emerald-600" : "text-red-600"}`}>{r.type === "INCOME" ? "+" : "−"}{money(r.amount)}</TableCell>
                          <TableCell className="text-right"><div className="flex justify-end gap-1.5"><Button size="sm" variant="outline" onClick={() => setEditing(r)}><Pencil className="h-3.5 w-3.5" /></Button><Button size="sm" variant="outline" className="text-red-600" onClick={() => remove(r)}><Trash2 className="h-3.5 w-3.5" /></Button></div></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
              <Pager page={page} pages={pages} onPage={setPage} disabled={loading} />
            </CardContent>
          </Card>
        </>
      )}
      <EntryDialog entry={editing} categories={categories} onClose={() => setEditing(null)} onMsg={setMsg} onSaved={() => { setEditing(null); load(); }} />
    </div>
  );
}
