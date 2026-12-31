# AI usage

## Development

I used OpenAI Codex to work on the React and Express code, the CV data model, PDF layout, and automated tests. I also used Codex agents for code review, CI setup, and documentation. I requested logo concepts through Google Gemini on the web.

I used Fleet to generate design mockups and desk backgrounds for the landing page and editor. I used Codex to implement the layouts in React and Tailwind CSS and to test the desktop and mobile flows with Playwright.

## Demo video

I used Codex to help write the script, record the browser walkthrough, and sync the captions and button highlights. I used [Vibi](https://vibi.pro/) to narrate the Vietnamese script with the Khang voice and Eleven v4 Turbo. I added emotion tags to adjust the delivery.

## CV parsing

For uploads, the [analyzer](backend/src/modules/analysis/analyze.ts) extracts text with Poppler and numbers each line across the PDF. A separate Codex CLI setup called `codex-cv` sends those lines, including any contact details, through Egg Proxy to GPT-6.3 Astra with low reasoning effort. Earlier parser trials used NVIDIA NIM. The [parser](backend/src/modules/analysis/format.ts) checks the response with Zod and validates source references before storage.

These checks can catch a reference to a missing line. They cannot tell whether the model assigned a real line to the right job or captured every detail. Review lets you compare the result with the original PDF before export. The built-in sample runs in the browser. Automated tests use fixed responses, so they do not measure live model accuracy.

## A correction after reviewing an import

A model response could put a degree in Education and also flag the same source line as unplaced. That made the reviewer handle information already present in the CV. I changed the parser to remove a line from the review queue when a populated education entry lists its ID in `coveredLines`. An uncited duplicate on another page stays visible because it has a different ID.

The [parser tests](backend/tests/integration/analysis.test.ts) cover the duplicate, incomplete mappings, and invalid source references.
