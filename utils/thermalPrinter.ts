// Thermal Printer Utility for 80mm / 3-inch ESC/POS Printers (GVM G-8BT3 and compatibles)
// Specs: 80mm paper / 72mm print width (576 dots), Font A (12x24 dots), Bluetooth & USB & RawBT & System Print

import { RESTAURANT_INFO } from '../constants';
import { OrderItem } from '../types';

export interface ReceiptPayload {
  items: OrderItem[];
  tableId: string;
  floor?: string;
  groupId: number;
  total: number;
  billNo: number;
  dateStr?: string;
  timeStr?: string;
  customLogo?: string | null;
}

interface EscPosSegment {
  bytes: Uint8Array;
  pauseAfterMs?: number;
}

// Stored active Bluetooth connection
let activeBleDevice: any = null;
let activeBleCharacteristic: any = null;

// Stored active Serial (USB) Port
let activeSerialPort: any = null;

// 46 characters fits safely inside 80mm (576 dots) Font A with 1 char margin on both edges
// so hardware auto-wrap never shifts columns or splits dividers on any 80mm printer variant.
const LINE_WIDTH = 46;

// Strict 3-column geometry: 26 + 1 + 4 + 1 + 14 = 46 chars (guaranteed spaces between columns)
const COL_ITEM_WIDTH = 26;
const COL_QTY_WIDTH = 4;
const COL_AMT_WIDTH = 14;

// Known BLE printer service UUIDs in priority order
const THERMAL_SERVICE_UUIDS = [
  '000018f0-0000-1000-8000-00805f9b34fb', // Standard BLE POS thermal printer service
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455', // ISSC Transparent Serial
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '0000ae00-0000-1000-8000-00805f9b34fb',
  '000018f1-0000-1000-8000-00805f9b34fb'
];

/**
 * Converts unicode text to clean 7-bit printable ASCII safe for ESC/POS CP437 thermal printers.
 */
function cleanText(str: string): string {
  if (!str) return '';
  return str
    .replace(/[₹]/g, 'Rs.')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/[\u00D7]/g, 'x')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u00A0\u202F\u2009]/g, ' ')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Word-wraps text cleanly to a maximum column width without losing any characters.
 */
function wrapText(text: string, maxWidth: number): string[] {
  const cleaned = cleanText(text);
  if (!cleaned) return [''];
  if (cleaned.length <= maxWidth) return [cleaned];

  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (word.length > maxWidth) {
      if (current) {
        lines.push(current);
        current = '';
      }
      for (let i = 0; i < word.length; i += maxWidth) {
        lines.push(word.slice(i, i + maxWidth));
      }
      continue;
    }

    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxWidth) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

/**
 * Wraps centered multi-line text evenly so lines are balanced rather than leaving a lone trailing word.
 */
function wrapBalancedText(text: string, maxWidth: number): string[] {
  const cleaned = cleanText(text);
  if (!cleaned) return [''];
  if (cleaned.length <= maxWidth) return [cleaned];

  const lineCount = Math.ceil(cleaned.length / maxWidth);
  const targetWidth = Math.min(maxWidth, Math.ceil(cleaned.length / lineCount) + 4);
  const balanced = wrapText(cleaned, targetWidth);
  if (balanced.every(l => l.length <= maxWidth)) return balanced;
  return wrapText(cleaned, maxWidth);
}

/**
 * Aligns left and right segments cleanly onto `width` columns without ever truncating words.
 */
function formatLeftRightLines(left: string, right: string, width: number = LINE_WIDTH): string[] {
  const l = cleanText(left);
  const r = cleanText(right);
  const gap = width - l.length - r.length;
  if (gap >= 1) {
    return [l + ' '.repeat(gap) + r];
  }
  return [l, r.length >= width ? r : ' '.repeat(width - r.length) + r];
}

/**
 * Formats an item row strictly into 46 columns:
 * Col 1 (ITEM):   26 chars (left-aligned, continuation lines indented by 2 spaces)
 * Gutter:          1 space
 * Col 2 (QTY):     4 chars (right-aligned)
 * Gutter:          1 space
 * Col 3 (AMOUNT): 14 chars (right-aligned)
 * Total: 26 + 1 + 4 + 1 + 14 = 46 chars
 */
