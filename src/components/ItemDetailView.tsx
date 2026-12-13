import { useEffect, useState } from 'react';
import { ArrowLeft, Flag, Lock, LogIn, Minus, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import {
  formatShortTimestamp,
  MAX_ITEM_QUANTITY,
  normalizeItemQuantity,
} from '../shared/roommarkRules';
import {
  ITEM_STATUSES,
  type ActiveActor,
  type Item,
  type ItemStatus,
  type Person,
  type Room,
  type SchoolYear,
  type StatusLog,
} from '../shared/types';
import { ItemThumbnail } from './ItemThumbnail';
import { QrCodeSvg } from './QrCodeSvg';
import { StatusBadge } from './StatusBadge';

interface ItemDetailViewProps {
  actor: ActiveActor;
  item: Item;
  room?: Room;
  schoolYear?: SchoolYear;
  custodian?: Person;
  logs: StatusLog[];
  canManageItem: boolean;
  canEditStatus: boolean;
  backLabel: string;
  onBack: () => void;
  onEditItem: () => void;
  onDeleteItem?: () => void;
  onUpdateQuantity?: (nextQuantity: number) => Promise<void>;
  onPrintQrLabel: () => void;
  onUpdateStatus: (status: ItemStatus, notes: string) => Promise<void>;
  onRequestSignIn?: () => void;
  onReportIssue?: (item: Item) => void;
}

export function ItemDetailView({
  actor,
  item,
  room,
  schoolYear,
  custodian,
  logs,
  canManageItem,
  canEditStatus,
  backLabel,
  onBack,
  onEditItem,
  onDeleteItem,
  onUpdateQuantity,
  onPrintQrLabel,
  onUpdateStatus,
  onRequestSignIn,
  onReportIssue,
}: ItemDetailViewProps) {
  const [status, setStatus] = useState<ItemStatus>(item.status);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [updatingQty, setUpdatingQty] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    setStatus(item.status);
    setNotes('');
    setError('');
    setSuccessMsg('');
  }, [item.id, item.status]);

  const currentQty = normalizeItemQuantity(item.quantity);

  async function handleStepQuantity(delta: number) {
    if (!onUpdateQuantity) return;
    const next = Math.max(0, Math.min(MAX_ITEM_QUANTITY, currentQty + delta));
    if (next === currentQty) return;
    setUpdatingQty(true);
    try {
      await onUpdateQuantity(next);
    } finally {
      setUpdatingQty(false);
    }
  }

  const qrUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/scan/${item.code}`
      : item.code;

  async function handleStatusSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSaving(true);
    try {
      await onUpdateStatus(status, notes.trim());
      setNotes('');
      setSuccessMsg('Status updated and logged.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update item status.');
    } finally {
      setSaving(false);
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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{item.name}</h1>
          <div className="mt-1 flex items-center gap-2 text-sm text-slate-500">
            <span className="font-mono">{item.code}</span>
            <span aria-hidden="true">/</span>
            <span>{item.category}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {canManageItem && (
            <>
              <button
                type="button"
                onClick={onEditItem}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Pencil className="w-4 h-4 text-slate-500" aria-hidden="true" />
                <span>Edit item</span>
              </button>
              {onDeleteItem && (
                <button
                  type="button"
                  onClick={onDeleteItem}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-red-700 bg-white border border-slate-200 rounded-lg hover:bg-red-50 hover:border-red-200 transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>Delete item</span>
                </button>
              )}
            </>
          )}
          {onReportIssue && (
            <button
              type="button"
              onClick={() => onReportIssue(item)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Flag className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>Report problem</span>
            </button>
          )}
          {actor.role !== 'scanner' && (
            <button
              type="button"
              onClick={onPrintQrLabel}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Print QR label</span>
            </button>
          )}
        </div>
      </div>

      {/* Top Grid: Item Information + QR Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        <div className="lg:col-span-2 p-6 bg-white border border-slate-200 rounded-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">Item information</h2>
              <StatusBadge status={item.status} />
            </div>

            <div className="mt-5 flex flex-col sm:flex-row gap-6">
              <div className="w-full sm:w-48 shrink-0">
                <ItemThumbnail src={item.image_url} alt={item.name} size="card" />
              </div>

              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-6">
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Item ID
                  </div>
                  <div className="text-sm font-mono font-semibold text-slate-900 mt-1">
                    {item.code}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Quantity
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    {canManageItem && onUpdateQuantity ? (
                      <div className="inline-flex items-center border border-slate-200 rounded-lg bg-white">
                        <button
                          type="button"
                          onClick={() => void handleStepQuantity(-1)}
                          disabled={updatingQty || currentQty <= 0}
                          aria-label="Decrease item quantity"
                          className="px-2 py-1 text-slate-500 hover:text-slate-900 hover:bg-slate-50 disabled:opacity-40 transition-colors"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <span className="px-2.5 text-sm font-mono font-semibold text-slate-900 tabular-nums min-w-[2.25rem] text-center">
                          {currentQty}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleStepQuantity(1)}
                          disabled={updatingQty || currentQty >= MAX_ITEM_QUANTITY}
                          aria-label="Increase item quantity"
                          className="px-2 py-1 text-slate-500 hover:text-slate-900 hover:bg-slate-50 disabled:opacity-40 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                        {currentQty} {currentQty === 1 ? 'unit' : 'units'}
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Serial number
                  </div>
                  <div className="text-sm font-mono font-semibold text-slate-900 mt-1">
                    {item.serial_number}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Assigned room
                  </div>
                  <div className="text-sm font-medium text-slate-900 mt-1">
                    {room?.name || 'Unassigned'}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Building
                  </div>
                  <div className="text-sm font-medium text-slate-900 mt-1">
                    {room?.building || '—'}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Person-in-charge
                  </div>
                  <div className="text-sm font-medium text-slate-900 mt-1">
                    {custodian?.full_name || 'Unassigned'}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    School year / Semester
                  </div>
                  <div className="text-sm font-medium text-slate-900 mt-1 tabular-nums">
                    {schoolYear ? `${schoolYear.name} · ${schoolYear.semester}` : '—'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100">
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Notes
            </div>
            <p className="text-sm text-slate-700 mt-1 leading-relaxed">
              {item.notes || 'No inspection notes recorded for this item yet.'}
            </p>
          </div>
        </div>

        <div className="p-6 bg-white border border-slate-200 rounded-xl flex flex-col items-center justify-center text-center">
          <h2 className="text-sm font-semibold text-slate-900">One scan. Every detail.</h2>
          <div className="mt-4 p-3 bg-white border border-slate-200 rounded-xl">
            <QrCodeSvg value={qrUrl} size={156} />
          </div>
          <div className="mt-4 font-mono text-sm font-bold text-slate-900">{item.code}</div>
          <p className="mt-1 text-xs text-slate-500">Scan to view this item&apos;s record.</p>
        </div>
      </div>

      {/* Bottom Grid: Status History + Update Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        <div className="lg:col-span-2 p-6 bg-white border border-slate-200 rounded-xl">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">Status history</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {logs.length} {logs.length === 1 ? 'update' : 'updates'}
            </span>
          </div>

          {logs.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No status changes recorded yet.</p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {logs.map((log) => (
                <div key={log.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge status={log.new_status} />
                    <span className="text-xs text-slate-500 tabular-nums">
                      {formatShortTimestamp(log.timestamp)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-800">{log.notes}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Updated by {log.changed_by_name}
                    {log.old_status ? ` · Previous: ${log.old_status}` : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-6 bg-white border border-slate-200 rounded-xl">
          <h2 className="text-base font-semibold text-slate-900">Update status</h2>

          {canEditStatus ? (
            <form onSubmit={handleStatusSubmit} className="mt-4 space-y-4">
              {error && (
                <div className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg">
                  {error}
                </div>
              )}
              {successMsg && (
                <div className="p-3 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg">
                  {successMsg}
                </div>
              )}

              <div>
                <label
                  htmlFor="update-status-select"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Status
                </label>
                <select
                  id="update-status-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ItemStatus)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {ITEM_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="update-status-notes"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Notes
                </label>
                <textarea
                  id="update-status-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add a note about this update..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {saving ? 'Saving update...' : 'Save status update'}
              </button>
            </form>
          ) : (
            <div className="mt-4 p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-600 space-y-2.5">
              <div className="flex items-center gap-2 font-medium text-slate-800">
                <Lock className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                <span>Read-only access</span>
              </div>
              <p className="text-xs leading-relaxed">
                {schoolYear && !schoolYear.is_current
                  ? 'This item belongs to a closed historical school year and cannot be modified.'
                  : actor.role === 'guest'
                    ? `Browsing in optional-login read-only mode. Sign in as ${custodian?.full_name || 'the assigned custodian'} or Super Admin to update this item's status.`
                    : actor.role === 'scanner'
                      ? `Signed in as Public Scanner. Only ${custodian?.full_name || 'the assigned custodian'} or Super Admin can update this item's status.`
                      : `Signed in as ${actor.full_name}. Only ${custodian?.full_name || 'the assigned custodian'} or Super Admin can update items in ${room?.name || 'this room'}.`}
              </p>
              {(actor.role === 'scanner' || actor.role === 'guest') && onRequestSignIn && (
                <button
                  type="button"
                  onClick={onRequestSignIn}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign in to update</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
