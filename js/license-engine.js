/**
 * Motor de Licencias HMAC-SHA256 — Tu Cajita Facturadora SaaS
 * 100% compatible con src/utils/license.js y tools/license_generator.py
 * Formato: CAJITA-<DÍAS>D-YYMMDD-NONCE6-SIG12
 *
 * Seguridad: No incluye claves secretas hardcodeadas en código fuente.
 * Usa crypto.getRandomValues para generación segura de nonces y sales.
 */
(function (global) {
  'use strict';

  const SERIAL_RE = /^CAJITA-(\d{1,3})D-(\d{6})-([A-Z0-9]{6})-([A-F0-9]{12})$/;
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    const out = [];
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return new Uint8Array(out);
  }

  function sha256Bytes(bytes) {
    const len = bytes.length;
    const bitLen = len * 8;
    const paddedLen = Math.ceil((len + 9) / 64) * 64;
    const buf = new Uint8Array(paddedLen);
    buf.set(bytes);
    buf[len] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(paddedLen - 4, bitLen >>> 0, false);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);

    for (let offset = 0; offset < paddedLen; offset += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
        const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    const out = new Uint8Array(32);
    const outView = new DataView(out.buffer);
    [h0, h1, h2, h3, h4, h5, h6, h7].forEach((val, idx) => outView.setUint32(idx * 4, val, false));
    return out;
  }

  function bytesToHex(bytes) {
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  function sha256Hex(str) {
    return bytesToHex(sha256Bytes(utf8Bytes(String(str))));
  }

  function hmacSha256Hex(secret, message) {
    const cleanSecret = String(secret || '').trim();
    if (!cleanSecret) {
      throw new Error('La clave secreta HMAC-SHA256 es obligatoria.');
    }
    const blockSize = 64;
    let keyBytes = utf8Bytes(cleanSecret);
    if (keyBytes.length > blockSize) keyBytes = sha256Bytes(keyBytes);
    const key = new Uint8Array(blockSize);
    key.set(keyBytes);

    const oPad = new Uint8Array(blockSize);
    const iPad = new Uint8Array(blockSize);
    for (let i = 0; i < blockSize; i++) {
      oPad[i] = key[i] ^ 0x5c;
      iPad[i] = key[i] ^ 0x36;
    }

    const msgBytes = utf8Bytes(String(message));
    const inner = new Uint8Array(blockSize + msgBytes.length);
    inner.set(iPad);
    inner.set(msgBytes, blockSize);
    const innerHash = sha256Bytes(inner);

    const outer = new Uint8Array(blockSize + innerHash.length);
    outer.set(oPad);
    outer.set(innerHash, blockSize);
    const finalHash = sha256Bytes(outer);

    return bytesToHex(finalHash).toUpperCase();
  }

  function constantTimeEqual(a, b) {
    const sa = String(a || '');
    const sb = String(b || '');
    if (sa.length !== sb.length) return false;
    let diff = 0;
    for (let i = 0; i < sa.length; i++) diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
    return diff === 0;
  }

  function secureRandomBytes(length) {
    const buf = new Uint8Array(length);
    if (global.crypto && typeof global.crypto.getRandomValues === 'function') {
      global.crypto.getRandomValues(buf);
    } else {
      for (let i = 0; i < length; i++) buf[i] = Math.floor(Math.random() * 256);
    }
    return buf;
  }

  function secureRandomHex(byteLength) {
    return bytesToHex(secureRandomBytes(byteLength || 16));
  }

  function hashPassword(password, salt) {
    const s = String(salt || '');
    let hash = sha256Hex(`${s}:${String(password || '')}`);
    for (let i = 0; i < 4096; i++) {
      hash = sha256Hex(`${hash}:${s}:${i}`);
    }
    return hash;
  }

  function isValidYYMMDD(yymmdd) {
    if (!/^\d{6}$/.test(yymmdd)) return false;
    const yy = Number(yymmdd.slice(0, 2));
    const mm = Number(yymmdd.slice(2, 4));
    const dd = Number(yymmdd.slice(4, 6));
    if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return false;
    const fullYear = 2000 + yy;
    const d = new Date(Date.UTC(fullYear, mm - 1, dd));
    return d.getUTCFullYear() === fullYear && d.getUTCMonth() === mm - 1 && d.getUTCDate() === dd;
  }

  function normalizeSerial(raw) {
    return String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
  }

  function generateSerial(days, secret) {
    const cleanSecret = String(secret || '').trim();
    if (!cleanSecret) {
      throw new Error('Configura tu clave secreta HMAC-SHA256 en Configuración antes de emitir seriales.');
    }
    const cleanDays = Math.max(1, Math.min(365, Math.floor(Number(days) || 30)));
    const now = new Date();
    const yymmdd =
      String(now.getFullYear()).slice(-2) +
      String(now.getMonth() + 1).padStart(2, '0') +
      String(now.getDate()).padStart(2, '0');
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const rand = secureRandomBytes(6);
    let nonce = '';
    for (let i = 0; i < 6; i++) nonce += alphabet[rand[i] % alphabet.length];
    const payload = `CAJITA-${cleanDays}D-${yymmdd}-${nonce}`;
    const sig = hmacSha256Hex(cleanSecret, payload).slice(0, 12);
    return `${payload}-${sig}`;
  }

  function verifySerial(rawSerial, secret) {
    const cleanSecret = String(secret || '').trim();
    if (!cleanSecret) {
      return { ok: false, error: 'Configura primero tu clave secreta HMAC-SHA256 en Configuración.' };
    }
    const normalized = normalizeSerial(rawSerial);
    const match = SERIAL_RE.exec(normalized);
    if (!match) {
      return { ok: false, error: 'Formato inválido. Debe ser CAJITA-30D-YYMMDD-XXXXXX-XXXXXXXXXXXX' };
    }
    const [, daysStr, yymmdd, nonce, sig] = match;
    const days = Number(daysStr);
    if (!Number.isFinite(days) || days < 1 || days > 365) {
      return { ok: false, error: 'Duración inválida (1-365 días).' };
    }
    if (!isValidYYMMDD(yymmdd)) {
      return { ok: false, error: 'Fecha de emisión YYMMDD inválida.' };
    }
    const payload = `CAJITA-${days}D-${yymmdd}-${nonce}`;
    const expected = hmacSha256Hex(cleanSecret, payload).slice(0, 12);
    if (!constantTimeEqual(sig, expected)) {
      return { ok: false, error: 'Firma criptográfica HMAC-SHA256 inválida.' };
    }
    return {
      ok: true,
      serial: normalized,
      days,
      issuedDate: `20${yymmdd.slice(0, 2)}-${yymmdd.slice(2, 4)}-${yymmdd.slice(4, 6)}`,
      nonce,
    };
  }

  function buildLicenseRecord(serial, days, secret, existingUsed) {
    const cleanSecret = String(secret || '').trim();
    if (!cleanSecret) {
      throw new Error('Configura tu clave secreta HMAC-SHA256 antes de emitir licencias en la nube.');
    }
    const now = new Date();
    const expires = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
    const used = Array.isArray(existingUsed) ? [...existingUsed] : [];
    if (!used.includes(serial)) used.push(serial);
    const rec = {
      serial,
      days,
      activatedAt: now.toISOString(),
      expiresAt: expires.toISOString(),
      lastSeenAt: now.getTime(),
      usedSerials: used,
    };
    const canonical = JSON.stringify({
      serial: rec.serial,
      days: Number(rec.days),
      activatedAt: rec.activatedAt,
      expiresAt: rec.expiresAt,
      lastSeenAt: Number(rec.lastSeenAt),
      usedSerials: rec.usedSerials,
    });
    rec.mac = hmacSha256Hex(cleanSecret, `REC:${canonical}`).slice(0, 24);
    return rec;
  }

  global.CajitaLicense = {
    sha256Hex,
    hmacSha256Hex,
    constantTimeEqual,
    secureRandomHex,
    hashPassword,
    normalizeSerial,
    generateSerial,
    verifySerial,
    buildLicenseRecord,
  };
})(window);