function format3ColumnLines(col1: string, col2: string, col3: string): string[] {
  const wrappedName = wrapText(col1, COL_ITEM_WIDTH);
  const c2 = cleanText(col2).slice(-COL_QTY_WIDTH).padStart(COL_QTY_WIDTH, ' ');
  const c3 = cleanText(col3).slice(-COL_AMT_WIDTH).padStart(COL_AMT_WIDTH, ' ');

  const lines: string[] = [];
  lines.push(wrappedName[0].padEnd(COL_ITEM_WIDTH, ' ') + ' ' + c2 + ' ' + c3);
  for (let i = 1; i < wrappedName.length; i++) {
    lines.push('  ' + wrappedName[i]);
  }
  return lines;
}

/**
 * Formats integer or decimal amounts cleanly as "Rs. 600".
 */
function formatAmount(amount: number): string {
  const rounded = Math.round((Number(amount) || 0) * 100) / 100;
  const formatted = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
  return `Rs. ${formatted}`;
}

/**
 * Draws the default high-contrast monochrome Ravi Saoji Family Restaurant emblem
 * onto an offscreen canvas when no custom logo is uploaded.
 */
function drawDefaultCrestOnCanvas(ctx: CanvasRenderingContext2D, size: number): void {
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);

  // Outer bold ring (fills 94% of 304px native 203-DPI canvas for ~38mm crisp crest)
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = Math.max(8, Math.round(size * 0.038));
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.465, 0, Math.PI * 2);
  ctx.stroke();

  // Inner sharp ring
  ctx.lineWidth = Math.max(3, Math.round(size * 0.015));
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.395, 0, Math.PI * 2);
  ctx.stroke();

  // Top text (clean bold sans renders sharper on thermal dots than thin serifs)
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(size * 0.095)}px Arial, Helvetica, sans-serif`;
  ctx.fillText('RAVI SAOJI', cx, cy - size * 0.215);

  // Bold Center Monogram "RS"
  ctx.font = `900 ${Math.round(size * 0.285)}px Arial, Helvetica, sans-serif`;
  ctx.fillText('RS', cx, cy + size * 0.015);

  // Crisp Divider bar
  ctx.fillRect(cx - size * 0.25, cy + size * 0.155, size * 0.50, Math.max(4, Math.round(size * 0.018)));

  // Bottom text
  ctx.font = `800 ${Math.round(size * 0.062)}px Arial, Helvetica, sans-serif`;
  ctx.fillText('FAMILY RESTAURANT', cx, cy + size * 0.25);
}

/**
 * Loads a custom logo DataURL/URL (with white background compositing) or renders the default crest
 * at native 203-DPI thermal resolution (304x304 dots = ~38mm x 38mm).
 */
async function renderLogoCanvas(
  customLogo?: string | null
): Promise<{ canvas: HTMLCanvasElement; isVectorDefault: boolean } | null> {
  if (typeof document === 'undefined') return null;

  // 304px x 304px printed 1:1 with GS v 0 mode 0 = native 203 DPI (~38mm x 38mm, zero 2x2 blocky blur)
  const TARGET_SIZE = 304;
  const canvas = document.createElement('canvas');
  canvas.width = TARGET_SIZE;
  canvas.height = TARGET_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, TARGET_SIZE, TARGET_SIZE);

  if (!customLogo) {
    drawDefaultCrestOnCanvas(ctx, TARGET_SIZE);
    return { canvas, isVectorDefault: true };
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      if (!customLogo.startsWith('data:')) {
        image.crossOrigin = 'anonymous';
      }
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Logo image load failed'));
      image.src = customLogo;
    });

    const srcW = img.naturalWidth || img.width || TARGET_SIZE;
    const srcH = img.naturalHeight || img.height || TARGET_SIZE;
    if (srcW <= 0 || srcH <= 0) {
      drawDefaultCrestOnCanvas(ctx, TARGET_SIZE);
      return { canvas, isVectorDefault: true };
    }

    // Draw onto a staging canvas to auto-crop blank/transparent borders so the actual artwork fills 38mm cleanly
    const stageW = Math.min(600, Math.max(TARGET_SIZE, srcW));
    const stageH = Math.min(600, Math.max(TARGET_SIZE, srcH));
    const stage = document.createElement('canvas');
    stage.width = stageW;
    stage.height = stageH;
    const sCtx = stage.getContext('2d');
    if (sCtx) {
      sCtx.fillStyle = '#FFFFFF';
      sCtx.fillRect(0, 0, stageW, stageH);
      const fitScale = Math.min(stageW / srcW, stageH / srcH);
      const dw = Math.max(1, Math.round(srcW * fitScale));
      const dh = Math.max(1, Math.round(srcH * fitScale));
      sCtx.drawImage(img, Math.floor((stageW - dw) / 2), Math.floor((stageH - dh) / 2), dw, dh);

      const sData = sCtx.getImageData(0, 0, stageW, stageH).data;
      let cMinX = stageW, cMaxX = -1, cMinY = stageH, cMaxY = -1;
      for (let y = 0; y < stageH; y++) {
        for (let x = 0; x < stageW; x++) {
          const i = (y * stageW + x) * 4;
          const lum = 0.299 * sData[i] + 0.587 * sData[i + 1] + 0.114 * sData[i + 2];
          if (lum < 232) {
            if (x < cMinX) cMinX = x;
            if (x > cMaxX) cMaxX = x;
            if (y < cMinY) cMinY = y;
            if (y > cMaxY) cMaxY = y;
          }
        }
      }

      if (cMaxX > cMinX && cMaxY > cMinY) {
        const cropW = cMaxX - cMinX + 1;
        const cropH = cMaxY - cMinY + 1;
        const scale = Math.min(TARGET_SIZE / cropW, TARGET_SIZE / cropH);
        const drawW = Math.max(8, Math.round(cropW * scale));
        const drawH = Math.max(8, Math.round(cropH * scale));
        const drawX = Math.floor((TARGET_SIZE - drawW) / 2);
        const drawY = Math.floor((TARGET_SIZE - drawH) / 2);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(stage, cMinX, cMinY, cropW, cropH, drawX, drawY, drawW, drawH);
        return { canvas, isVectorDefault: false };
      }
    }

    const scale = Math.min(TARGET_SIZE / srcW, TARGET_SIZE / srcH);
    const drawW = Math.max(8, Math.round(srcW * scale));
    const drawH = Math.max(8, Math.round(srcH * scale));
    const drawX = Math.floor((TARGET_SIZE - drawW) / 2);
    const drawY = Math.floor((TARGET_SIZE - drawH) / 2);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    return { canvas, isVectorDefault: false };
  } catch {
    drawDefaultCrestOnCanvas(ctx, TARGET_SIZE);
    return { canvas, isVectorDefault: true };
  }
}

/**
 * Converts the 304x304 logo canvas into a single seamless native-203-DPI ESC/POS GS v 0 (m=0) command
 * with contrast normalization and 3x3 edge sharpening for razor-sharp, clean printing.
 */
async function buildLogoRasterSegments(customLogo?: string | null): Promise<EscPosSegment[]> {
  try {
    const rendered = await renderLogoCanvas(customLogo);
    if (!rendered) return [];
    const { canvas, isVectorDefault } = rendered;

    const ctx = canvas.getContext('2d');
    if (!ctx) return [];

    const width = canvas.width;
    const height = canvas.height;
    const pixels = ctx.getImageData(0, 0, width, height).data;

    const totalPixels = width * height;
    const lumBuf = new Float32Array(totalPixels);
    let minLum = 255;
    let maxLum = 0;

    for (let i = 0; i < totalPixels; i++) {
      const idx = i * 4;
      const a = pixels[idx + 3] / 255;
      const lum = (0.299 * pixels[idx] + 0.587 * pixels[idx + 1] + 0.114 * pixels[idx + 2]) * a + 255 * (1 - a);
      lumBuf[i] = lum;
      if (lum < minLum) minLum = lum;
      if (lum > maxLum) maxLum = lum;
    }

    const mono = new Uint8Array(totalPixels);

    if (isVectorDefault) {
      // Crisp 1-bit conversion directly on native 304px vector crest
      for (let i = 0; i < totalPixels; i++) {
        mono[i] = lumBuf[i] < 160 ? 1 : 0;
      }
    } else {
      // Contrast-stretch custom logos so light backgrounds snap pure white & dark artwork snaps pure black
      const lowClip = Math.min(minLum, 80);
      const highClip = Math.max(maxLum - 8, lowClip + 40);
      const span = Math.max(1, highClip - lowClip);
      const norm = new Float32Array(totalPixels);
      for (let i = 0; i < totalPixels; i++) {
        const stretched = ((lumBuf[i] - lowClip) / span) * 255;
        norm[i] = stretched < 0 ? 0 : stretched > 255 ? 255 : stretched;
      }

      // 3x3 edge-sharpening pass to remove scaling softness before thresholding
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = y * width + x;
          let sharp = norm[i];
          if (x > 0 && x < width - 1 && y > 0 && y < height - 1) {
            const center = norm[i];
            const neighbors =
              norm[i - 1] + norm[i + 1] + norm[i - width] + norm[i + width];
            const lap = 5 * center - neighbors;
            sharp = center * 0.35 + lap * 0.65;
          }
          mono[i] = sharp < 162 ? 1 : 0;
        }
      }
    }

    // Trim any remaining outer blank rows & byte columns
    const totalWidthBytes = Math.ceil(width / 8);
    let minY = height;
    let maxY = -1;
    let minByteX = totalWidthBytes;
    let maxByteX = -1;

    for (let y = 0; y < height; y++) {
      for (let bx = 0; bx < totalWidthBytes; bx++) {
        let byteHasDot = false;
        for (let bit = 0; bit < 8; bit++) {
          const x = bx * 8 + bit;
          if (x < width && mono[y * width + x] === 1) {
            byteHasDot = true;
            break;
          }
        }
        if (byteHasDot) {
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (bx < minByteX) minByteX = bx;
          if (bx > maxByteX) maxByteX = bx;
        }
      }
    }

    if (maxY < minY || maxByteX < minByteX) return [];

    const activeHeight = maxY - minY + 1;
    const activeWidthBytes = maxByteX - minByteX + 1;
    const xL = activeWidthBytes & 0xFF;
    const xH = (activeWidthBytes >> 8) & 0xFF;
    const yL = activeHeight & 0xFF;
    const yH = (activeHeight >> 8) & 0xFF;

    // Emit ONE seamless native 1:1 203-DPI GS v 0 block (m=0) for sharp edges & zero band seams
    const out: number[] = [
      0x1B, 0x61, 0x01,                         // Center align
      0x1D, 0x76, 0x30, 0x00, xL, xH, yL, yH    // GS v 0 m=0 (native 1:1 razor-sharp 203 DPI)
    ];

    for (let y = minY; y <= maxY; y++) {
      for (let bx = minByteX; bx <= maxByteX; bx++) {
        let byteVal = 0;
        for (let bit = 0; bit < 8; bit++) {
          const x = bx * 8 + bit;
          if (x < width && mono[y * width + x] === 1) {
            byteVal |= 0x80 >> bit;
          }
        }
        out.push(byteVal);
      }
    }

    // Add clear line spacing (2 blank lines) between logo and restaurant name
    out.push(0x0D, 0x0A, 0x0D, 0x0A);

    return [{
      bytes: new Uint8Array(out),
      pauseAfterMs: 40
    }];
  } catch (err) {
    console.warn('Logo rasterization skipped:', err);
    return [];
  }
}

/**
 * Builds the complete ESC/POS print payload as paced segments so BLE / USB printers
 * print every logo pixel and every word cleanly without buffer drops or random spacing.
 */
function buildEscPosSegments(data: ReceiptPayload, logoSegments: EscPosSegment[]): EscPosSegment[] {
  const initBytes = new Uint8Array([
    0x1B, 0x40,       // ESC @: Hardware reset
    0x1B, 0x4D, 0x00, // ESC M 0: Uniform Font A (12x24 dots)
    0x1B, 0x21, 0x00, // ESC ! 0: Normal pitch everywhere
    0x1D, 0x21, 0x00, // GS ! 0: Uniform 1x1 character scale everywhere
    0x1B, 0x74, 0x00, // ESC t 0: CP437 codepage
    0x1B, 0x32        // ESC 2: Standard crisp line spacing
  ]);

  const bytes: number[] = [];

  const addBytes = (arr: number[]) => {
    for (let i = 0; i < arr.length; i++) {
      bytes.push(arr[i]);
    }
  };

  const addText = (text: string) => {
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      bytes.push(code >= 0x20 && code <= 0x7E ? code : 0x20);
    }
  };

  const addLine = (text: string = '') => {
    const trimmed = text.replace(/\s+$/g, '');
    if (trimmed.length > 0) addText(trimmed);
    bytes.push(0x0D, 0x0A);
  };

  const now = new Date();
  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const year = now.getFullYear();
  const dateStr = cleanText(data.dateStr || `${day}/${month}/${year}`);
  const timeStr = cleanText(
    data.timeStr ||
      `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  );
  const displayBillNo = cleanText(String(data.billNo ?? 1).padStart(2, '0'));

  const isParcelTable =
    data.tableId === 'PARCEL' ||
    data.tableId === 'PARCEL_GF' ||
    data.tableId === 'PARCEL_1F';
  const isSpecialTable =
    data.tableId === 'SPECIAL' ||
    data.tableId === 'SPECIAL_GF' ||
    data.tableId === 'SPECIAL_1F';

  let tableDisplay =
    isParcelTable ||
    isSpecialTable ||
    data.tableId === 'ONLINE' ||
    data.tableId === 'ZOMATO'
      ? ''
      : cleanText(data.tableId);
  if (data.groupId > 1 && tableDisplay) tableDisplay += `-${data.groupId}`;

  // Re-assert uniform Font A before printing text body
  addBytes([0x1B, 0x4D, 0x00, 0x1D, 0x21, 0x00, 0x1B, 0x21, 0x00]);

  // 1. Restaurant Heading (Center Aligned ESC a 1, Uniform Font A + Bold ESC E 1)
  addBytes([0x1B, 0x61, 0x01, 0x1B, 0x45, 0x01]);
  addLine(cleanText(RESTAURANT_INFO.name).toUpperCase());
  addLine(cleanText(RESTAURANT_INFO.subName).toUpperCase());
  addBytes([0x1B, 0x45, 0x00]);

  for (const addrLine of wrapBalancedText(RESTAURANT_INFO.address, 40)) {
    addLine(addrLine);
  }
  addLine(cleanText(`Tel: ${RESTAURANT_INFO.phone1} / ${RESTAURANT_INFO.phone2}`));

  // 2. Left Align for Dividers, Bill Metadata, and Item Columns
  addBytes([0x1B, 0x61, 0x00]);
  addLine('-'.repeat(LINE_WIDTH));

  // 3. Bill Metadata (Bold)
  addBytes([0x1B, 0x45, 0x01]);
  for (const line of formatLeftRightLines(`BILL NO: ${displayBillNo}`, `TIME: ${timeStr}`)) {
    addLine(line);
  }

  let tblLine =
    data.tableId === 'PARCEL_GF'
      ? 'TABLE: PARCEL (GF)'
      : data.tableId === 'PARCEL_1F'
      ? 'TABLE: PARCEL (1F)'
      : 'TABLE: PARCEL';
  if (tableDisplay) {
    const floorCode = data.floor
      ? ` (${data.floor === 'Ground Floor' ? 'GF' : floorLabelCode(data.floor)})`
      : '';
    tblLine = `TABLE: ${tableDisplay}${floorCode}`;
  } else if (isSpecialTable) {
    tblLine =
      data.tableId === 'SPECIAL_GF'
        ? 'TABLE: SPECIAL (GF)'
        : data.tableId === 'SPECIAL_1F'
        ? 'TABLE: SPECIAL (1F)'
        : 'TABLE: SPECIAL';
  } else if (data.tableId === 'ONLINE' || data.tableId === 'ZOMATO') {
    tblLine = 'TABLE: ZOMATO / SWIGGY';
  }

  for (const line of formatLeftRightLines(tblLine, `DATE: ${dateStr}`)) {
    addLine(line);
  }
  addBytes([0x1B, 0x45, 0x00]);

  addLine('-'.repeat(LINE_WIDTH));

  // 4. Table Column Header (Bold)
  addBytes([0x1B, 0x45, 0x01]);
  for (const hLine of format3ColumnLines('ITEM', 'QTY', 'AMOUNT')) {
    addLine(hLine);
  }
  addBytes([0x1B, 0x45, 0x00]);
  addLine('-'.repeat(LINE_WIDTH));

  // 5. Items List (Uniform Font A Normal)
  data.items.forEach((item) => {
    let name = cleanText(item.name);
    if (item.variant && item.variant !== 'Add') {
      name += ` (${cleanText(item.variant)})`;
    }
    const qtyNum = Number(item.quantity || 0);
    const lineAmt = Number(item.price || 0) * qtyNum;
    for (const rowLine of format3ColumnLines(name, String(qtyNum), formatAmount(lineAmt))) {
      addLine(rowLine);
    }
  });

  addLine('='.repeat(LINE_WIDTH));

  // 6. Grand Total (Uniform Font A + Bold)
  addBytes([0x1B, 0x45, 0x01]);
  for (const totalLine of formatLeftRightLines('TOTAL AMOUNT:', formatAmount(Number(data.total || 0)))) {
    addLine(totalLine);
  }
  addBytes([0x1B, 0x45, 0x00]);

  addLine('='.repeat(LINE_WIDTH));

  // 7. Footer (Centered cleanly)
  addBytes([0x1B, 0x61, 0x01, 0x1B, 0x45, 0x01]);
  addLine('THANK YOU! VISIT AGAIN');
  addBytes([0x1B, 0x45, 0x00]);

  for (const devLine of wrapBalancedText(`Software by ${RESTAURANT_INFO.devName}`, 40)) {
    addLine(devLine);
  }
  addLine(cleanText(RESTAURANT_INFO.devContact));

  // Feed 4 blank lines so paper clears tear bar
  addLine('');
  addLine('');
  addLine('');
  addLine('');

  // Partial Cut Command (GS V 66 0)
  addBytes([0x1D, 0x56, 0x42, 0x00]);

  return [
    { bytes: initBytes, pauseAfterMs: 60 },
    ...logoSegments,
    { bytes: new Uint8Array(bytes), pauseAfterMs: 0 }
  ];
}

