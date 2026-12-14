import { useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, ExternalLink, ImagePlus, Minus, Plus, Printer, Trash2, X } from 'lucide-react';
import { buildPrintableRoomQrHtml } from '../shared/labelPrint';
import {
  buildRoomQrValue,
  MAX_ITEM_QUANTITY,
  normalizeItemQuantity,
  validateItemQuantity,
} from '../shared/roommarkRules';
import {
  ITEM_CATEGORIES,
  ITEM_STATUSES,
  type ActiveActor,
  type Item,
  type ItemStatus,
  type Person,
  type Room,
} from '../shared/types';
import { ItemThumbnail } from './ItemThumbnail';
import { QrCodeSvg } from './QrCodeSvg';

interface RoomModalProps {
  actor: ActiveActor;
  initialRoom?: Room | null;
  persons: Person[];
  schoolYearName: string;
  onClose: () => void;
  onManageCustodians?: () => void;
  onSave: (data: { name: string; building: string; person_in_charge_id: string }) => Promise<void>;
}

export function RoomFormModal({
  actor,
  initialRoom,
  persons,
  schoolYearName,
  onClose,
  onManageCustodians,
  onSave,
}: RoomModalProps) {
  const isCustodianActor = actor.role === 'custodian';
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
    isCustodianActor
      ? initialRoom?.person_in_charge_id || actor.id
      : initialRoom
        ? initialRoom.person_in_charge_id
        : firstCustodian?.id || '',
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
        person_in_charge_id: isCustodianActor ? actor.id : personId,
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
            {isCustodianActor ? (
              <input
                id="room-custodian"
                type="text"
                value={`${actor.full_name} (Custodian)`}
                disabled
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 text-slate-600"
              />
            ) : (
              <>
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
              </>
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
  onUploadImage: (dataUrl: string) => Promise<string>;
  onSave: (data: {
    room_id: string;
    name: string;
    category: string;
    serial_number: string;
    quantity: number;
    image_url: string;
    status: ItemStatus;
    notes: string;
    code?: string;
  }) => Promise<void>;
}

const MAX_CLIENT_IMAGE_BYTES = 3 * 1024 * 1024;
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

export function ItemFormModal({
  initialItem,
  rooms,
  defaultRoomId,
  suggestedCode,
  onClose,
  onUploadImage,
  onSave,
}: ItemModalProps) {
  const [roomId, setRoomId] = useState(initialItem?.room_id || defaultRoomId || rooms[0]?.id || '');
  const [name, setName] = useState(initialItem?.name || '');
  const [code, setCode] = useState(initialItem?.code || suggestedCode);
  const [category, setCategory] = useState(initialItem?.category || 'Electronics');
  const [serialNumber, setSerialNumber] = useState(
    initialItem?.serial_number === '—' ? '' : initialItem?.serial_number || '',
  );
  const [quantityInput, setQuantityInput] = useState(
    String(initialItem ? normalizeItemQuantity(initialItem.quantity) : 1),
  );
  const [imageUrl, setImageUrl] = useState(initialItem?.image_url || '');
  const [pendingImageDataUrl, setPendingImageDataUrl] = useState('');
  const [imageFileName, setImageFileName] = useState('');
  const [status, setStatus] = useState<ItemStatus>(initialItem?.status || 'Available');
  const [notes, setNotes] = useState(initialItem?.notes || '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const previewSrc = pendingImageDataUrl || imageUrl;

  function adjustQuantity(delta: number) {
    const parsed = validateItemQuantity(quantityInput);
    const current = parsed.valid ? parsed.value : 1;
    const next = Math.max(0, Math.min(MAX_ITEM_QUANTITY, current + delta));
    setQuantityInput(String(next));
  }

  function handleImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) {
      return;
    }
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
      setError('Unsupported image type. Choose a PNG, JPG, WebP, or GIF image.');
      return;
    }
    if (file.size > MAX_CLIENT_IMAGE_BYTES) {
      setError('Image size must be 3 MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setError('');
        setPendingImageDataUrl(reader.result);
        setImageFileName(file.name);
      }
    };
    reader.onerror = () => {
      setError('Unable to read the selected image file.');
    };
    reader.readAsDataURL(file);
  }

  function handleRemoveImage() {
    setPendingImageDataUrl('');
    setImageUrl('');
    setImageFileName('');
  }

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
    const qtyCheck = validateItemQuantity(quantityInput);
    if (!qtyCheck.valid) {
      setError(qtyCheck.error);
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      let resolvedImageUrl = imageUrl;
      if (pendingImageDataUrl) {
        resolvedImageUrl = await onUploadImage(pendingImageDataUrl);
      }

      await onSave({
        room_id: roomId,
        name: name.trim(),
        category,
        serial_number: serialNumber.trim() || '—',
        quantity: qtyCheck.value,
        image_url: resolvedImageUrl,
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
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div
              role="alert"
              className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg"
            >
              {error}
            </div>
          )}

          {/* Item Photo Upload */}
          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1.5">
              Item photo (optional)
            </span>
            <div className="flex items-center gap-4 p-3 border border-slate-200 rounded-lg bg-slate-50/70">
              {previewSrc ? (
                <img
                  src={previewSrc}
                  alt={name.trim() || 'Item photo preview'}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                />
              ) : (
                <ItemThumbnail src="" alt={name.trim() || 'Item'} size="md" className="w-16 h-16" />
              )}

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    htmlFor="item-image-input"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <ImagePlus className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    <span>{previewSrc ? 'Change photo' : 'Upload photo'}</span>
                  </label>
                  <input
                    id="item-image-input"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleImageSelect}
                    className="sr-only"
                  />

                  {previewSrc && (
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-slate-200 rounded-lg hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 truncate">
                  {imageFileName
                    ? `Selected: ${imageFileName}`
                    : previewSrc
                      ? 'Photo attached to this asset record.'
                      : 'PNG, JPG, WebP, or GIF up to 3 MB.'}
                </p>
              </div>
            </div>
          </div>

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
                disabled={rooms.length === 0}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {rooms.length === 0 ? (
                  <option value="">No assigned rooms available</option>
                ) : (
                  rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} — {r.building}
                    </option>
                  ))
                )}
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="item-quantity" className="block text-xs font-medium text-slate-700 mb-1.5">
                Quantity
              </label>
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() => adjustQuantity(-1)}
                  aria-label="Decrease quantity"
                  className="px-2.5 py-2 text-slate-600 bg-slate-50 border border-r-0 border-slate-300 rounded-l-lg hover:bg-slate-100 transition-colors"
                >
                  <Minus className="w-4 h-4" aria-hidden="true" />
                </button>
                <input
                  id="item-quantity"
                  type="number"
                  min={0}
                  max={MAX_ITEM_QUANTITY}
                  step={1}
                  value={quantityInput}
                  onChange={(e) => setQuantityInput(e.target.value)}
                  className="w-full px-2 py-2 text-sm text-center font-mono tabular-nums border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  required
                />
                <button
                  type="button"
                  onClick={() => adjustQuantity(1)}
                  aria-label="Increase quantity"
                  className="px-2.5 py-2 text-slate-600 bg-slate-50 border border-l-0 border-slate-300 rounded-r-lg hover:bg-slate-100 transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="item-serial" className="block text-xs font-medium text-slate-700 mb-1.5">
                Serial number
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

            <div>
              <label htmlFor="item-status" className="block text-xs font-medium text-slate-700 mb-1.5">
                {initialItem ? 'Status' : 'Initial status'}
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
              disabled={submitting || rooms.length === 0}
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

