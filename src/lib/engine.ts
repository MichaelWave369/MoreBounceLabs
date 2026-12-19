import { create } from "zustand";
import catalogFile from "../../public/catalog/albums.json";
import { parseHash, reorderQueue, shuffleIds } from "../../scripts/house-logic.mjs";

import { attachNativeAudio, houseAudioSource, sunoEmbedSource } from "./audio-source.mjs";

export type Track = {
  title: string;
  sunoId?: string;
  src?: string;
  duration?: number;
  genre?: string;
  addedAt?: string;
};

export type Album = {
  id: string;
  title: string;
  artist?: string;
  type?: string;
  year?: string;
  description?: string;
  genre?: string;
  addedAt?: string;
  cover?: string;
  suno?: string;
  tracks: Track[];
};

export type QueueItem = { albumId: string; index: number };

type SavedQueue = QueueItem & { position?: number; nativeStation?: boolean; queue?: QueueItem[]; cursor?: number };

type Status = "idle" | "loading" | "playing" | "paused" | "embedded" | "error";

type EngineState = {
  albums: Album[];
  ready: boolean;
  loadError: string;
  queue: QueueItem[];
  cursor: number;
  shuffle: boolean;
  repeat: "off" | "all" | "one";
  volume: number;
  muted: boolean;
  rate: number;
  status: Status;
  message: string;
  embed: string;
  analyzed: boolean;
  vizMode: string;
  room: string;
  albumId: string;
  sleepAt: number;
  favorites: { albums: string[]; tracks: string[] };
  history: QueueItem[];
  playlists: { id: string; name: string; items: QueueItem[] }[];
  resume: SavedQueue | null;
  loadCatalog: () => Promise<void>;
  go: (room: string, albumId?: string) => void;
  suspendForExternal: () => void;
  playAlbum: (albumId: string, start?: number, shuffled?: boolean) => void;
  nativeStation: boolean;
  startNativeStation: (items: QueueItem[], loop: boolean) => boolean;
  playStation: (items: QueueItem[]) => void;
  playQueue: (items: QueueItem[]) => void;
  queueTrack: (item: QueueItem, playNext?: boolean) => void;
  queueAlbum: (albumId: string) => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  seek: (sec: number) => void;
  jump: (i: number) => void;
  setVolume: (n: number) => void;
  setMuted: (v: boolean) => void;
  setRate: (n: number) => void;
  setRepeat: () => void;
  setShuffle: () => void;
  setViz: (mode: string) => void;
  moveQueue: (from: number, dir: number) => void;
  toggleFavAlbum: (id: string) => void;
  toggleFavTrack: (albumId: string, index: number) => void;
  savePlaylist: (name: string, items?: QueueItem[]) => void;
  armSleep: (minutes: number) => void;
  resumeSaved: () => void;
};

const KEY = "mbl-personal-v1";
const seeded = ((catalogFile as { albums?: Album[] }).albums || []) as Album[];
const audio = typeof Audio !== "undefined" ? new Audio() : (null as unknown as HTMLAudioElement);
let playRequest = 0;
type NativeOwner = { request: number; url: string; started: boolean; finished: boolean; savedAt: number; position?: number; analysis: boolean };
let nativeOwner: NativeOwner | null = null;

function ownsNative(owner: NativeOwner | null, requireCurrent = true): owner is NativeOwner {
  return !!owner && nativeOwner === owner && owner.request === playRequest &&
    audio.getAttribute("src") === owner.url && (!requireCurrent || audio.currentSrc === owner.url);
}

function savePosition(state: EngineState) {
  const item = state.queue[state.cursor];
  if (!item || !Number.isFinite(audio.currentTime)) return;
  const queue = state.queue.length <= 2000 ? state.queue : undefined;
  const resume = { ...item, position: audio.currentTime, queue, cursor: queue ? state.cursor : undefined, nativeStation: state.nativeStation };
  writePersonal({ resume, volume: state.volume });
}

function validQueue(items: unknown, albums: Album[]): QueueItem[] {
  if (!Array.isArray(items) || items.length > 2000) return [];
  return items.filter((item): item is QueueItem => !!item && typeof item.albumId === "string" &&
    Number.isInteger(item.index) && item.index >= 0 &&
    albums.some((album) => album.id === item.albumId && item.index < album.tracks.length));
}


