# CV Reflow

[Open CV Reflow](https://cv-reflow.jadt.io.vn)

[![CI](https://github.com/tongthanhdat009/cv-reflow/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/tongthanhdat009/cv-reflow/actions/workflows/ci.yml)

Import a PDF CV with selectable text, up to 5 MB and 50 pages. Compare the parsed sections with the original, edit the content and layout, and download a new A4 PDF. The editor supports Vietnamese text, custom sections, and 16 templates.

## Try the editor

The [built-in sample](frontend/src/cv/sample.ts) runs entirely in the browser. To try it locally, use Node.js 26 and npm. Start in the repository root.

```sh
cd frontend
npm ci
cp .env.example .env
npm run dev
```

1. Open [CV Reflow](http://127.0.0.1:5173/) and choose **Try a sample** in the header. On a phone, choose **Try sample**.
2. Select **Check date**. The sample leaves the first job's **End date** blank. Enter `May 2024` to match the original PDF.
3. Wait for **Saved**. Reload to check your edit.
4. Select **Preview PDF** (**Preview** on mobile), then **Download PDF**.

To switch sections on mobile, open **Fields** and tap the current section name. Choose a section or select **Manage sections** to add, rename, reorder, or hide sections. On desktop, use the section list beside the editor.

## What happens to an upload

The API receives the PDF. Poppler extracts the text, including contact details, and Codex sends the numbered lines through Egg Proxy to GPT-6.3 Astra for analysis. PostgreSQL stores the parsed CV, items for review, page count, and file size.

Your browser keeps one [IndexedDB draft](frontend/src/cv/storage.ts) with the original PDF and your edits. **Clear draft** deletes the browser copy. The server keeps the initial analysis.

To try an upload with fictional data, download the [English designer CV](backend/tests/fixtures/designer-en.pdf) or [Vietnamese student CV](backend/tests/fixtures/student-vi.pdf). Select **Choose PDF** in the [hosted app](https://cv-reflow.jadt.io.vn) or connect the local editor to the API below.

## Run the upload API

The Vite server forwards `/api` to `API_TARGET` in `frontend/.env`. The Express API needs PostgreSQL. Uploads also require an analyzer host with an authenticated `codex-cv` wrapper and model instructions. The sample and automated tests run without SSH access or model credentials.

1. In another terminal, run `cd backend`, then `npm ci` and `cp .env.example .env`.
2. Set `DATABASE_URL` in `backend/.env` to a PostgreSQL database you control. The project uses PostgreSQL 16 in CI.
3. Configure the SSH alias `vps70` for noninteractive access to your analyzer. The [adapter](backend/src/modules/analysis/analyze.ts) uses `runuser` to run Poppler's `pdftotext` as `cvreflow` with Bubblewrap and resource limits.
4. Place the model instructions at `/var/lib/cv-reflow-codex/workspace/cv-analysis-v10.md` on the host. The wrapper must expose that directory at `/workspace/cv-reflow`. Run `npm run codex:setup` in `backend` to check the instructions and install the [output schema](backend/src/modules/analysis/format.ts) as `cv-reflow-codex`.
5. If PostgreSQL listens on port 15435 on the analyzer host, run `npm run db:tunnel` in a separate backend terminal. It forwards local port 15435 to that port.
6. Run `npm run db:migrate`, then `npm run dev`. The [health check](http://127.0.0.1:3000/api/health) returns `{"status":"ok"}` when the API can reach PostgreSQL. Upload a sample PDF to check the analyzer.

## How it works

- **Import.** [PDF.js](frontend/src/pdf/read.ts) checks for selectable text and records text positions and links for review. The browser sends the PDF to [`POST /api/analyses`](backend/src/modules/analysis/analysis.routes.ts). The backend numbers the extracted lines, requests structured output, and validates section data and references before saving. The browser receives progress events and the validated result.
- **Review.** Compare the extracted fields with the original PDF. [Review items](frontend/src/screens/Sources.tsx) let you place unmatched text in the CV or leave it out of the export.
- **Editing and export.** The [document editor](frontend/src/screens/WriteDocument.tsx) uses ProseMirror. The field editor and document editor share a [CV model](frontend/src/cv/model.ts). Preview and download use the same [PDF renderer](frontend/src/pdf/write.ts).

## Decisions and trade-offs

| Choice | Benefit | Cost or limitation |
| --- | --- | --- |
| Parse selectable text with a model | The model can interpret varied headings and return custom sections. | Uploads depend on the model service. Scans require OCR first. A valid response can still assign a line to the wrong section. |
| Keep section order and custom fields together in JSONB | A CV can add sections without a database migration. | Cross-CV queries on individual fields need JSON paths or dedicated indexes. |
| Save edits in the browser | Reloads restore the document and edits without an account. | Drafts belong to one browser profile and do not sync across devices. |
| Lay out the CV again with embedded fonts | The exported PDF has selectable Vietnamese text. Users can change templates and reorder sections. | Line and page breaks can differ from the uploaded PDF. Check the preview before downloading. |

## Run checks

Run these commands in each package directory after `npm ci`. The frontend build reads `API_TARGET` from the environment or `.env`.

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

The backend skips the database-backed PDF tests when `TEST_DATABASE_URL` is unset. To include them, install Poppler so that `pdftotext` is on your PATH. In `backend`, use a separate, disposable PostgreSQL database. This Bash example assumes a local test database named `cv_reflow_test` on port 5432 and a configured PostgreSQL user.

```sh
export TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:5432/cv_reflow_test
DATABASE_URL="$TEST_DATABASE_URL" node src/db/migrate.ts
npm test
```

[GitHub Actions](.github/workflows/ci.yml) checks both packages on each push and pull request. It installs Poppler and provisions PostgreSQL for the [PDF integration tests](backend/tests/integration/pdf-flow.test.ts). The tests upload both sample PDFs and use fixed model responses to check extraction, validation, and storage.

### Browser tests

Run these commands in `frontend` after `npm ci` and the environment setup above.

```sh
npx playwright install --only-shell chromium
npm run build
npm run test:e2e
```

Playwright starts a preview on `127.0.0.1:4173` and runs Chromium with mobile and desktop viewports. The [editor tests](frontend/e2e/cv.spec.ts) intercept the Vietnamese PDF upload and return a fixed analysis. They check the mobile section picker, restore edits after reload, and read the downloaded PDF to verify the edited text.

The browser tests also check keyboard focus, a minimum target size of 44 × 44 CSS pixels, and text contrast of 4.5:1. The [landing page tests](frontend/e2e/landing.spec.ts) check animation and carousel navigation. Actions keeps the `playwright-report` artifact for seven days, including failure screenshots and contrast cases that need manual review.

## Landing page samples

Drag the slider to compare the Classic and Signal templates with the same fictional CV. Select **View sample PDF** to open the [sample file](frontend/public/cv-reflow-sample.pdf).

The carousel shows examples of companies where a reader might apply. Logo sources are [gilbarbara/logos](https://github.com/gilbarbara/logos/tree/875d71c5a8e4aa90a33f8b3ea15b8945de9cc183/logos) and [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Amazon_2024.svg).

The [portraits](frontend/public/portraits) from the earlier design came from Unsplash.

- [Maya](https://images.unsplash.com/photo-1494790108377-be9c29b29330), [Daniel](https://images.unsplash.com/photo-1500648767791-00dcc994a43e), [Lena](https://images.unsplash.com/photo-1573496359142-b8d87734a5a2)
- [Noah](https://images.unsplash.com/photo-1506794778202-cad84cf45f1d), [Sofia](https://images.unsplash.com/photo-1580489944761-15a19d654956), [Amir](https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d)
- [Grace](https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91), [Ben](https://images.unsplash.com/photo-1531384441138-2736e62e0919), [Priya](https://images.unsplash.com/photo-1520813792240-56fc4a3765a7)

## Production

Cloudflare Tunnel routes `cv-reflow.jadt.io.vn` to [Nginx](deploy/cv-reflow.conf) on loopback port 18437. Nginx serves the built frontend and proxies API calls to the [systemd service](deploy/cv-reflow.service) on port 18438.

The service runs as `cv-reflow-api` and reads `DATABASE_URL`, `PORT=18438`, and `ANALYSIS_TRANSPORT=local` from `/etc/cv-reflow/api.env`. It runs database migrations before startup. The host needs Node.js at `/opt/cv-reflow-node/bin/node`, Poppler, Bubblewrap, and the configured analyzer. The service account needs passwordless sudo access to the [Codex helper](deploy/cv-reflow-infer) at `/usr/local/sbin/cv-reflow-infer`.

On pushes to `main`, the deployment job waits for both CI checks, including browser tests. It sends the builds over SSH with a dedicated key and a pinned host key. Configure `CV_DEPLOY_HOST`, `CV_DEPLOY_KEY`, and `CV_DEPLOY_KNOWN_HOSTS` as GitHub Actions secrets. Keep database and model credentials on the server. Changes to [system configuration](deploy/) require a separate update on the host.

The deploy account runs a [single release command](deploy/cv-reflow-release). It checks the tip of `main`, switches the active directory, and restarts the API. A failed startup or local health check restores the previous release when available. The workflow then verifies the public health response and revision. Keep schema migrations compatible with the previous release.

## Next steps

- Make the analyzer host and prompt configurable so contributors can run real imports on their own infrastructure.
- Measure section accuracy against more CV layouts, particularly multi-column documents.

See [AI usage](AI_USAGE.md) for development tools and a correction made during review.
