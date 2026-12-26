import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server.mjs";
test("HTTP server serves the real application, scripts, CSS and rejects unknown paths", async () => {
  const server = createApp();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  try {
    const page = await fetch(base);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /PantryPal/);
    assert.match(page.headers.get("content-security-policy"), /default-src 'self'/);
    for (const name of ["style.css", "app.js", "core.js", "recipes.js", "storage.js"]) {
      const res = await fetch(base + "/" + name);
      assert.equal(res.status, 200);
      assert.ok((await res.text()).length > 100);
    }
    const head = await fetch(base + "/app.js", { method: "HEAD" });
    assert.equal(head.status, 200);
    assert.equal(await head.text(), "");
    assert.equal((await fetch(base + "/missing.js")).status, 404);
    assert.equal((await fetch(base + "/package.json")).status, 404);
    assert.equal((await fetch(base + "/", { method: "POST" })).status, 405);
    assert.equal((await fetch(base + "/%E0%A4%A")).status, 400);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
