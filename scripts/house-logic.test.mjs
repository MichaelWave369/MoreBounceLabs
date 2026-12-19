import assert from "node:assert/strict";
import test from "node:test";
import {createCatalogSync,normalizeSunoClip,normalizeTrack} from "../src/lib/catalog-bridge.mjs";
import { readFileSync } from "node:fs";
import { collectStation, fmt, parseHash, playbackSource, reorderQueue, runtime, safeEmbed, safeHttps, sharedTrackIndex } from "./house-logic.mjs";

test("catalog preserves all original albums and supports owner-approved additions", () => {
  const data = JSON.parse(readFileSync("public/catalog/albums.json", "utf8"));
  assert.ok(data.albums.length >= 19);
  const tracks = data.albums.flatMap((a) => a.tracks);
  assert.ok(tracks.length >= 344);
  assert.equal(new Set(data.albums.map((a) => a.id)).size, data.albums.length);
  for (const album of data.albums) {
    assert.ok(album.title);
    assert.ok(album.cover);
    for (const track of album.tracks) {
      assert.ok(track.title);
      assert.ok(track.sunoId);
      if (track.src) assert.ok(track.src.startsWith("https://")); // New Suno songs may be embed-only.
    }
  }
});

test("stations only use album titles and do not invent empty sets for known shelves", () => {
  const data = JSON.parse(readFileSync("public/catalog/albums.json", "utf8"));
  const funk = collectStation(data.albums, "funk");
  assert.ok(funk.some((t) => t.albumTitle.includes("Trunk Funk")));
  assert.ok(funk.some((t) => t.albumTitle.includes("Bap Science")));
  assert.equal(collectStation(data.albums, "all").length, data.albums.reduce((sum, a) => sum + a.tracks.length, 0));
  const hiphopish = collectStation(data.albums, "funk").every((t) => /funk|bap/i.test(t.albumTitle));
  assert.equal(hiphopish, true);
});

