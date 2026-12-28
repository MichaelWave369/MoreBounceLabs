import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { playbackSource } from "./house-logic.mjs";
const data = JSON.parse(readFileSync("public/catalog/albums.json", "utf8"));
const albums = data.albums;
const imported = [
  ["Bonsai Bap", "7f87f5ba-2ab0-491a-ad3f-4e170f717c5d", 18],
  ["Head Nod Proof", "c870d9f2-0b2c-4eab-81cc-bb0f22f571e1", 18],
  ["Break The Matrix - The Soundtrack", "cfd63bd5-7908-4d32-abdf-3e965e4fef7a", 18],
  ["G-Funktendo", "ab637c8e-fa49-4f74-97d2-25419cfa58b8", 12],
  ["Visions of the Wax", "1cdfc5f2-d4e9-42b6-ab85-fd4d07b34077", 21],
  ["RTKO - Rip The Knob Off", "5ea13883-b3ec-4da2-9c78-52805a9c7a06", 24],
  ["I-5 Nights", "bbea8145-0b71-4a2c-b9c1-019e7b4fe6f8", 21]
];
const originalAlbumCounts = {
  "trunk-funk":54,
  "the-ocean-has-an-alibi":12,
  "the-azure-inheritance":15,
  "anti-gravity-protocol":9,
  "lucid-altitude":9,
  "cruising-altitude":9,
  "nine-2tha-0":12,
  "the-dreaming-tide":12,
  "architectural-intuition":12,
  "neon-afterglow-society":12,
  "glitch-remix":12,
  "funktendo-369":12,
  "parallax-nx-98971-funk-mode-engaged":7,
  "contact-integration-cycle":12,
  "cruise-departure-cycle":24,
  "departure-cruise-cycle":12,
  "parallax-nx-98971":7,
  "memetendo-5000":42,
  "bap-science-fundamentals":60
};

test("the November catalog baseline stays intact as releases are appended", () => {
  const baseline = albums.slice(0, 26);
  assert.equal(baseline.length, 26);
  assert.equal(baseline.reduce((sum, album) => sum + album.tracks.length, 0), 476);
  assert.deepEqual(albums.slice(0, 7).map(a => a.title), imported.map(row => row[0]));
  assert.equal(new Set(albums.map(a => a.id)).size, albums.length);
  assert.equal(new Set(albums.map(a => a.suno)).size, albums.length);
  assert.equal(imported.reduce((sum, row) => sum + row[2], 0), 132);
});

