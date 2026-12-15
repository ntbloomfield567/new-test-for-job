import Link from "next/link";
import Image from "next/image";

export default function Home() {
  return (
    <main className="min-h-screen bg-[#F3F6FC] text-[#374151]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3"><Image src="/logo.webp" alt="Company Logo" width={56} height={56} priority className="h-10 w-10 shrink-0 object-contain sm:h-14 sm:w-14" /><span className="font-semibold text-[#111827]">Electrical Technical Assessment</span></div>
          <Link href="/admin/login" className="text-sm font-semibold text-blue-900">Admin Login</Link>
        </div>
      </header>
      <section className="mx-auto grid min-h-[80vh] max-w-6xl items-center gap-12 px-6 py-16 md:grid-cols-2">
        <div><p className="mb-4 text-sm font-bold uppercase tracking-widest text-blue-700">Candidate portal</p><h1 className="text-4xl font-bold leading-tight text-[#111827] md:text-5xl">Professional electrical skills assessment</h1><p className="mt-6 max-w-xl text-lg leading-8 text-[#374151]">Complete a timed technical assessment covering electrical fundamentals, instruments, safety, and troubleshooting.</p><Link href="/register" className="mt-8 inline-flex rounded-lg bg-[#1E40AF] px-6 py-3 font-semibold text-white shadow-sm hover:bg-blue-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800">Begin Registration</Link></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/50"><h2 className="text-xl font-bold">Assessment overview</h2><div className="mt-6 grid grid-cols-2 gap-4"><div className="rounded-lg bg-slate-50 p-4"><span className="text-2xl font-bold">30</span><p className="text-sm text-slate-500">Questions</p></div><div className="rounded-lg bg-slate-50 p-4"><span className="text-2xl font-bold">25</span><p className="text-sm text-slate-500">Minutes</p></div></div></div>
      </section>
    </main>
  );
}
