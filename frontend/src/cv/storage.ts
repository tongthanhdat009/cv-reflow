import { openDB } from "idb";
import { draftSchema, type Draft } from "./model.ts";

function connect() {
  return openDB("cv-reflow", 1, {
    upgrade(db) {
      db.createObjectStore("draft");
    },
  });
}

export class Conflict extends Error {}

export async function restore() {
  const db = await connect();
  try {
    const record = await db.get("draft", "active");
    const version = record?.version;
    if (!record) return { version: undefined, draft: null, corrupt: false };
    const parsed = draftSchema.safeParse(record.draft);
    return { version, draft: parsed.success ? parsed.data : null, corrupt: !parsed.success };
  } finally {
    db.close();
  }
}

export async function storeDraft(draft: Draft | null, expected: string | undefined) {
  const db = await connect();
  try {
    const tx = db.transaction("draft", "readwrite");
    const previous = await tx.store.get("active");
    if (previous?.version !== expected) {
      await tx.done;
      throw new Conflict();
    }
    const version = draft ? crypto.randomUUID() : undefined;
    const write = draft ? tx.store.put({ version, draft }, "active") : tx.store.delete("active");
    await Promise.all([write, tx.done]);
    return version;
  } finally {
    db.close();
  }
}
