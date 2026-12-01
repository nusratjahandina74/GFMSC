import { money, fmtDate, monthLabel } from "../fees/feeUtils";

const Row = ({ label, value, bold }) => (
  <tr className={bold ? "font-bold" : ""}>
    <td className="border px-3 py-1.5">{label}</td>
    <td className="border px-3 py-1.5 text-right">{value}</td>
  </tr>
);

// Printable A4 payslip. Re-uses the fee-print CSS (`fee-ledger-sheet` = A4 portrait, one page).
export default function PayslipSheet({ payslip, school }) {
  if (!payslip) return null;
  const p = payslip;
  const a = p.attendance || {};
  return (
    <div className="fee-ledger-sheet mx-auto w-full max-w-[794px] bg-white p-8 text-[13px] text-black shadow">
      <div className="border-b-2 border-black pb-3 text-center">
        <div className="text-xl font-bold uppercase">{school?.name || "School"}</div>
        {school?.address ? <div className="text-xs">{school.address}</div> : null}
        {school?.phone ? <div className="text-xs">Phone: {school.phone}</div> : null}
        <div className="mt-2 inline-block rounded border border-black px-4 py-0.5 text-sm font-semibold tracking-wide">
          PAYSLIP — {monthLabel(p.month).toUpperCase()}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1">
        <div><b>Name:</b> {p.name}</div>
        <div><b>Payslip No:</b> {p.payslipNo}</div>
        <div><b>Designation:</b> {p.designation || "-"}</div>
        <div><b>Type:</b> {p.role === "teacher" ? "Teacher" : "Staff"}</div>
        <div><b>Email:</b> {p.email || "-"}</div>
        <div><b>Status:</b> {p.status === "PAID" ? `PAID on ${fmtDate(p.paidAt)}` : "UNPAID"}</div>
        {p.status === "PAID" ? <div className="col-span-2"><b>Method:</b> {p.paymentMethod}{p.paymentRef ? ` · Ref: ${p.paymentRef}` : ""}</div> : null}
      </div>

      <div className="mt-4 grid grid-cols-7 gap-2 text-center text-xs">
        {[["Working days", a.workingDays], ["Present", a.presentDays], ["Late", a.lateDays], ["Leave", a.leaveDays], ["Absent", a.absentDays], ["Unmarked", a.unmarkedDays], ["Counted", a.countedDays]].map(([k, v]) => (
          <div key={k} className="rounded border p-1.5"><div className="font-bold">{v ?? 0}</div><div className="text-[10px] uppercase text-gray-600">{k}</div></div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <table className="w-full border-collapse">
          <thead><tr><th colSpan={2} className="border bg-gray-100 px-3 py-1.5 text-left">Earnings</th></tr></thead>
          <tbody>
            <Row label="Basic salary" value={money(p.basicSalary)} />
            {(p.allowances || []).map((x, i) => <Row key={i} label={x.name} value={money(x.amount)} />)}
            <Row label="Gross pay" value={money(p.grossPay)} bold />
          </tbody>
        </table>
        <table className="w-full border-collapse">
          <thead><tr><th colSpan={2} className="border bg-gray-100 px-3 py-1.5 text-left">Deductions</th></tr></thead>
          <tbody>
            {(p.deductions || []).map((x, i) => <Row key={i} label={x.name} value={money(x.amount)} />)}
            {p.absenceDeduction > 0 ? <Row label={`Absence (${a.absentDays} day)`} value={money(p.absenceDeduction)} /> : null}
            {p.lateDeduction > 0 ? <Row label="Late arrivals" value={money(p.lateDeduction)} /> : null}
            <Row label="Total deductions" value={money(p.totalDeductions)} bold />
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between rounded border-2 border-black px-4 py-2 text-base font-bold">
        <span>NET PAY</span><span>{money(p.netPay)}</span>
      </div>
      {p.note ? <div className="mt-2 text-xs"><b>Note:</b> {p.note}</div> : null}

      <div className="mt-14 flex justify-between text-xs">
        <div className="w-44 border-t border-black pt-1 text-center">Employee signature</div>
        <div className="w-44 border-t border-black pt-1 text-center">Authorised signature</div>
      </div>
      <div className="mt-6 text-center text-[10px] text-gray-500">Computer-generated payslip · Generated {fmtDate(p.generatedAt)}</div>
    </div>
  );
}
