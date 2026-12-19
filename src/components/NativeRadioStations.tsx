import { useMemo, useState } from "react";
import { useHouse } from "@/lib/engine";
import { buildNativeStation, radioGenres } from "@/lib/radio-stations.mjs";
import { shuffleIds } from "../../scripts/house-logic.mjs";

type Selection = Parameters<typeof buildNativeStation>[1];
type Row = ReturnType<typeof buildNativeStation>[number];
const button = "min-h-11 rounded-lg border border-line px-3 text-sm disabled:opacity-50";

export function NativeRadioStations({ curated, stopLocal }: {
  curated: { albumId: string; index: number }[];
  stopLocal: () => void;
}) {
  const house = useHouse();
  const [kind, setKind] = useState<Selection["kind"]>("album");
  const [choice, setChoice] = useState("");
  const [draft, setDraft] = useState<Row[] | null>(null);
  const [loop, setLoop] = useState(false);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const genres = useMemo(() => radioGenres(house.albums), [house.albums]);
  const choices = kind === "album" ? house.albums.map((album) => ({ value: album.id, label: album.title }))
    : kind === "genre" ? genres.map((genre) => ({ value: genre, label: genre }))
    : kind === "saved" ? house.playlists.map((list) => ({ value: list.id, label: list.name }))
    : [];
  const selected = choices.some((item) => item.value === choice) ? choice : choices[0]?.value;
  const candidate = buildNativeStation(house.albums, { kind, value: selected }, {
    curated,
    saved: house.playlists.find((p) => p.id === selected)?.items,
    favoriteAlbums: house.favorites.albums, favoriteTracks: house.favorites.tracks,
  });
  const rows = draft ?? candidate;
  const setSelection = (value: string) => { setChoice(value); setDraft(null); setMessage(""); };

  const edit = (index: number, direction: -1 | 0 | 1) => {
    const next = [...rows];
    if (direction === 0) next.splice(index, 1);
    else [next[index], next[index + direction]] = [next[index + direction], next[index]];
    setDraft(next);
  };

  function start() {
    if (!rows.length) return;
    // Resolve the untouched catalog entries again, before changing player ownership.
    const checked = buildNativeStation(house.albums, { kind: "saved" }, { saved: rows });
    if (checked.length !== rows.length) { setMessage("This preview is stale. Reset the preview and try again."); return; }
    stopLocal();
    const items = (kind === "shuffle" && draft === null ? shuffleIds(checked) : checked)
      .map(({ albumId, index }) => ({ albumId, index }));
    setMessage(house.startNativeStation(items, loop) ? "Station sent to the house player." : "The station could not start.");
  }

  return (
    <section aria-label="Continuous native stations" className="mt-5 rounded-2xl border border-amber/40 bg-surface p-4">
      <h2 className="font-display text-2xl">Continuous stations</h2>
      <p className="mt-1 text-sm text-mist">One Play for native audio. Suno embeds stay on the curated dial above. Suno playlist sync is unavailable; this room doesn’t contact your account.</p>
      <div className="mt-3 flex flex-wrap gap-3">
        <label className="text-sm">Station source
          <select className="ml-2 min-h-11 max-w-56 rounded-lg bg-bg px-2" value={kind} onChange={(event) => {
            setKind(event.target.value as Selection["kind"]); setSelection("");
          }}>
            <option value="album">Album</option><option value="curated">Current curated station</option>
            <option value="genre">Verified genre tags</option><option value="shuffle">Shuffle eligible catalog</option>
            <option value="favorites">Favorites</option><option value="recent">Recently added</option>
            <option value="saved">My stations and playlists</option>
          </select>
        </label>
        {!!choices.length && <label className="text-sm">Choose station
          <select className="ml-2 min-h-11 max-w-56 rounded-lg bg-bg px-2" value={selected} onChange={(event) => setSelection(event.target.value)}>
            {choices.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>}
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={loop} onChange={(event) => setLoop(event.target.checked)} /> Loop station</label>
        <button className={button} disabled={!rows.length} onClick={start}>Play continuous station</button>
      </div>
      <p className="mt-2 text-xs text-mist">{rows.length} native candidates in this preview. {kind === "shuffle" && draft === null ? "Play shuffles the preview; use Shuffle preview to see an exact order." : ""}</p>
      {!rows.length && <p className="mt-1 text-sm text-mist">No matching native tracks. Try the local-file radio below. Genres and added dates aren’t guessed from song names.</p>}
      {rows.length > 0 && <ol aria-label="Station queue preview" className="mt-2 max-h-64 divide-y divide-line overflow-auto">
        {rows.map((row, i) => <li key={JSON.stringify([row.albumId, row.index])} className="flex flex-wrap items-center gap-2 py-1">
          <span className="min-w-32 flex-1 break-words text-sm">{i + 1}. {row.title} <small>· {row.albumTitle}</small></span>
          <button className={button} disabled={i === 0} aria-label={`Move station track ${i + 1} earlier`} onClick={() => edit(i, -1)}>↑</button>
          <button className={button} disabled={i === rows.length - 1} aria-label={`Move station track ${i + 1} later`} onClick={() => edit(i, 1)}>↓</button>
          <button className={button} aria-label={`Remove station track ${i + 1}`} onClick={() => edit(i, 0)}>Remove</button>
        </li>)}
      </ol>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button className={button} disabled={rows.length < 2} onClick={() => setDraft(shuffleIds(rows))}>Shuffle preview</button>
        <button className={button} disabled={draft === null} onClick={() => setDraft(null)}>Reset preview</button>
        <label className="text-sm">Station name <input maxLength={60} className="min-h-11 rounded-lg bg-bg px-2" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <button className={button} disabled={!rows.length || !name.trim()} onClick={() => {
          house.savePlaylist(name.trim(), rows.map(({ albumId, index }) => ({ albumId, index })));
          setMessage("Station saved to this browser."); setName("");
        }}>Save station</button>
      </div>
      {house.nativeStation && house.queue.length > 0 && <div className="mt-4" aria-label="Live station queue">
        <h3 className="font-semibold">Up next in the house player</h3>
        <ol className="max-h-48 overflow-auto">
          {house.queue.slice(house.cursor + 1).map((item, offset) => {
            const index = house.cursor + 1 + offset;
            return <li key={index} className="flex items-center gap-2 text-sm">
              <span className="flex-1">{house.albums.find((album) => album.id === item.albumId)?.tracks[item.index]?.title ?? "Unavailable track"}</span>
              <button className={button} disabled={offset === 0} aria-label={`Move upcoming track ${offset + 1} earlier`} onClick={() => house.moveQueue(index, -1)}>↑</button>
              <button className={button} disabled={index === house.queue.length - 1} aria-label={`Move upcoming track ${offset + 1} later`} onClick={() => house.moveQueue(index, 1)}>↓</button>
            </li>;
          })}
        </ol>
      </div>}
      {message && <p className="mt-2 text-sm text-mist" role="status">{message}</p>}
    </section>
  );
}