function readPersonal() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "{}");
    return {
      favorites: raw.favorites || { albums: [], tracks: [] },
      history: raw.history || [],
      playlists: raw.playlists || [],
      volume: typeof raw.volume === "number" ? raw.volume : 0.9,
      vizMode: raw.vizMode || "signature",
      rate: raw.rate || 1,
      resume: (raw.resume || null) as SavedQueue | null,
    };
  } catch {
    return {
      favorites: { albums: [], tracks: [] },
      history: [],
      playlists: [],
      volume: 0.9,
      vizMode: "signature",
      rate: 1,
      resume: null,
    };
  }
}

function writePersonal(partial: Record<string, unknown>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readPersonal(), ...partial }));
  } catch {
    // Playback remains usable when browser storage is disabled or full.
  }
}

export function getAudio() {
  return audio;
}

/** When the official iframe owns playback, clear native audio and OS controls. */
function stopNativeForEmbed() {
  nativeOwner = null;
  if (audio) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }
  if (typeof navigator !== "undefined" && "mediaSession" in navigator) {
    try {
      navigator.mediaSession.metadata = null;
      for (const action of ["play", "pause", "nexttrack", "previoustrack"] as const) {
        navigator.mediaSession.setActionHandler(action, null);
      }
    } catch {
      // Media Session API is optional.
    }
  }
}

