import { useEffect, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ZoomIn, Menu, X } from "lucide-react";
import { Brand, Button, Questions } from "../ui";
import { page } from "../layout";
import { useAutoAdvance } from "./useAutoAdvance";
import { categories, templates, type TemplateId } from "../cv/templates";

export const landingWidth = `${page} max-w-[1304px]`;
export const sectionTitle =
  "text-[clamp(2rem,3.1vw,2.75rem)] font-[630] leading-[1.12] tracking-[-0.055em] text-[#102f27]";

export function scrollToSection(id: string, focusId?: string) {
  const section = document.getElementById(id);
  if (section instanceof HTMLDetailsElement) section.open = true;
  const target = focusId ? document.getElementById(focusId) : section;
  const focus = target instanceof HTMLDetailsElement ? target.querySelector("summary") : target;
  focus?.focus({ preventScroll: true });
  section?.scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
}

const links = [
  ["templates", "CV templates"],
  ["how-it-works", "How it works"],
  ["faq", "FAQ"],
] as const;

function Navigation({ close }: { close?: () => void }) {
  return links.map(([id, title]) => (
    <Button
      key={id}
      className="justify-start px-2 text-[0.9375rem] font-medium text-[#233d35] hover:bg-transparent hover:text-[#087654] hover:underline hover:underline-offset-4"
      onClick={() => {
        if (!close) return scrollToSection(id);
        close();
        requestAnimationFrame(() => scrollToSection(id));
      }}
    >
      {title}
    </Button>
  ));
}

export function LandingHeader({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    if (!menu) return;
    function dismissMenu(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setMenu(false);
      document.getElementById("menu")?.focus();
    }
    document.addEventListener("keydown", dismissMenu);
    return () => document.removeEventListener("keydown", dismissMenu);
  }, [menu]);
  return (
    <header className="border-b border-[#dce5df] bg-white" id="top" tabIndex={-1}>
      <div
        className={`${landingWidth} flex min-h-16 flex-wrap items-center justify-between gap-2 py-2 min-[860px]:grid min-[860px]:min-h-20 min-[860px]:grid-cols-[1fr_auto_1fr]`}
      >
        <Brand />
        <nav className="hidden min-[860px]:flex min-[860px]:gap-5 min-[1100px]:gap-8" aria-label="Main">
          <Navigation />
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <div className="max-[540px]:hidden">{children}</div>
          <Button
            id="menu"
            aria-label={menu ? "Close menu" : "Open menu"}
            className="min-[860px]:hidden"
            aria-expanded={menu}
            aria-controls={menu ? "mobile-links" : undefined}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X size={24} /> : <Menu size={24} />}
          </Button>
        </div>
        {menu && (
          <nav
            id="mobile-links"
            className="flex basis-full flex-col border-t border-[#dce5df] pt-1 min-[860px]:hidden"
            aria-label="Mobile"
          >
            <Navigation close={() => setMenu(false)} />
          </nav>
        )}
      </div>
    </header>
  );
}

const featured = [
  { id: "atlas", swatch: "bg-[#183964]" },
  { id: "sage", swatch: "bg-[#24845f]" },
  { id: "studio", swatch: "bg-[#e17a50]" },
] as const;

const paperPositions = [
  "-translate-x-[43%] translate-y-[5.5%] -rotate-[10deg] scale-[.85]",
  "z-10",
  "translate-x-[43%] translate-y-[5.5%] rotate-[10deg] scale-[.85]",
];

// Keep the center of each button on the exposed part of its sheet.
const previewAreas = ["left-0 w-3/5", "inset-x-0", "right-0 w-3/5"];

