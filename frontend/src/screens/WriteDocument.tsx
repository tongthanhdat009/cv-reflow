import { closeHistory } from "prosemirror-history";
import { Selection, type Command, type EditorState } from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import {
  type CSSProperties,
  type Ref,
  useCallback,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { type FontId, fontFamily } from "../cv/fonts";
import { type Draft, defaultTypesetting, type Target } from "../cv/model";
import { deskSurface, studioScroll } from "../layout";
import { lineHeightRatio, margin, styles } from "../pdf/styles";
import { FormattingToolbar } from "./FormattingToolbar";
import {
  copyPaper,
  paperSelection,
  paperState,
  paperTarget,
  resumePaper,
  sameStructure,
  writePaper,
} from "./paper";
import { clipboardParser, pasteText, schema, splitPastedLines } from "./richText";
import type { Workspace } from "./Sources";

export interface PaperControls {
  jump: (target: Target, focus: boolean) => void;
  font: (font?: FontId) => void;
  revealCaret: () => void;
}

function pageStyle({ cv, template }: Draft) {
  const { header, ink, accent, body, title, section, size } = styles[template];
  const settings = cv.typesetting ?? defaultTypesetting;
  const bodySize = size + settings.size;
  const face = (file: string) =>
    fontFamily(cv.font ?? (file.startsWith("spectral") ? "spectral" : "inter"));
  const color = ({ red, green, blue }: typeof ink) =>
    `rgb(${[red, green, blue].map((channel) => Math.round(channel * 255)).join(",")})`;
  return {
    fontFamily: face(body),
    "--paper-size": `${bodySize}pt`,
    lineHeight: lineHeightRatio(settings.spacing),
    color: color(ink),
    "--accent": color(accent),
    "--header-bg": typeof header.trim === "object" ? color(header.trim) : "white",
    "--header-ink": color(header.color),
    "--header-inset": `${(header.inset * settings.margin) / margin}mm`,
    "--header-rule": header.trim === "rule" ? "1px solid currentColor" : "none",
    "--name-face": face(header.font),
    "--name-size": `${header.size}pt`,
    "--name-case": header.uppercase ? "uppercase" : "none",
    "--name-align": header.align,
    "--role-size": `${header.contactSize + 2}pt`,
    "--contact-size": `${header.contactSize}pt`,
    "--section-face": face(section.font),
    "--section-size": `${section.size}pt`,
    "--tracking": `${section.tracking}em`,
    "--case": section.tracking ? "uppercase" : "none",
    "--title-face": face(title),
    "--title-size": `${bodySize + (title === "spectral600" ? 2 : 0.5)}pt`,
    "--company-weight": template === "classic" ? "700" : "400",
    "--margin": `${settings.margin}mm`,
  } as CSSProperties;
}

function openPaper(draft: Draft, previous?: EditorState, start?: Target) {
  const state = resumePaper(previous, paperState(draft.cv, start, draft.template));
  const target = start ?? draft.position;
  const current = paperTarget(state.doc, state.selection.head);
  if (
    !start &&
    current?.section === target.section &&
    current.id === target.id &&
    current.field === target.field
  )
    return state;
  const { selection, detailPosition, sectionPosition } = paperSelection(state.doc, target);
  const cursor = selection ?? Selection.near(state.doc.resolve(detailPosition ?? sectionPosition ?? 0));
  return state.apply(state.tr.setSelection(cursor));
}

export function WriteDocument({
  draft,
  keyboardOpen,
  update,
  select,
  ref,
  start,
  previous,
  remember,
}: Pick<Workspace, "draft" | "update"> & {
  keyboardOpen: boolean;
  ref: Ref<PaperControls>;
  previous?: EditorState;
  remember: (state: EditorState) => void;
  start?: Target;
  select: (target: Target) => void;
}) {
  const mount = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const anchor = useRef<HTMLElement | "caret" | null>(null);
  const [state, setState] = useState(() => openPaper(draft, previous, start));
  const [notice, setNotice] = useState("");
  const initial = useEffectEvent(() => ({ state, start, position: start ?? draft.position }));
  const open = useEffectEvent(select);
  const publish = useEffectEvent((previous: typeof state, next: typeof state) => {
    const target = paperTarget(next.doc, next.selection.head);
    const { position } = draft;
    const moved = target && (target.id !== position.id || target.field !== position.field);
    if (next.doc !== previous.doc) {
      update({ cv: writePaper(draft.cv, previous.doc, next.doc), position: target ?? position });
    } else if (moved) update({ position: target });
  });
  const revealCaret = useCallback(() => {
    const editor = view.current;
    const scroller = mount.current?.parentElement;
    if (!editor || !scroller) return;
    if (!editor.hasFocus() && anchor.current !== "caret") {
      anchor.current?.scrollIntoView({ block: "nearest" });
      return;
    }
    const caret = editor.coordsAtPos(editor.state.selection.head);
    const bounds = scroller.getBoundingClientRect();
    if (caret.top < bounds.top + 16 || caret.bottom > bounds.bottom - 16) {
      scroller.scrollTop += (caret.top + caret.bottom - bounds.top - bounds.bottom) / 2;
    }
  }, []);
  useImperativeHandle(
    ref,
    () => ({
      jump(target, focus) {
        const editor = view.current;
        if (!editor) return;
        const { selection, sectionPosition } = paperSelection(editor.state.doc, target);
        if (selection) {
          editor.dispatch(editor.state.tr.setSelection(selection));
          if (focus) editor.focus();
        }
        const field = selection && editor.nodeDOM(selection.from - 2);
        anchor.current = field instanceof HTMLElement ? field : null;
        const node = focus ? field : editor.nodeDOM(sectionPosition ?? 0);
        if (node instanceof HTMLElement) node.scrollIntoView({ block: focus ? "nearest" : "start" });
      },
      revealCaret,
      font(font) {
        const editor = view.current;
        if (editor) editor.dispatch(closeHistory(editor.state.tr).setDocAttribute("font", font ?? null));
      },
    }),
    [revealCaret],
  );
  useLayoutEffect(() => {
    const scroller = mount.current?.parentElement;
    if (!scroller) return;
    const observer = new ResizeObserver(revealCaret);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [revealCaret]);
  useLayoutEffect(() => {
    if (!mount.current) return;
    const { state, start, position } = initial();
    const editor = new EditorView(mount.current, {
      state,
      clipboardParser,
      clipboardTextParser: (text, context, _plain, view) =>
        pasteText(text, context, view.state.storedMarks),
      transformPasted: (slice, view) => splitPastedLines(slice, view.state.selection),
      transformCopied: copyPaper,
      clipboardTextSerializer: (slice) => slice.content.textBetween(0, slice.content.size, "\n"),
      attributes: {
        role: "textbox",
        "aria-label": "CV document",
        "aria-multiline": "true",
        class:
          "relative min-h-[60vh] cursor-text whitespace-pre-wrap wrap-anywhere caret-cobalt focus-visible:outline-none! [&_[data-field]]:relative [&_[data-field]]:flow-root [&_[data-field]]:min-h-[1lh] [&_[data-field]]:[counter-reset:list-item] [&_[data-field]:has(>p:only-child>br:only-child)]:before:pointer-events-none [&_[data-field]:has(>p:only-child>br:only-child)]:before:absolute [&_[data-field]:has(>p:only-child>br:only-child)]:before:font-normal [&_[data-field]:has(>p:only-child>br:only-child)]:before:italic [&_[data-field]:has(>p:only-child>br:only-child)]:before:content-[attr(data-field)] [&_p:not([data-list=number])]:[counter-set:list-item_0] [&_p[data-list]]:ml-7 [&_p[data-list]]:list-item [&_p[data-list=bullet]]:list-disc [&_p[data-list=number]]:list-decimal [&_p]:marker:text-(--accent) [&_u]:underline-offset-2 [&_strong]:font-bold",
      },
      handleDOMEvents: {
        keydown: (_view, event) => event.target instanceof HTMLButtonElement,
        keypress: (_view, event) => event.target instanceof HTMLButtonElement,
        mousedown(_view, event) {
          if (event.target instanceof Element && event.target.closest("[data-detail]"))
            event.preventDefault();
          return false;
        },
        click(view, event) {
          const button = event.target instanceof Element && event.target.closest("[data-detail]");
          if (!button) return false;
          const block = view.state.doc.nodeAt(view.posAtDOM(button, 0));
          if (block?.type !== schema.nodes.detail) return false;
          open(block.attrs.target);
          return true;
        },
      },
      dispatchTransaction(tr) {
        const previous = editor.state;
        if (tr.docChanged && !sameStructure(previous.doc, tr.doc)) {
          setNotice("Change one entry at a time, or use Fields to add and remove entries.");
          return;
        }
        setNotice("");
        const next = previous.apply(tr);
        if (tr.docChanged || !next.selection.eq(previous.selection)) anchor.current = "caret";
        editor.updateState(next);
        setState(next);
        publish(previous, next);
      },
    });
    view.current = editor;
    const { selection, detailPosition, sectionPosition } = paperSelection(state.doc, position);
    const node = selection
      ? editor.domAtPos(state.selection.head).node.parentElement
      : editor.nodeDOM(detailPosition ?? sectionPosition ?? 0);
    if (start || !state.selection.empty) editor.focus();
    if (node instanceof HTMLElement) {
      anchor.current = node;
      node.scrollIntoView({ block: "nearest" });
      if (document.fonts.status === "loading") {
        void document.fonts.ready.then(() => {
          if (anchor.current === node) node.scrollIntoView({ block: "nearest" });
        });
      }
    }
    return () => {
      anchor.current = null;
      remember(editor.state);
      editor.destroy();
      view.current = null;
    };
  }, [remember]);
  useLayoutEffect(() => {
    const editor = view.current;
    if (!editor || editor.state.doc.attrs.template === draft.template) return;
    const tr = editor.state.tr
      .setDocAttribute("template", draft.template)
      .setMeta("addToHistory", false);
    const next = editor.state.apply(tr);
    editor.updateState(next);
    setState(next);
  }, [draft.template]);
  function run(command: Command, focus: "editor" | "control" = "editor") {
    const editor = view.current;
    if (!editor) return;
    if (focus === "editor") editor.focus();
    command(editor.state, editor.dispatch, editor);
  }
  function releaseAnchor() {
    anchor.current = null;
  }
  return (
    <div className={`flex min-h-0 min-w-0 flex-col ${deskSurface}`}>
      <FormattingToolbar
        state={state}
        run={run}
        keyboardOpen={keyboardOpen}
        headerAlign={styles[draft.template].header.align}
      />
      {notice && (
        <p role="status" className="bg-[#fff5d9] px-4 py-2 text-center text-sm text-[#74470b]">
          {notice}
        </p>
      )}
      <section
        aria-label="Document workspace"
        onWheel={releaseAnchor}
        onTouchMove={releaseAnchor}
        className={`${studioScroll} flex-1 scroll-py-6 p-2 min-[560px]:px-6 min-[960px]:py-5`}
      >
        <div
          style={pageStyle(draft)}
          ref={mount}
          className="mx-auto min-h-full w-full max-w-[210mm] rounded-[3px] bg-white px-(--gutter) pb-6 shadow-sheet ring-1 ring-black/5 has-[>div:focus-visible]:ring-2 has-[>div:focus-visible]:ring-cobalt [--gutter:1rem] [font-size:var(--paper-size)] [font-synthesis:style] [font-variant-ligatures:none] max-[960px]:[font-size:max(16px,var(--paper-size))] min-[560px]:pb-(--margin) min-[560px]:[--gutter:var(--margin)]"
        />
      </section>
    </div>
  );
}
