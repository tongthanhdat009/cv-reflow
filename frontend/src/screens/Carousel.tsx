import { type KeyboardEvent, useEffect, useEffectEvent, useLayoutEffect, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "../ui";

const navigationButton =
  "rounded-full border border-[#b7ccc1] bg-white text-[#103e32] hover:border-[#103e32] hover:bg-[#103e32] hover:text-white aria-disabled:opacity-40 aria-disabled:hover:border-[#b7ccc1] aria-disabled:hover:bg-white aria-disabled:hover:text-[#103e32]";

export function useCarousel(count: number, suspended = false) {
  const [rail, setRail] = useState<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState<HTMLSpanElement | null>(null);
  const [first, setFirst] = useState(0);
  const [visible, setVisible] = useState(1);
  const [requestedPage, setRequestedPage] = useState<number>();
  const [motionAllowed, setMotionAllowed] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const pageCount = Math.ceil(count / visible);
  const lastStart = Math.max(0, count - visible);
  const activePage = first >= lastStart ? pageCount - 1 : Math.floor(first / visible);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setMotionAllowed(!motion.matches);
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);

  useLayoutEffect(() => {
    const card = rail?.firstElementChild;
    if (!rail || !card) return;
    setRequestedPage(0);
    let step = 0;
    const updateFirst = () => {
      if (!step) return;
      const offset = Math.min(rail.scrollLeft, rail.scrollWidth - rail.clientWidth);
      setFirst(Math.max(0, Math.round(offset / step)));
    };
    const measure = () => {
      const width = card.getBoundingClientRect().width;
      const gap = Number.parseFloat(getComputedStyle(rail).columnGap);
      step = width + gap;
      if (!step) return;
      setVisible(Math.max(1, Math.round((rail.clientWidth + gap) / step)));
      updateFirst();
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(rail);
    rail.addEventListener("scroll", updateFirst);
    return () => {
      resize.disconnect();
      rail.removeEventListener("scroll", updateFirst);
    };
  }, [rail]);

  function goTo(targetPage: number, automatic = false) {
    if (!rail) return;
    const index = Math.max(0, Math.min(targetPage * visible, lastStart));
    if (index === first) return;
    const card = rail.children[index];
    if (!(card instanceof HTMLElement)) return;
    setRequestedPage(automatic ? undefined : index);
    rail.scrollTo({ left: card.offsetLeft });
  }

  const nextPage = activePage + 1;
  const previousPage = Math.ceil(first / visible) - 1;
  const advance = useEffectEvent(() => goTo(first >= lastStart ? 0 : nextPage, true));
  useEffect(() => {
    if (!rail || !progress || !motionAllowed || suspended || rail.childElementCount <= visible) return;
    const timer = progress.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
      duration: 5500,
      fill: "both",
    });
    timer.pause();
    timer.onfinish = advance;
    let onScreen = false;
    let inspecting = window.matchMedia("(hover: hover)").matches && rail.matches(":hover");
    const schedule = () => {
      if (!onScreen || inspecting || document.hidden || rail.matches(":focus-within")) timer.pause();
      else timer.play();
    };
    const intersection = new IntersectionObserver(([entry]) => {
      onScreen = !!entry?.isIntersecting;
      schedule();
    });
    intersection.observe(rail);
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    rail.addEventListener(
      "pointerenter",
      () => {
        inspecting = true;
        schedule();
      },
      options,
    );
    rail.addEventListener(
      "pointerleave",
      () => {
        inspecting = false;
        schedule();
      },
      options,
    );
    rail.addEventListener("focusin", schedule, options);
    rail.addEventListener("focusout", schedule, options);
    rail.addEventListener(
      "scroll",
      () => {
        timer.currentTime = 0;
        schedule();
      },
      options,
    );
    document.addEventListener("visibilitychange", schedule, options);
    return () => {
      timer.onfinish = null;
      timer.cancel();
      listeners.abort();
      intersection.disconnect();
    };
  }, [rail, progress, motionAllowed, suspended, visible]);

  function navigate(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const card = event.currentTarget;
    const targets: Record<string, Element | null | undefined> = {
      ArrowLeft: card.previousElementSibling,
      ArrowRight: card.nextElementSibling,
      Home: rail?.firstElementChild,
      End: rail?.lastElementChild,
    };
    const target = targets[event.key];
    if (!(target instanceof HTMLElement)) return;
    event.preventDefault();
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  }

  return {
    setRail,
    first,
    last: Math.min(first + visible, count),
    requestedPage,
    nextPage,
    previousPage,
    navigate,
    pageCount,
    activePage,
    goTo,
    setProgress,
  };
}

interface CarouselProps {
  carousel: ReturnType<typeof useCarousel>;
  item: "template" | "testimonial";
}

export function CarouselArrows({ carousel, item }: CarouselProps) {
  const { first, activePage, pageCount, previousPage, nextPage, goTo } = carousel;
  if (pageCount <= 1) return null;
  return (
    <>
      <Button
        className={navigationButton}
        aria-controls={`${item}-cards`}
        aria-label={`Previous ${item}s`}
        aria-disabled={first === 0}
        onClick={() => goTo(previousPage)}
      >
        <ArrowLeft size={21} />
      </Button>
      <Button
        className={navigationButton}
        aria-controls={`${item}-cards`}
        aria-label={`Next ${item}s`}
        aria-disabled={activePage === pageCount - 1}
        onClick={() => goTo(nextPage)}
      >
        <ArrowRight size={21} />
      </Button>
    </>
  );
}

export function CarouselPages({ carousel, item }: CarouselProps) {
  const { pageCount, activePage, goTo, setProgress } = carousel;
  if (pageCount <= 1) return null;
  const firstDot = Math.max(0, Math.min(activePage - 3, pageCount - 7));
  const dots = Array.from({ length: Math.min(7, pageCount) }, (_, offset) => firstDot + offset);
  return (
    <fieldset
      aria-label={item === "template" ? "Template pages" : "Testimonial pages"}
      className="mt-3 flex min-w-0 flex-wrap justify-center min-[900px]:mt-5"
    >
      {dots.map((dot) => {
        const active = dot === activePage;
        const edge = (dot === firstDot && dot > 0) || (dot === dots.at(-1) && dot < pageCount - 1);
        return (
          <button
            key={dot}
            type="button"
            className="group grid size-11 cursor-pointer place-items-center rounded-full motion-safe:transition-[width] motion-safe:duration-200 min-[400px]:aria-[current=page]:w-16"
            aria-controls={`${item}-cards`}
            aria-label={`Show ${item} page ${dot + 1} of ${pageCount}`}
            aria-current={active ? "page" : undefined}
            onClick={() => goTo(dot)}
          >
            {active ? (
              <span className="h-2 w-9 overflow-hidden rounded-full bg-[#a4c8ba] ring-1 ring-[#526d61] min-[400px]:w-12">
                <span
                  ref={setProgress}
                  className="block size-full origin-left rounded-full bg-[#095943]"
                />
              </span>
            ) : (
              <span
                className={`rounded-full bg-[#526d61] motion-safe:transition-colors group-hover:bg-[#095943] ${edge ? "size-1.5" : "size-2"}`}
              />
            )}
          </button>
        );
      })}
    </fieldset>
  );
}
