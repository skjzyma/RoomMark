import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Minus, Pencil, Plus, QrCode, Search, Trash2, X } from 'lucide-react';
import {
  buildRoomQrValue,
  formatShortTimestamp,
  MAX_ITEM_QUANTITY,
  normalizeItemQuantity,
} from '../shared/roommarkRules';
import {
  ITEM_CATEGORIES,
  ITEM_STATUSES,
  type Item,
  type Person,
  type Room,
  type SchoolYear,
  type StatusLog,
} from '../shared/types';
import { ItemThumbnail } from './ItemThumbnail';
import { QrCodeSvg } from './QrCodeSvg';
import { StatusBadge } from './StatusBadge';

interface RoomDetailViewProps {
  room: Room;
  schoolYear: SchoolYear;
  custodian?: Person;
  items: Item[];
  logs: StatusLog[];
  canManageRoom: boolean;
  canReassignCustodian: boolean;
  canAddItems: boolean;
  backLabel?: string;
  onBack: () => void;
  onEditRoom: () => void;
  onDeleteRoom: () => void;
  onAddItem: () => void;
  onEditItem: (item: Item) => void;
  onDeleteItem: (item: Item) => void;
  onDeleteSelectedItems: (items: Item[]) => void;
  onOpenRoomQr: () => void;
  onUpdateQuantity: (item: Item, nextQuantity: number) => Promise<void>;
  onOpenItem: (itemId: string) => void;
  onGenerateQrLabels: (itemIds: string[]) => void;
}

