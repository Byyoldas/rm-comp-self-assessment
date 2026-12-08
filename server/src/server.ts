import "dotenv/config";
import express from "express";
import cors from "cors";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sharePassword } from "./lib/sharePassword.js";
import { feedbackRouter } from "./routes/feedback.js";
import { frameworkRouter } from "./routes/framework.js";
import { sessionRouter } from "./routes/session.js";
import { adminRouter } from "./routes/admin.js";
import { llmAvailable } from "./engine/llmService.js";

const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;

// First, so nothing (pages or API) is reachable without it when sharing.
if (process.env.SHARE_PASSWORD) app.use(sharePassword(process.env.SHARE_PASSWORD));
app.use(cors());
app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, llmEnabled: llmAvailable(), adminEnabled: Boolean(process.env.ADMIN_TOKEN) });
});

app.use("/api", frameworkRouter);
app.use("/api", sessionRouter);
app.use("/api", adminRouter);
app.use("/api", feedbackRouter);

// Serve the built client (`npm run build` in client/) so one port is enough to share the app.
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../client/dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(clientDist, "index.html")));
}

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: err instanceof Error ? err.message : "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`RM Comp assessment server listening on http://localhost:${PORT}`);
  console.log(`LLM-assisted evidence evaluation: ${llmAvailable() ? "ENABLED" : "disabled (set ANTHROPIC_API_KEY to enable)"}`);
  console.log(`Admin dashboard: ${process.env.ADMIN_TOKEN ? "ENABLED at /admin" : "disabled (set ADMIN_TOKEN to enable)"}`);
  console.log(`Shared password: ${process.env.SHARE_PASSWORD ? "REQUIRED" : "off (set SHARE_PASSWORD before exposing this server)"}`);
});