export function FeaturedTemplates({
  preview,
  disabled,
}: {
  preview: (id: TemplateId) => void;
  disabled: boolean;
}) {
  const [active, setActive] = useState(1);
  const stack = useAutoAdvance(
    disabled ? null : active,
    () => setActive((active + 1) % featured.length),
    (figure, duration) => {
      const progress = figure.querySelector("[data-progress]");
      return progress
        ? [progress.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], duration)]
        : [];
    },
  );
  return (
    <figure
      ref={stack}
      className="mx-auto flex w-full max-w-[570px] flex-col items-center pt-7 pb-6 min-[900px]:pt-10 min-[900px]:pb-8"
    >
      <div className="relative isolate aspect-[1.33] w-full">
        {featured.map(({ id }, index) => {
          const position = (index - active + 1 + featured.length) % featured.length;
          return (
            <div
              key={id}
              className={`absolute top-0 left-[24.5%] w-[51%] rounded-[1.6%] bg-white shadow-[0_3px_6px_#0f302318,0_18px_42px_-10px_#173c3038,0_0_0_1px_#1a45311a] motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-out motion-safe:hover:-translate-y-1 ${paperPositions[position]}`}
            >
              <img
                alt=""
                fetchPriority={id === "sage" ? "high" : "auto"}
                src={`/templates/${id}.webp`}
                width={1060}
                height={1500}
                className="w-full rounded-[inherit]"
              />
              <button
                type="button"
                id={`featured-${id}`}
                disabled={disabled}
                aria-label={`Open ${templates[id].name} sample CV`}
                aria-haspopup="dialog"
                className={`group absolute inset-y-0 cursor-zoom-in rounded-[inherit] ${previewAreas[position]}`}
                onClick={() => preview(id)}
              >
                <span
                  className={`absolute grid size-9 place-items-center rounded-full bg-[#103e32] text-white opacity-0 shadow-md motion-safe:transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 min-[540px]:size-10 ${position === 0 ? "top-2.5 left-2.5" : position === 1 ? "right-2.5 bottom-2.5" : "top-2.5 right-2.5"}`}
                >
                  <ZoomIn size={19} />
                </span>
              </button>
            </div>
          );
        })}
      </div>
      <figcaption className="relative mt-4 inline-flex rounded-full border border-[#d3e1d8] bg-white p-1 shadow-[0_6px_20px_#0b392816] min-[540px]:mt-4">
        {featured.map(({ id, swatch }, index) => (
          <Button
            key={id}
            aria-label={`Show ${templates[id].name} in front`}
            aria-pressed={index === active}
            onClick={() => setActive(index)}
            className="relative gap-2 overflow-hidden rounded-full px-3 text-sm text-[#314e43] aria-pressed:bg-[#103e32] aria-pressed:text-white min-[420px]:px-5"
          >
            <span className={`size-2.5 rounded-full ring-1 ring-white/65 ${swatch}`} />
            {templates[id].name}
            {index === active && (
              <span
                data-progress
                className="absolute inset-x-4 bottom-1 h-0.5 origin-left rounded-full bg-[#88efbf] [transform:scaleX(0)]"
              />
            )}
          </Button>
        ))}
      </figcaption>
    </figure>
  );
}

export function LandingFaq({ disabled }: { disabled: boolean }) {
  return (
    <section
      id="faq"
      tabIndex={-1}
      aria-labelledby="faq-title"
      className={`${landingWidth} flex flex-col items-center gap-6 py-12 min-[900px]:gap-8 min-[900px]:py-20`}
    >
      <h2
        id="faq-title"
        className="text-center text-[clamp(2.125rem,3.7vw,3.25rem)] leading-[1.05] font-[630] tracking-[-.055em] text-balance text-[#102f27]"
      >
        Frequently asked{" "}
        <em className="font-[Spectral,Georgia,serif] text-[1.12em] font-semibold text-[#087654]">
          questions
        </em>
      </h2>
      <div className="w-full max-w-4xl rounded-3xl border border-[#d3e3db] bg-[#f7faf7] px-4 shadow-[0_12px_36px_-18px_#123e3226] min-[540px]:px-7">
        <Questions />
      </div>
      <Button
        variant="secondary"
        className="gap-3 rounded-full border-[#bdd3c8] px-5 font-semibold"
        onClick={() => scrollToSection("top", disabled ? "cancel-read" : "choose")}
      >
        Back to upload <ArrowUp size={17} />
      </Button>
    </section>
  );
}

