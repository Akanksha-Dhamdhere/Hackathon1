# JanSetu — HackFusion 4.0 grievance redressal prototype

JanSetu is a React citizen portal and officer/admin dashboard backed by a Node.js/Express API. It demonstrates the grievance lifecycle in the supplied requirements: multilingual text/voice intake, server-reviewed drafts with category, urgency and routing recommendations, policy checks, historical-case retrieval, time-windowed duplicate suggestions, mock routing/work orders, SLA alerts, secure tracking, resolution confirmation, disputes, administrator operations and redacted decision traces.

Officer queues sort by the category's configured priority (High, Medium, Normal, then Low), followed by the nearest SLA deadline. Priority is shown with both a text label and a distinct color badge.

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). The API runs at `http://localhost:4000`; its root returns service information and `/api/health` checks API health. For a production frontend bundle, run `npm run build`; `npm start` starts the API only.

At the welcome screen, choose the Citizen portal to register or sign in, or open the separate Officer/Administrator sign-in and sign-up forms. Citizen registration collects a name, age, phone, email, gender, profession, address, and password; returning citizens sign in with email and password. When `DATABASE_URL` is configured, citizen profiles and salted scrypt password hashes are stored in PostgreSQL's `public.citizens` table. Existing citizen profiles in the JSON store are migrated there on API startup. Without PostgreSQL, citizen accounts use the local JSON fallback. Staff accounts and operational records persist in `backend/data/store.json`; staff and citizen sessions are in-memory and reset when the API restarts.

To view citizen profiles in pgAdmin, open **jansetu → Schemas → public → Tables → citizens**, then use Query Tool:

```sql
SELECT user_id, full_name, age, phone, email, gender, profession, address, created_at, active
FROM public.citizens
ORDER BY created_at DESC;
```

The table also contains password salt/hash columns for authentication. Passwords themselves are never stored; avoid sharing or exporting personal profile data.

## Officer and administrator accounts

Officer and administrator portals use separate email/password sign-in screens. Officer self-registration is enabled for this local demo. Passwords must be at least 12 characters; the API stores salted scrypt hashes, not plaintext passwords. Accounts persist in `backend/data/store.json`, while login sessions are held in memory and expire when the API restarts or the user signs out.

The first administrator must be created with a one-time environment secret. In PowerShell, generate and set it in the same terminal used to start the app:

```powershell
$env:ADMIN_SETUP_SECRET = node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))"
Write-Output $env:ADMIN_SETUP_SECRET
npm run dev
```

Select Administrator → Sign up and enter that secret. It is not saved in the project or account store. Once the first administrator exists, public admin sign-up is disabled; administrators can create additional officer/admin accounts from **Admin operations → Accounts**.

## PostgreSQL and source datasets

The supplied CSVs are included in `backend/data/import`: 30 categories, 20 departments, and 800 historical demo grievances. Their `SYNTHETIC_DEMO` origin is retained; they are examples, not official government records or service statistics.

Create an empty PostgreSQL database named `jansetu` (for example, using pgAdmin), then configure and import from the same PowerShell terminal:

```powershell
$env:DATABASE_URL = "postgres://postgres:YOUR_POSTGRES_PASSWORD@localhost:5432/jansetu"
npm run import:data
npm run dev
```

Replace `YOUR_POSTGRES_PASSWORD` with the password configured for your PostgreSQL user. The importer creates the schema and transactionally refreshes only the reference tables: `departments`, `grievance_categories`, and `historical_grievances`. It also creates the `assistant_knowledge` view and a PostgreSQL full-text search index. Re-importing replaces those three reference datasets; live grievances and staff accounts remain in `backend/data/store.json`.

On the first database-backed startup, the API downloads the Apache-2.0 multilingual ONNX embedding model and builds PostgreSQL vectors for eligible historical cases. Internet is needed for this one-time model download; embedding inference then runs locally and complaint text is not sent to Hugging Face. Sensitive and identity-hidden records are not indexed. `/api/health` reports whether vector search is ready. Without `DATABASE_URL`, the local JSON demonstration store remains available and uses the lexical fallback. Dataset import also supports a folder argument: `npm run import:data -- "C:\\path\\to\\csvs"`.

All contacts and work orders are mock-only. No email, webhook, or real department is contacted. Configured SLA values are demonstration settings, not government commitments. Approaching and overdue deadlines (within two days) appear as in-app alerts for officers and the citizen account that submitted the grievance; no email or SMS is sent. Private tracking uses a one-time, 10-digit numeric access code returned at submission; save it, because only its hash is persisted.

## Citizen assistant, AI, policy and review

