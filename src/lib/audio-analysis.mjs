/** Mean linear spectral magnitude; display bands, not calibrated sound levels.
 * @param {Float32Array} bins @param {number} sampleRate @param {number} fftSize
 * @param {number} low @param {number} high */
export function bandEnergy(bins, sampleRate, fftSize, low, high) {
  if (!(sampleRate > 0) || !(fftSize > 0)) return 0;
  const hz = sampleRate / fftSize;
  const start = Math.max(0, Math.ceil(low / hz));
  const stop = Math.min(bins.length, Math.ceil(high / hz));
  let sum = 0;
  for (let i = start; i < stop; i++) {
    const db = bins[i];
    if (Number.isFinite(db)) sum += Math.min(1, 10 ** (db / 20));
  }
  return stop > start ? sum / (stop - start) : 0;
}

/** @param {Float32Array} wave */
export function rms(wave) {
  return Math.sqrt(wave.reduce((sum, n) => sum + (Number.isFinite(n) ? Math.min(1, n * n) : 0), 0) /
    Math.max(1, wave.length));
}

/** A conservative onset cue, not beat-grid or BPM estimation.
 * @param {number} level @param {number} prior @param {number} time @param {number|null} last */
export function detectsPulse(level, prior, time, last) {
  return time >= 0 && level >= 0.025 && level - prior >= 0.02 &&
    level >= prior * 1.6 && (last === null || time - last >= 0.25);
}