const footerLink =
  "justify-start rounded-sm text-left text-[0.9375rem] font-normal text-[#cbdfd5] hover:bg-transparent hover:text-white hover:underline underline-offset-4";
const footerGroup =
  "flex flex-col items-start [&_h3]:mb-2 [&_h3]:font-semibold [&_h3]:tracking-[-.02em]";

export function LandingFooter({
  browse,
  choose,
  trySample,
  resume,
  disabled,
}: {
  browse: (category: (typeof categories)[number]) => void;
  choose: () => void;
  trySample: () => void;
  resume?: () => void;
  disabled: boolean;
}) {
  return (
    <footer className="bg-[#0c3027] text-white [&_:focus-visible]:outline-[#9ae2bc]!">
      <div className={landingWidth}>
        <div className="grid grid-cols-2 gap-x-5 gap-y-8 py-10 min-[620px]:grid-cols-3 min-[900px]:grid-cols-[1.9fr_1fr_1fr_1fr] min-[900px]:py-16">
          <div className="col-span-full min-[900px]:col-span-1">
            <Brand inverse />
            <p className="mt-4 max-w-[290px] text-[0.9375rem] leading-relaxed text-[#b5cfc2]">
              Turn an existing PDF into a CV you can edit, rearrange and download.
            </p>
          </div>
          <nav aria-label="CV editor" className={footerGroup}>
            <h3>CV editor</h3>
            {resume && (
              <Button className={footerLink} onClick={resume} disabled={disabled}>
                Resume draft
              </Button>
            )}
            <Button className={footerLink} disabled={disabled} onClick={choose}>
              Upload a PDF
            </Button>
            <Button
              id="footer-sample"
              className={footerLink}
              disabled={disabled}
              onClick={trySample}
            >
              Try a sample CV
            </Button>
            <Button className={footerLink} onClick={() => scrollToSection("how-it-works")}>
              How it works
            </Button>
          </nav>
          <nav aria-label="Template categories" className={footerGroup}>
            <h3>Templates</h3>
            {categories.map((category) => (
              <Button key={category} className={footerLink} onClick={() => browse(category)}>
                {category}
              </Button>
            ))}
          </nav>
          <nav
            aria-label="Help"
            className={`${footerGroup} max-[620px]:col-span-full max-[620px]:grid max-[620px]:grid-cols-2 max-[620px]:gap-x-5 max-[620px]:[&_h3]:col-span-full`}
          >
            <h3>Help</h3>
            <Button className={footerLink} onClick={() => scrollToSection("pdf-requirements")}>
              PDF requirements
            </Button>
            <Button className={footerLink} onClick={() => scrollToSection("edit-sections")}>
              Adding sections
            </Button>
            <Button className={footerLink} onClick={() => scrollToSection("file-privacy")}>
              File privacy
            </Button>
            <Button className={footerLink} onClick={() => scrollToSection("faq")}>
              FAQ
            </Button>
          </nav>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-[#35554b] py-5 text-sm text-[#b5cfc2]">
          <span>© {new Date().getFullYear()} CV Reflow</span>
          <span>Company logos and testimonials are illustrative.</span>
          <Button
            className="gap-2 text-sm text-white hover:bg-transparent hover:text-white hover:underline"
            onClick={() => scrollToSection("top")}
          >
            Back to top <ArrowUp size={16} />
          </Button>
        </div>
      </div>
    </footer>
  );
}

export function BrowseButton() {
  return (
    <Button
      className="gap-1 rounded-[11px] border-[#b6c9be] font-semibold hover:border-[#7a9c89] hover:bg-white max-[540px]:text-sm min-[540px]:min-h-14 min-[540px]:gap-2.5 min-[540px]:border min-[540px]:bg-white/60 min-[540px]:px-5 min-[540px]:py-2 min-[540px]:text-[#15392f] min-[1080px]:px-6"
      onClick={() => scrollToSection("templates")}
    >
      Browse templates <ArrowDown size={18} />
    </Button>
  );
}
