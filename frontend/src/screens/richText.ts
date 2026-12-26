import { baseKeymap, chainCommands, splitBlockAs, toggleMark } from "prosemirror-commands";
import { closeHistory, history, redo, undo } from "prosemirror-history";
import { keymap } from "prosemirror-keymap";
import {
  DOMParser,
  Fragment,
  type Mark,
  type MarkSpec,
  type Node,
  type ResolvedPos,
  Schema,
  Slice,
} from "prosemirror-model";
import {
  AllSelection,
  type Command,
  EditorState,
  type Selection,
  type Transaction,
} from "prosemirror-state";
import { fontFamily } from "../cv/fonts.ts";
import { isTitle } from "../cv/model.ts";
import {
  type Alignment,
  alignmentSchema,
  type Formatting,
  type ListKind,
  type StyleMark,
  type TextStyle,
  textBlocks,
  textStyleSchema,
} from "../cv/format.ts";

const styleKeys = textStyleSchema.keyof().options;

function styleMark<K extends keyof TextStyle>(
  key: K,
  css: (value: NonNullable<TextStyle[K]>) => string,
): MarkSpec {
  const attribute = `data-cv-${key}`;
  return {
    attrs: { value: {} },
    parseDOM: [
      {
        tag: `span[${attribute}]`,
        getAttrs(node) {
          const raw = node.getAttribute(attribute);
          const result = textStyleSchema.shape[key].safeParse(key === "size" ? Number(raw) : raw);
          return result.success ? { value: result.data } : false;
        },
      },
    ],
    toDOM: ({ attrs }) => ["span", { [attribute]: attrs.value, style: css(attrs.value) }, 0],
  };
}

function paragraphAttrs(node: HTMLElement, list?: ListKind) {
  const align = alignmentSchema.safeParse(node.style.textAlign);
  return { list: list ?? null, align: align.data ?? null };
}

// Flat list items match the row model and the one-level lists in the PDF.
export const schema = new Schema({
  nodes: {
    doc: {
      content: "paragraph+ | (field | detail)+",
      attrs: { font: { default: null }, template: { default: "classic" } },
    },
    field: {
      content: "paragraph+",
      isolating: true,
      attrs: { target: {}, variant: {} },
      toDOM({ attrs }) {
        return ["div", { "data-field": attrs.target.field, class: attrs.variant }, 0];
      },
    },
    detail: {
      atom: true,
      selectable: false,
      attrs: { target: {}, label: {}, text: {}, variant: {} },
      toDOM({ attrs }) {
        return [
          "button",
          {
            type: "button",
            contenteditable: "false",
            "data-detail": "",
            "aria-label": attrs.label.includes(attrs.text) ? attrs.label : `${attrs.label} · ${attrs.text}`,
            title: attrs.label,
            class: attrs.variant,
          },
          attrs.text,
        ];
      },
    },
    paragraph: {
      content: "(text | lineBreak)*",
      attrs: { list: { default: null }, align: { default: null } },
      parseDOM: [
        {
          tag: 'p[data-list="number"], ol > li:not(:has(> p)), ol > li > p',
          getAttrs: (node) => paragraphAttrs(node, "number"),
        },
        {
          tag: 'p[data-list="bullet"], ul > li:not(:has(> p)), ul > li > p',
          getAttrs: (node) => paragraphAttrs(node, "bullet"),
        },
        { tag: "p", getAttrs: (node) => paragraphAttrs(node) },
      ],
      toDOM(node) {
        const { align, list } = node.attrs;
        return ["p", { "data-list": list, style: align && `text-align: ${align}` }, 0];
      },
    },
    lineBreak: { inline: true, toDOM: () => ["br"] },
    text: { inline: true },
  },
  marks: {
    font: styleMark("font", (id) => `font-family: "${fontFamily(id)}"`),
    size: styleMark("size", (pt) => `font-size: ${pt}pt`),
    color: styleMark("color", (hex) => `color: ${hex}`),
    bold: {
      excludes: "regular",
      parseDOM: [
        { tag: "strong" },
        { tag: "b", getAttrs: (node) => node.style.fontWeight !== "normal" && null },
        { style: "font-weight", getAttrs: (value) => /^(bold(er)?|[6-9]00)$/.test(value) && null },
      ],
      toDOM: () => ["strong", 0],
    },
    regular: {
      excludes: "bold",
      parseDOM: [{ tag: "span[data-cv-regular]" }],
      toDOM: () => ["span", { "data-cv-regular": "", style: "font-weight: 400" }, 0],
    },
    italic: {
      parseDOM: [{ tag: "em" }, { tag: "i" }, { style: "font-style=italic" }],
      toDOM: () => ["em", 0],
    },
    underline: {
      parseDOM: [{ tag: "u" }, { style: "text-decoration=underline" }],
      toDOM: () => ["u", 0],
    },
  },
});

