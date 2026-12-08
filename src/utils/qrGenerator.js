/**
 * Lightweight pure-JS QR Code matrix generator (Byte mode, ECC Level L, Versions 1-6).
 * Produces an exact standard-compliant QR boolean matrix for rendering crisp SVG QR codes offline.
 */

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
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function getGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function computeEcc(data, eccLen) {
  const gen = getGeneratorPoly(eccLen);
  const res = new Uint8Array(data.length + eccLen);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

// Version specs for ECC Level L (single block for v1-v5, 2 blocks for v6)
const VERSION_SPECS_L = [
  null,
  { size: 21, totalData: 19, eccPerBlock: 7, blocks: 1, align: [] },
  { size: 25, totalData: 34, eccPerBlock: 10, blocks: 1, align: [6, 18] },
  { size: 29, totalData: 55, eccPerBlock: 15, blocks: 1, align: [6, 22] },
  { size: 33, totalData: 80, eccPerBlock: 20, blocks: 1, align: [6, 26] },
  { size: 37, totalData: 108, eccPerBlock: 26, blocks: 1, align: [6, 30] },
  { size: 41, totalData: 136, eccPerBlock: 18, blocks: 2, align: [6, 34] },
];

function selectVersion(byteLen) {
  for (let v = 1; v < VERSION_SPECS_L.length; v++) {
    const capacity = VERSION_SPECS_L[v].totalData - 2; // 4-bit mode + 8-bit length + 4-bit terminator = 2 bytes overhead
    if (byteLen <= capacity) return v;
  }
  return 6;
}

function buildBitStream(bytes, version) {
  const spec = VERSION_SPECS_L[version];
  const maxBytes = spec.totalData - 2;
  const payload = bytes.slice(0, maxBytes);
  const bits = [];

  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  // Mode: Byte (0100)
  pushBits(0b0100, 4);
  // Character count (8 bits for versions 1-9)
  pushBits(payload.length, 8);
  for (const b of payload) {
    pushBits(b, 8);
  }
  // Terminator (up to 4 zeros)
  const targetBits = spec.totalData * 8;
  for (let i = 0; i < 4 && bits.length < targetBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const data = new Uint8Array(spec.totalData);
  for (let i = 0; i < bits.length / 8; i++) {
    let byte = 0;
    for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i * 8 + b];
    data[i] = byte;
  }

  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  for (let i = bits.length / 8; i < spec.totalData; i++) {
    data[i] = padBytes[padIdx % 2];
    padIdx++;
  }

  // Split into blocks and compute ECC
  const blockSize = Math.floor(spec.totalData / spec.blocks);
  const dataBlocks = [];
  const eccBlocks = [];
  for (let b = 0; b < spec.blocks; b++) {
    const slice = data.slice(b * blockSize, (b + 1) * blockSize);
    dataBlocks.push(slice);
    eccBlocks.push(computeEcc(slice, spec.eccPerBlock));
  }

  const outBits = [];
  const maxDataLen = Math.max(...dataBlocks.map((d) => d.length));
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) {
      if (i < blk.length) {
        for (let bit = 7; bit >= 0; bit--) outBits.push((blk[i] >> bit) & 1);
      }
    }
  }
  for (let i = 0; i < spec.eccPerBlock; i++) {
    for (const blk of eccBlocks) {
      for (let bit = 7; bit >= 0; bit--) outBits.push((blk[i] >> bit) & 1);
    }
  }
  return outBits;
}

function placeFinder(grid, reserved, row, col) {
  const size = grid.length;
  for (let r = -1; r <= 7; r++) {
    for (let c = -1; c <= 7; c++) {
      const rr = row + r;
      const cc = col + c;
      if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
      reserved[rr][cc] = true;
      if (r === -1 || r === 7 || c === -1 || c === 7) {
        grid[rr][cc] = 0;
      } else if (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4)) {
        grid[rr][cc] = 1;
      } else {
        grid[rr][cc] = 0;
      }
    }
  }
}

function placeAlignment(grid, reserved, row, col) {
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      reserved[row + r][col + c] = true;
      const dist = Math.max(Math.abs(r), Math.abs(c));
      grid[row + r][col + c] = dist === 2 || dist === 0 ? 1 : 0;
    }
  }
}

