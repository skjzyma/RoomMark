import { useMemo, useState } from 'react';
import { ArrowRight, Building2, Plus, Search, UserPlus } from 'lucide-react';
import { isAttentionStatus } from '../shared/roommarkRules';
import type { ActiveActor, Item, Person, Room, SchoolYear } from '../shared/types';

interface RoomsViewProps {
  actor: ActiveActor;
  schoolYear: SchoolYear;
  rooms: Room[];
  items: Item[];
  personsMap: Map<string, Person>;
  canManageRooms: boolean;
  onOpenRoom: (roomId: string) => void;
  onOpenAddRoom: () => void;
  onOpenAddCustodian?: () => void;
}

export function RoomsView({
  actor,
  schoolYear,
  rooms,
  items,
  personsMap,
  canManageRooms,
  onOpenRoom,
  onOpenAddRoom,
  onOpenAddCustodian,
}: RoomsViewProps) {
  const [search, setSearch] = useState('');
  const [buildingFilter, setBuildingFilter] = useState('all');
  const [tab, setTab] = useState<'all' | 'attention'>('all');

  const buildings = useMemo(() => {
    const unique = new Set(rooms.map((r) => r.building.split('-')[0].trim()));
    return Array.from(unique).sort();
  }, [rooms]);

  const roomStats = useMemo(() => {
    const map = new Map<string, { total: number; attention: number }>();
    for (const room of rooms) {
      map.set(room.id, { total: 0, attention: 0 });
    }
    for (const item of items) {
      const current = map.get(item.room_id);
      if (current) {
        current.total += 1;
        if (isAttentionStatus(item.status)) {
          current.attention += 1;
        }
      }
    }
    return map;
  }, [rooms, items]);

  const attentionRoomCount = useMemo(
    () => rooms.filter((r) => (roomStats.get(r.id)?.attention || 0) > 0).length,
    [rooms, roomStats],
  );

  const filteredRooms = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rooms.filter((room) => {
      const custodian = personsMap.get(room.person_in_charge_id);
      const stats = roomStats.get(room.id) || { total: 0, attention: 0 };

      if (tab === 'attention' && stats.attention === 0) {
        return false;
      }
      if (buildingFilter !== 'all' && !room.building.startsWith(buildingFilter)) {
        return false;
      }
      if (query) {
        const matchesName = room.name.toLowerCase().includes(query);
        const matchesBuilding = room.building.toLowerCase().includes(query);
        const matchesCustodian = custodian?.full_name.toLowerCase().includes(query);
        if (!matchesName && !matchesBuilding && !matchesCustodian) {
          return false;
        }
      }
      return true;
    });
  }, [rooms, personsMap, roomStats, tab, buildingFilter, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Rooms</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Organized spaces. Clear accountability.
          </p>
          <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 tabular-nums">
            <span>{rooms.length} rooms</span>
            <span aria-hidden="true">·</span>
            <span>{items.length} registered items</span>
            <span aria-hidden="true">·</span>
            <span>{buildings.length} buildings</span>
            <span aria-hidden="true">·</span>
            <span>
              S.Y. {schoolYear.name} ({schoolYear.semester})
            </span>
          </div>
        </div>

        {canManageRooms && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onOpenAddCustodian && (
              <button
                type="button"
                onClick={onOpenAddCustodian}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4 text-slate-500" aria-hidden="true" />
                <span>Add custodian</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAddRoom}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add room</span>
            </button>
          </div>
        )}
      </div>

      {/* Filter Toolbar */}
      <div className="p-4 bg-white border border-slate-200 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search rooms or custodians..."
            aria-label="Search rooms or custodians"
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={buildingFilter}
            onChange={(e) => setBuildingFilter(e.target.value)}
            aria-label="Filter by building"
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">All buildings</option>
            {buildings.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All rooms ({rooms.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('attention')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'attention'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Needs attention ({attentionRoomCount})
            </button>
          </div>
        </div>
      </div>

      {/* Room Cards Grid */}
      {filteredRooms.length === 0 ? (
        <div className="p-10 bg-white border border-slate-200 rounded-xl text-center">
          <p className="text-sm font-medium text-slate-900">No rooms match your filter</p>
          <p className="text-xs text-slate-500 mt-1">
            {actor.role === 'custodian'
              ? 'Only rooms assigned to you are shown here.'
              : 'Try clearing your search or create a new room.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredRooms.map((room) => {
            const custodian = personsMap.get(room.person_in_charge_id);
            const stats = roomStats.get(room.id) || { total: 0, attention: 0 };

            return (
              <button
                key={room.id}
                type="button"
                onClick={() => onOpenRoom(room.id)}
                className="text-left p-5 bg-white border border-slate-200 rounded-xl hover:border-blue-300 hover:shadow-sm transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <span className="text-xs font-medium text-slate-500 tabular-nums">
                      {stats.total} {stats.total === 1 ? 'item' : 'items'}
                    </span>
                  </div>

                  <h2 className="mt-4 text-base font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                    {room.name}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">{room.building}</p>

                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Person-in-charge
                    </div>
                    <div className="text-sm font-medium text-slate-800 mt-0.5">
                      {custodian?.full_name || 'Unassigned'}
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-medium">
                  {stats.attention === 0 ? (
                    <span className="text-emerald-700">All items accounted for</span>
                  ) : (
                    <span className="text-amber-700 tabular-nums">
                      {stats.attention} {stats.attention === 1 ? 'item needs' : 'items need'} attention
                    </span>
                  )}
                  <ArrowRight
                    className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition-colors"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
