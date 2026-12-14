"use client";
import { Suspense } from "react";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function InstructionsContent() {
  const router = useRouter();
  const params = useSearchParams();
  const [starting,setStarting] = useState(false);
  const sessionId=params.get("session");
  useEffect(()=>{ if(!sessionId) router.replace("/register"); },[sessionId,router]);
  async function start(){ if(!sessionId||starting)return; setStarting(true); const response=await fetch(`/api/exams/${sessionId}/start`,{method:"POST"}); if(response.ok)router.push(`/assessment/${sessionId}`); else setStarting(false); }
  return (
    <main className="min-h-screen bg-[#F3F6FC] px-4 py-10 text-[#374151]"><div className="mx-auto max-w-3xl rounded-2xl border border-[#D1D5DB] bg-white p-8 shadow-lg">
      <p className="text-sm font-bold uppercase tracking-widest text-blue-700">Before you begin</p><h1 className="mt-2 text-3xl font-bold">Electrical Technical Assessment</h1>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">{[["30","Total questions"],["25","Minutes"],["4","Options per question"]].map(([value,label])=><div key={label} className="rounded-lg border border-slate-200 p-5 text-center"><strong className="text-2xl text-blue-900">{value}</strong><p className="mt-1 text-sm text-slate-500">{label}</p></div>)}</div>
      <ul className="mt-8 space-y-3 text-[#374151]"><li>Choose one answer per question. You may navigate and change answers before submission.</li><li>The timer begins only after you press Start Test.</li><li>The assessment submits automatically when the server-controlled deadline expires.</li><li>Results will not be displayed to candidates.</li></ul>
      <button onClick={start} disabled={starting||!sessionId} className="mt-8 w-full rounded-lg bg-[#1E40AF] px-6 py-3 font-semibold text-white hover:bg-blue-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800 disabled:bg-blue-800 disabled:text-white">{starting?"Starting assessment...":"Start Test"}</button>
    </div></main>
  );
}

export default function InstructionsPage() {
  return <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#F3F6FC] text-[#374151]">Loading...</main>}><InstructionsContent /></Suspense>;
}
