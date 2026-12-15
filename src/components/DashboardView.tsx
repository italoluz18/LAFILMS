import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Film,
  Plus,
} from 'lucide-react';
import { updateBookingDeliveryStatus } from '../services/studioService';
import type { AppView, BookingItem, DeliveryStatus, PaymentRecord } from '../types';
import {
  formatCurrency,
  formatDateBR,
  formatMonthYearLabel,
  formatShortMonthYear,
  getCurrentMonthKey,
  getTodayISO,
} from '../utils/formatters';
import { DeliveryStatusBadge, PaymentStatusBadge } from './StatusText';

interface DashboardViewProps {
  uid: string;
  bookings: BookingItem[];
  payments: PaymentRecord[];
  readOnly?: boolean;
  onOpenNewBooking: () => void;
  onSelectBooking: (booking: BookingItem) => void;
  onNavigate: (view: AppView) => void;
}

function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function DashboardView({
  uid,
  bookings,
  payments,
  readOnly = false,
  onOpenNewBooking,
  onSelectBooking,
  onNavigate,
}: DashboardViewProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey());
  const todayISO = getTodayISO();

  const monthPaymentsTotal = useMemo(() => {
    return payments
      .filter((p) => p.date.startsWith(selectedMonth))
      .reduce((acc, p) => acc + p.amount, 0);
  }, [payments, selectedMonth]);

  const monthBookings = useMemo(
    () => bookings.filter((b) => b.date.startsWith(selectedMonth)),
    [bookings, selectedMonth],
  );

  const monthContractedTotal = useMemo(
    () => monthBookings.reduce((acc, b) => acc + b.totalAmount, 0),
    [monthBookings],
  );

  const totalReceivable = useMemo(
    () => bookings.reduce((acc, b) => acc + Math.max(0, b.remainingAmount), 0),
    [bookings],
  );

  const pendingReceivableCount = useMemo(
    () => bookings.filter((b) => b.remainingAmount > 0).length,
    [bookings],
  );

  const upcomingBookings = useMemo(
    () =>
      bookings
        .filter((b) => b.date >= todayISO)
        .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)),
    [bookings, todayISO],
  );

  const pendingDeliveries = useMemo(
    () =>
      bookings
        .filter((b) => b.deliveryStatus !== 'Entregue')
        .sort((a, b) => a.date.localeCompare(b.date)),
    [bookings],
  );

  // Histórico mensal (últimos 6 meses terminando no mês selecionado)
  const monthlyHistory = useMemo(() => {
    const months: {
      key: string;
      label: string;
      received: number;
      contracted: number;
    }[] = [];
    for (let i = -5; i <= 0; i++) {
      const key = shiftMonthKey(selectedMonth, i);
      const received = payments
        .filter((p) => p.date.startsWith(key))
        .reduce((acc, p) => acc + p.amount, 0);
      const contracted = bookings
        .filter((b) => b.date.startsWith(key))
        .reduce((acc, b) => acc + b.totalAmount, 0);
      months.push({
        key,
        label: formatShortMonthYear(key),
        received,
        contracted,
      });
    }
    return months;
  }, [selectedMonth, payments, bookings]);

  const maxChartVal = useMemo(() => {
    const max = Math.max(
      1000,
      ...monthlyHistory.map((m) => Math.max(m.received, m.contracted)),
    );
    return max;
  }, [monthlyHistory]);

  async function advanceDelivery(booking: BookingItem) {
    const next: DeliveryStatus =
      booking.deliveryStatus === 'A fazer' ? 'Em edição' : 'Entregue';
    await updateBookingDeliveryStatus(uid, booking.id, next);
  }

  return (
    <div className="space-y-6">
      {/* Barra de Filtro de Mês + Ação Rápida */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center bg-white border border-neutral-200 rounded-lg p-1">
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
              className="p-1.5 rounded-md text-neutral-600 hover:bg-neutral-100 cursor-pointer"
              aria-label="Mês anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
              className="px-2 py-1 text-sm font-medium text-neutral-900 bg-transparent focus:outline-none cursor-pointer"
              aria-label="Selecionar mês e ano"
            />
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
              className="p-1.5 rounded-md text-neutral-600 hover:bg-neutral-100 cursor-pointer"
              aria-label="Próximo mês"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {selectedMonth !== getCurrentMonthKey() && (
            <button
              type="button"
              onClick={() => setSelectedMonth(getCurrentMonthKey())}
              className="text-xs font-medium text-[#0D3B46] hover:underline cursor-pointer whitespace-nowrap"
            >
              Mês atual
            </button>
          )}
        </div>

        {!readOnly && (
          <button
            type="button"
            onClick={onOpenNewBooking}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0D3B46] rounded-lg hover:bg-[#092A32] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Agendamento</span>
          </button>
        )}
      </div>

      {/* 4 KPIs Principais */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">
            Faturamento em {formatMonthYearLabel(selectedMonth)}
          </div>
          <div className="text-2xl font-semibold font-mono-tabular text-neutral-900 mt-2">
            {formatCurrency(monthPaymentsTotal)}
          </div>
          <div className="text-xs text-neutral-500 mt-2 font-mono-tabular">
            Contratado no mês: {formatCurrency(monthContractedTotal)}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Total a Receber</div>
          <div className="text-2xl font-semibold font-mono-tabular text-neutral-900 mt-2">
            {formatCurrency(totalReceivable)}
          </div>
          <div className="text-xs text-neutral-500 mt-2">
            {pendingReceivableCount}{' '}
            {pendingReceivableCount === 1 ? 'atendimento com saldo aberto' : 'atendimentos com saldo aberto'}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Agendamentos Futuros</div>
          <div className="text-2xl font-semibold font-mono-tabular text-neutral-900 mt-2">
            {upcomingBookings.length}
          </div>
          <div className="text-xs text-neutral-500 mt-2">
            {upcomingBookings[0]
              ? `Próximo: ${formatDateBR(upcomingBookings[0].date)} · ${upcomingBookings[0].time}`
              : 'Nenhum evento futuro na agenda'}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Entregas Pendentes</div>
          <div className="text-2xl font-semibold font-mono-tabular text-neutral-900 mt-2">
            {pendingDeliveries.length}
          </div>
          <div className="text-xs text-neutral-500 mt-2">
            {pendingDeliveries.filter((b) => b.deliveryStatus === 'Em edição').length} em edição ·{' '}
            {pendingDeliveries.filter((b) => b.deliveryStatus === 'A fazer').length} a fazer
          </div>
        </div>
      </div>

      {/* Gráfico de Histórico Mensal + Entregas Pendentes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="text-base font-semibold text-neutral-900">
                Histórico Mensal de Faturamento
              </h3>
              <p className="text-xs text-neutral-500 mt-0.5">
                Entradas efetivamente pagas comparadas ao total contratado nos eventos do mês
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-neutral-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0D3B46] inline-block" />
                Recebido
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-neutral-300 inline-block" />
                Contratado
              </span>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-3 items-end h-48 pt-4 border-b border-neutral-200 pb-2">
            {monthlyHistory.map((item) => {
              const recPct = Math.round((item.received / maxChartVal) * 100);
              const conPct = Math.round((item.contracted / maxChartVal) * 100);
              const isSelected = item.key === selectedMonth;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSelectedMonth(item.key)}
                  className="flex flex-col items-center h-full justify-end group cursor-pointer"
                  title={`${item.label} — Recebido: ${formatCurrency(item.received)} | Contratado: ${formatCurrency(item.contracted)}`}
                >
                  <div className="w-full flex items-end justify-center gap-1.5 h-36 px-1">
                    <div
                      style={{ height: `${Math.max(4, recPct)}%` }}
                      className={`w-3.5 sm:w-5 rounded-t-sm transition-all ${
                        isSelected
                          ? 'bg-[#0D3B46]'
                          : 'bg-[#0D3B46]/75 group-hover:bg-[#0D3B46]'
                      }`}
                    />
                    <div
                      style={{ height: `${Math.max(4, conPct)}%` }}
                      className="w-3.5 sm:w-5 rounded-t-sm bg-neutral-200 group-hover:bg-neutral-300 transition-all"
                    />
                  </div>
                  <span
                    className={`mt-2 text-[11px] font-mono-tabular ${
                      isSelected ? 'font-semibold text-[#0D3B46]' : 'text-neutral-500'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-neutral-500">
            <span>Clique em um mês para filtrar os indicadores acima</span>
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="inline-flex items-center gap-1 font-medium text-[#0D3B46] hover:underline cursor-pointer"
            >
              <span>Ver relatório financeiro completo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Entregas Pendentes */}
        <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-semibold text-neutral-900">
              Entregas de Mídias Pendentes
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('agenda')}
              className="text-xs font-medium text-[#0D3B46] hover:underline cursor-pointer"
            >
              Ver agenda
            </button>
          </div>

          {pendingDeliveries.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
              <Film className="w-8 h-8 text-neutral-300 mb-2" />
              <p className="text-sm font-medium text-neutral-700">Tudo entregue</p>
              <p className="text-xs text-neutral-500 mt-1">
                Não há sessões ou eventos aguardando entrega de mídias.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {pendingDeliveries.slice(0, 5).map((b) => (
                <div
                  key={b.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onSelectBooking(b)}
                    className="min-w-0 text-left cursor-pointer group"
                  >
                    <div className="text-sm font-medium text-neutral-900 group-hover:text-[#0D3B46] truncate">
                      {b.clientName}
                    </div>
                    <div className="text-xs text-neutral-500 mt-0.5 truncate">
                      {b.packageName} · <span className="font-mono-tabular">{formatDateBR(b.date)}</span>
                    </div>
                  </button>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <DeliveryStatusBadge status={b.deliveryStatus} />
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => advanceDelivery(b)}
                        className="px-2.5 py-1 text-xs font-medium text-[#0D3B46] bg-[#0D3B46]/8 hover:bg-[#0D3B46]/15 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {b.deliveryStatus === 'A fazer' ? 'Iniciar edição' : 'Marcar entregue'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Próximos Agendamentos */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-neutral-900">Próximos Agendamentos</h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              Clique em qualquer atendimento para conferir pacote, registrar pagamentos ou atualizar entrega
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('agenda')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#0D3B46] hover:underline cursor-pointer whitespace-nowrap"
          >
            <span>Abrir agenda completa</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {upcomingBookings.length === 0 ? (
          <div className="p-8 text-center">
            <CalendarDays className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-neutral-700">
              Nenhum agendamento futuro cadastrado
            </p>
            <p className="text-xs text-neutral-500 mt-1 mb-4">
              Adicione seu próximo ensaio, casamento ou evento corporativo.
            </p>
            {!readOnly && (
              <button
                type="button"
                onClick={onOpenNewBooking}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0D3B46] rounded-lg hover:bg-[#092A32] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Criar primeiro agendamento</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50/70 text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
                  <th className="py-2.5 px-4">Data / Hora</th>
                  <th className="py-2.5 px-4">Cliente</th>
                  <th className="py-2.5 px-4">Pacote & Local</th>
                  <th className="py-2.5 px-4 text-right">Total</th>
                  <th className="py-2.5 px-4 text-right">Falta Receber</th>
                  <th className="py-2.5 px-4">Pagamento</th>
                  <th className="py-2.5 px-4">Mídias</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {upcomingBookings.slice(0, 6).map((b) => (
                  <tr
                    key={b.id}
                    onClick={() => onSelectBooking(b)}
                    className="hover:bg-neutral-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 whitespace-nowrap font-mono-tabular text-xs text-neutral-800">
                      <div className="font-medium">{formatDateBR(b.date)}</div>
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
                    <td className="py-3 px-4 text-right font-mono-tabular font-medium whitespace-nowrap">
                      <span className={b.remainingAmount > 0 ? 'text-rose-700' : 'text-neutral-500'}>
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
        )}
      </div>
    </div>
  );
}
