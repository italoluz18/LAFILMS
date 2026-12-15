import React, { useMemo, useState } from 'react';
import {
  Camera,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  removePackage,
  savePackage,
  togglePackageActive,
  type PackageInput,
} from '../services/studioService';
import {
  FIELD_LIMITS,
  PACKAGE_CATEGORIES,
  PackageCategory,
  PackageItem,
} from '../types';
import { formatCurrency } from '../utils/formatters';

interface PackagesViewProps {
  uid: string;
  packages: PackageItem[];
  readOnly?: boolean;
}

export function PackagesView({ uid, packages, readOnly = false }: PackagesViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPkg, setEditingPkg] = useState<PackageItem | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<PackageCategory>('Estúdio');
  const [photosCount, setPhotosCount] = useState('');
  const [videosDescription, setVideosDescription] = useState('');
  const [coverageHours, setCoverageHours] = useState('');
  const [deliveryTimeframe, setDeliveryTimeframe] = useState('');
  const [includedDescription, setIncludedDescription] = useState('');
  const [defaultPrice, setDefaultPrice] = useState('');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    return packages
      .filter((p) => categoryFilter === 'all' || p.category === categoryFilter)
      .sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
  }, [packages, categoryFilter]);

  function openCreate() {
    setEditingPkg(null);
    setName('');
    setCategory('Estúdio');
    setPhotosCount('30 fotos tratadas');
    setVideosDescription('Sem vídeo incluso');
    setCoverageHours('1h30 de sessão');
    setDeliveryTimeframe('7 dias úteis');
    setIncludedDescription('');
    setDefaultPrice('750');
    setActive(true);
    setModalOpen(true);
  }

  function openEdit(pkg: PackageItem) {
    setEditingPkg(pkg);
    setName(pkg.name);
    setCategory(pkg.category);
    setPhotosCount(pkg.photosCount);
    setVideosDescription(pkg.videosDescription);
    setCoverageHours(pkg.coverageHours);
    setDeliveryTimeframe(pkg.deliveryTimeframe);
    setIncludedDescription(pkg.includedDescription);
    setDefaultPrice(String(pkg.defaultPrice));
    setActive(pkg.active);
    setModalOpen(true);
  }

  function openDuplicate(pkg: PackageItem) {
    setEditingPkg(null);
    setName(`${pkg.name} (Cópia)`);
    setCategory(pkg.category);
    setPhotosCount(pkg.photosCount);
    setVideosDescription(pkg.videosDescription);
    setCoverageHours(pkg.coverageHours);
    setDeliveryTimeframe(pkg.deliveryTimeframe);
    setIncludedDescription(pkg.includedDescription);
    setDefaultPrice(String(pkg.defaultPrice));
    setActive(true);
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const input: PackageInput = {
        name,
        category,
        photosCount,
        videosDescription,
        coverageHours,
        deliveryTimeframe,
        includedDescription,
        defaultPrice: Math.max(0, Number(defaultPrice) || 0),
        active,
      };
      await savePackage(uid, input, editingPkg?.id);
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Filtro por Categoria + Botão Novo */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-neutral-200/70 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              categoryFilter === 'all'
                ? 'bg-white text-neutral-900 shadow-xs'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Todos ({packages.length})
          </button>
          {PACKAGE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-white text-neutral-900 shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {!readOnly && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0D3B46] rounded-lg hover:bg-[#092A32] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Pacote</span>
          </button>
        )}
      </div>

      {/* Lista de Pacotes */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center">
          <Camera className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
          <p className="text-sm font-medium text-neutral-800">Nenhum pacote cadastrado</p>
          <p className="text-xs text-neutral-500 mt-1 mb-4">
            Crie pacotes padronizados para agilizar o cadastro de novos agendamentos.
          </p>
          {!readOnly && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0D3B46] rounded-lg hover:bg-[#092A32] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Criar pacote</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((pkg) => (
            <div
              key={pkg.id}
              className={`bg-white border border-neutral-200 rounded-xl p-5 flex flex-col justify-between transition-opacity ${
                pkg.active ? '' : 'opacity-65'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                  <span>
                    {pkg.category}
                    {!pkg.active && ' · Arquivado'}
                  </span>
                  <span className="font-mono-tabular font-semibold text-base text-neutral-900">
                    {formatCurrency(pkg.defaultPrice)}
                  </span>
                </div>

                <h3 className="text-base font-semibold text-neutral-900 mt-1.5">{pkg.name}</h3>

                <dl className="mt-4 space-y-1.5 text-xs">
                  {pkg.coverageHours && (
                    <div className="flex justify-between gap-3 py-1 border-b border-neutral-100">
                      <dt className="text-neutral-500">Cobertura</dt>
                      <dd className="text-neutral-900 font-medium text-right">{pkg.coverageHours}</dd>
                    </div>
                  )}
                  {pkg.photosCount && (
                    <div className="flex justify-between gap-3 py-1 border-b border-neutral-100">
                      <dt className="text-neutral-500">Fotos</dt>
                      <dd className="text-neutral-900 font-medium text-right">{pkg.photosCount}</dd>
                    </div>
                  )}
                  {pkg.videosDescription && (
                    <div className="flex justify-between gap-3 py-1 border-b border-neutral-100">
                      <dt className="text-neutral-500">Vídeos</dt>
                      <dd className="text-neutral-900 font-medium text-right">
                        {pkg.videosDescription}
                      </dd>
                    </div>
                  )}
                  {pkg.deliveryTimeframe && (
                    <div className="flex justify-between gap-3 py-1 border-b border-neutral-100">
                      <dt className="text-neutral-500">Prazo</dt>
                      <dd className="text-neutral-900 font-medium text-right">
                        {pkg.deliveryTimeframe}
                      </dd>
                    </div>
                  )}
                </dl>

                {pkg.includedDescription && (
                  <p className="text-xs text-neutral-600 leading-relaxed mt-3">
                    {pkg.includedDescription}
                  </p>
                )}
              </div>

              {!readOnly && (
                <div className="mt-5 pt-3 border-t border-neutral-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(pkg)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 rounded-md cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openDuplicate(pkg)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-100 rounded-md cursor-pointer"
                      title="Duplicar pacote"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => togglePackageActive(uid, pkg)}
                      className="p-1.5 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 rounded-md cursor-pointer"
                      title={pkg.active ? 'Arquivar pacote' : 'Reativar pacote'}
                    >
                      {pkg.active ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => removePackage(uid, pkg.id)}
                      className="p-1.5 text-neutral-400 hover:text-rose-700 hover:bg-rose-50 rounded-md cursor-pointer"
                      title="Excluir pacote"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal Criar / Editar Pacote */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-neutral-950/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full sm:max-w-xl max-h-[92vh] sm:rounded-xl rounded-t-2xl border border-neutral-200 flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-neutral-900">
                {editingPkg ? 'Editar Pacote' : 'Novo Pacote'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Nome do pacote *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.packageName}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex.: Pacote Estúdio Básico"
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Categoria *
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Valor padrão (R$) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={defaultPrice}
                    onChange={(e) => setDefaultPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Horas de cobertura
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.coverageHours}
                    value={coverageHours}
                    onChange={(e) => setCoverageHours(e.target.value)}
                    placeholder="Ex.: 2 horas de sessão"
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Quantidade de fotos
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.photosCount}
                    value={photosCount}
                    onChange={(e) => setPhotosCount(e.target.value)}
                    placeholder="Ex.: 40 fotos tratadas"
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Prazo de entrega
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.deliveryTimeframe}
                    value={deliveryTimeframe}
                    onChange={(e) => setDeliveryTimeframe(e.target.value)}
                    placeholder="Ex.: 10 dias úteis"
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Vídeos inclusos
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.videosDescription}
                  value={videosDescription}
                  onChange={(e) => setVideosDescription(e.target.value)}
                  placeholder="Ex.: Filme principal (8 min) + 2 reels verticais"
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Descrição detalhada do que está incluso
                </label>
                <textarea
                  rows={3}
                  maxLength={FIELD_LIMITS.includedDescription}
                  value={includedDescription}
                  onChange={(e) => setIncludedDescription(e.target.value)}
                  placeholder="Equipamentos, equipe, trocas de roupa, galeria digital..."
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="rounded border-neutral-300 text-[#0D3B46]"
                />
                <span>Pacote ativo (visível ao criar novos agendamentos)</span>
              </label>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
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
                  <span>{editingPkg ? 'Salvar pacote' : 'Criar pacote'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
