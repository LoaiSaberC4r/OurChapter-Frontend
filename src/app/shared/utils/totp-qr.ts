// Self-contained ISO/IEC 18004 QR Code encoder (Byte mode, ECC Level M, Versions 1-10)
// Renders authenticator enrollment URIs completely offline with zero external requests.

interface VersionSpec {
  readonly version: number;
  readonly size: number;
  readonly ecPerBlock: number;
  readonly g1Blocks: number;
  readonly g1Data: number;
  readonly g2Blocks: number;
  readonly g2Data: number;
  readonly alignments: readonly number[];
}

const VERSIONS: readonly VersionSpec[] = [
  {
    version: 1,
    size: 21,
    ecPerBlock: 10,
    g1Blocks: 1,
    g1Data: 16,
    g2Blocks: 0,
    g2Data: 0,
    alignments: [],
  },
  {
    version: 2,
    size: 25,
    ecPerBlock: 16,
    g1Blocks: 1,
    g1Data: 28,
    g2Blocks: 0,
    g2Data: 0,
    alignments: [6, 18],
  },
  {
    version: 3,
    size: 29,
    ecPerBlock: 26,
    g1Blocks: 1,
    g1Data: 44,
    g2Blocks: 0,
    g2Data: 0,
    alignments: [6, 22],
  },
  {
    version: 4,
    size: 33,
    ecPerBlock: 18,
    g1Blocks: 2,
    g1Data: 32,
    g2Blocks: 0,
    g2Data: 0,
    alignments: [6, 26],
  },
  {
    version: 5,
    size: 37,
    ecPerBlock: 24,
    g1Blocks: 2,
    g1Data: 43,
    g2Blocks: 0,
    g2Data: 0,
    alignments: [6, 30],
  },
  {
    version: 6,
    size: 41,
    ecPerBlock: 16,
    g1Blocks: 4,
    g1Data: 27,
    g2Blocks: 0,
    g2Data: 0,
    alignments: [6, 34],
  },
  {
    version: 7,
    size: 45,
    ecPerBlock: 18,
    g1Blocks: 4,
    g1Data: 31,
    g2Blocks: 0,
    g2Data: 0,
    alignments: [6, 22, 38],
  },
  {
    version: 8,
    size: 49,
    ecPerBlock: 22,
    g1Blocks: 2,
    g1Data: 38,
    g2Blocks: 2,
    g2Data: 39,
    alignments: [6, 24, 42],
  },
  {
    version: 9,
    size: 53,
    ecPerBlock: 22,
    g1Blocks: 3,
    g1Data: 36,
    g2Blocks: 2,
    g2Data: 37,
    alignments: [6, 26, 46],
  },
  {
    version: 10,
    size: 57,
    ecPerBlock: 26,
    g1Blocks: 4,
    g1Data: 43,
    g2Blocks: 1,
    g2Data: 44,
    alignments: [6, 28, 50],
  },
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255] ?? 0;
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[(GF_LOG[a] ?? 0) + (GF_LOG[b] ?? 0)] ?? 0;
}

function rsGenerator(degree: number): Uint8Array {
  let poly: Uint8Array = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i] ?? 1;
    for (let j = 0; j < poly.length; j++) {
      const value = poly[j] ?? 0;
      next[j] = (next[j] ?? 0) ^ value;
      next[j + 1] = (next[j + 1] ?? 0) ^ gfMul(value, factor);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGenerator(ecCount);
  const remainder = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = (data[i] ?? 0) ^ (remainder[0] ?? 0);
    for (let j = 0; j < ecCount - 1; j++) remainder[j] = remainder[j + 1] ?? 0;
    remainder[ecCount - 1] = 0;
    for (let j = 0; j < ecCount; j++) {
      remainder[j] = (remainder[j] ?? 0) ^ gfMul(gen[j + 1] ?? 0, factor);
    }
  }
  return remainder;
}

function selectVersion(byteLength: number): VersionSpec {
  for (const spec of VERSIONS) {
    const countBits = spec.version <= 9 ? 8 : 16;
    const totalDataBytes = spec.g1Blocks * spec.g1Data + spec.g2Blocks * spec.g2Data;
    const capacityBits = totalDataBytes * 8;
    const neededBits = 4 + countBits + byteLength * 8;
    if (neededBits <= capacityBits) return spec;
  }
  throw new RangeError('QR payload exceeds supported version capacity');
}