export function RoomDetailView({
  room,
  schoolYear,
  custodian,
  items,
  logs,
  canManageRoom,
  canReassignCustodian,
  canAddItems,
  backLabel = 'All rooms',
  onBack,
  onEditRoom,
  onDeleteRoom,
  onAddItem,
  onEditItem,
  onDeleteItem,
  onDeleteSelectedItems,
  onOpenRoomQr,
  onUpdateQuantity,
  onOpenItem,
  onGenerateQrLabels,
}: RoomDetailViewProps) {
  const [activeTab, setActiveTab] = useState<'inventory' | 'activity'>('inventory');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [updatingQtyId, setUpdatingQtyId] = useState<string | null>(null);

  const itemsMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const validSelectedIds = useMemo(() => {
    const next = new Set<string>();
    for (const id of selectedIds) {
      if (itemsMap.has(id)) {
        next.add(id);
      }
    }
    return next;
  }, [selectedIds, itemsMap]);

  const selectedItemsList = useMemo(
    () => items.filter((item) => validSelectedIds.has(item.id)),
    [items, validSelectedIds],
  );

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
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }
      if (query) {
        const hit =
          item.name.toLowerCase().includes(query) ||
          item.code.toLowerCase().includes(query) ||
          item.serial_number.toLowerCase().includes(query);
        if (!hit) return false;
      }
      return true;
    });
  }, [items, statusFilter, categoryFilter, search]);

  const allVisibleSelected =
    filteredItems.length > 0 && filteredItems.every((i) => validSelectedIds.has(i.id));

  function toggleSelectAll() {
    const next = new Set(validSelectedIds);
    if (allVisibleSelected) {
      for (const item of filteredItems) next.delete(item.id);
    } else {
      for (const item of filteredItems) next.add(item.id);
    }
    setSelectedIds(next);
  }

  function toggleOne(id: string) {
    const next = new Set(validSelectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  }

  function handleGenerateLabels() {
    const targetIds =
      validSelectedIds.size > 0
        ? Array.from(validSelectedIds)
        : filteredItems.map((i) => i.id);
    onGenerateQrLabels(targetIds);
  }

  const roomQrUrl =
    typeof window !== 'undefined'
      ? buildRoomQrValue(window.location.origin, room.id)
      : buildRoomQrValue('', room.id);

  async function handleStepQuantity(item: Item, delta: number) {
    const current = normalizeItemQuantity(item.quantity);
    const next = Math.max(0, Math.min(MAX_ITEM_QUANTITY, current + delta));
    if (next === current) return;
    setUpdatingQtyId(item.id);
    try {
      await onUpdateQuantity(item, next);
    } finally {
      setUpdatingQtyId((prev) => (prev === item.id ? null : prev));
    }
  }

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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{room.name}</h1>
          <p className="text-sm text-slate-500 mt-0.5">{room.building}</p>
        </div>

        {(canManageRoom || canAddItems) && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {canManageRoom && (
              <>
                <button
                  type="button"
                  onClick={onEditRoom}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <Pencil className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  <span>Edit room</span>
                </button>
                <button
                  type="button"
                  onClick={onDeleteRoom}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-red-700 bg-white border border-slate-200 rounded-lg hover:bg-red-50 hover:border-red-200 transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>Delete room</span>
                </button>
              </>
            )}
            {canAddItems && (
              <button
                type="button"
                onClick={onAddItem}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add item</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Metadata Strip + Room QR Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-4 p-5 bg-white border border-slate-200 rounded-xl content-center">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Person-in-charge
            </div>
            <div className="text-sm font-semibold text-slate-900 mt-1">
              {custodian?.full_name || 'Unassigned'}
            </div>
            {canReassignCustodian && (
              <button
                type="button"
                onClick={onEditRoom}
                className="mt-1 text-xs font-medium text-blue-600 hover:underline"
              >
                {custodian ? 'Change custodian' : 'Assign custodian'}
              </button>
            )}
          </div>
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              School year
            </div>
            <div className="text-sm font-semibold text-slate-900 mt-1 tabular-nums">
              {schoolYear.name}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Semester
            </div>
            <div className="text-sm font-semibold text-slate-900 mt-1">{schoolYear.semester}</div>
          </div>
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Total items
            </div>
            <div className="text-sm font-semibold text-slate-900 mt-1 tabular-nums">
              {totalUnits} {totalUnits === 1 ? 'unit' : 'units'} · {items.length}{' '}
              {items.length === 1 ? 'record' : 'records'}
            </div>
          </div>
        </div>

        <div className="p-4 bg-white border border-slate-200 rounded-xl flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Room QR code
            </div>
            <div className="text-sm font-semibold text-slate-900 mt-1">
              Scan for all items
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Displays {items.length} {items.length === 1 ? 'item' : 'items'} inside this room
            </p>
            <button
              type="button"
              onClick={onOpenRoomQr}
              className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline whitespace-nowrap"
            >
              <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
              <span>View &amp; print room QR</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onOpenRoomQr}
            aria-label={`Open QR code for ${room.name}`}
            className="p-2 bg-white border border-slate-200 rounded-xl hover:border-blue-400 transition-colors shrink-0"
          >
            <QrCodeSvg value={roomQrUrl} size={76} />
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex items-center gap-6 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('inventory')}
          className={`pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'inventory'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Inventory ({items.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('activity')}
          className={`pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'activity'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Activity log ({logs.length})
        </button>
      </div>

      {activeTab === 'inventory' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900">Room inventory</h2>
              <div className="flex flex-wrap items-center gap-2">
                {validSelectedIds.size > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setSelectedIds(new Set())}
                      className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Clear ({validSelectedIds.size})</span>
                    </button>
                    {canManageRoom && (
                      <button
                        type="button"
                        onClick={() => onDeleteSelectedItems(selectedItemsList)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Delete selected ({validSelectedIds.size})</span>
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={handleGenerateLabels}
                  disabled={items.length === 0}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <QrCode className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>
                    {validSelectedIds.size > 0
                      ? `Generate QR labels (${validSelectedIds.size})`
                      : 'Generate QR labels'}
                  </span>
                </button>
              </div>
            </div>

            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search item name, ID or serial number"
                  aria-label="Search room inventory"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="all">All statuses</option>
                {ITEM_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="all">All categories</option>
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-slate-500">
                {items.length === 0
                  ? 'No items registered in this room yet.'
                  : 'No items found in this room matching the current filter.'}
              </p>
              {items.length === 0 && canAddItems && (
                <button
                  type="button"
                  onClick={onAddItem}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add item to {room.name}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 pl-5 pr-2 w-10">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAll}
                        aria-label="Select all visible items"
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                      />
                    </th>
                    <th className="py-3 px-4">Item / ID</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Qty</th>
                    <th className="py-3 px-4">Serial number</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredItems.map((item) => {
                    const qty = normalizeItemQuantity(item.quantity);
                    const busy = updatingQtyId === item.id;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 pl-5 pr-2">
                          <input
                            type="checkbox"
                            checked={validSelectedIds.has(item.id)}
                            onChange={() => toggleOne(item.id)}
                            aria-label={`Select ${item.name}`}
                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                          />
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <ItemThumbnail src={item.image_url} alt={item.name} size="sm" />
                            <div className="min-w-0">
                              <div className="font-medium text-slate-900 truncate">{item.name}</div>
                              <div className="text-xs font-mono text-slate-500">{item.code}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">{item.category}</td>
                        <td className="py-3.5 px-4">
                          {canManageRoom ? (
                            <div className="inline-flex items-center border border-slate-200 rounded-md bg-white">
                              <button
                                type="button"
                                onClick={() => void handleStepQuantity(item, -1)}
                                disabled={busy || qty <= 0}
                                aria-label={`Decrease quantity for ${item.name}`}
                                className="px-1.5 py-1 text-slate-500 hover:text-slate-900 hover:bg-slate-50 disabled:opacity-40 transition-colors"
                              >
                                <Minus className="w-3 h-3" aria-hidden="true" />
                              </button>
                              <span className="px-2 text-xs font-mono font-semibold text-slate-900 tabular-nums min-w-[2rem] text-center">
                                {qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleStepQuantity(item, 1)}
                                disabled={busy || qty >= MAX_ITEM_QUANTITY}
                                aria-label={`Increase quantity for ${item.name}`}
                                className="px-1.5 py-1 text-slate-500 hover:text-slate-900 hover:bg-slate-50 disabled:opacity-40 transition-colors"
                              >
                                <Plus className="w-3 h-3" aria-hidden="true" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs font-mono font-semibold text-slate-800 tabular-nums">
                              {qty}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                          {item.serial_number}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={item.status} />
                        </td>
                        <td className="py-3.5 px-6 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {canManageRoom && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onEditItem(item)}
                                  aria-label={`Edit ${item.name}`}
                                  className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteItem(item)}
                                  aria-label={`Delete ${item.name}`}
                                  className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => onOpenItem(item.id)}
                              aria-label={`View ${item.name}`}
                              className="inline-flex items-center gap-1 ml-1 text-sm font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
                            >
                              <span>View</span>
                              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Room status history</h2>
          {logs.length === 0 ? (
            <p className="text-sm text-slate-500">No status updates recorded for this room yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {logs.map((log) => {
                const item = itemsMap.get(log.item_id);
                return (
                  <div key={log.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-medium text-slate-900">
                          {item?.name || 'Item'}
                        </span>
                        {item && <span className="text-xs font-mono text-slate-500">{item.code}</span>}
                        <span className="text-slate-400">·</span>
                        <StatusBadge status={log.new_status} />
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {log.changed_by_name} · {log.notes}
                      </p>
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums shrink-0">
                      {formatShortTimestamp(log.timestamp)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
