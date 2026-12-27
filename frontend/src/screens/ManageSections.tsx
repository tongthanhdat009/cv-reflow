import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { type CV, entry, type LayoutItem, layoutOf, type SectionId } from "../cv/model";
import { Button, Confirm, focusOn, Modal } from "../ui";

const presets = ["Languages", "Certifications", "Awards", "Volunteering"];

function titleKey(title: string) {
  return title.trim().normalize("NFC").toLowerCase();
}

function titleError(title: string, count: number) {
  if (!title.trim()) return "Enter a section name.";
  if (title.length > 60) return "Use 60 characters or fewer.";
  if (/[\p{Cc}\p{Zl}\p{Zp}]/u.test(title)) return "Remove line breaks and control characters.";
  if (count > 1) return "This section name is already in use.";
}

export function ManageSections({
  cv,
  close,
  apply,
}: {
  cv: CV;
  close: () => void;
  apply: (layout: LayoutItem[], open?: SectionId) => void;
}) {
  const [layout, setLayout] = useState(() => layoutOf(cv).slice(1));
  const [added, setAdded] = useState<SectionId[]>([]);
  const [removing, setRemoving] = useState<LayoutItem>();
  const [showErrors, setShowErrors] = useState(false);
  const [speech, setSpeech] = useState("");
  const names = new Map([["contact", 1]]);
  for (const item of layout) {
    const key = titleKey(item.title);
    names.set(key, (names.get(key) ?? 0) + 1);
  }
  const errors = layout.map(({ title }) => titleError(title, names.get(titleKey(title)) ?? 0));

  function save() {
    const invalid = layout.filter((_, index) => errors[index]);
    if (invalid[0]) {
      const original = new Map(layoutOf(cv).map(({ id, title }) => [id, title]));
      const target = invalid.find(({ id, title }) => title !== original.get(id)) ?? invalid[0];
      setShowErrors(true);
      focusOn(`title-${target.id}`);
      return;
    }
    const open = added.findLast((id) => layout.some((item) => item.id === id && !item.hidden));
    apply(
      layout.map((item) => ({ ...item, title: item.title.trim() })),
      open,
    );
  }

  function add(title: string) {
    const id: SectionId = `custom:${crypto.randomUUID()}`;
    setLayout([...layout, { id, title, hidden: false, rows: [entry()] }]);
    setAdded([...added, id]);
    setSpeech(`Added ${title || "a custom section"}.`);
    focusOn(`title-${id}`);
  }

  function remove() {
    if (!removing) return;
    const index = layout.indexOf(removing);
    const next = layout[index + 1] ?? layout[index - 1];
    setLayout(layout.toSpliced(index, 1));
    setRemoving(undefined);
    setSpeech(`Removed ${removing.title.trim() || "custom section"}.`);
    if (next) focusOn(`title-${next.id}`);
  }

  function section(item: LayoutItem, index: number) {
    const { id, title, hidden } = item;
    const name = title.trim() || `section ${index + 1}`;
    const visibility = `${hidden ? "Show" : "Hide"} ${name}`;
    const error = showErrors && errors[index];

    function moveButton(delta: -1 | 1) {
      const direction = delta === -1 ? "up" : "down";
      const to = index + delta;
      const label = `Move ${name} ${direction}`;
      const buttonId = `move-${direction}-${id}`;
      return (
        <Button
          id={buttonId}
          aria-label={label}
          title={label}
          aria-disabled={!layout[to]}
          className="aria-disabled:opacity-30"
          onClick={() => {
            if (!layout[to]) return;
            setLayout(layout.toSpliced(index, 1).toSpliced(to, 0, item));
            setSpeech(`Moved ${name} to position ${to + 1} of ${layout.length}.`);
            focusOn(buttonId);
          }}
        >
          {delta === -1 ? <ArrowUp /> : <ArrowDown />}
        </Button>
      );
    }

    return (
      <li key={id} className="py-1">
        <div className="flex items-center @max-[19rem]/sections:flex-wrap @max-[19rem]/sections:justify-end @max-[19rem]/sections:[&_input]:basis-[calc(100%-44px)]">
          <Button
            aria-label={visibility}
            title={visibility}
            className={hidden ? "text-muted" : ""}
            onClick={() => {
              setLayout(layout.with(index, { ...item, hidden: !hidden }));
              setSpeech(`${name} ${hidden ? "shown" : "hidden"}.`);
            }}
          >
            {hidden ? <EyeOff /> : <Eye />}
          </Button>
          <input
            id={`title-${id}`}
            className={`min-h-11 min-w-11 flex-1 rounded-md border border-ink/35 px-2 focus:border-cobalt placeholder:text-muted aria-invalid:border-[#992f1c] ${hidden ? "bg-tint text-muted" : "bg-white"}`}
            aria-label={`Section name · ${name}`}
            aria-invalid={!!error}
            aria-describedby={error ? `error-${id}` : undefined}
            placeholder="Section name"
            maxLength={60}
            value={title}
            onChange={(event) => setLayout(layout.with(index, { ...item, title: event.target.value }))}
          />
          {moveButton(-1)}
          {moveButton(1)}
          {"rows" in item && (
            <Button
              variant="danger"
              aria-label={`Remove ${name}`}
              title={`Remove ${name}`}
              onClick={() => setRemoving(item)}
            >
              <Trash2 />
            </Button>
          )}
        </div>
        {error && (
          <p className="mt-1.5 pl-11 text-sm text-[#992f1c]" id={`error-${id}`}>
            {error}
          </p>
        )}
      </li>
    );
  }

  return (
    <>
      <Modal title="Manage sections" close={close}>
        <form
          className="[&_:is(input,button)]:scroll-mt-2 [&_:is(input,button)]:scroll-mb-20"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <p className="mb-2 text-sm text-muted">
            Contact stays at the top. Hidden sections stay in your draft and are left out of the PDF.
          </p>
          <ol
            aria-label="Section order"
            className="@container/sections divide-rule max-[400px]:divide-y"
          >
            {layout.map(section)}
          </ol>
          <div className="sr-only" aria-live="polite">
            {speech}
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-between border-t border-rule pt-1.5">
            <h3 className="font-display text-xl font-semibold tracking-tight text-ink">Add section</h3>
            <Button className="gap-1 text-sm" aria-label="Add custom section" onClick={() => add("")}>
              <Plus />
              Custom section
            </Button>
          </div>
          <div className="mt-1 grid grid-cols-2 gap-2">
            {presets.map((title) => (
              <Button
                key={title}
                className="gap-1 border border-rule bg-paper text-sm text-ink hover:border-cobalt hover:bg-tint"
                aria-label={`Add ${title}`}
                disabled={names.has(titleKey(title))}
                onClick={() => add(title)}
              >
                <Plus size={16} />
                {title}
              </Button>
            ))}
          </div>
          <div className="sticky -bottom-4 mt-2 flex flex-wrap items-center justify-end gap-x-6 border-t border-rule bg-white pt-2 pb-2 min-[760px]:-bottom-6">
            <Button onClick={close}>Cancel</Button>
            <Button type="submit" variant="primary">
              Apply
            </Button>
          </div>
        </form>
      </Modal>
      {removing && (
        <Confirm
          title="Remove section?"
          message={`Applying changes will delete ${removing.title.trim() || "this section"} and all its entries.`}
          action="Remove"
          confirm={remove}
          close={() => setRemoving(undefined)}
        />
      )}
    </>
  );
}
