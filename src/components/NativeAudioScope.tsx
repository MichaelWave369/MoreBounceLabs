import { useEffect, useRef, useState } from "react";
import { bandEnergy, detectsPulse, rms } from "@/lib/audio-analysis.mjs";
import { attachNativeAudio, createLocalAudioSource } from "@/lib/audio-source.mjs";
import { useHouse } from "@/lib/engine";

type Session = {
  context: AudioContext; analyser: AnalyserNode; node: MediaElementAudioSourceNode;
  audio: HTMLAudioElement; dispose: () => void; time: Float32Array<ArrayBuffer>;
  bins: Float32Array<ArrayBuffer>; prior: number; last: number | null;
};
const button = "min-h-11 rounded-xl border border-line px-4 text-sm disabled:opacity-50";
const BANDS = [["Bass", 20, 250], ["Midrange", 250, 2500], ["Treble", 2500, 12000]] as const;

export function NativeAudioScope({ reduced, onActive }: { reduced: boolean; onActive: (value: boolean) => void }) {
  const suspendHouse = useHouse((state) => state.suspendForExternal);
  const [file, setFile] = useState<File | null>(null);
  const [active, setActive] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [intensity, setIntensity] = useState(1);
  const [note, setNote] = useState("");
  const [signal, setSignal] = useState<{ bands: number[]; wave: number[]; spectrum: number[]; pulse: number | null } | null>(null);
  const session = useRef<Session | null>(null);

  function release() {
    const current = session.current;
    session.current = null;
    if (current) {
      current.audio.pause();
      current.audio.removeAttribute("src");
      current.audio.load();
      current.node.disconnect();
      current.analyser.disconnect();
      current.dispose();
      void current.context.close().catch(() => {});
    }
    onActive(false);
  }

  useEffect(() => () => release(), [onActive]);
  useEffect(() => {
    if (!active || !playing) return;
    const timer = window.setInterval(() => {
      const current = session.current;
      if (!current || current.audio.paused || current.context.state !== "running") {
        setSignal(null);
        return;
      }
      const { analyser, bins, time, context, audio } = current;
      analyser.getFloatFrequencyData(bins);
      analyser.getFloatTimeDomainData(time);
      const level = rms(time);
      if (detectsPulse(level, current.prior, audio.currentTime, current.last)) current.last = audio.currentTime;
      current.prior = current.prior * 0.65 + level * 0.35;
      setSignal({
        bands: BANDS.map(([, lo, hi]) => bandEnergy(bins, context.sampleRate, analyser.fftSize, lo, hi)),
        wave: Array.from({ length: 96 }, (_, i) => time[Math.floor(i * time.length / 96)]),
        spectrum: Array.from({ length: 40 }, (_, i) => {
          const lo = 30 * 400 ** (i / 40);
          return bandEnergy(bins, context.sampleRate, analyser.fftSize, lo, Math.max(lo + context.sampleRate / analyser.fftSize, 30 * 400 ** ((i + 1) / 40)));
        }),
        pulse: current.last,
      });
    }, reduced ? 250 : 65);
    return () => window.clearInterval(timer);
  }, [active, playing, reduced]);

  function stop(message = "") {
    release(); setActive(false); setPlaying(false); setSignal(null); setNote(message);
  }

  async function play() {
    if (session.current || !file) return;
    if (!window.AudioContext) { setNote("This browser doesn’t support audio analysis."); return; }
    const source = createLocalAudioSource(file);
    if (!source) { setNote("Choose a supported local audio file."); return; }
    let context: AudioContext | undefined;
    let owned: Session | undefined;
    try {
      context = new AudioContext();
      const audio = new Audio();
      const node = context.createMediaElementSource(audio);
      const analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.4;
      node.connect(analyser);
      analyser.connect(context.destination);
      const current: Session = { context, analyser, node, audio, dispose: source.dispose,
        time: new Float32Array(analyser.fftSize), bins: new Float32Array(analyser.frequencyBinCount),
        prior: 0, last: null };
      session.current = owned = current;
      audio.addEventListener("ended", () => { if (session.current === current) stop("File finished."); });
      audio.addEventListener("error", () => { if (session.current === current) stop("This browser couldn’t decode the file."); });
      suspendHouse();
      onActive(true);
      setActive(true);
      setNote("");
      if (!attachNativeAudio(audio, source)) throw new Error("Local source unavailable");
      await Promise.all([context.resume(), audio.play()]);
      if (session.current === current) setPlaying(true);
    } catch {
      if (owned && session.current === owned) stop("Playback or audio analysis was unavailable. Try Play again.");
      else if (!owned) {
        source.dispose(); void context?.close().catch(() => {});
        setNote("Audio analysis was unavailable.");
      }
    }
  }

  const magnitude = (value: number) => Math.min(1, value * intensity * 10);
  return (
    <details onToggle={(event) => { if (!event.currentTarget.open && session.current) stop("Scope closed."); }} className="mt-4 rounded-2xl border border-line bg-surface p-4">
      <summary className="cursor-pointer font-display text-xl">Native audio scope</summary>
      <section aria-label="Native audio scope" className="mt-3">
        <p className="text-sm text-mist">Play your own local file to see its signal. Audio stays here; Suno, SoundCloud and InfinityLens receive none of it.</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="max-w-full text-sm">Scope audio file <input type="file" accept="audio/*,.wav,.mp3,.flac,.m4a,.ogg"
            className="block max-w-full" onChange={(event) => { stop(); setFile(event.target.files?.[0] ?? null); }} /></label>
          <button className={button} disabled={!file || active} onClick={() => void play()}>Play in scope</button>
          <button className={button} disabled={!active} onClick={() => stop("Scope stopped.")}>Stop scope</button>
          <label className="text-sm">Visual intensity <input type="range" min={0.25} max={3} step={0.25}
            value={intensity} onChange={(event) => setIntensity(Number(event.target.value))} /></label>
        </div>
        <p className="mt-2 text-sm text-mist" role="status">{note || (playing ? "Analyzing the locally selected file." : active ? "Opening local audio…" : "Ambient visuals only. No audio signal.")}</p>
        {signal && <>
          <div className="mt-3 grid grid-cols-3 gap-3">
            {BANDS.map(([label], i) => <div key={label}><label className="text-xs">{label} energy
              <meter className="block w-full" min={0} max={1} value={magnitude(signal.bands[i])} />
            </label></div>)}
          </div>
          {!reduced && <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <svg role="img" aria-label="Live frequency spectrum" viewBox="0 0 160 60" className="w-full rounded bg-bg text-amber">
              {signal.spectrum.map((v, i) => <rect key={i} fill="currentColor" width={3} x={4*i} y={60-60*magnitude(v)} height={60*magnitude(v)} />)}
            </svg>
            <svg role="img" aria-label="Live audio waveform" viewBox="0 0 160 60" className="w-full rounded bg-bg text-amber">
              <polyline fill="none" stroke="currentColor" points={signal.wave.map((v, i) => `${i * 160 / 95},${30 - Math.max(-1, Math.min(1, v * intensity)) * 29}`).join(" ")} />
            </svg>
          </div>}
          <p className="mt-2 text-xs text-mist">{signal.pulse === null ? "No clear pulse detected." : `Approximate pulse at ${signal.pulse.toFixed(2)} s. No BPM estimate.`}</p>
        </>}
      </section>
    </details>
  );
}
