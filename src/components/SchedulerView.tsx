import React, { useMemo, useState } from 'react';
import { Clock, ExternalLink, Play, Plus, Send, Trash2 } from 'lucide-react';
import { ScheduledWA, ScheduledWAStatus } from '../types/crm';
import { buildWaMeLink, formatDateTimeID, formatRelativeTimeID } from '../utils/format';

interface SchedulerViewProps {
  scheduledMessages: ScheduledWA[];
  onOpenNewSchedule: () => void;
  onRunDueMessages: () => Promise<void>;
  onSendSingleNow: (id: string) => Promise<void>;
  onDeleteScheduled: (id: string) => void;
}

export function SchedulerView({
  scheduledMessages,
  onOpenNewSchedule,
  onRunDueMessages,
  onSendSingleNow,
  onDeleteScheduled,
}: SchedulerViewProps) {
  const [statusFilter, setStatusFilter] = useState<'Semua' | ScheduledWAStatus>('Semua');
  const [runningBatch, setRunningBatch] = useState(false);

  const nowTs = Date.now();

  const stats = useMemo(() => {
    const waiting = scheduledMessages.filter((m) => m.status === 'Terjadwal');
    const due = waiting.filter((m) => new Date(m.scheduledAt).getTime() <= nowTs);
    const sent = scheduledMessages.filter((m) => m.status === 'Terkirim');
    const failed = scheduledMessages.filter((m) => m.status === 'Gagal');
    return {
      waiting: waiting.length,
      due: due.length,
      sent: sent.length,
      failed: failed.length,
    };
  }, [scheduledMessages, nowTs]);

  const filtered = useMemo(() => {
    return [...scheduledMessages]
      .filter((m) => statusFilter === 'Semua' || m.status === statusFilter)
      .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  }, [scheduledMessages, statusFilter]);

  const handleRunDue = async () => {
    setRunningBatch(true);
    try {
      await onRunDueMessages();
    } finally {
      setRunningBatch(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Jadwal Pesan WhatsApp
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Antrean follow-up terjadwal yang otomatis dieksekusi oleh Time-Driven Trigger di Google Sheets.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            disabled={runningBatch || stats.due === 0}
            onClick={handleRunDue}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-teal-700 text-teal-700 dark:text-teal-300 dark:border-teal-500 hover:bg-teal-50 dark:hover:bg-teal-950 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            {runningBatch
              ? 'Mengirim Antrean...'
              : `Kirim Jatuh Tempo (${stats.due})`}
          </button>

          <button
            type="button"
            onClick={onOpenNewSchedule}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Jadwalkan Pesan WA
          </button>
        </div>
      </div>

      {/* Clear Action Callout when Due Messages Exist */}
      {stats.due > 0 && (
        <div className="p-4 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Clock className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0" />
            <div className="text-sm text-amber-950 dark:text-amber-200">
              Ada <span className="font-semibold tabular-nums">{stats.due} pesan</span> yang sudah
              melewati jadwal kirim dan siap diproses sekarang.
            </div>
          </div>
          <button
            type="button"
            disabled={runningBatch}
            onClick={handleRunDue}
            className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-amber-700 text-white hover:bg-amber-800 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Proses Sekarang
          </button>
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <div className="text-xs text-slate-500 dark:text-slate-400">Menunggu Jadwal</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {stats.waiting}
          </div>
        </div>
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <div className="text-xs text-slate-500 dark:text-slate-400">Jatuh Tempo (Siap Kirim)</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-1">
            {stats.due}
          </div>
        </div>
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <div className="text-xs text-slate-500 dark:text-slate-400">Sudah Terkirim</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
            {stats.sent}
          </div>
        </div>
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <div className="text-xs text-slate-500 dark:text-slate-400">Gagal</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-rose-700 dark:text-rose-400 mt-1">
            {stats.failed}
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg w-fit">
        {(['Semua', 'Terjadwal', 'Terkirim', 'Gagal'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              statusFilter === tab
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Queue Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Belum ada pesan WhatsApp terjadwal pada filter ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Waktu Kirim</th>
                  <th className="py-3 px-4">Penerima</th>
                  <th className="py-3 px-4">Isi Pesan</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filtered.map((item) => {
                  const isDue =
                    item.status === 'Terjadwal' && new Date(item.scheduledAt).getTime() <= nowTs;
                  const relLabel = formatRelativeTimeID(item.scheduledAt);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono tabular-nums text-xs font-medium text-slate-900 dark:text-slate-100">
                          {formatDateTimeID(item.scheduledAt)}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {item.status === 'Terjadwal' ? `${relLabel} · ` : ''}
                          {item.sourceLabel}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {item.leadName}
                        </div>
                        <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {item.phone}
                        </div>
                      </td>
                      <td className="py-3 px-4 max-w-md">
                        <p className="text-slate-700 dark:text-slate-300 line-clamp-2 leading-relaxed">
                          {item.message}
                        </p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-md border ${
                            item.status === 'Terkirim'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                              : item.status === 'Gagal'
                              ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                              : isDue
                              ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
                              : 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800'
                          }`}
                        >
                          {isDue ? 'Jatuh Tempo' : item.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {item.status !== 'Terkirim' && (
                            <button
                              type="button"
                              onClick={() => onSendSingleNow(item.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-teal-700 text-white hover:bg-teal-800 transition-colors"
                              title="Kirim Sekarang"
                            >
                              <Send className="w-3 h-3" />
                              Kirim
                            </button>
                          )}
                          <a
                            href={buildWaMeLink(item.phone, item.message)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Buka di WhatsApp Web/App"
                          >
                            wa.me
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          <button
                            type="button"
                            onClick={() => onDeleteScheduled(item.id)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            aria-label={`Hapus jadwal ${item.leadName}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
