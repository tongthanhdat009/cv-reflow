import { useEffect, useState, type ReactNode } from "react";
import { ArrowUp, ArrowUpRight, Menu, X } from "lucide-react";
import { Button, Questions, Wordmark } from "../ui";
import { page } from "../layout";

export const landingWidth = `${page} max-w-[1344px]`;
export const deskSerif = "font-display font-medium tracking-[-.064em]";
export const sectionTitle =
  `${deskSerif} text-[clamp(2.5rem,5.2vw,4.5rem)] leading-[1.04] text-[#0c1a78]`;
export const uploadButton =
  "rounded-xl bg-[#102bea] font-semibold text-white hover:bg-[#0c1a9e] hover:text-white motion-safe:transition-[translate,background-color] motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0";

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
  ["templates", "Templates"],
  ["how-it-works", "How it works"],
  ["faq", "FAQ"],
] as const;

export function LandingHeader({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    document.querySelector<HTMLButtonElement>("#site-menu button")?.focus({ preventScroll: true });
    function dismiss(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      document.getElementById("menu")?.focus();
    }
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, [open]);

  return (
    <header id="top" tabIndex={-1} className="relative z-20 text-[#111122] min-[660px]:absolute min-[660px]:inset-x-0 min-[660px]:top-0">
      <div className="flex min-h-16 items-center gap-1 pr-2 pl-4 min-[660px]:min-h-[clamp(72px,5.7vw,108px)] min-[660px]:pr-[4%] min-[660px]:pl-[13%] min-[1040px]:gap-[2.5vw]">
        <Wordmark />
        <nav
          aria-label="Main"
          id="site-menu"
          className={`ml-auto items-center gap-[2.5vw] ${
            open
              ? "flex max-[1040px]:absolute max-[1040px]:inset-x-0 max-[1040px]:top-full max-[1040px]:flex-col max-[1040px]:gap-0 max-[1040px]:border-t max-[1040px]:border-[#111122]/10 max-[1040px]:bg-[#fffdf7] max-[1040px]:p-3 max-[1040px]:shadow-lg"
              : "hidden min-[1040px]:flex"
          }`}
        >
          {links.map(([id, title]) => (
            <Button
              key={id}
              onClick={() => {
                setOpen(false);
                scrollToSection(id);
              }}
              className="text-[clamp(1rem,1.35vw,1.43rem)] font-[550] text-inherit hover:bg-transparent hover:text-[#102bea] max-[1040px]:w-full"
            >
              {title}
            </Button>
          ))}
        </nav>
        <div className="flex items-center gap-1 max-[1040px]:ml-auto">
          {children}
          <Button
            id="menu"
            className="text-inherit hover:bg-[#fff1ba] min-[1040px]:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={25} /> : <Menu size={25} />}
          </Button>
        </div>
      </div>
    </header>
  );
}

export function LandingFaq() {
  return (
    <section
      id="faq"
      tabIndex={-1}
      aria-labelledby="faq-title"
      className={`${page} grid max-w-[968px] gap-8 py-16 md:gap-12 md:py-24`}
    >
      <h2 id="faq-title" className={`${sectionTitle} text-center text-balance`}>
        Frequently asked questions
      </h2>
      <div className="border-y border-[#0c1a78]/20 [&>div]:divide-[#0c1a78]/20 [&_summary]:text-[#101949] [&_summary:hover]:text-[#102bea] [&_summary>span]:bg-[#ffeaab] [&_summary>span]:text-[#0c1a78] [&_details[open]_summary>span]:bg-[#0c1a78] [&_details[open]_summary>span]:text-white [&_p]:text-[#454761]">
        <Questions />
      </div>
    </section>
  );
}

const footerLink =
  "inline-flex min-h-11 items-center justify-start gap-1.5 text-[.9375rem] font-normal tracking-[-.015em] text-[#e0e5ff] hover:bg-transparent hover:text-[#ffe18a] hover:underline hover:underline-offset-4";