interface DeleteRoomModalProps {
  room: Room;
  itemsCount: number;
  onClose: () => void;
  onConfirmDelete: () => Promise<void>;
}

export function DeleteRoomModal({
  room,
  itemsCount,
  onClose,
  onConfirmDelete,
}: DeleteRoomModalProps) {
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setError('');
    setDeleting(true);
    try {
      await onConfirmDelete();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete room.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-room-modal-title"
    >
      <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="delete-room-modal-title" className="text-lg font-semibold text-slate-900">
              Delete room
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Are you sure you want to delete{' '}
              <span className="font-semibold text-slate-900">{room.name}</span> ({room.building})?
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close delete room modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {itemsCount > 0 ? (
          <div className="p-3.5 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg leading-relaxed">
            This room currently has <span className="font-semibold">{itemsCount}</span>{' '}
            {itemsCount === 1 ? 'registered item' : 'registered items'}. Deleting this room will also
            permanently remove {itemsCount === 1 ? 'that item' : 'those items'} and status history.
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            This room currently has no registered items. This action cannot be undone.
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg"
          >
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleDelete()}
            disabled={deleting}
            className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50"
          >
            {deleting ? 'Deleting...' : 'Delete room'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface DeleteItemModalProps {
  item: Item;
  roomName?: string;
  logsCount: number;
  onClose: () => void;
  onConfirmDelete: () => Promise<void>;
}

export function DeleteItemModal({
  item,
  roomName,
  logsCount,
  onClose,
  onConfirmDelete,
}: DeleteItemModalProps) {
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setError('');
    setDeleting(true);
    try {
      await onConfirmDelete();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete item.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-item-modal-title"
    >
      <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <ItemThumbnail src={item.image_url} alt={item.name} size="sm" />
            <div className="min-w-0">
              <h2 id="delete-item-modal-title" className="text-lg font-semibold text-slate-900">
                Delete item
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Are you sure you want to delete{' '}
                <span className="font-semibold text-slate-900">{item.name}</span>{' '}
                (<span className="font-mono">{item.code}</span>)?
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close delete item modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg leading-relaxed">
          Room: <span className="font-semibold">{roomName || 'Unassigned'}</span> · Quantity:{' '}
          <span className="font-semibold tabular-nums">
            {normalizeItemQuantity(item.quantity)}
          </span>
          . Deleting this item permanently removes its asset record and{' '}
          {logsCount === 1 ? '1 status history entry' : `${logsCount} status history entries`}.
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg"
          >
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleDelete()}
            disabled={deleting}
            className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50"
          >
            {deleting ? 'Deleting...' : 'Delete item'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface DeleteMultipleItemsModalProps {
  items: Item[];
  roomName: string;
  logsCount: number;
  onClose: () => void;
  onConfirmDelete: () => Promise<void>;
}

export function DeleteMultipleItemsModal({
  items,
  roomName,
  logsCount,
  onClose,
  onConfirmDelete,
}: DeleteMultipleItemsModalProps) {
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setError('');
    setDeleting(true);
    try {
      await onConfirmDelete();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete selected items.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-multiple-items-title"
    >
      <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="delete-multiple-items-title" className="text-lg font-semibold text-slate-900">
              Delete {items.length} {items.length === 1 ? 'item' : 'items'}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Are you sure you want to delete the selected{' '}
              {items.length === 1 ? 'item' : 'items'} from{' '}
              <span className="font-semibold text-slate-900">{roomName}</span>?
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close delete multiple items modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-44 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
          {items.slice(0, 8).map((item) => (
            <div key={item.id} className="px-3 py-2 flex items-center justify-between gap-3 text-xs">
              <span className="font-medium text-slate-900 truncate">{item.name}</span>
              <span className="font-mono text-slate-500 shrink-0">{item.code}</span>
            </div>
          ))}
          {items.length > 8 && (
            <div className="px-3 py-2 text-xs text-slate-500 bg-slate-50">
              +{items.length - 8} more selected {items.length - 8 === 1 ? 'item' : 'items'}
            </div>
          )}
        </div>

        <div className="p-3.5 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg leading-relaxed">
          This permanently removes {items.length} asset {items.length === 1 ? 'record' : 'records'}{' '}
          and {logsCount} status history {logsCount === 1 ? 'entry' : 'entries'}. This action cannot
          be undone.
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg"
          >
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleDelete()}
            disabled={deleting}
            className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50"
          >
            {deleting
              ? 'Deleting...'
              : `Delete ${items.length} ${items.length === 1 ? 'item' : 'items'}`}
          </button>
        </div>
      </div>
    </div>
  );
}

interface RoomQrModalProps {
  room: Room;
  custodianName: string;
  schoolYearLabel: string;
  itemCount: number;
  totalUnits: number;
  onClose: () => void;
  onPreviewScannedRoom: (roomId: string) => void;
}

export function RoomQrModal({
  room,
  custodianName,
  schoolYearLabel,
  itemCount,
  totalUnits,
  onClose,
  onPreviewScannedRoom,
}: RoomQrModalProps) {
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState('');
  const [downloading, setDownloading] = useState(false);

  const scanUrl =
    typeof window !== 'undefined'
      ? buildRoomQrValue(window.location.origin, room.id)
      : buildRoomQrValue('', room.id);

  async function handleCopyLink() {
    setNotice('');
    try {
      await navigator.clipboard.writeText(scanUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNotice(`Copy this scan link: ${scanUrl}`);
    }
  }

  function handlePrint() {
    setNotice('');
    try {
      window.print();
    } catch {
      setNotice('Use Download printable poster to print outside this preview frame.');
    }
  }

  async function handleDownloadPoster() {
    setDownloading(true);
    setNotice('');
    try {
      const svg = await QRCode.toString(scanUrl, {
        type: 'svg',
        margin: 1,
        width: 220,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
      const html = buildPrintableRoomQrHtml({
        room,
        custodianName,
        schoolYearLabel,
        itemCount,
        qrSvg: svg,
        scanUrl,
      });
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `roommark-${room.id}-qr.html`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setNotice('Printable room QR poster downloaded. Open the HTML file in your browser to print or save as PDF.');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-qr-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl p-6 space-y-5 print:shadow-none print:border-slate-300 print:max-w-lg print:mx-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
              STI College Valencia · Room QR
            </div>
            <h2 id="room-qr-modal-title" className="text-lg font-bold text-slate-900 mt-1">
              {room.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{room.building}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close room QR modal"
            className="no-print p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col items-center text-center p-5 bg-slate-50 border border-slate-200 rounded-xl print:bg-white">
          <div className="p-3 bg-white border border-slate-200 rounded-xl">
            <QrCodeSvg value={scanUrl} size={184} />
          </div>
          <p className="mt-3 text-xs font-medium text-slate-800">
            Scan to display all {itemCount} {itemCount === 1 ? 'item' : 'items'} inside this room
          </p>
          <p className="mt-1 text-[11px] font-mono text-slate-500 break-all">{scanUrl}</p>
        </div>

        <div className="grid grid-cols-3 gap-3 text-xs border-y border-slate-100 py-3">
          <div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Custodian
            </div>
            <div className="font-semibold text-slate-900 mt-0.5 truncate">{custodianName}</div>
          </div>
          <div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
              School year
            </div>
            <div className="font-semibold text-slate-900 mt-0.5 truncate tabular-nums">
              {schoolYearLabel}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Inventory
            </div>
            <div className="font-semibold text-slate-900 mt-0.5 tabular-nums">
              {totalUnits} {totalUnits === 1 ? 'unit' : 'units'}
            </div>
          </div>
        </div>

        {notice && (
          <div className="no-print p-3 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg">
            {notice}
          </div>
        )}

        <div className="no-print grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            )}
            <span>{copied ? 'Link copied' : 'Copy scan link'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleDownloadPoster()}
            disabled={downloading}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            <span>{downloading ? 'Preparing...' : 'Download poster'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            <span>Print Room QR</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onPreviewScannedRoom(room.id);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>View room items</span>
          </button>
        </div>
      </div>
    </div>
  );
}
