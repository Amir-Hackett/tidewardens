// Sound made in code with the Web Audio API: short synthesized blips for steps, strikes, hits,
// misses, abilities, falls and the tide. Nothing is loaded; the audio starts on the first click.

export function createSound() {
  let audio = null;
  function ctx() {
    if (!audio) {
      try {
        audio = new AudioContext();
      } catch {
        return null;
      }
    }
    return audio;
  }
  window.addEventListener('pointerdown', () => ctx()?.resume(), { once: true });

  function tone(freq, length, type = 'sine', gain = 0.06, slide = 0) {
    const a = ctx();
    if (!a || a.state !== 'running') return;
    const osc = a.createOscillator();
    const amp = a.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, a.currentTime);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), a.currentTime + length);
    amp.gain.setValueAtTime(gain, a.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + length);
    osc.connect(amp).connect(a.destination);
    osc.start();
    osc.stop(a.currentTime + length);
  }

  return {
    step: () => tone(220, 0.05, 'triangle', 0.03),
    strike: (ranged) => tone(ranged ? 880 : 330, 0.09, ranged ? 'sawtooth' : 'square', 0.03, ranged ? -500 : -120),
    hit: () => tone(140, 0.16, 'square', 0.05, -80),
    miss: () => tone(600, 0.14, 'sine', 0.04, 300),
    heal: () => tone(520, 0.25, 'sine', 0.05, 260),
    ability: () => tone(440, 0.22, 'triangle', 0.05, 440),
    fall: () => tone(180, 0.4, 'sawtooth', 0.04, -150),
    tide: () => tone(90, 0.8, 'sine', 0.08, 40),
  };
}
