import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Building2,
  CalendarClock,
  KeyRound,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquarePlus,
  Package,
  QrCode,
  ScanLine,
  Users,
  X,
} from 'lucide-react';
import {
  activateSchoolYear,
  changeOwnPassword,
  createItem,
  createPerson,
  createRoom,
  createSchoolYear,
  deleteFeedbackReport,
  deleteItem,
  deleteItemsBulk,
  deletePerson,
  deleteRoom,
  fetchAuthStatus,
  fetchBootstrap,
  fetchPublicWorkspace,
  fetchScanSamples,
  loginWithPassword,
  logoutSession,
  scanItemCode,
  scanRoomCode,
  setupInitialAdmin,
  submitFeedback,
  updateFeedbackReport,
  updateItem,
  updateItemStatus,
  updatePerson,
  updateRoom,
  uploadItemImage,
  type RoomSampleSummary,
} from './api/client';
import { ReportsView, SchoolYearsView, UsersRolesView } from './components/AdminViews';
import { AuthView, type AuthMode } from './components/AuthView';
import { DashboardView } from './components/DashboardView';
import { FeedbackView, ScannerFeedbackModal, type FeedbackPrefill } from './components/FeedbackView';
import { InventoryView } from './components/InventoryView';
import { ItemDetailView } from './components/ItemDetailView';
import {
  ChangePasswordModal,
  DeleteItemModal,
  DeleteMultipleItemsModal,
  DeleteRoomModal,
  ItemFormModal,
  RoomFormModal,
  RoomQrModal,
} from './components/Modals';
import { QrLabelsView } from './components/QrLabelsView';
import { RoomDetailView } from './components/RoomDetailView';
import { RoomsView } from './components/RoomsView';
import { ScannedRoomView } from './components/ScannedRoomView';
import { ScanView } from './components/ScanView';
import {
  canActorAddItemsInRooms,
  canAddItemToRoom,
  canCreateRoom,
  canEditItemStatus,
  canManageItem,
  canManageRoom,
  canManageStructure,
  canViewRoom,
  generateNextItemCode,
  normalizeItemQuantity,
  parseScannedTarget,
} from './shared/roommarkRules';
import type {
  ActiveActor,
  FeedbackReport,
  Item,
  ItemStatus,
  Person,
  Room,
  RoomMarkDatabase,
  SchoolYear,
  StatusLog,
} from './shared/types';

type RouteView =
  | 'dashboard'
  | 'rooms'
  | 'room-detail'
  | 'inventory'
  | 'item-detail'
  | 'scan'
  | 'scanned-room'
  | 'qr-labels'
  | 'reports'
  | 'feedback'
  | 'users'
  | 'school-years';

interface ScannedLookupResult {
  item: Item;
  room?: Room;
  schoolYear?: SchoolYear;
  custodian?: Person;
  logs: StatusLog[];
}

interface ScannedRoomLookupResult {
  room: Room;
  schoolYear?: SchoolYear;
  custodian?: Person;
  items: Item[];
}

