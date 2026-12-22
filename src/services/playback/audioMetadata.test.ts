import assert from 'node:assert/strict';
import test from 'node:test';
import {
  deriveQualityLabel,
  formatAudioMetaSummary,
  parseFlacStreamInfo,
  parseWavHeader,
} from './audioMetadata.ts';

function buildFlacHeader(opts: {
  sampleRate: number;
  channels: number;
  bitDepth: number;
  totalSamples: number;
}): Uint8Array {
  const bytes = new Uint8Array(42);
  // "fLaC"
  bytes[0] = 0x66;
  bytes[1] = 0x4c;
  bytes[2] = 0x61;
  bytes[3] = 0x43;
  // Last metadata block flag (0x80) | block type 0 (STREAMINFO)
  bytes[4] = 0x80;
  // Block length = 34
  bytes[5] = 0x00;
  bytes[6] = 0x00;
  bytes[7] = 0x22;

  // STREAMINFO starts at offset 8; sampleRate/channels/bitDepth/totalSamples at offset 18
  const o = 18;
  bytes[o] = (opts.sampleRate >> 12) & 0xff;
  bytes[o + 1] = (opts.sampleRate >> 4) & 0xff;
  const chBits = (opts.channels - 1) & 0x07;
  const bpsBits = (opts.bitDepth - 1) & 0x1f;
  bytes[o + 2] = ((opts.sampleRate & 0x0f) << 4) | (chBits << 1) | ((bpsBits >> 4) & 0x01);
  const totalHigh = Math.floor(opts.totalSamples / 0x100000000) & 0x0f;
  bytes[o + 3] = ((bpsBits & 0x0f) << 4) | totalHigh;
  const totalLow = opts.totalSamples >>> 0;
  bytes[o + 4] = (totalLow >>> 24) & 0xff;
  bytes[o + 5] = (totalLow >>> 16) & 0xff;
  bytes[o + 6] = (totalLow >>> 8) & 0xff;
  bytes[o + 7] = totalLow & 0xff;
  return bytes;
}

function buildWavHeader(opts: {
  sampleRate: number;
  channels: number;
  bitDepth: number;
  dataBytes: number;
}): Uint8Array {
  const bytes = new Uint8Array(44);
  const view = new DataView(bytes.buffer);
  const byteRate = opts.sampleRate * opts.channels * (opts.bitDepth / 8);
  const blockAlign = opts.channels * (opts.bitDepth / 8);
  // RIFF....WAVE
  bytes.set([0x52, 0x49, 0x46, 0x46], 0);
  view.setUint32(4, 36 + opts.dataBytes, true);
  bytes.set([0x57, 0x41, 0x56, 0x45], 8);
  // fmt 
  bytes.set([0x66, 0x6d, 0x74, 0x20], 12);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, opts.channels, true);
  view.setUint32(24, opts.sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, opts.bitDepth, true);
  // data
  bytes.set([0x64, 0x61, 0x74, 0x61], 36);
  view.setUint32(40, opts.dataBytes, true);
  return bytes;
}

test('parses FLAC 16-bit / 44.1 kHz STREAMINFO accurately as Lossless (not Hi-Res)', () => {
  const header = buildFlacHeader({
    sampleRate: 44_100,
    channels: 2,
    bitDepth: 16,
    totalSamples: 44_100 * 10,
  });
  const meta = parseFlacStreamInfo(header, 1_100_000);
  assert.ok(meta);
  assert.equal(meta.codec, 'FLAC');
  assert.equal(meta.bitDepth, 16);
  assert.equal(meta.sampleRate, 44_100);
  assert.equal(meta.channels, 2);
  assert.equal(meta.durationSeconds, 10);
  assert.equal(meta.bitrateKbps, 880);
  assert.equal(meta.qualityLabel, 'Lossless');
  assert.equal(meta.isHiRes, false);
  assert.equal(meta.verified, true);
  assert.equal(formatAudioMetaSummary(meta), 'FLAC · 16-bit · 44.1 kHz');
});

test('parses FLAC 24-bit / 96 kHz STREAMINFO accurately as Hi-Res Lossless', () => {
  const header = buildFlacHeader({
    sampleRate: 96_000,
    channels: 2,
    bitDepth: 24,
    totalSamples: 96_000 * 120,
  });
  const meta = parseFlacStreamInfo(header, 45_000_000);
  assert.ok(meta);
  assert.equal(meta.codec, 'FLAC');
  assert.equal(meta.bitDepth, 24);
  assert.equal(meta.sampleRate, 96_000);
  assert.equal(meta.qualityLabel, 'Hi-Res Lossless');
  assert.equal(meta.isHiRes, true);
  assert.equal(formatAudioMetaSummary(meta), 'FLAC · 24-bit · 96 kHz');
});

test('parses WAV 24-bit / 48 kHz header accurately', () => {
  const header = buildWavHeader({
    sampleRate: 48_000,
    channels: 2,
    bitDepth: 24,
    dataBytes: 48_000 * 6 * 5,
  });
  const meta = parseWavHeader(header);
  assert.ok(meta);
  assert.equal(meta.codec, 'WAV');
  assert.equal(meta.bitDepth, 24);
  assert.equal(meta.sampleRate, 48_000);
  assert.equal(meta.bitrateKbps, 2304);
  assert.equal(meta.isHiRes, true);
});

test('never fakes Hi-Res label without verified lossless metadata', () => {
  assert.deepEqual(deriveQualityLabel({ codec: 'MP3', bitrateKbps: 320 }), {
    qualityLabel: '320 kbps',
    isHiRes: false,
  });
  assert.deepEqual(deriveQualityLabel({ codec: 'FLAC' }), {
    isHiRes: false,
  });
  assert.equal(parseFlacStreamInfo(new Uint8Array([0x00, 0x01, 0x02])), null);
});