function floorLabelCode(floor: string): string {
  if (floor === 'Ground Floor') return 'GF';
  if (floor === '1st Floor') return '1F';
  if (floor === '2nd Floor') return '2F';
  return cleanText(floor);
}

function concatSegments(segments: EscPosSegment[]): Uint8Array {
  const totalLen = segments.reduce((sum, s) => sum + s.bytes.length, 0);
  const combined = new Uint8Array(totalLen);
  let offset = 0;
  for (const seg of segments) {
    combined.set(seg.bytes, offset);
    offset += seg.bytes.length;
  }
  return combined;
}

/**
 * Synchronous 80mm ESC/POS generator (text-only fallback).
 */
export function generateEscPosBytes(data: ReceiptPayload): Uint8Array {
  return concatSegments(buildEscPosSegments(data, []));
}

/**
 * Asynchronous 80mm ESC/POS generator including rasterized logo (GS v 0).
 */
export async function generateEscPosBytesAsync(data: ReceiptPayload): Promise<Uint8Array> {
  const logoSegments = await buildLogoRasterSegments(data.customLogo);
  return concatSegments(buildEscPosSegments(data, logoSegments));
}

/**
 * Check Browser Bluetooth Support
 */
export function isBluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
}

/**
 * Check Browser Web Serial (USB) Support
 */
