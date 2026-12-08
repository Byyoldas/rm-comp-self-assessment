# RM Comp Self-Assessment Tool

An adaptive, evidence-based self-assessment tool for research managers and research-management
professionals, built against the **European Competence Framework for Research Managers (RM Comp)**
(European Commission, Research and Innovation, 2025 — `RM_Comp_Assesment.pdf`).

The tool asks what you actually do, not how you'd rate yourself. It infers a defensible
Foundational/Intermediate/Advanced/Expert level per competency from concrete evidence, compares it
to what your role requires, and produces a specific, descriptor-grounded development plan.

Available in **English and Turkish**, chosen via the toggle on the welcome screen (locked once an
assessment starts, so a session never mixes languages).

## Running it

Two processes, no database, nothing to provision.

```bash
cd server && npm install && npm run dev   # http://localhost:4000
cd client && npm install && npm run dev   # http://localhost:5173
```

Open `http://localhost:5173`. That's the whole app.

Everything runs offline; no API key is needed.

**Tests & framework validation:**
```bash
cd server && npm test        # vitest: engine unit tests + automated fidelity check
cd server && npm run fidelity  # standalone framework coverage report (also at GET /api/fidelity)
```

## Running a shared assessment for a team

If several colleagues need to take the assessment and have their results land in one place, run
**one** copy of the app yourself and have everyone use that — don't have each person run their own
copy, since each copy only knows about its own local sessions.

1. **Enable the admin dashboard.** Copy `server/.env.example` to `server/.env` and set
   `ADMIN_TOKEN` to any long random string. Keep this value private — it's the password to see
   everyone's results.
2. **Set a shared password.** In the same `server/.env`, set `SHARE_PASSWORD`. Colleagues sign in
   with username `team` and this password.
