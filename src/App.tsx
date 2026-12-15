import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  ArrowLeft,
  CalendarDays,
  Camera,
  CheckCircle2,
  DollarSign,
  Eye,
  FileText,
  LayoutDashboard,
  Loader2,
  LogOut,
  Plus,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { AdminView } from './components/AdminView';
import { AgendaView } from './components/AgendaView';
import { BookingDetailsModal } from './components/BookingDetailsModal';
import { BookingFormModal } from './components/BookingFormModal';
import { ClientsView } from './components/ClientsView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FinanceView } from './components/FinanceView';
import { LoginScreen } from './components/LoginScreen';
import { PackagesView } from './components/PackagesView';
import { SettingsModal } from './components/SettingsModal';
import { UnauthorizedScreen } from './components/UnauthorizedScreen';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  checkUserAuthorization,
  ensureStudioAndSeedIfFirstTime,
  type AuthorizationCheckResult,
} from './services/studioService';
import { formatCurrency, formatMonthYearLabel } from './utils/formatters';
import type {
  AppView,
  AuthorizedEmailItem,
  BookingItem,
  ClientItem,
  ExpenseItem,
  PackageItem,
  PaymentRecord,
  StudioDoc,
} from './types';

const BASE_NAV_ITEMS: {
  id: AppView;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'dashboard', label: 'Visão Geral', shortLabel: 'Início', icon: LayoutDashboard },
  { id: 'agenda', label: 'Agenda', shortLabel: 'Agenda', icon: CalendarDays },
  { id: 'packages', label: 'Pacotes', shortLabel: 'Pacotes', icon: Camera },
  { id: 'finance', label: 'Financeiro', shortLabel: 'Financeiro', icon: DollarSign },
  { id: 'clients', label: 'Clientes', shortLabel: 'Clientes', icon: Users },
];

function StudioWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authCheck, setAuthCheck] = useState<AuthorizationCheckResult | null>(null);
  const [authChecking, setAuthChecking] = useState(false);

  const [ownStudioReady, setOwnStudioReady] = useState(false);
  const [studio, setStudio] = useState<StudioDoc | null>(null);
  const [dataLoading, setDataLoading] = useState(true);
  const [syncError, setSyncError] = useState<Error | null>(null);

  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);

  // Admin states
  const [authorizedEmails, setAuthorizedEmails] = useState<AuthorizedEmailItem[]>([]);
  const [allStudios, setAllStudios] = useState<StudioDoc[]>([]);
  const [inspectedStudio, setInspectedStudio] = useState<StudioDoc | null>(null);

  const [activeView, setActiveView] = useState<AppView>('dashboard');

  const [bookingFormOpen, setBookingFormOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState<BookingItem | null>(null);
  const [preselectedDate, setPreselectedDate] = useState<string | undefined>(undefined);
  const [preselectedClientId, setPreselectedClientId] = useState<string | undefined>(undefined);

  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [statementRequest, setStatementRequest] = useState<{
    monthKey: string;
    requestId: number;
  } | null>(null);
  const [paymentToast, setPaymentToast] = useState<{
    amount: number;
    monthKey: string;
  } | null>(null);

  useEffect(() => {
    if (!paymentToast) return;
    const timer = setTimeout(() => setPaymentToast(null), 9000);
    return () => clearTimeout(timer);
  }, [paymentToast]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      setAuthCheck(null);
      setOwnStudioReady(false);
      setInspectedStudio(null);
      if (!firebaseUser) {
        setStudio(null);
        setPackages([]);
        setClients([]);
        setBookings([]);
        setPayments([]);
        setExpenses([]);
        setAuthorizedEmails([]);
        setAllStudios([]);
        setDataLoading(false);
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid || null;
  const userEmail = user?.email || '';
  const userEmailVerified = Boolean(user?.emailVerified);
  const userDisplayName = user?.displayName || '';

  const runAuthCheck = useCallback(async () => {
    if (!uid) return;
    setAuthChecking(true);
    try {
      const result = await checkUserAuthorization(userEmail, userEmailVerified);
      setAuthCheck(result);
    } catch (err) {
      setSyncError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setAuthChecking(false);
    }
  }, [uid, userEmail, userEmailVerified]);

  useEffect(() => {
    if (!authReady || !uid) return;
    void runAuthCheck();
  }, [authReady, uid, runAuthCheck]);

  // Inicializa o estúdio próprio do usuário autorizado
  useEffect(() => {
    if (!authReady || !uid || !authCheck?.authorized) return;
    const currentUid = uid;
    let cancelled = false;
    async function initOwnStudio() {
      try {
        await ensureStudioAndSeedIfFirstTime(currentUid, userEmail, userDisplayName);
        if (!cancelled) setOwnStudioReady(true);
      } catch (err) {
        if (!cancelled) {
          setSyncError(err instanceof Error ? err : new Error(String(err)));
          setDataLoading(false);
        }
      }
    }
    void initOwnStudio();
    return () => {
      cancelled = true;
    };
  }, [authReady, uid, authCheck?.authorized, userEmail, userDisplayName]);

  // Assinaturas administrativas (apenas para Admin)
  useEffect(() => {
    if (!authReady || !uid || !authCheck?.authorized || !authCheck.isAdmin) return;
    let cancelled = false;

    const catchErr = (err: unknown, op: OperationType, path: string) => {
      try {
        handleFirestoreError(err, op, path);
      } catch (thrown) {
        if (!cancelled) {
          setSyncError(thrown instanceof Error ? thrown : new Error(String(thrown)));
        }
      }
    };

    const unsubEmails = onSnapshot(
      query(collection(db, 'authorizedEmails'), limit(300)),
      (snap) => {
        setAuthorizedEmails(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AuthorizedEmailItem, 'id'>),
          })),
        );
      },
      (err) => catchErr(err, OperationType.LIST, 'authorizedEmails'),
    );

    const unsubStudios = onSnapshot(
      query(collection(db, 'studios'), limit(200)),
      (snap) => {
        setAllStudios(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<StudioDoc, 'id'>),
          })),
        );
      },
      (err) => catchErr(err, OperationType.LIST, 'studios'),
    );

    return () => {
      cancelled = true;
      unsubEmails();
      unsubStudios();
    };
  }, [authReady, uid, authCheck?.authorized, authCheck?.isAdmin]);

  // Assinatura do estúdio ativo (próprio ou em modo visualização Admin)
  const targetStudioId = inspectedStudio ? inspectedStudio.id : uid;
  const isInspectingOther = Boolean(inspectedStudio && uid && inspectedStudio.id !== uid);

  useEffect(() => {
    if (!authReady || !uid || !authCheck?.authorized || !ownStudioReady || !targetStudioId) return;
    const activeStudioId = targetStudioId;
    let cancelled = false;
    setDataLoading(true);

    const catchErr = (err: unknown, op: OperationType, path: string) => {
      try {
        handleFirestoreError(err, op, path);
      } catch (thrown) {
        if (!cancelled) {
          setSyncError(thrown instanceof Error ? thrown : new Error(String(thrown)));
        }
      }
    };

    const unsubscribers = [
      onSnapshot(
        doc(db, 'studios', activeStudioId),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data();
            setStudio({
              id: snap.id,
              ownerId: d.ownerId,
              ownerEmail: d.ownerEmail,
              ownerName: d.ownerName,
              name: d.name || 'LA FILMS',
              sampleSeeded: Boolean(d.sampleSeeded),
            });
          }
        },
        (err) => catchErr(err, OperationType.GET, `studios/${activeStudioId}`),
      ),
      onSnapshot(
        query(
          collection(db, 'studios', activeStudioId, 'packages'),
          where('ownerId', '==', activeStudioId),
          limit(200),
        ),
        (snap) => {
          setPackages(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PackageItem, 'id'>) })),
          );
        },
        (err) => catchErr(err, OperationType.LIST, `studios/${activeStudioId}/packages`),
      ),
      onSnapshot(
        query(
          collection(db, 'studios', activeStudioId, 'clients'),
          where('ownerId', '==', activeStudioId),
          limit(250),
        ),
        (snap) => {
          setClients(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ClientItem, 'id'>) })),
          );
        },
        (err) => catchErr(err, OperationType.LIST, `studios/${activeStudioId}/clients`),
      ),
      onSnapshot(
        query(
          collection(db, 'studios', activeStudioId, 'bookings'),
          where('ownerId', '==', activeStudioId),
          limit(300),
        ),
        (snap) => {
          setBookings(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BookingItem, 'id'>) })),
          );
          setDataLoading(false);
        },
        (err) => catchErr(err, OperationType.LIST, `studios/${activeStudioId}/bookings`),
      ),
      onSnapshot(
        query(
          collection(db, 'studios', activeStudioId, 'payments'),
          where('ownerId', '==', activeStudioId),
          limit(400),
        ),
        (snap) => {
          setPayments(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) })),
          );
        },
        (err) => catchErr(err, OperationType.LIST, `studios/${activeStudioId}/payments`),
      ),
      onSnapshot(
        query(
          collection(db, 'studios', activeStudioId, 'expenses'),
          where('ownerId', '==', activeStudioId),
          limit(250),
        ),
        (snap) => {
          setExpenses(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ExpenseItem, 'id'>) })),
          );
        },
        (err) => catchErr(err, OperationType.LIST, `studios/${activeStudioId}/expenses`),
      ),
    ];

    return () => {
      cancelled = true;
      unsubscribers.forEach((u) => u());
    };
  }, [authReady, uid, authCheck?.authorized, ownStudioReady, targetStudioId]);

  if (syncError) {
    throw syncError;
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F7F8] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#0D3B46]" />
      </div>
    );
  }

  if (!user || !uid) {
    return <LoginScreen />;
  }

  if (authChecking || !authCheck) {
    return (
      <div className="min-h-screen bg-[#F6F7F8] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#0D3B46]" />
      </div>
    );
  }

  if (!authCheck.authorized) {
    return (
      <UnauthorizedScreen
        email={userEmail || 'Conta sem e-mail'}
        reason={authCheck.reason}
        onRetry={() => void runAuthCheck()}
      />
    );
  }

  const isAdmin = authCheck.isAdmin;
  const navItems = isAdmin
    ? [
        ...BASE_NAV_ITEMS,
        { id: 'admin' as AppView, label: 'Administração', shortLabel: 'Admin', icon: ShieldCheck },
      ]
    : BASE_NAV_ITEMS;

  const activeBookingDetail = selectedBookingId
    ? bookings.find((b) => b.id === selectedBookingId) || null
    : null;

  const currentNav = navItems.find((n) => n.id === activeView) || navItems[0];

  function openNewBooking(options?: { date?: string; clientId?: string }) {
    if (isInspectingOther) return;
    setEditingBooking(null);
    setPreselectedDate(options?.date);
    setPreselectedClientId(options?.clientId);
    setBookingFormOpen(true);
  }

  function openEditBooking(booking: BookingItem) {
    if (isInspectingOther) return;
    setSelectedBookingId(null);
    setEditingBooking(booking);
    setPreselectedDate(undefined);
    setPreselectedClientId(undefined);
    setBookingFormOpen(true);
  }

  function handleInspectStudio(target: StudioDoc) {
    setSelectedBookingId(null);
    setBookingFormOpen(false);
    setSettingsOpen(false);
    setInspectedStudio(target);
    setActiveView('dashboard');
  }

  function handleExitInspection() {
    setSelectedBookingId(null);
    setInspectedStudio(null);
    setActiveView('admin');
  }

  function openMonthStatement(monthKey: string) {
    setSelectedBookingId(null);
    setBookingFormOpen(false);
    setPaymentToast(null);
    setStatementRequest({ monthKey, requestId: Date.now() });
    setActiveView('finance');
  }

  const effectiveStudioId = targetStudioId || uid;

  return (
    <div className="min-h-screen bg-[#F6F7F8] flex flex-col lg:flex-row">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0D3B46] text-white select-none">
        <div className="px-5 py-5 border-b border-white/12 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl overflow-hidden border border-white/20 bg-[#0A313B] p-1.5 shrink-0 flex items-center justify-center">
            <img
              src="/assets/aistudio/image_687bdcc1.png"
              alt="LA FILMS"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="font-display-serif text-xl font-semibold tracking-wide truncate leading-tight">
              {studio?.name || 'LA FILMS'}
            </div>
            <div className="text-[11px] text-white/65 truncate">
              {isInspectingOther ? 'Modo Visualização' : 'Gestão de Estúdio'}
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Menu principal">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white/15 text-white'
                    : 'text-white/75 hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/12 space-y-1">
          {!isInspectingOther && (
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="w-full flex items-center gap-3 px-3.5 py-2 rounded-lg text-xs font-medium text-white/80 hover:bg-white/8 hover:text-white transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4 shrink-0" />
              <span>Dados e Configurações</span>
            </button>
          )}

          <div className="px-3.5 py-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-medium text-white truncate">
                {user.displayName || (isAdmin ? 'Administrador' : 'Usuário')}
              </div>
              <div className="text-[11px] text-white/60 truncate">{user.email}</div>
            </div>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="p-1.5 rounded-md text-white/70 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
              title="Sair da conta"
              aria-label="Sair da conta"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Top Bar Mobile */}
      <header className="lg:hidden sticky top-0 z-30 h-14 bg-[#0D3B46] text-white px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg overflow-hidden border border-white/20 bg-[#0A313B] p-1 shrink-0 flex items-center justify-center">
            <img
              src="/assets/aistudio/image_687bdcc1.png"
              alt="LA FILMS"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
          <span className="font-display-serif text-lg font-semibold truncate">
            {studio?.name || 'LA FILMS'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isInspectingOther && activeView !== 'admin' && (
            <button
              type="button"
              onClick={() => openNewBooking()}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white text-[#0D3B46] rounded-lg whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Agendar</span>
            </button>
          )}
          {!isInspectingOther && (
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="p-2 text-white/80 hover:text-white cursor-pointer"
              aria-label="Configurações"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="p-2 text-white/80 hover:text-white cursor-pointer"
            aria-label="Sair"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 pb-20 lg:pb-8">
        {/* Desktop Header */}
        <header className="hidden lg:flex items-center justify-between gap-8 px-8 py-4 bg-white border-b border-neutral-200">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-neutral-400">{studio?.name || 'LA FILMS'}</span>
            <span className="text-neutral-300">/</span>
            <h1 className="font-semibold text-neutral-900 text-base">{currentNav.label}</h1>
          </div>

          {!isInspectingOther && activeView !== 'admin' && (
            <button
              type="button"
              onClick={() => openNewBooking()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0D3B46] rounded-lg hover:bg-[#092A32] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Novo Agendamento</span>
            </button>
          )}
        </header>

        {/* Faixa de Inspeção Admin (Somente Leitura) */}
        {isInspectingOther && inspectedStudio && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-amber-900">
              <Eye className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                Visualizando painel individual de{' '}
                <strong>
                  {inspectedStudio.ownerName || inspectedStudio.ownerEmail || inspectedStudio.name}
                </strong>
                {inspectedStudio.ownerEmail ? ` (${inspectedStudio.ownerEmail})` : ''} · Somente
                leitura
              </span>
            </div>
            <button
              type="button"
              onClick={handleExitInspection}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-950 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar para Administração</span>
            </button>
          </div>
        )}

        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7 max-w-7xl w-full mx-auto">
          <div className="lg:hidden mb-4">
            <h1 className="text-lg font-semibold text-neutral-900">{currentNav.label}</h1>
          </div>

          {activeView === 'admin' && isAdmin ? (
            <AdminView
              adminEmail={userEmail}
              adminUid={uid}
              authorizedEmails={authorizedEmails}
              allStudios={allStudios}
              inspectedStudioId={inspectedStudio?.id || null}
              onInspectStudio={handleInspectStudio}
            />
          ) : dataLoading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-28 bg-white border border-neutral-200 rounded-xl animate-pulse"
                  />
                ))}
              </div>
              <div className="h-64 bg-white border border-neutral-200 rounded-xl animate-pulse" />
            </div>
          ) : (
            <>
              {activeView === 'dashboard' && (
                <DashboardView
                  uid={effectiveStudioId}
                  bookings={bookings}
                  payments={payments}
                  readOnly={isInspectingOther}
                  onOpenNewBooking={() => openNewBooking()}
                  onSelectBooking={(b) => setSelectedBookingId(b.id)}
                  onNavigate={setActiveView}
                />
              )}

              {activeView === 'agenda' && (
                <AgendaView
                  bookings={bookings}
                  packages={packages}
                  readOnly={isInspectingOther}
                  onSelectBooking={(b) => setSelectedBookingId(b.id)}
                  onOpenNewBooking={(date) => openNewBooking({ date })}
                />
              )}

              {activeView === 'packages' && (
                <PackagesView
                  uid={effectiveStudioId}
                  packages={packages}
                  readOnly={isInspectingOther}
                />
              )}

              {activeView === 'finance' && (
                <FinanceView
                  uid={effectiveStudioId}
                  bookings={bookings}
                  payments={payments}
                  expenses={expenses}
                  readOnly={isInspectingOther}
                  statementRequest={statementRequest}
                  onSelectBooking={(b) => setSelectedBookingId(b.id)}
                />
              )}

              {activeView === 'clients' && (
                <ClientsView
                  uid={effectiveStudioId}
                  clients={clients}
                  bookings={bookings}
                  readOnly={isInspectingOther}
                  onSelectBooking={(b) => setSelectedBookingId(b.id)}
                  onNewBookingForClient={(clientId) => openNewBooking({ clientId })}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Bottom Navigation Mobile (compacta <= 56px) */}
      <nav
        className={`lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white border-t border-neutral-200 grid ${
          isAdmin ? 'grid-cols-6' : 'grid-cols-5'
        }`}
        aria-label="Navegação rápida"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                active ? 'text-[#0D3B46]' : 'text-neutral-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-full px-1">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Modais */}
      {bookingFormOpen && !isInspectingOther && (
        <BookingFormModal
          uid={uid}
          packages={packages}
          clients={clients}
          editingBooking={editingBooking}
          preselectedDate={preselectedDate}
          preselectedClientId={preselectedClientId}
          onClose={() => setBookingFormOpen(false)}
          onSaved={(savedId, initialPayment) => {
            if (editingBooking) {
              setSelectedBookingId(savedId);
            } else if (initialPayment && initialPayment.amount > 0) {
              setPaymentToast(initialPayment);
            }
          }}
        />
      )}

      {activeBookingDetail && (
        <BookingDetailsModal
          uid={effectiveStudioId}
          booking={activeBookingDetail}
          payments={payments}
          readOnly={isInspectingOther}
          onClose={() => setSelectedBookingId(null)}
          onEdit={openEditBooking}
          onViewMonthStatement={openMonthStatement}
        />
      )}

      {settingsOpen && studio && !isInspectingOther && (
        <SettingsModal uid={uid} studio={studio} onClose={() => setSettingsOpen(false)} />
      )}

      {paymentToast && (
        <div
          role="status"
          className="fixed bottom-18 lg:bottom-6 right-4 left-4 sm:left-auto sm:max-w-md z-40 bg-white border border-emerald-200 rounded-xl shadow-lg p-3.5 flex items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <div className="text-xs text-neutral-800">
              <div className="font-semibold text-neutral-900">
                Pagamento de {formatCurrency(paymentToast.amount)} registrado
              </div>
              <div className="text-neutral-500 mt-0.5">
                Lançado no mês de {formatMonthYearLabel(paymentToast.monthKey)}.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => openMonthStatement(paymentToast.monthKey)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0D3B46] rounded-lg hover:bg-[#092A32] cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Ver extrato do mês</span>
            </button>
            <button
              type="button"
              onClick={() => setPaymentToast(null)}
              className="p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              aria-label="Fechar notificação"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudioWorkspace />
    </ErrorBoundary>
  );
}
