import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Download,
  ExternalLink,
  Kanban,
  List,
  MessageSquare,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { LEAD_SOURCES, LEAD_STAGES } from '../data/seedData';
import { Lead, LeadStage } from '../types/crm';
import {
  buildWaMeLink,
  exportLeadsToCSV,
  formatIDR,
  formatIDRCompact,
  formatShortDateID,
  getInitials,
} from '../utils/format';
import { StageTag } from './StageTag';

interface LeadsViewProps {
  leads: Lead[];
  onOpenAdd: () => void;
  onSelectLead: (lead: Lead) => void;
  onChangeStage: (leadId: string, stage: LeadStage) => void;
  onDeleteLead: (leadId: string) => void;
  onOpenSchedule: (leadIds: string[]) => void;
}

export function LeadsView({
  leads,
  onOpenAdd,
  onSelectLead,
  onChangeStage,
  onDeleteLead,
  onOpenSchedule,
}: LeadsViewProps) {
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<string>('Semua');
  const [sourceFilter, setSourceFilter] = useState<string>('Semua');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = { Semua: leads.length };
    LEAD_STAGES.forEach((s) => {
      counts[s] = leads.filter((l) => l.stage === s).length;
    });
    return counts;
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      if (stageFilter !== 'Semua' && lead.stage !== stageFilter) return false;
      if (sourceFilter !== 'Semua' && lead.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        lead.name.toLowerCase().includes(q) ||
        lead.company.toLowerCase().includes(q) ||
        lead.phone.toLowerCase().includes(q) ||
        lead.product.toLowerCase().includes(q)
      );
    });
  }, [leads, searchQuery, stageFilter, sourceFilter]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredLeads.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredLeads.map((l) => l.id));
    }
  };

  const totalFilteredValue = useMemo(
    () => filteredLeads.reduce((sum, l) => sum + l.dealValue, 0),
    [filteredLeads]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Manajemen Lead &amp; Pipeline
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {filteredLeads.length} prospek ditampilkan · Total estimasi {formatIDR(totalFilteredValue)}
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenSchedule(selectedIds)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-teal-700 text-teal-700 dark:text-teal-300 dark:border-teal-500 hover:bg-teal-50 dark:hover:bg-teal-950 transition-colors whitespace-nowrap shrink-0"
            >
              <CalendarClock className="w-3.5 h-3.5" />
              Jadwalkan WA ({selectedIds.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => exportLeadsToCSV(filteredLeads)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={onOpenAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Lead
          </button>
        </div>
      </div>

      {/* Clickable Pipeline Stage Tabs for 1-click overview & filtering */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(['Semua', ...LEAD_STAGES] as const).map((stage) => {
          const active = stageFilter === stage;
          return (
            <button
              key={stage}
              type="button"
              onClick={() => setStageFilter(stage)}
              className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <span>{stage}</span>
              <span
                className={`font-mono tabular-nums ${
                  active ? 'text-teal-100' : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {stageCounts[stage] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & View Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama klien, perusahaan, No. WA, atau produk..."
              className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            aria-label="Filter Sumber"
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="Semua">Semua Sumber</option>
            {LEAD_SOURCES.map((src) => (
              <option key={src} value={src}>
                Sumber: {src}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800 self-start xl:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'table'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            Daftar Tabel
          </button>
          <button
            type="button"
            onClick={() => setViewMode('kanban')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'kanban'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Kanban className="w-3.5 h-3.5" />
            Papan Kanban
          </button>
        </div>
      </div>

      {/* Empty State */}
      {filteredLeads.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <p className="text-base font-medium text-slate-900 dark:text-slate-100">
            Tidak ada data lead yang sesuai
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-4">
            Ubah filter tahap di atas atau tambahkan prospek baru untuk memulai pelacakan penjualan.
          </p>
          <button
            type="button"
            onClick={onOpenAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Lead Pertama
          </button>
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 pl-4 pr-2 w-9">
                    <input
                      type="checkbox"
                      checked={
                        filteredLeads.length > 0 && selectedIds.length === filteredLeads.length
                      }
                      onChange={toggleSelectAll}
                      aria-label="Pilih semua lead"
                      className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                    />
                  </th>
                  <th className="py-3 px-3">Prospek &amp; Perusahaan</th>
                  <th className="py-3 px-3">WhatsApp</th>
                  <th className="py-3 px-3">Produk / Paket</th>
                  <th className="py-3 px-3">Tahap</th>
                  <th className="py-3 px-3 text-right">Nilai Deal</th>
                  <th className="py-3 px-3">Masuk</th>
                  <th className="py-3 pl-3 pr-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filteredLeads.map((lead) => (
                  <tr
                    key={lead.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 pl-4 pr-2">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(lead.id)}
                        onChange={() => toggleSelect(lead.id)}
                        aria-label={`Pilih ${lead.name}`}
                        className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                      />
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => onSelectLead(lead)}
                        className="flex items-center gap-3 text-left group"
                      >
                        <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center text-xs font-semibold shrink-0">
                          {getInitials(lead.name)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 dark:text-slate-100 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors truncate">
                            {lead.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {lead.company} · {lead.source}
                          </div>
                        </div>
                      </button>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <a
                        href={buildWaMeLink(lead.phone)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono tabular-nums text-xs text-teal-700 dark:text-teal-400 hover:underline"
                        title="Buka chat di WhatsApp"
                      >
                        {lead.phone}
                        <ExternalLink className="w-3 h-3 opacity-70" />
                      </a>
                    </td>
                    <td className="py-3 px-3">
                      <div className="text-slate-800 dark:text-slate-200 max-w-[220px] truncate">
                        {lead.product}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={lead.stage}
                        onChange={(e) => onChangeStage(lead.id, e.target.value as LeadStage)}
                        aria-label={`Ubah tahap ${lead.name}`}
                        className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-600"
                      >
                        {LEAD_STAGES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatIDR(lead.dealValue)}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                      {formatShortDateID(lead.createdAt)}
                    </td>
                    <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onSelectLead(lead)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title="Detail & Kirim WA"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          Chat
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenSchedule([lead.id])}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title="Jadwalkan WA"
                        >
                          <CalendarClock className="w-3.5 h-3.5" />
                          Jadwal
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteLead(lead.id)}
                          className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          title="Hapus Lead"
                          aria-label={`Hapus ${lead.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Kanban Pipeline Board */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-3.5">
          {LEAD_STAGES.map((stage, stageIdx) => {
            const stageLeads = filteredLeads.filter((l) => l.stage === stage);
            const stageTotal = stageLeads.reduce((sum, l) => sum + l.dealValue, 0);
            return (
              <div
                key={stage}
                className="flex flex-col bg-slate-100/70 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl p-3 min-h-[400px]"
              >
                <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-200 dark:border-slate-800">
                  <StageTag stage={stage} />
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {stageLeads.length} · {formatIDRCompact(stageTotal)}
                  </span>
                </div>

                <div className="space-y-2.5 flex-1">
                  {stageLeads.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-400">Tidak ada lead</div>
                  ) : (
                    stageLeads.map((lead) => (
                      <div
                        key={lead.id}
                        className="p-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-teal-600/60 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectLead(lead)}
                          className="text-left w-full"
                        >
                          <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {lead.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {lead.company}
                          </div>
                          <div className="mt-2 text-xs font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-400">
                            {formatIDR(lead.dealValue)}
                          </div>
                          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                            {lead.source}
                          </div>
                        </button>

                        <div className="flex items-center justify-between pt-2 mt-2 border-t border-slate-100 dark:border-slate-800">
                          <button
                            type="button"
                            disabled={stageIdx === 0}
                            onClick={() => onChangeStage(lead.id, LEAD_STAGES[stageIdx - 1])}
                            className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 disabled:opacity-25"
                            title="Mundurkan tahap"
                            aria-label="Mundurkan tahap"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenSchedule([lead.id])}
                            className="text-xs font-medium text-slate-500 hover:text-teal-700 dark:hover:text-teal-400"
                          >
                            Jadwal WA
                          </button>
                          <button
                            type="button"
                            disabled={stageIdx === LEAD_STAGES.length - 1}
                            onClick={() => onChangeStage(lead.id, LEAD_STAGES[stageIdx + 1])}
                            className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 disabled:opacity-25"
                            title="Majukan tahap"
                            aria-label="Majukan tahap"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
