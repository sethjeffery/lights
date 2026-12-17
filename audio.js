// Small, locally synthesised instruments keep the complete soundtrack available offline.
const labAudio = (() => {
  let enabled = true;
  try { enabled = localStorage.getItem('beamworks.sound') !== 'off'; } catch {}
  let context, master, noiseBuffer;
  const hums = new Map();
  const floor = .0001;

  function unlock() {
    if (!enabled) return;
    try {
      if (!context) {
        context = new AudioContext();
        master = context.createGain();
        master.gain.value = .72;
        const limiter = context.createDynamicsCompressor();
        limiter.threshold.value = -15;
        limiter.ratio.value = 5;
        limiter.connect(master);
        master.connect(context.destination);
        output = limiter;
        noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
        const samples = noiseBuffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      if (context.state !== 'running') context.resume().catch(() => {});
    } catch { /* Gameplay is available when the browser has no audio device. */ }
  }
  let output;

  function envelope(source, time, duration, volume, attack, filter) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(floor, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + attack);
    gain.gain.exponentialRampToValueAtTime(floor, time + duration);
    if (filter) { source.connect(filter); filter.connect(gain); }
    else source.connect(gain);
    gain.connect(output);
    source.onended = () => { source.disconnect(); filter?.disconnect(); gain.disconnect(); };
    source.start(time);
    source.stop(time + duration + .01);
  }

  function tone(time, start, end, duration, volume, wave = 'sine', attack = .006) {
    const osc = context.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(start, time);
    osc.frequency.exponentialRampToValueAtTime(end, time + duration);
    envelope(osc, time, duration, volume, attack);
  }

  function noise(time, duration, volume, start, end, type = 'bandpass') {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(start, time);
    filter.frequency.exponentialRampToValueAtTime(end, time + duration);
    envelope(source, time, duration, volume, .004, filter);
  }

  function chime(t, hz, volume) {
    tone(t, hz, hz, .85, volume);
    tone(t, hz * 2, hz * 2, .38, volume * .42);
    tone(t, hz * 3.01, hz * 3, .16, volume * .20);
    tone(t + .085, hz, hz, .54, volume * .13);
  }

  function play(effect, duration = .48) {
    if (!enabled || !output || context.state !== 'running') return;
    const t = context.currentTime + .008;
    switch (effect) {
      case 'turn':
        noise(t, .07, .17, 2100, 680);
        tone(t, 250, 110, .10, .09, 'triangle');
        noise(t + .075, .035, .12, 3100, 1500);
        break;
      case 'slide':
        noise(t, .17, .22, 700, 2600);
        tone(t + .10, 190, 70, .12, .11, 'triangle');
        break;
      case 'melt':
        [1046, 1319, 1568].forEach((hz, i) => tone(t + i * .045, hz, hz * .98, .32, .05));
        noise(t, .24, .16, 4000, 1200);
        break;
      case 'charge':
        noise(t, .56, .48, 6200, 140, 'lowpass');
        tone(t, 170, 42, .52, .27);
        noise(t + .09, .28, .19, 2600, 340);
        break;
      case 'win':
        [196, 246.94, 293.66, 392].forEach((hz, i) => tone(t + i * .07, hz, hz, .65, .055, 'triangle', .025));
        break;
      case 'fuse': noise(t, duration, .12, 4600, 1900); break;
      case 'enable': chime(t, 523.25, .09); break;
    }
  }
  function receiver(index, lit) {
    const current = hums.get(index);
    if (!enabled || !output || context.state !== 'running') return;
    if (lit && !current) {
      const gain = context.createGain();
      const t = context.currentTime;
      gain.gain.setValueAtTime(0, t);
      gain.gain.setTargetAtTime(.016, t, .38);
      gain.connect(output);
      let hz = 82.407 * 1.5 ** index;
      while (hz > 330) hz /= 2;
      const voices = [1, 2, 3].map((harmonic, i) => {
        const osc = context.createOscillator(), weight = context.createGain();
        osc.frequency.value = hz * harmonic;
        weight.gain.value = [1, .14, .025][i];
        osc.connect(weight); weight.connect(gain); osc.start(t);
        osc.onended = () => { osc.disconnect(); weight.disconnect(); if(i===2)gain.disconnect(); };
        return osc;
      });
      hums.set(index,{gain,voices});
    } else if (lit && current?.releaseTimer !== undefined) {
      clearTimeout(current.releaseTimer);
      current.releaseTimer = undefined;
      current.gain.gain.setTargetAtTime(.016, context.currentTime, .38);
    } else if (!lit && current) release(index);
  }
  function release(index) {
    const voice=hums.get(index);
    if (voice.releaseTimer !== undefined) return;
    voice.gain.gain.setTargetAtTime(0,context.currentTime,.19);
    voice.releaseTimer=setTimeout(()=>{
      voice.voices.forEach(osc=>osc.stop());
      hums.delete(index);
    },1200);
  }
  function quiet() { for(const index of hums.keys())release(index); }
  function toggle() {
    enabled = !enabled;
    if (enabled) unlock(); else quiet();
    if (master) master.gain.setTargetAtTime(enabled ? .72 : 0, context.currentTime, .012);
    try { localStorage.setItem('beamworks.sound', enabled ? 'on' : 'off'); } catch {}
    if (enabled) play('enable');
  }
  return { unlock, play, toggle, receiver, quiet, get enabled() { return enabled; } };
})();

document.addEventListener('pointerdown', labAudio.unlock, {capture:true, passive:true});
document.addEventListener('keydown', labAudio.unlock, true);
document.addEventListener('click', labAudio.unlock, true);