function encodeDataCodewords(bytes: Uint8Array, spec: VersionSpec): Uint8Array {
  const totalData = spec.g1Blocks * spec.g1Data + spec.g2Blocks * spec.g2Data;
  const bits: number[] = [];
  const push = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };
  push(0b0100, 4); // Byte mode
  push(bytes.length, spec.version <= 9 ? 8 : 16);
  for (const b of bytes) push(b, 8);
  const capacityBits = totalData * 8;
  const terminator = Math.min(4, capacityBits - bits.length);
  push(0, terminator);
  while (bits.length % 8 !== 0) bits.push(0);
  const codewords = new Uint8Array(totalData);
  let idx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | (bits[i + j] ?? 0);
    codewords[idx++] = byte;
  }
  const pad = [0xec, 0x11];
  let padIndex = 0;
  while (idx < totalData) {
    codewords[idx++] = pad[padIndex % 2] ?? 0xec;
    padIndex++;
  }
  return codewords;
}

function interleave(codewords: Uint8Array, spec: VersionSpec): Uint8Array {
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;
  for (let i = 0; i < spec.g1Blocks; i++) {
    const block = codewords.slice(offset, offset + spec.g1Data);
    offset += spec.g1Data;
    dataBlocks.push(block);
    ecBlocks.push(rsEncode(block, spec.ecPerBlock));
  }
  for (let i = 0; i < spec.g2Blocks; i++) {
    const block = codewords.slice(offset, offset + spec.g2Data);
    offset += spec.g2Data;
    dataBlocks.push(block);
    ecBlocks.push(rsEncode(block, spec.ecPerBlock));
  }
  const maxData = Math.max(spec.g1Data, spec.g2Data);
  const totalBytes =
    spec.g1Blocks * (spec.g1Data + spec.ecPerBlock) +
    spec.g2Blocks * (spec.g2Data + spec.ecPerBlock);
  const out = new Uint8Array(totalBytes);
  let pos = 0;
  for (let i = 0; i < maxData; i++) {
    for (const block of dataBlocks) {
      if (i < block.length) out[pos++] = block[i] ?? 0;
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const block of ecBlocks) {
      out[pos++] = block[i] ?? 0;
    }
  }
  return out;
}

function formatBits(maskPattern: number): number {
  const data = (0b00 << 3) | (maskPattern & 0x7); // ECC Level M = 00
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if (rem & (1 << i)) rem ^= 0x537 << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function versionBits(version: number): number {
  let rem = version << 12;
  for (let i = 17; i >= 12; i--) {
    if (rem & (1 << i)) rem ^= 0x1f25 << (i - 12);
  }
  return (version << 12) | rem;
}

function maskCondition(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

function buildMatrix(spec: VersionSpec, stream: Uint8Array, mask: number): Uint8Array {
  const n = spec.size;
  const grid = new Uint8Array(n * n);
  const reserved = new Uint8Array(n * n);
  const set = (r: number, c: number, dark: boolean, isFunc = true) => {
    if (r < 0 || r >= n || c < 0 || c >= n) return;
    const idx = r * n + c;
    grid[idx] = dark ? 1 : 0;
    if (isFunc) reserved[idx] = 1;
  };
  const placeFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= n || c < 0 || c >= n) continue;
        const border = dr === -1 || dr === 7 || dc === -1 || dc === 7;
        const outer = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        set(r, c, !border && (outer || inner));
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, n - 7);
  placeFinder(n - 7, 0);

  for (let i = 8; i < n - 8; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  set(4 * spec.version + 9, 8, true);

  for (const r of spec.alignments) {
    for (const c of spec.alignments) {
      if (reserved[r * n + c]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          set(r + dr, c + dc, dist !== 1);
        }
      }
    }
  }

  // Reserve format areas
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      reserved[8 * n + i] = 1;
      reserved[i * n + 8] = 1;
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8 * n + (n - 1 - i)] = 1;
    reserved[(n - 1 - i) * n + 8] = 1;
  }

  // Place version info for v >= 7
  if (spec.version >= 7) {
    const bits = versionBits(spec.version);
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) === 1;
      const a = Math.floor(i / 3);
      const b = n - 11 + (i % 3);
      set(a, b, dark);
      set(b, a, dark);
    }
  }

  // Place data bits in zigzag columns
  let bitIdx = 0;
  const totalBits = stream.length * 8;
  let upward = true;
  for (let col = n - 1; col >= 1; col -= 2) {
    if (col === 6) col = 5;
    for (let step = 0; step < n; step++) {
      const row = upward ? n - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        const idx = row * n + c;
        if (reserved[idx]) continue;
        let bit = false;
        if (bitIdx < totalBits) {
          const byte = stream[bitIdx >>> 3] ?? 0;
          bit = ((byte >>> (7 - (bitIdx & 7))) & 1) === 1;
          bitIdx++;
        }
        grid[idx] = bit !== maskCondition(mask, row, c) ? 1 : 0;
      }
    }
    upward = !upward;
  }

  // Write format info
  const fmt = formatBits(mask);
  const fbit = (i: number) => ((fmt >>> i) & 1) === 1;
  for (let i = 0; i <= 5; i++) set(8, i, fbit(14 - i));
  set(8, 7, fbit(8));
  set(8, 8, fbit(7));
  set(7, 8, fbit(6));
  for (let i = 0; i <= 5; i++) set(5 - i, 8, fbit(5 - i));
  for (let i = 0; i < 8; i++) set(8, n - 1 - i, fbit(i));
  for (let i = 0; i < 7; i++) set(n - 7 + i, 8, fbit(14 - i));

  return grid;
}

