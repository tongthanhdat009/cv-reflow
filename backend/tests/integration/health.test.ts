import assert from "node:assert/strict";
import { once } from "node:events";
import { test, type TestContext } from "node:test";
import { createApp } from "../../src/app.ts";

async function requestHealth(t: TestContext, checkDatabase: () => Promise<void>) {
  const app = createApp({ checkDatabase });
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");

  const response = await fetch(`http://127.0.0.1:${address.port}/api/health`);
  assert.equal(response.headers.get("cache-control"), "no-store");
  return { status: response.status, body: await response.json() };
}

test("GET /api/health reports a working database", async (t) => {
  const result = await requestHealth(t, () => Promise.resolve());
  assert.deepEqual(result, { status: 200, body: { status: "ok" } });
});

test("GET /api/health returns 503 and hides the database error", async (t) => {
  const result = await requestHealth(t, async () => {
    throw new Error("Internal database connection details");
  });
  assert.deepEqual(result, { status: 503, body: { status: "database_unavailable" } });
});
