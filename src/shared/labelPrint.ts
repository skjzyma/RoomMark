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
