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
      { duration: 40000, iterations: Infinity },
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
    <section aria-labelledby="companies-title" className={landingWidth}>
      <div className="border-b border-[#dce5df] py-7 sm:py-9">
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
          <h2
            id="companies-title"
            className="font-semibold tracking-tight text-[#314e43] sm:text-lg"
          >
            Our users have been hired at
          </h2>
          <span className="text-xs font-medium text-[#52625d] min-[440px]:border-l min-[440px]:border-[#bdcec5] min-[440px]:pl-3">
            Sample placements
          </span>
        </div>
        <div className="mt-4 overflow-hidden motion-safe:mask-x-from-95% sm:mt-6">
          <div
            ref={track}
            className="flex w-max saturate-75 motion-reduce:w-full motion-reduce:transform-none!"
          >
            {[false, true].map((duplicate) => (
              <ul
                key={duplicate ? "copy" : "original"}
                aria-hidden={duplicate}
                className="flex shrink-0 items-center justify-center gap-x-7 gap-y-4 motion-safe:gap-x-10 motion-safe:px-5 sm:motion-safe:gap-x-18 sm:motion-safe:px-9 motion-reduce:w-full motion-reduce:flex-wrap motion-reduce:aria-hidden:hidden"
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