export function isSerialSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}

/**
 * Picks the best writable BLE characteristic, preferring fast streaming `writeWithoutResponse`
 * so raster logos and receipts print in ~1-2 seconds without per-packet GATT ACK latency.
 */
function pickBestWriteCharacteristic(chars: any[]): any | null {
  let writeNoResp: any = null;
  let writeWithResp: any = null;
  for (const c of chars) {
    if (c?.properties?.writeWithoutResponse && !writeNoResp) {
      writeNoResp = c;
    } else if (c?.properties?.write && !writeWithResp) {
      writeWithResp = c;
    }
  }
  return writeNoResp || writeWithResp;
}

async function resolveBleWriteCharacteristic(server: any): Promise<any | null> {
  try {
    const services = await server.getPrimaryServices();
    services.sort((a: any, b: any) => {
      const ia = THERMAL_SERVICE_UUIDS.indexOf((a.uuid || '').toLowerCase());
      const ib = THERMAL_SERVICE_UUIDS.indexOf((b.uuid || '').toLowerCase());
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });

    let fallbackChar: any = null;
    for (const service of services) {
      try {
        const chars = await service.getCharacteristics();
        const candidate = pickBestWriteCharacteristic(chars);
        if (candidate) {
          if (candidate.properties.writeWithoutResponse) return candidate;
          if (!fallbackChar) fallbackChar = candidate;
        }
      } catch {
        // continue checking other services
      }
    }
    if (fallbackChar) return fallbackChar;
  } catch {
    for (const sUuid of THERMAL_SERVICE_UUIDS) {
      try {
        const service = await server.getPrimaryService(sUuid);
        const chars = await service.getCharacteristics();
        const candidate = pickBestWriteCharacteristic(chars);
        if (candidate) return candidate;
      } catch {
        // continue
      }
    }
  }
  return null;
}

