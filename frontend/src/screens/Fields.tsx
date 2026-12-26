import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, CircleAlert, PencilLine } from "lucide-react";
import {
  canWrite,
  isParagraph,
  months,
  parseDate,
  visibleValue,
  type Field,
  type Issue,
  type Row,
} from "../cv/model";
import { syncLinkLabels } from "../pdf/links";
import { Button, fieldId, focusOn } from "../ui";

function Calendar({
  id,
  value,
  label,
  select,
}: {
  id: string;
  value: string;
  label: string;
  select: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(new Date());
  const container = useRef<HTMLFieldSetElement>(null);
  const calendar = useRef<HTMLFieldSetElement>(null);
  const year = date.getFullYear();
  const month = date.getMonth();
  const parsed = parseDate(value);
  function close() {
    setOpen(false);
    focusOn(`${id}-trigger`);
  }
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false);
    }
    window.addEventListener("pointerdown", outside);
    return () => window.removeEventListener("pointerdown", outside);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    calendar.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
    focusOn(`${id}-month-${month}`);
  }, [open, id, month]);
  function navigate(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    const offsets: Record<string, number> = {
      ArrowUp: -3,
      ArrowDown: 3,
      ArrowLeft: -1,
      ArrowRight: 1,
      PageUp: -12,
      PageDown: 12,
    };
    const delta = offsets[e.key];
    if (!delta) return;
    e.preventDefault();
    setDate(new Date(year, month + delta, 1));
  }
  return (
    <fieldset
      className="absolute inset-y-px right-px min-w-0"
      ref={container}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <Button
        id={`${id}-trigger`}
        aria-label={`Choose ${label.toLowerCase()}`}
        aria-expanded={open}
        onClick={() => {
          setDate(parsed ? new Date(parsed.year, Math.max(0, parsed.month - 1), 1) : new Date());
          setOpen(!open);
        }}
      >
        <CalendarDays className="size-[15px] text-[#52625d] min-[760px]:size-[17px]" />
      </Button>
      {open && (
        <fieldset
          className={`absolute top-[calc(100%+6px)] z-10 grid w-[min(262px,76vw)] min-w-0 grid-cols-3 rounded-xl border border-[#d6ddd7] bg-white p-2.5 shadow-[0_12px_40px_#142c2430] ${label === "Start date" ? "right-0 @[17.25rem]:right-auto @[17.25rem]:-left-[86px]" : "right-0"}`}
          ref={calendar}
          aria-label={`${label} calendar`}
          onKeyDown={navigate}
        >
          <div className="col-span-full flex items-center justify-between">
            <Button aria-label="Previous year" onClick={() => setDate(new Date(year - 1, month, 1))}>
              <ChevronLeft />
            </Button>
            <b aria-live="polite">{year}</b>
            <Button aria-label="Next year" onClick={() => setDate(new Date(year + 1, month, 1))}>
              <ChevronRight />
            </Button>
          </div>
          {months.map((name, index) => (
            <Button
              id={`${id}-month-${index}`}
              key={name}
              aria-pressed={parsed?.year === year && parsed.month === index + 1}
              className="aria-pressed:bg-[#d6f1e5] aria-pressed:font-semibold aria-pressed:text-[#074d3a]"
              tabIndex={month === index ? 0 : -1}
              onClick={() => {
                select(`${name.slice(0, 3)} ${year}`);
                close();
              }}
            >
              {name.slice(0, 3)}
            </Button>
          ))}
        </fieldset>
      )}
    </fieldset>
  );
}

const control =
  "block w-full rounded-[9px] border border-[#bdcdc4] bg-[#fcfdfc] px-3 text-[#142e27] placeholder:text-[#52625d] shadow-[0_1px_2px_#133e3308] transition-colors hover:border-[#7f9e8e] focus:border-[#087654] focus:bg-white focus:ring-3 focus:ring-[#d6f1e5] focus:outline-none! aria-invalid:border-[#b73d25] aria-invalid:focus:ring-[#ffe0d5] disabled:bg-[#f0f3ef] disabled:text-[#52625d] min-[760px]:text-[0.9375rem]";

