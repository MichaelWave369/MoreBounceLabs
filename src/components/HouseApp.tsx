import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Disc3,
  Heart,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { fmt, parseHash, runtime, safeEmbed, sharedTrackIndex } from "../../scripts/house-logic.mjs";
import { currentTrack, getAudio, useHouse, type Album } from "@/lib/engine";
import { FieldDesk } from "@/components/FieldDesk";
import { WritersRoom } from "@/components/WritersRoom";
import { NativeAudioScope } from "@/components/NativeAudioScope";
import { InfinityLensStage } from "@/components/InfinityLensStage";
import { BackspinDecks } from "@/components/BackspinDecks";
import { SoundCloudShelf } from "@/components/SoundCloudShelf";
import { MusicTimeline } from "@/components/MusicTimeline";
import { RadioConsole } from "@/components/RadioConsole";
import { UpdateAlbums } from "@/components/UpdateAlbums";
import { installReadOnlyMixApi } from "@/lib/mixAgentApi";
import { chooseSpotlightIndex, spotlightNextIndex } from "../../scripts/lobby-spotlight.mjs";

const ROOMS = [
  ["lobby", "Lobby"],
  ["vault", "Vault"],
  ["timeline", "Timeline"],
  ["lab", "Lab"],
  ["radio", "Radio"],
  ["decks", "Decks"],
  ["desk", "Desk"],
  ["writers", "Writers"],
] as const;

