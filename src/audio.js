/**
 * Procedural Web Audio synthesizer for fire drill audio cues.
 * Requires no external audio files and respects mute state.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.alarmInterval = null;
    this.alarmRunning = false;
    this.lastWarningTime = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) {
      this.stopAlarm();
    }
  }

  playTone(freq, duration, type = 'sine', volume = 0.12, delay = 0) {
    if (this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  startAlarm() {
    if (this.alarmRunning || this.muted) return;
    this.ensureContext();
    this.alarmRunning = true;

    const triggerPulse = () => {
      if (this.muted || !this.alarmRunning) return;
      // Classic school bell / electronic fire siren cadence
      this.playTone(880, 0.22, 'triangle', 0.045, 0);
      this.playTone(660, 0.22, 'triangle', 0.04, 0.24);
      this.playTone(880, 0.22, 'triangle', 0.045, 0.48);
    };

    triggerPulse();
    this.alarmInterval = window.setInterval(triggerPulse, 2400);
  }

  stopAlarm() {
    this.alarmRunning = false;
    if (this.alarmInterval !== null) {
      clearInterval(this.alarmInterval);
      this.alarmInterval = null;
    }
  }

  playDoorOpen() {
    this.playTone(220, 0.12, 'sine', 0.08, 0);
    this.playTone(310, 0.18, 'triangle', 0.07, 0.06);
  }

  playSuccess() {
    this.playTone(523.25, 0.14, 'sine', 0.09, 0);
    this.playTone(659.25, 0.14, 'sine', 0.09, 0.1);
    this.playTone(783.99, 0.24, 'sine', 0.1, 0.2);
  }

  playFinishFanfare() {
    this.stopAlarm();
    this.playTone(523.25, 0.18, 'triangle', 0.11, 0);
    this.playTone(659.25, 0.18, 'triangle', 0.11, 0.13);
    this.playTone(783.99, 0.18, 'triangle', 0.11, 0.26);
    this.playTone(1046.5, 0.45, 'triangle', 0.13, 0.39);
  }

  playWarning() {
    const now = performance.now();
    if (now - this.lastWarningTime < 1200) return;
    this.lastWarningTime = now;
    this.playTone(210, 0.18, 'sawtooth', 0.07, 0);
    this.playTone(170, 0.24, 'sawtooth', 0.07, 0.18);
  }

  playCough() {
    const now = performance.now();
    if (now - this.lastWarningTime < 1500) return;
    this.lastWarningTime = now;
    this.playTone(150, 0.12, 'sawtooth', 0.05, 0);
    this.playTone(125, 0.16, 'triangle', 0.05, 0.14);
  }
}