/**
 * Connect to G-8BT3 or any standard Bluetooth thermal printer
 */
export async function connectBluetoothPrinter(): Promise<{ success: boolean; name?: string; message?: string }> {
  if (!isBluetoothSupported()) {
    return {
      success: false,
      message: 'Web Bluetooth is not supported in this browser. Please use Google Chrome or Microsoft Edge.'
    };
  }

  try {
    const device = await (navigator as any).bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: THERMAL_SERVICE_UUIDS
    });

    if (!device) {
      return { success: false, message: 'No Bluetooth printer selected' };
    }

    const server = await device.gatt.connect();
    const writeChar = await resolveBleWriteCharacteristic(server);

    if (!writeChar) {
      return {
        success: false,
        name: device.name || 'G-8BT3 Printer',
        message: 'Connected to printer, but could not detect ESC/POS writable channel. Try USB or RawBT.'
      };
    }

    activeBleDevice = device;
    activeBleCharacteristic = writeChar;

    device.addEventListener('gattserverdisconnected', () => {
      activeBleCharacteristic = null;
    });

    localStorage.setItem('rsb_bt_printer_name', device.name || 'G-8BT3 Thermal Printer');

    return {
      success: true,
      name: device.name || 'G-8BT3 Thermal Printer',
      message: 'Successfully connected to G-8BT3 Bluetooth Printer!'
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'Bluetooth connection was cancelled or failed.'
    };
  }
}

