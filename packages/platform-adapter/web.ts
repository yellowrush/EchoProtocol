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
export function tone(hz: number) {
  const o = audio.createOscillator(),
    g = audio.createGain();
  o.frequency.value = hz;
  g.gain.value = 0.09;
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.35);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + 0.36);
}
