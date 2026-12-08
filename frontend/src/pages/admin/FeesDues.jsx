import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Wallet, TrendingUp, AlertCircle, ShieldCheck, Layers, History, KeyRound, RefreshCw, Printer } from "lucide-react";
import { FeeMsg, KpiCard } from "../../components/fees/FeeCommon";
import { money } from "../../components/fees/feeUtils";
import FeeSetupTab from "../../components/fees/FeeSetupTab";
import RosterTab from "../../components/fees/RosterTab";
import CollectPaymentModal from "../../components/fees/CollectPaymentModal";
import TransactionsTab from "../../components/fees/TransactionsTab";
import GatewayConfigTab from "../../components/fees/GatewayConfigTab";
import FeePrintModal from "../../components/fees/FeePrintModal";
import { Button } from "../../components/ui/button";
import SchoolSelector, { SelectSchoolPrompt, useFinanceSchool } from "../../components/finance/SchoolSelector";
import { getFeesContext, getDashboard, getPayment, getLedger, listManualPayments } from "../../api/feesDues";
import { getReportSettings } from "../../api/reportCards";

// ---------------------------------------------------------------------------
// Accounts & Fees — Fees & Collection console (SUPER ADMIN ONLY).
//
// Centralised finance: the school admin has no fee screen at all. The super admin
// picks ONE school (api/client.js then stamps its id on every request and the
// backend pins the tenant context to it) and works its fee heads & structures,
// roster + cash counter + ledgers, transactions / manual approvals / audit, and
// the per-school gateway credentials. Nothing is computed locally.
// ---------------------------------------------------------------------------
export default function AdminFeesDues() {
  const ctrl = useFinanceSchool();
  const { schoolId, school } = ctrl;

  const [ctx, setCtx] = useState(null);
  const [ctxLoading, setCtxLoading] = useState(false);
  const [msg, setMsg] = useState(null);
  const [settings, setSettings] = useState(null);

  const [tab, setTab] = useState("setup");
  const [dash, setDash] = useState(null);
  const [pendingManual, setPendingManual] = useState(0);
  const [reloadToken, setReloadToken] = useState(0);
  const [focusSection, setFocusSection] = useState("manual");

  const [collectStudent, setCollectStudent] = useState(null);
  const [collectOpen, setCollectOpen] = useState(false);
  const [print, setPrint] = useState(null);
  const [printBusy, setPrintBusy] = useState(false);

  const onMsg = useCallback((m) => setMsg(m), []);

  const tabs = useMemo(
    () => [
      { id: "setup", label: "Fee Heads & Structures", icon: Layers },
      { id: "roster", label: "Roster & Collect", icon: Wallet },
      { id: "transactions", label: "Transactions & Audit", icon: History },
      { id: "gateway", label: "Gateway Config", icon: KeyRound },
    ],
    []
  );

  // Context (classes, sections, fee heads) of the selected school.
  useEffect(() => {
    if (!schoolId) { setCtx(null); return undefined; }
    let alive = true;
    (async () => {
      setCtxLoading(true);
      try {
        const res = await getFeesContext({ schoolId });
        if (alive) setCtx(res.data || null);
      } catch (e) {
        if (alive) setMsg({ type: "error", text: e?.response?.data?.message || "Failed to load the fees workspace." });
      } finally {
        if (alive) setCtxLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [schoolId]);

  const loadDashboard = useCallback(async () => {
    try { setDash((await getDashboard()).data?.dashboard || null); } catch { setDash(null); }
  }, []);
  const loadPendingManual = useCallback(async () => {
    try { setPendingManual((await listManualPayments({ status: "PENDING_VERIFICATION", limit: 1 })).data?.total || 0); } catch { setPendingManual(0); }
  }, []);

  useEffect(() => {
    if (!schoolId || !ctx || ctx.needSchool) return;
    loadDashboard();
    loadPendingManual();
  }, [schoolId, ctx, reloadToken, loadDashboard, loadPendingManual]);

  // Receipt / ledger branding (logo, principal signature) of the selected school.
  useEffect(() => {
    if (!schoolId) { setSettings(null); return undefined; }
    let alive = true;
    getReportSettings({ schoolId })
      .then((res) => { if (alive) setSettings(res.data?.settings || null); })
      .catch(() => { if (alive) setSettings(null); });
    return () => { alive = false; };
  }, [schoolId]);

  const brandSchool = useMemo(
    () => ({
      name: school?.name || "",
      address: school?.address || "",
      phone: school?.phone || "",
      logoUrl: settings?.logoUrl || "",
      signatureUrl: settings?.principalSignatureUrl || "",
      signatureTitle: settings?.principalTitle || "Principal",
    }),
    [school, settings]
  );

  const refreshAll = useCallback(() => {
    setReloadToken((t) => t + 1);
    if (schoolId) { loadDashboard(); loadPendingManual(); }
  }, [schoolId, loadDashboard, loadPendingManual]);

  const openCollect = (student) => { setCollectStudent(student); setCollectOpen(true); };
  const handlePaid = (receipt) => {
    setCollectOpen(false); setCollectStudent(null); refreshAll();
    if (receipt) setPrint({ mode: "receipt", receipt, ledger: null });
  };

  const openReceiptById = async (paymentId) => {
    if (!paymentId) return;
    setPrintBusy(true);
    try {
      const receipt = (await getPayment(paymentId)).data?.receipt;
      if (receipt) setPrint({ mode: "receipt", receipt, ledger: null });
      else onMsg({ type: "error", text: "Receipt not found." });
    } catch (e) { onMsg({ type: "error", text: e?.response?.data?.message || "Failed to load the receipt." }); }
    finally { setPrintBusy(false); }
  };

  const openLedger = async (student) => {
    const identifier = student?.studentId || student?._id;
    if (!identifier) return;
    setPrintBusy(true);
    try {
      const ledger = (await getLedger(identifier, { className: student.className, section: student.section })).data?.ledger;
      if (ledger) setPrint({ mode: "ledger", receipt: null, ledger });
      else onMsg({ type: "error", text: "Ledger not found for this student." });
    } catch (e) { onMsg({ type: "error", text: e?.response?.data?.message || "Failed to load the student ledger." }); }
    finally { setPrintBusy(false); }
  };

  const goToApprovals = () => { setFocusSection("manual"); setTab("transactions"); };
  const ready = Boolean(schoolId && ctx && !ctx.needSchool);

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Fees &amp; Collection</h1>
          <p className="mt-1 text-muted-foreground">Configure fee heads, generate invoices, collect payments and print money receipts &amp; ledgers.</p>
        </div>
        <Button variant="outline" size="sm" onClick={refreshAll} disabled={ctxLoading || !schoolId}>
          <RefreshCw className={`h-4 w-4 ${ctxLoading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      <SchoolSelector ctrl={ctrl} hint="Students, fees and receipts below belong to this school only." />
      <FeeMsg msg={msg} onClose={() => setMsg(null)} />

      {!schoolId ? (
        <SelectSchoolPrompt text="Select a school above to manage its fees." />
      ) : ctxLoading && !ctx ? (
        <div className="flex items-center justify-center gap-2 p-16 text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin" /> Loading the fees workspace...</div>
      ) : ready ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Today's Collection" value={money(dash?.today?.collection || 0)} sub={`${dash?.today?.receipts || 0} receipt(s) today`} icon={Wallet} tone="success" />
            <KpiCard label="This Month's Collection" value={money(dash?.month?.collection || 0)} sub={`${dash?.month?.receipts || 0} receipt(s) this month`} icon={TrendingUp} tone="info" />
            <KpiCard label="Total Pending Dues" value={money(dash?.dues?.total || 0)} sub={`${dash?.dues?.students || 0} student(s) · ${dash?.dues?.invoices || 0} invoice(s)`} icon={AlertCircle} tone="danger" />
            <button type="button" onClick={goToApprovals} className="w-full text-left" title="Review pending manual TrxID approvals">
              <KpiCard label="Pending Manual TrxID" value={pendingManual} sub="Awaiting verification — click to review" icon={ShieldCheck} tone={pendingManual > 0 ? "warning" : "default"} />
            </button>
          </div>

          <div className="flex flex-wrap gap-2 border-b pb-2">
            {tabs.map((t) => {
              const Icon = t.icon;
              return (
                <button key={t.id} type="button" onClick={() => setTab(t.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"}`}>
                  <Icon className="h-4 w-4" /> {t.label}
                </button>
              );
            })}
          </div>

          {/* key=schoolId: switching school remounts every tab so no stale rows of another school can linger */}
          <div key={schoolId}>
            {tab === "setup" ? <FeeSetupTab ctx={ctx} onMsg={onMsg} /> : null}
            {tab === "roster" ? <RosterTab ctx={ctx} onCollect={openCollect} onLedger={openLedger} reloadToken={reloadToken} /> : null}
            {tab === "transactions" ? <TransactionsTab ctx={ctx} onMsg={onMsg} focusSection={focusSection} reloadToken={reloadToken} onPrintReceipt={openReceiptById} /> : null}
            {tab === "gateway" ? <GatewayConfigTab schoolId={schoolId} readOnly={false} onMsg={onMsg} /> : null}
          </div>
        </>
      ) : null}

      <CollectPaymentModal
        open={collectOpen}
        onClose={() => { setCollectOpen(false); setCollectStudent(null); }}
        student={collectStudent}
        heads={ctx?.heads || []}
        onPaid={handlePaid}
      />

      <FeePrintModal
        open={Boolean(print)}
        onClose={() => setPrint(null)}
        mode={print?.mode || "receipt"}
        receipt={print?.receipt || null}
        ledger={print?.ledger || null}
        school={brandSchool}
      />

      {printBusy && !print ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50">
          <div className="flex items-center gap-2 rounded-lg bg-background px-5 py-3 text-sm shadow-xl"><Printer className="h-4 w-4" /> Preparing document...</div>
        </div>
      ) : null}
    </div>
  );
}
