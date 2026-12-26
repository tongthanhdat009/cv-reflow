export const fontIds = [
  "inter",
  "spectral",
  "roboto",
  "bevietnampro",
  "crimsontext",
  "notosansmono",
] as const;
export type FontId = (typeof fontIds)[number];

export const fontNames: Record<FontId, string> = {
  inter: "Inter",
  spectral: "Spectral",
  roboto: "Roboto",
  bevietnampro: "Be Vietnam Pro",
  crimsontext: "Crimson Text",
  notosansmono: "Noto Sans Mono",
};

export function fontFile(id: FontId, bold: boolean): string {
  const boldWeight = id === "spectral" ? 600 : 700;
  return `${id}${bold ? boldWeight : 400}`;
}

export function fontFamily(id: FontId): string {
  return `CV ${fontNames[id]}`;
}

let registered = false;

export function loadFonts(): void {
  if (registered || typeof document === "undefined" || typeof FontFace === "undefined") return;
  for (const id of fontIds) {
    for (const bold of [false, true]) {
      const source = `url(/fonts/${fontFile(id, bold)}.ttf) format("truetype")`;
      const face = new FontFace(fontFamily(id), source, {
        weight: bold ? "700" : "400",
        display: "swap",
      });
      document.fonts.add(face);
    }
  }
  registered = true;
}
