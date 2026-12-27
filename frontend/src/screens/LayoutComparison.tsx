import { useEffect, useRef } from "react";
import { ArrowDown, ArrowLeftRight, Check, FileText } from "lucide-react";
import { templateIds } from "../cv/templates";
import { Button } from "../ui";
import { landingWidth, scrollToSection, sectionTitle } from "./Landing";

const benefits = [
  "Update job titles, dates and descriptions directly in your CV.",
  "Move projects or experience to the top for each application.",
  "Check page breaks before downloading your A4 PDF.",
];

function CompareSheets() {
  const figure = useRef<HTMLElement>(null);
  const slider = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const sheets = figure.current;
    const range = slider.current;
    if (!sheets || !range) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let hovering = window.matchMedia("(hover: hover)").matches && sheets.matches(":hover");
    let visible = false;
    let dragging = false;
    let frame = 0;
    let lastTime = 0;
    let phase = Math.PI / 2;

    const showSplit = (percent: number) => {
      sheets.style.setProperty("--split", `${percent}%`);
      const value = Math.round(percent);
      if (range.valueAsNumber !== value) range.valueAsNumber = value;
      const label = `${value}% Classic, ${100 - value}% Signal`;
      if (range.getAttribute("aria-valuetext") !== label) range.setAttribute("aria-valuetext", label);
    };

    function advance(time: number) {
      // Travel from one edge to the other in five seconds, easing into each turn.
      phase = (phase + ((time - lastTime) * Math.PI) / 5000) % (2 * Math.PI);
      lastTime = time;
      showSplit(50 - 50 * Math.cos(phase));
      frame = requestAnimationFrame(advance);
    }

    const schedule = () => {
      cancelAnimationFrame(frame);
      if (!visible || document.hidden || reduced.matches || dragging || hovering) return;
      if (range.matches(":focus-visible")) return;
      lastTime = performance.now();
      frame = requestAnimationFrame(advance);
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      schedule();
    });
    observer.observe(sheets);
    const events = new AbortController();
    const options = { signal: events.signal };
    const onInput = () => {
      const position = Math.acos(1 - range.valueAsNumber / 50);
      phase = phase > Math.PI ? 2 * Math.PI - position : position;
      showSplit(range.valueAsNumber);
      schedule();
    };
    function beginDrag() {
      dragging = true;
      schedule();
    }
    function release() {
      if (!dragging) return;
      dragging = false;
      schedule();
    }
    function onHover(event: PointerEvent) {
      hovering = event.type === "pointerenter" && event.pointerType !== "touch";
      schedule();
    }
    range.addEventListener("input", onInput, options);
    range.addEventListener("pointerdown", beginDrag, options);
    window.addEventListener("pointerup", release, options);
    window.addEventListener("pointercancel", release, options);
    sheets.addEventListener("pointerenter", onHover, options);
    sheets.addEventListener("pointerleave", onHover, options);
    range.addEventListener("focus", schedule, options);
    range.addEventListener("blur", schedule, options);
    reduced.addEventListener("change", schedule, options);
    document.addEventListener("visibilitychange", schedule, options);
    return () => {
      cancelAnimationFrame(frame);
      events.abort();
      observer.disconnect();
    };
  }, []);
  return (
    <figure ref={figure} className="mx-auto w-full max-w-[660px] [--split:50%]">
      <div className="relative mx-2 aspect-[1.38] rounded-sm bg-white shadow-[1px_4px_8px_#38210e14,8px_22px_42px_#51310121] ring-1 ring-[#38210e18]">
        <img
          src="/sample-signal.webp"
          alt="Trần Hà Lan’s CV in the Signal template"
          width={1061}
          height={1500}
          loading="lazy"
          className="absolute inset-0 size-full object-cover object-top"
        />
        <img
          src="/templates/classic.webp"
          alt="The same CV in the Classic template"
          width={1060}
          height={1500}
          loading="lazy"
          className="absolute inset-0 size-full object-cover object-top [clip-path:inset(0_calc(100%-var(--split))_0_0)]"
        />
        <input
          type="range"
          aria-label="Compare Classic and Signal layouts"
          ref={slider}
          aria-valuetext="50% Classic, 50% Signal"
          min={0}
          max={100}
          defaultValue={50}
          className="peer absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-(--split) grid w-0.5 -translate-x-1/2 place-content-center bg-[#102bea] peer-focus-visible:[&>span]:outline-3 peer-focus-visible:[&>span]:outline-offset-4 peer-focus-visible:[&>span]:outline-[#0c1a78]"
        >
          <span className="grid size-11 place-items-center rounded-full bg-[#102bea] text-white shadow-lg ring-2 ring-white">
            <ArrowLeftRight size={21} />
          </span>
        </span>
      </div>
      <figcaption className="mt-6 flex items-center justify-between gap-2 px-2 text-sm text-[#484963]">
        <span className="font-semibold text-[#0c1a78]">Classic</span>
        Drag to compare
        <span className="font-semibold text-[#0c1a78]">Signal</span>
      </figcaption>
    </figure>
  );
}

export function LayoutComparison() {
  return (
    <section aria-labelledby="benefits-title" className={`${landingWidth} py-14 sm:py-20 lg:py-26`}>
      <div className="mx-auto grid max-w-[660px] items-center gap-9 min-[920px]:max-w-none min-[920px]:grid-cols-[.87fr_1.13fr] min-[920px]:gap-[7%]">
        <div>
          <h2 id="benefits-title" className={`${sectionTitle} text-balance`}>
            A new layout for the CV you have.
          </h2>
          <p className="mt-5 text-lg leading-relaxed tracking-[-.02em] text-[#353958] sm:text-xl">
            Start with your PDF. Switch between {templateIds.length} templates without retyping a line.
          </p>
          <ul className="mt-6 grid gap-3.5 text-[#353958]">
            {benefits.map((line) => (
              <li key={line} className="flex items-start gap-3 leading-relaxed text-pretty">
                <Check aria-hidden="true" size={20} strokeWidth={2.25} className="mt-0.5 text-[#102bea]" />
                {line}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-x-7 gap-y-1 text-base sm:text-lg">
            <Button
              className="justify-start font-semibold text-[#102bea] hover:bg-transparent hover:text-[#0c1a78] hover:underline hover:underline-offset-4"
              onClick={() => scrollToSection("templates")}
            >
              Browse templates <ArrowDown size={19} />
            </Button>
            <a
              className="inline-flex min-h-11 items-center gap-2 font-medium tracking-tight hover:underline hover:underline-offset-4"
              href="/cv-reflow-sample.pdf"
              target="_blank"
              rel="noopener"
            >
              <FileText aria-hidden="true" /> View sample PDF
            </a>
          </div>
        </div>
        <CompareSheets />
      </div>
    </section>
  );
}
