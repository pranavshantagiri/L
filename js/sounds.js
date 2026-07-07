/* Procedural UI sounds — Web Audio, no asset files. Respects settings.experience.sound */
const Sounds = (() => {
  let ctx = null;

  function audioCtx() {
    if (!Store.experienceOn("sound")) return null;
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { return null; }
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, vol, type, force) {
    const ac = audioCtx();
    if (!ac || (!force && document.hidden)) return;
    const t0 = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol || 0.08, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function tap() { tone(440, 0.06, 0.06); }
  function success() {
    tone(523, 0.08, 0.07);
    setTimeout(() => tone(659, 0.1, 0.06), 70);
  }
  function complete() {
    tone(392, 0.1, 0.07);
    setTimeout(() => tone(523, 0.12, 0.07), 90);
    setTimeout(() => tone(659, 0.14, 0.06), 180);
  }
  function unlock() {
    tone(587, 0.08, 0.07);
    setTimeout(() => tone(784, 0.12, 0.08), 80);
  }
  function nudge() { tone(330, 0.12, 0.05, "triangle"); }
  function error() { tone(220, 0.15, 0.07, "square"); }
  function reminder() {
    tone(880, 0.18, 0.14, "square");
    setTimeout(() => tone(880, 0.18, 0.14, "square"), 280);
    setTimeout(() => tone(660, 0.25, 0.12, "square"), 560);
    haptic(180);
  }
  function alarm() {
    for (let i = 0; i < 4; i++) {
      setTimeout(() => tone(920, 0.28, 0.2, "square", true), i * 340);
      setTimeout(() => tone(740, 0.2, 0.14, "square", true), i * 340 + 160);
    }
    haptic(320);
  }

  function haptic(ms) {
    if (!Store.experienceOn("haptics")) return;
    if (navigator.vibrate) navigator.vibrate(ms || 12);
  }

  return { tap, success, complete, unlock, nudge, error, reminder, alarm, haptic };
})();
