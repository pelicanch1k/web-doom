import type { DomainEvent } from "../session/events";

export interface Sound {
  readonly frequency: number;
  readonly endFrequency: number;
  readonly duration: number;
  readonly wave: OscillatorType;
  readonly noise: number;
}

function sound(
  frequency: number,
  endFrequency: number,
  duration: number,
  wave: OscillatorType = "square",
  noise = 0,
): Sound {
  return { frequency, endFrequency, duration, wave, noise };
}

/** Total mapping: adding a DomainEvent requires deciding how it sounds. */
export function soundForEvent(event: DomainEvent): Sound {
  switch (event.type) {
    case "shot-fired":
      switch (event.weapon) {
        case "fist": return sound(160, 45, 0.16, "triangle", 0.45);
        case "pistol": return sound(260, 55, 0.16, "sawtooth", 0.8);
        case "shotgun": return sound(110, 30, 0.36, "sawtooth", 1);
      }
      break;
    case "empty-click": return sound(950, 320, 0.045, "square", 0.15);
    case "weapon-switched": return sound(240, 380, 0.07, "triangle", 0.1);
    case "weapon-picked-up": return sound(280, 1120, 0.35, "square");
    case "fist-hit": return sound(95, 32, 0.12, "triangle", 0.7);
    case "enemy-alerted":
    case "enemy-attacked":
    case "enemy-pain":
    case "enemy-died": {
      const pitch = { soldier: 210, imp: 125, demon: 65 }[event.kind];
      switch (event.type) {
        case "enemy-alerted": return sound(pitch, pitch * 1.8, 0.22, "sawtooth", 0.2);
        case "enemy-attacked": return sound(pitch * 2, pitch * 0.6, 0.18, "square", 0.6);
        case "enemy-pain": return sound(pitch * 3, pitch, 0.14, "sawtooth", 0.35);
        case "enemy-died": return sound(pitch * 1.4, pitch * 0.2, 0.5, "sawtooth", 0.5);
      }
      break;
    }
    case "fireball-launched": return sound(160, 640, 0.28, "sine", 0.4);
    case "fireball-impacted": return sound(180, 35, 0.25, "triangle", 0.9);
    case "pickup-collected": {
      const pitch = {
        "medkit-small": 520, "medkit-large": 620,
        bullets: 760, shells: 850, shotgun: 980,
      }[event.kind];
      return sound(pitch, pitch * 1.5, 0.16, "sine");
    }
    case "player-hurt": return sound(140, 50, 0.2, "square", 0.4);
    case "player-died": return sound(320, 24, 0.8, "sawtooth", 0.6);
    case "exit-used": return sound(330, 1320, 0.7, "triangle");
  }
  const exhaustive: never = event;
  return exhaustive;
}

/** Browser-only synth. No AudioContext or sound is created until unlock(). */
export class GameAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private volume: number;
  private activeVoices = 0;

  constructor(volume: number) {
    this.volume = volume;
  }

  /** Call synchronously from a trusted pointer/key gesture (including Safari). */
  unlock(): void {
    try {
      if (this.context === null) {
        const context = new AudioContext();
        this.context = context;
        this.master = context.createGain();
        this.master.gain.value = this.volume;
        this.master.connect(context.destination);
        const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i += 1) {
          samples[i] = Math.random() * 2 - 1;
        }
        this.noise = noise;
      }
      if (this.context.state !== "running" && this.context.state !== "closed") {
        void this.context.resume().catch(() => {
          // A later user gesture retries if the browser blocks audio activation.
        });
      }
    } catch {
      // A browser without WebAudio can still play the game.
    }
  }

  setVolume(volume: number): void {
    this.volume = volume;
    if (this.master !== null && this.context !== null) {
      this.master.gain.setValueAtTime(volume, this.context.currentTime);
    }
  }

  play(event: DomainEvent): void {
    const context = this.context;
    const master = this.master;
    if (context === null || master === null || context.state !== "running" ||
        this.volume === 0 || this.activeVoices >= 32) {
      return;
    }
    const spec = soundForEvent(event);
    const now = context.currentTime;
    const end = now + spec.duration;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(0.18, now + 0.005);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    envelope.connect(master);

    const oscillator = context.createOscillator();
    oscillator.type = spec.wave;
    oscillator.frequency.setValueAtTime(spec.frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(spec.endFrequency, end);
    oscillator.connect(envelope);

    let noiseSource: AudioBufferSourceNode | null = null;
    let noiseGain: GainNode | null = null;
    if (spec.noise > 0 && this.noise !== null) {
      noiseSource = context.createBufferSource();
      noiseSource.buffer = this.noise;
      noiseGain = context.createGain();
      noiseGain.gain.value = spec.noise;
      noiseSource.connect(noiseGain);
      noiseGain.connect(envelope);
      noiseSource.start(now);
      noiseSource.stop(end);
    }
    this.activeVoices += 1;
    oscillator.onended = () => {
      oscillator.disconnect();
      noiseSource?.disconnect();
      noiseGain?.disconnect();
      envelope.disconnect();
      this.activeVoices -= 1;
    };
    oscillator.start(now);
    oscillator.stop(end);
  }
}
