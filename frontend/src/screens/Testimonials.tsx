import { useState, type KeyboardEvent } from "react";
import { CarouselArrows, CarouselPages, useCarousel } from "./Carousel";
import { landingWidth, sectionTitle } from "./Landing";

const stories = [
  {
    name: "Maya Chen",
    role: "Product designer",
    portrait: "/portraits/maya.jpg",
    quote:
      "I only had the PDF from my last job search. I could finally add my latest project without rebuilding the whole thing.",
  },
  {
    name: "Daniel Brooks",
    role: "Software engineer",
    portrait: "/portraits/daniel.jpg",
    quote:
      "I was applying for my first engineering job. Moving my projects above my part-time work put my code front and center.",
  },
  {
    name: "Lena Nguyen",
    role: "Marketing specialist",
    portrait: "/portraits/lena.jpg",
    crop: "origin-[60%_30%] scale-[1.75]",
    quote:
      "The preview helped me spot a heading stranded on page two. I adjusted the spacing and checked the Vietnamese accents before I sent it.",
  },
  {
    name: "Noah Reed",
    role: "Data analyst",
    portrait: "/portraits/noah.jpg",
    quote:
      "My internship took up half a page. I cut it down to two bullets and finally had room for the dashboard I built.",
  },
  {
    name: "Sofia Cruz",
    role: "Research assistant",
    portrait: "/portraits/sofia.jpg",
    quote:
      "I added a Publications section for my first paper. Seeing it right under Education made the CV feel like mine.",
  },
  {
    name: "Amir Khan",
    role: "Frontend developer",
    portrait: "/portraits/amir.jpg",
    quote:
      "I tried a few templates with my own CV. It was easy to see which one gave my longer project titles enough space.",
  },
  {
    name: "Grace Ellis",
    role: "Operations manager",
    portrait: "/portraits/grace.jpg",
    quote:
      "I closed my laptop halfway through rewriting my summary. The next morning I opened the draft and finished it over coffee.",
  },
  {
    name: "Ben Carter",
    role: "Account executive",
    portrait: "/portraits/ben.jpg",
    quote:
      "My sales numbers were buried in a paragraph. A short list and a little bold text made them much easier to find.",
  },
  {
    name: "Priya Shah",
    role: "UX researcher",
    portrait: "/portraits/priya.jpg",
    quote:
      "I hid my volunteer work for a one-page CV. When I applied to a nonprofit, I brought the whole section back in a couple of clicks.",
  },
];

export function Testimonials() {
  const [readingControls, setReadingControls] = useState(false);
  const carousel = useCarousel(stories.length, readingControls);
  const { setRail, first, last, requestedPage, goTo, previousPage, nextPage } = carousel;

  function navigate(event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    setReadingControls(true);
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    goTo(event.key === "ArrowLeft" ? previousPage : nextPage);
  }

  return (
    <section
      aria-labelledby="testimonials-title"
      aria-roledescription="carousel"
      className={`${landingWidth} pt-12 min-[900px]:pt-20`}
      onFocus={(event) => setReadingControls(event.target.matches(":focus-visible"))}
      onKeyDown={navigate}
      onBlur={() => setReadingControls(false)}
    >
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 min-[640px]:grid-cols-[1fr_auto_auto] min-[640px]:gap-x-6">
        <h2
          id="testimonials-title"
          className={`${sectionTitle} max-[350px]:text-xl min-[350px]:max-[420px]:text-2xl`}
        >
          What People Say
        </h2>
        <p className="text-sm text-[#52665e]">Sample testimonials</p>
        <div className="flex gap-1 max-[640px]:col-start-2 max-[640px]:row-span-2 max-[640px]:row-start-1 min-[490px]:gap-2">
          <CarouselArrows item="testimonial" carousel={carousel} />
        </div>
      </div>
      <span role="status" className="sr-only" aria-atomic="true">
        {requestedPage === first && stories.slice(first, last).map((story) => story.name).join(", ")}
      </span>
      <div
        ref={setRail}
        id="testimonial-cards"
        className="relative mt-6 grid snap-x snap-mandatory auto-cols-[100%] grid-flow-col gap-x-4 overflow-x-auto overscroll-x-contain [scrollbar-width:none] motion-safe:scroll-smooth min-[640px]:auto-cols-[calc((100%-1rem)/2)] min-[900px]:mt-9 min-[960px]:auto-cols-[calc((100%-2rem)/3)] min-[1100px]:auto-cols-[calc((100%-3rem)/3)] min-[1100px]:gap-x-6"
      >
        {stories.map(({ name, role, portrait, crop, quote }, index) => (
          <figure
            key={name}
            aria-hidden={index < first || index >= last}
            className="flex min-w-0 snap-start flex-col gap-6 rounded-2xl border border-[#d7e4db] bg-[#f8fbf8] p-6 min-[1100px]:gap-8 min-[1100px]:p-8"
          >
            <blockquote className="flex-1 text-[1.0625rem] leading-relaxed tracking-[-.02em] text-pretty text-[#183c32] min-[1100px]:text-lg">
              “{quote}”
            </blockquote>
            <figcaption className="flex items-center gap-3">
              <span className="size-12 shrink-0 overflow-hidden rounded-full">
                <img
                  src={portrait}
                  width={48}
                  height={48}
                  alt=""
                  loading="lazy"
                  className={`size-full object-cover ${crop ?? ""}`}
                />
              </span>
              <div>
                <p className="font-semibold tracking-tight text-[#102f27]">{name}</p>
                <p className="text-sm text-[#486457]">{role}</p>
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
      <CarouselPages item="testimonial" carousel={carousel} />
    </section>
  );
}