The **Responsible AI** sidebar card opens the text-and-voice JanSetu assistant across all authenticated workspaces. It answers basic greetings and questions about submitting or tracking grievances, category routing, demo timelines, privacy safeguards, and aggregate dataset counts in English, Hindi, and Marathi. Officers and administrators can also ask about today's complaints; the assistant filters live records by their received timestamp in India Standard Time and reports the reference, received time, department, assigned officer, and progress without exposing complaint text. To localize the previous answer, ask “translate to Marathi” or “convert this to Marathi” (or Hindi/English); the assistant re-renders its answer from the previous question using the selected language. The assistant retrieves from PostgreSQL reference data when configured, uses localized answer templates, and includes category-source IDs. For relevant history searches, local multilingual sentence embeddings rank historical examples; the assistant returns only category names and aggregate counts, never complaint text. Chat messages are not stored.

This is retrieval and deterministic response logic, not fine-tuning or training a language model. The historical CSV contains grievance examples rather than reviewed question-and-answer pairs, so it is used as reference material, not as conversational training data. Speech recognition and spoken answers use browser speech services; microphone permission and browser language support are required.

The trusted Node backend applies category-master policy flags on each confirmed submission and draft review. Sensitive categories and low-confidence classification enter human review; identity-hiding is reflected in the staff views; officers cannot directly close a case. An officer resolution needs an explicit resolution note, and the citizen can confirm or dispute it using the private access code. Disputes reopen the case and preserve the original resolution and status history.

Historical evidence uses the local `Xenova/paraphrase-multilingual-MiniLM-L12-v2` sentence-transformer (384-dimensional vectors) and exact cosine similarity in PostgreSQL. Vectors are stored as PostgreSQL `REAL[]`, so pgvector is not required; first startup downloads the ONNX model once and runs inference locally. Complaint text is not sent to Hugging Face or another embedding service, and sensitive or identity-hidden cases are excluded before indexing and retrieval. Results are ranked by cosine similarity with category/location relevance boosts; the displayed similarity remains the raw cosine score. The exact scan is suitable for the supplied 800-record demo dataset; larger deployments should use pgvector or another indexed vector store. Similarity scores are supporting evidence only. Live duplicate candidates still use lexical similarity, matching broad location and a configurable time window; a person must confirm any incident group. Urgency is a transparent keyword-based recommendation and never overrides category priority or policy.

The complaint draft and staff case detail also show the category's historical resolved-case SLA overrun rate from the synthetic history. It is descriptive reference data, not a predictive model or service guarantee.

The welcome screen and citizen portal can be switched to English, Hindi, or Marathi; the selected welcome-screen language carries into the citizen portal. The portal offers spoken instructions, voice controls for complaint intake and assistant questions, live transcript preview, stop/listen-back actions, and transcript review before confirmation. Select the language you will speak before tapping the microphone; Hindi and Marathi transcripts are kept in their native Devanagari script. Recognition uses browser locales `en-IN`, `hi-IN`, and `mr-IN`; microphone permission and browser Web Speech API support are required. If browser speech recognition is unavailable or cannot start, the UI explains the issue and keeps text entry available. Audio is handled by the browser's speech service, not sent to this app's backend or stored by the app. Historical search results and assistant retrieval exclude sensitive or identity-hidden records. Decision traces are locally accessible and redact complaint text, citizen identity, private location and model reasoning. They are useful for a local demonstration; a public judging link still requires deployment to a reachable host. No external Langfuse/LangSmith or Whisper service is configured.

Optional backend environment variables: `CONFIDENCE_THRESHOLD` (default `0.55`), `DUPLICATE_THRESHOLD` (default `0.42`), `DUPLICATE_WINDOW_DAYS` (default `30`), `PORT` (default `4000`) and `DATA_DIR` (default `backend/data`).

## Main API routes

`POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/status`, `GET /api/citizen/alerts`, `GET|POST /api/admin/users`, `GET /api/categories`, `GET /api/departments`, authenticated `POST /api/assistant/chat`, `POST /api/grievances/preview`, `GET /api/grievances/history`, `POST /api/grievances`, `GET /api/grievances/:id`, `GET /api/grievances/:id/track`, `PATCH /api/grievances/:id/status`, `PATCH /api/grievances/:id/assign`, `GET|POST /api/incidents`, `POST /api/grievances/:id/confirm-resolution`, `POST /api/grievances/:id/dispute`, `POST /api/work-orders`, `GET /api/alerts`, `GET /api/audit-logs`, `GET /api/dashboard/analytics`, `GET /api/admin/records`, and redacted `GET /api/traces/:traceId`.

Citizens and staff use `POST /api/auth/signup` and `POST /api/auth/login` with a role-specific email/password. Citizen access requires a registered account; the legacy demo-login endpoint is disabled. Administrators can create staff accounts through `POST /api/admin/users`; the first admin requires the `ADMIN_SETUP_SECRET` environment variable. APIs enforce role authorization and `POST /api/auth/logout` revokes the in-memory session. This is suitable for a local prototype, not production deployment: add email verification, login throttling, secure persistent sessions, stronger deployment controls, a persistent operational database and record-level authorization before going live; use an approximate vector index for larger history datasets and configure privacy-reviewed observability.

