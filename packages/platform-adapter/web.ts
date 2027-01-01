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
