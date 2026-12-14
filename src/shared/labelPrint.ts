import type { Item, Room } from './types';

export type PaperSize = 'A4' | 'Letter';
export type LabelSize = '90x60' | '70x45' | '50x50';

export interface LabelDimensions {
  widthMm: number;
  heightMm: number;
  qrPx: number;
  labelText: string;
}

export function getLabelDimensionsMm(labelSize: LabelSize): LabelDimensions {
  switch (labelSize) {
    case '90x60':
      return { widthMm: 90, heightMm: 60, qrPx: 140, labelText: '90 mm × 60 mm' };
    case '70x45':
      return { widthMm: 70, heightMm: 45, qrPx: 108, labelText: '70 mm × 45 mm' };
    case '50x50':
      return { widthMm: 50, heightMm: 50, qrPx: 100, labelText: '50 mm × 50 mm' };
  }
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface PrintableSheetOptions {
  items: Item[];
  roomsMap: Map<string, Room>;
  paperSize: PaperSize;
  labelSize: LabelSize;
  qrSvgByItemId: Map<string, string>;
}

export function buildPrintableLabelSheetHtml({
  items,
  roomsMap,
  paperSize,
  labelSize,
  qrSvgByItemId,
}: PrintableSheetOptions): string {
  const dims = getLabelDimensionsMm(labelSize);
  const cardsHtml = items
    .map((item) => {
      const roomName = roomsMap.get(item.room_id)?.name || 'Unassigned';
      const rawSvg = qrSvgByItemId.get(item.id) || '';
      const safeSvg = rawSvg.trim().startsWith('<svg')
        ? rawSvg
        : `<div class="qr-fallback">${escapeHtml(item.code)}</div>`;

      return `<div class="label-card">
        <div class="school">STI COLLEGE VALENCIA</div>
        <div class="qr-wrap">${safeSvg}</div>
        <div class="code">${escapeHtml(item.code)}</div>
        <div class="name">${escapeHtml(item.name)}</div>
        <div class="room">${escapeHtml(roomName)}</div>
        <div class="footer">roommark · Scan for item details</div>
      </div>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>RoomMark QR Labels (${escapeHtml(paperSize)} · ${escapeHtml(dims.labelText)})</title>
  <style>
    @page {
      size: ${paperSize} portrait;
      margin: 10mm;
    }
    * {
      box-sizing: border-box;
    }
    body {
      margin: 0;
      padding: 16px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      background: #f8fafc;
    }
    .toolbar {
      max-width: 900px;
      margin: 0 auto 16px;
      padding: 12px 16px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .toolbar-info {
      font-size: 13px;
      color: #475569;
    }
    .toolbar-info strong {
      color: #0f172a;
    }
    .print-btn {
      appearance: none;
      border: 0;
      background: #2563eb;
      color: #ffffff;
      font-size: 13px;
      font-weight: 600;
      padding: 9px 16px;
      border-radius: 8px;
      cursor: pointer;
    }
    .print-btn:hover {
      background: #1d4ed8;
    }
    .sheet {
      display: flex;
      flex-wrap: wrap;
      gap: 6mm;
      max-width: ${paperSize === 'A4' ? '190mm' : '195mm'};
      margin: 0 auto;
      background: #ffffff;
      padding: 6mm;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
    }
    .label-card {
      width: ${dims.widthMm}mm;
      min-height: ${dims.heightMm}mm;
      border: 1px dashed #94a3b8;
      border-radius: 6px;
      padding: 3.5mm;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      background: #ffffff;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .school {
      font-size: 8px;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #475569;
    }
    .qr-wrap {
      margin: 2mm 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .qr-wrap svg {
      width: ${Math.round(dims.qrPx * 0.24)}mm;
      height: ${Math.round(dims.qrPx * 0.24)}mm;
      display: block;
    }
    .qr-fallback {
      font-family: monospace;
      font-size: 11px;
      padding: 8px;
      border: 1px solid #cbd5e1;
    }
    .code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      font-weight: 700;
      color: #0f172a;
    }
    .name {
      font-size: 10px;
      font-weight: 600;
      color: #0f172a;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .room {
      font-size: 9px;
      color: #475569;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .footer {
      width: 100%;
      margin-top: 1.5mm;
      padding-top: 1.5mm;
      border-top: 1px solid #e2e8f0;
      font-size: 8px;
      color: #64748b;
    }
    @media print {
      body {
        background: #ffffff;
        padding: 0;
      }
      .toolbar {
        display: none !important;
      }
      .sheet {
        border: 0;
        padding: 0;
        max-width: none;
        border-radius: 0;
      }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div class="toolbar-info">
      <strong>RoomMark Printable QR Sheet</strong> · ${items.length} ${items.length === 1 ? 'label' : 'labels'} · ${escapeHtml(paperSize)} · ${escapeHtml(dims.labelText)}
    </div>
    <button type="button" class="print-btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="sheet">
    ${cardsHtml}
  </div>
</body>
</html>`;
}

export interface PrintableRoomQrOptions {
  room: Room;
  custodianName: string;
  schoolYearLabel: string;
  itemCount: number;
  qrSvg: string;
  scanUrl: string;
}

export function buildPrintableRoomQrHtml({
  room,
  custodianName,
  schoolYearLabel,
  itemCount,
  qrSvg,
  scanUrl,
}: PrintableRoomQrOptions): string {
  const safeSvg = qrSvg.trim().startsWith('<svg')
    ? qrSvg
    : `<div class="qr-fallback">${escapeHtml(room.id)}</div>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>RoomMark Room QR (${escapeHtml(room.name)})</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 16mm;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      background: #f8fafc;
    }
    .toolbar {
      max-width: 520px;
      margin: 0 auto 20px;
      padding: 12px 16px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .toolbar-info { font-size: 13px; color: #475569; }
    .toolbar-info strong { color: #0f172a; }
    .print-btn {
      appearance: none;
      border: 0;
      background: #2563eb;
      color: #ffffff;
      font-size: 13px;
      font-weight: 600;
      padding: 9px 16px;
      border-radius: 8px;
      cursor: pointer;
    }
    .poster {
      max-width: 520px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 16px;
      padding: 32px;
      text-align: center;
    }
    .brand {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #475569;
    }
    h1 {
      margin: 12px 0 4px;
      font-size: 26px;
      line-height: 1.2;
      color: #0f172a;
    }
    .building {
      font-size: 14px;
      color: #475569;
      margin-bottom: 24px;
    }
    .qr-box {
      display: inline-flex;
      padding: 16px;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      background: #ffffff;
    }
    .qr-box svg {
      width: 220px;
      height: 220px;
      display: block;
    }
    .qr-fallback {
      font-family: monospace;
      padding: 24px;
    }
    .scan-cta {
      margin-top: 20px;
      font-size: 14px;
      font-weight: 600;
      color: #0f172a;
    }
    .meta {
      margin-top: 20px;
      padding-top: 16px;
      border-top: 1px solid #e2e8f0;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      text-align: left;
      font-size: 12px;
    }
    .meta-label {
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #64748b;
    }
    .meta-val {
      margin-top: 4px;
      font-weight: 600;
      color: #0f172a;
    }
    .url {
      margin-top: 16px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      color: #64748b;
      word-break: break-all;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .toolbar { display: none !important; }
      .poster { border-color: #94a3b8; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div class="toolbar-info"><strong>RoomMark Room QR</strong> · ${escapeHtml(room.name)}</div>
    <button type="button" class="print-btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="poster">
    <div class="brand">STI College Valencia · roommark</div>
    <h1>${escapeHtml(room.name)}</h1>
    <div class="building">${escapeHtml(room.building)}</div>
    <div class="qr-box">${safeSvg}</div>
    <div class="scan-cta">Scan to view all registered items in this room</div>
    <div class="meta">
      <div>
        <div class="meta-label">Custodian</div>
        <div class="meta-val">${escapeHtml(custodianName)}</div>
      </div>
      <div>
        <div class="meta-label">School year</div>
        <div class="meta-val">${escapeHtml(schoolYearLabel)}</div>
      </div>
      <div>
        <div class="meta-label">Items</div>
        <div class="meta-val">${itemCount} ${itemCount === 1 ? 'record' : 'records'}</div>
      </div>
    </div>
    <div class="url">${escapeHtml(scanUrl)}</div>
  </div>
</body>
</html>`;
}
