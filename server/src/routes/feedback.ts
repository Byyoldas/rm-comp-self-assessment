import { Router } from "express";
import { addFeedback } from "../store/feedbackStore.js";

export const feedbackRouter = Router();

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

feedbackRouter.post("/feedback", (req, res) => {
  const message = text(req.body?.message, 4000);
  if (!message) return res.status(400).json({ error: "Feedback message is empty." });
  addFeedback({
    createdAt: new Date().toISOString(),
    message,
    participantName: text(req.body?.participantName, 200) || undefined,
    page: text(req.body?.page, 40),
    lang: req.body?.lang === "tr" ? "tr" : "en",
  });
  res.json({ ok: true });
});
