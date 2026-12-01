import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Printer, X } from "lucide-react";
import { Button } from "../ui/button";
import PayslipSheet from "./PayslipSheet";

// Same overlay + body.fee-print-mode mechanism as the fee receipt/ledger modal, so only the payslip is printed
// (use the browser's "Save as PDF" destination to download it).
export default function PayslipPrintModal({ open, onClose, payslip, school }) {
  useEffect(() => {
    if (!open) return undefined;
    document.body.classList.add("fee-print-mode");
    return () => document.body.classList.remove("fee-print-mode");
  }, [open]);
  if (!open || !payslip) return null;
  return createPortal(
    <div className="fee-overlay fixed inset-0 z-[60] flex items-start justify-center overflow-auto bg-black/70 p-4">
      <div className="fee-modal-card my-6 w-full max-w-4xl rounded-xl bg-background shadow-2xl">
        <div className="fee-no-print flex flex-wrap items-center justify-between gap-2 border-b p-3">
          <div className="font-semibold">Payslip · {payslip.payslipNo}</div>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => window.setTimeout(() => window.print(), 80)}><Printer className="h-4 w-4" /> Print / Save PDF</Button>
            <Button size="sm" variant="outline" onClick={onClose}><X className="h-4 w-4" /> Close</Button>
          </div>
        </div>
        <div className="fee-doc-body overflow-auto bg-muted/30 p-4">
          <PayslipSheet payslip={payslip} school={school} />
        </div>
      </div>
    </div>,
    document.body
  );
}
