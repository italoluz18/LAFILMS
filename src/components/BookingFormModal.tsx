import React, { useMemo, useState } from 'react';
import { Loader2, MapPin, UserPlus, Users, X } from 'lucide-react';
import { saveBooking, type BookingFormInput } from '../services/studioService';
import {
  BookingItem,
  ClientItem,
  DELIVERY_STATUSES,
  DeliveryStatus,
  FIELD_LIMITS,
  PACKAGE_CATEGORIES,
  PackageCategory,
  PackageItem,
  PAYMENT_METHODS,
  PaymentMethod,
} from '../types';
import { formatCurrency, getTodayISO } from '../utils/formatters';

interface BookingFormModalProps {
  uid: string;
  packages: PackageItem[];
  clients: ClientItem[];
  editingBooking?: BookingItem | null;
  preselectedDate?: string;
  preselectedClientId?: string;
  onClose: () => void;
  onSaved?: (
    bookingId: string,
    initialPayment?: { amount: number; monthKey: string },
  ) => void;
}

export function BookingFormModal({
  uid,
  packages,
  clients,
  editingBooking,
  preselectedDate,
  preselectedClientId,
  onClose,
  onSaved,
}: BookingFormModalProps) {
  const activePackages = useMemo(
    () => packages.filter((p) => p.active || p.id === editingBooking?.packageId),
    [packages, editingBooking],
  );

  const initialClientMode: 'existing' | 'new' =
    editingBooking || preselectedClientId || clients.length > 0 ? 'existing' : 'new';

  const defaultPkg = editingBooking
    ? packages.find((p) => p.id === editingBooking.packageId)
    : activePackages[0];

  const [clientMode, setClientMode] = useState<'existing' | 'new'>(initialClientMode);
  const [clientId, setClientId] = useState<string>(
    editingBooking?.clientId || preselectedClientId || clients[0]?.id || '',
  );
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newClientEmail, setNewClientEmail] = useState('');

  const [isCustomPackage, setIsCustomPackage] = useState<boolean>(
    editingBooking ? editingBooking.isCustomPackage : activePackages.length === 0,
  );
  const [packageId, setPackageId] = useState<string>(
    editingBooking?.packageId || defaultPkg?.id || '',
  );
  const [packageName, setPackageName] = useState<string>(
    editingBooking?.packageName || defaultPkg?.name || 'Pacote Personalizado',
  );
  const [category, setCategory] = useState<PackageCategory>(
    editingBooking?.category || defaultPkg?.category || 'Estúdio',
  );
  const [includedItems, setIncludedItems] = useState<string>(
    editingBooking?.includedItems ||
      (defaultPkg
        ? `${defaultPkg.photosCount} · ${defaultPkg.videosDescription} · ${defaultPkg.coverageHours} · Prazo: ${defaultPkg.deliveryTimeframe}. ${defaultPkg.includedDescription}`
        : ''),
  );

  const [date, setDate] = useState<string>(
    editingBooking?.date || preselectedDate || getTodayISO(),
  );
  const [time, setTime] = useState<string>(editingBooking?.time || '14:00');
  const [location, setLocation] = useState<string>(
    editingBooking?.location || 'Estúdio LA FILMS',
  );

  const [basePrice, setBasePrice] = useState<string>(
    String(editingBooking?.basePrice ?? defaultPkg?.defaultPrice ?? 0),
  );
  const [additionAmount, setAdditionAmount] = useState<string>(
    String(editingBooking?.additionAmount ?? 0),
  );
  const [discountAmount, setDiscountAmount] = useState<string>(
    String(editingBooking?.discountAmount ?? 0),
  );

  const [initialPaidAmount, setInitialPaidAmount] = useState<string>('0');
  const [initialPaymentDate, setInitialPaymentDate] = useState<string>(getTodayISO());
  const [initialPaymentMethod, setInitialPaymentMethod] = useState<PaymentMethod>('Pix');
  const [initialPaymentNote, setInitialPaymentNote] = useState<string>('Entrada do agendamento');

  const [deliveryStatus, setDeliveryStatus] = useState<DeliveryStatus>(
    editingBooking?.deliveryStatus || 'A fazer',
  );
  const [notes, setNotes] = useState<string>(editingBooking?.notes || '');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalAmount = useMemo(() => {
    const b = Math.max(0, Number(basePrice) || 0);
    const a = Math.max(0, Number(additionAmount) || 0);
    const d = Math.max(0, Number(discountAmount) || 0);
    return Math.max(0, b + a - d);
  }, [basePrice, additionAmount, discountAmount]);

  const paidPreview = editingBooking
    ? editingBooking.paidAmount
    : Math.max(0, Number(initialPaidAmount) || 0);

  const remainingPreview = Math.max(0, totalAmount - paidPreview);

  function handlePackageSelect(selectedId: string) {
    if (selectedId === 'custom') {
      setIsCustomPackage(true);
      setPackageId('custom');
      setPackageName('Pacote Personalizado');
      return;
    }
    const found = packages.find((p) => p.id === selectedId);
    if (!found) return;
    setIsCustomPackage(false);
    setPackageId(found.id);
    setPackageName(found.name);
    setCategory(found.category);
    setBasePrice(String(found.defaultPrice));
    const parts = [
      found.photosCount,
      found.videosDescription,
      found.coverageHours,
      found.deliveryTimeframe ? `Entrega: ${found.deliveryTimeframe}` : '',
    ].filter(Boolean);
    setIncludedItems(
      `${parts.join(' · ')}${found.includedDescription ? ` — ${found.includedDescription}` : ''}`,
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (clientMode === 'existing' && !clientId) {
      setError('Selecione um cliente ou cadastre um novo cliente.');
      return;
    }
    if (clientMode === 'new' && (!newClientName.trim() || !newClientPhone.trim())) {
      setError('Informe o nome e o telefone/WhatsApp do novo cliente.');
      return;
    }
    if (!packageName.trim()) {
      setError('Informe o nome do serviço ou pacote.');
      return;
    }
    if (!date || !time) {
      setError('Informe a data e o horário do atendimento.');
      return;
    }

    setSaving(true);
    try {
      const selectedClient = clients.find((c) => c.id === clientId);
      const input: BookingFormInput = {
        clientMode,
        clientId,
        newClientName,
        newClientPhone,
        newClientEmail,
        packageId: isCustomPackage ? 'custom' : packageId,
        packageName,
        isCustomPackage,
        category,
        includedItems,
        date,
        time,
        location,
        basePrice: Math.max(0, Number(basePrice) || 0),
        additionAmount: Math.max(0, Number(additionAmount) || 0),
        discountAmount: Math.max(0, Number(discountAmount) || 0),
        initialPaidAmount: Math.max(0, Number(initialPaidAmount) || 0),
        initialPaymentDate,
        initialPaymentMethod,
        initialPaymentNote,
        deliveryStatus,
        notes,
      };
      const savedId = await saveBooking(uid, input, editingBooking || undefined, selectedClient);
      const paidInfo =
        !editingBooking && input.initialPaidAmount > 0
          ? {
              amount: input.initialPaidAmount,
              monthKey: input.initialPaymentDate.slice(0, 7),
            }
          : undefined;
      onSaved?.(savedId, paidInfo);
      onClose();
    } catch (err) {
      console.error(err);
      setError('Não foi possível salvar o agendamento. Verifique os dados e tente novamente.');
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-neutral-950/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white w-full sm:max-w-2xl max-h-[92vh] sm:rounded-xl rounded-t-2xl border border-neutral-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-neutral-900">
              {editingBooking ? 'Editar Agendamento' : 'Novo Agendamento'}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Preencha os dados do cliente, pacote contratado e condições financeiras.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800 cursor-pointer"
            aria-label="Fechar janela"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          {/* 1. Cliente */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-neutral-900">1. Cliente</h3>
              {!editingBooking && (
                <div className="inline-flex p-0.5 bg-neutral-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setClientMode('existing')}
                    disabled={clients.length === 0}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer disabled:opacity-40 ${
                      clientMode === 'existing'
                        ? 'bg-white text-neutral-900 shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Já cadastrado</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setClientMode('new')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      clientMode === 'new'
                        ? 'bg-white text-neutral-900 shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Novo cliente</span>
                  </button>
                </div>
              )}
            </div>

            {clientMode === 'existing' && clients.length > 0 ? (
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Selecionar cliente
                </label>
                <select
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                >
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — {c.phone}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Nome completo / Empresa *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.clientName}
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    placeholder="Ex.: Ana & Lucas ou Café Central"
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Telefone / WhatsApp *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.clientPhone}
                    value={newClientPhone}
                    onChange={(e) => setNewClientPhone(e.target.value)}
                    placeholder="(11) 99999-9999"
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    E-mail (opcional)
                  </label>
                  <input
                    type="email"
                    maxLength={FIELD_LIMITS.clientEmail}
                    value={newClientEmail}
                    onChange={(e) => setNewClientEmail(e.target.value)}
                    placeholder="cliente@email.com"
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                  />
                </div>
              </div>
            )}
          </section>

          <hr className="border-neutral-200" />

          {/* 2. Serviço e Pacote */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-neutral-900">2. Serviço e Pacote</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Pacote do catálogo
                </label>
                <select
                  value={isCustomPackage ? 'custom' : packageId}
                  onChange={(e) => handlePackageSelect(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                >
                  {activePackages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatCurrency(p.defaultPrice)})
                    </option>
                  ))}
                  <option value="custom">Pacote Personalizado</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Categoria
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PackageCategory)}
                  className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                >
                  {PACKAGE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Nome do pacote para este atendimento *
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.packageName}
                  value={packageName}
                  onChange={(e) => setPackageName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  O que está incluso (editável para este cliente)
                </label>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.includedItems}
                  value={includedItems}
                  onChange={(e) => setIncludedItems(e.target.value)}
                  placeholder="Quantidade de fotos, vídeos, horas de cobertura, prazo de entrega..."
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                />
              </div>
            </div>
          </section>

          <hr className="border-neutral-200" />

          {/* 3. Data, Horário e Local */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-neutral-900">3. Data, Horário e Local</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Data *</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Horário *
                </label>
                <input
                  type="time"
                  required
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Entrega das mídias
                </label>
                <select
                  value={deliveryStatus}
                  onChange={(e) => setDeliveryStatus(e.target.value as DeliveryStatus)}
                  className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                >
                  {DELIVERY_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-neutral-700">Local *</label>
                  <button
                    type="button"
                    onClick={() => setLocation('Estúdio LA FILMS')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0D3B46] hover:underline cursor-pointer"
                  >
                    <MapPin className="w-3 h-3" />
                    <span>Usar Estúdio LA FILMS</span>
                  </button>
                </div>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.location}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Ex.: Estúdio LA FILMS ou endereço do evento"
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                />
              </div>
            </div>
          </section>

          <hr className="border-neutral-200" />

          {/* 4. Financeiro */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-neutral-900">4. Financeiro</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Valor base (R$)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={basePrice}
                  onChange={(e) => setBasePrice(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Acréscimos (R$)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={additionAmount}
                  onChange={(e) => setAdditionAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Descontos (R$)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                />
              </div>
            </div>

            {!editingBooking && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Entrada paga agora (R$)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={initialPaidAmount}
                    onChange={(e) => setInitialPaidAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Data do pagamento
                  </label>
                  <input
                    type="date"
                    value={initialPaymentDate}
                    onChange={(e) => setInitialPaymentDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Forma de pagamento
                  </label>
                  <select
                    value={initialPaymentMethod}
                    onChange={(e) => setInitialPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                {Number(initialPaidAmount) > 0 && (
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
                      Observação da entrada
                    </label>
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.paymentNote}
                      value={initialPaymentNote}
                      onChange={(e) => setInitialPaymentNote(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="bg-[#F6F7F8] border border-neutral-200 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-4 text-sm">
              <div>
                <span className="text-neutral-500 text-xs block">Valor total acordado</span>
                <span className="font-semibold font-mono-tabular text-neutral-900">
                  {formatCurrency(totalAmount)}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 text-xs block">Pago</span>
                <span className="font-semibold font-mono-tabular text-emerald-700">
                  {formatCurrency(paidPreview)}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 text-xs block">Saldo restante</span>
                <span className="font-semibold font-mono-tabular text-neutral-900">
                  {formatCurrency(remainingPreview)}
                </span>
              </div>
            </div>
          </section>

          <hr className="border-neutral-200" />

          {/* 5. Observações */}
          <section>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Observações e combinados específicos
            </label>
            <textarea
              rows={3}
              maxLength={FIELD_LIMITS.bookingNotes}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalhes combinados com o cliente, horários de chegada, referências visuais..."
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
            />
          </section>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-[#0D3B46] rounded-lg hover:bg-[#092A32] disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{editingBooking ? 'Salvar alterações' : 'Confirmar agendamento'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
