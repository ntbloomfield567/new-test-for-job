"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import DeleteCandidateButton from "@/components/admin/DeleteCandidateButton";

type CandidateRow = {
  id: string;
  candidate_id: string;
  result_id: string | null;
  full_name: string;
  job_role: string;
  job_experience: string;
  started_at: string | null;
  submitted_at: string | null;
  status: string;
  total_score: number | null;
  percentage: number | null;
  result_status: string | null;
};

type DashboardStats = {
  total_candidates: number;
  started: number;
  completed: number;
  expired: number;
  in_progress: number;
  average_score: number;
  pass_count: number;
  fail_count: number;
};

type DashboardData = {
  stats: DashboardStats;
  candidates: CandidateRow[];
};

export default function Dashboard() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [notice, setNotice] = useState("");
  const [loadError, setLoadError] = useState("");

  const loadDashboard = useCallback(async () => {
    const response = await fetch("/api/admin/dashboard");
    if (response.status === 401) {
      router.replace("/admin/login");
      return;
    }
    if (!response.ok) throw new Error("Dashboard could not be refreshed.");
    setData(await response.json());
    setLoadError("");
  }, [router]);

  useEffect(() => {
    let active = true;
    void fetch("/api/admin/dashboard")
      .then(async (response) => {
        if (!active) return;
        if (response.status === 401) {
          router.replace("/admin/login");
          return;
        }
        if (!response.ok) throw new Error("Dashboard request failed.");
        setData(await response.json());
      })
      .catch(() => {
        if (active) setLoadError("Dashboard data could not be loaded. Please try again.");
      });
    return () => {
      active = false;
    };
  }, [router]);

  async function handleDeleted(candidateId: string) {
    setNotice("Candidate and associated records were permanently deleted.");
    setData((current) =>
      current
        ? {
            ...current,
            candidates: current.candidates.filter(
              (candidate) => candidate.candidate_id !== candidateId,
            ),
          }
        : current,
    );
    try {
      await loadDashboard();
    } catch {
      setLoadError("Candidate deleted, but dashboard statistics could not refresh. Reload the page.");
    }
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
  }

  const filtered =
    data?.candidates.filter(
      (candidate) =>
        (candidate.full_name || "").toLowerCase().includes(query.toLowerCase()) &&
        (!role || (candidate.job_role || "").toLowerCase().includes(role.toLowerCase())),
    ) ?? [];

  if (!data) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#F3F6FC] text-[#374151]">
        {loadError || "Loading dashboard..."}
      </main>
    );
  }

  const cards: Array<[string, number | string]> = [
    ["Total candidates", data.stats.total_candidates],
    ["Assessments started", data.stats.started],
    ["Completed", data.stats.completed],
    ["Expired", data.stats.expired],
    ["In progress", data.stats.in_progress],
    ["Average score", `${Number(data.stats.average_score).toFixed(1)}%`],
    ["Pass count", data.stats.pass_count],
    ["Fail count", data.stats.fail_count],
  ];

  return (
    <main className="min-h-screen bg-[#F3F6FC] text-[#374151]">
      <header className="border-b border-[#D1D5DB] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="font-bold text-blue-950">Assessment Administration</div>
          <nav className="flex gap-5 text-sm font-semibold">
            <Link href="/admin/dashboard">Dashboard</Link>
            <Link href="/admin/settings">Settings</Link>
            <button onClick={logout}>Logout</button>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-8">
        <h1 className="text-2xl font-bold text-[#111827]">Dashboard overview</h1>
        {notice && (
          <p role="status" className="mt-4 rounded-lg bg-green-50 px-4 py-3 text-green-800">
            {notice}
          </p>
        )}
        {loadError && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-red-700">
            {loadError}
          </p>
        )}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map(([label, value]) => (
            <div
              key={label}
              className="rounded-xl border border-[#D1D5DB] bg-white p-5 shadow-sm"
            >
              <p className="text-sm text-[#6B7280]">{label}</p>
              <p className="mt-2 text-3xl font-bold text-[#111827]">{value}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-xl border border-[#D1D5DB] bg-white p-5 shadow-sm">
          <div className="flex flex-wrap gap-3">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search candidate name"
              className="rounded-lg border border-[#D1D5DB] px-4 py-2 text-[#1F2937]"
            />
            <input
              value={role}
              onChange={(event) => setRole(event.target.value)}
              placeholder="Filter job role"
              className="rounded-lg border border-[#D1D5DB] px-4 py-2 text-[#1F2937]"
            />
            <a
              href="/api/admin/export"
              className="ml-auto rounded-lg border border-[#D1D5DB] px-4 py-2 text-sm font-semibold text-[#1E40AF]"
            >
              Export CSV
            </a>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-slate-500">
                <tr>
                  {[
                    "Candidate",
                    "Job Role",
                    "Experience",
                    "Started",
                    "Submitted",
                    "Status",
                    "Score",
                    "Percentage",
                    "Result",
                    "Actions",
                  ].map((heading) => (
                    <th key={heading} className="px-3 py-3">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((candidate) => (
                  <tr key={candidate.id} className="border-b last:border-0">
                    <td className="px-3 py-3 font-semibold">{candidate.full_name}</td>
                    <td className="px-3 py-3">{candidate.job_role}</td>
                    <td className="px-3 py-3">{candidate.job_experience}</td>
                    <td className="px-3 py-3">
                      {candidate.started_at
                        ? new Date(candidate.started_at).toLocaleString()
                        : "-"}
                    </td>
                    <td className="px-3 py-3">
                      {candidate.submitted_at
                        ? new Date(candidate.submitted_at).toLocaleString()
                        : "-"}
                    </td>
                    <td className="px-3 py-3 capitalize">{candidate.status}</td>
                    <td className="px-3 py-3">{candidate.total_score ?? "-"}</td>
                    <td className="px-3 py-3">{candidate.percentage ?? "-"}</td>
                    <td className="px-3 py-3">{candidate.result_status ?? "-"}</td>
                    <td className="flex items-center gap-2 px-3 py-3">
                      {candidate.result_id && (
                        <Link
                          href={`/admin/results/${candidate.result_id}`}
                          className="rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm font-semibold text-[#1E40AF]"
                        >
                          View
                        </Link>
                      )}
                      <DeleteCandidateButton
                        candidateId={candidate.candidate_id}
                        candidateName={candidate.full_name}
                        jobRole={candidate.job_role}
                        onDeleted={() => handleDeleted(candidate.candidate_id)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && (
              <p className="py-10 text-center text-slate-500">No candidates found.</p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
