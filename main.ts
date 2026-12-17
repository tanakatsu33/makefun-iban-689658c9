import { readFileSync, writeFileSync, readdirSync } from "node:fs";

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
let name = "";
for (const f of readdirSync(inDir)) {
  if (f.endsWith(".in")) { name = f; break; }
}
const src = readFileSync(inDir + "/" + name);
const n = src.length;

// The moved head has six digits: two letters worth 2 digits each, then two digits.
// Thus 10^6 = 100*100*10*10, and its affine multiplier is 10^6 mod 97.
const M = 1000000 % 97;

function run(src: Buffer, n: number): Uint8Array {
  let cap = (n >> 1) + 64;
  let out = Buffer.allocUnsafe(cap);
  let o = 0;
  let i = 0;
  while (i < n) {
    // ---- head: first four non-space chars must be L L D D ----
    let p = 0;   // non-space chars consumed
    let c1 = 0;  // first letter (0 = not a letter -> XX)
    let c2 = 0;
    let ok = 1;  // pattern still ok
    let C = 0;   // raw head value: (v1*100+v2)*100 + d1*10 + d2
    let r = 0;   // body accumulator, lazily reduced mod 97
    let ch = 10;
    while (i < n) {
      ch = src[i];
      if (ch === 32) { i++; continue; }
      if (ch === 10 || p === 4) break;
      const up = ch & 0xdf;        // bytes >= 128 keep bit 7, never 65..90
      if (p < 2) {
        if (up < 65 || up > 90) { ok = 0; break; }
        if (p === 0) c1 = up; else c2 = up;
        C = C * 100 + up - 55;
      } else {
        const d = ch - 48;
        if (d < 0 || d > 9) { ok = 0; break; }
        C = C * 10 + d;
      }
      p++; i++;
    }
    if (i >= n) ch = 10;
    if (ok === 1 && ch !== 10) {
      // ---- body: tight loop over alphanumerics and spaces ----
      const s = i;
      let sp = 0;
      while (i < n) {
        ch = src[i];
        const d = ch - 48;
        if (d >= 0 && d <= 9) r = r * 10 + d;
        else {
          const u = (ch & 0xdf) - 65;
          if (u >= 0 && u <= 25) r = r * 100 + u + 10;
          else if (ch === 32) sp++;
          else break;
        }
        if (r >= 10000000) r = r % 97;
        i++;
      }
      p += i - s - sp;
      if (i >= n) ch = 10;
      if (ch !== 10) ok = 0;
    }
    if (ch !== 10) {
      // invalid byte: skip to end of line natively
      const j = src.indexOf(10, i);
      i = j < 0 ? n : j;
    }
    i++; // consume LF (or step past end)
    // ---- emit "CC VALID\n" / "CC INVALID\n" ----
    {
      if (o + 11 > cap) {
        cap = cap * 2;
        const nb = Buffer.allocUnsafe(cap);
        out.copy(nb, 0, 0, o);
        out = nb;
      }
      if (c1 !== 0 && c2 !== 0) {
        out[o] = c1; out[o + 1] = c2;
      } else {
        out[o] = 88; out[o + 1] = 88; ok = 0;
      }
      out[o + 2] = 32;
      if (ok === 1 && p >= 15 && p <= 34 && ((r % 97) * M + C) % 97 === 1) {
        out[o + 3] = 86; out[o + 4] = 65; out[o + 5] = 76; out[o + 6] = 73; out[o + 7] = 68; out[o + 8] = 10;
        o += 9;
      } else {
        out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65; out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
        o += 11;
      }
    }
  }
  return out.subarray(0, o);
}

writeFileSync(outDir + "/" + name.slice(0, -3) + ".out", run(src, n));
