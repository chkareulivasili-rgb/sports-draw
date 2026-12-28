import Link from "next/link";
import { stamp } from "@/components/AdminFields";
import { collectionStats } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth";

export const metadata = { title: "Admin – Sports Draw" };

const size = (n: number | null) => (n === null ? "–" : n < 1024 ? `${n} B` : n < 1024 ** 2 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 ** 2).toFixed(1)} MB`);

export default async function AdminPage() {
  await requireAdmin();
  const stats = await collectionStats();
  const sum = (k: "total" | "week" | "month" | "size" | "indexes") => stats.reduce((n, s) => n + (s[k] ?? 0), 0);
  const tiles = [
    { label: "Records", value: sum("total").toLocaleString("en-GB") },
    { label: "Added in 7 days", value: sum("week").toLocaleString("en-GB") },
    { label: "Added in 30 days", value: sum("month").toLocaleString("en-GB") },
    { label: "Data and indexes", value: size(sum("size") + sum("indexes")) },
  ];
  return (
    <>
      <div className="page-head"><div><h1>Admin</h1><div className="muted">Every collection in the database. Open one to view, filter, create, edit or delete its records.</div></div></div>
      <dl className="admin-tiles">
        {tiles.map((t) => <div key={t.label} className="card"><dt className="muted small">{t.label}</dt><dd>{t.value}</dd></div>)}
      </dl>
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>Collection</th><th className="admin-num">Records</th><th className="admin-num">Added 7 days</th><th className="admin-num">Added 30 days</th><th className="admin-num">Data</th><th className="admin-num">Indexes</th><th>Last added</th></tr></thead>
          <tbody>
            {stats.map((s) => (
              <tr key={s.slug}>
                <td><Link href={`/admin/${s.slug}`}><b>{s.label}</b></Link></td>
                <td className="admin-num"><b>{s.total.toLocaleString("en-GB")}</b></td>
                <td className="admin-num">{s.week}</td>
                <td className="admin-num">{s.month}</td>
                <td className="admin-num">{size(s.size)}</td>
                <td className="admin-num">{size(s.indexes)}</td>
                <td className="small">{stamp(s.last)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
