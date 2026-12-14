"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

type LoginResponse = {
  ok?: boolean;
  error?: unknown;
};

export default function AdminLogin() {
  const router = useRouter();
  const submitting = useRef(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;

    submitting.current = true;
    setLoading(true);
    setError("");

    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: form.get("username"),
          password: form.get("password"),
        }),
      });
      const result = (await response.json().catch(() => null)) as LoginResponse | null;

      if (!response.ok) {
        setError(
          typeof result?.error === "string"
            ? result.error
            : `Sign-in failed (HTTP ${response.status}). Please try again.`,
        );
        return;
      }

      if (result?.ok !== true) {
        setError("The server returned an unexpected response. Please try again.");
        return;
      }

      router.push("/admin/dashboard");
    } catch {
      setError("Unable to reach the sign-in service. Check your connection and try again.");
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#F3F6FC] px-4 text-[#374151]">
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-2xl border border-[#D1D5DB] bg-white p-8 shadow-lg"
      >
        <p className="text-sm font-bold uppercase tracking-widest text-blue-700">
          Administration
        </p>
        <h1 className="mt-2 text-3xl font-bold text-[#111827]">Sign in</h1>
        <div className="mt-8 space-y-5">
          <div>
            <label
              className="mb-2 block text-sm font-semibold text-[#374151]"
              htmlFor="username"
            >
              Username
            </label>
            <input
              id="username"
              name="username"
              autoComplete="username"
              required
              className="w-full rounded-lg border border-[#D1D5DB] px-4 py-3 text-[#1F2937]"
            />
          </div>
          <div>
            <label
              className="mb-2 block text-sm font-semibold text-[#374151]"
              htmlFor="password"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className="w-full rounded-lg border border-[#D1D5DB] px-4 py-3 text-[#1F2937]"
            />
          </div>
          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </p>
          )}
          <button
            disabled={loading}
            className="w-full rounded-lg bg-[#1E40AF] px-5 py-3 font-semibold text-white hover:bg-blue-900 disabled:bg-blue-800 disabled:text-white"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </div>
      </form>
    </main>
  );
}