export const useHouse = create<EngineState>((set, get) => {
  if (audio) {
    audio.preload = "auto";
    audio.crossOrigin = "anonymous";
    audio.addEventListener("waiting", (event) => {
      if (event.isTrusted && ownsNative(nativeOwner) && !audio.paused) set({ status: "loading", message: "Buffering…" });
    });
    audio.addEventListener("playing", (event) => {
      if (!event.isTrusted || !ownsNative(nativeOwner) || audio.paused || nativeOwner.finished) return;
      confirmStart(nativeOwner, get, set);
      set({ status: "playing", message: "" });
    });
    audio.addEventListener("pause", (event) => {
      if (!event.isTrusted || !ownsNative(nativeOwner) || !nativeOwner.started || !audio.paused || audio.ended) return;
      savePosition(get());
      if (get().status !== "error") set({ status: "paused" });
    });
    audio.addEventListener("ended", (event) => {
      const owner = nativeOwner;
      if (!event.isTrusted || !ownsNative(owner) || !owner.started || owner.finished || !audio.ended) return;
      owner.finished = true; // A confirmed completion may advance only once.
      const { queue, cursor, repeat } = get();
      if (repeat === "one") {
        void startCurrent(get, set);
      } else if (cursor + 1 < queue.length || repeat === "all") {
        set({ cursor: (cursor + 1) % queue.length });
        void startCurrent(get, set);
      } else {
        writePersonal({ resume: null });
        set({ status: "paused", resume: null, message: "Queue finished." });
      }
    });
    audio.addEventListener("error", (event) => {
      if (!event.isTrusted || !ownsNative(nativeOwner, false) || !audio.error) return;
      playbackUnavailable(get, set);
    });
    audio.addEventListener("timeupdate", (event) => {
      const owner = nativeOwner;
      if (!event.isTrusted || !ownsNative(owner) || !owner.started || owner.finished || audio.ended) return;
      const now = Date.now();
      if (now - owner.savedAt >= 5000) {
        owner.savedAt = now;
        savePosition(get());
      }
      if (get().sleepAt && now > get().sleepAt) {
        audio.pause();
        set({ sleepAt: 0, status: "paused", message: "Sleep timer stopped playback." });
      }
    });
  }

  const saved = typeof localStorage !== "undefined" ? readPersonal() : null;

  return {
    albums: seeded,
    ready: seeded.length > 0,
    loadError: "",
    queue: [],
    cursor: 0,
    shuffle: false,
    repeat: "off",
    volume: saved?.volume ?? 0.9,
    muted: false,
    rate: saved?.rate ?? 1,
    status: "idle",
    message: "",
    embed: "",
    analyzed: false,
    vizMode: saved?.vizMode || "signature",
    room: "lobby",
    albumId: "",
    sleepAt: 0,
    favorites: saved?.favorites || { albums: [], tracks: [] },
    history: saved?.history || [],
    playlists: saved?.playlists || [],
    resume: saved?.resume || null,

    loadCatalog: async () => {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}catalog/albums.json`);
        if (!res.ok) throw new Error("Catalog missing");
        const data = await res.json();
        const albums = (data.albums || []) as Album[];
        const parsed = parseHash(location.hash);
        const albumId = parsed.room === "album" && albums.some((a) => a.id === parsed.albumId) ? parsed.albumId : "";
        set({
          albums,
          ready: true,
          loadError: "",
          room: albumId ? "album" : parsed.room,
          albumId,
        });
      } catch {
        set({ ready: true, loadError: get().albums.length ? "" : "The catalog did not load." });
      }
    },

    suspendForExternal: () => {
      // One listening surface at a time: remove both the MBL native stream
      // and a previously mounted Suno iframe before activating SoundCloud.
      playRequest += 1;
      stopNativeForEmbed();
      set({ embed: "", status: "idle", message: "", sleepAt: 0, analyzed: false });
    },

    go: (requestedRoom, albumId) => {
      const room = requestedRoom === "lounge" ? "desk" : requestedRoom;
      if (room === "decks") {
        // One authoritative DJ audio surface: stop/unmount the house player
        // before opening the independent Backspin performance booth.
        playRequest += 1;
        if (audio) {
          audio.pause();
          audio.removeAttribute("src");
          audio.load();
        }
        stopNativeForEmbed();
        set({ embed: "", status: "idle", message: "", queue: [], cursor: 0, sleepAt: 0, analyzed: false });
      }
      const id = albumId || (room === "album" ? get().albumId : "");
      set({ room, albumId: room === "album" ? id : "" });
      const next = room === "album" && id ? `#/album/${id}` : `#/${room}`;
      const keepTrack = room === "album" && id && location.hash.startsWith(`#/album/${id}/`);
      if (location.hash !== next && !keepTrack) location.hash = next;
      const album = get().albums.find((a) => a.id === id);
      document.title = room === "album" && album ? `${album.title} · MoreBounceLabs` : room === "lobby" ? "MoreBounceLabs" : `MoreBounceLabs · ${room}`;
    },

    nativeStation: false,

    startNativeStation: (items, loop) => {
      const { albums } = get();
      const queue = validQueue(items, albums);
      if (!queue.length || queue.length !== items.length || queue.some((item) =>
        houseAudioSource(albums.find((a) => a.id === item.albumId)?.tracks[item.index]).kind !== "native")) return false;
      set({ queue, cursor: 0, embed: "", shuffle: false, repeat: loop ? "all" : "off", nativeStation: true });
      void startCurrent(get, set);
      return true;
    },

    playAlbum: (albumId, start = 0, shuffled = false) => {
      const album = get().albums.find((a) => a.id === albumId);
      if (!album?.tracks.length) return;
      let items = album.tracks.map((_, index) => ({ albumId, index }));
      if (shuffled) items = shuffleIds(items);
      const cursor = shuffled ? 0 : Math.min(start, items.length - 1);
      set({ queue: items, cursor, embed: "", nativeStation: false });
      void startCurrent(get, set);
    },

    playStation: (items) => {
      if (!items.length) return;
      set({ queue: shuffleIds(items), cursor: 0, embed: "", nativeStation: false });
      void startCurrent(get, set);
    },

    playQueue: (items) => {
      const queue = validQueue(items, get().albums);
      if (!queue.length) return;
      set({ queue: get().shuffle ? shuffleIds(queue) : queue, cursor: 0, embed: "", nativeStation: false });
      void startCurrent(get, set);
    },

    queueTrack: (item, playNext = false) => {
      if (!validQueue([item], get().albums).length) return;
      const { queue, cursor } = get();
      const at = playNext && queue.length ? cursor + 1 : queue.length;
      set({ queue: [...queue.slice(0, at), item, ...queue.slice(at)], message: playNext ? "Queued to play next." : "Track added to queue." });
      if (ownsNative(nativeOwner) && nativeOwner.started && !nativeOwner.finished) savePosition(get());
    },

    queueAlbum: (albumId) => {
      const album = get().albums.find((a) => a.id === albumId);
      if (!album?.tracks.length) return;
      const items = album.tracks.map((_, index) => ({ albumId, index }));
      set({ queue: [...get().queue, ...items], message: "Album added to queue." });
      if (ownsNative(nativeOwner) && nativeOwner.started && !nativeOwner.finished) savePosition(get());
    },

    toggle: () => {
      if (get().embed || !audio) return;
      if (!get().queue.length) {
        const first = get().albums[0];
        if (first) get().playAlbum(first.id, 0);
        return;
      }
      const owner = nativeOwner;
      if (!ownsNative(owner, false) || owner.finished) {
        void startCurrent(get, set);
      } else if (audio.paused) {
        void audio.play().catch((error: unknown) => {
          if (ownsNative(owner, false)) playbackUnavailable(get, set, error);
        });
      } else if (get().status === "loading" && !owner.started) {
        playRequest += 1;
        stopNativeForEmbed();
        set({ status: "paused", message: "Playback stopped. Press Play to try again." });
      } else audio.pause();
    },

    next: () => {
      const { queue, cursor, repeat } = get();
      if (!queue.length || (cursor + 1 >= queue.length && repeat !== "all")) return;
      set({ cursor: (cursor + 1) % queue.length, embed: "" });
      void startCurrent(get, set);
    },

    prev: () => {
      if (!get().embed && audio && audio.currentTime > 3) {
        audio.currentTime = 0;
        return;
      }
      const cursor = Math.max(0, get().cursor - 1);
      set({ cursor, embed: "" });
      void startCurrent(get, set);
    },
    jump: (i: number) => {
      if (i < 0 || i >= get().queue.length) return;
      set({ cursor: i, embed: "" });
      void startCurrent(get, set);
    },

    seek: (sec) => {
      if (!get().embed && audio && Number.isFinite(sec)) audio.currentTime = sec;
    },
    setVolume: (n) => {
      const volume = Math.min(1, Math.max(0, n));
      if (audio) audio.volume = get().muted ? 0 : volume;
      set({ volume });
    },
    setMuted: (v) => {
      if (audio) audio.volume = v ? 0 : get().volume;
      set({ muted: v });
    },
    setRate: (n) => {
      if (audio) audio.playbackRate = n;
      set({ rate: n });
      writePersonal({ rate: n });
    },
    setRepeat: () => {
      const order = ["off", "all", "one"] as const;
      const repeat = order[(order.indexOf(get().repeat) + 1) % order.length];
      set({ repeat });
    },
    setShuffle: () => {
      const { queue, cursor, shuffle } = get();
      set({ shuffle: !shuffle, queue: shuffle ? queue : [...queue.slice(0, cursor + 1), ...shuffleIds(queue.slice(cursor + 1))] });
      if (ownsNative(nativeOwner) && nativeOwner.started && !nativeOwner.finished) savePosition(get());
    },
    setViz: (vizMode) => {
      set({ vizMode });
      writePersonal({ vizMode });
    },
    moveQueue: (from, dir) => {
      const { queue, cursor } = get();
      const result = reorderQueue(queue, cursor, from, dir);
      if (result.queue !== queue) {
        set(result);
        if (ownsNative(nativeOwner) && nativeOwner.started && !nativeOwner.finished) savePosition(get());
      }
    },
    toggleFavAlbum: (id) => {
      const albums = new Set(get().favorites.albums);
      if (albums.has(id)) albums.delete(id);
      else albums.add(id);
      const favorites = { ...get().favorites, albums: [...albums] };
      set({ favorites });
      writePersonal({ favorites });
    },
    toggleFavTrack: (albumId, index) => {
      const key = `${albumId}:${index}`;
      const tracks = new Set(get().favorites.tracks);
      if (tracks.has(key)) tracks.delete(key);
      else tracks.add(key);
      const favorites = { ...get().favorites, tracks: [...tracks] };
      set({ favorites });
      writePersonal({ favorites });
    },
    savePlaylist: (name, items) => {
      const playlists = [
        { id: `${Date.now()}`, name: name || "Untitled", items: (items ?? get().queue).slice() },
        ...get().playlists,
      ].slice(0, 20);
      set({ playlists });
      writePersonal({ playlists });
    },
    armSleep: (minutes) => {
      if (get().embed) return; // An iframe cannot be paused by our sleep timer.
      set({ sleepAt: minutes ? Date.now() + minutes * 60000 : 0 });
    },
    resumeSaved: () => {
      const saved = readPersonal().resume;
      if (!saved || !validQueue([saved], get().albums).length) return;
      const restored = validQueue(saved.queue, get().albums);
      const cursor = Number.isInteger(saved.cursor) ? saved.cursor! : -1;
      const pinned = restored[cursor];
      const matches = Array.isArray(saved.queue) && restored.length === saved.queue.length &&
        pinned?.albumId === saved.albumId && pinned.index === saved.index;
      set({ queue: matches ? restored : [{ albumId: saved.albumId, index: saved.index }], cursor: matches ? cursor : 0, nativeStation: saved.nativeStation === true });
      void startCurrent(get, set, saved.position);
    },
  };
});

