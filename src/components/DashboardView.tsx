import { ArrowRight, ArrowUpRight, LogIn, Plus, QrCode } from 'lucide-react';
import {
  computeInventoryHealth,
  formatShortTimestamp,
  isAttentionStatus,
  normalizeItemQuantity,
} from '../shared/roommarkRules';
import type { ActiveActor, Item, Room, SchoolYear } from '../shared/types';
import { ItemThumbnail } from './ItemThumbnail';
import { StatusBadge } from './StatusBadge';

interface DashboardViewProps {
  actor: ActiveActor;
  schoolYear: SchoolYear;
  rooms: Room[];
  items: Item[];
  allRoomsMap: Map<string, Room>;
  canAddItems: boolean;
  onNavigate: (view: 'rooms' | 'inventory' | 'scan' | 'qr-labels' | 'school-years' | 'feedback') => void;
  onOpenItem: (itemId: string) => void;
  onOpenAddItem: () => void;
  onRequestSignIn?: () => void;
}

export function DashboardView({
  actor,
  schoolYear,
  rooms,
  items,
  allRoomsMap,
  canAddItems,
  onNavigate,
  onOpenItem,
  onOpenAddItem,
  onRequestSignIn,
}: DashboardViewProps) {
  const health = computeInventoryHealth(items);
  const buildingsCount = new Set(rooms.map((r) => r.building.split('-')[0].trim())).size;
  const attentionItems = items.filter((item) => isAttentionStatus(item.status));

  const pctAvailable = health.total > 0 ? (health.available / health.total) * 100 : 0;
  const pctInUse = health.total > 0 ? (health.inUse / health.total) * 100 : 0;
  const pctMaintenance = health.total > 0 ? (health.needsMaintenance / health.total) * 100 : 0;
  const pctBroken = health.total > 0 ? (health.broken / health.total) * 100 : 0;
  const pctMissing = health.total > 0 ? (health.missing / health.total) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            A clear view of every room and every asset
            {actor.role === 'custodian' ? ` assigned to ${actor.full_name}` : ''}.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('scan')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <QrCode className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>Scan QR</span>
          </button>

          {canAddItems && (
            <button
              type="button"
              onClick={onOpenAddItem}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add item</span>
            </button>
          )}
        </div>
      </div>

      {/* School Year Context Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3 bg-white border border-slate-200 rounded-xl">
        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <span className="font-semibold text-slate-900">S.Y. {schoolYear.name}</span>
          <span aria-hidden="true">·</span>
          <span>{schoolYear.semester}</span>
          <span aria-hidden="true">·</span>
          <span>
            {schoolYear.is_current
              ? 'Active inventory workspace'
              : 'Closed historical ledger (read-only)'}
          </span>
        </div>

        {actor.role === 'super_admin' && (
          <button
            type="button"
            onClick={() => onNavigate('school-years')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <span>View school years</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        )}

        {actor.role === 'guest' && onRequestSignIn && (
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs text-slate-500">Read-only guest view (login optional)</span>
            <button
              type="button"
              onClick={onRequestSignIn}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign in</span>
            </button>
          </div>
        )}
      </div>

      {/* 4-Column KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('rooms')}
          className="text-left p-5 bg-white border border-slate-200 rounded-xl hover:border-slate-300 transition-colors group"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total rooms</span>
            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700" aria-hidden="true" />
          </div>
          <div className="mt-3 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {rooms.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Across {buildingsCount} {buildingsCount === 1 ? 'building' : 'buildings'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('inventory')}
          className="text-left p-5 bg-white border border-slate-200 rounded-xl hover:border-slate-300 transition-colors group"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total items</span>
            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700" aria-hidden="true" />
          </div>
          <div className="mt-3 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {health.total}
          </div>
          <div className="mt-1 text-xs text-slate-500">Registered this school year</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('inventory')}
          className="text-left p-5 bg-white border border-slate-200 rounded-xl hover:border-slate-300 transition-colors group"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Available</span>
            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700" aria-hidden="true" />
          </div>
          <div className="mt-3 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {health.available}
          </div>
          <div className="mt-1 text-xs text-slate-500">Ready for use</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('inventory')}
          className="text-left p-5 bg-white border border-slate-200 rounded-xl hover:border-slate-300 transition-colors group"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Needs attention</span>
            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700" aria-hidden="true" />
          </div>
          <div className="mt-3 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {health.needsAttention}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {health.needsMaintenance} maintenance · {health.broken} broken · {health.missing} missing
          </div>
        </button>
      </div>

      {/* Inventory Health + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        <div className="lg:col-span-2 p-6 bg-white border border-slate-200 rounded-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-slate-900">Inventory health</h2>
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                {health.total} items in total
              </span>
            </div>

            <div className="mt-5 h-3 w-full bg-slate-100 rounded-full overflow-hidden flex">
              {pctAvailable > 0 && (
                <div
                  style={{ width: `${pctAvailable}%` }}
                  className="bg-emerald-500 h-full"
                  title={`Available: ${health.available}`}
                />
              )}
              {pctInUse > 0 && (
                <div
                  style={{ width: `${pctInUse}%` }}
                  className="bg-blue-500 h-full"
                  title={`In Use: ${health.inUse}`}
                />
              )}
              {pctMaintenance > 0 && (
                <div
                  style={{ width: `${pctMaintenance}%` }}
                  className="bg-amber-500 h-full"
                  title={`Needs Maintenance: ${health.needsMaintenance}`}
                />
              )}
              {pctBroken > 0 && (
                <div
                  style={{ width: `${pctBroken}%` }}
                  className="bg-red-500 h-full"
                  title={`Broken: ${health.broken}`}
                />
              )}
              {pctMissing > 0 && (
                <div
                  style={{ width: `${pctMissing}%` }}
                  className="bg-rose-700 h-full"
                  title={`Missing: ${health.missing}`}
                />
              )}
            </div>

            <div className="mt-6 grid grid-cols-2 sm:grid-cols-5 gap-4">
              <div>
                <div className="text-xs text-slate-500">Available</div>
                <div className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                  {health.available}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">In Use</div>
                <div className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                  {health.inUse}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Maintenance</div>
                <div className="mt-1 text-xl font-bold text-amber-700 tabular-nums">
                  {health.needsMaintenance}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Broken</div>
                <div className="mt-1 text-xl font-bold text-red-700 tabular-nums">
                  {health.broken}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Missing</div>
                <div className="mt-1 text-xl font-bold text-rose-700 tabular-nums">
                  {health.missing}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 text-xs text-slate-500 tabular-nums">
            {health.operationalRate}% of assets are available or in active use.
          </div>
        </div>

        <div className="p-6 bg-white border border-slate-200 rounded-xl flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Keep inventory moving</h2>
            <div className="mt-4 divide-y divide-slate-100">
              <button
                type="button"
                onClick={() => onNavigate('qr-labels')}
                className="w-full py-3 flex items-center justify-between text-left hover:bg-slate-50 rounded-lg px-2 -mx-2 transition-colors"
              >
                <div>
                  <div className="text-sm font-medium text-slate-900">Print QR labels</div>
                  <div className="text-xs text-slate-500">Prepare labels for next inventory check</div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('rooms')}
                className="w-full py-3 flex items-center justify-between text-left hover:bg-slate-50 rounded-lg px-2 -mx-2 transition-colors"
              >
                <div>
                  <div className="text-sm font-medium text-slate-900">Manage rooms</div>
                  <div className="text-xs text-slate-500">Review rooms and assigned custodians</div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('scan')}
                className="w-full py-3 flex items-center justify-between text-left hover:bg-slate-50 rounded-lg px-2 -mx-2 transition-colors"
              >
                <div>
                  <div className="text-sm font-medium text-slate-900">Scan an item</div>
                  <div className="text-xs text-slate-500">Look up or update status on the spot</div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('feedback')}
                className="w-full py-3 flex items-center justify-between text-left hover:bg-slate-50 rounded-lg px-2 -mx-2 transition-colors"
              >
                <div>
                  <div className="text-sm font-medium text-slate-900">Report a problem or feedback</div>
                  <div className="text-xs text-slate-500">Flag broken assets or share suggestions</div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Needs Attention Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Needs attention</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Resolve maintenance, broken, or missing items to keep your inventory accurate.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
          >
            <span>View all {attentionItems.length} items</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {attentionItems.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            All registered items in this view are currently Available or In Use.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-6">Item / ID</th>
                  <th className="py-3 px-4">Room</th>
                  <th className="py-3 px-4">Qty</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Last updated</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {attentionItems.map((item) => {
                  const room = allRoomsMap.get(item.room_id);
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
                      <td className="py-3.5 px-4 text-slate-600">{room?.name || 'Unassigned'}</td>
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-slate-800 tabular-nums">
                        {normalizeItemQuantity(item.quantity)}
                      </td>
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