function penalty(grid: Uint8Array, n: number): number {
  let score = 0;
  const at = (r: number, c: number) => grid[r * n + c] ?? 0;
  // Rule 1: runs in rows & columns
  for (let r = 0; r < n; r++) {
    let rowRun = 1;
    let colRun = 1;
    for (let c = 1; c < n; c++) {
      if (at(r, c) === at(r, c - 1)) {
        rowRun++;
        if (rowRun === 5) score += 3;
        else if (rowRun > 5) score += 1;
      } else rowRun = 1;
      if (at(c, r) === at(c - 1, r)) {
        colRun++;
        if (colRun === 5) score += 3;
        else if (colRun > 5) score += 1;
      } else colRun = 1;
    }
  }
  // Rule 2: 2x2 blocks
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = at(r, c);
      if (v === at(r, c + 1) && v === at(r + 1, c) && v === at(r + 1, c + 1)) score += 3;
    }
  }
  // Rule 4: balance
  let dark = 0;
  for (let i = 0; i < grid.length; i++) dark += grid[i] ?? 0;
  const ratio = Math.abs((dark * 100) / grid.length - 50);
  score += Math.floor(ratio / 5) * 10;
  return score;
}

export interface QrSvgData {
  readonly size: number;
  readonly viewBox: string;
  readonly path: string;
  readonly quietZone: number;
}

export function encodeQrSvg(text: string, quietZone = 4): QrSvgData {
  const bytes = new TextEncoder().encode(text);
  const spec = selectVersion(bytes.length);
  const codewords = encodeDataCodewords(bytes, spec);
  const stream = interleave(codewords, spec);
  let bestGrid = buildMatrix(spec, stream, 0);
  let bestScore = penalty(bestGrid, spec.size);
  for (let mask = 1; mask < 8; mask++) {
    const candidate = buildMatrix(spec, stream, mask);
    const score = penalty(candidate, spec.size);
    if (score < bestScore) {
      bestScore = score;
      bestGrid = candidate;
    }
  }
  const n = spec.size;
  const segments: string[] = [];
  for (let r = 0; r < n; r++) {
    let c = 0;
    while (c < n) {
      if ((bestGrid[r * n + c] ?? 0) === 1) {
        let len = 1;
        while (c + len < n && (bestGrid[r * n + c + len] ?? 0) === 1) len++;
        segments.push(`M${c + quietZone} ${r + quietZone}h${len}v1h-${len}z`);
        c += len;
      } else {
        c++;
      }
    }
  }
  const total = n + quietZone * 2;
  return {
    size: n,
    quietZone,
    viewBox: `0 0 ${total} ${total}`,
    path: segments.join(''),
  };
}

export function buildTotpUri(secret: string, email: string, issuer = 'OurChapter'): string {
  const cleanSecret = secret.replace(/\s+/g, '').toUpperCase();
  const safeAccount = email.trim().slice(0, 80) || 'account';
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(safeAccount)}`;
  return `otpauth://totp/${label}?secret=${encodeURIComponent(cleanSecret)}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

export function formatSetupKey(secret: string): string {
  return secret
    .replace(/\s+/g, '')
    .toUpperCase()
    .replace(/(.{4})/g, '$1 ')
    .trim();
}
