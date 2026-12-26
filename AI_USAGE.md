# AI usage

## Development

I used OpenAI Codex to work on the React and Express code, the CV data model, PDF layout, and automated tests. I also used Codex agents for code review, CI setup, and documentation. I requested logo concepts through Google Gemini on the web.

## CV parsing

The application uses a separate Codex CLI setup called `codex-cv`. The backend sends numbered lines of extracted text to the model. It checks the structured response with Zod and verifies references against the source before storage. Automated tests use fixed responses so they can run without provider credentials.

## A correction after reviewing an import

A model response could put a degree in Education and also flag the same source line as unplaced. That made the reviewer handle information already present in the CV. I changed the import logic to use line references for populated education entries. A fully covered line leaves the review queue. An uncovered line with extra information stays visible, even when its text matches a line on another page.

The [parser tests](backend/tests/integration/analysis.test.ts) cover the duplicate, incomplete mappings, and invalid source references.
