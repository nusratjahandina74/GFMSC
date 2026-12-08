import { useEffect, useState } from "react";
import { School as SchoolIcon } from "lucide-react";
import { listSchools } from "../../api/schools";
import { getFinanceSchool, setFinanceSchool, subscribeFinanceSchool } from "../../api/schoolScope";

// The selected school for the finance consoles (HR & Payroll, Accounts, Fees). Persisted per tab and stamped
// onto every finance request by api/client.js; the server validates it and pins the tenant context to it.
export function useFinanceSchool() {
  const [schoolId, setId] = useState(getFinanceSchool());
  const [schools, setSchools] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => subscribeFinanceSchool(setId), []);
  useEffect(() => {
    let alive = true;
    listSchools()
      .then((d) => { if (alive) setSchools((d.schools || []).filter((s) => s.isActive !== false)); })
      .catch(() => { if (alive) setSchools([]); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const school = schools.find((s) => String(s._id) === String(schoolId)) || null;
  // a remembered id that no longer exists is treated as "nothing selected"
  const valid = Boolean(school);
  return { schoolId: valid ? schoolId : "", school, schools, loading, setSchool: setFinanceSchool };
}

export default function SchoolSelector({ ctrl, hint = "All figures below belong to this school only." }) {
  const { schoolId, schools, loading, setSchool } = ctrl;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3 shadow-sm">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <SchoolIcon className="h-4 w-4 text-primary" /> School
      </div>
      <select
        value={schoolId}
        onChange={(e) => setSchool(e.target.value)}
        disabled={loading}
        className="h-9 min-w-[16rem] rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      >
        <option value="">{loading ? "Loading schools..." : "Select a school..."}</option>
        {schools.map((s) => (
          <option key={s._id} value={s._id}>{s.name}</option>
        ))}
      </select>
      <span className="text-xs text-muted-foreground">{hint}</span>
    </div>
  );
}

export function SelectSchoolPrompt({ text = "Select a school above to continue." }) {
  return (
    <div className="rounded-xl border border-dashed p-12 text-center text-muted-foreground">{text}</div>
  );
}
