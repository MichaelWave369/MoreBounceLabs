import assert from "node:assert/strict";

function wave(seconds, index) {
  const samples = 8000 * seconds;
  const file = Buffer.alloc(44 + samples * 2);
  file.write("RIFF"); file.writeUInt32LE(file.length - 8, 4);
  file.write("WAVEfmt ", 8); file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20); file.writeUInt16LE(1, 22);
  file.writeUInt32LE(8000, 24); file.writeUInt32LE(16000, 28);
  file.writeUInt16LE(2, 32); file.writeUInt16LE(16, 34);
  file.write("data", 36); file.writeUInt32LE(samples * 2, 40);
  // Quiet, distinct tones. Nothing from the public catalog is played.
  for (let i = 0; i < samples; i++) {
    const fade = Math.min(1, i / 200, (samples - i - 1) / 200);
    file.writeInt16LE(Math.round(600 * fade * Math.sin(2 * Math.PI * (220 + 22 * index) * i / 8000)), 44 + i * 2);
  }
  return file;
}

export async function qualifyLocalRadio(browser, base, options = {}) {
  const seconds = options.long ? 12 : 0.8;
  const page = await browser.newPage({ ...options.device, serviceWorkers: "block" });
  const outbound = [];
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  // No third-party requests are delivered; non-loopback attempts are counted.
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (url.startsWith(base) || url.startsWith("blob:")) return route.continue();
    outbound.push(new URL(url).origin + " " + route.request().resourceType());
    return route.abort();
  });
  try {
    await page.goto(base + "?fixture=local-path-d#/radio");
    const radio = page.getByRole("region", { name: "Continuous local radio" });
    await radio.waitFor();
    const audio = radio.locator("audio");
    await audio.evaluate((el) => {
      window.__localField = { clicks: 0, events: [] };
      document.addEventListener("click", (e) => { if (e.isTrusted) window.__localField.clicks++; }, true);
      for (const type of ["playing", "ended"]) el.addEventListener(type, (event) => {
        if (event.isTrusted) window.__localField.events.push({
          type, url: el.currentSrc, ended: el.ended, ms: performance.now(),
        });
      }, { capture: true });
    });
    await radio.getByRole("button", { name: "Repeat all on", exact: true }).click();
    await radio.locator("#radio-local-files").setInputFiles(Array.from({ length: 10 }, (_, i) => ({
      name: `Field-${String(i + 1).padStart(2, "0")}.wav`, mimeType: "audio/wav", buffer: wave(seconds, i),
    })));
    assert.equal(await page.evaluate(() => window.__localField.events.length), 0, "selecting files does not play");
    await page.evaluate(() => { window.__localField.clicks = 0; });
    const play = radio.getByRole("button", { name: "Play continuous radio", exact: true });
    if (options.device?.hasTouch) await play.tap(); else await play.click();
    await radio.getByText(/Local playlist finished/).waitFor({ timeout: seconds * 10000 + 30000 });
    const run = await page.evaluate(() => window.__localField);
    assert.equal(run.clicks, 1);
    assert.equal(run.events.length, 20);
    for (let i = 0; i < 20; i += 2) {
      assert.equal(run.events[i].type, "playing");
      assert.equal(run.events[i+1].type, "ended");
      assert.equal(run.events[i+1].ended, true);
      assert.match(run.events[i].url, /^blob:/);
      assert.equal(run.events[i].url, run.events[i+1].url);
    }
    assert.equal(new Set(run.events.map((event) => event.url)).size, 10);
    assert.equal(await audio.getAttribute("src"), null);
    await page.reload();
    await radio.getByText(/0 selected files/).waitFor();
    assert.equal(await play.isDisabled(), true, "refresh requires explicit re-selection, no persisted file paths");
    await radio.locator("#radio-local-files").setInputFiles({
      name: "Field-room-handoff.wav", mimeType: "audio/wav", buffer: wave(8, 0),
    });
    await audio.evaluate((el) => { window.__detachedRadio = el; });
    if (options.device?.hasTouch) await play.tap(); else await play.click();
    await page.waitForFunction(() => window.__detachedRadio.currentTime > 0.2 && !window.__detachedRadio.paused);
    await page.getByRole("navigation", { name: "Rooms" }).getByRole("button", { name: "Lobby", exact: true }).click();
    await page.waitForFunction(() => window.__detachedRadio.paused && !window.__detachedRadio.hasAttribute("src"), undefined, { timeout: 3000 });
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({
      lane: "local-selected-synthetic-wav", oneGesture: true, starts: 10, completions: 10,
      transitions: 9, elapsedSeconds: +( (run.events.at(-1).ms - run.events[0].ms) / 1000).toFixed(2),
      browserVersion: browser.version(), profile: options.profile || "desktop",
      externalOriginsBlocked: [...new Set(outbound)].sort(), fileSelectionPersisted: false,
    }));
  } finally {
    await page.close();
  }
}
