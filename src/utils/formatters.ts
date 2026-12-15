import type { BookingItem, PaymentStatus } from '../types';

export function formatCurrency(value: number): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(safeValue);
}

export function formatDateBR(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '—';
  const [year, month, day] = dateStr.split('-');
  return `${day}/${month}/${year}`;
}

export function formatShortDateBR(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '—';
  const [, month, day] = dateStr.split('-');
  return `${day}/${month}`;
}

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const SHORT_MONTH_NAMES = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export function formatMonthYearLabel(monthKey: string): string {
  if (monthKey === 'all') return 'Todos os meses';
  const [yearStr, monthStr] = monthKey.split('-');
  const monthIdx = Number(monthStr) - 1;
  if (!yearStr || monthIdx < 0 || monthIdx > 11) return monthKey;
  return `${MONTH_NAMES[monthIdx]} ${yearStr}`;
}

export function formatShortMonthYear(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const monthIdx = Number(monthStr) - 1;
  if (!yearStr || monthIdx < 0 || monthIdx > 11) return monthKey;
  return `${SHORT_MONTH_NAMES[monthIdx]}/${yearStr.slice(2)}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey(): string {
  return getTodayISO().slice(0, 7);
}

export function addDaysISO(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function computePaymentStatus(totalAmount: number, paidAmount: number): PaymentStatus {
  const safeTotal = Math.max(0, Number(totalAmount) || 0);
  const safePaid = Math.max(0, Number(paidAmount) || 0);
  if (safeTotal === 0) return safePaid > 0 ? 'Pago' : 'Pendente';
  if (safePaid >= safeTotal - 0.01) return 'Pago';
  if (safePaid > 0) return 'Entrada Paga';
  return 'Pendente';
}

export function buildWhatsAppUrl(phone: string, text?: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return null;
  const normalized = digits.startsWith('55') ? digits : `55${digits}`;
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${normalized}${query}`;
}

export function buildBookingShareMessage(booking: BookingItem): string {
  return [
    `*LA FILMS — Resumo do Atendimento*`,
    `Cliente: ${booking.clientName}`,
    `Serviço: ${booking.packageName} (${booking.category})`,
    `Data: ${formatDateBR(booking.date)} às ${booking.time}`,
    `Local: ${booking.location}`,
    `Valor total: ${formatCurrency(booking.totalAmount)}`,
    `Pago até o momento: ${formatCurrency(booking.paidAmount)}`,
    `Saldo restante: ${formatCurrency(booking.remainingAmount)}`,
    `Entrega das mídias: ${booking.deliveryStatus}`,
  ].join('\n');
}

export function generateSafeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '');
  const randomPart =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 12);
  return `${cleanPrefix}_${Date.now().toString(36)}_${randomPart}`;
}

export function sanitizeStr(val: string, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}