/**
 * Sends a BLE packet, preferring fast unacknowledged streaming when supported by the printer.
 */
async function writeBleChunk(char: any, chunk: Uint8Array, preferNoResp: boolean): Promise<void> {
  if (preferNoResp && char.properties.writeWithoutResponse) {
    if (typeof char.writeValueWithoutResponse === 'function') {
      await char.writeValueWithoutResponse(chunk);
    } else {
      await char.writeValue(chunk);
    }
  } else if (char.properties.write) {
    if (typeof char.writeValueWithResponse === 'function') {
      await char.writeValueWithResponse(chunk);
    } else {
      await char.writeValue(chunk);
    }
  } else {
    if (typeof char.writeValueWithoutResponse === 'function') {
      await char.writeValueWithoutResponse(chunk);
    } else {
      await char.writeValue(chunk);
    }
  }
}

/**
 * Print directly via Web Bluetooth with fast streaming and band-drain pacing.
 */
export async function printViaBluetooth(data: ReceiptPayload): Promise<{ success: boolean; message?: string }> {
  if (!activeBleCharacteristic && activeBleDevice?.gatt) {
    try {
      const server = await activeBleDevice.gatt.connect();
      activeBleCharacteristic = await resolveBleWriteCharacteristic(server);
    } catch {
      activeBleCharacteristic = null;
    }
  }

  if (!activeBleCharacteristic) {
    const conn = await connectBluetoothPrinter();
    if (!conn.success) {
      return conn;
    }
  }

  try {
    const logoSegments = await buildLogoRasterSegments(data.customLogo);
    const segments = buildEscPosSegments(data, logoSegments);

    const canNoResp = Boolean(activeBleCharacteristic.properties?.writeWithoutResponse);
    // Burst-stream 20-byte MTU-safe packets via writeWithoutResponse (pause 10ms every 20 chunks = 400 bytes)
    // to avoid per-packet setTimeout clamping (~4ms/chunk) while keeping BLE RX buffer clean.
    let chunkSize = canNoResp ? 20 : 100;

    for (const seg of segments) {
      let offset = 0;
      let chunkIdx = 0;
      while (offset < seg.bytes.length) {
        const chunk = seg.bytes.slice(offset, offset + chunkSize);
        try {
          await writeBleChunk(activeBleCharacteristic, chunk, canNoResp);
        } catch (writeErr) {
          if (chunkSize > 20) {
            chunkSize = 20;
            continue;
          }
          throw writeErr;
        }
        offset += chunk.length;
        chunkIdx++;

        if (canNoResp && chunkIdx % 20 === 0 && offset < seg.bytes.length) {
          await new Promise((r) => setTimeout(r, 10));
        }
      }

      if (seg.pauseAfterMs && seg.pauseAfterMs > 0) {
        await new Promise((r) => setTimeout(r, seg.pauseAfterMs));
      }
    }

    return { success: true, message: 'Printed successfully via Bluetooth!' };
  } catch (err: any) {
    activeBleCharacteristic = null;
    return { success: false, message: `Bluetooth print failed: ${err?.message || 'Connection lost'}` };
  }
}

