import { useState } from "react";
import type { Lang } from "../../../shared/types";
import { api } from "../api";
import { STRINGS } from "../i18n/strings";

export default function FeedbackBox({ lang, page, participantName }: { lang: Lang; page: string; participantName?: string }) {
  const s = STRINGS[lang].feedback;
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  const send = async () => {
    setStatus("sending");
    try {
      await api.sendFeedback({ message, page, lang, participantName });
      setMessage("");
      setOpen(false);
      setStatus("sent");
    } catch {
      setStatus("failed"); // keep the text so it can be re-sent
    }
  };

  if (!open) {
    return (
      <div className="mt-3">
        {status === "sent" && (
          <p role="status" className="text-sm text-green-700 mb-2">
            {s.thanks}
          </p>
        )}
        <button className="btn-secondary text-xs" onClick={() => setOpen(true)}>
          {s.open}
        </button>
      </div>
    );
  }

  return (
    <div className="mt-3 max-w-xl mx-auto px-4 text-left">
      <label className="block text-sm text-slate-600 mb-2">
        {s.prompt}
        <textarea className="input mt-2" rows={4} maxLength={4000} value={message} onChange={(e) => setMessage(e.target.value)} autoFocus />
      </label>
      {status === "failed" && (
        <p role="alert" className="text-sm text-red-600 mb-2">
          {s.failed}
        </p>
      )}
      <div className="flex gap-2 justify-end">
        <button className="btn-ghost text-xs" onClick={() => setOpen(false)}>
          {s.cancel}
        </button>
        <button className="btn-primary text-xs" onClick={send} disabled={!message.trim() || status === "sending"}>
          {s.send}
        </button>
      </div>
    </div>
  );
}
