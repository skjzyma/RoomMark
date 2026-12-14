import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Flag,
  LogIn,
  QrCode,
  Search,
} from 'lucide-react';
import { buildRoomQrValue, normalizeItemQuantity } from '../shared/roommarkRules';
import { ITEM_STATUSES, type Item, type Person, type Room, type SchoolYear } from '../shared/types';
import { ItemThumbnail } from './ItemThumbnail';
import { QrCodeSvg } from './QrCodeSvg';
import { StatusBadge } from './StatusBadge';

interface ScannedRoomViewProps {
  room: Room;
  schoolYear?: SchoolYear;
  custodian?: Person;
  items: Item[];
  backLabel?: string;
  onBack: () => void;
  onOpenItem: (item: Item) => void;
  onRequestSignIn?: () => void;
  onReportProblem?: () => void;
}

export function ScannedRoomView({
  room,
  schoolYear,
  custodian,
  items,
  backLabel = 'Back to scanner',
  onBack,
  onOpenItem,
  onRequestSignIn,
  onReportProblem,
}: ScannedRoomViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const totalUnits = useMemo(
    () => items.reduce((sum, item) => sum + normalizeItemQuantity(item.quantity), 0),
    [items],
  );

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }
      if (query) {
        return (
          item.name.toLowerCase().includes(query) ||
          item.code.toLowerCase().includes(query) ||
          item.category.toLowerCase().includes(query) ||
          item.serial_number.toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [items, search, statusFilter]);

  const roomQrUrl =
    typeof window !== 'undefined'
      ? buildRoomQrValue(window.location.origin, room.id)
      : buildRoomQrValue('', room.id);

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>{backLabel}</span>
      </button>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700">
            <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Scanned room inventory</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">{room.name}</h1>
          <p className="text-sm text-slate-500 mt-0.5">{room.building}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onReportProblem && (
            <button
              type="button"
              onClick={onReportProblem}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Flag className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>Report problem</span>
            </button>
          )}
          {onRequestSignIn && (
            <button
              type="button"
              onClick={onRequestSignIn}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>Staff sign in</span>
            </button>
          )}
        </div>
      </div>

      {/* Room Summary & Room QR */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 items-stretch">
        <div className="lg:col-span-3 grid grid-cols-2 sm:grid-cols-3 gap-4 p-5 bg-white border border-slate-200 rounded-xl">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Person-in-charge
            </div>
            <div className="text-sm font-semibold text-slate-900 mt-1">
              {custodian?.full_name || 'Unassigned'}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              School year
            </div>
            <div className="text-sm font-semibold text-slate-900 mt-1 tabular-nums">
              {schoolYear ? `${schoolYear.name} · ${schoolYear.semester}` : '—'}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Items inside
            </div>
            <div className="text-sm font-semibold text-slate-900 mt-1 tabular-nums">
              {totalUnits} {totalUnits === 1 ? 'unit' : 'units'} · {items.length}{' '}
              {items.length === 1 ? 'record' : 'records'}
            </div>
          </div>
        </div>

        <div className="p-4 bg-white border border-slate-200 rounded-xl flex items-center gap-3.5">
          <div className="p-1.5 bg-white border border-slate-200 rounded-lg shrink-0">
            <QrCodeSvg value={roomQrUrl} size={60} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <Building2 className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
              <span>Room QR</span>
            </div>
            <div className="text-[11px] font-mono text-slate-500 truncate mt-0.5">{room.id}</div>
          </div>
        </div>
      </div>

      {/* Room Items List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Items in {room.name} ({filteredItems.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Select any item to view its full details and status history.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search items in room..."
                aria-label="Search items in scanned room"
                className="w-full sm:w-60 pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter scanned room items by status"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="all">All statuses</option>
              {ITEM_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {items.length === 0
              ? 'No items are currently registered inside this room.'
              : 'No items match the current search or status filter.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-6">Item / ID</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Qty</th>
                  <th className="py-3 px-4">Serial number</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredItems.map((item) => {
                  const qty = normalizeItemQuantity(item.quantity);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-6">
                        <div className="flex items-center gap-3 min-w-0">
                          <ItemThumbnail src={item.image_url} alt={item.name} size="sm" />
                          <div className="min-w-0">
                            <div className="font-medium text-slate-900 truncate">{item.name}</div>
                            <div className="text-xs font-mono text-slate-500">{item.code}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">{item.category}</td>
                      <td className="py-3.5 px-4 text-xs font-mono font-semibold text-slate-800 tabular-nums">
                        {qty}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                        {item.serial_number}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenItem(item)}
                          aria-label={`View ${item.name}`}
                          className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
                        >
                          <span>View</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