function confirmStart(
  owner: NativeOwner, get: () => EngineState, set: (partial: Partial<EngineState>) => void,
) {
  if (owner.started) return;
  owner.started = true;
  owner.savedAt = Date.now();
  const { item, track, album } = currentTrack(get());
  if (!item || !track) return;
  const position = owner.position;
  if (typeof position === "number" && Number.isFinite(position) && position > 0 && position < audio.duration) {
    audio.currentTime = position;
  }
  const history = [item, ...get().history.filter((h) => !(h.albumId === item.albumId && h.index === item.index))].slice(0, 30);
  set({ history, analyzed: owner.analysis });
  writePersonal({ history });
  savePosition(get());
  if ("mediaSession" in navigator) {
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: album?.artist || "Mikey More Bounce",
        album: album?.title || "",
        artwork: album?.cover ? [{ src: album.cover }] : [],
      });
      navigator.mediaSession.setActionHandler("play", () => { if (audio.paused) get().toggle(); });
      navigator.mediaSession.setActionHandler("pause", () => audio.pause());
      navigator.mediaSession.setActionHandler("nexttrack", () => get().next());
      navigator.mediaSession.setActionHandler("previoustrack", () => get().prev());
    } catch {
      // Lock-screen controls are optional.
    }
  }
}

function playbackUnavailable(
  get: () => EngineState,
  set: (partial: Partial<EngineState>) => void,
  error?: unknown,
) {
  if (error instanceof DOMException && error.name === "NotAllowedError") {
    set({ status: "paused", message: "Browser blocked playback. Press Play to continue." });
    return;
  }
  const { track } = currentTrack(get());
  const fallback = get().nativeStation ? "" : sunoEmbedSource(track?.sunoId).url;
  stopNativeForEmbed();
  set(fallback
    ? { status: "embedded", embed: fallback, message: "Native playback was unavailable. Press Play in Suno.", analyzed: false, sleepAt: 0 }
    : { status: "error", embed: "", message: "This track could not load. Press Play to retry, or Next.", analyzed: false });
}

