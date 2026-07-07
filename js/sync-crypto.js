/* E2E encryption for PocketBase sync payload (AES-256-GCM + PBKDF2). */
const SyncCrypto = (() => {
  const FORMAT = "LENC1";
  const ITERATIONS = 120000;

  function hasSubtle() {
    return typeof crypto !== "undefined" && crypto.subtle && crypto.getRandomValues;
  }

  function enc() { return new TextEncoder(); }
  function dec() { return new TextDecoder(); }

  function b64(buf) {
    const bytes = new Uint8Array(buf);
    let s = "";
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
  }

  function fromB64(str) {
    const bin = atob(str);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function randomSalt() {
    const s = new Uint8Array(16);
    crypto.getRandomValues(s);
    return b64(s);
  }

  async function deriveKey(passphrase, saltB64) {
    if (!hasSubtle()) throw new Error("Web Crypto unavailable — cannot encrypt sync");
    const salt = fromB64(saltB64);
    const keyMaterial = await crypto.subtle.importKey(
      "raw", enc().encode(passphrase), { name: "PBKDF2" }, false, ["deriveKey"]
    );
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" },
      keyMaterial,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }

  async function encrypt(plaintext, passphrase, saltB64) {
    const key = await deriveKey(passphrase, saltB64);
    const iv = new Uint8Array(12);
    crypto.getRandomValues(iv);
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc().encode(plaintext));
    return JSON.stringify({ format: FORMAT, v: 1, iv: b64(iv), ct: b64(ct), salt: saltB64 });
  }

  async function decrypt(payloadStr, passphrase) {
    const o = JSON.parse(payloadStr);
    if (!o || o.format !== FORMAT || !o.iv || !o.ct || !o.salt) {
      throw new Error("Not an encrypted L sync payload");
    }
    const key = await deriveKey(passphrase, o.salt);
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromB64(o.iv) },
      key,
      fromB64(o.ct)
    );
    return dec().decode(plain);
  }

  function isEncrypted(str) {
    if (!str || typeof str !== "string") return false;
    try {
      const o = JSON.parse(str);
      return o && o.format === FORMAT;
    } catch (_) { return false; }
  }

  function isLegacyPlainState(str) {
    if (!str || typeof str !== "string") return false;
    try {
      const o = JSON.parse(str);
      return o && typeof o === "object" && !Array.isArray(o) && (o.customTasks || o.dailyLog || o.settings);
    } catch (_) { return false; }
  }

  return { encrypt, decrypt, isEncrypted, isLegacyPlainState, randomSalt, FORMAT };
})();