/**
 * Print via USB (Web Serial API)
 */
export async function printViaUsbSerial(data: ReceiptPayload): Promise<{ success: boolean; message?: string }> {
  if (!isSerialSupported()) {
    return {
      success: false,
      message: 'Web Serial (USB) is not supported in this browser. Please use Chrome on PC/Laptop or Android with OTG.'
    };
  }

  try {
    let port = activeSerialPort;
    if (!port) {
      port = await (navigator as any).serial.requestPort();
      await port.open({ baudRate: 9600 }); // G-8BT3 default POS baud rate
      activeSerialPort = port;
    }

    const logoSegments = await buildLogoRasterSegments(data.customLogo);
    const segments = buildEscPosSegments(data, logoSegments);
    const writer = port.writable.getWriter();
    try {
      const USB_CHUNK = 512;
      for (const seg of segments) {
        for (let offset = 0; offset < seg.bytes.length; offset += USB_CHUNK) {
          await writer.write(seg.bytes.slice(offset, offset + USB_CHUNK));
          if (offset + USB_CHUNK < seg.bytes.length) {
            await new Promise((r) => setTimeout(r, 10));
          }
        }
        const pauseMs = seg.pauseAfterMs;
        if (pauseMs && pauseMs > 0) {
          await new Promise((r) => setTimeout(r, Math.min(pauseMs, 60)));
        }
      }
    } finally {
      writer.releaseLock();
    }

    return { success: true, message: 'Printed successfully via USB cable!' };
  } catch (err: any) {
    activeSerialPort = null;
    return { success: false, message: `USB print error: ${err?.message || 'Could not communicate with USB printer'}` };
  }
}