interface Props {
  row: Row;
  field: Field;
  change: (patch: Partial<Row>) => void;
  select: () => void;
  issues: Issue[];
  onEnter?: () => void;
  write?: () => void;
  showErrors: boolean;
}
export function Input({ row, field, change, select, issues, onEnter, showErrors, write }: Props) {
  const id = fieldId(row.id, field);
  const linkBeforeEdit = useRef<Row | null>(null);
  const labelStyle = "mb-1.5 block text-sm leading-[1.4] font-[550] tracking-[-0.012em] text-[#324b41]";
  const [validation, setValidation] = useState<"initial" | "typing" | "checked">("initial");
  const isDate = field === "Start date" || field === "End date";
  const disabled = field === "End date" && row.current;
  const value = disabled ? visibleValue(row, field) : (row.values[field] ?? "");
  const onPage =
    write &&
    canWrite(field) &&
    (isParagraph(field) || row.fieldFormatting?.[field] || value.includes("\n"));
  const check = issues.find(
    (issue) => issue.id === row.id && issue.field === field && issue.kind === "check",
  );
  const error = issues.find(
    (issue) => issue.id === row.id && issue.field === field && issue.kind !== "check",
  );
  const existingError = error && error.kind !== "empty";
  const showMessage =
    showErrors || validation === "checked" || (validation === "initial" && existingError);
  const message = showMessage ? error?.message : undefined;
  function enter(next: string) {
    if (field === "Link" && linkBeforeEdit.current?.id === row.id) {
      const original = linkBeforeEdit.current;
      change(syncLinkLabels({ ...original, values: { ...original.values, Link: next } }));
      return;
    }
    const patch: Partial<Row> = { values: { ...row.values, [field]: next } };
    if (isDate && parseDate(next)) patch.lastValid = { ...row.lastValid, [field]: next };
    if (field === "End date") patch.acceptedBlank = false;
    change(patch);
  }
  const common = {
    id,
    value,
    disabled,
    "aria-invalid": !!message,
    "aria-describedby":
      [check && `${id}-check`, isDate && row.source && `excerpt-${row.id}`, message && `${id}-error`]
        .filter(Boolean)
        .join(" ") || undefined,
    onBlur: () => setValidation("checked"),
    onFocus: () => {
      if (field === "Link") linkBeforeEdit.current = row;
      if (validation === "initial") setValidation(existingError ? "checked" : "typing");
      select();
    },
  };
  const siblingError =
    isDate &&
    issues.some((issue) => issue.id === row.id && issue.kind === "date" && issue.field !== field);
  const expandError =
    !isDate || siblingError
      ? ""
      : field === "Start date"
        ? "@[17.25rem]:@max-[24rem]:mr-[calc(-100%-12px)]"
        : "@[17.25rem]:@max-[24rem]:ml-[calc(-100%-12px)]";
  return (
    <div data-field className="min-w-0 flex-1">
      {check && (
        <span className="sr-only" id={`${id}-check`}>
          {check.message}
        </span>
      )}
      <label htmlFor={id} className={field === "Skill" ? "sr-only" : labelStyle}>
        {field}
      </label>
      {onPage ? (
        <div className="text-sm">
          {value && (
            <p className="line-clamp-3 leading-relaxed whitespace-pre-wrap wrap-anywhere text-[#395448]">
              {value}
            </p>
          )}
          <Button
            id={id}
            aria-label={`Edit ${field} in document`}
            onClick={write}
            className="gap-1.5 font-semibold"
          >
            <PencilLine size={16} /> Edit in document
          </Button>
        </div>
      ) : field === "Website" || field === "Link" ? (
        <textarea
          {...common}
          rows={1}
          spellCheck={false}
          autoComplete="off"
          className={`${control} field-sizing-content max-h-44 min-h-[46px] resize-y py-2.5 wrap-anywhere`}
          onChange={(event) => enter(event.target.value.replace(/[\r\n]+/g, " "))}
        />
      ) : (
        <div className="relative">
          <input
            {...common}
            type="text"
            placeholder={isDate && !disabled ? "MMM YYYY" : undefined}
            className={`${control} min-h-[46px] py-2.5 ${isDate && !disabled ? "pr-11 @max-[20rem]:pl-2 @max-[20rem]:placeholder:text-sm" : ""}`}
            autoComplete="off"
            inputMode={field === "Email" ? "email" : field === "Phone" ? "tel" : "text"}
            onFocus={(event) => {
              common.onFocus();
              if (isDate) event.target.select();
            }}
            onChange={(e) => enter(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && onEnter && !e.nativeEvent.isComposing) {
                e.preventDefault();
                onEnter();
              }
            }}
          />
          {isDate && !disabled && (
            <Calendar
              id={id}
              label={field}
              value={value}
              select={(value) => {
                setValidation("checked");
                enter(value);
              }}
            />
          )}
        </div>
      )}
      {/* Reserve the message space while typing so blur cannot move the tapped control. */}
      {existingError || message ? (
        <small
          id={`${id}-error`}
          className={`mt-2 flex items-start gap-1.5 text-[#992f1c] max-[760px]:text-[0.8125rem] ${expandError} ${message ? "" : "invisible"}`}
        >
          <CircleAlert className="h-[19px] w-4" />
          {error?.message}
        </small>
      ) : null}
    </div>
  );
}
