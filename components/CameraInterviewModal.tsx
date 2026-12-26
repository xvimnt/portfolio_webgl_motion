"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Camera } from "lucide-react";
import { LangCode, TRANSLATIONS } from "@/lib/i18n";

interface CameraInterviewModalProps {
  open: boolean;
  lang: LangCode;
  onAccept: () => Promise<void>;
  onDismiss: () => void;
}

export default function CameraInterviewModal({
  open,
  lang,
  onAccept,
  onDismiss,
}: CameraInterviewModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!open || !mounted) return null;

  const t = (TRANSLATIONS[lang] || TRANSLATIONS.en).modal;

  const handleAccept = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onAccept();
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-interview-title"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#060911]/72 backdrop-blur-md p-4"
    >
      <div className="w-full max-w-md rounded-3xl bg-[#0d1320]/90 backdrop-blur-xl p-6 sm:p-8 shadow-[0_24px_80px_rgba(0,0,0,0.62)] ring-1 ring-[#94a3c2]/22">
        <div className="mb-4 inline-flex size-11 items-center justify-center rounded-2xl bg-[#121a2b] ring-1 ring-[#94a3c2]/18 text-[#9ab0d4]">
          <Camera className="size-5" aria-hidden="true" />
        </div>
        <h2
          id="camera-interview-title"
          className="font-serif text-2xl sm:text-[26px] font-normal tracking-tight text-[#f2f0ec]"
        >
          {t.title}
        </h2>
        <p className="mt-2.5 text-sm sm:text-[15px] leading-relaxed text-[#b2bac9]">
          {t.description}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={handleAccept}
            className="w-full rounded-full bg-[#9ab0d4] px-5 py-3 text-sm font-semibold text-[#060911] transition hover:bg-[#b8c9e6] disabled:opacity-60 cursor-pointer"
          >
            {submitting ? t.loading : t.accept}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onDismiss}
            className="w-full rounded-full bg-[#121a2b] ring-1 ring-[#94a3c2]/15 px-5 py-2.5 text-sm font-medium text-[#b2bac9] transition hover:bg-[#19243b] hover:text-[#f2f0ec] cursor-pointer"
          >
            {t.dismiss}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
