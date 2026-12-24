let audio: AudioContext | undefined;

/** Phones only let an app make a sound once somebody has touched it: call this from a tap. */
export function allowSound() {
  audio ??= new AudioContext();
  void audio.resume();
}

const SOUNDS = {
  blinds: [523, 659, 784, 1047], // up, like the blinds
  break: [784, 659, 523],
  minute: [880, 880],
};

/** Loud enough to be heard over the talking, soft enough not to scare anybody. */
export function chime(sound: keyof typeof SOUNDS) {
  navigator.vibrate?.(sound === "minute" ? [150, 100, 150] : [400, 150, 400]);
  if (audio?.state !== "running") return;
  SOUNDS[sound].forEach((pitch, i) => {
    const start = audio!.currentTime + i * 0.22;
    const note = audio!.createOscillator();
    const volume = audio!.createGain();
    note.type = "triangle";
    note.frequency.value = pitch;
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(0.5, start + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.9);
    note.connect(volume).connect(audio!.destination);
    note.start(start);
    note.stop(start + 0.9);
  });
}
