import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { ChevronLeft, ChevronRight, Download, Printer, Search, X } from 'lucide-react';
import {
  buildPrintableLabelSheetHtml,
  getLabelDimensionsMm,
  type LabelSize,
  type PaperSize,
} from '../shared/labelPrint';
import type { Item, Room } from '../shared/types';
import { QrCodeSvg } from './QrCodeSvg';

interface QrLabelsViewProps {
  rooms: Room[];
  items: Item[];
  allRoomsMap: Map<string, Room>;
  initialSelectedIds: string[];
}

export function QrLabelsView({
  rooms,
  items,
  allRoomsMap,
  initialSelectedIds,
}: QrLabelsViewProps) {
  const [roomFilter, setRoomFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => {
    if (initialSelectedIds.length > 0) {
      return new Set(initialSelectedIds);
    }
    return new Set(items.slice(0, 3).map((i) => i.id));
  });
  const [paperSize, setPaperSize] = useState<PaperSize>('A4');
  const [labelSize, setLabelSize] = useState<LabelSize>('90x60');
  const [previewMode, setPreviewMode] = useState<'single' | 'grid'>('single');
  const [previewIndex, setPreviewIndex] = useState(0);
  const [printDialogOpen, setPrintDialogOpen] = useState(false);
  const [downloadingSheet, setDownloadingSheet] = useState(false);
  const [printNotice, setPrintNotice] = useState('');

  useEffect(() => {
    if (initialSelectedIds.length > 0) {
      setSelectedIds(new Set(initialSelectedIds));
      setPreviewIndex(0);
    }
  }, [initialSelectedIds]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((item) => {
      if (roomFilter !== 'all' && item.room_id !== roomFilter) return false;
      if (query) {
        const hit =
          item.name.toLowerCase().includes(query) ||
          item.code.toLowerCase().includes(query);
        if (!hit) return false;
      }
      return true;
    });
  }, [items, roomFilter, search]);

  const selectedItems = useMemo(
    () => items.filter((item) => selectedIds.has(item.id)),
    [items, selectedIds],
  );

  const safeIndex =
    selectedItems.length > 0 ? Math.min(previewIndex, selectedItems.length - 1) : 0;
  const activePreviewItem = selectedItems[safeIndex];

  function toggleItem(id: string) {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  }

  function selectAllVisible() {
    const next = new Set(selectedIds);
    for (const item of filteredItems) next.add(item.id);
    setSelectedIds(next);
  }

  function clearSelection() {
    setSelectedIds(new Set());
    setPreviewIndex(0);
  }

  function handlePrint() {
    if (selectedItems.length === 0) return;
    setPrintNotice('');
    setPrintDialogOpen(true);
    try {
      window.print();
    } catch {
      // Preview frames may block window.print(); the print dialog provides sheet download fallback.
    }
  }

  async function handleDownloadPrintSheet() {
    if (selectedItems.length === 0) return;
    setDownloadingSheet(true);
    setPrintNotice('');
    try {
      const dims = getLabelDimensionsMm(labelSize);
      const qrEntries = await Promise.all(
        selectedItems.map(async (item) => {
          const svg = await QRCode.toString(buildQrValue(item), {
            type: 'svg',
            margin: 1,
            width: dims.qrPx,
            color: { dark: '#0f172a', light: '#ffffff' },
          });
          return [item.id, svg] as const;
        }),
      );
      const html = buildPrintableLabelSheetHtml({
        items: selectedItems,
        roomsMap: allRoomsMap,
        paperSize,
        labelSize,
        qrSvgByItemId: new Map(qrEntries),
      });
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `roommark-qr-labels-${paperSize.toLowerCase()}-${labelSize}.html`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setPrintNotice('Printable label sheet downloaded. Open the file in your browser to print or save as PDF.');
    } finally {
      setDownloadingSheet(false);
    }
  }

  const labelDims = getLabelDimensionsMm(labelSize);
  const labelSizeLabel = labelDims.labelText;
  const qrPixelSize = labelSize === '50x50' ? 120 : labelSize === '70x45' ? 136 : 164;

  function buildQrValue(item: Item): string {
    return typeof window !== 'undefined'
      ? `${window.location.origin}/scan/${item.code}`
      : item.code;
  }

  return (
    <div className="space-y-6">
      <style>{`@media print { @page { size: ${paperSize} portrait; margin: 10mm; } }`}</style>

      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">QR labels</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Connect physical assets to their digital records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleDownloadPrintSheet()}
            disabled={selectedItems.length === 0 || downloadingSheet}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>{downloadingSheet ? 'Preparing sheet...' : 'Download print sheet'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            disabled={selectedItems.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>
              Print {selectedItems.length} {selectedItems.length === 1 ? 'label' : 'labels'}
            </span>
          </button>
        </div>
      </div>

      <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Configuration Column */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-5 bg-white border border-slate-200 rounded-xl space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">1. Select your items</h2>

            <select
              value={roomFilter}
              onChange={(e) => setRoomFilter(e.target.value)}
              aria-label="Filter items by room"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="all">All rooms</option>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search items"
                aria-label="Search items for QR labels"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 tabular-nums">
                {selectedIds.size} {selectedIds.size === 1 ? 'item' : 'items'} selected
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={selectAllVisible}
                  className="font-medium text-blue-600 hover:text-blue-700"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={clearSelection}
                  className="font-medium text-slate-600 hover:text-slate-900"
                >
                  Clear selection
                </button>
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {filteredItems.length === 0 ? (
                <div className="p-4 text-xs text-slate-500 text-center">
                  No items match your filter.
                </div>
              ) : (
                filteredItems.map((item) => {
                  const room = allRoomsMap.get(item.room_id);
                  const checked = selectedIds.has(item.id);
                  return (
                    <label
                      key={item.id}
                      className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-slate-50 transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleItem(item.id)}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {item.name}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          <span className="font-mono">{item.code}</span>
                          {room ? ` · ${room.name}` : ''}
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <div className="p-5 bg-white border border-slate-200 rounded-xl space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">2. Print settings</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="paper-size-select"
                  className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1"
                >
                  Paper size
                </label>
                <select
                  id="paper-size-select"
                  value={paperSize}
                  onChange={(e) => setPaperSize(e.target.value as 'A4' | 'Letter')}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="A4">A4</option>
                  <option value="Letter">Letter</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="label-size-select"
                  className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1"
                >
                  Label size
                </label>
                <select
                  id="label-size-select"
                  value={labelSize}
                  onChange={(e) =>
                    setLabelSize(e.target.value as '90x60' | '70x45' | '50x50')
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="90x60">90 × 60 mm</option>
                  <option value="70x45">70 × 45 mm</option>
                  <option value="50x50">50 × 50 mm</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Right Preview Column */}
        <div className="lg:col-span-7 p-6 bg-white border border-slate-200 rounded-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-semibold text-slate-900">Label preview</h2>
              {selectedItems.length > 0 && (
                <span className="text-xs text-slate-500 tabular-nums">
                  {previewMode === 'single'
                    ? `${safeIndex + 1} of ${selectedItems.length}`
                    : `${selectedItems.length} labels`}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setPreviewMode('single')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    previewMode === 'single'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Single
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('grid')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    previewMode === 'grid'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sheet
                </button>
              </div>

              {previewMode === 'single' && selectedItems.length > 1 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Previous label"
                    onClick={() =>
                      setPreviewIndex((prev) =>
                        prev === 0 ? selectedItems.length - 1 : prev - 1,
                      )
                    }
                    className="p-1.5 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next label"
                    onClick={() =>
                      setPreviewIndex((prev) => (prev + 1) % selectedItems.length)
                    }
                    className="p-1.5 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {selectedItems.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">
              Select at least one item on the left to preview printable QR labels.
            </div>
          ) : previewMode === 'single' && activePreviewItem ? (
            <div className="mt-6 py-10 px-6 bg-slate-50 border border-slate-200 rounded-xl flex flex-col items-center justify-center">
              <div className="w-full max-w-xs bg-white border border-dashed border-slate-300 rounded-xl p-6 text-center shadow-sm">
                <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
                  STI COLLEGE VALENCIA
                </div>
                <div className="mt-4 flex justify-center">
                  <QrCodeSvg value={buildQrValue(activePreviewItem)} size={qrPixelSize} />
                </div>
                <div className="mt-4 font-mono text-base font-bold text-slate-900">
                  {activePreviewItem.code}
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-900">
                  {activePreviewItem.name}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  {allRoomsMap.get(activePreviewItem.room_id)?.name || 'Unassigned'}
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-400">
                  roommark · Scan for item details
                </div>
              </div>
              <div className="mt-4 text-xs text-slate-500">
                {paperSize} · {labelSizeLabel} · Preview only
              </div>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {selectedItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-white border border-dashed border-slate-300 rounded-xl p-4 text-center"
                >
                  <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                    STI COLLEGE VALENCIA
                  </div>
                  <div className="mt-3 flex justify-center">
                    <QrCodeSvg value={buildQrValue(item)} size={112} />
                  </div>
                  <div className="mt-3 font-mono text-sm font-bold text-slate-900">
                    {item.code}
                  </div>
                  <div className="text-xs font-semibold text-slate-900 truncate">{item.name}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {allRoomsMap.get(item.room_id)?.name || 'Unassigned'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Print Preview & Sheet Export Modal (hidden during native print) */}
      {printDialogOpen && selectedItems.length > 0 && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="print-labels-modal-title"
        >
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
              <div>
                <h2 id="print-labels-modal-title" className="text-lg font-semibold text-slate-900">
                  Print QR labels ({selectedItems.length})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {paperSize} sheet · {labelSizeLabel} cut boxes
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPrintDialogOpen(false)}
                aria-label="Close print labels dialog"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 bg-slate-50">
              <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900">
                Your browser print dialog was triggered. If your browser or preview frame suppresses pop-up print dialogs, use <strong>Download printable sheet</strong> below and open the file to print or save as PDF.
              </div>

              {printNotice && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-800">
                  {printNotice}
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {selectedItems.map((item) => (
                  <div
                    key={item.id}
                    className="border border-dashed border-slate-300 rounded-lg p-4 text-center flex flex-col items-center justify-between"
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                      STI COLLEGE VALENCIA
                    </div>
                    <div className="my-3 flex justify-center">
                      <QrCodeSvg value={buildQrValue(item)} size={112} />
                    </div>
                    <div className="font-mono text-sm font-bold text-slate-900">{item.code}</div>
                    <div className="text-xs font-semibold text-slate-900 truncate max-w-full">
                      {item.name}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate max-w-full">
                      {allRoomsMap.get(item.room_id)?.name || 'Unassigned'}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setPrintDialogOpen(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Close
              </button>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleDownloadPrintSheet()}
                  disabled={downloadingSheet}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50"
                >
                  <Download className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  <span>{downloadingSheet ? 'Preparing...' : 'Download printable sheet'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      window.print();
                    } catch {
                      // Fallback notice already visible
                    }
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                >
                  <Printer className="w-4 h-4" aria-hidden="true" />
                  <span>Trigger browser print</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Print-only Cut Sheet */}
      <div className="hidden print:flex print:flex-wrap print:gap-4 print:p-0">
        {selectedItems.map((item) => (
          <div
            key={item.id}
            style={{
              width: `${labelDims.widthMm}mm`,
              minHeight: `${labelDims.heightMm}mm`,
            }}
            className="border border-dashed border-slate-400 rounded-md p-3 text-center break-inside-avoid flex flex-col items-center justify-between bg-white"
          >
            <div className="text-[9px] font-semibold uppercase tracking-widest text-slate-600">
              STI COLLEGE VALENCIA
            </div>
            <div className="my-2 flex justify-center">
              <QrCodeSvg value={buildQrValue(item)} size={labelDims.qrPx} />
            </div>
            <div className="font-mono text-xs font-bold text-slate-900">{item.code}</div>
            <div className="text-xs font-semibold text-slate-900 max-w-full truncate">
              {item.name}
            </div>
            <div className="text-[10px] text-slate-600 max-w-full truncate">
              {allRoomsMap.get(item.room_id)?.name || 'Unassigned'}
            </div>
            <div className="w-full mt-2 pt-1.5 border-t border-slate-200 text-[9px] text-slate-500">
              roommark · Scan for item details
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