export function HouseApp() {
  const house = useHouse();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"listed" | "title" | "tracks">("listed");
  const [layout, setLayout] = useState<"grid" | "list" | "bin">("grid");
  const [spot, setSpot] = useState(0);
  const [heroIndex, setHeroIndex] = useState(-1);
  const [reduced, setReduced] = useState(false);
  const [copied, setCopied] = useState("");
  const [egg, setEgg] = useState(0);
  const [sharedTrack, setSharedTrack] = useState("");
  const [selectedSoundCloud, setSelectedSoundCloud] = useState<string | null>(null);
  const [scopeActive, setScopeActive] = useState(false);
  const scopeActiveRef = useRef(false);
  const onScopeActive = useCallback((active: boolean) => { scopeActiveRef.current = active; setScopeActive(active); }, []);
  const [localRadioActive, setLocalRadioActive] = useState(false);
  const localRadioActiveRef = useRef(false);
  const onLocalRadioState = (active: boolean) => { localRadioActiveRef.current = active; setLocalRadioActive(active); };

  useEffect(() => {
    void house.loadCatalog();
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(media.matches);
    const onHash = () => {
      const parsed = parseHash(location.hash);
      setSharedTrack(parsed.room === "album" ? parsed.track : "");
      if (parsed.room === "album" && parsed.albumId) house.go("album", parsed.albumId);
      else if (parsed.room !== "album") house.go(parsed.room);
    };
    window.addEventListener("hashchange", onHash);
    onHash();
    const keys = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.matches("input, textarea, select") || target.closest("[aria-label='Native audio scope']")) return;
      if (useHouse.getState().room === "lab" && scopeActiveRef.current) return;
      if (useHouse.getState().room === "decks") return; // Backspin owns booth keyboard shortcuts and audio.
      if (useHouse.getState().room === "radio" && localRadioActiveRef.current) return; // Local radio owns playback.
      if (useHouse.getState().room === "writers") return; // Dojo controls its own practice audio; avoid accidental house playback.
      if (e.code === "Space") {
        e.preventDefault();
        house.toggle();
      }
      if (e.key === "ArrowRight") house.seek((getAudio()?.currentTime || 0) + 5);
      if (e.key === "ArrowLeft") house.seek(Math.max(0, (getAudio()?.currentTime || 0) - 5));
    };
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("keydown", keys);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => installReadOnlyMixApi(house.albums), [house.albums]);

  useEffect(() => {
    if (house.room !== "lobby" || !house.albums.length) return;
    let previousId = "";
    try { previousId = localStorage.getItem("mbl-last-spotlight-album-v1") || ""; } catch { /* private mode */ }
    const index = chooseSpotlightIndex(house.albums, previousId);
    setHeroIndex(index);
    if (index >= 0) {
      try { localStorage.setItem("mbl-last-spotlight-album-v1", house.albums[index].id); } catch { /* private mode */ }
    }
  }, [house.room, house.albums]);

  function nextHero() {
    setHeroIndex((previous) => {
      const next = spotlightNextIndex(house.albums.length, previous);
      if (next >= 0) {
        try { localStorage.setItem("mbl-last-spotlight-album-v1", house.albums[next].id); } catch { /* private mode */ }
      }
      return next;
    });
  }

  useEffect(() => {
    if (reduced || house.room !== "lobby") return;
    const id = window.setInterval(() => setSpot((n) => n + 1), 7000);
    return () => window.clearInterval(id);
  }, [reduced, house.room]);

  useEffect(() => {
    if (house.room !== "vault") setSelectedSoundCloud(null);
  }, [house.room]);

  function selectSoundCloud(id: string | null) {
    if (id) house.suspendForExternal();
    setSelectedSoundCloud(id);
  }

  function navigateRoom(room: string, albumId?: string) {
    // Close SoundCloud in the same event that changes the room.
    setSelectedSoundCloud(null);
    house.go(room, albumId);
  }

  const albums = house.albums;
  const featured = albums[heroIndex] || albums[0];
  const spotAlbum = albums.length > 1 ? albums[(spot + Math.max(0, heroIndex) + 1) % albums.length] : undefined;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = albums.filter((a) => {
      if (!q) return true;
      const hay = [a.title, a.description, ...(a.tracks || []).map((t) => t.title)].join(" ").toLowerCase();
      return hay.includes(q);
    });
    if (sort === "title") list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "tracks") list = [...list].sort((a, b) => b.tracks.length - a.tracks.length);
    return list;
  }, [albums, query, sort]);

  const openAlbum = house.albums.find((a) => a.id === house.albumId);
  const selectedTrackIndex = openAlbum ? sharedTrackIndex(sharedTrack, openAlbum.tracks.length) : null;
  const invalidSharedTrack = sharedTrack !== "" && selectedTrackIndex === null;
  function share(album: Album, trackIndex?: number) {
    const url = `${location.origin}${location.pathname}#/album/${album.id}${trackIndex != null ? `/${trackIndex}` : ""}`;
    const text = trackIndex != null ? `${album.tracks[trackIndex]?.title} — ${album.title}` : album.title;
    if (navigator.share) {
      void navigator.share({ title: text, url }).catch(() => copy(url));
    } else copy(url);
  }

  function copy(url: string) {
    void navigator.clipboard.writeText(url).then(() => {
      setCopied("Link copied");
      window.setTimeout(() => setCopied(""), 1600);
    });
  }

  return (
    <div className={`${house.embed ? (house.room === "lab" || house.room === "desk" || house.room === "writers" ? "player-safe-embed-lab" : "player-safe-embed") : "player-safe"} min-h-screen bg-bg text-cream`}>
      <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <button
            className="text-left"
            onClick={() => {
              setEgg((n) => n + 1);
              navigateRoom("lobby");
            }}
          >
            <span className="eq mr-2" aria-hidden>
              <i />
              <i />
              <i />
            </span>
            <span className="font-display text-2xl tracking-tight">MoreBounceLabs</span>
            <span className="mt-0.5 block text-xs uppercase tracking-[0.18em] text-amber">MBL</span>
          </button>
          <nav className="flex flex-1 gap-1 overflow-x-auto" aria-label="Rooms">
            {ROOMS.map(([id, label]) => (
              <button
                key={id}
                className={`min-h-11 shrink-0 rounded-full px-3 text-sm ${house.room === id ? "bg-amber text-ink" : "text-mist"}`}
                onClick={() => navigateRoom(id)}
              >
                {label}
              </button>
            ))}
          </nav>
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (house.room === "lobby") house.go("vault");
            }}
            placeholder="Search albums and tracks"
            aria-label="Search albums and tracks"
            className="min-h-11 w-full rounded-full border border-line bg-surface px-4 text-sm sm:w-56"
          />
        </div>
      </header>

      <main className={`mx-auto px-4 py-6 ${house.room === "decks" || house.room === "radio" || house.room === "lab" || house.room === "desk" ? "max-w-[1760px]" : "max-w-6xl"}`}>
        {house.loadError && <p className="mb-4 text-heat">{house.loadError}</p>}
        {!house.ready && <p className="text-mist">Opening the house…</p>}
        {house.room === "lobby" && featured && (
          <Lobby
            featured={featured}
            spot={spotAlbum}
            onNextSpotlight={nextHero}
            albums={albums}
            onPlay={() => house.playAlbum(featured.id, 0)}
            onOpen={(id) => house.go("album", id)}
            onVault={() => house.go("vault")}
            egg={egg > 4}
          />
        )}
        {house.room === "lobby" && house.resume && house.status === "idle" && (
          <button className="mt-4 min-h-11 rounded-full bg-surface px-4" onClick={house.resumeSaved}>
            Resume the last track on this browser
          </button>
        )}
        {house.room === "vault" && (
          <Vault
            albums={filtered}
            fullCatalog={albums}
            layout={layout}
            sort={sort}
            setLayout={setLayout}
            setSort={setSort}
            onOpen={(id) => navigateRoom("album", id)}
            onPlay={(id) => { selectSoundCloud(null); house.playAlbum(id, 0); }}
            query={query}
            selectedSoundCloud={selectedSoundCloud}
            onSelectSoundCloud={selectSoundCloud}
          />
        )}
        {house.room === "timeline" && (
          <MusicTimeline
            sunoAlbums={albums}
            query={query}
            reduced={reduced}
            onOpenSuno={(id) => navigateRoom("album", id)}
            onOpenSoundCloud={(id) => {
              house.go("vault");
              selectSoundCloud(id);
            }}
          />
        )}
        {house.room === "album" && openAlbum && (
          <AlbumView
            album={openAlbum}
            selectedTrackIndex={selectedTrackIndex}
            invalidSharedTrack={invalidSharedTrack}
            fav={house.favorites.albums.includes(openAlbum.id)}
            favTracks={house.favorites.tracks}
            onPlay={(i) => house.playAlbum(openAlbum.id, i || 0)}
            onShuffle={() => house.playAlbum(openAlbum.id, 0, true)}
            onFav={() => house.toggleFavAlbum(openAlbum.id)}
            onFavTrack={(i) => house.toggleFavTrack(openAlbum.id, i)}
            onShare={(i) => share(openAlbum, i)}
            onQueue={() => house.queueAlbum(openAlbum.id)}
            onQueueTrack={(index, next) => house.queueTrack({ albumId: openAlbum.id, index }, next)}
            copied={copied}
          />
        )}
        {house.room === "lab" && <><InfinityLensStage reduced={reduced} /><NativeAudioScope reduced={reduced} onActive={onScopeActive} /></>}
        {house.room === "radio" && <RadioConsole albums={albums} onPlay={house.playStation} reduced={reduced} onLocalActiveChange={onLocalRadioState} />}
        {house.room === "decks" && <BackspinDecks />}
        {house.room === "desk" && (
          <FieldDesk
            albums={albums}
            playlists={house.playlists}
            history={house.history}
            onSave={house.savePlaylist}
            onPlay={house.playQueue}
          />
        )}
        {house.room === "writers" && <WritersRoom />}
        {house.ready && house.room === "album" && !openAlbum && <p>That album is not in the catalog.</p>}
      </main>

      {house.room !== "decks" && !(house.room === "vault" && selectedSoundCloud) && !(house.room === "radio" && localRadioActive) && !(house.room === "lab" && scopeActive) && <Player onQueue={() => navigateRoom("desk")} inLab={house.room === "lab" || house.room === "desk" || house.room === "writers"} />}
    </div>
  );
}

