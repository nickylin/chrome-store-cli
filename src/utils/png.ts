import { deflateSync, inflateSync } from 'node:zlib';

export interface RgbaImage {
  width: number;
  height: number;
  /** length = width * height * 4 */
  data: Buffer;
}

/** Create a solid-color RGBA PNG buffer (no external deps). */
export function createSolidPng(
  width: number,
  height: number,
  rgba: [number, number, number, number] = [37, 99, 235, 255],
): Buffer {
  const img = createSolidImage(width, height, rgba);
  return encodePng(img);
}

export function createSolidImage(
  width: number,
  height: number,
  rgba: [number, number, number, number] = [37, 99, 235, 255],
): RgbaImage {
  const data = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const o = i * 4;
    data[o] = rgba[0]!;
    data[o + 1] = rgba[1]!;
    data[o + 2] = rgba[2]!;
    data[o + 3] = rgba[3]!;
  }
  return { width, height, data };
}

/** Simple gradient placeholder useful for screenshot mockups */
export function createPlaceholderImage(
  width: number,
  height: number,
  options: { title?: string; tint?: [number, number, number] } = {},
): RgbaImage {
  const [tr, tg, tb] = options.tint ?? [37, 99, 235];
  const data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const t = x / Math.max(1, width - 1);
      const u = y / Math.max(1, height - 1);
      const o = (y * width + x) * 4;
      data[o] = Math.round(tr * (0.35 + 0.65 * t));
      data[o + 1] = Math.round(tg * (0.35 + 0.65 * (1 - u)));
      data[o + 2] = Math.round(tb * (0.45 + 0.55 * u));
      data[o + 3] = 255;
    }
  }

  // Draw a light centered panel (no fonts — geometric placeholder)
  const panelW = Math.floor(width * 0.62);
  const panelH = Math.floor(height * 0.28);
  const x0 = Math.floor((width - panelW) / 2);
  const y0 = Math.floor((height - panelH) / 2);
  for (let y = y0; y < y0 + panelH; y++) {
    for (let x = x0; x < x0 + panelW; x++) {
      const o = (y * width + x) * 4;
      data[o] = 245;
      data[o + 1] = 247;
      data[o + 2] = 250;
      data[o + 3] = 255;
    }
  }
  // accent bar
  for (let y = y0; y < y0 + Math.max(8, Math.floor(panelH * 0.12)); y++) {
    for (let x = x0; x < x0 + panelW; x++) {
      const o = (y * width + x) * 4;
      data[o] = tr;
      data[o + 1] = tg;
      data[o + 2] = tb;
      data[o + 3] = 255;
    }
  }
  void options.title;
  return { width, height, data };
}

/** PNG IHDR color type: 2 = RGB, 6 = RGBA (alpha). */
export function readPngColorType(buf: Buffer): number | null {
  if (
    buf.length < 26 ||
    buf[0] !== 0x89 ||
    buf[1] !== 0x50 ||
    buf[2] !== 0x4e ||
    buf[3] !== 0x47
  ) {
    return null;
  }
  let offset = 8;
  while (offset + 8 <= buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    const data = buf.subarray(offset + 8, offset + 8 + len);
    offset += 12 + len;
    if (type === 'IHDR') {
      return data[9] ?? null;
    }
    if (type === 'IEND') break;
  }
  return null;
}

export const ICON_TRANSPARENCY_MESSAGE =
  'Extension icons should be transparent PNG (no solid app-tile background). Chrome toolbar and store listing require alpha.';

const ALPHA_TRANSPARENT = 16;
const ALPHA_OPAQUE = 240;
const COLOR_SIMILAR_THRESHOLD = 36;

export interface IconTransparencyAnalysis {
  hasAlphaChannel: boolean;
  /** At least one corner pixel has low alpha (transparent). */
  cornersTransparent: boolean;
  /** Corners + center are opaque and corners share a similar fill color. */
  likelySolidBackground: boolean;
}

export function analyzeIconTransparency(buf: Buffer): IconTransparencyAnalysis {
  const colorType = readPngColorType(buf);
  const hasAlphaChannel = colorType === 6;
  const image = decodePng(buf);
  const { width, height, data } = image;

  const cornerPoints: Array<[number, number]> = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ];
  const center: [number, number] = [Math.floor(width / 2), Math.floor(height / 2)];

  const readPixel = (x: number, y: number) => {
    const o = (y * width + x) * 4;
    return {
      r: data[o]!,
      g: data[o + 1]!,
      b: data[o + 2]!,
      a: data[o + 3]!,
    };
  };

  const cornerPixels = cornerPoints.map(([x, y]) => readPixel(x, y));
  const centerPixel = readPixel(center[0], center[1]);

  const cornersTransparent = cornerPixels.some((p) => p.a <= ALPHA_TRANSPARENT);
  const allCornersOpaque = cornerPixels.every((p) => p.a >= ALPHA_OPAQUE);
  const centerOpaque = centerPixel.a >= ALPHA_OPAQUE;

  const base = cornerPixels[0]!;
  const cornersSimilar = cornerPixels.every((p) => {
    const dr = Math.abs(p.r - base.r);
    const dg = Math.abs(p.g - base.g);
    const db = Math.abs(p.b - base.b);
    return dr + dg + db <= COLOR_SIMILAR_THRESHOLD;
  });

  const likelySolidBackground =
    !hasAlphaChannel ||
    (allCornersOpaque && centerOpaque && cornersSimilar && !cornersTransparent);

  return { hasAlphaChannel, cornersTransparent, likelySolidBackground };
}

