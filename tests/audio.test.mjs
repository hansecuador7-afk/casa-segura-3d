import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createSirenWavBlob,
  createConfirmWavBlob,
  detectIOS,
  SILENT_WAV_DATA_URL,
} from '../src/audio.js';

test('el tono de confirmación es un WAV válido, breve y audible', async () => {
  const blob = createConfirmWavBlob();
  assert.equal(blob.type, 'audio/wav');
  const ab = await blob.arrayBuffer();
  const v = new DataView(ab);
  assert.equal(v.getUint16(20, true), 1, 'PCM');
  assert.equal(v.getUint16(22, true), 1, 'mono');
  assert.equal(v.getUint32(24, true), 22050);
  assert.equal(v.getUint16(34, true), 16);
  const dataBytes = v.getUint32(40, true);
  assert.equal(dataBytes, ab.byteLength - 44);
  const samples = dataBytes / 2;
  const dur = samples / 22050;
  assert.ok(dur > 0.35 && dur < 0.6, `duración breve (~0.43 s, fue ${dur.toFixed(2)})`);

  let peak = 0;
  let last = 0;
  for (let i = 0; i < samples; i++) {
    const s = v.getInt16(44 + i * 2, true);
    peak = Math.max(peak, Math.abs(s));
    last = s;
  }
  assert.ok(peak > 4000 && peak < 16000, `pico audible pero moderado (fue ${peak})`);
  assert.ok(Math.abs(last) < 200, 'debe terminar en silencio (sin clic)');
  assert.ok(Math.abs(v.getInt16(44, true)) < 200, 'debe empezar en silencio (sin clic)');
});

test('el WAV silencioso de desbloqueo es un PCM mono mínimo válido', () => {
  assert.ok(SILENT_WAV_DATA_URL.startsWith('data:audio/wav;base64,'));
  const buf = Buffer.from(SILENT_WAV_DATA_URL.split(',')[1], 'base64');
  assert.equal(buf.length, 48);
  assert.equal(buf.subarray(0, 4).toString(), 'RIFF');
  assert.equal(buf.subarray(8, 12).toString(), 'WAVE');
  assert.equal(buf.readUInt16LE(20), 1, 'PCM');
  assert.equal(buf.readUInt16LE(22), 1, 'mono');
  assert.equal(buf.readUInt32LE(24), 44100);
  assert.equal(buf.readUInt16LE(34), 16);
  assert.equal(buf.subarray(38, 42).toString(), 'data');
  assert.equal(buf.readUInt32LE(42), 2, 'una sola muestra');
  // Valor 1/32767: inaudible (< -90 dBFS).
  assert.ok(Math.abs(buf.readInt16LE(46)) <= 1);
});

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
