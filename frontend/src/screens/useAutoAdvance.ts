import { useEffect, useEffectEvent, useRef } from "react";

export function useAutoAdvance(
  current: number | string | null,
  onAdvance: () => void,
  animate: (container: HTMLElement, duration: number) => Animation[],
) {
  const ref = useRef<HTMLElement>(null);
  const advance = useEffectEvent(onAdvance);
  const start = useEffectEvent(animate);

  useEffect(() => {
    const container = ref.current;
    if (!container || current === null) return;
    const controls = container.querySelector("[data-auto-controls]") ?? container;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const hover = window.matchMedia("(hover: hover)");
    let visible = false;
    let animations: Animation[] = [];

    function reset() {
      for (const animation of animations) {
        animation.onfinish = null;
        animation.cancel();
      }
      animations = [];
    }

    const update = () => {
      if (reduced.matches) {
        reset();
        return;
      }
      if (
        !visible ||
        document.hidden ||
        document.querySelector("dialog:modal") ||
        (hover.matches && controls.matches(":hover")) ||
        container.querySelector(":focus")
      ) {
        for (const animation of animations) animation.pause();
        return;
      }
      if (!animations.length) {
        animations = start(container, 5500);
        if (animations[0]) animations[0].onfinish = advance;
      }
      for (const animation of animations) animation.play();
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      update();
    });
    observer.observe(container);
    const events = new AbortController();
    const options = { signal: events.signal };
    controls.addEventListener("pointerenter", update, options);
    controls.addEventListener("pointerleave", update, options);
    document.addEventListener("focusin", update, options);
    document.addEventListener("focusout", update, options);
    document.addEventListener("visibilitychange", update, options);
    reduced.addEventListener("change", update, options);
    return () => {
      observer.disconnect();
      events.abort();
      reset();
    };
  }, [current]);

  return ref;
}