export function encodePng(image: RgbaImage): Buffer {
  const { width, height, data } = image;
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rowSize = 1 + width * 4;
  const raw = Buffer.alloc(rowSize * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * rowSize;
    raw[rowStart] = 0;
    data.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const compressed = deflateSync(raw);

  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Decode 8-bit RGBA PNG (common case). Throws on unsupported variants. */
export function decodePng(buf: Buffer): RgbaImage {
  if (
    buf.length < 8 ||
    buf[0] !== 0x89 ||
    buf[1] !== 0x50 ||
    buf[2] !== 0x4e ||
    buf[3] !== 0x47
  ) {
    throw new Error('Not a PNG file');
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idats: Buffer[] = [];

  while (offset + 8 <= buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    const data = buf.subarray(offset + 8, offset + 8 + len);
    offset += 12 + len; // len+type+data+crc
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8]!;
      colorType = data[9]!;
    } else if (type === 'IDAT') {
      idats.push(Buffer.from(data));
    } else if (type === 'IEND') {
      break;
    }
  }

  if (!width || !height) throw new Error('Invalid PNG IHDR');
  if (bitDepth !== 8) throw new Error(`Unsupported PNG bit depth: ${bitDepth}`);
  if (![2, 6].includes(colorType)) {
    throw new Error(
      `Unsupported PNG color type ${colorType} (need RGB or RGBA). Convert to PNG RGBA first.`,
    );
  }

  const inflated = inflateSync(Buffer.concat(idats));
  const bytesPerPixel = colorType === 6 ? 4 : 3;
  const stride = 1 + width * bytesPerPixel;
  if (inflated.length < stride * height) {
    throw new Error('Corrupt PNG pixel data');
  }

  const out = Buffer.alloc(width * height * 4);
  let prev = Buffer.alloc(width * bytesPerPixel);

  for (let y = 0; y < height; y++) {
    const row = inflated.subarray(y * stride, (y + 1) * stride);
    const filter = row[0]!;
    const cur = Buffer.from(row.subarray(1));
    applyFilter(filter, cur, prev, bytesPerPixel);
    for (let x = 0; x < width; x++) {
      const si = x * bytesPerPixel;
      const di = (y * width + x) * 4;
      out[di] = cur[si]!;
      out[di + 1] = cur[si + 1]!;
      out[di + 2] = cur[si + 2]!;
      out[di + 3] = bytesPerPixel === 4 ? cur[si + 3]! : 255;
    }
    prev = cur;
  }

  return { width, height, data: out };
}

export function resizeNearest(image: RgbaImage, width: number, height: number): RgbaImage {
  const data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    const sy = Math.min(image.height - 1, Math.floor((y * image.height) / height));
    for (let x = 0; x < width; x++) {
      const sx = Math.min(image.width - 1, Math.floor((x * image.width) / width));
      const si = (sy * image.width + sx) * 4;
      const di = (y * width + x) * 4;
      data[di] = image.data[si]!;
      data[di + 1] = image.data[si + 1]!;
      data[di + 2] = image.data[si + 2]!;
      data[di + 3] = image.data[si + 3]!;
    }
  }
  return { width, height, data };
}

function applyFilter(
  filter: number,
  cur: Buffer,
  prev: Buffer,
  bpp: number,
): void {
  for (let i = 0; i < cur.length; i++) {
    const left = i >= bpp ? cur[i - bpp]! : 0;
    const up = prev[i]!;
    const upLeft = i >= bpp ? prev[i - bpp]! : 0;
    const x = cur[i]!;
    if (filter === 0) {
      /* none */
    } else if (filter === 1) {
      cur[i] = (x + left) & 0xff;
    } else if (filter === 2) {
      cur[i] = (x + up) & 0xff;
    } else if (filter === 3) {
      cur[i] = (x + Math.floor((left + up) / 2)) & 0xff;
    } else if (filter === 4) {
      cur[i] = (x + paeth(left, up, upLeft)) & 0xff;
    } else {
      throw new Error(`Unsupported PNG filter ${filter}`);
    }
  }
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function chunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crc = crc32(Buffer.concat([typeBuf, data]));
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc >>> 0, 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]!;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}
