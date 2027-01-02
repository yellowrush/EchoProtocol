import type { Packet } from "../protocol/index.ts";
let socket: WebSocket, audio: AudioContext;
export function join(
  room: string,
  receive: (p: Packet) => void,
  closed: () => void,
) {
  audio ??= new AudioContext();
  void audio.resume();
  socket = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") +
      location.host +
      "/?room=" +
      encodeURIComponent(room),
  );
  socket.onmessage = (e) => receive(JSON.parse(e.data));
  socket.onclose = closed;
}
export function send(key: string, pos?: number) {
  if (socket?.readyState === 1) socket.send(JSON.stringify({ key, pos }));
}
export function tone(hz: number, pan = 0, volume = 0.09) {
  const o = audio.createOscillator(),
    g = audio.createGain();
  o.frequency.value = hz;
  g.gain.value = volume;
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.35);
  const stereo = audio.createStereoPanner();
  stereo.pan.value = Math.max(-1, Math.min(1, pan));
  o.connect(g).connect(stereo).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + 0.36);
}

export function pulse(ms: number) {
  navigator.vibrate?.(ms);
}

// Hinges sweep upward on opening, downward to a heavier latch on closing.
export function doorSound(open: boolean, pan: number) {
  const start = audio.currentTime,
    stereo = audio.createStereoPanner();
  stereo.pan.value = Math.max(-1, Math.min(1, pan));
  stereo.connect(audio.destination);
  for (const [delay, from, to, duration, volume] of [
    [0, open ? 190 : 340, open ? 390 : 130, 0.32, 0.034],
    [
      open ? 0 : 0.27,
      open ? 700 : 165,
      open ? 200 : 45,
      open ? 0.085 : 0.19,
      open ? 0.09 : 0.15,
    ],
    [open ? 0.08 : 0.32, 480, 180, 0.07, 0.05],
  ]) {
    const o = audio.createOscillator(),
      gain = audio.createGain(),
      t = start + delay;
    o.type = "triangle";
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + duration);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(gain).connect(stereo);
    o.start(t);
    o.stop(t + duration + 0.01);
  }
}

// Soft sole contact and a short filtered scuff, with no pitched alert.
let sole: AudioBuffer | undefined;
export function footstep(pan: number, volume: number) {
  if (audio.state !== "running") return;
  if (!sole) {
    sole = audio.createBuffer(
      1,
      Math.floor(audio.sampleRate * 0.125),
      audio.sampleRate,
    );
    const data = sole.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / audio.sampleRate;
      data[i] =
        (Math.random() * 2 - 1) *
        Math.min(1, t * 450) *
        (Math.exp(-t * 55) + 0.24 * Math.exp(-Math.abs(t - 0.044) * 75));
    }
  }
  const src = audio.createBufferSource(),
    filter = audio.createBiquadFilter(),
    gain = audio.createGain(),
    stereo = audio.createStereoPanner();
  src.buffer = sole;
  src.playbackRate.value = 0.93 + Math.random() * 0.14;
  filter.type = "lowpass";
  filter.frequency.value = 850;
  gain.gain.value = volume;
  stereo.pan.value = Math.max(-1, Math.min(1, pan));
  src.connect(filter).connect(gain).connect(stereo).connect(audio.destination);
  src.start();
}