/**
 * Print via RawBT Android App (Opens intent directly with base64 ESC/POS)
 */
export async function printViaRawBt(data: ReceiptPayload): Promise<boolean> {
  try {
    const rawBytes = await generateEscPosBytesAsync(data);
    let binary = '';
    const len = rawBytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(rawBytes[i]);
    }
    const base64Data = btoa(binary);

    const rawBtUrl = `rawbt:data:base64,${base64Data}`;
    window.location.href = rawBtUrl;
    return true;
  } catch (err) {
    console.error('RawBT launch error:', err);
    return false;
  }
}

/**
 * Enhanced System Print (window.print with fallback)
 */
export function printViaSystemDialog(): void {
  try {
    window.print();
  } catch (err) {
    console.error('System print error:', err);
  }
}

/**
 * Check if a Bluetooth printer is currently active
 */
export function getConnectedBluetoothPrinterName(): string | null {
  if (activeBleDevice && activeBleDevice.gatt && activeBleDevice.gatt.connected) {
    return activeBleDevice.name || 'G-8BT3 Printer (Connected)';
  }
  return localStorage.getItem('rsb_bt_printer_name');
}

/**
 * Disconnect current printer
 */
export function disconnectBluetoothPrinter(): void {
  if (activeBleDevice && activeBleDevice.gatt && activeBleDevice.gatt.connected) {
    try {
      activeBleDevice.gatt.disconnect();
    } catch {}
  }
  activeBleDevice = null;
  activeBleCharacteristic = null;
  localStorage.removeItem('rsb_bt_printer_name');
}

/**
 * Send an 80mm test slip to G-8BT3 printer
 */
export async function sendTestSlip(
  method: 'bluetooth' | 'usb' | 'rawbt' | 'system',
  customLogo?: string | null
): Promise<{ success: boolean; message?: string }> {
  const now = new Date();
  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const year = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');

  const testPayload: ReceiptPayload = {
    items: [
      {
        itemId: 'test_1',
        name: 'GVM G-8BT3 80mm Test',
        quantity: 1,
        price: 100,
        variant: 'Full'
      },
      {
        itemId: 'test_2',
        name: '3-Inch Alignment Check',
        quantity: 2,
        price: 50,
        variant: 'Half'
      },
      {
        itemId: 'test_3',
        name: 'Logo & Column Alignment',
        quantity: 1,
        price: 0,
        variant: 'Add'
      }
    ],
    tableId: 'TEST-80',
    floor: 'Ground Floor',
    groupId: 1,
    total: 200,
    billNo: 88,
    dateStr: `${day}/${month}/${year}`,
    timeStr: `${hh}:${mm}`,
    customLogo: customLogo ?? null
  };

  if (method === 'bluetooth') {
    return await printViaBluetooth(testPayload);
  } else if (method === 'usb') {
    return await printViaUsbSerial(testPayload);
  } else if (method === 'rawbt') {
    await printViaRawBt(testPayload);
    return { success: true, message: 'Test slip launched in RawBT app' };
  } else {
    printViaSystemDialog();
    return { success: true, message: 'Opened system print dialog' };
  }
}
