import { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  List,
  Plus,
  Search,
  Columns3,
  X,
} from 'lucide-react';
import {
  BookingItem,
  DELIVERY_STATUSES,
  PACKAGE_CATEGORIES,
  PackageItem,
  PAYMENT_STATUSES,
} from '../types';
import {
  addDaysISO,
  formatCurrency,
  formatDateBR,
  formatMonthYearLabel,
  formatShortDateBR,
  getCurrentMonthKey,
  getTodayISO,
} from '../utils/formatters';
import { DeliveryStatusBadge, PaymentStatusBadge } from './StatusText';

interface AgendaViewProps {
  bookings: BookingItem[];
  packages: PackageItem[];
  readOnly?: boolean;
  onSelectBooking: (booking: BookingItem) => void;
  onOpenNewBooking: (preselectedDate?: string) => void;
}

type AgendaMode = 'lista' | 'mensal' | 'semanal';

const WEEKDAYS_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function getMonthGridDays(monthKey: string): { date: string; inMonth: boolean }[] {
  const [y, m] = monthKey.split('-').map(Number);
  const firstDay = new Date(y, m - 1, 1);
  const startDow = firstDay.getDay();
  const daysInMonth = new Date(y, m, 0).getDate();

  const cells: { date: string; inMonth: boolean }[] = [];
  for (let i = -startDow + 1; i <= daysInMonth; i++) {
    const d = new Date(y, m - 1, i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate(),
    ).padStart(2, '0')}`;
    cells.push({
      date: iso,
      inMonth: d.getMonth() === m - 1,
    });
  }
  while (cells.length % 7 !== 0) {
    const last = cells[cells.length - 1].date;
    cells.push({ date: addDaysISO(last, 1), inMonth: false });
  }
  return cells;
}

function getWeekStartISO(anchorDate: string): string {
  const [y, m, d] = anchorDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const dow = dt.getDay();
  return addDaysISO(anchorDate, -dow);
}

function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function AgendaView({
  bookings,
  packages,
  readOnly = false,
  onSelectBooking,
  onOpenNewBooking,
}: AgendaViewProps) {
  const [mode, setMode] = useState<AgendaMode>('lista');
  const [searchQuery, setSearchQuery] = useState('');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [packageFilter, setPackageFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [deliveryFilter, setDeliveryFilter] = useState<string>('all');

  const [calendarMonth, setCalendarMonth] = useState<string>(getCurrentMonthKey());
  const [weekAnchor, setWeekAnchor] = useState<string>(getTodayISO());

  const todayISO = getTodayISO();

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings
      .filter((b) => {
        if (q) {
          const hay = `${b.clientName} ${b.clientPhone} ${b.packageName} ${b.location} ${b.notes}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (monthFilter !== 'all' && !b.date.startsWith(monthFilter)) return false;
        if (categoryFilter !== 'all' && b.category !== categoryFilter) return false;
        if (packageFilter !== 'all') {
          if (packageFilter === 'custom' && !b.isCustomPackage) return false;
          if (packageFilter !== 'custom' && b.packageId !== packageFilter) return false;
        }
        if (paymentFilter !== 'all' && b.paymentStatus !== paymentFilter) return false;
        if (deliveryFilter !== 'all' && b.deliveryStatus !== deliveryFilter) return false;
        return true;
      })
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  }, [
    bookings,
    searchQuery,
    monthFilter,
    categoryFilter,
    packageFilter,
    paymentFilter,
    deliveryFilter,
  ]);

  const bookingsByDate = useMemo(() => {
    const map = new Map<string, BookingItem[]>();
    for (const b of filteredBookings) {
      const list = map.get(b.date) || [];
      list.push(b);
      map.set(b.date, list);
    }
    return map;
  }, [filteredBookings]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    monthFilter !== 'all' ||
    categoryFilter !== 'all' ||
    packageFilter !== 'all' ||
    paymentFilter !== 'all' ||
    deliveryFilter !== 'all';

  function resetFilters() {
    setSearchQuery('');
    setMonthFilter('all');
    setCategoryFilter('all');
    setPackageFilter('all');
    setPaymentFilter('all');
    setDeliveryFilter('all');
  }

  const monthCells = useMemo(() => getMonthGridDays(calendarMonth), [calendarMonth]);
  const weekDays = useMemo(() => {
    const start = getWeekStartISO(weekAnchor);
    return Array.from({ length: 7 }, (_, i) => addDaysISO(start, i));
  }, [weekAnchor]);

  return (
    <div className="space-y-5">
      {/* Controles de Visualização + Novo Agendamento */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="inline-flex p-1 bg-neutral-200/70 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setMode('lista')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'lista'
                ? 'bg-white text-neutral-900 shadow-xs'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Lista</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('mensal')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'mensal'
                ? 'bg-white text-neutral-900 shadow-xs'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Calendário Mensal</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('semanal')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'semanal'
                ? 'bg-white text-neutral-900 shadow-xs'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <Columns3 className="w-3.5 h-3.5" />
            <span>Semanal</span>
          </button>
        </div>

        {!readOnly && (
          <button
            type="button"
            onClick={() => onOpenNewBooking()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0D3B46] rounded-lg hover:bg-[#092A32] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Agendamento</span>
          </button>
        )}
      </div>

      {/* Busca e Filtros */}
      <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar cliente, pacote, local..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
            />
          </div>

          <div className="md:col-span-2">
            <input
              type="month"
              value={monthFilter === 'all' ? '' : monthFilter}
              onChange={(e) => setMonthFilter(e.target.value || 'all')}
              aria-label="Filtrar por mês"
              className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filtrar por categoria"
              className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
            >
              <option value="all">Todos serviços</option>
              {PACKAGE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              aria-label="Filtrar por pagamento"
              className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
            >
              <option value="all">Pagamento: todos</option>
              {PAYMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={deliveryFilter}
              onChange={(e) => setDeliveryFilter(e.target.value)}
              aria-label="Filtrar por entrega"
              className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
            >
              <option value="all">Entrega: todas</option>
              {DELIVERY_STATUSES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={packageFilter}
              onChange={(e) => setPackageFilter(e.target.value)}
              aria-label="Filtrar por pacote"
              className="px-2.5 py-1 text-xs bg-neutral-50 border border-neutral-200 rounded-md text-neutral-700 focus:outline-none focus:border-[#0D3B46]"
            >
              <option value="all">Todos os pacotes</option>
              {packages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
              <option value="custom">Pacote Personalizado</option>
            </select>
            <span>
              {filteredBookings.length}{' '}
              {filteredBookings.length === 1 ? 'agendamento encontrado' : 'agendamentos encontrados'}
            </span>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0D3B46] hover:underline cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Limpar filtros</span>
            </button>
          )}
        </div>
      </div>

      {/* MODO LISTA */}
      {mode === 'lista' && (
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          {filteredBookings.length === 0 ? (
            <div className="p-10 text-center">
              <Calendar className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
              <p className="text-sm font-medium text-neutral-800">
                Nenhum agendamento encontrado
              </p>
              <p className="text-xs text-neutral-500 mt-1 mb-4">
                Ajuste os filtros acima ou crie um novo agendamento para a agenda.
              </p>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => onOpenNewBooking()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0D3B46] rounded-lg hover:bg-[#092A32] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Novo Agendamento</span>
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Tabela Desktop */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-200 bg-neutral-50/70 text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
                      <th className="py-3 px-4">Data / Hora</th>
                      <th className="py-3 px-4">Cliente</th>
                      <th className="py-3 px-4">Pacote & Local</th>
                      <th className="py-3 px-4 text-right">Acordado</th>
                      <th className="py-3 px-4 text-right">Pago</th>
                      <th className="py-3 px-4 text-right">Restante</th>
                      <th className="py-3 px-4">Pagamento</th>
                      <th className="py-3 px-4">Mídias</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 text-sm">
                    {filteredBookings.map((b) => (
                      <tr
                        key={b.id}
                        onClick={() => onSelectBooking(b)}
                        className="hover:bg-neutral-50 cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-4 whitespace-nowrap font-mono-tabular text-xs">
                          <div className="font-medium text-neutral-900">{formatDateBR(b.date)}</div>
                          <div className="text-neutral-500">{b.time}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-neutral-900">{b.clientName}</div>
                          <div className="text-xs text-neutral-500">{b.clientPhone}</div>
                        </td>
                        <td className="py-3 px-4 max-w-xs">
                          <div className="text-neutral-900 truncate">{b.packageName}</div>
                          <div className="text-xs text-neutral-500 truncate">
                            {b.category} · {b.location}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular text-neutral-800 whitespace-nowrap">
                          {formatCurrency(b.totalAmount)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular text-emerald-700 whitespace-nowrap">
                          {formatCurrency(b.paidAmount)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular font-medium whitespace-nowrap">
                          <span
                            className={b.remainingAmount > 0 ? 'text-rose-700' : 'text-neutral-400'}
                          >
                            {formatCurrency(b.remainingAmount)}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <PaymentStatusBadge status={b.paymentStatus} />
                        </td>
                        <td className="py-3 px-4">
                          <DeliveryStatusBadge status={b.deliveryStatus} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Lista Mobile */}
              <div className="md:hidden divide-y divide-neutral-200">
                {filteredBookings.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onSelectBooking(b)}
                    className="w-full text-left p-4 hover:bg-neutral-50 active:bg-neutral-100 transition-colors cursor-pointer space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-mono-tabular text-neutral-500">
                          {formatDateBR(b.date)} · {b.time} · {b.category}
                        </div>
                        <div className="text-sm font-semibold text-neutral-900 mt-0.5">
                          {b.clientName}
                        </div>
                      </div>
                      <PaymentStatusBadge status={b.paymentStatus} />
                    </div>
                    <div className="text-xs text-neutral-600 truncate">
                      {b.packageName} — {b.location}
                    </div>
                    <div className="flex items-center justify-between pt-1 text-xs">
                      <DeliveryStatusBadge status={b.deliveryStatus} />
                      <div className="font-mono-tabular">
                        <span className="text-neutral-500">Falta: </span>
                        <span
                          className={`font-semibold ${
                            b.remainingAmount > 0 ? 'text-rose-700' : 'text-neutral-800'
                          }`}
                        >
                          {formatCurrency(b.remainingAmount)}
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* MODO CALENDÁRIO MENSAL */}
      {mode === 'mensal' && (
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCalendarMonth((m) => shiftMonthKey(m, -1))}
                className="p-1.5 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50 cursor-pointer"
                aria-label="Mês anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <h3 className="text-sm sm:text-base font-semibold text-neutral-900 min-w-[140px] text-center">
                {formatMonthYearLabel(calendarMonth)}
              </h3>
              <button
                type="button"
                onClick={() => setCalendarMonth((m) => shiftMonthKey(m, 1))}
                className="p-1.5 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50 cursor-pointer"
                aria-label="Próximo mês"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setCalendarMonth(getCurrentMonthKey())}
              className="px-3 py-1.5 text-xs font-medium text-neutral-700 border border-neutral-200 rounded-lg hover:bg-neutral-50 cursor-pointer"
            >
              Hoje
            </button>
          </div>

          <div className="grid grid-cols-7 border-b border-neutral-200 bg-neutral-50 text-[11px] font-semibold text-neutral-500 text-center py-2">
            {WEEKDAYS_PT.map((day) => (
              <div key={day}>{day}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-neutral-200">
            {monthCells.map((cell) => {
              const items = bookingsByDate.get(cell.date) || [];
              const isToday = cell.date === todayISO;
              const dayNum = Number(cell.date.slice(8, 10));
              return (
                <div
                  key={cell.date}
                  className={`min-h-[96px] sm:min-h-[120px] p-1.5 sm:p-2 flex flex-col ${
                    cell.inMonth ? 'bg-white' : 'bg-neutral-50/70 text-neutral-400'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`text-xs font-mono-tabular w-6 h-6 inline-flex items-center justify-center rounded-full ${
                        isToday
                          ? 'bg-[#0D3B46] text-white font-semibold'
                          : cell.inMonth
                            ? 'text-neutral-700 font-medium'
                            : 'text-neutral-400'
                      }`}
                    >
                      {dayNum}
                    </span>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => onOpenNewBooking(cell.date)}
                        className="p-0.5 text-neutral-300 hover:text-[#0D3B46] rounded cursor-pointer"
                        title={`Agendar em ${formatDateBR(cell.date)}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="space-y-1 overflow-y-auto">
                    {items.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => onSelectBooking(b)}
                        className="w-full text-left px-1.5 py-1 rounded bg-[#0D3B46]/8 hover:bg-[#0D3B46]/15 border border-[#0D3B46]/15 text-[11px] leading-tight cursor-pointer transition-colors"
                      >
                        <div className="font-medium text-[#0D3B46] truncate">
                          <span className="font-mono-tabular">{b.time}</span> {b.clientName}
                        </div>
                        <div className="text-[10px] text-neutral-600 truncate hidden sm:block">
                          {b.category}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MODO CALENDÁRIO SEMANAL */}
      {mode === 'semanal' && (
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWeekAnchor((d) => addDaysISO(d, -7))}
                className="p-1.5 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50 cursor-pointer"
                aria-label="Semana anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <h3 className="text-sm sm:text-base font-semibold text-neutral-900 font-mono-tabular">
                {formatShortDateBR(weekDays[0])} — {formatShortDateBR(weekDays[6])}
              </h3>
              <button
                type="button"
                onClick={() => setWeekAnchor((d) => addDaysISO(d, 7))}
                className="p-1.5 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50 cursor-pointer"
                aria-label="Próxima semana"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setWeekAnchor(getTodayISO())}
              className="px-3 py-1.5 text-xs font-medium text-neutral-700 border border-neutral-200 rounded-lg hover:bg-neutral-50 cursor-pointer"
            >
              Semana atual
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200">
            {weekDays.map((dayISO, idx) => {
              const items = bookingsByDate.get(dayISO) || [];
              const isToday = dayISO === todayISO;
              return (
                <div key={dayISO} className="min-h-[160px] sm:min-h-[320px] p-3 flex flex-col">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-neutral-100">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-medium text-neutral-500">
                        {WEEKDAYS_PT[idx]}
                      </span>
                      <span
                        className={`text-xs font-mono-tabular px-1.5 py-0.5 rounded ${
                          isToday
                            ? 'bg-[#0D3B46] text-white font-semibold'
                            : 'text-neutral-800 font-semibold'
                        }`}
                      >
                        {formatShortDateBR(dayISO)}
                      </span>
                    </div>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => onOpenNewBooking(dayISO)}
                        className="p-1 text-neutral-400 hover:text-[#0D3B46] cursor-pointer"
                        title={`Agendar em ${formatDateBR(dayISO)}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {items.length === 0 ? (
                    <span className="text-xs text-neutral-400 mt-2">Livre</span>
                  ) : (
                    <div className="space-y-2">
                      {items.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => onSelectBooking(b)}
                          className="w-full text-left p-2.5 rounded-lg border border-neutral-200 hover:border-[#0D3B46] bg-neutral-50/60 hover:bg-white transition-colors cursor-pointer space-y-1"
                        >
                          <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#0D3B46] font-semibold">
                            <span>{b.time}</span>
                            <span>{b.category}</span>
                          </div>
                          <div className="text-xs font-semibold text-neutral-900 truncate">
                            {b.clientName}
                          </div>
                          <div className="text-[11px] text-neutral-600 truncate">
                            {b.packageName}
                          </div>
                          <div className="pt-1">
                            <PaymentStatusBadge status={b.paymentStatus} />
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