function Lobby({
  featured,
  spot,
  albums,
  onPlay,
  onOpen,
  onVault,
  onNextSpotlight,
  egg,
}: {
  featured: Album;
  spot?: Album;
  albums: Album[];
  onPlay: () => void;
  onOpen: (id: string) => void;
  onVault: () => void;
  onNextSpotlight: () => void;
  egg: boolean;
}) {
  return (
    <section>
      <p className="text-xs uppercase tracking-[0.22em] text-amber">Making music to make you feel good, baby.</p>
      <div className="mt-4 grid items-center gap-6 md:grid-cols-[minmax(0,280px)_1fr]">
        <button className="sleeve vinyl mx-auto w-full max-w-xs" onClick={() => onOpen(featured.id)}>
          <img key={featured.id} src={featured.cover} alt="" className="aspect-square w-full rounded-full object-cover shadow-2xl" />
        </button>
        <div>
          <p className="text-mist">Mikey More Bounce · Rotating album spotlight</p>
          <h1 className="font-display text-5xl leading-none sm:text-6xl">{featured.title}</h1>
          <p className="mt-3 max-w-lg text-mist">{featured.description || "A record from the house."}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button className="min-h-12 rounded-full bg-heat px-6 font-semibold text-cream" onClick={onPlay}>
              Play music
            </button>
            <button type="button" className="min-h-12 rounded-full border border-amber/60 px-5 text-amber" onClick={onNextSpotlight}>
              Next album spotlight ↻
            </button>
            <button className="min-h-12 rounded-full border border-line px-5" onClick={onVault}>
              Record vault
            </button>
          </div>
          {egg && <p className="mt-3 text-amber">More bounce. You found the house motto.</p>}
        </div>
      </div>
      {spot && (
        <button className="mt-8 flex w-full items-center gap-4 rounded-3xl bg-surface p-3 text-left" onClick={() => onOpen(spot.id)}>
          <img src={spot.cover} alt="" className="h-16 w-16 rounded-xl object-cover" />
          <span>
            <span className="block text-xs uppercase tracking-widest text-mist">Spotlight</span>
            <span className="font-display text-2xl">{spot.title}</span>
          </span>
        </button>
      )}
      <h2 className="mt-8 font-display text-2xl">On the shelves</h2>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {albums.slice(0, 4).map((album) => (
          <button key={album.id} className="text-left" onClick={() => onOpen(album.id)}>
            <img src={album.cover} alt="" className="aspect-square w-full rounded-2xl object-cover" />
            <span className="mt-2 block text-sm">{album.title}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function Vault({
  albums,
  fullCatalog,
  layout,
  sort,
  setLayout,
  setSort,
  onOpen,
  onPlay,
  query,
  selectedSoundCloud,
  onSelectSoundCloud,
}: {
  albums: Album[];
  fullCatalog: Album[];
  query: string;
  selectedSoundCloud: string | null;
  onSelectSoundCloud: (id: string | null) => void;
  layout: "grid" | "list" | "bin";
  sort: "listed" | "title" | "tracks";
  setLayout: (v: "grid" | "list" | "bin") => void;
  setSort: (v: "listed" | "title" | "tracks") => void;
  onOpen: (id: string) => void;
  onPlay: (id: string) => void;
}) {
  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl">Record vault</h1>
          <UpdateAlbums albums={fullCatalog} />
        </div>
        <div className="flex flex-wrap gap-2">
          <select className="min-h-11 rounded-full bg-surface px-3" value={sort} aria-label="Sort albums" onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="listed">As listed</option>
            <option value="title">Title</option>
            <option value="tracks">Track count</option>
          </select>
          {(["grid", "list", "bin"] as const).map((mode) => (
            <button key={mode} className={`min-h-11 rounded-full px-3 capitalize ${layout === mode ? "bg-amber text-ink" : "bg-surface"}`} onClick={() => setLayout(mode)}>
              {mode === "bin" ? "Record bin" : mode}
            </button>
          ))}
        </div>
      </div>
      <h2 className="mt-8 font-display text-2xl">Suno releases</h2>
      <p className="mt-2 text-sm text-mist">{fullCatalog.length} official Suno albums, newest additions listed first when using As listed. The SoundCloud archives are below.</p>
      {albums.length === 0 && <p className="mt-6 text-mist">No Suno records match that search.</p>}
      {albums.length > 0 && layout === "bin" ? (
        <div className="bin mt-5 flex gap-4 overflow-x-auto pb-4">
          {albums.map((album) => (
            <button key={album.id} className="sleeve w-44 shrink-0 text-left" onClick={() => onOpen(album.id)}>
              <img src={album.cover} alt="" className="aspect-square w-full rounded-xl object-cover" />
              <span className="mt-2 block text-sm">{album.title}</span>
            </button>
          ))}
        </div>
      ) : layout === "list" ? (
        <ul className="mt-4 divide-y divide-line">
          {albums.map((album) => (
            <li key={album.id} className="flex items-center gap-3 py-2">
              <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => onOpen(album.id)}>
                <img src={album.cover} alt="" className="h-12 w-12 rounded-lg object-cover" />
                <span className="min-w-0">
                  <span className="block truncate">{album.title}</span>
                  <span className="text-sm text-mist">{album.tracks.length} tracks</span>
                </span>
              </button>
              <button className="min-h-11 min-w-11" aria-label={`Play ${album.title}`} onClick={() => onPlay(album.id)}>
                <Play />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {albums.map((album) => (
            <button key={album.id} className="sleeve text-left" onClick={() => onOpen(album.id)}>
              <img src={album.cover} alt="" className="aspect-square w-full rounded-2xl object-cover" />
              <span className="mt-2 block font-medium">{album.title}</span>
              <span className="text-sm text-mist">
                {album.type} · {album.tracks.length} tracks
              </span>
            </button>
          ))}
        </div>
      )}
      <SoundCloudShelf query={query} selectedId={selectedSoundCloud} onSelect={onSelectSoundCloud} />
    </section>
  );
}

function AlbumView({
  album,
  selectedTrackIndex,
  invalidSharedTrack,
  fav,
  favTracks,
  onPlay,
  onShuffle,
  onFav,
  onFavTrack,
  onShare,
  onQueue,
  onQueueTrack,
  copied,
}: {
  album: Album;
  selectedTrackIndex: number | null;
  invalidSharedTrack: boolean;
  fav: boolean;
  favTracks: string[];
  onPlay: (i?: number) => void;
  onShuffle: () => void;
  onFav: () => void;
  onFavTrack: (i: number) => void;
  onShare: (i?: number) => void;
  onQueue: () => void;
  onQueueTrack: (index: number, next: boolean) => void;
  copied: string;
}) {
  const seconds = runtime(album.tracks);
  return (
    <section className="grid gap-6 md:grid-cols-[280px_1fr]">
      <img src={album.cover} alt="" className="aspect-square w-full rounded-3xl object-cover" />
      <div>
        <p className="text-amber">
          {album.type} · {album.year} · {album.artist}
        </p>
        <h1 className="font-display text-5xl leading-none">{album.title}</h1>
        <p className="mt-3 max-w-xl text-mist">{album.description}</p>
        <p className="mt-2 text-sm text-mist">
          {album.tracks.length} tracks
          {seconds ? ` · ${fmt(seconds)}` : ""}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="min-h-11 rounded-full bg-heat px-4" onClick={() => onPlay(0)}>
            Play album
          </button>
          <button className="min-h-11 rounded-full bg-surface px-4" onClick={onShuffle}>
            Shuffle album
          </button>
          <button className="min-h-11 rounded-full bg-surface px-4" onClick={onQueue}>
            Add to queue
          </button>
          <button className="min-h-11 rounded-full bg-surface px-4" onClick={onFav}>
            {fav ? "Favorited" : "Favorite"}
          </button>
          <button className="min-h-11 rounded-full bg-surface px-4" onClick={() => onShare()}>
            Share
          </button>
          {album.suno && (
            <a className="inline-flex min-h-11 items-center rounded-full border border-line px-4" href={album.suno} target="_blank" rel="noreferrer">
              On Suno
            </a>
          )}
        </div>
        {copied && <p className="mt-2 text-sm text-amber">{copied}</p>}
        {selectedTrackIndex !== null && (
          <div role="status" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber/60 bg-raised p-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wider text-amber">Shared song · Track {selectedTrackIndex + 1}</p>
              <p className="font-display text-xl">{album.tracks[selectedTrackIndex]?.title}</p>
              <p className="mt-1 text-sm text-mist">Ready to play when you are. Your browser won't start music without your tap.</p>
            </div>
            <button className="min-h-11 rounded-full bg-heat px-5 font-semibold" onClick={() => onPlay(selectedTrackIndex)}>
              Play this song
            </button>
          </div>
        )}
        {invalidSharedTrack && (
          <p role="status" className="mt-5 rounded-2xl border border-line bg-surface p-3 text-sm text-mist">
            That song link doesn't match a track on this album. You can still play the album below.
          </p>
        )}
        <ol className="mt-6 divide-y divide-line">
          {album.tracks.map((track, i) => (
            <li
              key={`${track.sunoId}-${i}`}
              aria-current={selectedTrackIndex === i ? "location" : undefined}
              className={`flex flex-wrap items-center gap-2 py-1 ${selectedTrackIndex === i ? "rounded-xl border border-amber/60 bg-raised px-2" : ""}`}
            >
              <button className="min-h-11 flex-1 text-left" onClick={() => onPlay(i)}>
                <span className="mr-3 text-mist">{String(i + 1).padStart(2, "0")}</span>
                {track.title}
                <span className="ml-2 text-sm text-mist">{track.duration ? fmt(track.duration) : ""}</span>
              </button>
              <button className="min-h-11 px-1 text-sm text-mist" aria-label={`Play next: ${track.title}`} onClick={() => onQueueTrack(i, true)}>
                Play next
              </button>
              <button className="min-h-11 px-1 text-sm text-mist" aria-label={`Add to queue: ${track.title}`} onClick={() => onQueueTrack(i, false)}>
                Add
              </button>
              <button className="min-h-11 min-w-11" aria-label="Favorite track" onClick={() => onFavTrack(i)}>
                <Heart className={favTracks.includes(`${album.id}:${i}`) ? "fill-heat text-heat" : ""} />
              </button>
              <button className="min-h-11 text-sm text-mist" onClick={() => onShare(i)}>
                Link
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Player({ onQueue, inLab }: { onQueue: () => void; inLab: boolean }) {
  const house = useHouse();
  const { album, track } = currentTrack(house);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => {
      const el = getAudio();
      setTime(el?.currentTime || 0);
      setDur(el && Number.isFinite(el.duration) ? el.duration : track?.duration || 0);
    }, 400);
    return () => window.clearInterval(id);
  }, [track?.title, track?.duration, track?.sunoId]);
  const speeds = [0.75, 1, 1.25, 1.5];
  if (house.embed) {
    return (
      <footer className={`${inLab ? "relative mt-4 rounded-2xl" : "fixed inset-x-0 bottom-0"} z-30 border-t border-amber/40 bg-surface px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-2xl`} aria-label="Official Suno music player">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-center gap-3">
            {album?.cover && <img src={album.cover} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber">Official Suno player</p>
              <p className="truncate font-semibold">{track?.title || "Selected song"}</p>
              <p className="truncate text-xs text-mist">{album?.title || "MoreBounceLabs"}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {inLab && <span className="text-xs text-amber">Suno player placed below the workspace to keep your controls unobstructed.</span>}
              <button
                className="min-h-11 rounded-full border border-line px-3 text-xs disabled:cursor-not-allowed disabled:opacity-40"
                disabled={house.cursor <= 0}
                onClick={house.prev}
                aria-label="Select previous song"
              >
                Previous song
              </button>
              <button
                className="min-h-11 rounded-full border border-line px-3 text-xs disabled:cursor-not-allowed disabled:opacity-40"
                disabled={house.cursor >= house.queue.length - 1}
                onClick={house.next}
                aria-label="Select next song"
              >
                Next song
              </button>
              <button className="min-h-11 rounded-full bg-amber px-3 text-xs font-semibold text-ink" onClick={onQueue}>
                View queue
              </button>
            </div>
          </div>
          <iframe
            key={house.embed}
            title={`Official Suno player for ${track?.title || "selected song"}`}
            src={house.embed}
            allow="autoplay; encrypted-media; fullscreen"
            loading="eager"
            referrerPolicy="strict-origin-when-cross-origin"
            className="mt-2 h-28 w-full rounded-xl border border-line bg-bg"
          />
          <p className="mt-1 text-xs text-mist">
            Suno owns playback inside this official widget; the MBL transport cannot observe play/pause or detect a song ending. Choose Next song above to load another widget, then press Play in Suno. Automatic cross-song playback is not guaranteed.
          </p>
        </div>
      </footer>
    );
  }
  return (
    <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur">
      <div className="mx-auto grid max-w-6xl items-center gap-2 md:grid-cols-[1.2fr_1.4fr_auto]">
        <button className="flex min-w-0 items-center gap-3 text-left" onClick={onQueue} aria-label="Open queue in Desk">
          {album?.cover ? <img src={album.cover} alt="" className="h-12 w-12 rounded-lg object-cover" /> : <Disc3 />}
          <span className="min-w-0">
            <span className="block truncate">{track?.title || "Nothing playing"}</span>
            <span className="block truncate text-sm text-mist">{album?.title || "MoreBounceLabs"}</span>
          </span>
        </button>
        <div>
          <div className="flex items-center justify-center gap-1">
            <button className="min-h-11 min-w-11" aria-label="Shuffle" onClick={house.setShuffle}>
              <Shuffle className={house.shuffle ? "text-amber" : ""} />
            </button>
            <button className="min-h-11 min-w-11" aria-label="Previous" onClick={house.prev}>
              <SkipBack />
            </button>
            <button className="min-h-12 min-w-12 rounded-full bg-cream text-ink" aria-label={house.status === "playing" ? "Pause" : "Play"} onClick={house.toggle}>
              {house.status === "playing" ? <Pause className="mx-auto" /> : <Play className="mx-auto" />}
            </button>
            <button className="min-h-11 min-w-11" aria-label="Next" onClick={house.next}>
              <SkipForward />
            </button>
            <button className="min-h-11 min-w-11 text-xs" aria-label={`Repeat ${house.repeat}`} onClick={house.setRepeat}>
              <Repeat className={house.repeat === "off" ? "" : "text-amber"} />
              <span className="block text-[10px] uppercase">{house.repeat}</span>
            </button>
          </div>
          <input
            className="w-full"
            type="range"
            min={0}
            max={dur || 0}
            step={0.1}
            value={Math.min(time, dur || 0)}
            aria-label="Seek"
            onChange={(e) => house.seek(Number(e.target.value))}
          />
          <div className="flex justify-between text-xs text-mist">
            <span>{fmt(time)}</span>
            <span>{house.message || house.status}</span>
            <span>{fmt(dur)}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button className="min-h-11 min-w-11" aria-label={house.muted ? "Unmute" : "Mute"} onClick={() => house.setMuted(!house.muted)}>
            {house.muted ? <VolumeX /> : <Volume2 />}
          </button>
          <input className="hidden w-24 sm:block" type="range" min={0} max={1} step={0.01} value={house.volume} aria-label="Volume" onChange={(e) => house.setVolume(Number(e.target.value))} />
          <button
            className="min-h-11 min-w-11 text-sm"
            aria-label="Playback speed"
            onClick={() => {
              const i = speeds.indexOf(house.rate);
              house.setRate(speeds[(i + 1) % speeds.length] || 1);
            }}
          >
            {house.rate}×
          </button>
          <button className="min-h-11" aria-label="Open queue in Desk" onClick={onQueue}>
            <ListMusic />
          </button>
        </div>
      </div>
    </footer>
  );
}
