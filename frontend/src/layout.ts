export const page =
  "mx-auto w-full px-4 @max-[18rem]/screen:px-[12px] min-[760px]:px-6 min-[960px]:px-8 min-[1200px]:px-12";
export const workspace = `${page} max-w-[1408px]`;
export const studio =
  "relative min-w-0 bg-white min-[960px]:grid min-[960px]:h-full min-[960px]:grid-rows-[minmax(0,1fr)]";
export const studioTitle =
  "text-[1.6875rem] leading-[1.15] font-[650] tracking-[-0.055em] text-[#102f27] min-[760px]:text-[2rem]";
export const studioScroll =
  "relative min-h-0 min-w-0 overflow-y-auto [scrollbar-color:#bdcec5_transparent] [scrollbar-width:thin]";
export const scrollPage = `${workspace} relative max-[960px]:overflow-y-auto max-[960px]:scroll-pt-2 max-[960px]:scroll-pb-5.5 max-[960px]:[scrollbar-width:thin]`;
export const pageTitle =
  "flex min-h-14 items-center justify-between gap-1.5 max-[960px]:flex-wrap min-[760px]:min-h-[70px] min-[960px]:min-h-[94px] min-[960px]:gap-5 min-[960px]:[@media(max-height:820px)]:min-h-[78px]";
export const heading =
  "text-[1.6875rem] leading-[1.125] font-semibold tracking-[-0.052em] min-[760px]:text-[2rem]";
export const subheading = "text-[1.4375rem] leading-[1.22] font-semibold tracking-[-0.035em]";
export const panel = "min-w-0 rounded-xl border border-[#d6ddd7] bg-white";
export const notice = "mb-3.5 bg-[#fffae9] p-4 text-[0.9375rem] text-[#814408]";
export const bottomBar =
  "flex min-h-[76px] @max-[18rem]/screen:flex-col-reverse @max-[18rem]/screen:gap-1 @max-[18rem]/screen:px-[12px] @max-[18rem]/screen:[&_button]:w-full @max-[18rem]/screen:[&_button]:flex-none! items-center gap-3 border-t border-[#d6ddd7] bg-white px-4 pt-3 pb-[calc(14px+env(safe-area-inset-bottom))] min-[760px]:px-6 min-[960px]:hidden";
export const backButton = "text-[0.9375rem] text-[#162d27] max-[960px]:px-1.5";
export const wait =
  "flex min-h-[100px] flex-1 items-center justify-center gap-3.5 overflow-auto text-[#52625d]";
