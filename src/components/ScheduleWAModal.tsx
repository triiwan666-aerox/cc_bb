import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { renderWATemplate } from '../data/seedData';
import { AutoReplyRule, Lead } from '../types/crm';
import { toLocalDateTimeInputValue } from '../utils/format';

interface ScheduleWAModalProps {
  isOpen: boolean;
  leads: Lead[];
  initialLeadIds: string[];
  rules: AutoReplyRule[];
  onClose: () => void;
  onSchedule: (items: Array<{ lead: Lead; message: string; scheduledAt: string }>) => void;
}

export function ScheduleWAModal({
  isOpen,
  leads,
  initialLeadIds,
  rules,
  onClose,
  onSchedule,
}: ScheduleWAModalProps) {
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [messageTemplate, setMessageTemplate] = useState(
    'Halo {{nama}}, menindaklanjuti kebutuhan {{produk}} untuk {{perusahaan}}, apakah ada waktu diskusi hari ini?'
  );
  const [scheduledLocal, setScheduledLocal] = useState(toLocalDateTimeInputValue());

  useEffect(() => {
    if (isOpen) {
      if (initialLeadIds.length > 0) {
        setSelectedLeadIds(initialLeadIds);
      } else if (leads.length > 0) {
        setSelectedLeadIds([leads[0].id]);
      }
      setScheduledLocal(toLocalDateTimeInputValue());
    }
  }, [isOpen, initialLeadIds, leads]);

  const selectedLeads = useMemo(
    () => leads.filter((l) => selectedLeadIds.includes(l.id)),
    [leads, selectedLeadIds]
  );

  const previewText = useMemo(() => {
    const sample = selectedLeads[0] ?? leads[0];
    if (!sample) return messageTemplate;
    return renderWATemplate(messageTemplate, sample);
  }, [messageTemplate, selectedLeads, leads]);

  if (!isOpen) return null;

  const toggleLead = (id: string) => {
    setSelectedLeadIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedLeads.length === 0 || !messageTemplate.trim() || !scheduledLocal) return;
    const isoTime = new Date(scheduledLocal).toISOString();
    onSchedule(
      selectedLeads.map((lead) => ({
        lead,
        message: renderWATemplate(messageTemplate, lead),
        scheduledAt: isoTime,
      }))
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="schedule-modal-title"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 id="schedule-modal-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Jadwalkan Pesan WhatsApp
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Tutup modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Penerima Lead ({selectedLeadIds.length} dipilih)
              </label>
              <button
                type="button"
                onClick={() =>
                  setSelectedLeadIds(
                    selectedLeadIds.length === leads.length ? [] : leads.map((l) => l.id)
                  )
                }
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
              >
                {selectedLeadIds.length === leads.length ? 'Batal Pilih Semua' : 'Pilih Semua Lead'}
              </button>
            </div>
            <div className="max-h-36 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800">
              {leads.map((lead) => (
                <label
                  key={lead.id}
                  className="flex items-center justify-between px-3 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={selectedLeadIds.includes(lead.id)}
                      onChange={() => toggleLead(lead.id)}
                      className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                    />
                    <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                      {lead.name}
                    </span>
                    <span className="text-xs text-slate-500 truncate">· {lead.company}</span>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0 ml-2">
                    {lead.phone}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Waktu Pengiriman (Apps Script Trigger)
              </label>
              <input
                type="datetime-local"
                required
                value={scheduledLocal}
                onChange={(e) => setScheduledLocal(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Gunakan Template Cepat
              </label>
              <select
                defaultValue=""
                onChange={(e) => {
                  const found = rules.find((r) => r.id === e.target.value);
                  if (found) setMessageTemplate(found.template);
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="">-- Pilih template aturan --</option>
                {rules.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Isi Pesan (Variabel Dinamis)
              </label>
              <div className="flex items-center gap-1.5 flex-wrap">
                {['{{nama}}', '{{perusahaan}}', '{{produk}}', '{{nilai}}'].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setMessageTemplate((prev) => `${prev} ${v}`)}
                    className="px-2 py-0.5 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              rows={4}
              required
              value={messageTemplate}
              onChange={(e) => setMessageTemplate(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Pratinjau Pesan (Contoh: {selectedLeads[0]?.name || 'Lead Pertama'})
            </div>
            <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
              {previewText}
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={selectedLeads.length === 0}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              Simpan ke Antrean ({selectedLeads.length})
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
