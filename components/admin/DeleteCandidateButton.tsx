"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  candidateId: string;
  candidateName: string;
  jobRole: string;
  onDeleted?: () => void | Promise<void>;
};

export default function DeleteCandidateButton({
  candidateId,
  candidateName,
  jobRole,
  onDeleted,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState("");
  const confirmationRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) confirmationRef.current?.focus();
  }, [isOpen]);

  async function deleteCandidate() {
    if (!confirmed || isDeleting) return;
    setIsDeleting(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/candidates/${candidateId}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setError(body?.error || "Candidate could not be deleted. Please try again.");
        return;
      }
      setIsOpen(false);
      setConfirmed(false);
      await onDeleted?.();
    } catch {
      setError("Candidate could not be deleted. Check your connection and try again.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError("");
          setConfirmed(false);
          setIsOpen(true);
        }}
        className="rounded-lg border border-red-300 bg-white px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
      >
        Delete Candidate
      </button>
      {isOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-candidate-title"
            aria-describedby="delete-candidate-description"
            className="w-full max-w-lg rounded-xl bg-white p-6 text-[#1F2937] shadow-xl"
          >
            <h2 id="delete-candidate-title" className="text-xl font-bold text-[#111827]">
              Delete candidate?
            </h2>
            <p className="mt-4">
              <strong>{candidateName}</strong> · {jobRole}
            </p>
            <p id="delete-candidate-description" className="mt-3 text-sm text-red-700">
              This permanently deletes the candidate and all associated examination sessions,
              answers, and results. This action cannot be undone.
            </p>
            <label className="mt-5 flex items-start gap-3 text-sm">
              <input
                ref={confirmationRef}
                type="checkbox"
                checked={confirmed}
                disabled={isDeleting}
                onChange={(event) => setConfirmed(event.target.checked)}
                className="mt-1"
              />
              <span>
                I understand this permanently deletes {candidateName}&apos;s candidate and
                assessment records.
              </span>
            </label>
            {error && (
              <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                disabled={isDeleting}
                className="rounded-lg border border-[#D1D5DB] px-4 py-2 text-sm font-semibold disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={deleteCandidate}
                disabled={!confirmed || isDeleting}
                className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isDeleting ? "Deleting…" : "Confirm permanent deletion"}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