## Safety constraints implemented

- Category master flags—not a separate category-name list—drive sensitive, identity-hiding, SLA and auto-resolution policy.
- Sensitive, uncertain and low-confidence complaints remain in human review. The system never auto-rejects complaints or determines legal liability.
- Similar cases and duplicate candidates never override policy or silently merge records.
- Sensitive and identity-hidden historical records are excluded from citizen history and similarity results.
- Incident groups require officer/admin confirmation and retain each grievance ID.
- Status, assignment, mock work-order, incident and dispute actions are audited.
- Mock contacts are never used for external communication; tracking uses an access code.
- Synthetic data, mock channels and demo SLAs are labelled as such.

## PRD requirements coverage

The status below distinguishes a working local prototype from a production AI/service integration. **Implemented** means the workflow is available in this repository; **Partial** means a named capability is simulated, heuristic, or missing a required integration.

| PRD requirement | Status | What is present / remaining |
|---|---|---|
| FR-01 Multilingual text/voice intake | Implemented (prototype) | English/Hindi/Marathi text, browser speech recognition, draft review, required location, confirmation. Voice recognition depends on browser support. |
| FR-02 Safety and policy enforcement | Implemented | Category-master flags, confidence gate, identity hiding, human review, and no direct officer closure. |
| FR-03 Historical RAG | Implemented (local semantic prototype) | A multilingual transformer generates 384-dimensional embeddings locally; vectors are persisted in PostgreSQL `REAL[]` and ranked with exact cosine similarity. Sensitive/identity-hidden records are excluded. Approximate indexes for large datasets remain out of scope. |
| FR-04 Duplicate detection and grouping | Implemented (prototype) | Live-case text/location/time suggestions; an officer confirms groups; individual records remain separate. Matching is lexical, not embedding-based. |
| FR-05 SLA monitoring and delay risk | Partial | Due dates, approaching/overdue alerts, and a historical SLA-overrun rate are shown. There is no trained predictive model or automated escalation. |
| FR-06 Routing and backend actions | Implemented (mock) | Department/service-scope/jurisdiction checks, controlled assignment, simulated notifications, and mock work orders; no real contact is made. |
| FR-07 Tracking and disputes | Implemented | Hashed one-time tracking code, status timeline, citizen confirmation/dispute, and preserved history. |
| FR-08 Officer/admin dashboard | Implemented (prototype) | Queue, confidence, policy reasons, similar cases, urgency, incidents, alerts, workload, and admin operations. Summaries are extractive; sentiment is a keyword signal, not model-generated. |
| FR-09 Audit and observability | Partial | Redacted local audit traces are available by link. Langfuse/LangSmith, model/tool hand-off traces, and a hosted public judging URL are not configured. |
| Authentication, accessibility, integrity | Implemented for demo | Role-protected APIs, password hashes, privacy-safe tracking, responsive layouts and separate grievance IDs; production session hardening and record-level access controls remain out of scope. |
| Operational database tables | Partial | Imported reference datasets are in PostgreSQL; live grievances, staff accounts, assignments, notifications and audit records persist in the local JSON store. |
| Recommended AI/technology stack | Alternative prototype | React/Express/PostgreSQL and a local ONNX embedding model are used; there is no Python agent service, external LLM, Whisper service, or pgvector extension. The PRD identifies these as recommendations, not mandatory stack choices. |

### Optional scope and submission items

| Scope / deliverable | Status |
|---|---|
| Sentiment analysis | Basic keyword heuristic only. |
| Historical trend and department bottleneck analysis | Not implemented; current analytics summarize live workload/status. |
| Multilingual outbound notifications | Simulated notification records only; no localized message delivery. |
| GIS, image evidence, real-time updates, WhatsApp, advanced clustering | Not implemented (Could-have scope). |
| GitHub-hosted repository, deployed judging URL, and 2–5 minute demo video | Require publishing/deployment and a recording; this local workspace does not provide those deliverables. |

## Acceptance smoke checks

1. Sign in as Citizen, enter text or use voice, review the server-generated category, urgency, confidence and route, then confirm and save the tracking access code.
2. Track the case, confirm its resolution, or dispute it; verify a dispute returns the case to human review and preserves history.
3. Sign in as Officer, open a case, inspect policy and historical evidence, reassign it or update its status with a resolution note.
4. Open an identity-protected category and confirm it stays in human review.
5. Review duplicate candidates, SLA alerts, department workload, mock work orders and audit events; confirm incident groups only after human selection.
6. Sign in as Administrator and review operational records and redacted trace links.

Run `npm test` for unit and API workflow tests, and `npm run build` for the production frontend bundle.

## License and data

The included dataset records identify themselves as synthetic demo examples. Review the licenses and privacy requirements for any additional source data and external AI services before use.
