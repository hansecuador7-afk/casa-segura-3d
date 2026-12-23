import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSirenWavBlob, detectIOS } from '../src/audio.js';

test('el WAV de la sirena es un PCM mono válido de 2,28 s', async () => {
  const blob = createSirenWavBlob();
  assert.equal(blob.type, 'audio/wav');
  const ab = await blob.arrayBuffer();
  const v = new DataView(ab);
  const fourcc = (off) => String.fromCharCode(v.getUint8(off), v.getUint8(off + 1), v.getUint8(off + 2), v.getUint8(off + 3));

  assert.equal(fourcc(0), 'RIFF');
  assert.equal(fourcc(8), 'WAVE');
  assert.equal(fourcc(12), 'fmt ');
  assert.equal(fourcc(36), 'data');
  assert.equal(v.getUint16(20, true), 1, 'PCM');
  assert.equal(v.getUint16(22, true), 1, 'mono');
  assert.equal(v.getUint32(24, true), 22050);
  assert.equal(v.getUint16(34, true), 16);

  const dataBytes = v.getUint32(40, true);
  assert.equal(dataBytes, ab.byteLength - 44);
  assert.equal(v.getUint32(4, true), 36 + dataBytes);
  assert.equal(dataBytes / 2, 50274);

  // Cada segmento de 0,38 s debe tener señal y los extremos deben quedar cerca de cero.
  const segLen = Math.round(22050 * 0.38);
  for (let s = 0; s < 6; s++) {
    let peak = 0;
    for (let i = 0; i < segLen; i++) peak = Math.max(peak, Math.abs(v.getInt16(44 + (s * segLen + i) * 2, true)));
    assert.ok(peak > 4000, `el segmento ${s} debe tener señal`);
    const first = Math.abs(v.getInt16(44 + s * segLen * 2, true));
    const last = Math.abs(v.getInt16(44 + (s * segLen + segLen - 1) * 2, true));
    assert.ok(first < 400 && last < 400, `el segmento ${s} debe empezar y terminar suave (sin clics)`);
  }
});

test('detectIOS reconoce iPhone, iPad y iPadOS en modo escritorio', () => {
  assert.equal(detectIOS({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15', platform: 'iPhone', maxTouchPoints: 5 }), true);
  assert.equal(detectIOS({ userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)', platform: 'iPad', maxTouchPoints: 5 }), true);
  assert.equal(detectIOS({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari', platform: 'MacIntel', maxTouchPoints: 5 }), true);
  assert.equal(detectIOS({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome', platform: 'Win32', maxTouchPoints: 0 }), false);
  assert.equal(detectIOS({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari', platform: 'MacIntel', maxTouchPoints: 0 }), false);
  assert.equal(detectIOS({ userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome Mobile', platform: 'Linux armv8l', maxTouchPoints: 5 }), false);
  assert.equal(detectIOS(null), false);
});
