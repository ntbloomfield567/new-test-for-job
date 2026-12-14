"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";

type Question = {
  id: string;
  position: number;
  text: string;
  options: string[];
  selectedOption: number | null;
};

type Exam = {
  status: string;
  candidateName: string;
  expiresAt: string | null;
  questions: Question[];
};

function AssessmentContent() {
  const params = useParams<{ sessionId: string }>();
  const router = useRouter();
  const [exam, setExam] = useState<Exam | null>(null);
  const [current, setCurrent] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [requestError, setRequestError] = useState("");
  const submittingRef = useRef(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const response = await fetch(`/api/exams/${params.sessionId}`);
      if (!active) return;
      if (response.status === 401) {
        router.replace("/register");
      } else if (response.ok) {
        setExam(await response.json());
      }
    })();
    return () => {
      active = false;
    };
  }, [params.sessionId, router]);

  const submit = useCallback(
    async (auto = false) => {
      if (submittingRef.current) return;
      if (
        !auto &&
        !window.confirm("Submit this assessment? You will not be able to change answers afterward.")
      ) {
        return;
      }
      submittingRef.current = true;
      setSubmitting(true);
      setRequestError("");
      try {
        const response = await fetch(`/api/exams/${params.sessionId}/submit`, {
          method: "POST",
        });
        if (!response.ok) {
          setRequestError(
            auto
              ? "Automatic submission could not be confirmed. Please keep this page open and retry."
              : "Submission could not be completed. Please try again.",
          );
          submittingRef.current = false;
          setSubmitting(false);
          return;
        }
        router.push("/submission-success");
      } catch {
        setRequestError(
          auto
            ? "Automatic submission could not be confirmed. Please keep this page open and retry."
            : "Submission could not be completed. Please try again.",
        );
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [params.sessionId, router],
  );

  useEffect(() => {
    if (!exam?.expiresAt) return;
    const timer = setInterval(() => {
      const seconds = Math.max(
        0,
        Math.floor((new Date(exam.expiresAt!).getTime() - Date.now()) / 1000),
      );
      setRemaining(seconds);
      if (seconds === 0) submit(true);
    }, 1000);
    return () => clearInterval(timer);
  }, [exam?.expiresAt, submit]);

  async function saveAnswer(questionId: string, optionIndex: number) {
    if (saving) return;
    setSaving(true);
    setRequestError("");
    try {
      const response = await fetch(`/api/exams/${params.sessionId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId, optionIndex }),
      });
      if (!response.ok) {
        setRequestError("Your answer could not be saved. Please try again.");
        return;
      }
      setExam((old) =>
        old
          ? {
              ...old,
              questions: old.questions.map((question) =>
                question.id === questionId
                  ? { ...question, selectedOption: optionIndex }
                  : question,
              ),
            }
          : old,
      );
    } catch {
      setRequestError("Your answer could not be saved. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  if (!exam) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#F3F6FC] text-[#374151]">
        Loading assessment...
      </main>
    );
  }
  if (exam.status === "submitted" || exam.status === "expired") router.push("/submission-success");

  const question = exam.questions[current];
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;

  return (
    <main className="min-h-screen bg-[#F3F6FC] text-[#374151]">
      <header className="border-b border-[#D1D5DB] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4">
          <div>
            <p className="text-sm font-bold text-[#111827]">
              Electrical Technical Assessment
            </p>
            <p className="mt-1 text-sm font-medium text-[#374151]">{exam.candidateName}</p>
          </div>
          <div
            aria-label={`Time remaining: ${minutes} minutes ${seconds} seconds`}
            className="shrink-0 rounded-lg bg-slate-950 px-4 py-2 font-mono text-xl font-bold text-white"
          >
            {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-5 py-6 lg:grid-cols-[1fr_280px]">
        <section className="rounded-xl border border-[#D1D5DB] bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold text-blue-800">
            Question {current + 1} of {exam.questions.length}
          </p>
          <h1 className="mt-4 text-xl font-bold leading-8 text-[#111827]">
            {question?.text}
          </h1>

          {requestError && (
            <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              {requestError}
            </p>
          )}

          <div className="mt-6 space-y-3">
            {question?.options.map((option, index) => {
              const selected = question.selectedOption === index;
              return (
                <button
                  key={index}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => saveAnswer(question.id, index)}
                  disabled={saving}
                  className={`flex w-full items-center gap-3 rounded-lg border px-4 py-4 text-left text-[#1F2937] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800 disabled:cursor-wait ${
                    selected
                      ? "border-blue-700 bg-blue-50 ring-2 ring-blue-100"
                      : "border-[#D1D5DB] bg-white hover:border-slate-500"
                  }`}
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#9CA3AF] bg-white text-sm font-bold text-[#1F2937]">
                    {String.fromCharCode(65 + index)}
                  </span>
                  <span className="text-[#1F2937]">{option}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-8 flex justify-between gap-3">
            <button
              type="button"
              disabled={current === 0}
              onClick={() => setCurrent((value) => value - 1)}
              className="rounded-lg border border-[#D1D5DB] bg-white px-5 py-2.5 font-semibold text-[#374151] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800 disabled:bg-slate-100 disabled:text-slate-700"
            >
              Previous
            </button>
            {current < exam.questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrent((value) => value + 1)}
                className="rounded-lg bg-[#1E40AF] px-5 py-2.5 font-semibold text-white hover:bg-blue-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800"
              >
                Next
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void submit(false)}
                disabled={submitting}
                className="rounded-lg bg-[#1E40AF] px-5 py-2.5 font-semibold text-white hover:bg-blue-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800 disabled:cursor-wait disabled:bg-blue-800"
              >
                {submitting ? "Submitting..." : "Submit Test"}
              </button>
            )}
          </div>
        </section>

        <aside className="rounded-xl border border-[#D1D5DB] bg-white p-5 shadow-sm">
          <h2 className="font-bold text-[#111827]">Question navigation</h2>
          <div className="mt-4 grid grid-cols-5 gap-2">
            {exam.questions.map((item, index) => {
              const isCurrent = current === index;
              const isAnswered = item.selectedOption !== null;
              const status = isCurrent
                ? "current"
                : isAnswered
                  ? "answered"
                  : "unanswered";
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`Question ${index + 1}, ${status}`}
                  aria-current={isCurrent ? "step" : undefined}
                  onClick={() => setCurrent(index)}
                  className={`h-10 rounded-md border text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800 ${
                    isCurrent
                      ? "border-[#1E40AF] bg-[#1E40AF] text-white"
                      : isAnswered
                        ? "border-emerald-300 bg-emerald-100 text-emerald-900"
                        : "border-[#D1D5DB] bg-[#F3F6FC] text-[#374151] hover:bg-slate-200"
                  }`}
                >
                  {index + 1}
                </button>
              );
            })}
          </div>
          <ul className="mt-5 space-y-2 text-sm text-[#374151]">
            <li className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm bg-[#1E40AF]" aria-hidden="true" />
              Current
            </li>
            <li className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm bg-emerald-100 ring-1 ring-emerald-300" aria-hidden="true" />
              Answered
            </li>
            <li className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm bg-[#F3F6FC] ring-1 ring-[#D1D5DB]" aria-hidden="true" />
              Unanswered
            </li>
          </ul>
        </aside>
      </div>
    </main>
  );
}

export default function AssessmentPage() {
  return (
    <Suspense
      fallback={
        <main className="grid min-h-screen place-items-center bg-[#F3F6FC] text-[#374151]">
          Loading assessment...
        </main>
      }
    >
      <AssessmentContent />
    </Suspense>
  );
}
