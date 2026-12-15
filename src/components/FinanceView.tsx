import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Edit3,
  FileText,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { removeExpense, saveExpense, type ExpenseInput } from '../services/studioService';
import {
  BookingItem,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  ExpenseItem,
  FIELD_LIMITS,
  PAYMENT_METHODS,
  PaymentMethod,
  PaymentRecord,
} from '../types';
import {
  formatCurrency,
  formatDateBR,
  formatMonthYearLabel,
  getCurrentMonthKey,
  getTodayISO,
} from '../utils/formatters';

interface FinanceViewProps {
  uid: string;
  bookings: BookingItem[];
  payments: PaymentRecord[];
  expenses: ExpenseItem[];
  readOnly?: boolean;
  statementRequest?: { monthKey: string; requestId: number } | null;
  onSelectBooking: (booking: BookingItem) => void;
}

export function FinanceView({
  uid,
  bookings,
  payments,
  expenses,
  readOnly = false,
  statementRequest = null,
  onSelectBooking,
}: FinanceViewProps) {
  const [monthFilter, setMonthFilter] = useState<string>(getCurrentMonthKey());
  const [statementTypeFilter, setStatementTypeFilter] = useState<'all' | 'in' | 'out'>('all');
  const [statementMethodFilter, setStatementMethodFilter] = useState<'all' | PaymentMethod>('all');
  const [highlightStatement, setHighlightStatement] = useState(false);
  const [copiedStatement, setCopiedStatement] = useState(false);
  const statementRef = useRef<HTMLDivElement | null>(null);

  const [showExpensesSection, setShowExpensesSection] = useState<boolean>(true);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseItem | null>(null);

  const [expDesc, setExpDesc] = useState('');
  const [expCat, setExpCat] = useState<ExpenseCategory>('Equipamento');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(getTodayISO());
  const [expNotes, setExpNotes] = useState('');
  const [savingExp, setSavingExp] = useState(false);

  useEffect(() => {
    if (!statementRequest) return;
    setMonthFilter(statementRequest.monthKey || getCurrentMonthKey());
    setStatementTypeFilter('all');
    setStatementMethodFilter('all');
    setHighlightStatement(true);

    const scrollTimer = setTimeout(() => {
      statementRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
    const highlightTimer = setTimeout(() => {
      setHighlightStatement(false);
    }, 2600);

    return () => {
      clearTimeout(scrollTimer);
      clearTimeout(highlightTimer);
    };
  }, [statementRequest]);

  const filteredPayments = useMemo(
    () =>
      monthFilter === 'all'
        ? payments
        : payments.filter((p) => p.date.startsWith(monthFilter)),
    [payments, monthFilter],
  );

  const filteredExpenses = useMemo(
    () =>
      (monthFilter === 'all'
        ? expenses
        : expenses.filter((e) => e.date.startsWith(monthFilter))
      ).sort((a, b) => b.date.localeCompare(a.date)),
    [expenses, monthFilter],
  );

  const totalReceived = useMemo(
    () => filteredPayments.reduce((acc, p) => acc + p.amount, 0),
    [filteredPayments],
  );

  const totalExpenses = useMemo(
    () => filteredExpenses.reduce((acc, e) => acc + e.amount, 0),
    [filteredExpenses],
  );

  const totalPendingAll = useMemo(
    () => bookings.reduce((acc, b) => acc + Math.max(0, b.remainingAmount), 0),
    [bookings],
  );

  const netCashflow = totalReceived - totalExpenses;

  const bookingsById = useMemo(() => {
    const map = new Map<string, BookingItem>();
    for (const b of bookings) {
      map.set(b.id, b);
    }
    return map;
  }, [bookings]);

  const statementEntries = useMemo(() => {
    type StatementRow = {
      id: string;
      type: 'in' | 'out';
      date: string;
      title: string;
      subtitle: string;
      categoryOrMethod: string;
      note: string;
      amount: number;
      linkedBooking?: BookingItem;
    };

    const rows: StatementRow[] = [];

    if (statementTypeFilter !== 'out') {
      for (const p of filteredPayments) {
        if (statementMethodFilter !== 'all' && p.method !== statementMethodFilter) continue;
        const linked = bookingsById.get(p.bookingId);
        rows.push({
          id: `in_${p.id}`,
          type: 'in',
          date: p.date,
          title: p.clientName,
          subtitle: linked ? `${linked.packageName} · ${linked.category}` : 'Pagamento avulso',
          categoryOrMethod: p.method,
          note: p.note || '',
          amount: p.amount,
          linkedBooking: linked,
        });
      }
    }

    if (statementTypeFilter !== 'in' && statementMethodFilter === 'all') {
      for (const exp of filteredExpenses) {
        rows.push({
          id: `out_${exp.id}`,
          type: 'out',
          date: exp.date,
          title: exp.description,
          subtitle: exp.category,
          categoryOrMethod: exp.category,
          note: exp.notes || '',
          amount: exp.amount,
        });
      }
    }

    return rows.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }, [
    filteredPayments,
    filteredExpenses,
    statementTypeFilter,
    statementMethodFilter,
    bookingsById,
  ]);

  const visibleStatementTotals = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    for (const entry of statementEntries) {
      if (entry.type === 'in') totalIn += entry.amount;
      else totalOut += entry.amount;
    }
    return {
      totalIn,
      totalOut,
      net: totalIn - totalOut,
    };
  }, [statementEntries]);

  // Relatório por Cliente (já entrou vs falta entrar)
  const clientFinancialReport = useMemo(() => {
    const map = new Map<
      string,
      {
        clientId: string;
        clientName: string;
        bookingsCount: number;
        totalContracted: number;
        totalPaid: number;
        totalRemaining: number;
        latestBooking: BookingItem;
      }
    >();

    for (const b of bookings) {
      if (monthFilter !== 'all' && !b.date.startsWith(monthFilter)) continue;
      const existing = map.get(b.clientId);
      if (existing) {
        existing.bookingsCount += 1;
        existing.totalContracted += b.totalAmount;
        existing.totalPaid += b.paidAmount;
        existing.totalRemaining += b.remainingAmount;
        if (b.date > existing.latestBooking.date) existing.latestBooking = b;
      } else {
        map.set(b.clientId, {
          clientId: b.clientId,
          clientName: b.clientName,
          bookingsCount: 1,
          totalContracted: b.totalAmount,
          totalPaid: b.paidAmount,
          totalRemaining: b.remainingAmount,
          latestBooking: b,
        });
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => b.totalRemaining - a.totalRemaining || b.totalContracted - a.totalContracted,
    );
  }, [bookings, monthFilter]);

  // Pacotes mais vendidos
  const topPackages = useMemo(() => {
    const map = new Map<
      string,
      { name: string; category: string; count: number; totalRevenue: number }
    >();
    for (const b of bookings) {
      const key = `${b.packageName}__${b.category}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        existing.totalRevenue += b.totalAmount;
      } else {
        map.set(key, {
          name: b.packageName,
          category: b.category,
          count: 1,
          totalRevenue: b.totalAmount,
        });
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => b.count - a.count || b.totalRevenue - a.totalRevenue,
    );
  }, [bookings]);

  // Resumo por Mês (todos os meses com movimentação)
  const monthlySummary = useMemo(() => {
    const keys = new Set<string>();
    payments.forEach((p) => keys.add(p.date.slice(0, 7)));
    bookings.forEach((b) => keys.add(b.date.slice(0, 7)));
    expenses.forEach((e) => keys.add(e.date.slice(0, 7)));

    return Array.from(keys)
      .filter((k) => /^\d{4}-\d{2}$/.test(k))
      .sort((a, b) => b.localeCompare(a))
      .map((monthKey) => {
        const received = payments
          .filter((p) => p.date.startsWith(monthKey))
          .reduce((acc, p) => acc + p.amount, 0);
        const exp = expenses
          .filter((e) => e.date.startsWith(monthKey))
          .reduce((acc, e) => acc + e.amount, 0);
        const monthBookings = bookings.filter((b) => b.date.startsWith(monthKey));
        const contracted = monthBookings.reduce((acc, b) => acc + b.totalAmount, 0);
        const pending = monthBookings.reduce((acc, b) => acc + b.remainingAmount, 0);
        return {
          monthKey,
          received,
          expenses: exp,
          net: received - exp,
          contracted,
          pending,
          count: monthBookings.length,
        };
      });
  }, [payments, bookings, expenses]);

  function openNewExpense() {
    setEditingExpense(null);
    setExpDesc('');
    setExpCat('Equipamento');
    setExpAmount('');
    setExpDate(getTodayISO());
    setExpNotes('');
    setExpenseModalOpen(true);
  }

  function openEditExpense(exp: ExpenseItem) {
    setEditingExpense(exp);
    setExpDesc(exp.description);
    setExpCat(exp.category);
    setExpAmount(String(exp.amount));
    setExpDate(exp.date);
    setExpNotes(exp.notes);
    setExpenseModalOpen(true);
  }

  async function handleSaveExpense(e: React.FormEvent) {
    e.preventDefault();
    if (!expDesc.trim() || Number(expAmount) <= 0) return;
    setSavingExp(true);
    try {
      const input: ExpenseInput = {
        description: expDesc,
        category: expCat,
        amount: Number(expAmount),
        date: expDate,
        notes: expNotes,
      };
      await saveExpense(uid, input, editingExpense?.id);
      setExpenseModalOpen(false);
    } finally {
      setSavingExp(false);
    }
  }

  async function handleCopyStatement() {
    const periodLabel = formatMonthYearLabel(monthFilter);
    const lines = [
      `LA FILMS — Extrato (${periodLabel})`,
      `Entradas: ${formatCurrency(visibleStatementTotals.totalIn)} | Saídas: ${formatCurrency(visibleStatementTotals.totalOut)} | Saldo: ${formatCurrency(visibleStatementTotals.net)}`,
      '',
      ...statementEntries.map((entry) => {
        const sign = entry.type === 'in' ? '+' : '-';
        const notePart = entry.note ? ` (${entry.note})` : '';
        return `${formatDateBR(entry.date)} | ${sign} ${formatCurrency(entry.amount)} | ${entry.title} · ${entry.categoryOrMethod}${notePart}`;
      }),
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopiedStatement(true);
    setTimeout(() => setCopiedStatement(false), 2000);
  }

  function handleExportStatementCsv() {
    const escapeCsv = (val: string) => `"${(val || '').replace(/"/g, '""')}"`;
    const header = ['Data', 'Tipo', 'Cliente / Descrição', 'Detalhe', 'Forma / Categoria', 'Observação', 'Valor'];
    const rows = statementEntries.map((entry) => [
      formatDateBR(entry.date),
      entry.type === 'in' ? 'Entrada' : 'Saída',
      entry.title,
      entry.subtitle,
      entry.categoryOrMethod,
      entry.note,
      (entry.type === 'in' ? entry.amount : -entry.amount).toFixed(2).replace('.', ','),
    ]);
    const csvContent =
      '\uFEFF' +
      [header, ...rows].map((cols) => cols.map(escapeCsv).join(';')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `extrato-${monthFilter === 'all' ? 'geral' : monthFilter}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function handleJumpToMonthStatement(monthKey: string) {
    setMonthFilter(monthKey);
    setStatementTypeFilter('all');
    setStatementMethodFilter('all');
    setHighlightStatement(true);
    setTimeout(() => {
      statementRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
    setTimeout(() => {
      setHighlightStatement(false);
    }, 2400);
  }

  return (
    <div className="space-y-6">
      {/* Filtro de Período */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={monthFilter === 'all' ? '' : monthFilter}
            onChange={(e) => setMonthFilter(e.target.value || 'all')}
            aria-label="Filtrar financeiro por mês"
            className="px-3 py-2 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#0D3B46]"
          />
          <button
            type="button"
            onClick={() =>
              setMonthFilter((prev) => (prev === 'all' ? getCurrentMonthKey() : 'all'))
            }
            className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
              monthFilter === 'all'
                ? 'bg-[#0D3B46] text-white border-[#0D3B46]'
                : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
            }`}
          >
            {monthFilter === 'all' ? 'Mostrando todos os meses' : 'Ver acumulado geral'}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowExpensesSection((s) => !s)}
          className="text-xs font-medium text-neutral-600 hover:text-neutral-900 underline cursor-pointer"
        >
          {showExpensesSection ? 'Ocultar seção de despesas' : 'Mostrar seção de despesas (opcional)'}
        </button>
      </div>

      {/* Cards de Resumo Financeiro */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">
            Entradas ({formatMonthYearLabel(monthFilter)})
          </div>
          <div className="text-2xl font-semibold font-mono-tabular text-emerald-700 mt-2">
            {formatCurrency(totalReceived)}
          </div>
          <div className="text-xs text-neutral-500 mt-1.5">
            {filteredPayments.length}{' '}
            {filteredPayments.length === 1 ? 'pagamento recebido' : 'pagamentos recebidos'}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Total a Receber (Geral)</div>
          <div className="text-2xl font-semibold font-mono-tabular text-rose-700 mt-2">
            {formatCurrency(totalPendingAll)}
          </div>
          <div className="text-xs text-neutral-500 mt-1.5">
            Saldos pendentes de clientes
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">
            Despesas ({formatMonthYearLabel(monthFilter)})
          </div>
          <div className="text-2xl font-semibold font-mono-tabular text-neutral-900 mt-2">
            {formatCurrency(totalExpenses)}
          </div>
          <div className="text-xs text-neutral-500 mt-1.5">
            Registro opcional de custos
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Saldo Líquido do Período</div>
          <div
            className={`text-2xl font-semibold font-mono-tabular mt-2 ${
              netCashflow >= 0 ? 'text-neutral-900' : 'text-rose-700'
            }`}
          >
            {formatCurrency(netCashflow)}
          </div>
          <div className="text-xs text-neutral-500 mt-1.5">Entradas menos despesas</div>
        </div>
      </div>

      {/* Extrato do Mês */}
      <div
        ref={statementRef}
        className={`bg-white rounded-xl overflow-hidden transition-colors border ${
          highlightStatement
            ? 'border-[#0D3B46] ring-2 ring-[#0D3B46]/20'
            : 'border-neutral-200'
        }`}
      >
        <div className="px-5 py-4 border-b border-neutral-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#0D3B46]" />
              <h3 className="text-base font-semibold text-neutral-900">
                Extrato de {formatMonthYearLabel(monthFilter)}
              </h3>
            </div>
            <p className="text-xs text-neutral-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>
                Entradas:{' '}
                <strong className="font-mono-tabular text-emerald-700">
                  {formatCurrency(visibleStatementTotals.totalIn)}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Saídas:{' '}
                <strong className="font-mono-tabular text-rose-700">
                  {formatCurrency(visibleStatementTotals.totalOut)}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Saldo:{' '}
                <strong
                  className={`font-mono-tabular ${
                    visibleStatementTotals.net >= 0 ? 'text-neutral-900' : 'text-rose-700'
                  }`}
                >
                  {formatCurrency(visibleStatementTotals.net)}
                </strong>
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-0.5 bg-neutral-100 rounded-lg">
              {(
                [
                  { id: 'all', label: 'Tudo' },
                  { id: 'in', label: 'Entradas' },
                  { id: 'out', label: 'Saídas' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setStatementTypeFilter(tab.id);
                    if (tab.id === 'out') setStatementMethodFilter('all');
                  }}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    statementTypeFilter === tab.id
                      ? 'bg-white text-neutral-900 shadow-xs'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {statementTypeFilter !== 'out' && (
              <select
                value={statementMethodFilter}
                onChange={(e) =>
                  setStatementMethodFilter(e.target.value as 'all' | PaymentMethod)
                }
                aria-label="Filtrar extrato por forma de pagamento"
                className="px-2.5 py-1.5 text-xs bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#0D3B46]"
              >
                <option value="all">Todas as formas</option>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            )}

            {statementEntries.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleCopyStatement}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50 cursor-pointer"
                >
                  {copiedStatement ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar extrato</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleExportStatementCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
              </>
            )}
          </div>
        </div>

        {statementEntries.length === 0 ? (
          <div className="p-8 text-center text-xs text-neutral-500">
            Nenhuma movimentação financeira registrada em {formatMonthYearLabel(monthFilter)}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50/70 text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
                  <th className="py-2.5 px-4">Data</th>
                  <th className="py-2.5 px-4">Lançamento</th>
                  <th className="py-2.5 px-4">Movimentação</th>
                  <th className="py-2.5 px-4 text-right">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {statementEntries.map((entry) => {
                  const clickable = Boolean(entry.linkedBooking);
                  return (
                    <tr
                      key={entry.id}
                      onClick={() => {
                        if (entry.linkedBooking) onSelectBooking(entry.linkedBooking);
                      }}
                      className={`transition-colors ${
                        clickable ? 'hover:bg-neutral-50 cursor-pointer' : ''
                      }`}
                    >
                      <td className="py-3 px-4 font-mono-tabular text-xs text-neutral-600 whitespace-nowrap">
                        {formatDateBR(entry.date)}
                      </td>
                      <td className="py-3 px-4 min-w-[200px]">
                        <div className="font-medium text-neutral-900">{entry.title}</div>
                        <div className="text-xs text-neutral-500 mt-0.5">
                          {entry.subtitle}
                          {entry.note ? ` · ${entry.note}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs">
                        {entry.type === 'in' ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                            <ArrowDownLeft className="w-3.5 h-3.5" />
                            <span>Entrada · {entry.categoryOrMethod}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-rose-700 font-medium">
                            <ArrowUpRight className="w-3.5 h-3.5" />
                            <span>Saída · {entry.categoryOrMethod}</span>
                          </span>
                        )}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono-tabular font-semibold whitespace-nowrap ${
                          entry.type === 'in' ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {entry.type === 'in' ? '+ ' : '- '}
                        {formatCurrency(entry.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Por Cliente + Pacotes Mais Vendidos */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-neutral-200">
            <h3 className="text-base font-semibold text-neutral-900">
              Recebido e A Receber por Cliente
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              Filtrado por agendamentos em {formatMonthYearLabel(monthFilter)}
            </p>
          </div>
          {clientFinancialReport.length === 0 ? (
            <div className="p-8 text-center text-xs text-neutral-500">
              Nenhum atendimento neste período.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 bg-neutral-50/70 text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
                    <th className="py-2.5 px-4">Cliente</th>
                    <th className="py-2.5 px-4 text-right">Acordado</th>
                    <th className="py-2.5 px-4 text-right">Já entrou</th>
                    <th className="py-2.5 px-4 text-right">Falta entrar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 text-sm">
                  {clientFinancialReport.map((row) => (
                    <tr
                      key={row.clientId}
                      onClick={() => onSelectBooking(row.latestBooking)}
                      className="hover:bg-neutral-50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-medium text-neutral-900">{row.clientName}</div>
                        <div className="text-xs text-neutral-500">
                          {row.bookingsCount}{' '}
                          {row.bookingsCount === 1 ? 'atendimento' : 'atendimentos'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-neutral-800 whitespace-nowrap">
                        {formatCurrency(row.totalContracted)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-emerald-700 whitespace-nowrap">
                        {formatCurrency(row.totalPaid)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular font-medium whitespace-nowrap">
                        <span
                          className={row.totalRemaining > 0 ? 'text-rose-700' : 'text-neutral-400'}
                        >
                          {formatCurrency(row.totalRemaining)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pacotes que mais vendem */}
        <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-5">
          <h3 className="text-base font-semibold text-neutral-900">Pacotes Mais Vendidos</h3>
          <p className="text-xs text-neutral-500 mt-0.5 mb-4">
            Desempenho geral por quantidade de contratos e receita
          </p>
          {topPackages.length === 0 ? (
            <p className="text-xs text-neutral-500 py-6 text-center">
              Ainda não há agendamentos registrados.
            </p>
          ) : (
            <div className="divide-y divide-neutral-100">
              {topPackages.map((item, idx) => (
                <div
                  key={`${item.name}-${idx}`}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-neutral-900 truncate">
                      {item.name}
                    </div>
                    <div className="text-xs text-neutral-500 mt-0.5">
                      {item.category} · {item.count}{' '}
                      {item.count === 1 ? 'contrato' : 'contratos'}
                    </div>
                  </div>
                  <div className="text-sm font-mono-tabular font-semibold text-neutral-900 shrink-0">
                    {formatCurrency(item.totalRevenue)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Histórico Mensal */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-200">
          <h3 className="text-base font-semibold text-neutral-900">
            Faturamento Mensal Consolidado
          </h3>
          <p className="text-xs text-neutral-500 mt-0.5">
            Clique em um mês para filtrar o painel acima
          </p>
        </div>
        {monthlySummary.length === 0 ? (
          <div className="p-8 text-center text-xs text-neutral-500">
            Sem histórico financeiro registrado ainda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50/70 text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
                  <th className="py-2.5 px-4">Mês</th>
                  <th className="py-2.5 px-4 text-right">Agendamentos</th>
                  <th className="py-2.5 px-4 text-right">Contratado</th>
                  <th className="py-2.5 px-4 text-right">Recebido</th>
                  <th className="py-2.5 px-4 text-right">Em aberto</th>
                  <th className="py-2.5 px-4 text-right">Despesas</th>
                  <th className="py-2.5 px-4 text-right">Líquido</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {monthlySummary.map((m) => (
                  <tr
                    key={m.monthKey}
                    onClick={() => handleJumpToMonthStatement(m.monthKey)}
                    className={`hover:bg-neutral-50 cursor-pointer transition-colors ${
                      monthFilter === m.monthKey ? 'bg-[#0D3B46]/5' : ''
                    }`}
                  >
                    <td className="py-3 px-4 font-medium text-neutral-900">
                      <div className="flex items-center gap-2">
                        <span>{formatMonthYearLabel(m.monthKey)}</span>
                        <span className="text-[11px] font-normal text-[#0D3B46] underline">
                          Ver extrato
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-neutral-700">
                      {m.count}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-neutral-800">
                      {formatCurrency(m.contracted)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-emerald-700 font-medium">
                      {formatCurrency(m.received)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-rose-700">
                      {formatCurrency(m.pending)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-neutral-600">
                      {formatCurrency(m.expenses)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-neutral-900">
                      {formatCurrency(m.net)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Seção Opcional de Despesas */}
      {showExpensesSection && (
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-neutral-900">
                Despesas do Estúdio e Eventos (Opcional)
              </h3>
              <p className="text-xs text-neutral-500 mt-0.5">
                Registre apenas se desejar controlar gastos como freelas, equipamentos ou deslocamentos
              </p>
            </div>
            {!readOnly && (
              <button
                type="button"
                onClick={openNewExpense}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0D3B46] rounded-lg hover:bg-[#092A32] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Registrar despesa</span>
              </button>
            )}
          </div>

          {filteredExpenses.length === 0 ? (
            <div className="p-8 text-center text-xs text-neutral-500">
              Nenhuma despesa registrada em {formatMonthYearLabel(monthFilter)}.
            </div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {filteredExpenses.map((exp) => (
                <div
                  key={exp.id}
                  className="px-5 py-3 flex items-center justify-between gap-4 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-neutral-900 truncate">{exp.description}</div>
                    <div className="text-xs text-neutral-500 mt-0.5">
                      <span className="font-mono-tabular">{formatDateBR(exp.date)}</span> ·{' '}
                      {exp.category}
                      {exp.notes ? ` · ${exp.notes}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono-tabular font-semibold text-neutral-900">
                      {formatCurrency(exp.amount)}
                    </span>
                    {!readOnly && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditExpense(exp)}
                          className="p-1.5 text-neutral-400 hover:text-neutral-800 cursor-pointer"
                          title="Editar despesa"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeExpense(uid, exp.id)}
                          className="p-1.5 text-neutral-400 hover:text-rose-700 cursor-pointer"
                          title="Excluir despesa"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal Despesa */}
      {expenseModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-neutral-950/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full sm:max-w-md sm:rounded-xl rounded-t-2xl border border-neutral-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-neutral-900">
                {editingExpense ? 'Editar Despesa' : 'Nova Despesa'}
              </h2>
              <button
                type="button"
                onClick={() => setExpenseModalOpen(false)}
                className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveExpense} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Descrição *
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.expenseDescription}
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  placeholder="Ex.: Diária de segundo cinegrafista"
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Categoria
                  </label>
                  <select
                    value={expCat}
                    onChange={(e) => setExpCat(e.target.value as ExpenseCategory)}
                    className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Valor (R$) *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Data *</label>
                <input
                  type="date"
                  required
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Observação (opcional)
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.expenseNotes}
                  value={expNotes}
                  onChange={(e) => setExpNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#0D3B46]"
                />
              </div>
              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setExpenseModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingExp}
                  className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-[#0D3B46] rounded-lg hover:bg-[#092A32] disabled:opacity-60 cursor-pointer"
                >
                  {savingExp && <Loader2 className="w-4 h-4 animate-spin" />}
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
