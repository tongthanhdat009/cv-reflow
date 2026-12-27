import { useEffect, useRef } from "react";
import { landingWidth } from "./Landing";

const companies = [
  { name: "Google", width: "w-21 sm:w-26" },
  { name: "Microsoft", width: "w-28 sm:w-35" },
  { name: "Netflix", width: "w-18 sm:w-22" },
  { name: "Amazon", width: "w-21 sm:w-26" },
  { name: "Meta", width: "w-23 sm:w-28" },
  { name: "Spotify", width: "w-22 sm:w-27" },
  { name: "Adobe", width: "w-20 sm:w-25" },
  { name: "Airbnb", width: "w-21 sm:w-26" },
];

export function Companies() {
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = track.current;
    if (!row) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const hover = window.matchMedia("(hover: hover)");
    const animation = row.animate(
      [{ transform: "translateX(0)" }, { transform: "translateX(-50%)" }],
      { duration: 36000, iterations: Infinity },
    );
    animation.pause();
    let visible = false;
    const update = () => {
      if (
        !visible ||
        document.hidden ||
        motion.matches ||
        (hover.matches && row.matches(":hover"))
      ) {
        animation.pause();
      } else {
        animation.play();
      }
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      update();
    });
    observer.observe(row);
    row.addEventListener("pointerenter", update);
    row.addEventListener("pointerleave", update);
    motion.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      row.removeEventListener("pointerenter", update);
      row.removeEventListener("pointerleave", update);
      motion.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
      animation.cancel();
    };
  }, []);

  return (
    <section aria-labelledby="companies-title" className="border-b border-[#0c1a78]/15">
      <div className={`${landingWidth} grid items-center gap-2 py-3.5 min-[720px]:grid-cols-[auto_minmax(0,1fr)] min-[720px]:gap-7 min-[720px]:py-6 lg:gap-10`}>
        <h2
          id="companies-title"
          className="text-center font-['Spectral',Georgia,serif] text-[1.325rem] leading-[1.03] font-medium tracking-[-.04em] min-[720px]:border-r min-[720px]:border-[#0c1a78]/20 min-[720px]:pr-8 min-[720px]:text-left min-[720px]:text-[1.55rem] lg:pr-11 lg:text-[1.8rem]"
        >
          Where will you <em className="font-semibold min-[720px]:block">apply next?</em>
        </h2>
        <div className="overflow-hidden motion-safe:mask-x-from-92%">
          <div
            ref={track}
            className="flex w-max motion-reduce:w-full motion-reduce:transform-none!"
          >
            {[false, true].map((duplicate) => (
              <ul
                key={duplicate ? "copy" : "original"}
                aria-hidden={duplicate}
                className="flex shrink-0 items-center justify-center gap-x-6 gap-y-4 motion-safe:gap-x-11 motion-safe:px-5.5 sm:motion-safe:gap-x-18 sm:motion-safe:px-9 motion-reduce:w-full motion-reduce:flex-wrap motion-reduce:aria-hidden:hidden"
              >
                {companies.map(({ name, width }) => (
                  <li key={name}>
                    <img
                      src={`/companies/${name.toLowerCase()}.svg`}
                      alt={duplicate ? "" : name}
                      className={`h-8 object-contain sm:h-10 ${width}`}
                    />
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
