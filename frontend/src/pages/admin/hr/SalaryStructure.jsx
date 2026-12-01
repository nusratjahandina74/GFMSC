import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Pencil, Plus, Trash2, Search, Users, BadgeDollarSign, AlertCircle, X } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../components/ui/card";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Badge } from "../../../components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../../../components/ui/dialog";
import { FeeMsg, KpiCard } from "../../../components/fees/FeeCommon";
import { money } from "../../../components/fees/feeUtils";
import SchoolSelector, { SelectSchoolPrompt, useFinanceSchool } from "../../../components/finance/SchoolSelector";
import { listPayrollPeople, createSalaryStructure, updateSalaryStructure, deleteSalaryStructure } from "../../../api/payroll";

const componentValue = (c, basic) => (c.type === "PERCENT" ? (Number(basic) * Number(c.value || 0)) / 100 : Number(c.value || 0));
const blankLine = () => ({ name: "", type: "FIXED", value: "" });

// ---- one allowance / deduction editor ----
function LineEditor({ title, lines, onChange, basic }) {
  const set = (i, patch) => onChange(lines.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="font-semibold">{title}</Label>
        <Button type="button" size="sm" variant="outline" onClick={() => onChange([...lines, blankLine()])}><Plus className="h-3.5 w-3.5" /> Add</Button>
      </div>
      {lines.length === 0 ? <p className="text-xs text-muted-foreground">None.</p> : null}
      {lines.map((l, i) => (
        <div key={i} className="grid grid-cols-[1fr_6.5rem_6rem_auto] items-center gap-2">
          <Input placeholder="Name (e.g. House rent)" value={l.name} onChange={(e) => set(i, { name: e.target.value })} />
          <select value={l.type} onChange={(e) => set(i, { type: e.target.value })} className="h-9 rounded-md border border-input bg-background px-2 text-sm">
            <option value="FIXED">৳ Fixed</option>
            <option value="PERCENT">% of basic</option>
          </select>
          <Input type="number" min="0" step="0.01" placeholder="Value" value={l.value} onChange={(e) => set(i, { value: e.target.value })} />
          <button type="button" onClick={() => onChange(lines.filter((_, idx) => idx !== i))} className="rounded p-1.5 text-red-600 hover:bg-red-50" title="Remove"><X className="h-4 w-4" /></button>
          {l.type === "PERCENT" && Number(l.value) > 0 ? <div className="col-span-4 -mt-1 pl-1 text-[11px] text-muted-foreground">= {money(componentValue(l, basic))}</div> : null}
        </div>
      ))}
    </div>
  );
}

