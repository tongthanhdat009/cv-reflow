import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Baseline,
  Bold,
  ChevronDown,
  Ellipsis,
  Italic,
  List,
  ListOrdered,
  Redo2,
  RemoveFormatting,
  Underline,
  Undo2,
  X,
} from "lucide-react";
import { redoDepth, undoDepth } from "prosemirror-history";
import type { Command, EditorState } from "prosemirror-state";
import { useEffect, useId, useRef, useState } from "react";
import { type FontId, fontFamily, fontIds, fontNames } from "../cv/fonts";
import { Button, HideKeyboard } from "../ui";
import {
  commands,
  hasMark,
  selectedField,
  selectedList,
  selectedStyle,
  setAlignment,
  setStyle,
} from "./richText";
import type { Alignment } from "../cv/format";

const selectStyle =
  "h-11 min-w-11 cursor-pointer appearance-none truncate rounded-lg border border-[#d3dfd8] bg-white pr-5 pl-2 text-sm text-[#183c32] hover:border-[#82a596] focus-visible:outline-[#087654] max-[960px]:text-base";
const caret = "pointer-events-none absolute right-1 top-1/2 size-3.5 -translate-y-1/2 text-[#48655b]";

export function FontSelect({
  value,
  change,
  mixed,
  document = false,
}: {
  value?: FontId;
  mixed?: boolean;
  change: (font?: FontId) => void;
  document?: boolean;
}) {
  const label = document ? "Document font" : "Selected text font";
  const compact = document
    ? "@max-[202px]/font:pr-4 @max-[202px]/font:pl-1 min-[960px]:@max-[202px]/font:text-xs"
    : "max-[410px]:pr-4 max-[410px]:pl-1.5";
  return (
    <label className="@container/font relative flex min-w-0 items-center gap-2 text-sm font-medium max-[360px]:gap-1">
      {document && (
        <span className="shrink-0 text-[#395448] @max-[202px]/font:text-xs">
          CV<span className="@max-[172px]/font:sr-only"> font</span>
        </span>
      )}
      <select
        aria-label={label}
        title={label}
        value={mixed ? "mixed" : (value ?? "")}
        onChange={(event) => change((event.currentTarget.value || undefined) as FontId | undefined)}
        className={`${selectStyle} w-full ${compact}`}
      >
        {mixed && (
          <option value="mixed" disabled>
            Mixed
          </option>
        )}
        <option value="">{document ? "Template" : "Default"}</option>
        {fontIds.map((id) => (
          <option key={id} value={id} style={{ fontFamily: fontFamily(id) }}>
            {fontNames[id]}
          </option>
        ))}
      </select>
      <ChevronDown className={caret} />
    </label>
  );
}

const actions = {
  undo: [Undo2, "Undo", "Z"],
  redo: [Redo2, "Redo", "Shift+Z"],
  bold: [Bold, "Bold", "B"],
  italic: [Italic, "Italic", "I"],
  underline: [Underline, "Underline", "U"],
  left: [AlignLeft, "Align left"],
  center: [AlignCenter, "Align center"],
  right: [AlignRight, "Align right"],
  bullet: [List, "Bulleted list", "Shift+8"],
  number: [ListOrdered, "Numbered list", "Shift+7"],
  clear: [RemoveFormatting, "Clear formatting", "\\"],
} as const;
type Action = keyof typeof actions;
const tool =
  "size-[44px] shrink-0 rounded-md text-[#2b493f] hover:bg-[#e3efe8] disabled:opacity-35 aria-pressed:bg-[#d5eee1] aria-pressed:text-[#005139]";
const divider = <span className="mx-1.5 h-5 w-px bg-[#d9e3dd]" />;
const compactToolbar = "(width < 960px)";

