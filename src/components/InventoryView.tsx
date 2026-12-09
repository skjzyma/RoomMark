import { useMemo, useState } from 'react';
import { ArrowRight, Plus, QrCode, Search } from 'lucide-react';
import { formatShortTimestamp } from '../shared/roommarkRules';
import {
  ITEM_CATEGORIES,
  ITEM_STATUSES,
  type Item,
  type Room,
  type SchoolYear,
} from '../shared/types';
import { StatusBadge } from './StatusBadge';

interface InventoryViewProps {
  schoolYear: SchoolYear;
  rooms: Room[];
  items: Item[];
  allRoomsMap: Map<string, Room>;
  canAddItems: boolean;
  onOpenItem: (itemId: string) => void;
  onAddItem: () => void;
  onGenerateQrLabels: (itemIds: string[]) => void;
}

export function InventoryView({
  schoolYear,
  rooms,
  items,
  allRoomsMap,
  canAddItems,
  onOpenItem,
  onAddItem,
  onGenerateQrLabels,
}: InventoryViewProps) {
  const [search, setSearch] = useState('');
  const [roomFilter, setRoomFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Inventory</h1>
          <p className="text-sm text-slate-500 mt-0.5 tabular-nums">
            {items.length} registered assets in S.Y. {schoolYear.name} · {schoolYear.semester}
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
              onClick={onAddItem}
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
          <div className="p-10 text-center text-sm text-slate-500">
            No items match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 pl-5 pr-2 w-10">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      aria-label="Select all items"
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                  </th>
                  <th className="py-3 px-4">Item / ID</th>
                  <th className="py-3 px-4">Room</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Updated</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredItems.map((item) => {
                  const room = allRoomsMap.get(item.room_id);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 pl-5 pr-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(item.id)}
                          onChange={() => toggleOne(item.id)}
                          aria-label={`Select ${item.name}`}
                          className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                        />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{item.name}</div>
                        <div className="text-xs font-mono text-slate-500">{item.code}</div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">{room?.name || 'Unassigned'}</td>
                      <td className="py-3.5 px-4 text-slate-600">{item.category}</td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatShortTimestamp(item.updated_at)}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenItem(item.id)}
                          className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
                        >
                          <span>View item</span>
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
