import React, { useState } from 'react';
import { CalendarClock, ExternalLink, Mail, MessageSquare, Pencil, Phone, Send, X } from 'lucide-react';
import { LEAD_STAGES } from '../data/seedData';
import { Lead, LeadStage, WALog } from '../types/crm';
import { buildWaMeLink, formatDateTimeID, formatIDR } from '../utils/format';
import { StageTag } from './StageTag';

interface LeadDetailDrawerProps {
  lead: Lead | null;
  logs: WALog[];
  onClose: () => void;
  onEdit: (lead: Lead) => void;
  onChangeStage: (leadId: string, stage: LeadStage) => void;
  onSendQuickWA: (lead: Lead, message: string) => Promise<void>;
  onOpenSchedule: (leadId: string) => void;
}

export function LeadDetailDrawer({
  lead,
  logs,
  onClose,
  onEdit,
  onChangeStage,
  onSendQuickWA,
  onOpenSchedule,
}: LeadDetailDrawerProps) {
  const [quickMessage, setQuickMessage] = useState('');
  const [sending, setSending] = useState(false);

  if (!lead) return null;

  const leadLogs = logs
    .filter((l) => l.leadId === lead.id || l.phone === lead.phone)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickMessage.trim()) return;
    setSending(true);
    try {
      await onSendQuickWA(lead, quickMessage.trim());
      setQuickMessage('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/40 backdrop-blur-[1px]">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full flex flex-col">
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
                {lead.name}
              </h2>
              <StageTag stage={lead.stage} />
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {lead.company} · {lead.source}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(lead)}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Edit lead"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Tutup panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="grid grid-cols-2 gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Estimasi Nilai Deal</div>
              <div className="text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {formatIDR(lead.dealValue)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Produk / Paket</div>
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-1">
                {lead.product}
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <Phone className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="font-mono tabular-nums">{lead.phone}</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 truncate">
              <Mail className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="truncate">{lead.email || '—'}</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
              Ubah Tahap Pipeline
            </label>
            <div className="grid grid-cols-3 gap-2">
              {LEAD_STAGES.map((stage) => (
                <button
                  key={stage}
                  type="button"
                  onClick={() => onChangeStage(lead.id, stage)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    lead.stage === stage
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-teal-600'
                  }`}
                >
                  {stage}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Catatan Sales
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {lead.notes || 'Belum ada catatan untuk prospek ini.'}
            </p>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-teal-600" />
                Kirim Pesan WhatsApp
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenSchedule(lead.id)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <CalendarClock className="w-3.5 h-3.5" />
                  Jadwalkan
                </button>
                <a
                  href={buildWaMeLink(lead.phone, `Halo ${lead.name}, terima kasih telah menghubungi kami.`)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  wa.me
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            <form onSubmit={handleSend} className="space-y-2">
              <textarea
                rows={3}
                value={quickMessage}
                onChange={(e) => setQuickMessage(e.target.value)}
                placeholder={`Tulis pesan WhatsApp langsung untuk ${lead.name}...`}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={sending || !quickMessage.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  {sending ? 'Mengirim...' : 'Kirim WA Sekarang'}
                </button>
              </div>
            </form>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Riwayat Pesan WhatsApp ({leadLogs.length})
            </h3>
            {leadLogs.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Belum ada riwayat pesan WhatsApp untuk prospek ini.
              </p>
            ) : (
              <div className="space-y-2.5">
                {leadLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-sm"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
                      <span>
                        {log.direction === 'Masuk' ? 'Masuk dari Lead' : 'Keluar'} · {log.triggerLabel}
                      </span>
                      <span className="font-mono tabular-nums">{formatDateTimeID(log.timestamp)}</span>
                    </div>
                    <p className="text-slate-800 dark:text-slate-200 leading-relaxed">{log.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
