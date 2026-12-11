import React, { useState } from 'react';
import { ArrowRight, Bot, Pencil, Plus, Send, Trash2 } from 'lucide-react';
import { LEAD_STAGES } from '../data/seedData';
import {
  AutoReplyRule,
  AutoReplyTriggerType,
  KeywordMatchMode,
  Lead,
  LeadStage,
  WALog,
} from '../types/crm';
import { formatDateTimeID } from '../utils/format';

interface AutoReplyViewProps {
  rules: AutoReplyRule[];
  leads: Lead[];
  waLogs: WALog[];
  onSaveRule: (
    rule: Omit<AutoReplyRule, 'id' | 'hitCount'>,
    existingId?: string
  ) => void;
  onToggleRule: (id: string) => void;
  onDeleteRule: (id: string) => void;
  onSimulateIncomingWA: (leadId: string, incomingMessage: string) => Promise<{
    matchedRuleName?: string;
    replyText?: string;
  }>;
}

export function AutoReplyView({
  rules,
  leads,
  waLogs,
  onSaveRule,
  onToggleRule,
  onDeleteRule,
  onSimulateIncomingWA,
}: AutoReplyViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingRule, setEditingRule] = useState<AutoReplyRule | null>(null);

  const [name, setName] = useState('');
  const [triggerType, setTriggerType] = useState<AutoReplyTriggerType>('keyword');
  const [keywords, setKeywords] = useState('');
  const [matchMode, setMatchMode] = useState<KeywordMatchMode>('contains');
  const [targetStage, setTargetStage] = useState<LeadStage>('Closing');
  const [template, setTemplate] = useState('');
  const [delaySeconds, setDelaySeconds] = useState('3');
  const [active, setActive] = useState(true);

  const [simLeadId, setSimLeadId] = useState(leads[0]?.id || '');
  const [simText, setSimText] = useState('Halo kak, mau tanya harga dan paket CRM');
  const [simExchange, setSimExchange] = useState<{
    incoming: string;
    matchedRuleName?: string;
    replyText?: string;
  } | null>(null);
  const [simLoading, setSimLoading] = useState(false);

  const openCreateForm = () => {
    setEditingRule(null);
    setName('');
    setTriggerType('keyword');
    setKeywords('harga, promo, katalog');
    setMatchMode('contains');
    setTargetStage('Closing');
    setTemplate(
      'Halo {{nama}}, terima kasih sudah menghubungi saya! Untuk {{produk}}, saya siap kirimkan penawaran terbaiknya.'
    );
    setDelaySeconds('3');
    setActive(true);
    setShowForm(true);
  };

  const openEditForm = (rule: AutoReplyRule) => {
    setEditingRule(rule);
    setName(rule.name);
    setTriggerType(rule.triggerType);
    setKeywords(rule.keywords);
    setMatchMode(rule.matchMode);
    setTargetStage(rule.targetStage || 'Closing');
    setTemplate(rule.template);
    setDelaySeconds(String(rule.delaySeconds));
    setActive(rule.active);
    setShowForm(true);
  };

  const handleSubmitRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !template.trim()) return;
    onSaveRule(
      {
        name: name.trim(),
        triggerType,
        keywords: triggerType === 'keyword' ? keywords.trim() : '',
        matchMode: triggerType === 'keyword' ? matchMode : 'all',
        targetStage: triggerType === 'stage_change' ? targetStage : undefined,
        template: template.trim(),
        delaySeconds: Math.max(0, Number(delaySeconds) || 0),
        active,
      },
      editingRule?.id
    );
    setShowForm(false);
  };

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = simText.trim();
    if (!msg) return;
    setSimLoading(true);
    try {
      const res = await onSimulateIncomingWA(simLeadId || leads[0]?.id || '', msg);
      setSimExchange({
        incoming: msg,
        matchedRuleName: res.matchedRuleName,
        replyText: res.replyText,
      });
    } finally {
      setSimLoading(false);
    }
  };

  const describeCondition = (rule: AutoReplyRule) => {
    if (rule.triggerType === 'keyword') {
      if (rule.matchMode === 'all') return 'Setiap pesan WhatsApp masuk';
      return `Jika chat mengandung kata: "${rule.keywords}"`;
    }
    if (rule.triggerType === 'new_lead') {
      return 'Otomatis saat ada lead baru ditambahkan';
    }
    return `Otomatis saat tahap dipindah ke "${rule.targetStage || 'Closing'}"`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Balas WhatsApp Otomatis
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Atur respons otomatis instan berdasarkan kata kunci pesan, lead baru, atau perubahan tahap.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          Tambah Aturan
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmitRule}
          className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {editingRule ? 'Edit Aturan Auto-Reply' : 'Buat Aturan Auto-Reply Baru'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              Tutup
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Nama Aturan *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Balas Info Harga"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Kapan Aturan Berjalan?
              </label>
              <select
                value={triggerType}
                onChange={(e) => setTriggerType(e.target.value as AutoReplyTriggerType)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="keyword">Saat Ada Keyword Pesan Masuk</option>
                <option value="new_lead">Saat Lead Baru Ditambahkan</option>
                <option value="stage_change">Saat Tahap Pipeline Berubah</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Jeda Balasan (Detik)
              </label>
              <input
                type="number"
                min="0"
                max="60"
                value={delaySeconds}
                onChange={(e) => setDelaySeconds(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {triggerType === 'keyword' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Daftar Kata Kunci (pisahkan dengan koma)
                </label>
                <input
                  type="text"
                  value={keywords}
                  onChange={(e) => setKeywords(e.target.value)}
                  placeholder="harga, pricelist, diskon, paket"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Mode Pencocokan
                </label>
                <select
                  value={matchMode}
                  onChange={(e) => setMatchMode(e.target.value as KeywordMatchMode)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="contains">Mengandung Kata</option>
                  <option value="exact">Sama Persis</option>
                  <option value="all">Semua Pesan Masuk</option>
                </select>
              </div>
            </div>
          )}

          {triggerType === 'stage_change' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Saat Lead Dipindahkan ke Tahap
              </label>
              <select
                value={targetStage}
                onChange={(e) => setTargetStage(e.target.value as LeadStage)}
                className="w-full max-w-xs px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {LEAD_STAGES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Template Balasan WhatsApp *
              </label>
              <div className="flex items-center gap-1.5 flex-wrap">
                {['{{nama}}', '{{perusahaan}}', '{{produk}}', '{{nilai}}'].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setTemplate((prev) => `${prev} ${v}`)}
                    className="px-2 py-0.5 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              rows={3}
              required
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              Aktifkan aturan ini
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800"
              >
                Simpan Aturan
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Rules List with Clear Trigger -> Action Visuals */}
        <div className="xl:col-span-7 space-y-3.5">
          {rules.length === 0 ? (
            <div className="p-8 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-500">
              Belum ada aturan balas otomatis. Klik Tambah Aturan untuk memulai.
            </div>
          ) : (
            rules.map((rule) => (
              <div
                key={rule.id}
                className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        {rule.name}
                      </h3>
                      <span
                        className={`px-2 py-0.5 text-xs font-medium rounded-md border ${
                          rule.active
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                            : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                        }`}
                      >
                        {rule.active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleRule(rule.id)}
                      className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {rule.active ? 'Matikan' : 'Aktifkan'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditForm(rule)}
                      className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                      aria-label={`Edit ${rule.name}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRule(rule.id)}
                      className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      aria-label={`Hapus ${rule.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Clear Trigger -> Action Flow Line */}
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {describeCondition(rule)}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                  <span className="tabular-nums text-slate-500 dark:text-slate-400">
                    Balas otomatis ({rule.delaySeconds} detik) · {rule.hitCount}x terkirim
                  </span>
                </div>

                <p className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {rule.template}
                </p>
              </div>
            ))
          )}
        </div>

        {/* Interactive WhatsApp Chat Preview Simulator */}
        <div className="xl:col-span-5 space-y-5">
          <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-4">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-teal-600" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Simulasi Chat WhatsApp Otomatis
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Coba kirim pesan seolah-olah dari prospek untuk melihat balasan otomatis yang dihasilkan.
            </p>

            <form onSubmit={handleSimulate} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Pilih Pengirim (Prospek)
                </label>
                <select
                  value={simLeadId}
                  onChange={(e) => setSimLeadId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Pesan Masuk dari Prospek
                </label>
                <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                  {['Info harga paket', 'Bisa jadwalkan demo?', 'Halo kak'].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setSimText(sample)}
                      className="px-2 py-0.5 text-xs rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      &ldquo;{sample}&rdquo;
                    </button>
                  ))}
                </div>
                <textarea
                  rows={2}
                  value={simText}
                  onChange={(e) => setSimText(e.target.value)}
                  placeholder="Ketik pesan masuk, misal: Halo, info harga dan demo..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                disabled={simLoading}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50 transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                {simLoading ? 'Memproses Balasan...' : 'Kirim Simulasi Chat'}
              </button>
            </form>

            {/* Chat Preview Bubbles */}
            {simExchange && (
              <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex justify-start">
                  <div className="max-w-[85%] px-3.5 py-2 rounded-xl rounded-tl-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200">
                    <div className="text-[11px] font-medium text-slate-400 mb-0.5">
                      Pesan Masuk
                    </div>
                    {simExchange.incoming}
                  </div>
                </div>

                {simExchange.replyText ? (
                  <div className="flex justify-end">
                    <div className="max-w-[85%] px-3.5 py-2 rounded-xl rounded-tr-xs bg-teal-700 text-white text-xs leading-relaxed">
                      <div className="text-[11px] text-teal-100 mb-0.5">
                        Balasan Otomatis · {simExchange.matchedRuleName}
                      </div>
                      {simExchange.replyText}
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-500 dark:text-slate-400 text-center py-1">
                    Tidak ada aturan keyword aktif yang cocok dengan pesan ini.
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Log Aktivitas WhatsApp Terbaru
            </h2>
            <div className="space-y-2.5 max-h-64 overflow-y-auto">
              {waLogs.slice(0, 8).map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 text-xs"
                >
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {log.leadName} · {log.direction}
                    </span>
                    <span className="font-mono tabular-nums">{formatDateTimeID(log.timestamp)}</span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 line-clamp-2">{log.message}</p>
                  <div className="text-slate-400 mt-1">
                    {log.triggerLabel} · {log.status}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