test("embed and https guards reject junk", () => {
  assert.equal(safeEmbed("not-an-id"), "");
  assert.match(safeEmbed("f3958d3d-24d1-4d45-bfd8-5181269dda4a"), /^https:\/\/suno.com\/embed\//);
  assert.equal(safeHttps("http://evil.test/a.mp3"), "");
  assert.equal(safeHttps("javascript:alert(1)"), "");
  assert.equal(fmt(65), "1:05");
  assert.equal(runtime([{ duration: 10 }, { duration: 5 }]), 15);
});

test("hash routes stay on known rooms", () => {
  assert.deepEqual(parseHash("#/album/trunk-funk/3"), { room: "album", albumId: "trunk-funk", track: "3" });
  assert.equal(parseHash("#/nope").room, "lobby");
  assert.equal(parseHash("").room, "lobby");
  assert.deepEqual(parseHash("#/lounge"), { room: "desk", albumId: "", track: "" });
  assert.deepEqual(parseHash("#/desk"), { room: "desk", albumId: "", track: "" });
});


test("queue reordering preserves the playing item in both directions", () => {
  const queue = ["a", "b", "c", "d"];
  const forward = reorderQueue(queue, 1, 1, 1);
  assert.deepEqual(forward, { queue: ["a", "c", "b", "d"], cursor: 2 });
  assert.equal(forward.queue[forward.cursor], "b");

  const acrossFromBefore = reorderQueue(queue, 2, 1, 1);
  assert.deepEqual(acrossFromBefore, { queue: ["a", "c", "b", "d"], cursor: 1 });
  assert.equal(acrossFromBefore.queue[acrossFromBefore.cursor], "c");

  const acrossFromAfter = reorderQueue(queue, 1, 2, -1);
  assert.deepEqual(acrossFromAfter, { queue: ["a", "c", "b", "d"], cursor: 2 });
  assert.equal(acrossFromAfter.queue[acrossFromAfter.cursor], "b");

  const backward = reorderQueue(queue, 2, 2, -1);
  assert.deepEqual(backward, { queue: ["a", "c", "b", "d"], cursor: 1 });
  assert.equal(backward.queue[backward.cursor], "c");
  assert.deepEqual(queue, ["a", "b", "c", "d"], "original queue remains unchanged");
});

test("queue reordering rejects invalid indices without modifying playback", () => {
  const queue = ["a", "b"];
  assert.deepEqual(reorderQueue(queue, 0, -1, 1), { queue, cursor: 0 });
  assert.deepEqual(reorderQueue(queue, 0, 0, -1), { queue, cursor: 0 });
  assert.deepEqual(reorderQueue(queue, 1, 1, 1), { queue, cursor: 1 });
  assert.deepEqual(reorderQueue(queue, 0, 0, 0), { queue, cursor: 0 });
});


test("share links resolve the correct zero-based track index", () => {
  assert.equal(sharedTrackIndex(parseHash("#/album/trunk-funk/0").track, 54), 0);
  assert.equal(sharedTrackIndex(parseHash("#/album/trunk-funk/3").track, 54), 3);
  assert.equal(sharedTrackIndex(parseHash("#/album/trunk-funk/53").track, 54), 53);
});

test("shared song links reject malformed and out-of-bounds indexes", () => {
  for (const position of ["", "-1", "1.5", "abc", "03", "54", "999999999999999999999", "NaN", " 2"]) {
    assert.equal(sharedTrackIndex(position, 54), null, `rejected ${position}`);
  }
  assert.equal(sharedTrackIndex("0", 0), null);
  assert.equal(sharedTrackIndex("0", -1), null);
});

test("Suno clip hosts open one official embedded player instead of duplicate native controls", () => {
  const songId = "f3958d3d-24d1-4d45-bfd8-5181269dda4a";
  assert.deepEqual(
    playbackSource({ sunoId: songId, src: `https://d2lwuy8qc234o3.cloudfront.net/1/clip/${songId}.m4a` }),
    { kind: "embed", url: `https://suno.com/embed/${songId}` },
  );
  assert.equal(playbackSource({ sunoId: songId }).kind, "embed");
  assert.equal(playbackSource({ sunoId: songId, src: "https://cdn1.suno.ai/audio.mp3" }).kind, "embed");
  assert.equal(playbackSource({ sunoId: songId, src: "https://cdn2.suno.ai/audio.mp3" }).kind, "embed");
  assert.equal(playbackSource({ src: "https://d2lwuy8qc234o3.cloudfront.net/1/clip/test.m4a" }).kind, "none");
});

test("artist-controlled HTTPS files use native audio, malformed sources remain unavailable", () => {
  const songId = "f3958d3d-24d1-4d45-bfd8-5181269dda4a";
  assert.deepEqual(
    playbackSource({ sunoId: songId, src: "https://media.example.org/music/song.mp3" }),
    { kind: "native", url: "https://media.example.org/music/song.mp3" },
  );
  assert.equal(playbackSource({ src: "http://example.org/song.mp3" }).kind, "none");
  assert.equal(playbackSource({ src: "javascript:alert(1)" }).kind, "none");
  assert.equal(playbackSource(undefined).kind, "none");
});

test("all existing Suno catalog tracks resolve to a single official embed", () => {
  const data = JSON.parse(readFileSync("public/catalog/albums.json", "utf8"));
  const tracks = data.albums.flatMap((a) => a.tracks);
  assert.ok(tracks.length >= 344);
  assert.ok(tracks.every((t) => playbackSource(t).kind === "embed"));
});

const syntheticId=n=>"11111111-2222-4333-8444-"+String(n).padStart(12,"0");
function example(n,change={}){
  const id=syntheticId(n);
  return {id,title:"Fixture "+n,artist:"Test artist",durationSeconds:80,visibility:"public",sourceUrl:"https://suno.com/song/"+id,
    albumIds:["reviewed-album","internal-album"],playlistIds:["reviewed-list","internal-list"],...change};
}
function page(sync,run,items,opts={}){
  return sync.page({run,cursor:null,nextCursor:null,items,now:1000,...opts});
}
test("read-only catalog normalizes documented clip fields without accepting media or a playback claim",()=>{
  const item=example(1);
  const result=normalizeSunoClip({id:item.id,status:"complete",title:"Fixture",handle:"Test",
    song_url:item.sourceUrl,cover_image_url:"https://cdn1.suno.ai/image_"+item.id+".jpeg",visibility:"public",
    metadata:{duration:12.5,model:"fixture",genres:["downtempo","ambient","ambient"],lyrics:"DON'T COPY"},
    playbackEligibility:"approved",audio:"https://opaque.example/music.mp3?sig=secret"});
  assert.equal(result.sourceUrl,item.sourceUrl);
  assert.equal(result.durationSeconds,12.5);
  assert.equal(result.model,"fixture");
  assert.deepEqual(result.genres,["ambient","downtempo"]);
  assert.equal(result.playbackEligibility,"unqualified");
  assert.equal(Object.keys(result).includes("audio"),false);
  assert.doesNotMatch(JSON.stringify(result),/DON'T COPY|sig=|opaque.example/);
  assert.throws(()=>normalizeSunoClip({status:"streaming"}),/completed/);
});
test("unknown visibility, private tracks, unreviewed songs and unapproved memberships never project",()=>{
  const sync=createCatalogSync("suno"),{run}=sync.begin();
  assert.throws(()=>sync.publicPreview(),/Finish/);
  page(sync,run,[example(1),example(2,{visibility:"private",title:"Private label"}),example(3,{visibility:"unlisted"}),
    example(4,{visibility:undefined}),example(5),example(6,{sourceUrl:example(6).sourceUrl+"?token=never"})]);
  assert.equal(sync.internalRecords().length,6);
  assert.deepEqual(sync.publicPreview(),[]);
  const selected={trackKeys:[1,2,3,4,6].map(n=>"suno:"+syntheticId(n)),albumIds:["reviewed-album"],playlistIds:["reviewed-list"]};
  const rows=sync.publicPreview(selected);
  assert.deepEqual(rows.map(r=>r.id),[syntheticId(1)]);
  assert.deepEqual(rows[0].albumIds,["reviewed-album"]);
  assert.deepEqual(rows[0].playlistIds,["reviewed-list"]);
  assert.doesNotMatch(JSON.stringify(rows),/Private label|internal-list|internal-album|token/);
  rows[0].title="mutation";
  assert.equal(sync.publicPreview(selected)[0].title,"Fixture 1");
});
test("cursor pages deduplicate, reject stale or conflicting data atomically, and sync changes",()=>{
  const s=createCatalogSync("suno"),{run}=s.begin();
  assert.deepEqual(page(s,run,[example(1)],{nextCursor:"page-2"}),{state:"more",cursor:"page-2"});
  assert.throws(()=>page(s,run,[example(2)]),/Stale/);
  assert.throws(()=>page(s,run,[],{cursor:"page-2",nextCursor:"page-2"}),/looping/);
  assert.throws(()=>page(s,run,[example(2),example(1,{title:"conflict"})],{cursor:"page-2"}),/duplicate/);
  assert.deepEqual(s.internalRecords(),[]);
  assert.deepEqual(page(s,run,[example(1),example(3)],{cursor:"page-2"}),
    {state:"complete",inserted:2,updated:0,unchanged:0,removed:0});
  const n=s.begin().run;
  assert.throws(()=>page(s,run,[example(9)]),/Stale/);
  const choices={trackKeys:[1,3].map(n=>"suno:"+syntheticId(n))};
  assert.throws(()=>s.publicPreview(choices),/Finish/);
  assert.deepEqual(page(s,n,[example(1,{visibility:"private"}),example(2)]),
    {state:"complete",inserted:1,updated:1,unchanged:0,removed:1});
  assert.deepEqual(s.publicPreview(choices),[]);
  const another=s.begin().run;
  s.abort(another);
  assert.throws(()=>s.publicPreview(choices),/Finish/);
  assert.throws(()=>page(s,another,[example(9)]),/Stale/);
  const retry=s.begin().run;
  assert.equal(page(s,retry,[example(2),example(1,{visibility:"private"})]).unchanged,2);
});
test("rate limit keeps the same cursor and requires a later explicit retry",()=>{
  const s=createCatalogSync("suno"),{run}=s.begin();
  page(s,run,[example(1)],{nextCursor:"page-2"});
  const call={run,cursor:"page-2",now:1000};
  assert.deepEqual(s.limit({...call,retryAfter:"5"}),{state:"rate-limited",retryAt:6000});
  assert.throws(()=>page(s,run,[example(2)],{cursor:call.cursor,now:5999}),/not due/);
  assert.throws(()=>s.limit({...call,cursor:null}),/Stale/);
  assert.deepEqual(page(s,run,[example(2)],{cursor:call.cursor,now:6000}),
    {state:"complete",inserted:2,updated:0,unchanged:0,removed:0});
  const next=s.begin().run;
  assert.equal(s.limit({run:next,cursor:null,now:0,retryAfter:"Thu, 01 Jan 1970 00:00:15 GMT"}).retryAt,15000);
  assert.equal(s.limit({run:next,cursor:null,now:0,retryAfter:"bad"}).retryAt,60000);
});
test("provider-specific locators do not become playable media",()=>{
  const sound={id:"42",title:"Test",visibility:"public",sourceUrl:"https://soundcloud.com/test-artist/test-track"};
  assert.equal(normalizeTrack("soundcloud",sound).key,"soundcloud:42");
  assert.equal(normalizeTrack("soundcloud",sound).sourceUrl,sound.sourceUrl);
  assert.equal(normalizeTrack("soundcloud",{...sound,sourceUrl:"https://cdn.example/track.mp3"}).sourceUrl,null);
  assert.equal(normalizeTrack("suno",example(1,{sourceUrl:example(2).sourceUrl})).sourceUrl,null);
  assert.throws(()=>normalizeTrack("unknown",sound),/Invalid/);
  assert.throws(()=>normalizeTrack("suno",example(1,{albumIds:[{}]})),/collection/);
});

test("incremental delta updates can downgrade visibility or remove an item without replacing untouched rows",()=>{
  const s=createCatalogSync("suno");
  assert.throws(()=>s.begin({mode:"delta"}),/baseline/);
  const first=s.begin().run;
  page(s,first,[example(1),example(2),example(3)]);
  const run=s.begin({mode:"delta"}).run;
  assert.throws(()=>page(s,run,[example(2)],{removedIds:[syntheticId(2)]}),/duplicate/);
  assert.deepEqual(page(s,run,[example(1,{visibility:"private"}),example(4)],{removedIds:[syntheticId(2)]}),
    {state:"complete",inserted:1,updated:1,unchanged:1,removed:1});
  const trackKeys=[1,2,3,4].map(n=>"suno:"+syntheticId(n));
  assert.deepEqual(s.publicPreview({trackKeys}).map(r=>r.id),[syntheticId(3),syntheticId(4)]);
});

const {
  attachNativeAudio, createHouseAudioAdapter, createLocalAudioSource, houseAudioSource,
  soundCloudAudioSource, sunoStreamSource,
} = await import("../src/lib/audio-source.mjs");

test("Suno keeps provider controls, with no external completion, analysis or advancement", () => {
  const sunoId = "70b6416e-e785-406c-89aa-bbf64aaaabc2";
  const track = houseAudioSource({ sunoId, src: "https://cdn1.suno.ai/clip.mp3" });
  assert.equal(track.provider, "suno-embed");
  assert.equal(track.capabilities.playPause, "provider");
  assert.equal(track.capabilities.completion, "unavailable");
  assert.equal(track.capabilities.autoAdvance, "unavailable");
  assert.equal(track.capabilities.analysis, "unavailable");
  assert.equal(attachNativeAudio({ src: "" }, track), false);
  const stream = sunoStreamSource();
  assert.equal(stream.url, "");
  assert.ok(Object.values(stream.capabilities).every((capability) => capability === "unavailable"));
});

test("reviewed artist locator is distinct from legacy catalog URLs and uses native transport", () => {
  const src = "https://media.example.org/fixtures/track.wav";
  const allowlist = [src];
  const select = createHouseAudioAdapter(allowlist);
  assert.equal(houseAudioSource({ src }).provider, "legacy-native");
  const reviewed = select({ src });
  assert.equal(reviewed.provider, "artist-hosted");
  assert.equal(reviewed.capabilities.completion, "transport");
  assert.equal(reviewed.capabilities.background, "browser-dependent");
  const audio = { src: "" };
  assert.equal(attachNativeAudio(audio, reviewed), true);
  assert.equal(audio.src, src);
  const other = "https://media.example.org/fixtures/other.wav";
  allowlist.push(other);
  assert.equal(select({src:other}).provider, "legacy-native");
  assert.equal(select({src:src + "?token=fixture"}).provider, "legacy-native");
  assert.equal(select({src:"https://username:password@media.example.org/fixtures/track.wav"}).kind, "none");
  assert.equal(select({src:"blob:https://example.org/test"}).kind, "none");
  assert.equal(createHouseAudioAdapter(["https://cdn2.suno.ai/a.mp3"])({src:"https://cdn2.suno.ai/a.mp3"}).kind, "none");
});

test("SoundCloud widget event capabilities are conditional and never native", () => {
  const url = "https://w.soundcloud.com/player/?" + new URLSearchParams({
    url: "https://soundcloud.com/microneesia/sets/synthetic-control",
  });
  assert.equal(soundCloudAudioSource(url).capabilities.completion, "unavailable");
  const ready = soundCloudAudioSource(url, true);
  assert.equal(ready.capabilities.completion, "widget-ready");
  assert.equal(ready.capabilities.autoAdvance, "widget-ready");
  assert.equal(ready.capabilities.seek, "provider");
  assert.equal(ready.capabilities.analysis, "unavailable");
  assert.equal(attachNativeAudio({ src: "" }, ready), false);
  assert.equal(soundCloudAudioSource(url.replace("w.soundcloud.com","invalid.example"), true).kind, "none");
  assert.equal(soundCloudAudioSource(url.replace("microneesia","different-profile"), true).kind, "none");
});

test("local adapter scopes object URL to a File and refuses use after one cleanup", () => {
  const calls = [];
  const urls = {
    createObjectURL(file) { calls.push(file.name); return "blob:fixture"; },
    revokeObjectURL(url) { calls.push(url); },
  };
  assert.equal(createLocalAudioSource(new File(["not audio"], "data.txt"), urls), null);
  assert.equal(createLocalAudioSource(new File([], "empty.wav"), urls), null);
  const source = createLocalAudioSource(new File(["test"], "track.wav", { type: "audio/wav" }), urls);
  assert.equal(source.provider, "local-file");
  assert.equal(source.capabilities.analysis, "unavailable");
  const audio = { src: "" };
  assert.equal(attachNativeAudio(audio, source), true);
  assert.equal(audio.src, "blob:fixture");
  source.dispose();
  source.dispose();
  assert.equal(attachNativeAudio({ src: "" }, source), false);
  assert.deepEqual(calls, ["track.wav", "blob:fixture"]);
});

const { buildNativeStation, radioGenres } = await import("../src/lib/radio-stations.mjs");
const stationInput = [{
  id: "fixture", title: "Fixture rap (title is not a tag)", year: "2026",
  tracks: [
    { title: "Native one", src: "https://media.example/one.wav", genre: "House", addedAt: "2026-12-01" },
    { title: "Embed", sunoId: "70b6416e-e785-406c-89aa-bbf64aaaabc2", genre: "Jazz", addedAt: "2026-12-18" },
    { title: "Native two", src: "https://media.example/two.wav", addedAt: "2026-12-17" },
    { title: "Native three", src: "https://media.example/three.wav", addedAt: "2026-02-31" },
    { title: "Prohibited CDN", src: "https://cdn1.suno.ai/a.mp3", genre: "Jazz" },
  ],
}];
const stationIndices = (kind, value, options) =>
  buildNativeStation(stationInput, { kind, value }, options).map(({index}) => index);

test("native station eligibility excludes embeds and sources the house refuses", () => {
  assert.deepEqual(stationIndices("album", "fixture"), [0,2,3]);
  assert.deepEqual(stationIndices("shuffle"), [0,2,3]);
  assert.deepEqual(stationIndices("genre", "House"), [0]);
  assert.deepEqual(stationIndices("genre", "rap"), []);
  assert.deepEqual(radioGenres(stationInput), ["House"]);
  assert.deepEqual(stationIndices("recent"), [2,0], "invalid dates and release year are not additions");
  assert.deepEqual(stationIndices("favorites", "", { favoriteTracks: ["fixture:1","fixture:2"] }), [2]);
});
test("saved and curated station queues keep order without duplicates or stale tracks", () => {
  const ids = [3,1,0,3,9].map((index) => ({ albumId: "fixture", index }));
  assert.deepEqual(stationIndices("curated", "", { curated: ids }), [3,0]);
  assert.deepEqual(stationIndices("saved", "", { saved: ids }), [3,0]);
});

const { bandEnergy, detectsPulse, rms } = await import("../src/lib/audio-analysis.mjs");
test("Web Audio metrics separate low and high bins and preserve silence", () => {
  const bins = new Float32Array(1024).fill(-Infinity);
  assert.equal(bandEnergy(bins, 48000, 2048, 20, 250), 0);
  bins[4] = -12;
  assert.ok(bandEnergy(bins, 48000, 2048, 20, 250) > 0);
  assert.equal(bandEnergy(bins, 48000, 2048, 250, 2500), 0);
  assert.equal(bandEnergy(bins, 48000, 2048, 2500, 12000), 0);
  assert.equal(rms(Float32Array.of(0.5, -0.5, 0.5, -0.5)), 0.5);
  assert.equal(rms(new Float32Array(10)), 0);
});
test("pulse cue requires real energy, change and a refractory interval", () => {
  assert.equal(detectsPulse(0, 0, 3, null), false);
  assert.equal(detectsPulse(0.03, 0.03, 3, null), false);
  assert.equal(detectsPulse(0.1, 0.01, 3, null), true);
  assert.equal(detectsPulse(0.1, 0.01, 3.1, 3), false);
  assert.equal(detectsPulse(0.1, 0.01, 3.3, 3), true);
});