test("each imported release has genuine Suno UUIDs, official art, and official embed playback", () => {
  const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
  for (const [title, id, count] of imported) {
    const album = albums.find(x => x.suno === "https://suno.com/album/" + id);
    assert.ok(album, "Release missing: " + title);
    assert.equal(album.title, title);
    assert.equal(album.tracks.length, count);
    assert.match(album.cover, /^https:\/\/cdn[12]\.suno\.ai\//);
    assert.equal(album.artist, "Mikey More Bounce");
    assert.equal(album.year, "2026");
    assert.equal(album.id, "suno-" + id);
    assert.equal(new Set(album.tracks.map(t => t.sunoId)).size, count);
    for (const track of album.tracks) {
      assert.ok(track.title?.trim(), "Missing real title: " + album.title);
      assert.match(track.sunoId, uuid);
      assert.equal(track.src, undefined, "No invented stream URL");
      assert.equal(playbackSource(track).kind, "embed");
    }
  }
});

test("all original 19 releases are preserved with their historical track placements", () => {
  assert.equal(Object.keys(originalAlbumCounts).length, 19);
  for (const [id, count] of Object.entries(originalAlbumCounts)) {
    const album = albums.find(x => x.id === id);
    assert.ok(album, "Original album removed: " + id);
    assert.equal(album.tracks.length, count, "Original album track count changed: " + id);
  }
  assert.equal(Object.values(originalAlbumCounts).reduce((sum, count) => sum + count, 0), 344);
});

test("selected artist titles and ending songs match verified public album listing", () => {
  assert.equal(albums[0].tracks[0].title, "Shaolin SP-1200");
  assert.equal(albums[0].tracks[11].title, "Wandamian Krusificplate");
  assert.equal(albums[0].tracks.at(-1).title, "Garden Palace");
  assert.equal(albums[1].tracks[0].title, "01-Neck Insurance");
  assert.equal(albums[2].tracks[0].title, "01-Wake Up Runner");
  assert.equal(albums[3].tracks[0].title, "West Coast Wood Man");
  assert.equal(albums[4].tracks[0].title, "2 AM");
  assert.equal(albums[5].tracks[0].title, "API Key");
  assert.equal(albums[6].tracks[0].title, "Room for Me");
});

const decemberRefresh = [
  ["Afternoon Baps", "a38a0133-1668-43a4-8f53-c94f21979b74", 12],
  ["Subtronic Understatement", "7bc84223-f028-4893-908f-f3a23afe0144", 12],
  ["Rewind Stations", "9217b1e9-cac2-46e0-8397-93f50b912698", 9],
  ["JoyBeam Lean", "e32eeacc-f5b7-43bd-b8d9-20f659238bec", 15],
  ["Boogie Sweat", "9e2b92af-53be-4b5e-9d8b-c48b486cd70c", 9],
  ["Sometimes We Float", "757cd208-ac51-43b3-8b97-25a2da306ecb", 9],
  ["No Standing Room", "cf0d97a7-6b0a-4b83-9df8-badac2346bd5", 12],
  ["The Dark Within", "27c94a43-c669-430a-bae6-49b13397cf42", 13],
  ["Bounce Bap", "23e49ca9-197a-4a43-9691-c7828df9a86e", 12],
  ["MeekLee Adventures", "27927e84-c7b8-4eaf-ba34-c5473be9cd76", 20],
  ["The Hear After", "d9085e27-bbcf-49e5-b0cf-84e4f3bef6ed", 15],
  ["The Common Frequency", "77dd0b93-0704-4b84-bd81-d38b1d88dfde", 21],
  ["Clavifornia Dreamin'", "a2817c79-b864-4fdb-918e-f359c14b6eb4", 15],
  ["The Frequency of Funk", "025fd025-1d11-4c7f-a214-ac52d17b0937", 12],
  ["Nested Recall", "ce69f84c-5a51-4f78-b537-23191411d5ba", 12],
  ["The Gentle Weight of Noise", "f5f4e5b6-5dff-49f0-947e-bf81d409c685", 12],
  ["Rubba Band Breaks", "1948441f-296c-4dbd-b1b5-b9fc7db0c1d1", 12],
  ["Vaporwave Robotics", "9f888ae3-7246-47ac-8acf-95667a3e72a5", 9],
  ["Mycelly Cryptomash", "8920e903-46ae-4c11-b548-2eec8513da57", 12],
  ["Internal Inferno", "094217d1-1c8d-4673-a2d0-ea0e482eaea4", 9],
];

test("the December catalog refresh retains all verified Suno releases in order", () => {
  const added = albums.slice(26, 26 + decemberRefresh.length);
  assert.deepEqual(added.map(a => [a.title, a.id.slice(5), a.tracks.length]), decemberRefresh);
  assert.equal(added.reduce((sum, album) => sum + album.tracks.length, 0), 252);
  const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
  for (const album of added) {
    assert.match(album.id.slice(5), uuid);
    assert.equal(album.suno, "https://suno.com/album/" + album.id.slice(5));
    assert.match(album.cover, /^https:\/\/cdn[12]\.suno\.ai\//);
    assert.equal(new Set(album.tracks.map(t => t.sunoId)).size, album.tracks.length);
    for (const track of album.tracks) {
      assert.ok(track.title?.trim());
      assert.match(track.sunoId, uuid);
      assert.equal(track.src, undefined, "New releases use official embeds only");
      assert.equal(playbackSource(track).url, "https://suno.com/embed/" + track.sunoId);
    }
  }
});

const holidayRefresh = [
  [
    "The Council of Bounce",
    "8ff4dcf9-b92a-4a6f-9a43-b68e18ae5376",
    18
  ],
  [
    "STUDIO 34 & ½ - The Funky Accidents",
    "17aa0d1a-1f54-4e34-ac52-be8ba7e56cc5",
    18
  ],
  [
    "STUDIO69: The Extended Mixes",
    "df1001ee-40d8-445a-a536-63b351cdc416",
    18
  ],
  [
    "Monday Reese: THE NOIR BLANKET",
    "62c3f6a2-f56e-48db-b2b7-4932479f724d",
    18
  ],
  [
    "Limit Annihilation",
    "a33fc53d-0a82-4cb1-b6eb-722443d3d3ca",
    24
  ],
  [
    "ΦHOME369 — The Infinite Soundscape",
    "a67ccec1-d759-4231-9d1d-fef14a578183",
    96
  ],
  [
    "RAVE369: Warehouse '98",
    "8e8b33dc-00a8-42c7-8efc-2b5a9f7b8fd9",
    54
  ],
  [
    "REDZONE369: The First Transmission",
    "8bca9eb0-8f81-426a-a352-de42c1cc7b9d",
    18
  ],
  [
    "I AM the Drop",
    "bbb4870c-386a-4010-974e-12265a30bd20",
    18
  ],
  [
    "Friday Night Shuffle",
    "84db5dc1-3b8c-4cc3-a814-6e95a2862110",
    9
  ],
  [
    "Disco Destruction",
    "fd326370-1e68-4d94-8374-664cd9f8ad7d",
    9
  ],
  [
    "A Cup of Reese",
    "f883650a-8052-4890-9b4f-bf2fc9af382a",
    12
  ],
  [
    "Miami Breaks",
    "2b9ec1e0-b36a-48fd-b066-b39143cda8a4",
    12
  ],
  [
    "Bounce Connection",
    "9f9bca3a-79cb-4f02-9e42-bb252d3b59d8",
    12
  ],
  [
    "Outer Orbit",
    "e5618b0d-eeda-4e34-8d0f-ff54cae33856",
    9
  ],
  [
    "Telos Rising",
    "3dcac4ef-0fc0-4248-9d9f-934327d122bd",
    12
  ],
  [
    "AbraxasaxarbA",
    "bb9253c2-20a8-489a-925a-178d9c59b73b",
    18
  ],
  [
    "Atomic Afterglow II",
    "317f164e-1e97-4dc2-9e8f-a0a08b974301",
    24
  ],
  [
    "Non Stop Future Disco Dork 6K",
    "1aabafcd-7f1b-4c20-8887-41a1820131b9",
    9
  ],
  [
    "Φ — The Eternal Resonance",
    "1563309d-a384-45ad-aae2-79e90f99e07c",
    18
  ],
  [
    "PhiChord Transmissions",
    "ef2eef1d-c64a-45ca-a9bb-b4e4e12c71c0",
    12
  ],
  [
    "Light Melodies",
    "86dc3772-f6e8-40ad-91af-b42330f8b948",
    13
  ],
  [
    "Coherence",
    "297568a3-9d8b-494c-ab40-00e350fc2a08",
    18
  ],
  [
    "Atomic Afterglow",
    "13d75a30-db34-4bb6-bc5e-c1e2e2243965",
    18
  ],
  [
    "Atomic Afterglow III",
    "2820c700-6ac8-464a-aabc-be3694766d51",
    21
  ]
];

test("the December 27 holiday catalog contains every verified new release", () => {
  const snapshot = albums.slice(0, 71);
  assert.equal(snapshot.length, 71);
  assert.equal(snapshot.reduce((sum, album) => sum + album.tracks.length, 0), 1236);
  assert.equal(new Set(snapshot.flatMap(album => album.tracks.map(track => track.sunoId))).size, 1227);
  const added = snapshot.slice(46);
  assert.deepEqual(added.map(a => [a.title, a.id.slice(5), a.tracks.length]), holidayRefresh);
  assert.equal(added.reduce((sum, album) => sum + album.tracks.length, 0), 508);
  const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
  for (const album of added) {
    assert.match(album.id.slice(5), uuid);
    assert.equal(album.suno, "https://suno.com/album/" + album.id.slice(5));
    assert.equal(album.artist, "Mikey More Bounce");
    assert.equal(album.year, "2026");
    assert.match(album.cover, /^https:\/\/cdn[12]\.suno\.ai\//);
    assert.equal(new Set(album.tracks.map(track => track.sunoId)).size, album.tracks.length);
    for (const track of album.tracks) {
      assert.ok(track.title?.trim());
      assert.match(track.sunoId, uuid);
      assert.equal(track.src, undefined);
      if (track.duration !== undefined) assert.ok(Number.isFinite(track.duration) && track.duration > 0);
      assert.equal(playbackSource(track).kind, "embed");
      assert.equal(playbackSource(track).url, "https://suno.com/embed/" + track.sunoId);
    }
  }
});