async function startCurrent(
  get: () => EngineState,
  set: (partial: Partial<EngineState>) => void,
  position?: number,
) {
  const { queue, cursor, albums, volume, muted, rate } = get();
  const item = queue[cursor];
  const album = albums.find((a) => a.id === item?.albumId);
  const track = album?.tracks[item?.index ?? -1];
  if (!track || !audio) return;
  const request = ++playRequest;
  stopNativeForEmbed();
  const source = houseAudioSource(track);
  if (get().nativeStation && source.kind !== "native") {
    set({ status: "error", embed: "", message: "This station requires native audio. Choose another track.", analyzed: false });
    return;
  }
  if (source.kind === "embed") {
    set({
      status: "embedded",
      embed: source.url,
      message: "Use the Play and seek controls inside the official Suno player.",
      analyzed: false,
      sleepAt: 0,
    });
    return;
  }
  if (source.kind === "none") {
    set({ status: "error", embed: "", message: "No supported playback source for this song.", analyzed: false });
    return;
  }
  set({ status: "loading", message: "", embed: "", analyzed: false });
  audio.volume = muted ? 0 : volume;
  audio.playbackRate = rate;
  const owner: NativeOwner = { request, url: source.url, started: false, finished: false, savedAt: 0, position, analysis: source.capabilities.analysis === "browser-dependent" };
  nativeOwner = owner;
  if (!attachNativeAudio(audio, source)) {
    nativeOwner = null;
    set({ status: "error", message: "This source cannot use the native player." });
    return;
  }
  try {
    await audio.play();
  } catch (error) {
    if (ownsNative(owner, false)) playbackUnavailable(get, set, error);
  }
}

export function currentTrack(state: EngineState) {
  const item = state.queue[state.cursor];
  const album = state.albums.find((a) => a.id === item?.albumId);
  const track = album?.tracks[item?.index ?? -1];
  return { item, album, track };
}
