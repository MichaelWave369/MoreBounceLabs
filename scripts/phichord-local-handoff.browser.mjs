import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";

const TYPES = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css" };

async function exportWav(page, name) {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "↓ WAV", exact: true }).click(),
  ]);
  assert.match(download.suggestedFilename(), /\.wav$/i);
  const halves = [];
  for await (const chunk of await download.createReadStream()) halves.push(chunk);
  const buffer = Buffer.concat(halves);
  assert.equal(buffer.toString("ascii", 0, 4), "RIFF");
  assert.equal(buffer.toString("ascii", 8, 12), "WAVE");
  assert.equal(buffer.readUInt16LE(20), 1);
  assert.equal(buffer.readUInt16LE(22), 2);
  assert.equal(buffer.readUInt32LE(24), 44100);
  assert.equal(buffer.readUInt16LE(34), 16);
  assert.ok(buffer.subarray(44).some((byte) => byte !== 0), "actual exported render must not be silent");
  return { name, mimeType: "audio/wav", buffer };
}

/**
 * Optional and offline. Use only a reviewed, locally built PhiChord clone's
 * dist directory. No project data from a signed-in or existing user profile.
 */
export async function qualifyPhiChordHandoff(browser, base, artifactDirectory) {
  const dir = resolve(artifactDirectory);
  const phiBase = new URL("/phi-test-handoff/", base).href;
  const composer = await browser.newPage({ acceptDownloads: true, serviceWorkers: "block" });
  const radio = await browser.newPage({ serviceWorkers: "block" });
  const errors = [];
  for (const page of [composer, radio]) page.on("pageerror", (error) => errors.push(error.message));
  try {
    await composer.route("**/*", async (route) => {
      const url = route.request().url();
      if (!url.startsWith(phiBase) || route.request().method() !== "GET") return route.abort();
      const path = new URL(url).pathname.slice("/phi-test-handoff/".length) || "index.html";
      const type = TYPES[extname(path)];
      if (!type || !/^(index\.html|assets\/[A-Za-z0-9_.-]+)$/.test(path)) return route.fulfill({ status: 404 });
      return route.fulfill({ contentType: type, body: await readFile(join(dir, path)) });
    });
    await composer.goto(phiBase);
    const first = await exportWav(composer, "01-phi-test.wav");
    await composer.getByRole("button", { name: /Transpose \+1/ }).click();
    const second = await exportWav(composer, "02-phi-test.wav");
    const sums = [first, second].map((file) => createHash("sha256").update(file.buffer).digest("hex"));
    assert.notEqual(sums[0], sums[1], "transposed fixture must render distinct bytes");
    await radio.route("**/*", (route) => {
      const url = route.request().url();
      return (url.startsWith(base) && route.request().method() === "GET") || url.startsWith("blob:")
        ? route.continue() : route.abort();
    });
    await radio.goto(base + "#/radio");
    const local = radio.getByRole("region", { name: "Continuous local radio" });
    await local.locator("audio").evaluate((audio) => {
      window.__phiHandoffEvents = [];
      for (const eventName of ["playing", "ended"]) audio.addEventListener(eventName, (event) => {
        if (event.isTrusted && audio.currentSrc) window.__phiHandoffEvents.push([event.type, audio.currentSrc]);
      }, { capture: true });
    });
    await local.getByRole("button", { name: "Repeat all on", exact: true }).click();
    await local.locator("#radio-local-files").setInputFiles([first, second]);
    assert.deepEqual(await radio.evaluate(() => window.__phiHandoffEvents), []);
    await local.getByRole("button", { name: "Play continuous radio", exact: true }).click();
    await local.getByText(/Local playlist finished/).waitFor({ timeout: 60000 });
    const events = await radio.evaluate(() => window.__phiHandoffEvents);
    assert.deepEqual(events.map(([name]) => name), ["playing", "ended", "playing", "ended"]);
    assert.equal(events[0][1], events[1][1]);
    assert.equal(events[2][1], events[3][1]);
    assert.notEqual(events[0][1], events[2][1]);
    assert.match(events[0][1], /^blob:/);
    assert.match(events[2][1], /^blob:/);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ fixture: "phichord-explicit-local-export", sha256: sums, starts: 2, completions: 2, transitions: 1 }));
  } finally {
    await Promise.all([composer.close(), radio.close()]);
  }
}
