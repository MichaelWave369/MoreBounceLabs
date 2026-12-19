import { houseAudioSource } from "./audio-source.mjs";

/** @typedef {{albumId:string,index:number}} Item */
/** @typedef {{id:string,title:string,genre?:string,addedAt?:string,tracks:Array<{title:string,src?:string,sunoId?:string,genre?:string,addedAt?:string}>}} Album */
/** @typedef {{kind:"album"|"curated"|"genre"|"shuffle"|"favorites"|"recent"|"saved",value?:string}} Selection */
export const RADIO_QUEUE_LIMIT = 2000;

/** @param {unknown} value */
export function verifiedGenre(value) {
  return typeof value === "string" && value.trim().length <= 48 ? value.trim() : "";
}

/** @param {unknown} value */
function datePin(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return 0;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? time : 0;
}

/** @param {Album[]} albums */
export function radioGenres(albums) {
  const values = new Set();
  for (const album of albums) for (const track of album.tracks) {
    if (houseAudioSource(track).kind !== "native") continue;
    const genre = verifiedGenre(track.genre) || verifiedGenre(album.genre);
    if (genre) values.add(genre);
  }
  return [...values].sort();
}

/** @param {Item} item */
function key(item) { return JSON.stringify([item.albumId, item.index]); }

/**
 * Transport eligibility only, not a rights or media availability assertion.
 * Genres and added dates come only from explicitly curated static fields.
 * @param {Album[]} albums @param {Selection} selection
 * @param {{curated?:Item[],saved?:Item[],favoriteAlbums?:string[],favoriteTracks?:string[]}} [inputs]
 */
export function buildNativeStation(albums, selection, inputs = {}) {
  const rows = new Map();
  for (const album of albums) album.tracks.forEach((track, index) => {
    if (houseAudioSource(track).kind !== "native") return;
    const row = { albumId: album.id, index, title: track.title, albumTitle: album.title,
      genre: verifiedGenre(track.genre) || verifiedGenre(album.genre),
      added: datePin(track.addedAt) || datePin(album.addedAt) };
    rows.set(key(row), row);
  });
  const all = [...rows.values()];
  switch (selection.kind) {
    case "album": return all.filter((row) => row.albumId === selection.value).slice(0, RADIO_QUEUE_LIMIT);
    case "genre": return all.filter((row) => row.genre && row.genre === selection.value).slice(0, RADIO_QUEUE_LIMIT);
    case "favorites": {
      const albumIds = new Set(inputs.favoriteAlbums);
      const tracks = new Set(inputs.favoriteTracks);
      return all.filter((row) => albumIds.has(row.albumId) || tracks.has(row.albumId + ":" + row.index)).slice(0, RADIO_QUEUE_LIMIT);
    }
    case "recent": return all.filter((row) => row.added > 0).sort((a, b) => b.added - a.added).slice(0, 50);
    case "curated":
    case "saved": {
      const used = new Set();
      return (selection.kind === "saved" ? inputs.saved ?? [] : inputs.curated ?? []).flatMap((item) => {
        if (!item || typeof item.albumId !== "string" || !Number.isInteger(item.index)) return [];
        const id = key(item), row = rows.get(id);
        if (!row || used.has(id)) return [];
        used.add(id);
        return [row];
      }).slice(0, RADIO_QUEUE_LIMIT);
    }
    case "shuffle": return all.slice(0, RADIO_QUEUE_LIMIT);
    default: return [];
  }
}