3. **Run `./share.sh`.** It builds the app, serves it on port 4000 and opens an
   [ngrok](https://ngrok.com) tunnel (free account needed). It refuses to start without a password.
   Your machine has to stay on and online; press Ctrl+C to stop sharing.
4. **Send colleagues the URL.** Each person enters their name on the welcome screen (this is what
   identifies their submission to you later), works through the assessment, and can close the tab
   at any point — their session id is remembered in their own browser's `localStorage`, so they can
   come back to the same URL later and resume automatically.
5. **View results at `/<your-url>/admin`.** Enter your `ADMIN_TOKEN` once (it's remembered in your
   browser) to see a table of every submission on the server — name, role, completion status, how
   many competencies got a defensible level, and high-priority gap count — updating live as people
   finish. From there you can export everyone's results together as one CSV or JSON, or open/export
   any individual person's full report.

This needs no database and no hosting account. The trade-off is that it only works while your
machine (or wherever you're running the server) is on and the tunnel is active — if you need a
permanent link people can return to independently of your laptop, you'd deploy `server/` and
`client/` to a small persistent host instead (e.g. Render/Railway), which is a separate step not
covered here.

Colleagues can also leave comments about the tool itself (button in the page footer); they appear
at the bottom of the admin page and are stored in `server/data/feedback.jsonl`.

**Privacy note:** competency self-assessment is sensitive, appraisal-adjacent information. The
`/admin` route is the only place that aggregates multiple people's results, and it's useless
without the token — never share `ADMIN_TOKEN` with anyone who shouldn't see the whole team's
results. Individual `/api/sessions/:id/*` links are not admin-gated (a session id is that person's
own private key to their own results, the same way the rest of the app works), so don't post a
completed session's direct link somewhere public.

## What was built

| Deliverable | Where |
|---|---|
| Structured RM Comp dataset (50 competencies, 7 domains, verbatim descriptors) | `shared/framework.json` |
| Role-profile relevance layer (application-layer, not RM Comp) | `shared/roleProfiles.json` |
| Question generation engine (descriptor-traceable) | `server/src/engine/questionBank.ts`, `flagshipQuestions.ts` |
| Evidence evaluator (written example + ticked behaviours) | `server/src/engine/evidenceEvaluator.ts` |
| Optional LLM evidence evaluator | `server/src/engine/llmService.ts` |
| Adaptive assessment engine | `server/src/engine/adaptiveEngine.ts` |
| Scoring / gap-analysis / report engine | `server/src/engine/scoringEngine.ts` |
| Evidence upload (CV/JD/etc.) | `server/src/lib/documentExtract.ts`, `engine/documentaryEvidence.ts` |
| Session persistence (pause/resume) | `server/src/store/sessionStore.ts` |
| REST API | `server/src/routes/*.ts` |
| Framework fidelity validator | `server/src/lib/fidelityCheck.ts` |
| Test suite | `server/src/**/__tests__/*.test.ts` |
| Full 8-step UI (mode → role → evidence → adaptive Q&A → dashboard → gaps → report) | `client/src/pages/*.tsx` |
| Dashboard (heatmap, current-vs-target, priority board) | `client/src/components/*.tsx` |
| Report (view + PDF print + JSON/CSV export) | `client/src/pages/Report.tsx` |
| Turkish translation (framework + role profiles) | `shared/framework.tr.json`, `shared/roleProfiles.tr.json` |
| Bilingual question/report text + Turkish-aware evidence heuristics | `server/src/i18n/*.ts` |
| Language toggle + full client i18n dictionary | `client/src/i18n/strings.ts`, `components/Layout.tsx` |
| Admin dashboard — token-gated multi-participant collection | `server/src/routes/admin.ts`, `client/src/pages/Admin.tsx` |

## Architecture

```
rm-comp-assessment/
  shared/            # framework.json, roleProfiles.json, types.ts — used by both sides
  server/            # Express + TypeScript. Owns ALL scoring logic — the client never scores itself.
    src/
      lib/           # framework loader, document text extraction, fidelity checker
      engine/        # question generation, evidence evaluation, adaptive engine, scoring
      routes/        # REST endpoints
      store/         # JSON-file session persistence (server/data/sessions/<id>.json)
  client/            # React + Vite + TypeScript + Tailwind. Rendering only.
```

**No database.** Framework data is static JSON; assessment sessions are one JSON file per
session under `server/data/sessions/`, keyed by a UUID the browser keeps in `localStorage`. That's
what makes "pause and continue" work with zero infrastructure. If this needs to scale to many
concurrent users later, swapping the file store for a real DB behind `sessionStore.ts`'s
`load/save` interface is a contained change.

**Scoring lives entirely server-side.** The client never computes a level, confidence, or gap —
it only renders what `/api/sessions/:id/report` returns. This is deliberate: it's what makes the
"don't reveal scoring in a gameable way" requirement possible while still being fully transparent
about the *result* (every conclusion traces back through evidence → descriptor text).

## How the RM Comp framework is represented

`shared/framework.json` is a direct, verbatim transcription of the 29-page source PDF: 7 domains,
50 competencies, each with up to 4 levels (Foundational/Intermediate/Advanced/Expert) and their
descriptor bullets exactly as written. One competency (*Managing the Grant/Research Support
Office*) has no Foundational descriptors in the source PDF — that gap is preserved and explicitly
flagged (`_note` field, and the fidelity checker treats it as a known/expected gap rather than
silently filling it in or silently failing).

`shared/roleProfiles.json` is a **separate, clearly-labelled application layer** — 12 role
profiles (Research Support, Grant/Proposal Management, Post-Award Management, etc.) used only to
weight which competencies get more questions and to suggest (never impose) a starting target
level. Every place this appears in the UI says explicitly that it isn't part of RM Comp.

## Internationalization (English / Turkish)

**Design principle: internal identifiers stay canonical English everywhere; only display text is
localized.** `Level` values (`"Foundational"`, `"Advanced"`, …), competency/domain ids, dimension
and question-type enums are never translated — all comparison, sorting, and scoring logic in
`adaptiveEngine.ts` / `scoringEngine.ts` is completely language-agnostic. Only the *text shown to
the user* is swapped, via a display-only `levelLabel(level, lang)` helper on both sides.

- `shared/framework.tr.json` / `shared/roleProfiles.tr.json` — Turkish translation overlays, keyed
  by the same competency/profile ids as the English source. `server/src/lib/framework.ts`'s
  `localizeFramework(lang)` merges English structure with Turkish text, **falling back to English
  per-level if a translation is missing or has a mismatched bullet count** rather than silently
  showing nothing — and the fidelity checker (`translationParity` in its report) treats any such
  fallback as a failure, so a translation gap can't ship unnoticed.
- The question bank (`questionBank.ts`, `flagshipQuestions.ts`), evidence heuristics
  (`i18n/textAnalysis.ts` — Turkish-aware tokenization, stopwords, and outcome-verb/vague-language
  detection using stem matching since Turkish is agglutinative), and all report/gap-analysis prose
  (`i18n/reportText.ts`) are fully bilingual, generated per-session from `session.lang`.
- A session's language is fixed at creation (`POST /api/sessions` takes `{ lang }`) and never
  changes — the toggle in the header is disabled once a session exists, so a session can't end up
  with mixed-language questions and answers.
- Optional LLM-assisted evaluation (see below) needs no special handling for Turkish: the
  localized competency object (already in Turkish) is simply what gets passed into the prompt.

## How adaptive questioning works

1. **Question generation** (`questionBank.ts`): for every competency, and for every level boundary
   that has descriptors on both sides (F↔I, I↔A, A↔E), the engine generates 4 questions — one
   behavioural free-text prompt, one autonomy/scope structured question, one
   frequency/consistency question, and one outcome/evidence question — each one quoting the actual
   descriptor bullet(s) it's testing. A handful of competencies (Research Project Management,
   Pre-Award, Post-Award, People Management, Strategic Planning, Key Stakeholder Engagement) also
   have hand-crafted scenario questions with graded multiple-choice options. This produces 853
   traceable questions from the 50-competency framework — verified by the fidelity checker, which
   fails the build if any question can't be traced back to real descriptor text.

2. **Evidence evaluation** (`evidenceEvaluator.ts`): each written question comes with tick boxes
   listing the behaviours of the level being tested. A level is supported by an example of at least
   25 own words (framework sentences pasted in don't count) **and** at least half of its behaviours
   ticked. Wording is not matched against the framework, and the tool cannot verify that an example
   is true or relevant, so results are partly self-declared; the text and ticks are stored for
   review. Scenario multiple-choice questions use pre-authored level weights. Uploaded documents are
   keyword-matched with a capped signal and cannot establish a level above the entry level. The
   optional LLM scoring no longer applies to written answers.

3. **Adaptive engine** (`adaptiveEngine.ts`): RM Comp levels are treated as a ladder.
   - Every competency first gets an opening question (highest role relevance first); after that,
     one competency is finished before the next.
   - The next question always tests the first level above the one already supported. One answer
     can raise the level by at most one step.
   - A competency closes after two answers in a row fail to reach the next level, at Expert, or at
     the mode-dependent question cap.
   - Autonomy and frequency self-ratings are not asked: they are generic ticks that could climb
     the ladder without any example.

4. **Conservative award rule**: a level needs direct evidence with signal ≥ 0.35 (weaker evidence
   is credited at the entry level only). Low-specificity answers are gated independently of the
   evaluator (`gateBySpecificity` in `adaptiveEngine.ts`), so a future evaluator can't bypass it.

## Current vs. target competence

Every competency tracks two independent things: the evidence-supported **current level**, and a
**target level** — which is *never* auto-set to "Expert" or inferred purely from years of
experience or job title. The target comes from what the user says their current role requires
and/or their described future role, with a role-profile-based suggestion offered as a starting
point the user can freely override. Users choose whether to assess against their current role,
a future role, or both (`RoleProfile.tsx`).

## Evidence handling

- **Written examples with ticked behaviours** — the primary evidence source, scored as above.
- **Documentary** (uploaded CV/JD/etc.) — extracted via `pdf-parse` / `mammoth`, then matched
  against descriptor vocabulary in `documentaryEvidence.ts`. Deliberately capped low (max signal
  0.3): on its own it can credit the entry level at most.
- **Scenario-performance** — graded multiple-choice scenario responses. One can raise a level by
  one step without a written example.
- Documents are processed locally by this app's own server.

## LLM use

`llmService.ts` remains in the code but is not used for written answers since the checklist rule
replaced free-text scoring.

## Known limitations

- Results are partly self-declared: the tool checks that an example is long enough and own-worded,
  not that it is true, relevant to the competency, or different from other answers.
- Only 6 competencies have hand-crafted scenario questions; the rest use the template-generated
  set.
- Document extraction supports `.txt`, `.md`, `.pdf`, `.docx`. No OCR for scanned/image-only PDFs.
- Session storage is flat JSON files — fine for individual/small-team local use, not designed for
  concurrent multi-tenant production load.
- The Turkish translation is a full professional translation of all 50 competencies and every UI
  string, but — like any single-pass human/AI translation — hasn't been reviewed by a second
  native-speaker linguist; structural completeness (every competency, every level, matching bullet
  counts) is enforced by the fidelity checker, but nuance/register wasn't independently audited.
- Role-profile relevance weighting (`roleProfiles.json`) is a reasonable first-pass design, built
  for this tool, not validated against real RM Comp usage data.
- The admin dashboard (`/admin`) uses a single shared token, not per-user accounts — fine for one
  team lead collecting a small group's results, not designed for larger or multi-team deployments
  where you'd want individual admin logins and audit trails. It's English-only (an internal tool,
  not part of the bilingual participant-facing flow).

## Framework fidelity

`server/src/lib/fidelityCheck.ts` (also `GET /api/fidelity`, also run automatically in
`npm test`) checks: all 50 competencies and 7 domains are present; every level's descriptors match
the source verbatim; every generated question (in **both** English and Turkish) traces to real
descriptor text or the competency's own description; any gap in level coverage (like the one
documented gap above) is an expected, labelled one rather than a silent omission; and the Turkish
translation overlay has full structural parity with English (same competencies present, same
levels populated, same bullet count per level) — a mismatch here is exactly the kind of thing that
would otherwise silently fall back to English, so it's treated as a hard failure, not a warning.
