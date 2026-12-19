import assert from "node:assert/strict";

const origin = "https://r04-audio.invalid";
const catalog = {
  albums: [{
    id: "r04-fixture", title: "R04 test album", artist: "Synthetic fixture",
    tracks: Array.from({ length: 10 }, (_, i) => ({ title: `Fixture ${i + 1}`, src: `${origin}/${i + 1}.wav`, genre: i < 2 ? "Fixture House" : undefined })),
  }],
};

function silence(seconds) {
  const wav = Buffer.alloc(44 + 16_000 * seconds);
  wav.write("RIFF"); wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8_000, 24); wav.writeUInt32LE(16_000, 28);
  wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write("data", 36); wav.writeUInt32LE(wav.length - 44, 40);
  return wav;
}

// Same built React app and native audio element; only catalog/media responses
// are intercepted. The ten-track run does not mock play() or dispatch events.
export async function qualifyContinuousPlayback(browser, base) {
  const page = await browser.newPage({ serviceWorkers: "block" });
  try {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    let failSecond = false;
    let length = 0.8;
    await page.route("**/*", (route) => route.request().url().startsWith(base) ? route.fallback() : route.abort());
    await page.route(base + "catalog/albums.json", (route) => route.fulfill({ json: catalog }));
    await page.route(origin + "/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      const headers = { "content-type": "audio/wav", "access-control-allow-origin": "*", "accept-ranges": "bytes" };
      if (failSecond && path === "/2.wav") return route.fulfill({ status: 503, headers, body: "" });
      const file = silence(length);
      const range = /^bytes=(\d+)-(\d*)$/.exec(route.request().headers().range || "");
      if (!range) return route.fulfill({ status: 200, headers, body: file });
      const start = Number(range[1]);
      const end = range[2] ? Math.min(file.length - 1, Number(range[2])) : file.length - 1;
      if (start > end) return route.fulfill({ status: 416, headers: { ...headers, "content-range": `bytes */${file.length}` } });
      return route.fulfill({ status: 206, headers: { ...headers, "content-range": `bytes ${start}-${end}/${file.length}` }, body: file.subarray(start, end + 1) });
    });
    await page.addInitScript(() => {
      window.__r04 = { events: [], elements: [], clicks: 0 };
      document.addEventListener("click", (event) => { if (event.isTrusted) window.__r04.clicks += 1; }, true);
      window.Audio = new Proxy(window.Audio, {
        construct(target, args) {
          const audio = Reflect.construct(target, args);
          window.__r04.elements.push(audio);
          for (const type of ["playing", "ended"]) audio.addEventListener(type, (event) => {
            if (event.isTrusted && audio.currentSrc) {
              window.__r04.events.push({ type, path: new URL(audio.currentSrc).pathname, ended: audio.ended });
            }
          });
          return audio;
        },
      });
    });
    const play = page.getByRole("button", { name: "Play album", exact: true });
    let visit = 0;
    const open = async () => {
      await page.goto(base + `?fixture=${++visit}#/album/r04-fixture`);
      await page.getByRole("heading", { name: "R04 test album" }).waitFor();
    };
    await open();
    await play.click();
    await page.getByText("Queue finished.", { exact: true }).waitFor({ timeout: 30_000 });
    const observed = await page.evaluate(() => ({
      events: window.__r04.events, clicks: window.__r04.clicks, audio: window.__r04.elements.length,
    }));
    assert.equal(observed.clicks, 1);
    assert.equal(observed.audio, 1);
    assert.deepEqual(observed.events, catalog.albums[0].tracks.flatMap((_, i) => [
      { type: "playing", path: `/${i + 1}.wav`, ended: false },
      { type: "ended", path: `/${i + 1}.wav`, ended: true },
    ]));
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("mbl-personal-v1")).history.length), 10);
    console.log("PASS R04: one gesture, one native player, 10 real starts, 10 completions, 9 automatic transitions.");

    failSecond = true;
    await open();
    await play.click();
    await page.getByText("This track could not load. Press Play to retry, or Next.", { exact: true }).waitFor();
    assert.deepEqual(await page.evaluate(() => window.__r04.events.map((event) => event.path)), ["/1.wav", "/1.wav"]);
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.waitForFunction(() => window.__r04.events.some((e) => e.type === "playing" && e.path === "/3.wav"));

    failSecond = false;
    length = 6;
    await open();
    // Inject an autoplay denial for only this negative fixture.
    await page.evaluate(() => {
      const audio = window.__r04.elements[0];
      const nativePlay = audio.play.bind(audio);
      audio.play = () => {
        audio.play = nativePlay;
        return Promise.reject(new DOMException("fixture", "NotAllowedError"));
      };
    });
    await play.click();
    await page.getByText("Browser blocked playback. Press Play to continue.", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await page.waitForFunction(() => window.__r04.elements[0].currentTime > 0.5);
    await page.evaluate(() => window.__r04.elements[0].dispatchEvent(new Event("ended")));
    assert.equal(await page.evaluate(() => new URL(window.__r04.elements[0].currentSrc).pathname), "/1.wav");
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("mbl-personal-v1")).resume?.position > 0.5);
    await page.goto(base + "?fixture=resume#/lobby");
    await page.getByRole("button", { name: "Resume the last track on this browser" }).click();
    await page.waitForFunction(() => {
      const audio = window.__r04.elements[0];
      return !audio.paused && audio.currentTime > 0.5 &&
        JSON.parse(localStorage.getItem("mbl-personal-v1")).resume?.queue?.length === 10;
    });
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    await page.evaluate(() => { location.hash = "#/album/r04-fixture"; });
    await page.getByRole("heading", { name: "R04 test album" }).waitFor();
    await page.getByRole("button", { name: "Play next: Fixture 9", exact: true }).click();
    await page.getByRole("button", { name: "Add to queue: Fixture 10", exact: true }).click();
    const edited = await page.evaluate(() => JSON.parse(localStorage.getItem("mbl-personal-v1")).resume);
    assert.equal(edited.queue.length, 12);
    assert.equal(edited.queue[edited.cursor + 1].index, 8);
    assert.equal(edited.queue.at(-1).index, 9);
    length = 0.8;
    await page.goto(base + "?fixture=radio#/radio");
    const station = page.getByRole("region", { name: "Continuous native stations" });
    await station.getByLabel("Station source").selectOption("genre");
    await station.getByText("2 native candidates in this preview.", { exact: true }).waitFor();
    await station.getByRole("button", { name: "Move station track 2 earlier" }).click();
    await station.getByLabel("Station name").fill("R05 saved station");
    await station.getByRole("button", { name: "Save station", exact: true }).click();
    assert.equal(await page.evaluate(() => window.__r04.events.length), 0, "editing and saving do not play audio");
    await page.reload();
    await station.getByLabel("Station source").selectOption("saved");
    await station.getByLabel("Choose station").selectOption({ label: "R05 saved station" });
    await station.getByRole("checkbox", { name: "Loop station" }).check();
    await station.getByRole("button", { name: "Play continuous station" }).click();
    await page.waitForFunction(() => window.__r04.events.filter((event) => event.type === "playing").length >= 3);
    const starts = await page.evaluate(() => window.__r04.events.filter((event) => event.type === "playing").map((e) => e.path));
    assert.deepEqual(starts.slice(0,3), ["/2.wav", "/1.wav", "/2.wav"]);
    assert.equal(await page.evaluate(() => window.__r04.elements.length), 1);
    console.log("PASS R05: saved edited genre station survived reload and looped on native completion.");
    assert.deepEqual(errors, []);
    console.log("PASS R04 recovery: 503 held queue, manual Next recovered, injected autoplay refusal required Play, forged ended ignored, reload restored queue and position.");
  } finally {
    await page.close();
  }
}