function getFormatBits(maskIdx) {
  // ECC Level L (01) + 3-bit mask -> 5-bit data, BCH(15,5) + XOR 0x5412
  const data = (0b01 << 3) | maskIdx;
  let rem = data << 10;
  const gen = 0b10100110111;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) rem ^= gen << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function applyFormat(grid, maskIdx) {
  const size = grid.length;
  const fmt = getFormatBits(maskIdx);
  for (let i = 0; i < 15; i++) {
    const bit = (fmt >> i) & 1;
    // Vertical copy (bottom-left and top-left)
    if (i < 6) grid[i][8] = bit;
    else if (i < 8) grid[i + 1][8] = bit;
    else grid[size - 15 + i][8] = bit;

    // Horizontal copy
    if (i < 8) grid[8][size - 1 - i] = bit;
    else if (i < 9) grid[8][15 - i] = bit;
    else grid[8][14 - i] = bit;
  }
  grid[size - 8][8] = 1; // Dark module
}

function scoreMask(grid) {
  const size = grid.length;
  let penalty = 0;
  // Horizontal & vertical runs
  for (let r = 0; r < size; r++) {
    let runH = 1;
    let runV = 1;
    for (let c = 1; c < size; c++) {
      if (grid[r][c] === grid[r][c - 1]) runH++;
      else {
        if (runH >= 5) penalty += 3 + (runH - 5);
        runH = 1;
      }
      if (grid[c][r] === grid[c - 1][r]) runV++;
      else {
        if (runV >= 5) penalty += 3 + (runV - 5);
        runV = 1;
      }
    }
    if (runH >= 5) penalty += 3 + (runH - 5);
    if (runV >= 5) penalty += 3 + (runV - 5);
  }
  return penalty;
}

/**
 * Generates a QR Code boolean matrix (`true` = dark module, `false` = light module).
 * @param {string} text
 * @returns {boolean[][]}
 */
export function generateQrMatrix(text) {
  const encoder = new TextEncoder();
  const bytes = Array.from(encoder.encode(String(text || 'RAILMATE')));
  const version = selectVersion(bytes.length);
  const spec = VERSION_SPECS_L[version];
  const size = spec.size;

  const baseGrid = Array.from({ length: size }, () => new Uint8Array(size));
  const reserved = Array.from({ length: size }, () => new Array(size).fill(false));

  placeFinder(baseGrid, reserved, 0, 0);
  placeFinder(baseGrid, reserved, 0, size - 7);
  placeFinder(baseGrid, reserved, size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const bit = i % 2 === 0 ? 1 : 0;
    baseGrid[6][i] = bit;
    reserved[6][i] = true;
    baseGrid[i][6] = bit;
    reserved[i][6] = true;
  }

  // Alignment pattern
  if (spec.align.length >= 2) {
    const pos = spec.align[1];
    placeAlignment(baseGrid, reserved, pos, pos);
  }

  // Reserve format info areas + dark module
  for (let i = 0; i < 9; i++) {
    if (i < size) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 1 - i] = true;
    reserved[size - 1 - i][8] = true;
  }
  reserved[size - 8][8] = true;

  // Place data bits in zig-zag
  const bits = buildBitStream(bytes, version);
  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--; // Skip vertical timing column
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!reserved[r][c]) {
          baseGrid[r][c] = bitIdx < bits.length ? bits[bitIdx++] : 0;
        }
      }
    }
    upward = !upward;
  }

  // Evaluate masks 0..7 and pick lowest penalty
  const maskFns = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];

  let bestGrid = null;
  let bestScore = Infinity;

  for (let m = 0; m < 8; m++) {
    const candidate = baseGrid.map((row) => new Uint8Array(row));
    const fn = maskFns[m];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!reserved[r][c] && fn(r, c)) {
          candidate[r][c] ^= 1;
        }
      }
    }
    applyFormat(candidate, m);
    const sc = scoreMask(candidate);
    if (sc < bestScore) {
      bestScore = sc;
      bestGrid = candidate;
    }
  }

  return bestGrid.map((row) => Array.from(row, (v) => v === 1));
}
