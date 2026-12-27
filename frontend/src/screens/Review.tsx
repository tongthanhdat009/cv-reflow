import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Flag,
  RefreshCw,
  ScanText,
} from "lucide-react";
import {
  fields,
  firstTarget,
  fixLabel,
  hasData,
  issues,
  plural,
  rowLabel,
  layoutOf,
  rowsOf,
  kindOf,
  visibleValue,
  type CV,
  type SectionId,
  type Row,
} from "../cv/model";
import { bottomBar, studio, studioScroll, studioTitle } from "../layout";
import { Button, FileLabel, icons } from "../ui";
import { Viewer } from "../pdf/Viewer";
import { usePreview } from "../pdf/usePreview";
import { Sources, type Workspace } from "./Sources";

function detail(cv: CV, section: SectionId) {
  const rows = rowsOf(cv, section).filter(hasData);
  const row = rows[0];
  if (!row) return "Not found";
  const first = row.values;
  const value = (key: string) => visibleValue(row, key);
  switch (section) {
    case "Contact":
      return [
        value("Full name"),
        value("Role title"),
        value("Email") || value("Phone") || value("Location") || value("Website"),
      ]
        .filter(Boolean)
        .join(" · ");
    case "Summary":
      return first.Summary;
    case "Experience": {
      const names = [
        ...new Set(
          rows.map((r) => visibleValue(r, "Company") || visibleValue(r, "Job title")).filter(Boolean),
        ),
      ];
      const summary = names.slice(0, 2).join(", ") + (names.length > 2 ? ` + ${names.length - 2}` : "");
      return [plural(rows.length, "role"), summary].filter(Boolean).join(" · ");
    }
    case "Education":
      return rows
        .map((school) =>
          fields.Education.map((field) => visibleValue(school, field))
            .filter(Boolean)
            .join(" · "),
        )
        .join("\n");
    case "Skills":
      return (
        rows
          .slice(0, 2)
          .map((r) => r.values.Skill)
          .join(", ") + (rows.length > 2 ? ` + ${rows.length - 2}` : "")
      );
    case "Projects": {
      const first = value("Project name") || value("Subtitle") || value("Link") || value("Description");
      return [plural(rows.length, "project"), first].filter(Boolean).join(" · ");
    }
    default: {
      const count = rows.length === 1 ? "1 entry" : `${rows.length} entries`;
      const names = rows
        .slice(0, 2)
        .map((entry) => fields.Custom.map((field) => visibleValue(entry, field)).find(Boolean));
      return `${count} · ${names.join(", ")}`;
    }
  }
}

export function Excerpt({ source }: { source: NonNullable<Row["source"]> }) {
  const start = source.text.indexOf(source.match);
  if (start < 0 || !source.match) return <>{source.text}</>;
  return (
    <>
      {source.text.slice(0, start)}
      <mark>{source.match}</mark>
      {source.text.slice(start + source.match.length)}
    </>
  );
}