function inlineStyle(marks: readonly Mark[]) {
  const style: TextStyle = {};
  for (const key of styleKeys) {
    const mark = schema.marks[key].isInSet(marks);
    if (mark) style[key] = mark.attrs.value;
  }
  return style;
}

export function readText(doc: Node) {
  const lines: string[] = [];
  const formatting: Formatting = [];
  doc.forEach((block) => {
    lines.push(block.textContent);
    const spans: Formatting[number]["spans"] = [];
    block.forEach((run, from) => {
      if (!run.marks.length) return;
      const marks: StyleMark[] = [];
      for (const { type } of run.marks) {
        const name = type.name;
        if (name === "bold" || name === "regular" || name === "italic" || name === "underline")
          marks.push(name);
      }
      spans.push({ from, to: from + run.nodeSize, marks, ...inlineStyle(run.marks) });
    });
    const { list, align } = block.attrs;
    formatting.push({ list: list ?? undefined, ...(align ? { align } : {}), spans });
  });
  return {
    value: lines.join("\n"),
    formatting: formatting.some((line) => line.list || line.align || line.spans.length)
      ? formatting
      : undefined,
  };
}

export function pasteText(text: string, context: ResolvedPos, storedMarks?: EditorState["storedMarks"]) {
  const marks = storedMarks ?? context.marks();
  const blocks = text
    .split(/\r\n?|\n/)
    .map((line) =>
      schema.node("paragraph", context.parent.attrs, line ? schema.text(line, marks) : undefined),
    );
  return new Slice(Fragment.fromArray(blocks), 1, 1);
}

// Parse breaks only from clipboard HTML. The live editor also uses placeholder
// <br> elements for empty paragraphs.
export const clipboardParser = new DOMParser(schema, [
  { tag: "br", node: "lineBreak" },
  ...DOMParser.fromSchema(schema).rules,
]);

export function splitPastedLines(slice: Slice, { $from, $to }: Selection) {
  const inline = slice.content.firstChild?.isInline;
  const blocks = inline ? Fragment.from(schema.node("paragraph", null, slice.content)) : slice.content;
  const lines: Node[] = [];
  blocks.forEach((block) => {
    let runs: Node[] = [];
    block.forEach((node) => {
      if (node.type === schema.nodes.lineBreak) {
        lines.push(block.copy(Fragment.fromArray(runs)));
        runs = [];
      } else runs.push(node);
    });
    lines.push(runs.length === block.childCount ? block : block.copy(Fragment.fromArray(runs)));
  });
  // Open slices merge the first item into the destination paragraph and lose its attributes.
  const replacesParagraph = $from.parentOffset === 0 && $to.parentOffset === $to.parent.content.size;
  const first = lines[0]?.attrs;
  if (
    (first?.list && (replacesParagraph || !$from.parent.attrs.list)) ||
    (first?.align && replacesParagraph)
  )
    return new Slice(Fragment.fromArray(lines), 0, 0);
  if (lines.length === blocks.childCount) return slice;
  return new Slice(Fragment.fromArray(lines), inline ? 1 : slice.openStart, inline ? 1 : slice.openEnd);
}

export function selectedField(state: EditorState) {
  return state.selection.$from.node(1)?.attrs.target?.field;
}

function inheritedBold(doc: Node, pos: number) {
  const field = doc.resolve(pos).node(1)?.attrs.target?.field;
  if (field === "Company") return doc.attrs.template === "classic";
  return isTitle(field);
}

