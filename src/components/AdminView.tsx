import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Loader2,
  PauseCircle,
  PlayCircle,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  authorizeEmail,
  removeAuthorizedEmail,
  toggleAuthorizedEmailActive,
} from '../services/studioService';
import {
  ADMIN_EMAILS,
  AuthorizedEmailItem,
  FIELD_LIMITS,
  StudioDoc,
} from '../types';

interface AdminViewProps {
  adminEmail: string;
  adminUid: string;
  authorizedEmails: AuthorizedEmailItem[];
  allStudios: StudioDoc[];
  inspectedStudioId: string | null;
  onInspectStudio: (studio: StudioDoc) => void;
}

export function AdminView({
  adminEmail,
  adminUid,
  authorizedEmails,
  allStudios,
  inspectedStudioId,
  onInspectStudio,
}: AdminViewProps) {
  const [emailInput, setEmailInput] = useState('');
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmRemoveEmail, setConfirmRemoveEmail] = useState<string | null>(null);

  const studioByEmail = useMemo(() => {
    const map = new Map<string, StudioDoc>();
    for (const s of allStudios) {
      if (s.ownerEmail) {
        map.set(s.ownerEmail.toLowerCase(), s);
      }
    }
    return map;
  }, [allStudios]);

  const sortedEmails = useMemo(
    () =>
      authorizedEmails
        .slice()
        .sort((a, b) => Number(b.active) - Number(a.active) || a.email.localeCompare(b.email)),
    [authorizedEmails],
  );

  const clientStudios = useMemo(
    () =>
      allStudios
        .filter((s) => s.ownerId !== adminUid)
        .sort((a, b) =>
          (a.ownerName || a.ownerEmail || a.name).localeCompare(
            b.ownerName || b.ownerEmail || b.name,
          ),
        ),
    [allStudios, adminUid],
  );

  async function handleAuthorize(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await authorizeEmail(adminEmail, emailInput, displayNameInput, notesInput);
      setEmailInput('');
      setDisplayNameInput('');
      setNotesInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível autorizar este e-mail.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Resumo Admin */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">E-mails Autorizados</div>
          <div className="text-2xl font-semibold font-mono-tabular text-neutral-900 mt-2">
            {authorizedEmails.filter((e) => e.active).length}
          </div>
          <div className="text-xs text-neutral-500 mt-1">
            {authorizedEmails.filter((e) => !e.active).length} pausados
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Painéis Individuais Ativos</div>
          <div className="text-2xl font-semibold font-mono-tabular text-neutral-900 mt-2">
            {clientStudios.length}
          </div>
          <div className="text-xs text-neutral-500 mt-1">
            Contas que já acessaram e iniciaram lançamentos
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">CEOs / Administradores</div>
          <div className="mt-2 space-y-0.5">
            {ADMIN_EMAILS.map((email) => (
              <div key={email} className="text-xs font-semibold text-neutral-900 truncate">
                {email}
              </div>
            ))}
          </div>
          <div className="text-xs text-emerald-700 mt-1.5 inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Acesso total para autorizar e monitorar</span>
          </div>
        </div>
      </div>

      {/* Formulário: Autorizar Novo E-mail */}
      <div className="bg-white border border-neutral-200 rounded-xl p-5">
        <h2 className="text-base font-semibold text-neutral-900">
          Autorizar Novo E-mail para Operar no Sistema
        </h2>
        <p className="text-xs text-neutral-500 mt-0.5 mb-4">
          Cada e-mail autorizado acessa o sistema com login Google e opera seu próprio estúdio
          individual, isolado dos demais usuários.
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleAuthorize} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              E-mail Google do usuário *
            </label>
            <input
              type="email"
              required
              maxLength={FIELD_LIMITS.authorizedEmail}
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="cliente@gmail.com"
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Nome / Estúdio (opcional)
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.authorizedDisplayName}
              value={displayNameInput}
              onChange={(e) => setDisplayNameInput(e.target.value)}
              placeholder="Ex.: Lucas Fotografia"
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Observação (opcional)
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.authorizedNotes}
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              placeholder="Ex.: Plano mensal"
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
            />
          </div>
          <div className="md:col-span-2 flex items-end">
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0D3B46] rounded-lg hover:bg-[#092A32] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              <span>Autorizar</span>
            </button>
          </div>
        </form>
      </div>

      {/* Lista de E-mails Autorizados */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-200">
          <h3 className="text-base font-semibold text-neutral-900">
            E-mails Cadastrados e Permissões
          </h3>
          <p className="text-xs text-neutral-500 mt-0.5">
            Gerencie quem pode entrar e acompanhe quais contas já começaram a utilizar o painel
          </p>
        </div>

        {sortedEmails.length === 0 ? (
          <div className="p-8 text-center">
            <UserCheck className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-neutral-700">
              Nenhum e-mail adicional autorizado ainda
            </p>
            <p className="text-xs text-neutral-500 mt-1">
              Adicione acima o e-mail de quem poderá operar uma conta individual no sistema.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-neutral-100">
            {sortedEmails.map((item) => {
              const linkedStudio = studioByEmail.get(item.email.toLowerCase());
              const isInspecting = linkedStudio && inspectedStudioId === linkedStudio.id;
              return (
                <div
                  key={item.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-neutral-900">
                        {item.displayName || item.email}
                      </span>
                      <span aria-hidden="true" className="text-neutral-300">
                        ·
                      </span>
                      {item.active ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Autorizado</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                          <PauseCircle className="w-3.5 h-3.5" />
                          <span>Pausado</span>
                        </span>
                      )}
                      <span aria-hidden="true" className="text-neutral-300">
                        ·
                      </span>
                      <span className="text-xs text-neutral-500">
                        {linkedStudio ? 'Painel ativo' : 'Aguardando 1º acesso'}
                      </span>
                    </div>
                    <div className="text-xs text-neutral-600 mt-0.5">{item.email}</div>
                    {item.notes && <div className="text-xs text-neutral-500 mt-0.5">{item.notes}</div>}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {linkedStudio && (
                      <button
                        type="button"
                        onClick={() => onInspectStudio(linkedStudio)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                          isInspecting
                            ? 'bg-[#0D3B46] text-white border-[#0D3B46]'
                            : 'bg-[#0D3B46]/8 text-[#0D3B46] border-[#0D3B46]/20 hover:bg-[#0D3B46]/15'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{isInspecting ? 'Visualizando agora' : 'Visualizar painel'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => toggleAuthorizedEmailActive(item.email, !item.active)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 cursor-pointer whitespace-nowrap"
                    >
                      {item.active ? (
                        <>
                          <PauseCircle className="w-3.5 h-3.5" />
                          <span>Pausar</span>
                        </>
                      ) : (
                        <>
                          <PlayCircle className="w-3.5 h-3.5" />
                          <span>Reativar</span>
                        </>
                      )}
                    </button>

                    {confirmRemoveEmail === item.email ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await removeAuthorizedEmail(item.email);
                            setConfirmRemoveEmail(null);
                          }}
                          className="px-2.5 py-1.5 text-xs font-medium text-white bg-rose-700 rounded-lg hover:bg-rose-800 cursor-pointer"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveEmail(null)}
                          className="px-2 py-1.5 text-xs text-neutral-600 hover:underline cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveEmail(item.email)}
                        className="p-1.5 text-neutral-400 hover:text-rose-700 rounded-md cursor-pointer"
                        title="Remover autorização"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Monitoramento de Contas / O que seus clientes estão fazendo */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-200">
          <h3 className="text-base font-semibold text-neutral-900">
            Acompanhar Contas dos Clientes do Sistema
          </h3>
          <p className="text-xs text-neutral-500 mt-0.5">
            Clique em &ldquo;Visualizar painel&rdquo; para abrir em tempo real a agenda, pacotes,
            clientes e financeiro de qualquer conta
          </p>
        </div>

        {clientStudios.length === 0 ? (
          <div className="p-8 text-center text-xs text-neutral-500">
            Nenhum usuário autorizado iniciou seu painel individual ainda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50/70 text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
                  <th className="py-2.5 px-4">Usuário / Conta</th>
                  <th className="py-2.5 px-4">E-mail</th>
                  <th className="py-2.5 px-4">Nome do Estúdio</th>
                  <th className="py-2.5 px-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {clientStudios.map((st) => (
                  <tr key={st.id} className="hover:bg-neutral-50 transition-colors">
                    <td className="py-3 px-4 font-medium text-neutral-900">
                      {st.ownerName || 'Usuário'}
                    </td>
                    <td className="py-3 px-4 text-xs text-neutral-600">
                      {st.ownerEmail || st.id}
                    </td>
                    <td className="py-3 px-4 text-neutral-800">{st.name}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onInspectStudio(st)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0D3B46] rounded-lg hover:bg-[#092A32] cursor-pointer whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Visualizar painel</span>
                      </button>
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
