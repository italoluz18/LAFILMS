import React, { useState } from 'react';
import { Loader2, RotateCcw, Trash2, X } from 'lucide-react';
import {
  clearAllStudioData,
  restoreSampleData,
  updateStudioName,
} from '../services/studioService';
import { FIELD_LIMITS, StudioDoc } from '../types';

interface SettingsModalProps {
  uid: string;
  studio: StudioDoc;
  onClose: () => void;
}

export function SettingsModal({ uid, studio, onClose }: SettingsModalProps) {
  const [name, setName] = useState(studio.name);
  const [savingName, setSavingName] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busyAction, setBusyAction] = useState<'clear' | 'restore' | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSavingName(true);
    setFeedback(null);
    try {
      await updateStudioName(uid, name);
      setFeedback('Nome do estúdio atualizado.');
    } finally {
      setSavingName(false);
    }
  }

  async function handleClearAll() {
    setBusyAction('clear');
    setFeedback(null);
    try {
      await clearAllStudioData(uid);
      setConfirmClear(false);
      setFeedback('Todos os pacotes, clientes, agendamentos e registros foram limpos.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRestoreSample() {
    setBusyAction('restore');
    setFeedback(null);
    try {
      await restoreSampleData(uid);
      setFeedback('Dados de exemplo da LA FILMS restaurados com sucesso.');
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-neutral-950/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white w-full sm:max-w-lg sm:rounded-xl rounded-t-2xl border border-neutral-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-neutral-900">
            Configurações e Dados do Estúdio
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {feedback && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              {feedback}
            </div>
          )}

          <form onSubmit={handleSaveName} className="space-y-3">
            <label className="block text-xs font-medium text-neutral-700">
              Nome exibido no painel
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.studioName}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="flex-1 px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
              />
              <button
                type="submit"
                disabled={savingName}
                className="px-4 py-2 text-sm font-medium text-white bg-[#0D3B46] rounded-lg hover:bg-[#092A32] disabled:opacity-60 cursor-pointer"
              >
                {savingName ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </form>

          <hr className="border-neutral-200" />

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-neutral-900">Dados de exemplo</h3>
            <p className="text-xs text-neutral-600 leading-relaxed">
              Você pode limpar todos os dados fictícios para começar do zero com seus clientes
              reais, ou restaurar os exemplos iniciais a qualquer momento.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleRestoreSample}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 disabled:opacity-50 cursor-pointer"
              >
                {busyAction === 'restore' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5" />
                )}
                <span>Restaurar dados de exemplo</span>
              </button>

              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  disabled={busyAction !== null}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Limpar todos os dados</span>
                </button>
              ) : (
                <div className="w-full p-3 rounded-lg bg-rose-50 border border-rose-200 space-y-2">
                  <p className="text-xs text-rose-800 font-medium">
                    Confirmar limpeza? Isso apagará todos os pacotes, clientes, agendamentos,
                    pagamentos e despesas salvos.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleClearAll}
                      disabled={busyAction !== null}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-rose-700 rounded-md hover:bg-rose-800 cursor-pointer"
                    >
                      {busyAction === 'clear' ? 'Limpando...' : 'Sim, limpar tudo'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="px-3 py-1.5 text-xs text-neutral-700 hover:underline cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
