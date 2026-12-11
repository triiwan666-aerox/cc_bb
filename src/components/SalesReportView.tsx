import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  MessageSquare,
  Printer,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react';
import { LEAD_STAGES } from '../data/seedData';
import { ActiveTab, Lead, ScheduledWA, WALog } from '../types/crm';
import {
  exportLeadsToCSV,
  formatIDR,
  formatIDRCompact,
  formatShortDateID,
  getInitials,
} from '../utils/format';
import { StageTag } from './StageTag';

interface SalesReportViewProps {
  leads: Lead[];
  scheduledMessages: ScheduledWA[];
  waLogs: WALog[];
  monthlyTarget: number;
  isSheetConnected: boolean;
  onUpdateTarget: (newTarget: number) => void;
  onSelectLead: (lead: Lead) => void;
  onNavigateTab: (tab: ActiveTab) => void;
}

type PeriodOption = '7d' | '30d' | '90d' | 'all';

export function SalesReportView({
  leads,
  scheduledMessages,
  waLogs,
  monthlyTarget,
  isSheetConnected,
  onUpdateTarget,
  onSelectLead,
  onNavigateTab,
}: SalesReportViewProps) {
  const [period, setPeriod] = useState<PeriodOption>('all');
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetInput, setTargetInput] = useState(String(monthlyTarget));
  const [hoveredWeekIdx, setHoveredWeekIdx] = useState<number | null>(null);

  const filteredLeads = useMemo(() => {
    if (period === 'all') return leads;
    const days = period === '7d' ? 7 : period === '30d' ? 30 : 90;
    const cutoff = Date.now() - days * 24 * 3600 * 1000;
    return leads.filter((l) => new Date(l.createdAt).getTime() >= cutoff);
  }, [leads, period]);

  const metrics = useMemo(() => {
    const wonLeads = filteredLeads.filter((l) => l.stage === 'Closing');
    const activeLeads = filteredLeads.filter(
      (l) => l.stage !== 'Closing' && l.stage !== 'Batal'
    );
    const lostLeads = filteredLeads.filter((l) => l.stage === 'Batal');

    const totalRevenue = wonLeads.reduce((sum, l) => sum + l.dealValue, 0);
    const pipelineValue = activeLeads.reduce((sum, l) => sum + l.dealValue, 0);
    const closedCount = wonLeads.length + lostLeads.length;
    const winRate =
      filteredLeads.length > 0
        ? (wonLeads.length / Math.max(1, closedCount || filteredLeads.length)) * 100
        : 0;
    const avgDeal = wonLeads.length > 0 ? totalRevenue / wonLeads.length : 0;
    const targetProgress =
      monthlyTarget > 0 ? Math.min(100, (totalRevenue / monthlyTarget) * 100) : 0;

    return {
      wonLeads,
      activeLeads,
      totalRevenue,
      pipelineValue,
      winRate,
      avgDeal,
      targetProgress,
    };
  }, [filteredLeads, monthlyTarget]);

  // Build 4-week revenue & pipeline trend buckets for crisp SVG chart
  const weeklyTrend = useMemo(() => {
    const now = Date.now();
    const buckets = [
      { label: 'Minggu 1', minDays: 21, maxDays: 3650, won: 0, pipeline: 0, count: 0 },
      { label: 'Minggu 2', minDays: 14, maxDays: 21, won: 0, pipeline: 0, count: 0 },
      { label: 'Minggu 3', minDays: 7, maxDays: 14, won: 0, pipeline: 0, count: 0 },
      { label: 'Minggu Ini', minDays: 0, maxDays: 7, won: 0, pipeline: 0, count: 0 },
    ];

    filteredLeads.forEach((lead) => {
      const ageDays = Math.max(
        0,
        (now - new Date(lead.createdAt).getTime()) / (24 * 3600 * 1000)
      );
      const bucket =
        buckets.find((b) => ageDays >= b.minDays && ageDays < b.maxDays) || buckets[0];
      bucket.count += 1;
      if (lead.stage === 'Closing') {
        bucket.won += lead.dealValue;
      } else if (lead.stage !== 'Batal') {
        bucket.pipeline += lead.dealValue;
      }
    });

    const maxVal = Math.max(10_000_000, ...buckets.map((b) => b.won + b.pipeline));
    return { buckets, maxVal };
  }, [filteredLeads]);

  const stageBreakdown = useMemo(() => {
    const stages = LEAD_STAGES.map((stage) => {
      const items = filteredLeads.filter((l) => l.stage === stage);
      const value = items.reduce((sum, l) => sum + l.dealValue, 0);
      return { stage, count: items.length, value };
    });
    const maxVal = Math.max(1, ...stages.map((s) => s.value));
    return { stages, maxVal };
  }, [filteredLeads]);

  const sourceBreakdown = useMemo(() => {
    const map = new Map<string, { count: number; won: number; value: number }>();
    filteredLeads.forEach((l) => {
      const current = map.get(l.source) || { count: 0, won: 0, value: 0 };
      current.count += 1;
      if (l.stage === 'Closing') {
        current.won += 1;
        current.value += l.dealValue;
      }
      map.set(l.source, current);
    });
    return Array.from(map.entries())
      .map(([source, data]) => ({ source, ...data }))
      .sort((a, b) => b.value - a.value || b.count - a.count);
  }, [filteredLeads]);

  const productBreakdown = useMemo(() => {
    const map = new Map<string, { total: number; won: number; revenue: number }>();
    filteredLeads.forEach((l) => {
      const key = l.product || 'Lainnya';
      const current = map.get(key) || { total: 0, won: 0, revenue: 0 };
      current.total += 1;
      if (l.stage === 'Closing') {
        current.won += 1;
        current.revenue += l.dealValue;
      }
      map.set(key, current);
    });
    return Array.from(map.entries())
      .map(([product, data]) => ({ product, ...data }))
      .sort((a, b) => b.revenue - a.revenue || b.total - a.total)
      .slice(0, 6);
  }, [filteredLeads]);

  const pendingScheduled = scheduledMessages.filter((s) => s.status === 'Terjadwal').length;
  const dueNow = scheduledMessages.filter(
    (s) => s.status === 'Terjadwal' && new Date(s.scheduledAt).getTime() <= Date.now()
  ).length;
  const totalAutoReplied = waLogs.filter((l) => l.direction === 'Keluar').length;

  const handleSaveTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(targetInput);
    if (!Number.isNaN(val) && val > 0) {
      onUpdateTarget(val);
    }
    setEditingTarget(false);
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Ringkasan &amp; Laporan Penjualan
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            Pantau performa omzet, prospek aktif, dan otomatisasi WhatsApp dalam satu layar.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap no-print">
          <div className="flex items-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            {(
              [
                ['7d', '7 Hari'],
                ['30d', '30 Hari'],
                ['90d', '90 Hari'],
                ['all', 'Semua'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPeriod(key)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  period === key
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => exportLeadsToCSV(filteredLeads, 'laporan-penjualan-sheetflow.csv')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Ekspor CSV
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak
          </button>
        </div>
      </div>

      {/* Quick Action Workflow Guide (Makes CRM immediately clear) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 no-print">
        <button
          type="button"
          onClick={() => onNavigateTab('leads')}
          className="text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-600/60 transition-colors flex items-start justify-between gap-3 group"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                1. Kelola Prospek
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {metrics.activeLeads.length} lead aktif menunggu follow-up
              </p>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-teal-700 dark:group-hover:text-teal-400 shrink-0 mt-0.5" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('scheduler')}
          className="text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-600/60 transition-colors flex items-start justify-between gap-3 group"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                2. Otomatis &amp; Jadwal WA
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {pendingScheduled} terjadwal{dueNow > 0 ? ` (${dueNow} siap kirim)` : ''} · {totalAutoReplied} log
              </p>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-teal-700 dark:group-hover:text-teal-400 shrink-0 mt-0.5" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('appsscript')}
          className="text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-600/60 transition-colors flex items-start justify-between gap-3 group"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                3. Google Sheets Apps Script
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isSheetConnected
                  ? 'Terhubung & siap sinkronisasi'
                  : 'Mode lokal · Klik untuk hubungkan Sheet'}
              </p>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-teal-700 dark:group-hover:text-teal-400 shrink-0 mt-0.5" />
        </button>
      </div>

      {/* 4-column KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Omzet Closing</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setTargetInput(String(monthlyTarget));
                setEditingTarget(!editingTarget);
              }}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline no-print"
            >
              {editingTarget ? 'Batal' : 'Ubah Target'}
            </button>
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-2">
            {formatIDR(metrics.totalRevenue)}
          </div>
          {editingTarget ? (
            <form onSubmit={handleSaveTarget} className="mt-2.5 flex items-center gap-2">
              <input
                type="number"
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                className="w-full px-2.5 py-1 text-xs font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <button
                type="submit"
                className="px-2.5 py-1 text-xs font-medium rounded bg-teal-700 text-white"
              >
                Simpan
              </button>
            </form>
          ) : (
            <div className="mt-3">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5 tabular-nums">
                <span>Target {formatIDRCompact(monthlyTarget)}</span>
                <span className="font-medium text-emerald-700 dark:text-emerald-400">
                  {metrics.targetProgress.toFixed(0)}% tercapai
                </span>
              </div>
              <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                  style={{ width: `${metrics.targetProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <TrendingUp className="w-4 h-4 text-teal-600" />
            <span>Potensi Pipeline Aktif</span>
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-2">
            {formatIDR(metrics.pipelineValue)}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 tabular-nums">
            Dari {metrics.activeLeads.length} prospek di tahap Baru s/d Negosiasi
          </p>
        </div>

        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Target className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>Tingkat Closing (Win Rate)</span>
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-2">
            {metrics.winRate.toFixed(1)}%
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 tabular-nums">
            {metrics.wonLeads.length} deal berhasil dari {filteredLeads.length} total lead
          </p>
        </div>

        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Award className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>Rata-Rata Nilai Deal</span>
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-2">
            {formatIDR(metrics.avgDeal)}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 tabular-nums">
            Rata-rata omzet per transaksi Closing
          </p>
        </div>
      </div>

      {/* Visual Analytics Row: Weekly Trend Chart + Stage Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Weekly Revenue & Pipeline SVG Column Chart */}
        <div className="lg:col-span-6 p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col justify-between">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Tren Penjualan &amp; Pipeline Mingguan
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Perbandingan omzet Closing terhadap nilai prospek aktif
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" />
                Closing
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-teal-600/35 dark:bg-teal-500/40" />
                Pipeline
              </span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-4 items-end h-52 pt-4 pb-2 border-b border-slate-200 dark:border-slate-800">
            {weeklyTrend.buckets.map((bucket, idx) => {
              const wonPct = Math.round((bucket.won / weeklyTrend.maxVal) * 100);
              const pipePct = Math.round((bucket.pipeline / weeklyTrend.maxVal) * 100);
              const active = hoveredWeekIdx === idx;
              return (
                <div
                  key={bucket.label}
                  onMouseEnter={() => setHoveredWeekIdx(idx)}
                  onMouseLeave={() => setHoveredWeekIdx(null)}
                  className="h-full flex flex-col items-center justify-end gap-2 relative cursor-default"
                >
                  {active && (
                    <div className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full z-10 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs whitespace-nowrap shadow-md pointer-events-none tabular-nums">
                      <div className="font-semibold">{bucket.label} ({bucket.count} lead)</div>
                      <div>Closing: {formatIDRCompact(bucket.won)}</div>
                      <div>Pipeline: {formatIDRCompact(bucket.pipeline)}</div>
                    </div>
                  )}
                  <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {formatIDRCompact(bucket.won + bucket.pipeline)}
                  </div>
                  <div className="w-full max-w-[54px] flex-1 flex flex-col justify-end gap-0.5">
                    {bucket.pipeline > 0 && (
                      <div
                        className="w-full rounded-t-md bg-teal-600/30 dark:bg-teal-500/35 transition-all duration-300"
                        style={{ height: `${Math.max(8, pipePct)}%` }}
                      />
                    )}
                    {bucket.won > 0 && (
                      <div
                        className={`w-full ${
                          bucket.pipeline > 0 ? 'rounded-b-md' : 'rounded-md'
                        } bg-emerald-600 transition-all duration-300`}
                        style={{ height: `${Math.max(8, wonPct)}%` }}
                      />
                    )}
                    {bucket.won === 0 && bucket.pipeline === 0 && (
                      <div className="w-full h-1.5 rounded bg-slate-200 dark:bg-slate-800" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-4 gap-4 pt-2.5 text-center">
            {weeklyTrend.buckets.map((bucket) => (
              <div key={bucket.label}>
                <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {bucket.label}
                </div>
                <div className="text-xs text-slate-400 tabular-nums">{bucket.count} lead</div>
              </div>
            ))}
          </div>
        </div>

        {/* Stage Distribution */}
        <div className="lg:col-span-6 p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <div className="mb-5">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Posisi Prospek di Setiap Tahap
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Membantu tim sales memprioritaskan prospek bernilai tinggi di tahap Negosiasi
            </p>
          </div>

          <div className="space-y-3.5">
            {stageBreakdown.stages.map((item) => {
              const widthPct = Math.max(4, (item.value / stageBreakdown.maxVal) * 100);
              return (
                <div key={item.stage}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <div className="flex items-center gap-2">
                      <StageTag stage={item.stage} />
                      <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                        {item.count} prospek
                      </span>
                    </div>
                    <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                      {formatIDR(item.value)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-md overflow-hidden">
                    <div
                      className={`h-full rounded-md transition-all duration-300 ${
                        item.stage === 'Closing'
                          ? 'bg-emerald-600'
                          : item.stage === 'Batal'
                          ? 'bg-rose-400 dark:bg-rose-600'
                          : 'bg-teal-700/85 dark:bg-teal-500/85'
                      }`}
                      style={{ width: `${item.value === 0 ? 0 : widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Source & Sales Rep Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
            Efektivitas Sumber Lead
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Channel mana yang menghasilkan Closing terbesar
          </p>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {sourceBreakdown.map((row) => (
              <div key={row.source} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <div className="font-medium text-slate-800 dark:text-slate-200">
                    {row.source}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {row.count} prospek masuk · {row.won} closing
                  </div>
                </div>
                <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {formatIDR(row.value)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
            Produk &amp; Paket Terlaris
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Layanan dengan nilai Closing tertinggi
          </p>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {productBreakdown.map((item) => (
              <div key={item.product} className="py-3 flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <div className="font-medium text-slate-800 dark:text-slate-200 truncate">
                    {item.product}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {item.won} closing dari {item.total} prospek
                  </div>
                </div>
                <div className="font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-400 shrink-0">
                  {formatIDR(item.revenue)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Closed Deals Ledger */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Daftar Transaksi Closing ({metrics.wonLeads.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Klik baris untuk melihat detail prospek dan riwayat chat WhatsApp
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
            Total {formatIDR(metrics.totalRevenue)}
          </span>
        </div>

        {metrics.wonLeads.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Belum ada transaksi dengan status Closing pada periode ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-6">Klien / Perusahaan</th>
                  <th className="py-3 px-4">Produk</th>
                  <th className="py-3 px-4">Sumber</th>
                  <th className="py-3 px-4">Tanggal Update</th>
                  <th className="py-3 px-6 text-right">Nilai Closing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {metrics.wonLeads.map((deal) => (
                  <tr
                    key={deal.id}
                    onClick={() => onSelectLead(deal)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-6">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {deal.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {deal.company}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{deal.product}</td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400">
                      {deal.source}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatShortDateID(deal.updatedAt)}
                    </td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                      {formatIDR(deal.dealValue)}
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
