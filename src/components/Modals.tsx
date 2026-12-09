import { useState } from 'react';
import { X } from 'lucide-react';
import { ITEM_CATEGORIES, ITEM_STATUSES, type Item, type ItemStatus, type Person, type Room } from '../shared/types';

interface RoomModalProps {
  initialRoom?: Room | null;
  persons: Person[];
  schoolYearName: string;
  onClose: () => void;
  onManageCustodians?: () => void;
  onSave: (data: { name: string; building: string; person_in_charge_id: string }) => Promise<void>;
}

export function RoomFormModal({
  initialRoom,
  persons,
  schoolYearName,
  onClose,
  onManageCustodians,
  onSave,
}: RoomModalProps) {
  const assignableStaff = persons.filter(
    (p) =>
      (p.role === 'custodian' || p.role === 'super_admin') &&
      (p.is_active !== false || p.id === initialRoom?.person_in_charge_id),
  );
  const custodianCount = persons.filter(
    (p) => p.role === 'custodian' && p.is_active !== false,
  ).length;
  const firstCustodian = assignableStaff.find((p) => p.role === 'custodian');

  const [name, setName] = useState(initialRoom?.name || '');
  const [building, setBuilding] = useState(initialRoom?.building || 'Main Building - Ground floor');
  const [personId, setPersonId] = useState(
    initialRoom ? initialRoom.person_in_charge_id : firstCustodian?.id || '',
  );
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Room name is required.');
      return;
    }
    if (!building.trim()) {
      setError('Building and floor location is required.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await onSave({
        name: name.trim(),
        building: building.trim(),
        person_in_charge_id: personId,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save room.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-modal-title"
    >
      <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="room-modal-title" className="text-lg font-semibold text-slate-900">
              {initialRoom ? 'Edit room' : 'Add new room'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">S.Y. {schoolYearName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close room modal"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="room-name" className="block text-xs font-medium text-slate-700 mb-1.5">
              Room name
            </label>
            <input
              id="room-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Conference Room A"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              required
            />
          </div>

          <div>
            <label htmlFor="room-building" className="block text-xs font-medium text-slate-700 mb-1.5">
              Building / Location
            </label>
            <input
              id="room-building"
              type="text"
              value={building}
              onChange={(e) => setBuilding(e.target.value)}
              placeholder="e.g. Main Building - Ground floor"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              required
            />
          </div>

          <div>
            <label htmlFor="room-custodian" className="block text-xs font-medium text-slate-700 mb-1.5">
              Person-in-Charge (Custodian)
            </label>
            <select
              id="room-custodian"
              value={personId}
              onChange={(e) => setPersonId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="">Unassigned (assign custodian later)</option>
              {assignableStaff.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.full_name} ({person.role === 'super_admin' ? 'Super Admin' : 'Custodian'})
                </option>
              ))}
            </select>
            {custodianCount === 0 && (
              <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-500">
                <span>No custodians added yet.</span>
                {onManageCustodians && (
                  <button
                    type="button"
                    onClick={onManageCustodians}
                    className="font-medium text-blue-600 hover:underline whitespace-nowrap"
                  >
                    Add custodian
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Saving...' : initialRoom ? 'Save changes' : 'Create room'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ItemModalProps {
  initialItem?: Item | null;
  rooms: Room[];
  defaultRoomId?: string;
  suggestedCode: string;
  onClose: () => void;
  onSave: (data: {
    room_id: string;
    name: string;
    category: string;
    serial_number: string;
    status: ItemStatus;
    notes: string;
    code?: string;
  }) => Promise<void>;
}

export function ItemFormModal({
  initialItem,
  rooms,
  defaultRoomId,
  suggestedCode,
  onClose,
  onSave,
}: ItemModalProps) {
  const [roomId, setRoomId] = useState(initialItem?.room_id || defaultRoomId || rooms[0]?.id || '');
  const [name, setName] = useState(initialItem?.name || '');
  const [code, setCode] = useState(initialItem?.code || suggestedCode);
  const [category, setCategory] = useState(initialItem?.category || 'Electronics');
  const [serialNumber, setSerialNumber] = useState(
    initialItem?.serial_number === '—' ? '' : initialItem?.serial_number || '',
  );
  const [status, setStatus] = useState<ItemStatus>(initialItem?.status || 'Available');
  const [notes, setNotes] = useState(initialItem?.notes || '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!roomId) {
      setError('Please select a room.');
      return;
    }
    if (!name.trim()) {
      setError('Item name is required.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await onSave({
        room_id: roomId,
        name: name.trim(),
        category,
        serial_number: serialNumber.trim() || '—',
        status,
        notes: notes.trim(),
        code: initialItem ? undefined : code.trim() || suggestedCode,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save item.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl bg-white border border-slate-200 shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="item-modal-title" className="text-lg font-semibold text-slate-900">
              {initialItem ? `Edit ${initialItem.name}` : 'Register new item'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              A unique QR code value will be linked to this asset.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close item modal"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="item-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                Item name
              </label>
              <input
                id="item-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder='e.g. Samsung 55" TV'
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
            </div>

            <div>
              <label htmlFor="item-code" className="block text-xs font-medium text-slate-700 mb-1.5">
                Item ID / QR Code
              </label>
              <input
                id="item-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                disabled={Boolean(initialItem)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="item-room" className="block text-xs font-medium text-slate-700 mb-1.5">
                Assigned room
              </label>
              <select
                id="item-room"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="item-category" className="block text-xs font-medium text-slate-700 mb-1.5">
                Category
              </label>
              <select
                id="item-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="item-serial" className="block text-xs font-medium text-slate-700 mb-1.5">
                Serial number (optional)
              </label>
              <input
                id="item-serial"
                type="text"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                placeholder="e.g. SN-2024-8891"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {!initialItem && (
              <div>
                <label htmlFor="item-status" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Initial status
                </label>
                <select
                  id="item-status"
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
            )}
          </div>

          <div>
            <label htmlFor="item-notes" className="block text-xs font-medium text-slate-700 mb-1.5">
              Notes
            </label>
            <textarea
              id="item-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Location inside room, condition details, accessories..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Saving...' : initialItem ? 'Save changes' : 'Add item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ChangePasswordModalProps {
  userEmail: string;
  onClose: () => void;
  onSave: (data: { current_password: string; new_password: string }) => Promise<void>;
}

export function ChangePasswordModal({
  userEmail,
  onClose,
  onSave,
}: ChangePasswordModalProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!currentPassword) {
      setError('Current password is required.');
      return;
    }
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await onSave({ current_password: currentPassword, new_password: newPassword });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-password-title"
    >
      <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="change-password-title" className="text-lg font-semibold text-slate-900">
              Change password
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{userEmail}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close change password modal"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="cp-current" className="block text-xs font-medium text-slate-700 mb-1.5">
              Current password
            </label>
            <input
              id="cp-current"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              required
            />
          </div>

          <div>
            <label htmlFor="cp-new" className="block text-xs font-medium text-slate-700 mb-1.5">
              New password (minimum 6 characters)
            </label>
            <input
              id="cp-new"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              required
            />
          </div>

          <div>
            <label htmlFor="cp-confirm" className="block text-xs font-medium text-slate-700 mb-1.5">
              Confirm new password
            </label>
            <input
              id="cp-confirm"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              required
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Updating...' : 'Update password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