export function hasMark({ doc, selection, storedMarks }: EditorState, mark: StyleMark) {
  const { from, to, empty, $from } = selection;
  function effective(marks: readonly Mark[], pos: number) {
    if (mark !== "bold") return Boolean(schema.marks[mark].isInSet(marks));
    if (schema.marks.regular.isInSet(marks)) return false;
    return Boolean(schema.marks.bold.isInSet(marks)) || inheritedBold(doc, pos);
  }
  if (empty) return effective(storedMarks ?? $from.marks(), from);
  let active: boolean | undefined;
  doc.nodesBetween(from, to, (node, pos) => {
    if (node.isText && active !== false) active = effective(node.marks, pos);
  });
  return active ?? false;
}

const toggleBold: Command = (state, dispatch) => {
  const {
    doc,
    selection: { from, to, empty },
  } = state;
  const bold = !hasMark(state, "bold");
  const tr = closeHistory(state.tr);
  const mark = schema.mark(bold ? "bold" : "regular");
  if (empty) {
    tr.removeStoredMark(schema.marks.bold).removeStoredMark(schema.marks.regular);
    if (bold !== inheritedBold(doc, from)) tr.addStoredMark(mark);
  } else {
    tr.removeMark(from, to, schema.marks.bold).removeMark(from, to, schema.marks.regular);
    doc.nodesBetween(from, to, (node, pos) => {
      if (!node.isTextblock) return true;
      if (bold !== inheritedBold(doc, pos + 1)) {
        tr.addMark(Math.max(from, pos + 1), Math.min(to, pos + node.nodeSize - 1), mark);
      }
      return false;
    });
  }
  dispatch?.(tr.scrollIntoView());
  return true;
};

function selectsEntireCV({ doc, selection }: EditorState) {
  return selection instanceof AllSelection && doc.firstChild?.type !== schema.nodes.paragraph;
}

type SelectionStyle = TextStyle & {
  align?: Alignment;
  mixedAlign?: true;
  mixedFont?: true;
  mixedSize?: true;
};
export function selectedStyle(state: EditorState, headerAlign: Alignment = "left"): SelectionStyle {
  const { empty, from, to, $from } = state.selection;
  if (empty) {
    const style = inlineStyle(state.storedMarks ?? $from.marks());
    return $from.parent.attrs.align ? { ...style, align: $from.parent.attrs.align } : style;
  }
  const entireCV = selectsEntireCV(state);
  let hasFontOverride = false;
  let common: SelectionStyle | undefined;
  let align: Alignment | undefined;
  let hasAlignment = false;
  let mixedAlign = false;
  state.doc.nodesBetween(from, to, (node, _pos, parent) => {
    if (node.isTextblock) {
      if (node.attrs.align) hasAlignment = true;
      const field = parent?.attrs.target?.field;
      const fallback = field === "Full name" || field === "Role title" ? headerAlign : "left";
      const current = node.attrs.align ?? fallback;
      if (align && current !== align) mixedAlign = true;
      align = current;
    }
    if (!node.isText) return;
    const style = inlineStyle(node.marks);
    if (entireCV && style.font) {
      if (style.font !== state.doc.attrs.font) hasFontOverride = true;
      delete style.font;
    }
    if (!common) common = style;
    else {
      for (const key of styleKeys) {
        if (common[key] === style[key]) continue;
        if (key === "font") common.mixedFont = true;
        if (key === "size") common.mixedSize = true;
        delete common[key];
      }
    }
  });
  const result = common ?? {};
  if (hasFontOverride) result.mixedFont = true;
  else if (entireCV && state.doc.attrs.font) result.font = state.doc.attrs.font;
  if (mixedAlign) result.mixedAlign = true;
  else if (hasAlignment) result.align = align;
  return result;
}

export function setStyle(patch: { [K in keyof TextStyle]?: TextStyle[K] | null }): Command {
  return (state, dispatch) => {
    const { empty, from, to } = state.selection;
    const tr = closeHistory(state.tr);
    for (const key of styleKeys) {
      const value = patch[key];
      if (value === undefined) continue;
      if (value !== null && !textStyleSchema.shape[key].safeParse(value).success) return false;
      const type = schema.marks[key];
      if (key === "font" && selectsEntireCV(state)) {
        if (state.doc.attrs.font !== value) tr.setDocAttribute("font", value);
        tr.removeMark(from, to, type);
      } else if (value === null) {
        if (empty) tr.removeStoredMark(type);
        else tr.removeMark(from, to, type);
      } else {
        const mark = type.create({ value });
        if (empty) tr.addStoredMark(mark);
        else tr.addMark(from, to, mark);
      }
    }
    dispatch?.(tr.scrollIntoView());
    return true;
  };
}

