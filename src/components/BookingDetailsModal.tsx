import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  FileText,
  Loader2,
  MapPin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  deletePaymentAndSyncBooking,
  recordBookingPayment,
  removeBooking,
  updateBookingDeliveryStatus,
  updateBookingNotes,
} from '../services/studioService';
import {
  BookingItem,
  DELIVERY_STATUSES,
  DeliveryStatus,
  FIELD_LIMITS,
  PAYMENT_METHODS,
  PaymentMethod,
  PaymentRecord,
} from '../types';
import {
  buildBookingShareMessage,
  buildWhatsAppUrl,
  formatCurrency,
  formatDateBR,
  formatMonthYearLabel,
  getTodayISO,
} from '../utils/formatters';
import { DeliveryStatusBadge, PaymentStatusBadge } from './StatusText';

interface BookingDetailsModalProps {
  uid: string;
  booking: BookingItem;
  payments: PaymentRecord[];
  readOnly?: boolean;
  onClose: () => void;
  onEdit: (booking: BookingItem) => void;
  onViewMonthStatement?: (monthKey: string) => void;
}

export function BookingDetailsModal({
  uid,
  booking,
  payments,
  readOnly = false,
  onClose,
  onEdit,
  onViewMonthStatement,
}: BookingDetailsModalProps) {
  const bookingPayments = useMemo(
    () =>
      payments
        .filter((p) => p.bookingId === booking.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [payments, booking.id],
  );

  const [payAmount, setPayAmount] = useState<string>(
    booking.remainingAmount > 0 ? String(booking.remainingAmount) : '',
  );
  const [payDate, setPayDate] = useState<string>(getTodayISO());
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Pix');
  const [payNote, setPayNote] = useState<string>('Parcela restante');
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [confirmedPayment, setConfirmedPayment] = useState<{
    amount: number;
    date: string;
    method: PaymentMethod;
    monthKey: string;
  } | null>(null);

  const [notesDraft, setNotesDraft] = useState<string>(booking.notes);
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSavedFeedback, setNotesSavedFeedback] = useState(false);

  const [copiedSummary, setCopiedSummary] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setConfirmedPayment(null);
    setPaymentError(null);
  }, [booking.id]);

  const whatsAppUrl = buildWhatsAppUrl(
    booking.clientPhone,
    `Olá ${booking.clientName}! Tudo bem? Segue a confirmação do seu atendimento com a LA FILMS em ${formatDateBR(booking.date)} às ${booking.time}.`,
  );

  async function handleDeliveryChange(status: DeliveryStatus) {
    if (status === booking.deliveryStatus) return;
    await updateBookingDeliveryStatus(uid, booking.id, status);
  }

  async function handleAddPayment(e: React.FormEvent) {
    e.preventDefault();
    const numeric = Number(payAmount);
    if (!Number.isFinite(numeric) || numeric <= 0) return;

    setPaymentError(null);
    setSubmittingPayment(true);
    try {
      await recordBookingPayment(uid, booking, numeric, payDate, payMethod, payNote);
      const nextRemaining = Math.max(0, booking.remainingAmount - numeric);
      setPayAmount(nextRemaining > 0 ? String(nextRemaining) : '');
      setPayNote('Parcela recebida');
      setConfirmedPayment({
        amount: numeric,
        date: payDate,
        method: payMethod,
        monthKey: payDate.slice(0, 7),
      });
    } catch (err) {
      console.error(err);
      setPaymentError('Não foi possível confirmar o pagamento. Tente novamente.');
    } finally {
      setSubmittingPayment(false);
    }
  }

  async function handleSaveNotes() {
    setSavingNotes(true);
    try {
      await updateBookingNotes(uid, booking.id, notesDraft);
      setNotesSavedFeedback(true);
      setTimeout(() => setNotesSavedFeedback(false), 2000);
    } finally {
      setSavingNotes(false);
    }
  }

  async function handleCopySummary() {
    const text = buildBookingShareMessage(booking);
    await navigator.clipboard.writeText(text);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  }

  async function handleDeleteBooking() {
    setDeleting(true);
    try {
      await removeBooking(uid, booking.id, bookingPayments);
      onClose();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-neutral-950/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white w-full sm:max-w-3xl max-h-[92vh] sm:rounded-xl rounded-t-2xl border border-neutral-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-200 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
              <span>{booking.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {formatDateBR(booking.date)} às {booking.time}
              </span>
              <span aria-hidden="true">·</span>
              <PaymentStatusBadge status={booking.paymentStatus} />
            </div>
            <h2 className="text-xl font-semibold text-neutral-900 mt-1 truncate">
              {booking.clientName}
            </h2>
            <div className="flex flex-wrap items-center gap-4 mt-1.5 text-xs text-neutral-600">
              <span>{booking.clientPhone}</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-neutral-400" />
                {booking.location}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!readOnly && (
              <button
                type="button"
                onClick={() => onEdit(booking)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Editar</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800 cursor-pointer"
              aria-label="Fechar detalhes"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-6 space-y-6">
          {/* Ações Rápidas WhatsApp e Copiar */}
          <div className="flex flex-wrap items-center gap-2.5">
            {whatsAppUrl && (
              <a
                href={whatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Abrir WhatsApp do cliente</span>
              </a>
            )}
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 transition-colors cursor-pointer"
            >
              {copiedSummary ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Resumo copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar resumo para WhatsApp</span>
                </>
              )}
            </button>
          </div>

          {/* Pacote Contratado e Entrega de Mídias */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-neutral-200 rounded-lg p-4">
              <div className="text-xs text-neutral-500">Pacote contratado</div>
              <div className="text-sm font-semibold text-neutral-900 mt-1">
                {booking.packageName}
              </div>
              <p className="text-xs text-neutral-600 leading-relaxed mt-2 whitespace-pre-line">
                {booking.includedItems || 'Sem itens detalhados cadastrados.'}
              </p>
            </div>

            <div className="border border-neutral-200 rounded-lg p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-neutral-500">Entrega das mídias</span>
                  <DeliveryStatusBadge status={booking.deliveryStatus} />
                </div>
                {!readOnly && (
                  <p className="text-xs text-neutral-500 mt-1">
                    Atualize a etapa atual da pós-produção com 1 clique:
                  </p>
                )}
              </div>
              {!readOnly && (
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-neutral-100 rounded-lg mt-3">
                  {DELIVERY_STATUSES.map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => handleDeliveryChange(status)}
                      className={`px-2 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        booking.deliveryStatus === status
                          ? 'bg-[#0D3B46] text-white'
                          : 'text-neutral-600 hover:text-neutral-900'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Resumo Financeiro */}
          <div className="border border-neutral-200 rounded-lg p-4 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <span className="text-xs text-neutral-500 block">Valor base</span>
                <span className="text-sm font-mono-tabular font-medium text-neutral-800">
                  {formatCurrency(booking.basePrice)}
                </span>
                {(booking.additionAmount > 0 || booking.discountAmount > 0) && (
                  <span className="block text-[11px] text-neutral-500 font-mono-tabular mt-0.5">
                    {booking.additionAmount > 0 ? `+${formatCurrency(booking.additionAmount)} ` : ''}
                    {booking.discountAmount > 0 ? `-${formatCurrency(booking.discountAmount)}` : ''}
                  </span>
                )}
              </div>
              <div>
                <span className="text-xs text-neutral-500 block">Total acordado</span>
                <span className="text-base font-mono-tabular font-semibold text-neutral-900">
                  {formatCurrency(booking.totalAmount)}
                </span>
              </div>
              <div>
                <span className="text-xs text-neutral-500 block">Já recebido</span>
                <span className="text-base font-mono-tabular font-semibold text-emerald-700">
                  {formatCurrency(booking.paidAmount)}
                </span>
              </div>
              <div>
                <span className="text-xs text-neutral-500 block">Falta receber</span>
                <span
                  className={`text-base font-mono-tabular font-semibold ${
                    booking.remainingAmount > 0 ? 'text-rose-700' : 'text-neutral-900'
                  }`}
                >
                  {formatCurrency(booking.remainingAmount)}
                </span>
              </div>
            </div>

            {!readOnly && (
              <>
                <hr className="border-neutral-200" />
                {/* Registrar Pagamento */}
                <form onSubmit={handleAddPayment} className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-neutral-900">
                      Registrar pagamento / parcela
                    </h3>
                    {booking.remainingAmount > 0 && (
                      <button
                        type="button"
                        onClick={() => setPayAmount(String(booking.remainingAmount))}
                        className="text-xs font-medium text-[#0D3B46] hover:underline cursor-pointer"
                      >
                        Preencher saldo restante ({formatCurrency(booking.remainingAmount)})
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-3">
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        required
                        placeholder="Valor R$"
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono-tabular border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="date"
                        required
                        value={payDate}
                        onChange={(e) => setPayDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <select
                        value={payMethod}
                        onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                        className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                      >
                        {PAYMENT_METHODS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <button
                        type="submit"
                        disabled={submittingPayment || !payAmount || Number(payAmount) <= 0}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-[#0D3B46] rounded-lg hover:bg-[#092A32] disabled:opacity-50 cursor-pointer"
                      >
                        {submittingPayment ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Plus className="w-4 h-4" />
                        )}
                        <span>Lançar</span>
                      </button>
                    </div>
                    <div className="sm:col-span-12">
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.paymentNote}
                        placeholder="Observação do pagamento (ex.: 2ª parcela Pix)"
                        value={payNote}
                        onChange={(e) => setPayNote(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                      />
                    </div>
                  </div>
                  {paymentError && (
                    <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                      {paymentError}
                    </div>
                  )}
                </form>

                {confirmedPayment && (
                  <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <div className="text-xs text-emerald-950">
                        <span className="font-semibold">
                          Pagamento de {formatCurrency(confirmedPayment.amount)} confirmado!
                        </span>{' '}
                        <span className="text-emerald-800">
                          {formatDateBR(confirmedPayment.date)} · {confirmedPayment.method}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {onViewMonthStatement && (
                        <button
                          type="button"
                          onClick={() => onViewMonthStatement(confirmedPayment.monthKey)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0D3B46] rounded-lg hover:bg-[#092A32] cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>
                            Ver extrato de {formatMonthYearLabel(confirmedPayment.monthKey)}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setConfirmedPayment(null)}
                        className="p-1 text-emerald-700 hover:text-emerald-950 cursor-pointer"
                        aria-label="Fechar aviso de pagamento"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Histórico de Pagamentos deste Agendamento */}
            <div className="pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-xs font-medium text-neutral-500">
                  Pagamentos registrados ({bookingPayments.length})
                </span>
                {bookingPayments.length > 0 && onViewMonthStatement && (
                  <button
                    type="button"
                    onClick={() => onViewMonthStatement(bookingPayments[0].date.slice(0, 7))}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0D3B46] hover:underline cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Ver extrato do mês</span>
                  </button>
                )}
              </div>
              {bookingPayments.length === 0 ? (
                <p className="text-xs text-neutral-500">
                  Nenhum pagamento lançado neste atendimento ainda.
                </p>
              ) : (
                <div className="divide-y divide-neutral-100 border border-neutral-200 rounded-lg overflow-hidden">
                  {bookingPayments.map((p) => (
                    <div
                      key={p.id}
                      className="px-3.5 py-2.5 bg-white flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-neutral-900 font-medium">
                          <Calendar className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                          <span className="font-mono-tabular">{formatDateBR(p.date)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{p.method}</span>
                        </div>
                        {p.note && <p className="text-neutral-500 mt-0.5 truncate">{p.note}</p>}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono-tabular font-semibold text-emerald-700">
                          {formatCurrency(p.amount)}
                        </span>
                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() => deletePaymentAndSyncBooking(uid, booking, p)}
                            className="p-1 text-neutral-400 hover:text-rose-700 cursor-pointer"
                            title="Estornar / excluir pagamento"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Observações / Combinados */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-neutral-900">
                Observações e combinados específicos
              </label>
              {!readOnly && (
                <button
                  type="button"
                  onClick={handleSaveNotes}
                  disabled={savingNotes || notesDraft === booking.notes}
                  className="text-xs font-medium text-[#0D3B46] hover:underline disabled:opacity-40 cursor-pointer"
                >
                  {savingNotes
                    ? 'Salvando...'
                    : notesSavedFeedback
                      ? 'Anotação salva'
                      : 'Salvar anotação'}
                </button>
              )}
            </div>
            <textarea
              rows={3}
              readOnly={readOnly}
              maxLength={FIELD_LIMITS.bookingNotes}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              placeholder="Anote aqui detalhes importantes combinados com o cliente..."
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46] read-only:bg-neutral-50"
            />
          </div>

          {/* Excluir Agendamento */}
          <div className="pt-2 border-t border-neutral-200 flex items-center justify-between gap-4">
            {!readOnly ? (
              !confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Excluir agendamento</span>
                </button>
              ) : (
                <div className="flex items-center gap-3">
                  <span className="text-xs text-rose-700 font-medium">
                    Tem certeza? Os pagamentos vinculados também serão removidos.
                  </span>
                  <button
                    type="button"
                    onClick={handleDeleteBooking}
                    disabled={deleting}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-rose-700 rounded-lg hover:bg-rose-800 cursor-pointer"
                  >
                    {deleting ? 'Excluindo...' : 'Confirmar exclusão'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="text-xs text-neutral-600 hover:underline cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              )
            ) : (
              <span className="text-xs text-neutral-500">Visualização administrativa somente leitura</span>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