export function Review(
  props: Workspace & { choose: () => void; reanalyze: () => void; continueEdit: () => void },
) {
  const { draft, edit, sources } = props;
  const cv = draft.cv;
  const problems = issues(cv).filter((issue) => issue.kind !== "empty");
  const first = problems[0];
  const rows = first ? rowsOf(cv, first.section) : [];
  const row = rows.find((entry) => entry.id === first?.id);
  const role = row && first?.section === "Experience" ? rowLabel(rows, first.section, rows.indexOf(row)) : "";
  const jobTitle = row && role ? visibleValue(row, "Job title") : "";
  const source = row?.source;
  const activeSource = sources.source ?? source;
  const preview = usePreview(draft, "Review", false, activeSource);
  const visible = layoutOf(cv).filter((item) => !item.hidden);
  const count = visible.filter(({ id }) => rowsOf(cv, id).some(hasData)).length;
  const check = first?.kind === "check";
  const canReanalyze = sources.pending.some((item) => item.text.trim());
  const original = (
    <Button
      className="shrink-0 gap-1.5 text-sm min-[960px]:hidden"
      aria-haspopup="dialog"
      onClick={() => preview.open("PDF", activeSource?.page)}
    >
      <BookOpen />
      Original
    </Button>
  );
  const nextAction = (
    <Button
      data-next-action
      aria-describedby={first ? "review-reason" : undefined}
      onClick={first ? () => edit(first) : props.continueEdit}
      variant={sources.count ? "secondary" : "primary"}
      className={`shrink-0 px-4 @max-[22rem]:w-full min-[960px]:text-[0.9375rem] ${sources.count ? "text-sm" : "max-[960px]:flex-1"}`}
    >
      {first ? fixLabel([first]) : "Continue to edit"}
      <ArrowRight />
    </Button>
  );

  return (
    <main className={`${studio} min-[960px]:grid-cols-[clamp(440px,40%,700px)_minmax(0,1fr)]`}>
      <div className={`${studioScroll} scroll-py-2`}>
        <div className="@container/review mx-auto max-w-[700px] px-4 py-5 min-[540px]:px-7 min-[760px]:py-8 min-[960px]:px-[clamp(24px,2.5vw,44px)] min-[960px]:[@media(max-height:820px)]:py-5">
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <h1 className={studioTitle} id="heading" tabIndex={-1}>
              Review your CV
            </h1>
            {sources.count && original}
          </div>
          <div
            className={`mt-2 min-w-0 items-center gap-x-3 min-[760px]:mt-3 ${canReanalyze ? "grid grid-cols-2 @min-[28rem]/review:grid-cols-[minmax(0,1fr)_auto_auto]" : "flex"}`}
          >
            <FileLabel
              className="mr-auto min-w-11 gap-2.5 font-semibold text-ink @max-[28rem]/review:col-span-full @max-[24rem]/screen:[&_small]:hidden [&_small]:font-normal [&_small]:text-muted [&_svg]:size-5 min-[760px]:text-base min-[760px]:[&_svg]:size-6"
              draft={draft}
            />
            {canReanalyze && (
              <Button className="gap-1.5 text-sm" onClick={props.reanalyze}>
                <ScanText size={15} />
                Reanalyze
              </Button>
            )}
            <Button className="shrink-0 gap-2 text-sm min-[760px]:text-base" onClick={props.choose}>
              <RefreshCw size={17} />
              Replace
            </Button>
          </div>
          <div className="mt-3 space-y-3 min-[760px]:mt-4">
            <Sources {...props} preview={preview} />
            {first && row ? (
              <div
                className={`grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-lg p-3.5 min-[760px]:-mx-3 min-[760px]:p-4 @min-[23rem]/review:grid-cols-[auto_minmax(0,1fr)_auto] ${check ? "bg-marker/55" : "bg-[#fff0ea]"}`}
              >
                <CircleAlert
                  aria-hidden="true"
                  className={`mt-0.5 size-5 self-start min-[760px]:size-6 ${check ? "text-[#80510b]" : "text-[#992f1c]"}`}
                />
                <div id="review-reason" className="min-w-0 text-sm leading-relaxed">
                  <div
                    className={`font-display text-xl leading-tight font-semibold tracking-[-.035em] min-[760px]:text-[1.375rem] ${check ? "text-ink" : "text-[#992f1c]"}`}
                  >
                    {check
                      ? "Missing end date"
                      : first.kind === "email"
                        ? "Invalid email"
                        : "Invalid date"}
                  </div>
                  <p className="mt-1 font-medium tracking-[-0.015em]">
                    {jobTitle && !role.split(" · ").includes(jobTitle) && `${jobTitle} · `}
                    {role || row.values.Email}
                  </p>
                  {!check && <p className="mt-1 text-sm">{first.message}</p>}
                  {source && (
                    <p>
                      <span className="mr-1.5 text-muted">Page {source.page} ·</span>
                      <Excerpt source={source} />
                    </p>
                  )}
                </div>
                <div className={`col-span-full @min-[23rem]/review:col-auto ${sources.count ? "" : "hidden min-[960px]:block"}`}>
                  {nextAction}
                </div>
              </div>
            ) : !sources.count ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-tint p-3.5 min-[760px]:-mx-3 min-[760px]:p-4">
                <span className="flex items-center gap-2 font-display text-xl font-semibold tracking-[-.035em] text-ink">
                  <CircleCheck /> Ready to edit
                </span>
                <div className="hidden min-[960px]:contents">{nextAction}</div>
              </div>
            ) : null}
          </div>
          <div className="mt-5 mb-2">
            <h2 className="sr-only">CV sections</h2>
            <p className="text-[0.8125rem] font-medium text-muted" aria-live="polite">
              {plural(count, "section")} found
              {first && ` · ${plural(problems.length, check ? "date" : "detail")} to check`}
              {sources.count && ` · ${sources.count} to review`}
            </p>
          </div>
          <div className="-mx-2 divide-y divide-rule border-y border-rule max-[960px]:[&>button]:scroll-mb-[calc(5rem+env(safe-area-inset-bottom))]">
            {visible.map(({ id, title }) => {
              const Icon = icons[kindOf(id)];
              const problem = problems.find((issue) => issue.section === id);
              const found = rowsOf(cv, id).some(hasData);
              return (
                <Button
                  className="group flex min-h-[70px] w-full justify-start gap-3 rounded-none px-2 py-2.5 text-left font-normal text-ink hover:bg-tint min-[760px]:min-h-[clamp(74px,9dvh,92px)] min-[760px]:gap-5 min-[960px]:[@media(max-height:820px)]:min-h-16 min-[960px]:[@media(max-height:820px)]:py-2"
                  key={id}
                  onClick={() => edit(problem ?? firstTarget(cv, id))}
                >
                  <Icon className="size-5 min-[760px]:size-6" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 font-display text-[1.1875rem] leading-tight font-semibold tracking-[-.035em] min-[760px]:text-[1.375rem]">
                      {title}
                      {problem && (
                        <span className="text-[#975206]">
                          <Flag size={16} fill="#ffc241" />
                          <span className="sr-only">{problem.message}</span>
                        </span>
                      )}
                    </span>
                    <span
                      className={`mt-0.5 text-sm wrap-anywhere text-body ${id === "Contact" || id === "Education" ? "block whitespace-pre-line" : "line-clamp-2 min-[960px]:line-clamp-1"}`}
                    >
                      {detail(cv, id)}
                    </span>
                  </span>
                  {found ? (
                    <ChevronRight className="size-5 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
                  ) : (
                    <span className="text-sm font-[550] text-cobalt">Add</span>
                  )}
                </Button>
              );
            })}
          </div>
        </div>
      </div>
      <Viewer preview={preview} mode="Review" source={sources.source ? undefined : source} />
      {!sources.count && (
        <footer className={`${bottomBar} sticky bottom-0`}>
          {original}
          {nextAction}
        </footer>
      )}
    </main>
  );
}