export default function App() {
  // Auth state held strictly in JS/React memory (never localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<Person | null>(null);
  const [adminSetupRequired, setAdminSetupRequired] = useState<boolean>(false);
  const [authInitialMode, setAuthInitialMode] = useState<AuthMode>('setup');
  const [publicScannerOpen, setPublicScannerOpen] = useState<boolean>(false);
  const [guestWorkspaceOpen, setGuestWorkspaceOpen] = useState<boolean>(false);
  const [sampleScanItems, setSampleScanItems] = useState<Item[]>([]);
  const [sampleScanRooms, setSampleScanRooms] = useState<RoomSampleSummary[]>([]);

  const [db, setDb] = useState<RoomMarkDatabase | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [selectedSchoolYearId, setSelectedSchoolYearId] = useState<string>('');
  const [view, setView] = useState<RouteView>('dashboard');
  const [previousView, setPreviousView] = useState<RouteView>('dashboard');
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [scannedResult, setScannedResult] = useState<ScannedLookupResult | null>(null);
  const [scannedRoomResult, setScannedRoomResult] = useState<ScannedRoomLookupResult | null>(null);
  const [qrLabelSelection, setQrLabelSelection] = useState<string[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modals
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [deletingRoom, setDeletingRoom] = useState<Room | null>(null);
  const [qrRoomModalRoom, setQrRoomModalRoom] = useState<Room | null>(null);
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [deletingItem, setDeletingItem] = useState<Item | null>(null);
  const [bulkDeletingItems, setBulkDeletingItems] = useState<Item[] | null>(null);
  const [defaultModalRoomId, setDefaultModalRoomId] = useState<string | undefined>(undefined);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [feedbackPrefill, setFeedbackPrefill] = useState<FeedbackPrefill | null>(null);
  const [sessionFeedbackReceipts, setSessionFeedbackReceipts] = useState<FeedbackReport[]>([]);
  const [scannerFeedbackOpen, setScannerFeedbackOpen] = useState(false);

  const actor: ActiveActor = useMemo(() => {
    if (!currentUser) {
      if (guestWorkspaceOpen) {
        return {
          id: 'guest',
          full_name: 'Guest Viewer',
          email: '',
          role: 'guest',
        };
      }
      return {
        id: 'scanner',
        full_name: 'Public Scanner',
        email: '',
        role: 'scanner',
      };
    }
    return {
      id: currentUser.id,
      full_name: currentUser.full_name,
      email: currentUser.email,
      role: currentUser.role,
    };
  }, [currentUser, guestWorkspaceOpen]);

  const reloadWorkspace = useCallback(
    async (token: string) => {
      const data = await fetchBootstrap(token);
      setDb(data);
      setLoadError('');
      setSelectedSchoolYearId((prev) => {
        if (prev && data.school_years.some((sy) => sy.id === prev)) {
          return prev;
        }
        return (
          data.school_years.find((sy) => sy.is_current)?.id ||
          data.school_years[0]?.id ||
          ''
        );
      });
      return data;
    },
    [],
  );

  const loadPublicWorkspace = useCallback(async () => {
    const data = await fetchPublicWorkspace();
    setDb(data);
    setLoadError('');
    setSelectedSchoolYearId((prev) => {
      if (prev && data.school_years.some((sy) => sy.id === prev)) {
        return prev;
      }
      return (
        data.school_years.find((sy) => sy.is_current)?.id ||
        data.school_years[0]?.id ||
        ''
      );
    });
    return data;
  }, []);

  useEffect(() => {
    let mounted = true;
    async function init() {
      try {
        const [statusRes, samplesRes] = await Promise.all([
          fetchAuthStatus(null),
          fetchScanSamples().catch(() => ({ samples: [], roomSamples: [] as RoomSampleSummary[] })),
        ]);
        if (!mounted) return;
        setAdminSetupRequired(statusRes.adminSetupRequired);
        setSampleScanItems(
          samplesRes.samples.map((s) => ({
            id: s.id,
            room_id: '',
            code: s.code,
            name: s.name,
            category: '',
            serial_number: '',
            quantity: 1,
            image_url: '',
            status: 'Available',
            notes: '',
            qr_code_value: s.code,
            updated_at: '',
          })),
        );
        setSampleScanRooms(samplesRes.roomSamples || []);

        // Support direct QR URL navigation like /scan/room/<id>, /scan/RM-1005, or /scan?room=<id> without sign-in
        const rawRoute = `${window.location.pathname}${window.location.search}`;
        if (window.location.pathname.startsWith('/scan') || window.location.search.includes('room=') || window.location.search.includes('item=')) {
          const target = parseScannedTarget(rawRoute);
          setPublicScannerOpen(true);
          if (target?.kind === 'room') {
            try {
              const res = await scanRoomCode(target.value, null);
              if (!mounted) return;
              setScannedRoomResult({
                room: res.room,
                schoolYear: res.schoolYear,
                custodian: res.custodian,
                items: res.items,
              });
              setPreviousView('scan');
              setView('scanned-room');
            } catch {
              setView('scan');
            }
          } else if (target?.kind === 'item') {
            try {
              const res = await scanItemCode(target.value, null);
              if (!mounted) return;
              setScannedResult({
                item: res.item,
                room: res.room,
                schoolYear: res.schoolYear,
                custodian: res.custodian,
                logs: res.logs,
              });
              setSelectedItemId(res.item.id);
              setPreviousView('scan');
              setView('item-detail');
            } catch {
              setView('scan');
            }
          } else {
            setView('scan');
          }
        }
      } catch (err) {
        if (mounted) {
          setLoadError(err instanceof Error ? err.message : 'Unable to connect to RoomMark.');
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }
    void init();
    return () => {
      mounted = false;
    };
  }, []);

  async function handleCompleteAuth(token: string, user: Person) {
    setAuthToken(token);
    setCurrentUser(user);
    setAdminSetupRequired(false);
    setPublicScannerOpen(false);
    setGuestWorkspaceOpen(false);
    setSessionFeedbackReceipts([]);
    setScannerFeedbackOpen(false);
    await reloadWorkspace(token);
    setView('dashboard');
  }

  async function handleLogout() {
    await logoutSession(authToken).catch(() => {});
    setAuthToken(null);
    setCurrentUser(null);
    setDb(null);
    setSelectedRoomId(null);
    setSelectedItemId(null);
    setScannedResult(null);
    setScannedRoomResult(null);
    setQrRoomModalRoom(null);
    setBulkDeletingItems(null);
    setPublicScannerOpen(false);
    setGuestWorkspaceOpen(false);
    setSessionFeedbackReceipts([]);
    setScannerFeedbackOpen(false);
    setAuthInitialMode('login');
    setView('dashboard');
    const statusRes = await fetchAuthStatus(null).catch(() => null);
    if (statusRes) {
      setAdminSetupRequired(statusRes.adminSetupRequired);
    }
  }

  function openSignInScreen(mode: AuthMode = adminSetupRequired ? 'setup' : 'login') {
    setMobileMenuOpen(false);
    setAuthInitialMode(mode);
    setPublicScannerOpen(false);
    setGuestWorkspaceOpen(false);
  }

  // Derived collections when authenticated
  const activeSchoolYear = useMemo(() => {
    if (!db) return undefined;
    return (
      db.school_years.find((sy) => sy.id === selectedSchoolYearId) ||
      db.school_years.find((sy) => sy.is_current) ||
      db.school_years[0]
    );
  }, [db, selectedSchoolYearId]);

  const allRoomsMap = useMemo(
    () => new Map((db?.rooms || []).map((r) => [r.id, r])),
    [db],
  );

  const personsMap = useMemo(
    () => new Map((db?.persons || []).map((p) => [p.id, p])),
    [db],
  );

  const schoolYearsMap = useMemo(
    () => new Map((db?.school_years || []).map((sy) => [sy.id, sy])),
    [db],
  );

  const schoolYearRooms = useMemo(() => {
    if (!db || !activeSchoolYear) return [];
    return db.rooms.filter((r) => r.school_year_id === activeSchoolYear.id);
  }, [db, activeSchoolYear]);

  const activeWorkingRooms = useMemo(() => {
    if (!db) return [];
    const currentSyIds = new Set(
      db.school_years.filter((sy) => sy.is_current).map((sy) => sy.id),
    );
    return db.rooms.filter((r) => currentSyIds.has(r.school_year_id));
  }, [db]);

  const visibleRooms = useMemo(() => {
    return schoolYearRooms.filter((r) => canViewRoom(actor, r));
  }, [schoolYearRooms, actor]);

  const visibleRoomIds = useMemo(
    () => new Set(visibleRooms.map((r) => r.id)),
    [visibleRooms],
  );

  const visibleItems = useMemo(() => {
    if (!db) return [];
    return db.items.filter((i) => visibleRoomIds.has(i.room_id));
  }, [db, visibleRoomIds]);

  const selectedRoom = useMemo(() => {
    if (!selectedRoomId) return undefined;
    return allRoomsMap.get(selectedRoomId);
  }, [selectedRoomId, allRoomsMap]);

  const selectedItem = useMemo(() => {
    if (!selectedItemId) return undefined;
    return (
      db?.items.find((i) => i.id === selectedItemId) ||
      (scannedResult?.item.id === selectedItemId ? scannedResult.item : undefined)
    );
  }, [db, selectedItemId, scannedResult]);

  const canModifyCurrentStructure = canManageStructure(actor, activeSchoolYear);

  function navigateTo(next: RouteView) {
    setMobileMenuOpen(false);
    setPreviousView(view);
    setView(next);
  }

  function openRoom(roomId: string) {
    const targetRoom = allRoomsMap.get(roomId);
    if (targetRoom && targetRoom.school_year_id !== selectedSchoolYearId) {
      setSelectedSchoolYearId(targetRoom.school_year_id);
    }
    setSelectedRoomId(roomId);
    setPreviousView(view === 'users' ? 'users' : 'rooms');
    setView('room-detail');
  }

  function openItem(itemId: string) {
    setSelectedItemId(itemId);
    setScannedResult(null);
    setPreviousView(view);
    setView('item-detail');
  }

  async function handleLookupCode(rawCode: string) {
    const target = parseScannedTarget(rawCode);
    if (!target) {
      throw new Error('Please enter a valid item ID or room QR code.');
    }
    if (target.kind === 'room') {
      const res = await scanRoomCode(target.value, authToken);
      setScannedRoomResult({
        room: res.room,
        schoolYear: res.schoolYear,
        custodian: res.custodian,
        items: res.items,
      });
      setPreviousView(view === 'rooms' || view === 'room-detail' ? view : 'scan');
      setView('scanned-room');
      return;
    }

    const res = await scanItemCode(target.value, authToken);
    setScannedResult({
      item: res.item,
      room: res.room,
      schoolYear: res.schoolYear,
      custodian: res.custodian,
      logs: res.logs,
    });
    setSelectedItemId(res.item.id);
    setPreviousView('scan');
    setView('item-detail');
  }

  function openQrLabelsWithItems(itemIds: string[]) {
    setQrLabelSelection(itemIds);
    setPreviousView(view);
    setView('qr-labels');
  }

  const navItems: {
    id: RouteView;
    label: string;
    Icon: typeof LayoutDashboard;
    visible: boolean;
  }[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      Icon: LayoutDashboard,
      visible: actor.role !== 'scanner',
    },
    {
      id: 'rooms',
      label: 'Rooms',
      Icon: Building2,
      visible: actor.role !== 'scanner',
    },
    {
      id: 'inventory',
      label: 'Inventory',
      Icon: Package,
      visible: actor.role !== 'scanner',
    },
    {
      id: 'scan',
      label: 'Scan QR',
      Icon: ScanLine,
      visible: true,
    },
    {
      id: 'qr-labels',
      label: 'QR labels',
      Icon: QrCode,
      visible: actor.role !== 'scanner',
    },
    {
      id: 'reports',
      label: 'Reports',
      Icon: BarChart3,
      visible: actor.role !== 'scanner',
    },
    {
      id: 'feedback',
      label: 'Report / Feedback',
      Icon: MessageSquarePlus,
      visible: actor.role !== 'scanner',
    },
    {
      id: 'users',
      label: 'Users & roles',
      Icon: Users,
      visible: actor.role === 'super_admin',
    },
    {
      id: 'school-years',
      label: 'School years',
      Icon: CalendarClock,
      visible: actor.role === 'super_admin',
    },
  ];

  const currentTitle = useMemo(() => {
    switch (view) {
      case 'dashboard':
        return 'Dashboard';
      case 'rooms':
        return 'Rooms';
      case 'room-detail':
        return selectedRoom?.name || 'Room';
      case 'inventory':
        return 'Inventory';
      case 'item-detail':
        return selectedItem?.name || 'Item details';
      case 'scan':
        return 'Scan QR';
      case 'scanned-room':
        return scannedRoomResult?.room.name || 'Scanned room';
      case 'qr-labels':
        return 'QR labels';
      case 'reports':
        return 'Reports';
      case 'feedback':
        return 'Report / Feedback';
      case 'users':
        return 'Users & roles';
      case 'school-years':
        return 'School years';
    }
  }, [view, selectedRoom, selectedItem, scannedRoomResult]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="h-5 w-32 bg-slate-200 rounded animate-pulse" />
          <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
          <div className="h-4 w-3/4 bg-slate-100 rounded animate-pulse" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-red-200 rounded-xl p-6 text-center space-y-3">
          <h1 className="text-lg font-semibold text-slate-900">Unable to load RoomMark</h1>
          <p className="text-sm text-slate-600">{loadError}</p>
        </div>
      </div>
    );
  }

  // Unauthenticated / Optional-Login Gate (Public Scanner or Auth Card)
  if ((!authToken || !currentUser) && !guestWorkspaceOpen) {
    if (publicScannerOpen) {
      return (
        <div className="min-h-screen bg-slate-50 flex flex-col">
          <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-md bg-blue-600 flex items-center justify-center text-white">
                <QrCode className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="text-lg font-bold tracking-tight text-slate-900">roommark</span>
            </div>

            <button
              type="button"
              onClick={() => openSignInScreen('login')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Staff sign in</span>
            </button>
          </header>

          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-5xl w-full mx-auto">
            {view === 'item-detail' && selectedItem ? (
              <ItemDetailView
                actor={actor}
                item={selectedItem}
                room={scannedResult?.room}
                schoolYear={scannedResult?.schoolYear}
                custodian={scannedResult?.custodian}
                logs={scannedResult?.logs || []}
                canManageItem={false}
                canEditStatus={false}
                backLabel={
                  previousView === 'scanned-room' && scannedRoomResult
                    ? scannedRoomResult.room.name
                    : 'Back to scanner'
                }
                onBack={() =>
                  setView(
                    previousView === 'scanned-room' && scannedRoomResult ? 'scanned-room' : 'scan',
                  )
                }
                onEditItem={() => {}}
                onPrintQrLabel={() => {}}
                onUpdateStatus={async () => {}}
                onRequestSignIn={() => openSignInScreen('login')}
                onReportIssue={() => setScannerFeedbackOpen(true)}
              />
            ) : view === 'scanned-room' && scannedRoomResult ? (
              <ScannedRoomView
                room={scannedRoomResult.room}
                schoolYear={scannedRoomResult.schoolYear}
                custodian={scannedRoomResult.custodian}
                items={scannedRoomResult.items}
                backLabel="Back to scanner"
                onBack={() => setView('scan')}
                onOpenItem={(item) => {
                  void scanItemCode(item.code, null)
                    .then((res) => {
                      setScannedResult({
                        item: res.item,
                        room: res.room,
                        schoolYear: res.schoolYear,
                        custodian: res.custodian,
                        logs: res.logs,
                      });
                      setSelectedItemId(res.item.id);
                      setPreviousView('scanned-room');
                      setView('item-detail');
                    })
                    .catch(() => {});
                }}
                onRequestSignIn={() => openSignInScreen('login')}
                onReportProblem={() => setScannerFeedbackOpen(true)}
              />
            ) : (
              <ScanView
                sampleItems={sampleScanItems}
                sampleRooms={sampleScanRooms}
                onLookupCode={handleLookupCode}
                onRequestSignIn={() => openSignInScreen('login')}
                onReportFeedback={() => setScannerFeedbackOpen(true)}
              />
            )}
          </main>

          {scannerFeedbackOpen && (
            <ScannerFeedbackModal
              initialItemCode={view === 'item-detail' ? selectedItem?.code : undefined}
              initialRoomId={
                view === 'item-detail'
                  ? selectedItem?.room_id
                  : view === 'scanned-room'
                    ? scannedRoomResult?.room.id
                    : undefined
              }
              onClose={() => setScannerFeedbackOpen(false)}
              onSubmitFeedback={async (payload) => {
                const res = await submitFeedback(null, {
                  ...payload,
                  source_role: 'scanner',
                });
                return res.report;
              }}
            />
          )}
        </div>
      );
    }

    return (
      <AuthView
        adminSetupRequired={adminSetupRequired}
        initialMode={authInitialMode}
        canReturnToWorkspace={Boolean(db)}
        onReturnToWorkspace={() => setGuestWorkspaceOpen(true)}
        onContinueWithoutLogin={async () => {
          await loadPublicWorkspace();
          setPublicScannerOpen(false);
          setView('dashboard');
          setGuestWorkspaceOpen(true);
        }}
        onSetupAdmin={async (data) => {
          const res = await setupInitialAdmin(data);
          await handleCompleteAuth(res.token, res.user);
        }}
        onLogin={async (data) => {
          const res = await loginWithPassword(data);
          await handleCompleteAuth(res.token, res.user);
        }}
        onOpenPublicScanner={() => {
          setView('scan');
          setPublicScannerOpen(true);
        }}
      />
    );
  }

  if (!db || !activeSchoolYear) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="h-5 w-32 bg-slate-200 rounded animate-pulse" />
          <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-40 h-screen w-64 bg-slate-900 text-slate-100 flex flex-col justify-between shrink-0 transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="px-5 h-16 flex items-center justify-between border-b border-slate-800">
            <button
              type="button"
              onClick={() => navigateTo('dashboard')}
              className="flex items-center gap-2.5 text-left"
            >
              <span className="w-7 h-7 rounded-md bg-blue-600 flex items-center justify-center text-white">
                <QrCode className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="text-lg font-bold tracking-tight text-white">roommark</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close menu"
              className="p-1.5 text-slate-400 hover:text-white lg:hidden"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-5 py-4 border-b border-slate-800/80">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              Workspace
            </div>
            <div className="mt-1 text-sm font-semibold text-white">STI College Valencia</div>
          </div>

          <nav aria-label="Primary navigation" className="p-3 space-y-1">
            {navItems
              .filter((item) => item.visible)
              .map(({ id, label, Icon }) => {
                const active =
                  view === id ||
                  (id === 'rooms' &&
                    (view === 'room-detail' ||
                      (view === 'item-detail' && previousView === 'room-detail'))) ||
                  (id === 'scan' &&
                    (view === 'scanned-room' ||
                      (view === 'item-detail' &&
                        (previousView === 'scan' || previousView === 'scanned-room')))) ||
                  (id === 'inventory' &&
                    view === 'item-detail' &&
                    previousView !== 'scan' &&
                    previousView !== 'scanned-room' &&
                    previousView !== 'room-detail');
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => navigateTo(id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors duration-75 whitespace-nowrap ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800 text-xs text-slate-400 space-y-2">
          {currentUser ? (
            <>
              <div>
                <div className="font-medium text-slate-200 truncate">{actor.full_name}</div>
                <div className="mt-0.5">
                  {actor.role === 'super_admin'
                    ? 'Super Admin · Full access'
                    : 'Custodian · Assigned rooms'}
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setChangePasswordOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors"
                >
                  <KeyRound className="w-3 h-3" aria-hidden="true" />
                  <span>Password</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <div>
                <div className="font-medium text-slate-200 truncate">Guest Viewer</div>
                <div className="mt-0.5">Optional login · Read-only</div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => openSignInScreen(adminSetupRequired ? 'setup' : 'login')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors"
                >
                  <LogIn className="w-3 h-3" aria-hidden="true" />
                  <span>Sign in</span>
                </button>
              </div>
            </>
          )}
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg lg:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-medium text-slate-500 truncate">
              <span className="hidden sm:inline">Workspace / </span>
              {view === 'item-detail' && (
                <span className="hidden sm:inline">Inventory / </span>
              )}
              <span className="text-slate-800 sm:text-slate-500">{currentTitle}</span>
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <select
              value={activeSchoolYear.id}
              onChange={(e) => setSelectedSchoolYearId(e.target.value)}
              aria-label="Select school year"
              className="hidden sm:block px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {db.school_years.map((sy) => (
                <option key={sy.id} value={sy.id}>
                  S.Y. {sy.name} {sy.is_current ? '(Active)' : '(Closed)'}
                </option>
              ))}
            </select>

            {currentUser ? (
              <>
                <div className="hidden md:flex items-center gap-2 text-xs text-slate-600">
                  <span className="font-semibold text-slate-900">{currentUser.full_name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{currentUser.role === 'super_admin' ? 'Super Admin' : 'Custodian'}</span>
                </div>

                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </>
            ) : (
              <>
                <div className="hidden md:flex items-center gap-2 text-xs text-slate-600">
                  <span className="font-semibold text-slate-900">Guest</span>
                  <span aria-hidden="true">·</span>
                  <span>Read-only</span>
                </div>

                <button
                  type="button"
                  onClick={() => openSignInScreen(adminSetupRequired ? 'setup' : 'login')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign in</span>
                </button>
              </>
            )}
          </div>
        </header>

        <main
          className={`flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto print:p-0 print:max-w-none ${
            qrRoomModalRoom ? 'print:hidden' : ''
          }`}
        >
          {view === 'dashboard' && (
            <DashboardView
              actor={actor}
              schoolYear={activeSchoolYear}
              rooms={visibleRooms}
              items={visibleItems}
              allRoomsMap={allRoomsMap}
              canAddItems={canActorAddItemsInRooms(actor, visibleRooms, activeSchoolYear)}
              onNavigate={(dest) => navigateTo(dest)}
              onOpenItem={openItem}
              onOpenAddItem={() => {
                setEditingItem(null);
                setDefaultModalRoomId(visibleRooms[0]?.id);
                setItemModalOpen(true);
              }}
              onRequestSignIn={
                actor.role === 'guest'
                  ? () => openSignInScreen(adminSetupRequired ? 'setup' : 'login')
                  : undefined
              }
            />
          )}

          {view === 'rooms' && (
            <RoomsView
              actor={actor}
              schoolYear={activeSchoolYear}
              rooms={visibleRooms}
              items={visibleItems}
              personsMap={personsMap}
              canManageRooms={canCreateRoom(actor, activeSchoolYear)}
              canManageRoomItem={(room) =>
                canManageRoom(actor, room, schoolYearsMap.get(room.school_year_id))
              }
              onOpenRoom={openRoom}
              onOpenRoomQr={(room) => setQrRoomModalRoom(room)}
              onOpenAddRoom={() => {
                setEditingRoom(null);
                setRoomModalOpen(true);
              }}
              onEditRoom={(room) => {
                setEditingRoom(room);
                setRoomModalOpen(true);
              }}
              onDeleteRoom={(room) => {
                setDeletingRoom(room);
              }}
              onOpenAddCustodian={
                actor.role === 'super_admin' ? () => navigateTo('users') : undefined
              }
            />
          )}

          {view === 'room-detail' && selectedRoom && (
            <RoomDetailView
              room={selectedRoom}
              schoolYear={
                schoolYearsMap.get(selectedRoom.school_year_id) || activeSchoolYear
              }
              custodian={personsMap.get(selectedRoom.person_in_charge_id)}
              items={db.items.filter((i) => i.room_id === selectedRoom.id)}
              logs={db.status_logs.filter((l) =>
                db.items.some((i) => i.id === l.item_id && i.room_id === selectedRoom.id),
              )}
              canManageRoom={canManageRoom(
                actor,
                selectedRoom,
                schoolYearsMap.get(selectedRoom.school_year_id),
              )}
              canReassignCustodian={canManageStructure(
                actor,
                schoolYearsMap.get(selectedRoom.school_year_id),
              )}
              canAddItems={canAddItemToRoom(
                actor,
                selectedRoom,
                schoolYearsMap.get(selectedRoom.school_year_id),
              )}
              backLabel={previousView === 'users' ? 'Back to Users & roles' : 'All rooms'}
              onBack={() => navigateTo(previousView === 'users' ? 'users' : 'rooms')}
              onEditRoom={() => {
                setEditingRoom(selectedRoom);
                setRoomModalOpen(true);
              }}
              onDeleteRoom={() => {
                setDeletingRoom(selectedRoom);
              }}
              onAddItem={() => {
                setEditingItem(null);
                setDefaultModalRoomId(selectedRoom.id);
                setItemModalOpen(true);
              }}
              onEditItem={(item) => {
                setEditingItem(item);
                setDefaultModalRoomId(item.room_id);
                setItemModalOpen(true);
              }}
              onDeleteItem={(item) => {
                setDeletingItem(item);
              }}
              onDeleteSelectedItems={(itemsToDelete) => {
                setBulkDeletingItems(itemsToDelete);
              }}
              onOpenRoomQr={() => setQrRoomModalRoom(selectedRoom)}
              onUpdateQuantity={async (item, nextQuantity) => {
                if (!authToken) return;
                await updateItem(authToken, item.id, { quantity: nextQuantity });
                await reloadWorkspace(authToken);
              }}
              onOpenItem={openItem}
              onGenerateQrLabels={openQrLabelsWithItems}
            />
          )}

          {view === 'inventory' && (
            <InventoryView
              schoolYear={activeSchoolYear}
              rooms={visibleRooms}
              items={visibleItems}
              allRoomsMap={allRoomsMap}
              canAddItems={canActorAddItemsInRooms(actor, visibleRooms, activeSchoolYear)}
              canManageItem={(item) => {
                const room = allRoomsMap.get(item.room_id);
                return canManageItem(
                  actor,
                  room,
                  room ? schoolYearsMap.get(room.school_year_id) : undefined,
                );
              }}
              onOpenItem={openItem}
              onAddItem={(preferredRoomId) => {
                setEditingItem(null);
                setDefaultModalRoomId(preferredRoomId || visibleRooms[0]?.id);
                setItemModalOpen(true);
              }}
              onEditItem={(item) => {
                setEditingItem(item);
                setDefaultModalRoomId(item.room_id);
                setItemModalOpen(true);
              }}
              onDeleteItem={(item) => {
                setDeletingItem(item);
              }}
              onUpdateQuantity={async (item, nextQuantity) => {
                if (!authToken) return;
                await updateItem(authToken, item.id, { quantity: nextQuantity });
                await reloadWorkspace(authToken);
              }}
              onGenerateQrLabels={openQrLabelsWithItems}
            />
          )}

          {view === 'item-detail' && selectedItem && (() => {
            const itemRoom = allRoomsMap.get(selectedItem.room_id) || scannedResult?.room;
            const itemSy = itemRoom
              ? schoolYearsMap.get(itemRoom.school_year_id)
              : scannedResult?.schoolYear;
            const itemCustodian = itemRoom
              ? personsMap.get(itemRoom.person_in_charge_id) || scannedResult?.custodian
              : scannedResult?.custodian;
            const itemLogs = (
              db.status_logs.some((l) => l.item_id === selectedItem.id)
                ? db.status_logs.filter((l) => l.item_id === selectedItem.id)
                : scannedResult?.logs || []
            ).sort(
              (a, b) =>
                new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
            );
            const canGoBackToRoom =
              previousView === 'room-detail' && itemRoom && canViewRoom(actor, itemRoom);

            return (
              <ItemDetailView
                actor={actor}
                item={selectedItem}
                room={itemRoom}
                schoolYear={itemSy}
                custodian={itemCustodian}
                logs={itemLogs}
                canManageItem={canManageItem(actor, itemRoom, itemSy)}
                canEditStatus={canEditItemStatus(actor, itemRoom, itemSy)}
                backLabel={
                  canGoBackToRoom
                    ? itemRoom.name
                    : previousView === 'scanned-room' && scannedRoomResult
                      ? scannedRoomResult.room.name
                      : previousView === 'scan'
                        ? 'Back to scanner'
                        : 'Back'
                }
                onBack={() => {
                  if (canGoBackToRoom) {
                    setView('room-detail');
                  } else if (previousView === 'scanned-room' && scannedRoomResult) {
                    setView('scanned-room');
                  } else if (previousView === 'scan') {
                    setView('scan');
                  } else if (previousView === 'inventory') {
                    setView('inventory');
                  } else {
                    setView('dashboard');
                  }
                }}
                onEditItem={() => {
                  setEditingItem(selectedItem);
                  setDefaultModalRoomId(selectedItem.room_id);
                  setItemModalOpen(true);
                }}
                onDeleteItem={() => {
                  setDeletingItem(selectedItem);
                }}
                onUpdateQuantity={async (nextQuantity) => {
                  if (!authToken) return;
                  const updated = await updateItem(authToken, selectedItem.id, {
                    quantity: nextQuantity,
                  });
                  await reloadWorkspace(authToken);
                  if (scannedResult && scannedResult.item.id === selectedItem.id) {
                    setScannedResult({ ...scannedResult, item: updated });
                  }
                }}
                onPrintQrLabel={() => openQrLabelsWithItems([selectedItem.id])}
                onUpdateStatus={async (newStatus: ItemStatus, notes: string) => {
                  if (!authToken) return;
                  const res = await updateItemStatus(authToken, selectedItem.id, {
                    status: newStatus,
                    notes,
                  });
                  await reloadWorkspace(authToken);
                  if (scannedResult && scannedResult.item.id === selectedItem.id) {
                    setScannedResult({
                      ...scannedResult,
                      item: res.item,
                      logs: [res.log, ...scannedResult.logs],
                    });
                  }
                }}
                onRequestSignIn={
                  !currentUser
                    ? () => openSignInScreen(adminSetupRequired ? 'setup' : 'login')
                    : undefined
                }
                onReportIssue={(targetItem) => {
                  setFeedbackPrefill({
                    type: 'problem',
                    roomId: targetItem.room_id,
                    itemCode: targetItem.code,
                  });
                  navigateTo('feedback');
                }}
              />
            );
          })()}

          {view === 'scan' && (
            <ScanView
              sampleItems={db.items.filter(
                (i) =>
                  i.code === 'RM-1005' ||
                  i.code === 'RM-2002' ||
                  i.code === 'RM-3001' ||
                  i.code === 'RM-6001',
              )}
              sampleRooms={visibleRooms.slice(0, 3).map((room) => ({
                id: room.id,
                name: room.name,
                building: room.building,
                itemCount: db.items.filter((i) => i.room_id === room.id).length,
              }))}
              onLookupCode={handleLookupCode}
              onRequestSignIn={
                !currentUser
                  ? () => openSignInScreen(adminSetupRequired ? 'setup' : 'login')
                  : undefined
              }
              onReportFeedback={() => {
                setFeedbackPrefill({ type: 'problem' });
                navigateTo('feedback');
              }}
            />
          )}

          {view === 'scanned-room' && scannedRoomResult && (
            <ScannedRoomView
              room={scannedRoomResult.room}
              schoolYear={scannedRoomResult.schoolYear}
              custodian={scannedRoomResult.custodian}
              items={db.items.filter((i) => i.room_id === scannedRoomResult.room.id)}
              backLabel={
                previousView === 'rooms'
                  ? 'All rooms'
                  : previousView === 'room-detail'
                    ? scannedRoomResult.room.name
                    : 'Back to scanner'
              }
              onBack={() => {
                if (previousView === 'rooms') {
                  setView('rooms');
                } else if (previousView === 'room-detail') {
                  setView('room-detail');
                } else {
                  setView('scan');
                }
              }}
              onOpenItem={(item) => {
                setSelectedItemId(item.id);
                setScannedResult(null);
                setPreviousView('scanned-room');
                setView('item-detail');
              }}
              onRequestSignIn={
                !currentUser
                  ? () => openSignInScreen(adminSetupRequired ? 'setup' : 'login')
                  : undefined
              }
              onReportProblem={() => {
                setFeedbackPrefill({
                  type: 'problem',
                  roomId: scannedRoomResult.room.id,
                });
                navigateTo('feedback');
              }}
            />
          )}

          {view === 'qr-labels' && (
            <QrLabelsView
              rooms={visibleRooms}
              items={visibleItems}
              allRoomsMap={allRoomsMap}
              initialSelectedIds={qrLabelSelection}
            />
          )}

          {view === 'reports' && (
            <ReportsView
              schoolYear={activeSchoolYear}
              rooms={visibleRooms}
              items={visibleItems}
              personsMap={personsMap}
              onOpenRoom={openRoom}
            />
          )}

          {view === 'feedback' && (
            <FeedbackView
              actor={actor}
              rooms={visibleRooms}
              allRoomsMap={allRoomsMap}
              reports={currentUser ? db.feedback_reports : sessionFeedbackReceipts}
              prefill={feedbackPrefill}
              onClearPrefill={() => setFeedbackPrefill(null)}
              onSubmitFeedback={async (payload) => {
                const res = await submitFeedback(authToken, {
                  ...payload,
                  source_role: currentUser ? undefined : 'guest',
                });
                if (authToken) {
                  await reloadWorkspace(authToken);
                } else {
                  setSessionFeedbackReceipts((prev) => [res.report, ...prev]);
                }
                return res.report;
              }}
              onUpdateReport={
                authToken
                  ? async (reportId, payload) => {
                      await updateFeedbackReport(authToken, reportId, payload);
                      await reloadWorkspace(authToken);
                    }
                  : undefined
              }
              onDeleteReport={
                authToken && actor.role === 'super_admin'
                  ? async (reportId) => {
                      await deleteFeedbackReport(authToken, reportId);
                      await reloadWorkspace(authToken);
                    }
                  : undefined
              }
              onOpenRoom={openRoom}
              onLookupItemCode={(code) => void handleLookupCode(code)}
            />
          )}

          {view === 'users' && authToken && currentUser && actor.role === 'super_admin' && (
            <UsersRolesView
              actor={actor}
              persons={db.persons}
              rooms={activeWorkingRooms}
              onOpenRoom={openRoom}
              onOpenRooms={() => navigateTo('rooms')}
              onReassignRoomCustodian={async (roomId, newCustodianId) => {
                await updateRoom(authToken, roomId, { person_in_charge_id: newCustodianId });
                await reloadWorkspace(authToken);
              }}
              onCreatePerson={async (data) => {
                await createPerson(authToken, data);
                await reloadWorkspace(authToken);
              }}
              onUpdatePerson={async (personId, data) => {
                const updated = await updatePerson(authToken, personId, data);
                if (updated.id === currentUser.id) {
                  setCurrentUser(updated);
                }
                await reloadWorkspace(authToken);
              }}
              onDeletePerson={async (personId) => {
                await deletePerson(authToken, personId);
                await reloadWorkspace(authToken);
              }}
            />
          )}

          {view === 'school-years' && authToken && currentUser && actor.role === 'super_admin' && (
            <SchoolYearsView
              actor={actor}
              schoolYears={db.school_years}
              selectedSchoolYearId={activeSchoolYear.id}
              rooms={db.rooms}
              items={db.items}
              onSelectSchoolYear={(id) => setSelectedSchoolYearId(id)}
              onActivateSchoolYear={async (id) => {
                await activateSchoolYear(authToken, id);
                setSelectedSchoolYearId(id);
                await reloadWorkspace(authToken);
              }}
              onCreateSchoolYear={async (data) => {
                const created = await createSchoolYear(authToken, data);
                if (data.set_as_current) {
                  setSelectedSchoolYearId(created.id);
                }
                await reloadWorkspace(authToken);
              }}
            />
          )}
        </main>
      </div>

      {/* Create / Edit Room Modal */}
      {roomModalOpen && authToken && currentUser && (
        <RoomFormModal
          actor={actor}
          initialRoom={editingRoom}
          persons={db.persons}
          schoolYearName={activeSchoolYear.name}
          onClose={() => {
            setRoomModalOpen(false);
            setEditingRoom(null);
          }}
          onManageCustodians={
            actor.role === 'super_admin'
              ? () => {
                  setRoomModalOpen(false);
                  setEditingRoom(null);
                  navigateTo('users');
                }
              : undefined
          }
          onSave={async (data) => {
            if (editingRoom) {
              await updateRoom(authToken, editingRoom.id, data);
            } else {
              await createRoom(authToken, {
                ...data,
                school_year_id: activeSchoolYear.id,
              });
            }
            await reloadWorkspace(authToken);
          }}
        />
      )}

      {/* Delete Room Confirmation Modal */}
      {deletingRoom && authToken && currentUser && (
        <DeleteRoomModal
          room={deletingRoom}
          itemsCount={db.items.filter((i) => i.room_id === deletingRoom.id).length}
          onClose={() => setDeletingRoom(null)}
          onConfirmDelete={async () => {
            const deletedId = deletingRoom.id;
            await deleteRoom(authToken, deletedId);
            if (selectedRoomId === deletedId) {
              setSelectedRoomId(null);
              if (view === 'room-detail') {
                setView('rooms');
              }
            }
            await reloadWorkspace(authToken);
          }}
        />
      )}

      {/* Create / Edit Item Modal */}
      {itemModalOpen && authToken && currentUser && (
        <ItemFormModal
          initialItem={editingItem}
          rooms={visibleRooms}
          defaultRoomId={defaultModalRoomId}
          suggestedCode={generateNextItemCode(db.items)}
          onClose={() => {
            setItemModalOpen(false);
            setEditingItem(null);
          }}
          onUploadImage={async (dataUrl) => {
            const res = await uploadItemImage(authToken, dataUrl);
            return res.image_url;
          }}
          onSave={async (data) => {
            if (editingItem) {
              const updated = await updateItem(authToken, editingItem.id, {
                name: data.name,
                category: data.category,
                serial_number: data.serial_number,
                quantity: data.quantity,
                image_url: data.image_url,
                status: data.status,
                notes: data.notes,
                room_id: data.room_id,
              });
              if (scannedResult && scannedResult.item.id === editingItem.id) {
                const updatedRoom = allRoomsMap.get(updated.room_id) || scannedResult.room;
                setScannedResult({
                  ...scannedResult,
                  item: updated,
                  room: updatedRoom,
                  custodian: updatedRoom
                    ? personsMap.get(updatedRoom.person_in_charge_id) || scannedResult.custodian
                    : scannedResult.custodian,
                });
              }
            } else {
              await createItem(authToken, data);
            }
            await reloadWorkspace(authToken);
          }}
        />
      )}

      {/* Delete Item Confirmation Modal */}
      {deletingItem && authToken && currentUser && (
        <DeleteItemModal
          item={deletingItem}
          roomName={allRoomsMap.get(deletingItem.room_id)?.name}
          logsCount={db.status_logs.filter((l) => l.item_id === deletingItem.id).length}
          onClose={() => setDeletingItem(null)}
          onConfirmDelete={async () => {
            const deletedId = deletingItem.id;
            await deleteItem(authToken, deletedId);
            if (selectedItemId === deletedId) {
              setSelectedItemId(null);
              if (scannedResult?.item.id === deletedId) {
                setScannedResult(null);
              }
              if (view === 'item-detail') {
                setView(previousView === 'room-detail' && selectedRoomId ? 'room-detail' : 'inventory');
              }
            }
            await reloadWorkspace(authToken);
          }}
        />
      )}

      {/* Room QR Code Modal */}
      {qrRoomModalRoom && (
        <RoomQrModal
          room={qrRoomModalRoom}
          custodianName={personsMap.get(qrRoomModalRoom.person_in_charge_id)?.full_name || 'Unassigned'}
          schoolYearLabel={
            schoolYearsMap.get(qrRoomModalRoom.school_year_id)
              ? `${schoolYearsMap.get(qrRoomModalRoom.school_year_id)!.name} · ${
                  schoolYearsMap.get(qrRoomModalRoom.school_year_id)!.semester
                }`
              : activeSchoolYear.name
          }
          itemCount={db.items.filter((i) => i.room_id === qrRoomModalRoom.id).length}
          totalUnits={db.items
            .filter((i) => i.room_id === qrRoomModalRoom.id)
            .reduce((sum, item) => sum + normalizeItemQuantity(item.quantity), 0)}
          onClose={() => setQrRoomModalRoom(null)}
          onPreviewScannedRoom={(roomId) => {
            void handleLookupCode(`ROOM:${roomId}`);
          }}
        />
      )}

      {/* Bulk Delete Selected Room Items Modal */}
      {bulkDeletingItems && bulkDeletingItems.length > 0 && authToken && currentUser && (
        <DeleteMultipleItemsModal
          items={bulkDeletingItems}
          roomName={
            allRoomsMap.get(bulkDeletingItems[0].room_id)?.name ||
            selectedRoom?.name ||
            'this room'
          }
          logsCount={
            db.status_logs.filter((l) =>
              bulkDeletingItems.some((item) => item.id === l.item_id),
            ).length
          }
          onClose={() => setBulkDeletingItems(null)}
          onConfirmDelete={async () => {
            const ids = bulkDeletingItems.map((i) => i.id);
            await deleteItemsBulk(authToken, ids);
            if (selectedItemId && ids.includes(selectedItemId)) {
              setSelectedItemId(null);
            }
            if (scannedResult && ids.includes(scannedResult.item.id)) {
              setScannedResult(null);
            }
            await reloadWorkspace(authToken);
          }}
        />
      )}

      {/* Change Own Password Modal */}
      {changePasswordOpen && authToken && currentUser && (
        <ChangePasswordModal
          userEmail={currentUser.email}
          onClose={() => setChangePasswordOpen(false)}
          onSave={async (data) => {
            await changeOwnPassword(authToken, data);
          }}
        />
      )}
    </div>
  );
}
