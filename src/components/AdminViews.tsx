import { useMemo, useState } from 'react';
import { ArrowUpRight, Check, Download, KeyRound, Pencil, Plus, Printer, Search, Shield, Trash2, UserCheck, X } from 'lucide-react';
import {
  computeInventoryHealth,
  formatShortTimestamp,
  normalizeItemQuantity,
} from '../shared/roommarkRules';
import type {
  ActiveActor,
  Item,
  Person,
  Room,
  SchoolYear,
} from '../shared/types';

/* -------------------------------- Reports View -------------------------------- */

interface ReportsViewProps {
  schoolYear: SchoolYear;
  rooms: Room[];
  items: Item[];
  personsMap: Map<string, Person>;
  onOpenRoom: (roomId: string) => void;
}

export function ReportsView({
  schoolYear,
  rooms,
  items,
  personsMap,
  onOpenRoom,
}: ReportsViewProps) {
  const health = computeInventoryHealth(items);

  const roomBreakdown = useMemo(() => {
    return rooms.map((room) => {
      const roomItems = items.filter((i) => i.room_id === room.id);
      const summary = computeInventoryHealth(roomItems);
      const custodian = personsMap.get(room.person_in_charge_id);
      return { room, custodian, summary };
    });
  }, [rooms, items, personsMap]);

  function exportCsv() {
    const headers = [
      'School Year',
      'Semester',
      'Room',
      'Building',
      'Person-in-Charge',
      'Item ID',
      'Item Name',
      'Category',
      'Serial Number',
      'Quantity',
      'Status',
      'Notes',
      'Updated At',
    ];
    const roomMap = new Map(rooms.map((r) => [r.id, r]));
    const rows = items.map((item) => {
      const room = roomMap.get(item.room_id);
      const custodian = room ? personsMap.get(room.person_in_charge_id) : undefined;
      return [
        schoolYear.name,
        schoolYear.semester,
        room?.name || '',
        room?.building || '',
        custodian?.full_name || '',
        item.code,
        item.name,
        item.category,
        item.serial_number,
        normalizeItemQuantity(item.quantity),
        item.status,
        item.notes,
        item.updated_at,
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(',');
    });

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `roommark-inventory-${schoolYear.name}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Reports</h1>
          <p className="text-sm text-slate-500 mt-0.5 tabular-nums">
            Audit summary for S.Y. {schoolYear.name} · {schoolYear.semester}
          </p>
        </div>

        <div className="no-print flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>Print report</span>
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-4 bg-white border border-slate-200 rounded-xl">
          <div className="text-xs text-slate-500">Total assets</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{health.total}</div>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-xl">
          <div className="text-xs text-slate-500">Available</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
            {health.available}
          </div>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-xl">
          <div className="text-xs text-slate-500">In Use</div>
          <div className="mt-1 text-2xl font-bold text-blue-700 tabular-nums">{health.inUse}</div>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-xl">
          <div className="text-xs text-slate-500">Maintenance / Broken</div>
          <div className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">
            {health.needsMaintenance + health.broken}
          </div>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-xl">
          <div className="text-xs text-slate-500">Missing</div>
          <div className="mt-1 text-2xl font-bold text-rose-700 tabular-nums">
            {health.missing}
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Room accountability ledger</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-6">Room</th>
                <th className="py-3 px-4">Person-in-charge</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4 text-right">Available</th>
                <th className="py-3 px-4 text-right">In Use</th>
                <th className="py-3 px-4 text-right">Attention</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {roomBreakdown.map(({ room, custodian, summary }) => (
                <tr key={room.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3.5 px-6">
                    <button
                      type="button"
                      onClick={() => onOpenRoom(room.id)}
                      className="font-medium text-blue-600 hover:underline text-left"
                    >
                      {room.name}
                    </button>
                    <div className="text-xs text-slate-500">{room.building}</div>
                  </td>
                  <td className="py-3.5 px-4 text-slate-700">
                    {custodian?.full_name || 'Unassigned'}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                    {summary.total}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-700">
                    {summary.available}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-blue-700">
                    {summary.inUse}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-amber-700">
                    {summary.needsAttention}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- Users & Roles View ----------------------------- */

interface UsersRolesViewProps {
  actor: ActiveActor;
  persons: Person[];
  rooms: Room[];
  onOpenRoom: (roomId: string) => void;
  onOpenRooms?: () => void;
  onReassignRoomCustodian: (roomId: string, newCustodianId: string) => Promise<void>;
  onCreatePerson: (data: {
    full_name: string;
    email: string;
    role: 'super_admin' | 'custodian';
    password?: string;
    is_active: boolean;
  }) => Promise<void>;
  onUpdatePerson: (
    personId: string,
    data: {
      full_name: string;
      email: string;
      role: 'super_admin' | 'custodian';
      password?: string;
      clear_password?: boolean;
      is_active: boolean;
    },
  ) => Promise<void>;
  onDeletePerson: (personId: string) => Promise<void>;
}

export function UsersRolesView({
  actor,
  persons,
  rooms,
  onOpenRoom,
  onOpenRooms,
  onReassignRoomCustodian,
  onCreatePerson,
  onUpdatePerson,
  onDeletePerson,
}: UsersRolesViewProps) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'super_admin' | 'custodian'>('all');

  // Create form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'custodian' | 'super_admin'>('custodian');
  const [enableLogin, setEnableLogin] = useState(true);
  const [password, setPassword] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [createError, setCreateError] = useState('');
  const [createSuccess, setCreateSuccess] = useState('');
  const [creating, setCreating] = useState(false);

  // Edit modal state
  const [editingPerson, setEditingPerson] = useState<Person | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<'custodian' | 'super_admin'>('custodian');
  const [editPassword, setEditPassword] = useState('');
  const [editClearPassword, setEditClearPassword] = useState(false);
  const [editActive, setEditActive] = useState(true);
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirmation modal state
  const [deletingPerson, setDeletingPerson] = useState<Person | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [replacementByRoom, setReplacementByRoom] = useState<Record<string, string>>({});
  const [reassigningRoomId, setReassigningRoomId] = useState<string | null>(null);

  const adminCount = useMemo(
    () => persons.filter((p) => p.role === 'super_admin').length,
    [persons],
  );
  const custodianCount = useMemo(
    () => persons.filter((p) => p.role === 'custodian').length,
    [persons],
  );

  const filteredPersons = useMemo(() => {
    const q = search.trim().toLowerCase();
    return persons.filter((p) => {
      if (roleFilter !== 'all' && p.role !== roleFilter) {
        return false;
      }
      if (q) {
        return (
          p.full_name.toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [persons, search, roleFilter]);

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCreateError('');
    setCreateSuccess('');
    if (!fullName.trim() || !email.trim()) {
      setCreateError('Full name and institutional email are required.');
      return;
    }
    if (enableLogin && password.length < 6) {
      setCreateError('Password must be at least 6 characters long (or uncheck login password to make login optional).');
      return;
    }

    setCreating(true);
    try {
      await onCreatePerson({
        full_name: fullName.trim(),
        email: email.trim(),
        role,
        password: enableLogin ? password : undefined,
        is_active: isActive,
      });
      setCreateSuccess(
        enableLogin
          ? `Created login for ${fullName.trim()}.`
          : `Added ${fullName.trim()} (optional login not configured).`,
      );
      setFullName('');
      setEmail('');
      setPassword('');
      setRole('custodian');
      setEnableLogin(true);
      setIsActive(true);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setCreating(false);
    }
  }

  function openEditModal(person: Person) {
    setEditingPerson(person);
    setEditName(person.full_name);
    setEditEmail(person.email);
    setEditRole(person.role);
    setEditActive(person.is_active !== false);
    setEditPassword('');
    setEditClearPassword(false);
    setEditError('');
  }

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPerson) return;
    if (!editName.trim() || !editEmail.trim()) {
      setEditError('Full name and email are required.');
      return;
    }
    if (!editClearPassword && editPassword && editPassword.length < 6) {
      setEditError('New password must be at least 6 characters long.');
      return;
    }

    setEditError('');
    setSavingEdit(true);
    try {
      await onUpdatePerson(editingPerson.id, {
        full_name: editName.trim(),
        email: editEmail.trim(),
        role: editRole,
        is_active: editActive,
        clear_password: editClearPassword || undefined,
        password: !editClearPassword && editPassword ? editPassword : undefined,
      });
      setEditingPerson(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to update login account.');
    } finally {
      setSavingEdit(false);
    }
  }

  const deletingAssignedRooms = useMemo(() => {
    if (!deletingPerson) return [];
    return rooms.filter((r) => r.person_in_charge_id === deletingPerson.id);
  }, [deletingPerson, rooms]);

  const replacementCandidates = useMemo(() => {
    if (!deletingPerson) return [];
    const activeOthers = persons.filter(
      (p) => p.id !== deletingPerson.id && p.is_active !== false,
    );
    return [...activeOthers].sort((a, b) => {
      if (a.role === b.role) return a.full_name.localeCompare(b.full_name);
      return a.role === 'custodian' ? -1 : 1;
    });
  }, [deletingPerson, persons]);

  function openDeleteModal(person: Person) {
    setDeleteError('');
    setReassigningRoomId(null);
    const defaultCandidate =
      persons.find(
        (p) => p.id !== person.id && p.is_active !== false && p.role === 'custodian',
      ) ||
      persons.find((p) => p.id !== person.id && p.is_active !== false);
    const initialMap: Record<string, string> = {};
    for (const r of rooms) {
      if (r.person_in_charge_id === person.id && defaultCandidate) {
        initialMap[r.id] = defaultCandidate.id;
      }
    }
    setReplacementByRoom(initialMap);
    setDeletingPerson(person);
  }

  async function handleReassignRoom(roomId: string) {
    const targetPersonId =
      replacementByRoom[roomId] || replacementCandidates[0]?.id || '';
    if (!targetPersonId) {
      setDeleteError('No other active custodian or Super Admin account is available to assign.');
      return;
    }
    setDeleteError('');
    setReassigningRoomId(roomId);
    try {
      await onReassignRoomCustodian(roomId, targetPersonId);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Unable to change room custodian.',
      );
    } finally {
      setReassigningRoomId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingPerson) return;
    setDeleteError('');
    setDeleting(true);
    try {
      await onDeletePerson(deletingPerson.id);
      setDeletingPerson(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete account.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Users &amp; login accounts</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Create, edit, reset passwords, disable, or delete Super Admin and Custodian login accounts.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or email..."
                aria-label="Search login accounts"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => setRoleFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  roleFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All ({persons.length})
              </button>
              <button
                type="button"
                onClick={() => setRoleFilter('super_admin')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  roleFilter === 'super_admin'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Admins ({adminCount})
              </button>
              <button
                type="button"
                onClick={() => setRoleFilter('custodian')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  roleFilter === 'custodian'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Custodians ({custodianCount})
              </button>
            </div>
          </div>

          {filteredPersons.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-900">
                {roleFilter === 'custodian' && !search.trim()
                  ? 'No custodians added yet'
                  : 'No login accounts match your search'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {roleFilter === 'custodian' && !search.trim()
                  ? 'Use the Create login account form to add custodians and assign them to rooms.'
                  : 'Try clearing your search or switching role tabs.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredPersons.map((person) => {
                const assignedRooms = rooms.filter((r) => r.person_in_charge_id === person.id);
                const isCurrent = actor.id === person.id;
                const active = person.is_active !== false;

                return (
                  <div
                    key={person.id}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {person.full_name}
                        </span>
                        {isCurrent && (
                          <span className="text-xs font-medium text-blue-700">
                            · You
                          </span>
                        )}
                        <span className="text-xs text-slate-400">·</span>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700">
                          {person.role === 'super_admin' ? (
                            <>
                              <Shield className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                              <span>Super Admin</span>
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                              <span>Custodian</span>
                            </>
                          )}
                        </span>
                        <span className="text-xs text-slate-400">·</span>
                        <span
                          className={`text-xs font-medium ${
                            active ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {active ? 'Active' : 'Disabled'}
                        </span>
                      </div>

                      <div className="text-xs text-slate-600 mt-0.5 font-mono">{person.email}</div>

                      <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className={person.has_password ? 'text-slate-600' : 'text-amber-700 font-medium'}>
                          {person.has_password ? 'Login enabled (password set)' : 'Login optional (no password)'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {assignedRooms.length > 0
                            ? `Rooms: ${assignedRooms.map((r) => r.name).join(', ')}`
                            : 'No assigned rooms'}
                        </span>
                        {person.last_login_at && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              Last login {formatShortTimestamp(person.last_login_at)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(person)}
                        aria-label={`Edit ${person.full_name}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openDeleteModal(person)}
                        disabled={isCurrent}
                        aria-label={`Delete ${person.full_name}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-slate-200 rounded-lg hover:bg-red-50 hover:border-red-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="p-6 bg-white border border-slate-200 rounded-xl">
          <h2 className="text-base font-semibold text-slate-900">Add staff / login account</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Register a Super Admin or Custodian. Setting a login password is optional.
          </p>

          <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4">
            {createError && (
              <div
                role="alert"
                className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg"
              >
                {createError}
              </div>
            )}
            {createSuccess && (
              <div className="p-3 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between gap-2">
                <span>{createSuccess}</span>
                {onOpenRooms && (
                  <button
                    type="button"
                    onClick={onOpenRooms}
                    className="font-semibold text-emerald-800 hover:underline whitespace-nowrap shrink-0"
                  >
                    Assign rooms
                  </button>
                )}
              </div>
            )}

            <div>
              <label htmlFor="new-user-name" className="block text-xs font-medium text-slate-700 mb-1">
                Full name
              </label>
              <input
                id="new-user-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Patrick Buma-at"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
            </div>

            <div>
              <label htmlFor="new-user-email" className="block text-xs font-medium text-slate-700 mb-1">
                Email address
              </label>
              <input
                id="new-user-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@stivalencia.edu.ph"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
            </div>

            <div>
              <label htmlFor="new-user-role" className="block text-xs font-medium text-slate-700 mb-1">
                Role
              </label>
              <select
                id="new-user-role"
                value={role}
                onChange={(e) => setRole(e.target.value as 'custodian' | 'super_admin')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="custodian">Custodian (Room Person-in-Charge)</option>
                <option value="super_admin">Super Admin</option>
              </select>
            </div>

            <div className="space-y-2.5 pt-1">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  id="new-user-enable-login"
                  type="checkbox"
                  checked={enableLogin}
                  onChange={(e) => {
                    setEnableLogin(e.target.checked);
                    if (!e.target.checked) {
                      setPassword('');
                    }
                  }}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span>Set login password (optional)</span>
              </label>

              {enableLogin ? (
                <div>
                  <label htmlFor="new-user-password" className="block text-xs font-medium text-slate-700 mb-1">
                    Initial password (min 6 characters)
                  </label>
                  <input
                    id="new-user-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Set login password"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    required
                  />
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                  No password will be set. This person can still be assigned to rooms and given login credentials later.
                </p>
              )}
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>Account active (allow sign-in when password is set)</span>
            </label>

            <button
              type="submit"
              disabled={creating}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{creating ? 'Creating...' : enableLogin ? 'Create login' : 'Add account'}</span>
            </button>
          </form>
        </div>
      </div>

      {/* Edit Login Account Modal */}
      {editingPerson && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-user-modal-title"
        >
          <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div>
                <h2 id="edit-user-modal-title" className="text-lg font-semibold text-slate-900">
                  Edit login account
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{editingPerson.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingPerson(null)}
                aria-label="Close edit account modal"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="p-6 space-y-4">
              {editError && (
                <div
                  role="alert"
                  className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg"
                >
                  {editError}
                </div>
              )}

              <div>
                <label htmlFor="edit-user-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Full name
                </label>
                <input
                  id="edit-user-name"
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  required
                />
              </div>

              <div>
                <label htmlFor="edit-user-email" className="block text-xs font-medium text-slate-700 mb-1">
                  Email address
                </label>
                <input
                  id="edit-user-email"
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  required
                />
              </div>

              <div>
                <label htmlFor="edit-user-role" className="block text-xs font-medium text-slate-700 mb-1">
                  Role
                </label>
                <select
                  id="edit-user-role"
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as 'custodian' | 'super_admin')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="custodian">Custodian</option>
                  <option value="super_admin">Super Admin</option>
                </select>
              </div>

              <div className="space-y-2.5">
                <label htmlFor="edit-user-password" className="block text-xs font-medium text-slate-700">
                  <span className="inline-flex items-center gap-1">
                    <KeyRound className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    <span>
                      {editingPerson.has_password
                        ? 'Reset password (leave blank to keep current)'
                        : 'Set optional login password (min 6 chars)'}
                    </span>
                  </span>
                </label>
                <input
                  id="edit-user-password"
                  type="password"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  disabled={editClearPassword}
                  placeholder={
                    editClearPassword
                      ? 'Login password will be removed'
                      : 'Enter new password (min 6 chars)'
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50 disabled:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                {editingPerson.has_password && editingPerson.id !== actor.id && (
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      id="edit-user-clear-password"
                      type="checkbox"
                      checked={editClearPassword}
                      onChange={(e) => {
                        setEditClearPassword(e.target.checked);
                        if (e.target.checked) setEditPassword('');
                      }}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                    <span>Remove login password (make login optional)</span>
                  </label>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editActive}
                  onChange={(e) => setEditActive(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span>Account active (allow sign-in)</span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingPerson(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {savingEdit ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingPerson && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-user-modal-title"
        >
          <div className="w-full max-w-lg rounded-xl bg-white border border-slate-200 shadow-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="delete-user-modal-title" className="text-lg font-semibold text-slate-900">
                  Delete login account
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Are you sure you want to delete{' '}
                  <span className="font-semibold text-slate-900">{deletingPerson.full_name}</span>{' '}
                  ({deletingPerson.email})? This action cannot be undone.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeletingPerson(null)}
                aria-label="Close delete account modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {deletingAssignedRooms.length > 0 && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-3">
                <div>
                  <div className="text-xs font-semibold text-amber-900">
                    Assigned to {deletingAssignedRooms.length} active{' '}
                    {deletingAssignedRooms.length === 1 ? 'room' : 'rooms'}
                  </div>
                  <p className="text-xs text-amber-800 mt-0.5">
                    Reassign each room to another custodian or go to the room before deleting this account.
                  </p>
                </div>

                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  {deletingAssignedRooms.map((assignedRoom) => {
                    const selectedReplacement =
                      replacementByRoom[assignedRoom.id] ||
                      replacementCandidates[0]?.id ||
                      '';
                    const isBusy = reassigningRoomId === assignedRoom.id;

                    return (
                      <div
                        key={assignedRoom.id}
                        className="p-3 bg-white border border-amber-200 rounded-lg space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 truncate">
                              {assignedRoom.name}
                            </div>
                            <div className="text-xs text-slate-500 truncate">
                              {assignedRoom.building}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setDeletingPerson(null);
                              onOpenRoom(assignedRoom.id);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
                          >
                            <span>Go to room</span>
                            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                          <select
                            aria-label={`New custodian for ${assignedRoom.name}`}
                            value={selectedReplacement}
                            onChange={(e) =>
                              setReplacementByRoom((prev) => ({
                                ...prev,
                                [assignedRoom.id]: e.target.value,
                              }))
                            }
                            disabled={replacementCandidates.length === 0 || isBusy}
                            className="flex-1 min-w-0 px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          >
                            {replacementCandidates.length === 0 ? (
                              <option value="">No active staff available</option>
                            ) : (
                              replacementCandidates.map((candidate) => (
                                <option key={candidate.id} value={candidate.id}>
                                  {candidate.full_name} (
                                  {candidate.role === 'super_admin' ? 'Super Admin' : 'Custodian'})
                                </option>
                              ))
                            )}
                          </select>
                          <button
                            type="button"
                            onClick={() => void handleReassignRoom(assignedRoom.id)}
                            disabled={!selectedReplacement || isBusy}
                            className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                          >
                            {isBusy ? 'Changing...' : 'Change custodian'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {deleteError && (
              <div
                role="alert"
                className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg"
              >
                {deleteError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setDeletingPerson(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={deleting || deletingAssignedRooms.length > 0}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {deleting ? 'Deleting...' : 'Confirm delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ----------------------------- School Years View ----------------------------- */

interface SchoolYearsViewProps {
  actor: ActiveActor;
  schoolYears: SchoolYear[];
  selectedSchoolYearId: string;
  rooms: Room[];
  items: Item[];
  onSelectSchoolYear: (id: string) => void;
  onActivateSchoolYear: (id: string) => Promise<void>;
  onCreateSchoolYear: (data: {
    name: string;
    semester: string;
    start_date: string;
    end_date: string;
    set_as_current: boolean;
  }) => Promise<void>;
}

export function SchoolYearsView({
  actor,
  schoolYears,
  selectedSchoolYearId,
  rooms,
  items,
  onSelectSchoolYear,
  onActivateSchoolYear,
  onCreateSchoolYear,
}: SchoolYearsViewProps) {
  const [name, setName] = useState('2027-2028');
  const [semester, setSemester] = useState('1st semester');
  const [startDate, setStartDate] = useState('2027-08-09');
  const [endDate, setEndDate] = useState('2027-12-17');
  const [setAsCurrent, setSetAsCurrent] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !semester.trim()) {
      setError('School year name and semester are required.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onCreateSchoolYear({
        name: name.trim(),
        semester: semester.trim(),
        start_date: startDate,
        end_date: endDate,
        set_as_current: setAsCurrent,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create school year.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">School years</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Previous school years remain accessible as closed historical records while the current year is active.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-3">
          {schoolYears.map((sy) => {
            const syRooms = rooms.filter((r) => r.school_year_id === sy.id);
            const syRoomIds = new Set(syRooms.map((r) => r.id));
            const syItems = items.filter((i) => syRoomIds.has(i.room_id));
            const isViewing = selectedSchoolYearId === sy.id;

            return (
              <div
                key={sy.id}
                className={`p-5 bg-white border rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  isViewing ? 'border-blue-500 ring-1 ring-blue-500' : 'border-slate-200'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-semibold text-slate-900 tabular-nums">
                      S.Y. {sy.name}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-sm text-slate-600">{sy.semester}</span>
                    <span className="text-slate-400">·</span>
                    <span
                      className={`text-xs font-semibold ${
                        sy.is_current ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {sy.is_current ? 'Active working set' : 'Closed historical record'}
                    </span>
                  </div>

                  <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
                    {sy.start_date} to {sy.end_date} · {syRooms.length} rooms · {syItems.length}{' '}
                    items
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectSchoolYear(sy.id)}
                    className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                      isViewing
                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {isViewing ? 'Viewing' : 'Open ledger'}
                  </button>

                  {actor.role === 'super_admin' && !sy.is_current && (
                    <button
                      type="button"
                      onClick={() => void onActivateSchoolYear(sy.id)}
                      className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Set active</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-6 bg-white border border-slate-200 rounded-xl">
          <h2 className="text-base font-semibold text-slate-900">Create school year</h2>
          {actor.role !== 'super_admin' ? (
            <p className="mt-3 text-xs text-slate-500">
              Only Super Admin accounts can create or switch active school years.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {error && (
                <div className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg">
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="sy-name" className="block text-xs font-medium text-slate-700 mb-1">
                  School year
                </label>
                <input
                  id="sy-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="2027-2028"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  required
                />
              </div>

              <div>
                <label htmlFor="sy-semester" className="block text-xs font-medium text-slate-700 mb-1">
                  Semester
                </label>
                <select
                  id="sy-semester"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="1st semester">1st semester</option>
                  <option value="2nd semester">2nd semester</option>
                  <option value="Summer term">Summer term</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sy-start" className="block text-xs font-medium text-slate-700 mb-1">
                    Start date
                  </label>
                  <input
                    id="sy-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label htmlFor="sy-end" className="block text-xs font-medium text-slate-700 mb-1">
                    End date
                  </label>
                  <input
                    id="sy-end"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={setAsCurrent}
                  onChange={(e) => setSetAsCurrent(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span>Set as active working school year</span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{submitting ? 'Creating...' : 'Create school year'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
