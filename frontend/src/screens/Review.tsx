import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  CircleAlert,
  CircleCheck,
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
      className={`px-4 @max-[22rem]:w-full min-[960px]:min-h-11 min-[960px]:text-sm ${sources.count ? "text-sm" : "max-[960px]:flex-1"}`}
    >
      {first ? fixLabel([first]) : "Continue to edit"}
      <ArrowRight />
    </Button>
  );

  return (
    <main className={`${studio} min-[960px]:grid-cols-[minmax(430px,44%)_minmax(0,1fr)]`}>
      <div className={`${studioScroll} scroll-py-2`}>
        <div className="@container/review mx-auto max-w-[660px] px-4 py-4 min-[540px]:px-7 min-[760px]:py-8 min-[960px]:[@media(max-height:820px)]:py-5 min-[1200px]:px-10 min-[1440px]:px-12">
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <h1 className={studioTitle} id="heading" tabIndex={-1}>
              Review your CV
            </h1>
            {sources.count && original}
          </div>
          <div
            className={`mt-2 min-w-0 items-center rounded-xl border border-[#dce5df] bg-[#f9fbf9] px-3 py-1.5 min-[760px]:mt-5 min-[760px]:px-4 min-[760px]:py-2 ${canReanalyze ? "grid grid-cols-2 gap-x-3 @min-[28rem]/review:grid-cols-[minmax(0,1fr)_auto_auto]" : "flex gap-2"}`}
          >
            <FileLabel
              className="mr-auto gap-2.5 font-[550] @max-[28rem]/review:col-span-full @max-[24rem]/screen:[&_small]:hidden [&_svg]:size-8 [&_svg]:rounded-lg [&_svg]:bg-[#ffebe5] [&_svg]:p-1.5 [&_svg]:text-[#ad3f28]"
              draft={draft}
            />
            {canReanalyze && (
              <Button className="gap-1.5 text-sm" onClick={props.reanalyze}>
                <ScanText size={15} />
                Reanalyze
              </Button>
            )}
            <Button className="shrink-0 gap-1.5 text-sm" onClick={props.choose}>
              <RefreshCw size={15} />
              Replace
            </Button>
          </div>
          <div className="mt-4 space-y-3 min-[760px]:mt-5">
            <Sources {...props} preview={preview} />
            {first && row ? (
              <div
                className={`@container flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 min-[760px]:p-5 ${check ? "border-[#f2d89d] bg-[#fff8e8]" : "border-[#efc8bd] bg-[#fff4ee]"}`}
              >
                <div id="review-reason" className="min-w-0 flex-[1_0_min(210px,100%)]">
                  <div
                    className={`flex items-center gap-2 text-[0.9375rem] font-semibold tracking-tight ${check ? "text-[#884609]" : "text-[#992f1c]"}`}
                  >
                    <CircleAlert size={18} />
                    {check
                      ? "Missing end date"
                      : first.kind === "email"
                        ? "Invalid email"
                        : "Invalid date"}
                  </div>
                  <p className="mt-2 font-semibold tracking-[-0.02em]">
                    {first.section === "Experience"
                      ? rowLabel(rows, first.section, rows.indexOf(row))
                      : row.values.Email}
                  </p>
                  {!check && <p className="mt-1 text-sm">{first.message}</p>}
                  {source && (
                    <p className="mt-1 text-sm">
                      <span className="mr-1.5 text-[#745322]">Page {source.page} ·</span>
                      <Excerpt source={source} />
                    </p>
                  )}
                </div>
                <div className={sources.count ? "contents" : "hidden min-[960px]:contents"}>
                  {nextAction}
                </div>
              </div>
            ) : !sources.count ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#e9f7ee] p-3 min-[760px]:p-4">
                <span className="flex items-center gap-2 text-[0.9375rem] font-semibold text-[#095943]">
                  <CircleCheck /> Ready to edit
                </span>
                <div className="hidden min-[960px]:contents">{nextAction}</div>
              </div>
            ) : null}
          </div>
          <div className="mt-5 mb-2 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 min-[760px]:mt-8 min-[960px]:[@media(max-height:820px)]:mt-5">
            <h2 className="text-xl font-semibold tracking-[-0.04em]">CV sections</h2>
            <p className="text-[0.8125rem] font-medium text-[#53695f]" aria-live="polite">
              {plural(count, "section")} found
              {first && ` · ${plural(problems.length, check ? "date" : "detail")} to check`}
              {sources.count && ` · ${sources.count} to review`}
            </p>
          </div>
          <div className="-mx-2 divide-y divide-[#e4ebe6] max-[960px]:[&>button]:scroll-mb-[calc(5rem+env(safe-area-inset-bottom))]">
            {visible.map(({ id, title }) => {
              const Icon = icons[kindOf(id)];
              const problem = problems.find((issue) => issue.section === id);
              const found = rowsOf(cv, id).some(hasData);
              return (
                <Button
                  className="group flex min-h-[68px] w-full justify-start gap-3 rounded-none px-2 py-2 text-left font-normal text-inherit hover:rounded-xl hover:bg-[#f3f8f5] min-[760px]:min-h-[74px] min-[960px]:[@media(max-height:820px)]:min-h-[63px] min-[760px]:gap-3.5"
                  key={id}
                  onClick={() => edit(problem ?? firstTarget(cv, id))}
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[#eaf4ee] text-[#0a6049] transition-colors group-hover:bg-[#d9eee2] min-[760px]:size-10">
                    <Icon size={19} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-[0.9375rem] font-[610]">
                      {title}
                      {problem && (
                        <span className="text-[#99530a]">
                          <CircleAlert size={15} />
                          <span className="sr-only">{problem.message}</span>
                        </span>
                      )}
                    </span>
                    <span
                      className={`mt-1 text-sm wrap-anywhere text-[#53695f] ${id === "Contact" || id === "Education" ? "block whitespace-pre-line" : "line-clamp-2"}`}
                    >
                      {detail(cv, id)}
                    </span>
                  </span>
                  {found ? (
                    <ChevronRight className="text-[#64796f] motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
                  ) : (
                    <span className="text-sm font-[550] text-[#095943]">Add</span>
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
