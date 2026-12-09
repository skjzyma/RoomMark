import { useEffect, useState } from 'react';
import { ArrowLeft, Lock, LogIn, Pencil, Printer } from 'lucide-react';
import { formatShortTimestamp } from '../shared/roommarkRules';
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
import { QrCodeSvg } from './QrCodeSvg';
import { StatusBadge } from './StatusBadge';

interface ItemDetailViewProps {
  actor: ActiveActor;
  item: Item;
  room?: Room;
  schoolYear?: SchoolYear;
  custodian?: Person;
  logs: StatusLog[];
  canManageStructure: boolean;
  canEditStatus: boolean;
  backLabel: string;
  onBack: () => void;
  onEditItem: () => void;
  onPrintQrLabel: () => void;
  onUpdateStatus: (status: ItemStatus, notes: string) => Promise<void>;
  onRequestSignIn?: () => void;
}

export function ItemDetailView({
  actor,
  item,
  room,
  schoolYear,
  custodian,
  logs,
  canManageStructure,
  canEditStatus,
  backLabel,
  onBack,
  onEditItem,
  onPrintQrLabel,
  onUpdateStatus,
  onRequestSignIn,
}: ItemDetailViewProps) {
  const [status, setStatus] = useState<ItemStatus>(item.status);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    setStatus(item.status);
    setNotes('');
    setError('');
    setSuccessMsg('');
  }, [item.id, item.status]);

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

        <div className="flex items-center gap-3 shrink-0">
          {canManageStructure && (
            <button
              type="button"
              onClick={onEditItem}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Pencil className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>Edit item</span>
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

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-y-5 gap-x-6">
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

              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  School year / Semester
                </div>
                <div className="text-sm font-medium text-slate-900 mt-1 tabular-nums">
                  {schoolYear ? `${schoolYear.name} · ${schoolYear.semester}` : '—'}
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
                  : actor.role === 'scanner'
                    ? `Signed in as Public Scanner. Only ${custodian?.full_name || 'the assigned custodian'} or Super Admin can update this item's status.`
                    : `Signed in as ${actor.full_name}. Only ${custodian?.full_name || 'the assigned custodian'} or Super Admin can update items in ${room?.name || 'this room'}.`}
              </p>
              {actor.role === 'scanner' && onRequestSignIn && (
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
