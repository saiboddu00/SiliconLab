/**
 * Spec-compliant Calma GDSII Binary Stream Generator.
 * Encodes placed cells, polysilicon gates, metal1/metal2/metal3 routing wires, and vias
 * into standard big-endian GDSII records (readable by KLayout, Magic, and Calibre).
 */

export interface GdsRect {
  layer: number; // e.g., 1=Active/Diff, 2=Poly, 11=Metal1, 12=Via1, 13=Metal2, 14=Via2, 15=Metal3, 64=Boundary
  datatype?: number;
  x1Um: number;
  y1Um: number;
  x2Um: number;
  y2Um: number;
  label?: string;
}

export const GDS_LAYERS: Record<number, { name: string; color: string; purpose: string }> = {
  64: { name: "DIE_BOUNDARY", color: "#475569", purpose: "Chip die outline" },
  1: { name: "DIFF / ACTIVE", color: "#22C55E", purpose: "Silicon transistor diffusion regions" },
  2: { name: "POLY", color: "#EF4444", purpose: "Transistor gate polysilicon" },
  11: { name: "METAL1", color: "#38BDF8", purpose: "Local horizontal standard-cell interconnects" },
  12: { name: "VIA1", color: "#F8FAFC", purpose: "Vertical contact between Metal1 and Metal2" },
  13: { name: "METAL2", color: "#8B5CF6", purpose: "Vertical inter-cell routing tracks" },
  14: { name: "VIA2", color: "#CBD5E1", purpose: "Vertical contact between Metal2 and Metal3" },
  15: { name: "METAL3", color: "#F59E0B", purpose: "Global horizontal & clock-tree trunk routing" },
};

function pushU16(buf: number[], val: number) {
  buf.push((val >> 8) & 0xff, val & 0xff);
}

function pushI32(buf: number[], val: number) {
  const v = Math.round(val) | 0;
  buf.push((v >> 24) & 0xff, (v >> 16) & 0xff, (v >> 8) & 0xff, v & 0xff);
}

function pushRecord(buf: number[], recType: number, dataType: number, payload: number[]) {
  const len = 4 + payload.length;
  pushU16(buf, len);
  buf.push(recType & 0xff, dataType & 0xff);
  for (let i = 0; i < payload.length; i++) buf.push(payload[i]);
}

function pushAsciiRecord(buf: number[], recType: number, text: string) {
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i++) bytes.push(text.charCodeAt(i) & 0x7f);
  if (bytes.length % 2 !== 0) bytes.push(0); // GDSII requires even byte count
  pushRecord(buf, recType, 0x06, bytes);
}

function encodeReal8(value: number): number[] {
  // GDSII 8-byte excess-64 hexadecimal floating point
  if (value === 0) return [0, 0, 0, 0, 0, 0, 0, 0];
  const sign = value < 0 ? 0x80 : 0x00;
  let abs = Math.abs(value);
  let exp = 64;
  while (abs >= 1) {
    abs /= 16;
    exp++;
  }
  while (abs < 1 / 16) {
    abs *= 16;
    exp--;
  }
  const out = [sign | (exp & 0x7f)];
  for (let i = 0; i < 7; i++) {
    abs *= 256;
    const byte = Math.floor(abs);
    out.push(byte & 0xff);
    abs -= byte;
  }
  return out;
}

export function generateGdsiiBinary(topCellName: string, rects: GdsRect[]): Uint8Array {
  const buf: number[] = [];
  const cleanName = (topCellName || "SILICONLAB_TOP").replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 32);

  // HEADER (0x0002) = version 600 (0x0258)
  pushRecord(buf, 0x00, 0x02, [0x02, 0x58]);

  // BGNLIB (0x0102) - 12 x 16-bit timestamps
  const now = new Date();
  const ts = [
    now.getFullYear(),
    now.getMonth() + 1,
    now.getDate(),
    now.getHours(),
    now.getMinutes(),
    now.getSeconds(),
  ];
  const bgnPayload: number[] = [];
  ts.forEach((n) => pushU16(bgnPayload, n));
  ts.forEach((n) => pushU16(bgnPayload, n));
  pushRecord(buf, 0x01, 0x02, bgnPayload);

  // LIBNAME (0x0206)
  pushAsciiRecord(buf, 0x02, "SILICONLAB_LIB");

  // UNITS (0x0305): 1 database unit = 1 nm = 0.001 um (1e-9 m)
  pushRecord(buf, 0x03, 0x05, [...encodeReal8(0.001), ...encodeReal8(1e-9)]);

  // BGNSTR (0x0502)
  pushRecord(buf, 0x05, 0x02, bgnPayload);

  // STRNAME (0x0606)
  pushAsciiRecord(buf, 0x06, cleanName);

  // BOUNDARY elements (DB unit = 1 nm = um * 1000)
  for (const r of rects) {
    const x1 = Math.round(r.x1Um * 1000);
    const y1 = Math.round(r.y1Um * 1000);
    const x2 = Math.round(r.x2Um * 1000);
    const y2 = Math.round(r.y2Um * 1000);

    // BOUNDARY (0x0800)
    pushRecord(buf, 0x08, 0x00, []);
    // LAYER (0x0D02)
    const layerPayload: number[] = [];
    pushU16(layerPayload, r.layer);
    pushRecord(buf, 0x0d, 0x02, layerPayload);
    // DATATYPE (0x0E02)
    const dtPayload: number[] = [];
    pushU16(dtPayload, r.datatype ?? 0);
    pushRecord(buf, 0x0e, 0x02, dtPayload);
    // XY (0x1003) - 5 points closed polygon
    const xyPayload: number[] = [];
    [
      [x1, y1],
      [x2, y1],
      [x2, y2],
      [x1, y2],
      [x1, y1],
    ].forEach(([px, py]) => {
      pushI32(xyPayload, px);
      pushI32(xyPayload, py);
    });
    pushRecord(buf, 0x10, 0x03, xyPayload);
    // ENDEL (0x1100)
    pushRecord(buf, 0x11, 0x00, []);
  }

  // ENDSTR (0x0700)
  pushRecord(buf, 0x07, 0x00, []);
  // ENDLIB (0x0400)
  pushRecord(buf, 0x04, 0x00, []);

  return new Uint8Array(buf);
}
