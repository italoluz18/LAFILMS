import React, { useMemo, useState } from 'react';
import {
  Edit3,
  ExternalLink,
  Loader2,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { removeClient, saveClient, type ClientInput } from '../services/studioService';
import { BookingItem, ClientItem, FIELD_LIMITS } from '../types';
import { buildWhatsAppUrl, formatCurrency, formatDateBR } from '../utils/formatters';
import { DeliveryStatusBadge, PaymentStatusBadge } from './StatusText';

interface ClientsViewProps {
  uid: string;
  clients: ClientItem[];
  bookings: BookingItem[];
  readOnly?: boolean;
  onSelectBooking: (booking: BookingItem) => void;
  onNewBookingForClient: (clientId: string) => void;
}

export function ClientsView({
  uid,
  clients,
  bookings,
  readOnly = false,
  onSelectBooking,
  onNewBookingForClient,
}: ClientsViewProps) {
  const [search, setSearch] = useState('');
  const [selectedClient, setSelectedClient] = useState<ClientItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientItem | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const clientStats = useMemo(() => {
    const map = new Map<
      string,
      { bookings: BookingItem[]; totalPaid: number; totalRemaining: number }
    >();
    for (const c of clients) {
      map.set(c.id, { bookings: [], totalPaid: 0, totalRemaining: 0 });
    }
    for (const b of bookings) {
      const entry = map.get(b.clientId);
      if (entry) {
        entry.bookings.push(b);
        entry.totalPaid += b.paidAmount;
        entry.totalRemaining += b.remainingAmount;
      }
    }
    return map;
  }, [clients, bookings]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients
      .filter((c) => {
        if (!q) return true;
        return `${c.name} ${c.phone} ${c.email} ${c.notes}`.toLowerCase().includes(q);
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [clients, search]);

  function openCreate() {
    setEditingClient(null);
    setName('');
    setPhone('');
    setEmail('');
    setNotes('');
    setFormOpen(true);
  }

  function openEdit(client: ClientItem) {
    setEditingClient(client);
    setName(client.name);
    setPhone(client.phone);
    setEmail(client.email);
    setNotes(client.notes);
    setFormOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    setSaving(true);
    try {
      const input: ClientInput = { name, phone, email, notes };
      await saveClient(uid, input, editingClient?.id);
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  }

  const activeClientDetail = selectedClient
    ? clients.find((c) => c.id === selectedClient.id) || null
    : null;

  const activeClientBookings = useMemo(() => {
    if (!activeClientDetail) return [];
    return (clientStats.get(activeClientDetail.id)?.bookings || [])
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [activeClientDetail, clientStats]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente por nome, telefone ou observação..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#0D3B46]"
          />
        </div>

        {!readOnly && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0D3B46] rounded-lg hover:bg-[#092A32] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Cliente</span>
          </button>
        )}
      </div>

      {/* Tabela / Lista de Clientes */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        {filteredClients.length === 0 ? (
          <div className="p-10 text-center">
            <Users className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-neutral-800">Nenhum cliente encontrado</p>
            <p className="text-xs text-neutral-500 mt-1 mb-4">
              Cadastre clientes aqui ou diretamente ao criar um agendamento.
            </p>
            {!readOnly && (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0D3B46] rounded-lg hover:bg-[#092A32] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Cadastrar cliente</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50/70 text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Cliente</th>
                  <th className="py-3 px-4">Contato</th>
                  <th className="py-3 px-4 text-right">Agendamentos</th>
                  <th className="py-3 px-4 text-right">Total pago</th>
                  <th className="py-3 px-4 text-right">Saldo pendente</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {filteredClients.map((client) => {
                  const stats = clientStats.get(client.id) || {
                    bookings: [],
                    totalPaid: 0,
                    totalRemaining: 0,
                  };
                  return (
                    <tr
                      key={client.id}
                      onClick={() => setSelectedClient(client)}
                      className="hover:bg-neutral-50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-medium text-neutral-900">{client.name}</div>
                        {client.notes && (
                          <div className="text-xs text-neutral-500 truncate max-w-xs">
                            {client.notes}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="text-neutral-800">{client.phone}</div>
                        {client.email && <div className="text-neutral-500">{client.email}</div>}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-neutral-700">
                        {stats.bookings.length}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-emerald-700 whitespace-nowrap">
                        {formatCurrency(stats.totalPaid)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular font-medium whitespace-nowrap">
                        <span
                          className={
                            stats.totalRemaining > 0 ? 'text-rose-700' : 'text-neutral-400'
                          }
                        >
                          {formatCurrency(stats.totalRemaining)}
                        </span>
                      </td>
                      <td
                        className="py-3 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {!readOnly && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(client)}
                              className="p-1.5 text-neutral-500 hover:text-neutral-900 cursor-pointer"
                              title="Editar cliente"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            {stats.bookings.length === 0 && (
                              <button
                                type="button"
                                onClick={() => removeClient(uid, client.id)}
                                className="p-1.5 text-neutral-400 hover:text-rose-700 cursor-pointer"
                                title="Excluir cliente"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Ficha Completa do Cliente */}
      {activeClientDetail && (
        <div
          className="fixed inset-0 z-50 bg-neutral-950/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full sm:max-w-2xl max-h-[90vh] sm:rounded-xl rounded-t-2xl border border-neutral-200 flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-neutral-200 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-neutral-900">
                  {activeClientDetail.name}
                </h2>
                <div className="text-xs text-neutral-600 mt-1">
                  {activeClientDetail.phone}
                  {activeClientDetail.email ? ` · ${activeClientDetail.email}` : ''}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => openEdit(activeClientDetail)}
                    className="px-3 py-1.5 text-xs font-medium text-neutral-700 border border-neutral-300 rounded-lg hover:bg-neutral-50 cursor-pointer"
                  >
                    Editar ficha
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedClient(null)}
                  className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto p-6 space-y-5">
              <div className="flex flex-wrap items-center gap-2.5">
                {buildWhatsAppUrl(activeClientDetail.phone) && (
                  <a
                    href={buildWhatsAppUrl(activeClientDetail.phone) || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Conversar no WhatsApp</span>
                  </a>
                )}
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      const id = activeClientDetail.id;
                      setSelectedClient(null);
                      onNewBookingForClient(id);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0D3B46] rounded-lg hover:bg-[#092A32] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Novo agendamento para este cliente</span>
                  </button>
                )}
              </div>

              {activeClientDetail.notes && (
                <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-3.5">
                  <div className="text-xs font-semibold text-neutral-700 mb-1">
                    Observações do cliente
                  </div>
                  <p className="text-xs text-neutral-600 leading-relaxed whitespace-pre-line">
                    {activeClientDetail.notes}
                  </p>
                </div>
              )}

              <div>
                <h3 className="text-sm font-semibold text-neutral-900 mb-2">
                  Histórico de Agendamentos e Pacotes ({activeClientBookings.length})
                </h3>
                {activeClientBookings.length === 0 ? (
                  <p className="text-xs text-neutral-500 py-4">
                    Este cliente ainda não possui atendimentos registrados.
                  </p>
                ) : (
                  <div className="divide-y divide-neutral-200 border border-neutral-200 rounded-lg overflow-hidden">
                    {activeClientBookings.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          setSelectedClient(null);
                          onSelectBooking(b);
                        }}
                        className="w-full text-left p-3.5 bg-white hover:bg-neutral-50 transition-colors cursor-pointer flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-xs font-mono-tabular text-neutral-500">
                            {formatDateBR(b.date)} · {b.time} · {b.category}
                          </div>
                          <div className="text-sm font-medium text-neutral-900 mt-0.5">
                            {b.packageName}
                          </div>
                          <div className="flex items-center gap-3 mt-1.5">
                            <PaymentStatusBadge status={b.paymentStatus} />
                            <DeliveryStatusBadge status={b.deliveryStatus} />
                          </div>
                        </div>
                        <div className="text-right font-mono-tabular text-xs">
                          <div className="font-semibold text-neutral-900">
                            {formatCurrency(b.totalAmount)}
                          </div>
                          <div className="text-emerald-700 mt-0.5">
                            Pago: {formatCurrency(b.paidAmount)}
                          </div>
                          {b.remainingAmount > 0 && (
                            <div className="text-rose-700 mt-0.5">
                              Falta: {formatCurrency(b.remainingAmount)}
                            </div>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Criar / Editar Cliente */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-neutral-950/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full sm:max-w-md sm:rounded-xl rounded-t-2xl border border-neutral-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-neutral-900">
                {editingClient ? 'Editar Cliente' : 'Novo Cliente'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Nome completo / Empresa *
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.clientName}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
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
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="(11) 99999-9999"
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  E-mail (opcional)
                </label>
                <input
                  type="email"
                  maxLength={FIELD_LIMITS.clientEmail}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Observações gerais
                </label>
                <textarea
                  rows={3}
                  maxLength={FIELD_LIMITS.clientNotes}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Preferências, dados para nota fiscal, contatos secundários..."
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                />
              </div>
              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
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
                  <span>Salvar</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
