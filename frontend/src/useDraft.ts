import { useEffect, useRef, useState } from "react";
import { Conflict, restore, storeDraft } from "./cv/storage";
import type { Draft } from "./cv/model";

export type DraftStatus =
  "loading" | "saving" | "saved" | "error" | "read-error" | "conflict" | "corrupt";

export function useDraft() {
  const [status, setStatus] = useState<DraftStatus>("loading");
  const [draft, setDraft] = useState<Draft | null>(null);
  const version = useRef<string | undefined>(undefined);
  const pending = useRef<Draft | null | undefined>(undefined);
  const writing = useRef(false);
  const blocked = useRef<"conflict" | "error" | null>(null);
  const [retrying, setRetrying] = useState(false);
  const current = useRef<Draft | null>(null);
  const [reload, setReload] = useState(0);

  function loadLatest() {
    setStatus("loading");
    setReload((n) => n + 1);
  }

  useEffect(() => {
    let active = true;
    if (reload > 0) pending.current = undefined;
    restore()
      .then((result) => {
        if (!active) return;
        blocked.current = null;
        version.current = result.version;
        current.current = result.draft;
        setDraft(result.draft);
        setStatus(result.corrupt ? "corrupt" : "saved");
      })
      .catch(() => {
        if (active) setStatus(blocked.current ?? "read-error");
      });
    return () => {
      active = false;
    };
  }, [reload]);

  async function flush() {
    if (writing.current || blocked.current === "conflict") return;
    writing.current = true;
    if (blocked.current === "error") setRetrying(true);
    else setStatus("saving");
    try {
      while (pending.current !== undefined) {
        const next = pending.current && { ...pending.current, savedAt: Date.now() };
        pending.current = undefined;
        version.current = await storeDraft(next, version.current);
        if (pending.current === undefined) {
          current.current = next;
          setDraft(next);
        }
      }
      blocked.current = null;
      setStatus("saved");
    } catch (error) {
      blocked.current = error instanceof Conflict ? "conflict" : "error";
      setStatus(blocked.current);
    } finally {
      writing.current = false;
      setRetrying(false);
    }
  }

  function save(next: Draft | null, automatic = false) {
    current.current = next;
    setDraft(next);
    pending.current = next;
    if (!automatic || !blocked.current) void flush();
  }
  function update(patch: Partial<Draft>) {
    if (current.current) save({ ...current.current, ...patch }, true);
  }

  useEffect(() => {
    if (status === "saved" || status === "loading" || status === "read-error" || status === "corrupt")
      return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [status]);

  return {
    draft,
    status,
    save,
    update,
    loadLatest,
    retrying,
    retry: status === "read-error" ? loadLatest : () => save(current.current),
  };
}
