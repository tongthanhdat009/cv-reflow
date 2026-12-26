# CV Reflow

[Open CV Reflow](https://cv-reflow.jadt.io.vn)

[![CI](https://github.com/tongthanhdat009/cv-reflow/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/tongthanhdat009/cv-reflow/actions/workflows/ci.yml)

Import a text-based PDF CV up to 5 MB. Compare the parsed sections with the original, edit the content and layout, and download a new A4 PDF. The editor supports Vietnamese text, custom sections, and 16 templates.

## Try the editor

Use Node.js 26 and npm. From the repository root, run the following commands.

```sh
cd frontend
npm ci
cp .env.example .env
npm run dev
```

Open [CV Reflow](http://127.0.0.1:5173/) and choose **Try a sample CV**. Review the highlighted date, edit a job, and wait for **Saved**. Reload to check your changes, then preview and download the PDF. The sample uses a built-in CV and runs entirely in the browser.

## Run the upload API

The Vite server forwards `/api` to `API_TARGET` in `frontend/.env`. For real uploads, the Express API needs PostgreSQL and a configured analyzer host.

1. In another terminal, run `cd backend`, then `npm ci` and `cp .env.example .env`.
2. Set `DATABASE_URL` in `backend/.env` to a PostgreSQL database you control. The project uses PostgreSQL 16 in CI.
3. Configure the SSH alias `vps70` on your machine for noninteractive access to your own analyzer. The current [adapter](backend/src/modules/analysis/analyze.ts) runs Poppler's `pdftotext` under the `cvreflow` account with Bubblewrap and resource limits. It also invokes an authenticated `codex-cv` wrapper.
4. The host supplies the model instructions in `/var/lib/cv-reflow-codex/workspace/cv-analysis-v10.md`. The wrapper must expose this directory at `/workspace/cv-reflow`. On a provisioned host, `npm run codex:setup` checks the instructions and installs the output schema from [the Zod contract](backend/src/modules/analysis/format.ts) as `cv-reflow-codex`.
5. If PostgreSQL runs on the analyzer host, run `npm run db:tunnel` in a separate backend terminal. It forwards local port 15435 to port 15435 on that host.
6. Run `npm run db:migrate`, then `npm run dev`. Open [the health check](http://127.0.0.1:3000/api/health) to check the database connection. Use **Choose PDF** in the frontend to exercise the analyzer.

The host-specific wrapper and instructions are external prerequisites. The sample and automated tests work without SSH access or model credentials.

## How it works

- **Import.** [PDF.js](frontend/src/pdf/read.ts) checks for selectable text and records text positions and links for review. The browser sends the PDF to [`POST /api/analyses`](backend/src/modules/analysis/analysis.routes.ts). The backend numbers the extracted lines, requests structured output, and validates section data and references before saving. The browser receives progress events and the validated result.
- **Review and storage.** PostgreSQL stores the initial analysis as JSONB along with the PDF byte count. JSONB keeps custom sections and ordering together. [IndexedDB](frontend/src/cv/storage.ts) stores the active draft, including the source PDF and local edits. Drafts survive reloads in that browser. Editing on another device would require a sync mechanism.
- **Editing and export.** The [document editor](frontend/src/screens/WriteDocument.tsx) uses ProseMirror. The field editor and document editor share a [CV model](frontend/src/cv/model.ts). The [PDF renderer](frontend/src/pdf/write.ts) lays out the edited content using the selected template and embedded fonts. Preview and download use the same renderer. The exported layout follows the template, so page breaks can differ from the source.

## Run checks

Run these commands in each package directory after `npm ci`. The frontend build reads `API_TARGET` from the environment or `.env`.

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

The backend skips the database-backed PDF tests when `TEST_DATABASE_URL` is unset. To include them, install Poppler so that `pdftotext` is on your PATH. In `backend`, use a separate, disposable PostgreSQL database. The example below assumes a local test database named `cv_reflow_test` on port 5432 and a configured PostgreSQL user.

```sh
export TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:5432/cv_reflow_test
DATABASE_URL="$TEST_DATABASE_URL" node src/db/migrate.ts
npm test
```

[GitHub Actions](.github/workflows/ci.yml) runs both packages on each push and pull request. It provisions PostgreSQL for the API tests. The [English](backend/tests/fixtures/designer-en.pdf) and [Vietnamese](backend/tests/fixtures/student-vi.pdf) CVs contain fictional data. Fixed model responses let the tests check extraction, validation, and storage independently of model availability.

## Production

Cloudflare Tunnel routes `cv-reflow.jadt.io.vn` to [Nginx](deploy/cv-reflow.conf) on loopback port 18437. Nginx serves the built frontend and proxies API calls to the [systemd service](deploy/cv-reflow.service) on port 18438. In production, `ANALYSIS_TRANSPORT=local` runs Poppler in a sandbox and calls the fixed [Codex helper](deploy/cv-reflow-infer) through sudo. The default development transport uses SSH.

Each push to `main` deploys after both CI checks succeed. The workflow sends the built files through SSH with a dedicated key and a pinned host key. GitHub stores `CV_DEPLOY_HOST`, `CV_DEPLOY_KEY`, and `CV_DEPLOY_KNOWN_HOSTS` as repository secrets. Database and model credentials stay on the server.

The deploy account runs a [single release command](deploy/cv-reflow-release). It checks the tip of `main`, switches the active directory, and restarts the API. A failed startup or local health check restores the previous release when available. The workflow then verifies the public health response and revision. Keep schema migrations compatible with the previous release.

## Next steps

- Make the analyzer host and prompt configurable so contributors can run real imports on their own infrastructure.
- Measure section accuracy against more CV layouts, particularly multi-column documents.
- Add a browser test for the full upload, review, edit, reload, and download flow at phone and desktop widths.

See [AI usage](AI_USAGE.md) for development tools and a correction made during review.