function StructureDialog({ person, onClose, onSaved, onMsg }) {
  const st = person?.structure;
  const [basic, setBasic] = useState("");
  const [allow, setAllow] = useState([]);
  const [deduct, setDeduct] = useState([]);
  const [deductAbsent, setDeductAbsent] = useState(true);
  const [lateEvery, setLateEvery] = useState(0);
  const [active, setActive] = useState(true);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!person) return;
    setBasic(String(st?.basicSalary ?? (person.legacyBasicSalary || "")));
    setAllow((st?.allowances || []).map((x) => ({ ...x })));
    setDeduct((st?.deductions || []).map((x) => ({ ...x })));
    setDeductAbsent(st?.attendancePolicy?.deductAbsent !== false);
    setLateEvery(st?.attendancePolicy?.lateDaysPerAbsent || 0);
    setActive(st ? st.isActive !== false : true);
    setNote(st?.note || "");
  }, [person, st]);

  const totals = useMemo(() => {
    const b = Number(basic) || 0;
    const a = allow.reduce((s, x) => s + componentValue(x, b), 0);
    const d = deduct.reduce((s, x) => s + componentValue(x, b), 0);
    return { gross: b + a, net: Math.max(0, b + a - d) };
  }, [basic, allow, deduct]);

  const save = async () => {
    const clean = (list) => list.filter((l) => l.name.trim() || Number(l.value)).map((l) => ({ name: l.name.trim(), type: l.type, value: Number(l.value) || 0 }));
    const body = { basicSalary: Number(basic), allowances: clean(allow), deductions: clean(deduct), attendancePolicy: { deductAbsent, lateDaysPerAbsent: Number(lateEvery) || 0 }, isActive: active, note };
    if (!(Number(basic) >= 0) || basic === "") { onMsg({ type: "error", text: "Enter the basic salary." }); return; }
    setSaving(true);
    try {
      if (st) await updateSalaryStructure(st._id, body);
      else await createSalaryStructure({ ...body, userId: person.userId });
      onMsg({ type: "success", text: `Salary structure saved for ${person.name}.` });
      onSaved();
    } catch (e) {
      onMsg({ type: "error", text: e?.response?.data?.message || "Could not save the salary structure." });
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={Boolean(person)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{st ? "Edit" : "Set up"} salary — {person?.name}</DialogTitle>
          <DialogDescription>{person?.designation} · {person?.role}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Basic salary (৳)</Label>
              <Input type="number" min="0" step="0.01" value={basic} onChange={(e) => setBasic(e.target.value)} />
              {!st && person?.legacyBasicSalary ? <p className="text-[11px] text-muted-foreground">Pre-filled from the old profile salary.</p> : null}
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <select value={active ? "1" : "0"} onChange={(e) => setActive(e.target.value === "1")} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="1">Active — included in payroll</option>
                <option value="0">Inactive — skipped</option>
              </select>
            </div>
          </div>
          <LineEditor title="Allowances" lines={allow} onChange={setAllow} basic={basic} />
          <LineEditor title="Deductions" lines={deduct} onChange={setDeduct} basic={basic} />
          <div className="space-y-2 rounded-lg border p-3">
            <Label className="font-semibold">Attendance policy</Label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={deductAbsent} onChange={(e) => setDeductAbsent(e.target.checked)} />
              Deduct (basic ÷ working days) for every absent day
            </label>
            <div className="flex items-center gap-2 text-sm">
              <span>Every</span>
              <Input type="number" min="0" max="31" className="w-20" value={lateEvery} onChange={(e) => setLateEvery(e.target.value)} />
              <span>late arrivals = 1 absent day (0 = never penalise late)</span>
            </div>
          </div>
          <div className="space-y-1.5"><Label>Note</Label><Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} /></div>
          <div className="flex items-center justify-between rounded-lg bg-muted/50 p-3 text-sm">
            <span>Gross (before attendance): <b>{money(totals.gross)}</b></span>
            <span>Net estimate: <b>{money(totals.net)}</b></span>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={save} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// HR & Payroll → Salary Structure Setup (superAdmin only).
export default function SalaryStructure() {
  const ctrl = useFinanceSchool();
  const { schoolId } = ctrl;
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(false);
  const [role, setRole] = useState("");
  const [search, setSearch] = useState("");
  const [msg, setMsg] = useState(null);
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    if (!schoolId) { setPeople([]); return; }
    setLoading(true);
    try {
      const res = await listPayrollPeople({ role: role || undefined, search: search || undefined });
      setPeople(res.data?.people || []);
    } catch (e) {
      setMsg({ type: "error", text: e?.response?.data?.message || "Failed to load teachers and staff." });
    } finally { setLoading(false); }
  }, [schoolId, role, search]);

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const remove = async (p) => {
    if (!window.confirm(`Delete the salary structure of ${p.name}? Already generated payslips are kept.`)) return;
    try { await deleteSalaryStructure(p.structure._id); setMsg({ type: "success", text: "Salary structure deleted." }); load(); }
    catch (e) { setMsg({ type: "error", text: e?.response?.data?.message || "Delete failed." }); }
  };

  const configured = people.filter((p) => p.structure).length;
  const monthlyBill = people.reduce((s, p) => (p.structure && p.structure.isActive !== false ? s + Number(p.structure.basicSalary || 0) : s), 0);

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Salary Structure Setup</h1>
        <p className="mt-1 text-muted-foreground">Basic salary, allowances, deductions and the attendance policy of every teacher and staff member.</p>
      </div>
      <SchoolSelector ctrl={ctrl} hint="Salaries are managed here only — the school admin cannot see or edit them." />
      <FeeMsg msg={msg} onClose={() => setMsg(null)} />

      {!schoolId ? <SelectSchoolPrompt /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <KpiCard label="Teachers & staff" value={people.length} icon={Users} tone="info" />
            <KpiCard label="Structures configured" value={`${configured} / ${people.length}`} sub={people.length - configured > 0 ? `${people.length - configured} still missing` : "All set"} icon={BadgeDollarSign} tone={people.length - configured > 0 ? "warning" : "success"} />
            <KpiCard label="Basic salary bill / month" value={money(monthlyBill)} sub="Active structures, before allowances" icon={BadgeDollarSign} />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>People</CardTitle>
              <CardDescription>Click “Set up” for anyone without a structure — they are skipped when payroll is generated.</CardDescription>
              <div className="flex flex-wrap gap-2 pt-2">
                <div className="relative"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="w-64 pl-8" placeholder="Search name / email / designation" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
                <select value={role} onChange={(e) => setRole(e.target.value)} className="h-9 rounded-md border border-input bg-background px-3 text-sm">
                  <option value="">Teachers & staff</option><option value="teacher">Teachers</option><option value="staff">Staff</option>
                </select>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? <div className="flex items-center justify-center gap-2 p-10 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> Loading...</div> : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Basic</TableHead><TableHead className="text-right">Allowances</TableHead><TableHead className="text-right">Deductions</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {people.length === 0 ? <TableRow><TableCell colSpan={7} className="p-8 text-center text-muted-foreground">No teachers or staff found for this school.</TableCell></TableRow> : null}
                      {people.map((p) => {
                        const s = p.structure;
                        const a = s ? (s.allowances || []).reduce((t, x) => t + componentValue(x, s.basicSalary), 0) : 0;
                        const d = s ? (s.deductions || []).reduce((t, x) => t + componentValue(x, s.basicSalary), 0) : 0;
                        return (
                          <TableRow key={p.userId}>
                            <TableCell><div className="font-medium">{p.name}</div><div className="text-xs text-muted-foreground">{p.designation} · {p.email}</div></TableCell>
                            <TableCell><Badge variant="outline">{p.role}</Badge></TableCell>
                            <TableCell className="text-right">{s ? money(s.basicSalary) : "-"}</TableCell>
                            <TableCell className="text-right">{s ? money(a) : "-"}</TableCell>
                            <TableCell className="text-right">{s ? money(d) : "-"}</TableCell>
                            <TableCell>{!s ? <Badge variant="warning"><AlertCircle className="mr-1 h-3 w-3" />Not set</Badge> : s.isActive === false ? <Badge variant="secondary">Inactive</Badge> : <Badge variant="success">Active</Badge>}</TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1.5">
                                <Button size="sm" variant={s ? "outline" : "default"} onClick={() => setEditing(p)}>{s ? <><Pencil className="h-3.5 w-3.5" /> Edit</> : <><Plus className="h-3.5 w-3.5" /> Set up</>}</Button>
                                {s ? <Button size="sm" variant="outline" className="text-red-600" onClick={() => remove(p)}><Trash2 className="h-3.5 w-3.5" /></Button> : null}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <StructureDialog person={editing} onClose={() => setEditing(null)} onMsg={setMsg} onSaved={() => { setEditing(null); load(); }} />
    </div>
  );
}
