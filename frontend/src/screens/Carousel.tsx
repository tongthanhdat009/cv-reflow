import { type KeyboardEvent, useEffect, useEffectEvent, useLayoutEffect, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "../ui";

export const navigationButton =
  "size-11 rounded-full border border-[#0c1a78]/40 text-[#0c1a78] hover:border-[#0c1a78] hover:bg-[#ffdf78] hover:text-[#0c1a78] aria-disabled:cursor-default aria-disabled:border-[#0c1a78]/15 aria-disabled:bg-transparent aria-disabled:text-[#0c1a78]/40 [&_svg]:size-5";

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
}

export function CarouselArrows({ carousel }: CarouselProps) {
  const { first, activePage, pageCount, previousPage, nextPage, goTo } = carousel;
  if (pageCount <= 1) return null;
  return (
    <>
      <Button
        className={navigationButton}
        aria-controls="template-cards"
        aria-label="Previous templates"
        aria-disabled={first === 0}
        onClick={() => goTo(previousPage)}
      >
        <ArrowLeft />
      </Button>
      <Button
        className={navigationButton}
        aria-controls="template-cards"
        aria-label="Next templates"
        aria-disabled={activePage === pageCount - 1}
        onClick={() => goTo(nextPage)}
      >
        <ArrowRight />
      </Button>
    </>
  );
}

export function CarouselPages({ carousel }: CarouselProps) {
  const { pageCount, activePage, goTo, setProgress } = carousel;
  if (pageCount <= 1) return null;
  const start = Math.max(0, Math.min(activePage - 2, pageCount - 5));
  const pages = Array.from({ length: Math.min(5, pageCount) }, (_, offset) => start + offset);
  return (
    <fieldset
      aria-label="Template pages"
      className="mt-3 flex min-w-0 flex-wrap justify-center sm:mt-5"
    >
      {pages.map((page) => {
        const active = page === activePage;
        return (
          <button
            key={page}
            type="button"
            className="group grid h-11 w-12 cursor-pointer place-items-center rounded-sm px-1 sm:w-16"
            aria-controls="template-cards"
            aria-label={`Show template page ${page + 1} of ${pageCount}`}
            aria-current={active ? "page" : undefined}
            onClick={() => goTo(page)}
          >
            <span className="h-1 w-full overflow-hidden rounded-full bg-[#0c1a78]/15 group-hover:bg-[#0c1a78]/40 group-aria-[current=page]:bg-[#ffce43]">
              {active && (
                <span ref={setProgress} className="block size-full origin-left rounded-full bg-[#102bea]" />
              )}
            </span>
          </button>
        );
      })}
    </fieldset>
  );
}
