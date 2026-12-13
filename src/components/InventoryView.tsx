import { useMemo, useState } from 'react';
import { ArrowRight, Minus, Pencil, Plus, QrCode, Search, Trash2 } from 'lucide-react';
import {
  formatShortTimestamp,
  MAX_ITEM_QUANTITY,
  normalizeItemQuantity,
} from '../shared/roommarkRules';
import {
  ITEM_CATEGORIES,
  ITEM_STATUSES,
  type Item,
  type Room,
  type SchoolYear,
} from '../shared/types';
import { ItemThumbnail } from './ItemThumbnail';
import { StatusBadge } from './StatusBadge';

interface InventoryViewProps {
  schoolYear: SchoolYear;
  rooms: Room[];
  items: Item[];
  allRoomsMap: Map<string, Room>;
  canAddItems: boolean;
  canManageItem: (item: Item) => boolean;
  onOpenItem: (itemId: string) => void;
  onAddItem: (defaultRoomId?: string) => void;
  onEditItem: (item: Item) => void;
  onDeleteItem: (item: Item) => void;
  onUpdateQuantity: (item: Item, nextQuantity: number) => Promise<void>;
  onGenerateQrLabels: (itemIds: string[]) => void;
}

export function InventoryView({
  schoolYear,
  rooms,
  items,
  allRoomsMap,
  canAddItems,
  canManageItem,
  onOpenItem,
  onAddItem,
  onEditItem,
  onDeleteItem,
  onUpdateQuantity,
  onGenerateQrLabels,
}: InventoryViewProps) {
  const [search, setSearch] = useState('');
  const [roomFilter, setRoomFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [updatingQtyId, setUpdatingQtyId] = useState<string | null>(null);

  const totalUnits = useMemo(
    () => items.reduce((sum, item) => sum + normalizeItemQuantity(item.quantity), 0),
    [items],
  );

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((item) => {
      if (roomFilter !== 'all' && item.room_id !== roomFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (query) {
        const roomName = allRoomsMap.get(item.room_id)?.name.toLowerCase() || '';
        const hit =
          item.name.toLowerCase().includes(query) ||
          item.code.toLowerCase().includes(query) ||
          item.serial_number.toLowerCase().includes(query) ||
          roomName.includes(query);
        if (!hit) return false;
      }
      return true;
    });
  }, [items, roomFilter, statusFilter, categoryFilter, search, allRoomsMap]);

  const allSelected =
    filteredItems.length > 0 && filteredItems.every((i) => selectedIds.has(i.id));

  function toggleAll() {
    const next = new Set(selectedIds);
    if (allSelected) {
      for (const i of filteredItems) next.delete(i.id);
    } else {
      for (const i of filteredItems) next.add(i.id);
    }
    setSelectedIds(next);
  }

  function toggleOne(id: string) {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  }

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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Inventory</h1>
          <p className="text-sm text-slate-500 mt-0.5 tabular-nums">
            {items.length} registered {items.length === 1 ? 'item' : 'items'} · {totalUnits}{' '}
            {totalUnits === 1 ? 'unit' : 'units'} in S.Y. {schoolYear.name} · {schoolYear.semester}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() =>
              onGenerateQrLabels(
                selectedIds.size > 0
                  ? Array.from(selectedIds)
                  : filteredItems.map((i) => i.id),
              )
            }
            disabled={filteredItems.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <QrCode className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>
              {selectedIds.size > 0
                ? `Print QR labels (${selectedIds.size})`
                : 'Print QR labels'}
            </span>
          </button>

          {canAddItems && (
            <button
              type="button"
              onClick={() => onAddItem(roomFilter !== 'all' ? roomFilter : undefined)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add item</span>
            </button>
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="relative md:col-span-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, ID, serial..."
              aria-label="Search inventory items"
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <select
            value={roomFilter}
            onChange={(e) => setRoomFilter(e.target.value)}
            aria-label="Filter by room"
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">All rooms</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>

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

        {filteredItems.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-500">
              {items.length === 0
                ? 'No items registered in your assigned rooms yet.'
                : 'No items match your current filters.'}
            </p>
            {items.length === 0 && canAddItems && rooms.length > 0 && (
              <button
                type="button"
                onClick={() => onAddItem(roomFilter !== 'all' ? roomFilter : undefined)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add your first item</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 pl-4 pr-1 w-8">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      aria-label="Select all items"
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                  </th>
                  <th className="py-3 px-2.5">Item / ID</th>
                  <th className="py-3 px-2.5">Room</th>
                  <th className="py-3 px-2.5">Category</th>
                  <th className="py-3 px-2.5">Qty</th>
                  <th className="py-3 px-2.5">Status</th>
                  <th className="py-3 px-2.5 hidden xl:table-cell">Updated</th>
                  <th className="py-3 pl-2.5 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredItems.map((item) => {
                  const room = allRoomsMap.get(item.room_id);
                  const qty = normalizeItemQuantity(item.quantity);
                  const editable = canManageItem(item);
                  const busy = updatingQtyId === item.id;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 pl-4 pr-1">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(item.id)}
                          onChange={() => toggleOne(item.id)}
                          aria-label={`Select ${item.name}`}
                          className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                        />
                      </td>
                      <td className="py-3.5 px-2.5">
                        <div className="flex items-center gap-2.5 min-w-0 max-w-[195px]">
                          <ItemThumbnail src={item.image_url} alt={item.name} size="sm" />
                          <div className="min-w-0">
                            <div className="font-medium text-slate-900 truncate">{item.name}</div>
                            <div className="text-xs font-mono text-slate-500">{item.code}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-2.5 text-slate-600 max-w-[125px]">
                        <div className="truncate" title={room?.name || 'Unassigned'}>
                          {room?.name || 'Unassigned'}
                        </div>
                      </td>
                      <td className="py-3.5 px-2.5 text-slate-600 max-w-[110px]">
                        <div className="truncate" title={item.category}>
                          {item.category}
                        </div>
                      </td>
                      <td className="py-3.5 px-2.5 whitespace-nowrap">
                        {editable ? (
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
                            <span className="px-1.5 text-xs font-mono font-semibold text-slate-900 tabular-nums min-w-[1.75rem] text-center">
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
                      <td className="py-3.5 px-2.5 whitespace-nowrap">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="py-3.5 px-2.5 text-xs text-slate-500 tabular-nums whitespace-nowrap hidden xl:table-cell">
                        {formatShortTimestamp(item.updated_at)}
                      </td>
                      <td className="py-3.5 pl-2.5 pr-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          {editable && (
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
    </div>
  );
}
