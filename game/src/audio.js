// Emberwild — all sound is synthesized with WebAudio: no audio files, no
// network. A tiny helper builds short blips, thocks and howls on demand.

export function createAudio() {
  const audio = { ctx: null, master: null, muted: false, night: false };
  audio.ensure = () => {
    if (audio.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new AC();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.35;
      audio.master.connect(audio.ctx.destination);
    } catch {
      audio.ctx = null;
    }
  };
  audio.tone = (freq, dur, type = 'sine', vol = 0.2, slide = 0) => {
    if (!audio.ctx || audio.muted) return;
    const t = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const g = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(audio.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  };
  audio.noise = (dur, vol = 0.15, low = 400, high = 2400) => {
    if (!audio.ctx || audio.muted) return;
    const t = audio.ctx.currentTime;
    const len = Math.floor(audio.ctx.sampleRate * dur);
    const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = audio.ctx.createBufferSource();
    src.buffer = buf;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = (low + high) / 2;
    filter.Q.value = 0.8;
    const g = audio.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(g).connect(audio.master);
    src.start(t);
  };
  audio.chop = () => { audio.noise(0.08, 0.3, 200, 900); audio.tone(140, 0.08, 'triangle', 0.25, -60); };
  audio.pickup = () => { audio.tone(660, 0.09, 'sine', 0.2, 220); audio.tone(990, 0.12, 'sine', 0.14, 0); };
  audio.build = () => { audio.tone(220, 0.15, 'triangle', 0.25, 110); audio.noise(0.2, 0.2, 300, 1200); };
  audio.hurt = () => { audio.tone(180, 0.25, 'sawtooth', 0.22, -120); };
  audio.eat = () => { audio.tone(520, 0.08, 'sine', 0.18, 80); audio.tone(700, 0.1, 'sine', 0.15, 0); };
  audio.wolf = () => {
    // A rising howl: two detuned sines sliding up, then down.
    if (!audio.ctx || audio.muted) return;
    const t = audio.ctx.currentTime;
    for (const [f0, f1, delay] of [[320, 520, 0], [340, 540, 0.05]]) {
      const osc = audio.ctx.createOscillator();
      const g = audio.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, t + delay);
      osc.frequency.linearRampToValueAtTime(f1, t + delay + 0.7);
      osc.frequency.linearRampToValueAtTime(f0 * 0.8, t + delay + 1.4);
      g.gain.setValueAtTime(0.0001, t + delay);
      g.gain.exponentialRampToValueAtTime(0.12, t + delay + 0.3);
      g.gain.exponentialRampToValueAtTime(0.001, t + delay + 1.5);
      osc.connect(g).connect(audio.master);
      osc.start(t + delay);
      osc.stop(t + delay + 1.6);
    }
  };
  audio.fire = () => { audio.noise(0.5, 0.06, 800, 3200); };
  audio.win = () => {
    for (const [f, d] of [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36]]) audio.tone(f, 0.35, 'triangle', 0.2, 0);
  };
  audio.bird = () => { audio.tone(2200 + Math.random() * 800, 0.12, 'sine', 0.05, 600); };
  audio.cricket = () => { audio.tone(4200, 0.05, 'sine', 0.03, 0); };
  return audio;
}
