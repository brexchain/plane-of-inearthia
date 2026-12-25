/** Procedural engine sound: oscillators + filtered noise. Start it from a user gesture. */
import type { AircraftSpec } from '../data/flightCatalog';
export interface FlightAudio { setKind(k: AircraftSpec['sound']): void; update(throttle: number, boost: boolean, speedRatio: number): void; setMuted(m: boolean): void; chime(badge: boolean): void; stop(): void }

const VOICES: Record<AircraftSpec['sound'], { wave: OscillatorType; f0: number; f1: number; osc: number; noise: number; cut0: number; cut1: number; chop0: number; chop1: number; depth: number }> = {
  propeller: { wave: 'sawtooth', f0: 48, f1: 92, osc: 0.22, noise: 0.05, cut0: 260, cut1: 900, chop0: 24, chop1: 46, depth: 0.45 },
  jet: { wave: 'triangle', f0: 90, f1: 210, osc: 0.05, noise: 0.3, cut0: 380, cut1: 2200, chop0: 1, chop1: 2, depth: 0.05 },
  rotor: { wave: 'sawtooth', f0: 38, f1: 52, osc: 0.16, noise: 0.24, cut0: 240, cut1: 700, chop0: 9, chop1: 14, depth: 0.85 },
  rocket: { wave: 'sawtooth', f0: 26, f1: 44, osc: 0.16, noise: 0.5, cut0: 180, cut1: 1300, chop0: 13, chop1: 21, depth: 0.25 },
};
const SILENT: FlightAudio = { setKind() {}, update() {}, setMuted() {}, chime() {}, stop() {} };

export function createFlightAudio(kind: AircraftSpec['sound'], muted: boolean): FlightAudio {
  if (typeof AudioContext === 'undefined') return SILENT;
  let ac: AudioContext; try { ac = new AudioContext(); } catch { return SILENT; }
  let v = VOICES[kind];
  const master = ac.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ac.destination);
  const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), ch = buf.getChannelData(0); let b = 0;
  for (let i = 0; i < ch.length; i++) { b = b * 0.96 + (Math.random() * 2 - 1) * 0.12; ch[i] = b * 2.4; }
  const noise = ac.createBufferSource(); noise.buffer = buf; noise.loop = true;
  const o1 = ac.createOscillator(), o2 = ac.createOscillator(), lfo = ac.createOscillator(), oscG = ac.createGain(), noiseG = ac.createGain(), chop = ac.createGain(), depth = ac.createGain(), lp = ac.createBiquadFilter();
  lp.type = 'lowpass'; lfo.type = 'sine'; oscG.gain.value = 0; noiseG.gain.value = 0;
  o1.connect(oscG); o2.connect(oscG); noise.connect(noiseG); oscG.connect(lp); noiseG.connect(lp); lp.connect(chop); chop.connect(master); lfo.connect(depth); depth.connect(chop.gain);
  const setKind = (k: AircraftSpec['sound']): void => { v = VOICES[k]; o1.type = v.wave; o2.type = v.wave; chop.gain.value = 1 - v.depth / 2; depth.gain.value = v.depth / 2; };
  setKind(kind); for (const n of [o1, o2, lfo, noise]) n.start();
  // Autoplay policy: without a gesture the context stays suspended; the next tap or key wakes it
  const wake = (): void => { void ac.resume().catch(() => undefined); };
  wake(); window.addEventListener('pointerdown', wake); window.addEventListener('keydown', wake);
  return {
    setKind,
    update(throttle, boost, speedRatio) {
      if (ac.state !== 'running') return; const p = Math.min(1.25, 0.25 + throttle * 0.6 + speedRatio * 0.15 + (boost ? 0.25 : 0)), t = ac.currentTime, f = v.f0 + (v.f1 - v.f0) * p;
      o1.frequency.setTargetAtTime(f, t, 0.12); o2.frequency.setTargetAtTime(f * 2.013, t, 0.12); lp.frequency.setTargetAtTime(v.cut0 + (v.cut1 - v.cut0) * p, t, 0.12);
      lfo.frequency.setTargetAtTime(v.chop0 + (v.chop1 - v.chop0) * p, t, 0.12); oscG.gain.setTargetAtTime(v.osc * (0.4 + 0.6 * p), t, 0.12); noiseG.gain.setTargetAtTime(v.noise * (0.25 + 0.75 * p), t, 0.12);
    },
    setMuted(m) { master.gain.setTargetAtTime(m ? 0 : 0.5, ac.currentTime, 0.04); },
    chime(badge) {
      if (ac.state !== 'running') return;
      (badge ? [523, 659, 784, 1047] : [659, 988]).forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.09; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 0.015); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.5);
      });
    },
    stop() { window.removeEventListener('pointerdown', wake); window.removeEventListener('keydown', wake); master.gain.setTargetAtTime(0, ac.currentTime, 0.04); window.setTimeout(() => { void ac.close().catch(() => undefined); }, 200); },
  };
}