export function FormattingToolbar({
  state,
  run,
  keyboardOpen,
  headerAlign,
}: {
  state: EditorState;
  keyboardOpen: boolean;
  run: (command: Command, focus?: "editor" | "control") => void;
  headerAlign: Alignment;
}) {
  const [layout, setLayout] = useState<"full" | "collapsed" | "expanded">(() =>
    window.matchMedia(compactToolbar).matches ? "collapsed" : "full",
  );
  const more = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  useEffect(() => {
    const media = window.matchMedia(compactToolbar);
    function resize() {
      setLayout(media.matches ? "collapsed" : "full");
    }
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  const style = selectedStyle(state, headerAlign);
  const list = selectedList(state);
  const modifier = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl+";
  const field = selectedField(state);
  const fallback = field === "Full name" || field === "Role title" ? headerAlign : "left";
  const align = style.mixedAlign ? "mixed" : (style.align ?? fallback);
  const pressed: Partial<Record<Action, boolean>> = {
    bold: hasMark(state, "bold"),
    italic: hasMark(state, "italic"),
    underline: hasMark(state, "underline"),
    bullet: list === "bullet",
    number: list === "number",
    left: align === "left",
    center: align === "center",
    right: align === "right",
  };
  function button(name: Action) {
    const [Icon, title, key] = actions[name];
    return (
      <Button
        key={name}
        aria-label={title}
        aria-pressed={pressed[name]}
        title={key ? `${title} (${modifier}${key})` : title}
        disabled={(name === "undo" && !undoDepth(state)) || (name === "redo" && !redoDepth(state))}
        className={tool}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() =>
          run(
            name === "left" || name === "center" || name === "right"
              ? setAlignment(name)
              : commands[name],
          )
        }
      >
        <Icon className="size-[17px]" />
      </Button>
    );
  }
  const textStyle = (
    <div className="flex min-w-0 items-center max-[960px]:w-full">
      <div className="w-[154px] min-w-0 max-[960px]:flex-1">
        <FontSelect
          mixed={style.mixedFont}
          value={style.font}
          change={(font) => run(setStyle({ font: font ?? null }), "control")}
        />
      </div>
      <label className="relative ml-1.5 flex">
        <select
          className={`${selectStyle} w-[max(78px,4.8rem)]`}
          aria-label="Font size"
          title="Font size in points"
          value={style.mixedSize ? "mixed" : (style.size ?? "")}
          onChange={(event) =>
            run(setStyle({ size: Number(event.currentTarget.value) || null }), "control")
          }
        >
          {style.mixedSize && (
            <option value="mixed" disabled>
              Mixed
            </option>
          )}
          <option value="">Auto</option>
          {Array.from({ length: 29 }, (_, i) => i + 8).map((size) => (
            <option key={size} value={size}>
              {size} pt
            </option>
          ))}
        </select>
        <ChevronDown className={caret} />
      </label>
      <div className="ml-1 flex shrink-0 rounded-lg border border-[#d3dfd8]">
        <label
          title="Text color"
          className="relative grid size-11 place-items-center rounded-l-[7px] hover:bg-[#e3efe8] focus-within:ring-2 focus-within:ring-[#087654]"
        >
          <Baseline className="size-5 text-[#2b493f]" />
          <span
            className="absolute bottom-1.5 h-[3px] w-4 rounded ring-1 ring-black/10"
            style={{ background: style.color ?? "#16362b" }}
          />
          <input
            type="color"
            aria-label="Text color"
            value={style.color ?? "#16362b"}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            onChange={(event) => run(setStyle({ color: event.currentTarget.value }))}
          />
        </label>
        <Button
          aria-label="Reset text color"
          title="Reset text color to template default"
          className="rounded-l-none rounded-r-[7px] border-l border-[#d3dfd8] px-1 text-xs"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => run(setStyle({ color: null }))}
        >
          Reset
        </Button>
      </div>
    </div>
  );
  const AlignmentIcon = align === "mixed" ? Ellipsis : actions[align][0];
  const alignment = (
    <>
      <div className="flex max-[640px]:hidden">
        {button("left")}
        {button("center")}
        {button("right")}
      </div>
      <label className="relative flex min-[640px]:hidden">
        <AlignmentIcon className="pointer-events-none absolute top-3 left-2 size-5 text-[#183c32] max-[560px]:hidden" />
        <select
          aria-label="Text alignment"
          value={align}
          onChange={(event) => run(setAlignment(event.currentTarget.value as Alignment), "control")}
          className="h-11 w-24 cursor-pointer rounded-lg border border-[#d3dfd8] bg-white px-2 text-base text-[#183c32] min-[560px]:w-12 min-[560px]:appearance-none min-[560px]:text-transparent [&_option]:text-[#183c32]"
        >
          {style.mixedAlign && (
            <option value="mixed" disabled>
              Mixed
            </option>
          )}
          <option value="left">Left</option>
          <option value="center">Center</option>
          <option value="right">Right</option>
        </select>
        <ChevronDown className={`${caret} max-[560px]:hidden`} />
      </label>
    </>
  );
  const expanded = layout === "expanded";
  return (
    <fieldset
      aria-label="Text formatting"
      className="relative z-10 flex min-w-0 shrink-0 items-center justify-center border-b border-[#d5e0da] bg-white px-2 py-1 shadow-[0_2px_4px_#1d483705] max-[560px]:flex-col max-[960px]:px-1 max-[960px]:py-0.5 min-[960px]:flex-wrap"
      onKeyDown={(event) => {
        if (expanded && event.key === "Escape") {
          setLayout("collapsed");
          more.current?.focus();
        }
      }}
    >
      {layout === "full" ? (
        <>
          <div className="flex min-w-0 items-center">
            {button("undo")}
            {button("redo")}
            {divider}
            {textStyle}
          </div>
          <div className="flex min-w-0 items-center">
            {divider}
            {button("bold")}
            {button("italic")}
            {button("underline")}
            {divider}
            {alignment}
            {divider}
            {button("bullet")}
            {button("number")}
            {button("clear")}
          </div>
        </>
      ) : (
        <>
          <div
            className={`flex w-full max-w-md items-center justify-between max-[316px]:overflow-x-auto ${expanded ? "min-[560px]:w-auto" : ""}`}
          >
            <div className={expanded ? "contents min-[560px]:hidden" : "contents"}>
              {button("undo")}
              {button("redo")}
              {button("bold")}
              {button("italic")}
              {button("underline")}
              {!keyboardOpen && button("bullet")}
            </div>
            <Button
              ref={more}
              aria-label="More formatting"
              title="More formatting"
              aria-expanded={expanded}
              aria-controls={panelId}
              className={`${tool} aria-expanded:bg-[#d5eee1] aria-expanded:text-[#005139]`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setLayout(expanded ? "collapsed" : "expanded")}
            >
              {expanded ? <X className="size-5" /> : <Ellipsis className="size-5" />}
            </Button>
            {keyboardOpen && <HideKeyboard onHide={() => setLayout("collapsed")} />}
          </div>
          <div
            id={panelId}
            hidden={!expanded}
            className="w-full max-w-md items-center gap-1 border-[#e3ebe6] max-[560px]:border-t max-[560px]:pt-1 min-[560px]:flex min-[560px]:min-w-0 min-[560px]:max-w-[630px] min-[560px]:flex-1 min-[640px]:gap-3"
          >
            {textStyle}
            <div className="flex shrink-0 items-center justify-between max-[560px]:mt-1">
              {alignment}
              {keyboardOpen && button("bullet")}
              {button("number")}
              {button("clear")}
            </div>
          </div>
        </>
      )}
    </fieldset>
  );
}