function setParagraph(tr: Transaction, patch: { list?: ListKind | null; align?: Alignment | null }) {
  const { from, to } = tr.selection;
  const marks = tr.storedMarks;
  tr.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isTextblock) return true;
    for (const [key, value] of Object.entries(patch)) {
      if (node.attrs[key] !== value) tr.setNodeAttribute(pos, key, value);
    }
    return false;
  });
  return tr.setStoredMarks(marks);
}

export function setAlignment(align: Alignment): Command {
  return (state, dispatch) => {
    dispatch?.(setParagraph(state.tr, { align }).scrollIntoView());
    return true;
  };
}

export function selectedList(state: EditorState): ListKind {
  const { $from } = state.selection;
  return ($from.depth ? $from.parent : state.doc.firstChild)?.attrs.list ?? undefined;
}

function toggleList(list: ListKind): Command {
  return (state, dispatch) => {
    const active = selectedList(state) === list;
    const tr = setParagraph(state.tr, { list: active ? null : list });
    if (!active) {
      state.doc.nodesBetween(state.selection.from, state.selection.to, (node, pos) => {
        if (!node.isTextblock) return true;
        const prefix = node.textContent.match(/^\s*(?:[•●▪◦*-]|\d{1,2}[.)])\s+/u)?.[0];
        if (prefix && !node.attrs.list) {
          const start = tr.mapping.map(pos + 1);
          tr.delete(start, start + prefix.length);
        }
        return false;
      });
    }
    dispatch?.(tr.scrollIntoView());
    return true;
  };
}

const clear: Command = (state, dispatch) => {
  const { from, to, empty } = state.selection;
  const tr = setParagraph(state.tr, { list: null, align: null });
  if (!empty) tr.removeMark(from, to);
  dispatch?.(tr.setStoredMarks([]));
  return true;
};

const leaveList: Command = (state, dispatch) => {
  const { empty, $from } = state.selection;
  if (!empty || $from.parentOffset || !$from.parent.attrs.list) return false;
  dispatch?.(setParagraph(state.tr, { list: null }));
  return true;
};
const splitParagraph = splitBlockAs((node) => ({ type: node.type, attrs: node.attrs }));
const enter = chainCommands(
  (state, dispatch) => !state.selection.$from.parent.content.size && leaveList(state, dispatch),
  (state, dispatch) =>
    splitParagraph(state, (tr) => {
      const marks = state.storedMarks ?? state.selection.$from.marks();
      dispatch?.(tr.ensureMarks(marks));
    }),
);

export const commands = {
  bold: toggleBold,
  italic: toggleMark(schema.marks.italic, null, { removeWhenPresent: false, includeWhitespace: true }),
  underline: toggleMark(schema.marks.underline, null, {
    removeWhenPresent: false,
    includeWhitespace: true,
  }),
  bullet: toggleList("bullet"),
  number: toggleList("number"),
  clear,
  undo,
  redo,
};

const plugins = [
  history(),
  keymap({
    "Mod-b": commands.bold,
    "Mod-i": commands.italic,
    "Mod-u": commands.underline,
    "Mod-Shift-8": commands.bullet,
    "Mod-Shift-7": commands.number,
    "Mod-\\": commands.clear,
    "Mod-z": undo,
    "Mod-Shift-z": redo,
    "Mod-y": redo,
    Enter: enter,
    "Shift-Enter": enter,
    Backspace: leaveList,
  }),
  keymap(baseKeymap),
];

export function paragraphs(value: string, formatting?: Formatting) {
  return textBlocks(value, formatting).map(({ list, align, runs }) =>
    schema.node(
      "paragraph",
      { list, align },
      runs.map(({ text, marks, ...style }) => {
        const applied = marks.map((mark) => schema.mark(mark));
        for (const key of styleKeys) {
          if (style[key] !== undefined) applied.push(schema.mark(key, { value: style[key] }));
        }
        return schema.text(text, applied);
      }),
    ),
  );
}

export function createEditor(doc: Node) {
  return EditorState.create({ doc, plugins });
}

export function startEditor(value: string, formatting?: Formatting) {
  return createEditor(schema.node("doc", null, paragraphs(value, formatting)));
}
