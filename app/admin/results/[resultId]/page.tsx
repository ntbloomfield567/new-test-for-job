"use client";
import { Suspense } from "react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useParams } from "next/navigation";

function ResultDetailContent(){
 const params=useParams<{resultId:string}>(); const router=useRouter();
 const [data,setData]=useState<{candidate:{full_name:string;job_role:string;job_experience:string;total_score:number;total_questions:number;percentage:number;result_status:string};responses:Array<{position:number;marks:number;question_text:string;selected_option_index:number|null;options:string[];correct_answer_index:number;explanation:string}>}|null>(null);
 useEffect(()=>{fetch(`/api/admin/results/${params.resultId}`).then(async r=>{if(r.status===401){router.replace("/admin/login");return;}if(r.ok)setData(await r.json())})},[params.resultId,router]);
 if(!data)return <main className="grid min-h-screen place-items-center bg-[#F3F6FC] text-[#374151]">Loading result...</main>;
 return <main className="min-h-screen bg-[#F3F6FC] px-6 py-8 text-[#374151]"><div className="mx-auto max-w-6xl"><a href="/admin/dashboard" className="text-sm font-semibold text-blue-900">← Back to dashboard</a><div className="mt-4 rounded-xl border border-[#D1D5DB] bg-white p-6"><h1 className="text-2xl font-bold text-[#111827]">{data.candidate.full_name}</h1><p className="mt-2 text-[#374151]">{data.candidate.job_role} · {data.candidate.job_experience}</p><div className="mt-4 text-sm text-[#374151]">Score: <strong>{data.candidate.total_score}/{data.candidate.total_questions}</strong> · {Number(data.candidate.percentage).toFixed(1)}% · <strong>{data.candidate.result_status}</strong></div></div><div className="mt-6 space-y-3">{data.responses.map((r)=> <div key={r.position} className="rounded-xl border border-[#D1D5DB] bg-white p-5"><p className="text-sm font-semibold text-blue-800">Question {r.position} · Marks: {r.marks}</p><h2 className="mt-2 font-bold text-[#111827]">{r.question_text}</h2><div className="mt-3 grid gap-2 text-sm text-[#374151]"><p><strong>Selected:</strong> {r.selected_option_index==null?"Unanswered":r.options[r.selected_option_index]}</p><p><strong>Correct:</strong> {r.options[r.correct_answer_index]}</p><p><strong>Explanation:</strong> {r.explanation}</p></div></div>)}</div></div></main>;
}

export default function ResultDetail(){
 return <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#F3F6FC] text-[#374151]">Loading result...</main>}><ResultDetailContent /></Suspense>;
}
