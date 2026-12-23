const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const BASE58_INDEX = new Map();
for (let i = 0; i < BASE58_ALPHABET.length; i++) BASE58_INDEX.set(BASE58_ALPHABET[i], i);

const K = [
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
];

function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

function sha256Bytes(input) {
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const l = input.length;
  const total = (((l + 9) + 63) >> 6) << 6;
  const msg = new Uint8Array(total);
  for (let i = 0; i < l; i++) msg[i] = input[i];
  msg[l] = 0x80;
  const dv = new DataView(msg.buffer);
  const bitLen = l * 8;
  dv.setUint32(total - 8, Math.floor(bitLen / 0x100000000));
  dv.setUint32(total - 4, bitLen >>> 0);
  const w = new Uint32Array(64);
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) odv.setUint32(i * 4, H[i] >>> 0);
  return out;
}

function base58Decode(input) {
  if (typeof input !== 'string' || input.length === 0) return null;
  let num = 0n;
  for (const ch of input) {
    const idx = BASE58_INDEX.get(ch);
    if (idx === undefined) return null;
    num = num * 58n + BigInt(idx);
  }
  let zeros = 0;
  while (zeros < input.length && input[zeros] === '1') zeros++;
  const hex = num === 0n ? '' : num.toString(16);
  const bodyLen = (hex.length + 1) >> 1;
  const out = new Uint8Array(zeros + bodyLen);
  for (let i = 0; i < hex.length; i += 2) {
    out[zeros + (i >> 1)] = parseInt(hex.substr(i, 2), 16) || 0;
  }
  return out;
}

function isEvmAddress(address) {
  return typeof address === 'string' && /^0x[0-9a-fA-F]{40}$/.test(address);
}

function isSolanaAddress(address) {
  if (typeof address !== 'string') return false;
  if (address.length < 32 || address.length > 44) return false;
  if (!/^[1-9A-HJ-NP-Za-km-z]+$/.test(address)) return false;
  const decoded = base58Decode(address);
  return !!decoded && decoded.length === 32;
}

function isTronAddress(address) {
  if (typeof address !== 'string') return false;
  if (address.length !== 34 || address.charCodeAt(0) !== 84) return false;
  const decoded = base58Decode(address);
  if (!decoded || decoded.length !== 25 || decoded[0] !== 0x41) return false;
  const payload = decoded.subarray(0, 21);
  const checksum = decoded.subarray(21, 25);
  const h1 = sha256Bytes(payload);
  const h2 = sha256Bytes(h1);
  for (let i = 0; i < 4; i++) if (checksum[i] !== h2[i]) return false;
  return true;
}

function isGenericAddress(address) {
  if (typeof address !== 'string') return false;
  const a = address.trim();
  if (/^0x[0-9a-fA-F]{16,64}$/.test(a)) return true;
  if (/^[0-9a-fA-F]{32,}$/.test(a)) return true;
  if (/^[1-9A-HJ-NP-Za-km-z]{26,45}$/.test(a)) {
    const decoded = base58Decode(a);
    return !!decoded && decoded.length >= 20 && decoded.length <= 40;
  }
  return false;
}

function networkKind(network, chain) {
  const chainStr = chain ? String(chain).trim().toLowerCase() : '';
  if (chainStr === 'solana') return 'solana';
  if (chainStr === 'tron') return 'tron';
  if (chainStr === 'evm') return 'evm';
  const nameStr = network ? String(network).trim().toLowerCase() : '';
  if (nameStr === 'solana') return 'solana';
  if (nameStr === 'tron') return 'tron';
  if (['ethereum','arbitrum','bnb smart chain','base','optimism','polygon'].includes(nameStr)) return 'evm';
  return 'generic';
}

export function validateAddress(address, network, chain) {
  const trimmed = address == null ? '' : String(address).trim();
  if (!trimmed) return { valid: false, empty: true, message: 'Please enter a recipient wallet address' };
  const kind = networkKind(network, chain);
  let ok = false;
  if (kind === 'evm') ok = isEvmAddress(trimmed);
  else if (kind === 'solana') ok = isSolanaAddress(trimmed);
  else if (kind === 'tron') ok = isTronAddress(trimmed);
  else ok = isGenericAddress(trimmed);
  return ok ? { valid: true, empty: false, message: 'Valid wallet address' } : { valid: false, empty: false, message: 'Invalid address for selected network' };
}

export function isValidAddress(address, network, chain) {
  return validateAddress(address, network, chain).valid;
}
