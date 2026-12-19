import { playbackSource, safeEmbed } from "../../scripts/house-logic.mjs";
import { acceptableRadioFile } from "../../scripts/radio-local.mjs";

/** @typedef {"unavailable" | "transport" | "provider" | "widget-ready" | "browser-dependent"} Support */
/** @typedef {{playPause:Support,seek:Support,duration:Support,volume:Support,completion:Support,analysis:Support,autoAdvance:Support,background:Support}} Capabilities */
/** @typedef {"suno-embed" | "soundcloud-widget" | "artist-hosted" | "legacy-native" | "local-file" | "suno-stream" | "none"} Provider */
/** @typedef {{kind:"embed"|"native"|"none", provider:Provider, url:string, capabilities:Readonly<Capabilities>}} AudioSource */

/** @type {Readonly<Capabilities>} */
const unavailable = Object.freeze({
  playPause: "unavailable", seek: "unavailable", duration: "unavailable",
  volume: "unavailable", completion: "unavailable", analysis: "unavailable",
  autoAdvance: "unavailable", background: "unavailable",
});
/** @type {Readonly<Capabilities>} */
const embedded = Object.freeze({
  ...unavailable, playPause: "provider", seek: "provider", duration: "provider",
  volume: "provider", background: "browser-dependent",
});
/** @type {Readonly<Capabilities>} */
const native = Object.freeze({
  ...unavailable, playPause: "transport", seek: "transport", duration: "transport",
  volume: "transport", completion: "transport", autoAdvance: "transport",
  background: "browser-dependent",
});
/** @type {Readonly<Capabilities>} */
const houseNative = Object.freeze({ ...native, analysis: "browser-dependent" });
/** @type {Readonly<Capabilities>} */
const widget = Object.freeze({ ...embedded, completion: "widget-ready", autoAdvance: "widget-ready" });

/** @param {AudioSource["kind"]} kind @param {Provider} provider @param {string} url @param {Readonly<Capabilities>} capabilities @returns {Readonly<AudioSource>} */
function source(kind, provider, url, capabilities) {
  return Object.freeze({ kind, provider, url, capabilities });
}

/**
 * Only exact, separately reviewed artist URLs belong in this code-owned list.
 * Empty in R03: no new public media, no catalog/connector self-approval.
 * @type {readonly string[]}
 */
const reviewedArtistUrls = Object.freeze([]);

/** @param {string | undefined} id */
export function sunoEmbedSource(id) {
  const url = safeEmbed(id);
  return url ? source("embed", "suno-embed", url, embedded) : source("none", "none", "", unavailable);
}

/** No streaming contract qualified for this site. No URL or credentials accepted. */
export function sunoStreamSource() {
  return source("none", "suno-stream", "", unavailable);
}

/**
 * Called only for the checked-in house catalog. Legacy HTTPS behavior is not
 * proof of provenance or a path for private metadata into the player.
 * @param {readonly string[]} reviewedUrls Trusted application configuration only.
 */
export function createHouseAudioAdapter(reviewedUrls) {
  const approved = new Set(reviewedUrls);
  /** @param {{src?:string,sunoId?:string} | undefined} track */
  return function select(track) {
    const candidate = playbackSource(track);
    if (candidate.kind === "embed") return sunoEmbedSource(track?.sunoId);
    if (candidate.kind === "native") {
      const url = new URL(candidate.url);
      if (!url.username && !url.password) {
        return source("native", (!url.search && !url.hash && approved.has(candidate.url)) ? "artist-hosted" : "legacy-native",
          candidate.url, houseNative);
      }
    }
    return sunoEmbedSource(track?.sunoId);
  };
}

export const houseAudioSource = createHouseAudioAdapter(reviewedArtistUrls);

/**
 * Receives the official URL from the existing SoundCloud allowlisted builder.
 * READY advertises widget event support, not verified browser autoplay.
 * @param {string} url @param {boolean} [ready]
 */
export function soundCloudAudioSource(url, ready = false) {
  try {
    const locator = new URL(url);
    const playlist = new URL(locator.searchParams.get("url") ?? "");
    if (locator.origin === "https://w.soundcloud.com" && locator.pathname === "/player/" &&
        !locator.username && !locator.password &&
        playlist.origin === "https://soundcloud.com" && !playlist.username && !playlist.password &&
        !playlist.search && !playlist.hash &&
        /^\/microneesia\/sets\/[^/]+$/.test(playlist.pathname)) {
      return source("embed", "soundcloud-widget", url, ready ? widget : embedded);
    }
  } catch {
    // A missing or invalid locator does not create a player.
  }
  return source("none", "none", "", unavailable);
}

/**
 * A local source is minted only from a selected File. Its owner must detach the
 * element before disposing it. No blob URL is accepted from catalog metadata.
 * @param {File} file
 * @param {Pick<typeof URL, "createObjectURL"|"revokeObjectURL">} [urls]
 */
export function createLocalAudioSource(file, urls = URL) {
  if (typeof File === "undefined" || !(file instanceof File) || !acceptableRadioFile(file)) return null;
  const url = urls.createObjectURL(file);
  let live = true;
  return Object.freeze({
    ...source("native", "local-file", url, native),
    get released() { return !live; },
    dispose() {
      if (!live) return;
      live = false;
      urls.revokeObjectURL(url);
    },
  });
}

/**
 * Both existing native transports use a qualified descriptor. The owning
 * player still handles play, user gesture, errors, and real media events.
 * @param {HTMLAudioElement} audio
 * @param {Readonly<AudioSource> & {released?:boolean}} selected
 */
export function attachNativeAudio(audio, selected) {
  if (selected.kind !== "native" || selected.capabilities.playPause !== "transport" || selected.released) return false;
  audio.src = selected.url;
  return true;
}