const helpLinks = [
  ["faq", "FAQ"],
  ["pdf-requirements", "PDF requirements"],
  ["file-privacy", "File privacy"],
] as const;

export function LandingFooter({ disabled, choose }: { disabled: boolean; choose: () => void }) {
  return (
    <footer>
      <div className="relative isolate grid min-h-[300px] place-content-center justify-items-center gap-6 overflow-hidden bg-[#ffdb6b] px-5 py-14 text-center sm:min-h-[clamp(320px,27vw,520px)]">
        <img
          className="absolute inset-0 -z-10 size-full object-cover object-center"
          src="/desk-envelope.webp"
          alt=""
          loading="lazy"
        />
        <div>
          <h2 className={`${sectionTitle} mx-auto max-w-[13ch] text-balance sm:max-w-none`}>Ready to edit your CV?</h2>
          <p className="mt-3 font-medium tracking-tight sm:text-lg">Free to use. No account required.</p>
        </div>
        <Button
          className={`${uploadButton} px-7 py-4 text-lg`}
          disabled={disabled}
          onClick={choose}
        >
          Upload a PDF <ArrowUpRight size={20} />
        </Button>
      </div>
      <div className="bg-[#0a155f] text-white [&_:focus-visible]:outline-[#ffe18a]!">
        <div className={landingWidth}>
          <div className="grid grid-cols-2 gap-x-5 gap-y-9 pt-11 pb-8 sm:py-14 min-[760px]:grid-cols-[2fr_1fr_1fr] md:gap-10 lg:py-16">
            <div className="col-span-2 min-[760px]:col-span-1">
              <Wordmark inverse />
              <p className="mt-4 max-w-[33ch] leading-relaxed tracking-[-.015em] text-pretty text-[#ccd4fa]">
                Turn your existing PDF into an editable CV and tailor it to your next role.
              </p>
            </div>
            <nav aria-label="Product" className="flex flex-col items-start">
              <h2 className="mb-2 font-semibold tracking-tight text-[#ffe18a]">Product</h2>
              <Button className={footerLink} onClick={() => scrollToSection("templates")}>
                CV templates
              </Button>
              <Button className={footerLink} onClick={() => scrollToSection("how-it-works")}>
                How it works
              </Button>
              <a className={footerLink} href="/cv-reflow-sample.pdf" target="_blank" rel="noopener">
                Sample PDF <ArrowUpRight aria-hidden="true" size={16} />
              </a>
            </nav>
            <nav aria-label="Help" className="flex flex-col items-start">
              <h2 className="mb-2 font-semibold tracking-tight text-[#ffe18a]">Help</h2>
              {helpLinks.map(([id, label]) => (
                <Button key={id} className={footerLink} onClick={() => scrollToSection(id)}>
                  {label}
                </Button>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-3 border-t border-white/20 py-5 text-sm sm:gap-8">
            <p className="mr-auto text-[#ccd4fa]">© {new Date().getFullYear()} CV Reflow</p>
            <a
              href="https://github.com/tongthanhdat009/cv-reflow"
              className={footerLink}
              target="_blank"
              rel="noopener"
            >
              GitHub <ArrowUpRight aria-hidden="true" size={16} />
            </a>
            <Button
              className="group gap-3 rounded-full text-sm text-white hover:bg-transparent hover:text-[#ffe18a]"
              aria-label="Back to top"
              onClick={() => scrollToSection("top", disabled ? "cancel-read" : "choose")}
            >
              <span className="hidden sm:inline">Back to top</span>
              <span className="grid size-11 place-items-center rounded-full border border-white/45 group-hover:border-[#ffe18a] group-hover:bg-[#ffe18a] group-hover:text-[#0a155f] motion-safe:transition-colors">
                <ArrowUp aria-hidden="true" />
              </span>
            </Button>
          </div>
        </div>
      </div>
    </footer>
  );
}
