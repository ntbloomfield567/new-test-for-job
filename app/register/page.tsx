"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function RegisterPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true); setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/candidates/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: form.get("fullName"),
          jobRole: form.get("jobRole"),
          jobExperience: form.get("jobExperience"),
        }),
      });
      const data = await response.json();
      if (!response.ok) setError(data.error || "Registration failed.");
      else router.push(data.nextStep);
    } catch {
      setError("Registration could not be completed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }
  return (
    <main className="min-h-screen bg-[#F3F6FC] px-4 py-12 text-[#374151]">
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-lg">
        <p className="text-sm font-bold uppercase tracking-widest text-blue-700">Candidate registration</p><h1 className="mt-2 text-3xl font-bold">Create assessment session</h1>
        <form onSubmit={submit} className="mt-8 space-y-5">
          {[["fullName","Full Name","Enter full name"],["jobRole","Job Role","Enter job role"],["jobExperience","Job Experience","For example: 3 years"]].map(([name,label,placeholder]) => (
            <div key={name}><label htmlFor={name} className="mb-2 block text-sm font-semibold text-[#374151]">{label}</label><input id={name} name={name} required maxLength={100} placeholder={placeholder} className="w-full rounded-lg border border-[#D1D5DB] px-4 py-3 text-[#1F2937] outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-100" /></div>
          ))}
          {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <button disabled={submitting} className="w-full rounded-lg bg-[#1E40AF] px-5 py-3 font-semibold text-white hover:bg-blue-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800 disabled:bg-blue-800 disabled:text-white">{submitting ? "Creating session..." : "Continue"}</button>
        </form>
      </div>
    </main>
  );
}
