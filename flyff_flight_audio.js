// Flyff Winged Flight Procedural Web Audio FX Module (Zero external assets)
// Compatible with Three.js, Babylon.js, PlayCanvas, or any HTML5 Web Game.

export class FlyffFlightAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.flightWindGain = null;
    this.hoverPadGain = null;
    this.enabled = true;
    this.volume = 0.75;
    this._lastState = null;
    this._lastCycle = -1;
  }

  unlock() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!this.ctx) {
      this.ctx = new Ctx();
      const comp = this.ctx.createDynamicsCompressor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.volume : 0;
      comp.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      const len = Math.floor(this.ctx.sampleRate * 2);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = this.noiseBuffer.getChannelData(0);
      let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0=0.99886*b0+w*0.0555179; b1=0.99332*b1+w*0.0750759; b2=0.969*b2+w*0.153852;
        b3=0.8665*b3+w*0.3104856; b4=0.55*b4+w*0.5329522; b5=-0.7616*b5-w*0.016898;
        ch[i] = (b0+b1+b2+b3+b4+b5+b6+w*0.5362)*0.11; b6 = w*0.115926;
      }

      const wind = this.ctx.createBufferSource();
      wind.buffer = this.noiseBuffer; wind.loop = true;
      const wf = this.ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 560; wf.Q.value = 0.85;
      this.flightWindGain = this.ctx.createGain(); this.flightWindGain.gain.value = 0;
      wind.connect(wf); wf.connect(this.flightWindGain); this.flightWindGain.connect(comp);
      wind.start();

      const hov = this.ctx.createBufferSource(); hov.buffer = this.noiseBuffer; hov.loop = true;
      const hf = this.ctx.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 340;
      const osc = this.ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = 196;
      const og = this.ctx.createGain(); og.gain.value = 0.045;
      this.hoverPadGain = this.ctx.createGain(); this.hoverPadGain.gain.value = 0;
      hov.connect(hf); hf.connect(this.hoverPadGain);
      osc.connect(og); og.connect(this.hoverPadGain);
      this.hoverPadGain.connect(comp);
      hov.start(); osc.start();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  playWingFlap(intensity = 0.65, pitchScale = 1.0) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const dur = Math.max(0.09, 0.19 / Math.max(0.5, pitchScale));
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass';
    const freq = (320 + intensity * 420) * pitchScale;
    f.frequency.setValueAtTime(freq * 1.25, now);
    f.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 0.55), now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18 + intensity * 0.28, now + 0.018);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(f); f.connect(g); g.connect(this.masterGain);
    src.start(now, Math.random() * 1.2, dur + 0.02);
  }

  playTakeoff() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(220, now + 0.18);
    f.frequency.exponentialRampToValueAtTime(1450, now + 0.72);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.55);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.3);
    src.connect(f); f.connect(g); g.connect(this.masterGain);
    src.start(now, 0, 1.35);
  }

  update(animName, clipTime, isPlaying = true, speed = 1.0) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (animName !== this._lastState) {
      this._lastState = animName;
      this._lastCycle = -1;
      if (animName === 'Despegue' && isPlaying) this.playTakeoff();
    }
    this.flightWindGain.gain.setTargetAtTime(isPlaying && this.enabled && animName === 'Vuelo' ? 0.11 : 0, now, 0.12);
    this.hoverPadGain.gain.setTargetAtTime(isPlaying && this.enabled && animName === 'Flotar' ? 0.13 : 0, now, 0.15);
    if (!isPlaying || !this.enabled) return;
    const hz = { IdleAlas: 2.4, Despegue: 6.0, Vuelo: 3.5, Flotar: 2.0 }[animName] || 2.4;
    const inten = { IdleAlas: 0.32, Despegue: 0.92, Vuelo: 0.72, Flotar: 0.28 }[animName] || 0.5;
    const cyc = Math.floor(clipTime * hz + 0.75);
    if (cyc !== this._lastCycle) {
      this._lastCycle = cyc;
      this.playWingFlap(inten, speed);
    }
  }
}
