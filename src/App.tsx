import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Bot,
  CalendarClock,
  FileSpreadsheet,
  Menu,
  Moon,
  Package,
  Plus,
  RefreshCw,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { LeadDetailDrawer } from './components/LeadDetailDrawer';
import { LeadModal } from './components/LeadModal';
import { LeadsView } from './components/LeadsView';
import { ProductsView } from './components/ProductsView';
import { SalesReportView } from './components/SalesReportView';
import { ScheduleWAModal } from './components/ScheduleWAModal';
import { SchedulerView } from './components/SchedulerView';
import { AutoReplyView } from './components/AutoReplyView';
import { AppsScriptView } from './components/AppsScriptView';
import { INITIAL_CRM_STATE, renderWATemplate } from './data/seedData';
import { callAppsScript, dispatchWhatsAppMessage } from './services/crmApi';
import {
  ActiveTab,
  AppsScriptConfig,
  AutoReplyRule,
  CRMState,
  Lead,
  LeadStage,
  ProductItem,
  ScheduledWA,
  WALog,
} from './types/crm';

const STORAGE_KEY = 'sheetflow_crm_state_v1';
const THEME_KEY = 'sheetflow_crm_theme_v1';

const NAV_ITEMS: Array<{ id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'reports', label: 'Laporan Penjualan', icon: BarChart3 },
  { id: 'leads', label: 'Manajemen Lead', icon: Users },
  { id: 'products', label: 'Produk & Paket', icon: Package },
  { id: 'autoreply', label: 'Balas WA Otomatis', icon: Bot },
  { id: 'scheduler', label: 'Jadwal Pesan WA', icon: CalendarClock },
  { id: 'appsscript', label: 'Apps Script & Sheet', icon: FileSpreadsheet },
];

export default function App() {
  const [state, setState] = useState<CRMState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<CRMState>;
        return {
          ...INITIAL_CRM_STATE,
          ...parsed,
          products:
            Array.isArray(parsed.products) && parsed.products.length > 0
              ? parsed.products
              : INITIAL_CRM_STATE.products,
        };
      }
    } catch {
      // Fallback to initial seed
    }
    return INITIAL_CRM_STATE;
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('reports');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [leadModalOpen, setLeadModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);

  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleLeadIds, setScheduleLeadIds] = useState<string[]>([]);

  const [syncBusy, setSyncBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem(THEME_KEY, 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem(THEME_KEY, 'light');
    }
  }, [darkMode]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((current) => (current === msg ? null : current));
    }, 3600);
  };

  const selectedLead = state.leads.find((l) => l.id === selectedLeadId) || null;

  const triggerAutoReplyForEvent = async (
    triggerType: 'new_lead' | 'stage_change',
    lead: Lead
  ) => {
    const matchingRules = state.autoReplyRules.filter((rule) => {
      if (!rule.active || rule.triggerType !== triggerType) return false;
      if (triggerType === 'stage_change' && rule.targetStage !== lead.stage) return false;
      return true;
    });

    if (matchingRules.length === 0) return;

    const rule = matchingRules[0];
    const replyText = renderWATemplate(rule.template, lead);
    const dispatchRes = await dispatchWhatsAppMessage(state.config, lead.phone, replyText);

    const logEntry: WALog = {
      id: `log_${Date.now()}`,
      leadId: lead.id,
      leadName: lead.name,
      phone: lead.phone,
      direction: 'Keluar',
      message: replyText,
      triggerLabel: `Auto-Reply: ${rule.name}`,
      status: dispatchRes.ok ? 'Terkirim' : 'Gagal',
      timestamp: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      waLogs: [logEntry, ...prev.waLogs],
      autoReplyRules: prev.autoReplyRules.map((r) =>
        r.id === rule.id ? { ...r, hitCount: r.hitCount + 1 } : r
      ),
    }));

    showToast(
      `Balas WA otomatis "${rule.name}" ${dispatchRes.ok ? 'terkirim' : 'gagal'} ke ${lead.name}.`
    );
  };

  const syncIfAutoEnabled = async (nextState: CRMState) => {
    if (!nextState.config.autoSync || !nextState.config.webAppUrl.trim()) return;
    try {
      const res = await callAppsScript(nextState.config, 'pushAll', {
        leads: nextState.leads,
        products: nextState.products,
        autoReplyRules: nextState.autoReplyRules,
        scheduledMessages: nextState.scheduledMessages,
        waLogs: nextState.waLogs,
      });
      if (res.ok) {
        setState((prev) => ({
          ...prev,
          config: {
            ...prev.config,
            connectionStatus: 'Terhubung',
            lastSyncAt: res.syncedAt || new Date().toISOString(),
          },
        }));
      }
    } catch {
      // Ignore silent auto-sync failure
    }
  };

  const handleSaveLead = (
    data: Omit<Lead, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    const now = new Date().toISOString();
    let savedLead: Lead;
    let isNew = false;
    let stageChanged = false;

    if (existingId) {
      const prevLead = state.leads.find((l) => l.id === existingId);
      stageChanged = Boolean(prevLead && prevLead.stage !== data.stage);
      savedLead = {
        ...data,
        id: existingId,
        createdAt: prevLead?.createdAt || now,
        updatedAt: now,
      };
      const nextState: CRMState = {
        ...state,
        leads: state.leads.map((l) => (l.id === existingId ? savedLead : l)),
      };
      setState(nextState);
      syncIfAutoEnabled(nextState);
      showToast(`Data lead ${savedLead.name} diperbarui.`);
    } else {
      isNew = true;
      savedLead = {
        ...data,
        id: `ld_${Date.now()}`,
        createdAt: now,
        updatedAt: now,
      };
      const nextState: CRMState = {
        ...state,
        leads: [savedLead, ...state.leads],
      };
      setState(nextState);
      syncIfAutoEnabled(nextState);
      showToast(`Lead baru ${savedLead.name} berhasil ditambahkan.`);
    }

    if (isNew) {
      void triggerAutoReplyForEvent('new_lead', savedLead);
    } else if (stageChanged) {
      void triggerAutoReplyForEvent('stage_change', savedLead);
    }
  };

  const handleChangeStage = (leadId: string, stage: LeadStage) => {
    const target = state.leads.find((l) => l.id === leadId);
    if (!target || target.stage === stage) return;

    const updatedLead: Lead = {
      ...target,
      stage,
      updatedAt: new Date().toISOString(),
    };
    const nextState: CRMState = {
      ...state,
      leads: state.leads.map((l) => (l.id === leadId ? updatedLead : l)),
    };
    setState(nextState);
    syncIfAutoEnabled(nextState);
    showToast(`${target.name} dipindahkan ke tahap ${stage}.`);
    void triggerAutoReplyForEvent('stage_change', updatedLead);
  };

  const handleDeleteLead = (leadId: string) => {
    const target = state.leads.find((l) => l.id === leadId);
    const nextState: CRMState = {
      ...state,
      leads: state.leads.filter((l) => l.id !== leadId),
    };
    setState(nextState);
    if (selectedLeadId === leadId) setSelectedLeadId(null);
    syncIfAutoEnabled(nextState);
    if (target) showToast(`Lead ${target.name} dihapus.`);
  };

  const handleSendQuickWA = async (lead: Lead, message: string) => {
    const res = await dispatchWhatsAppMessage(state.config, lead.phone, message);
    const now = new Date().toISOString();
    const logEntry: WALog = {
      id: `log_${Date.now()}`,
      leadId: lead.id,
      leadName: lead.name,
      phone: lead.phone,
      direction: 'Keluar',
      message,
      triggerLabel: 'Kirim Langsung CRM',
      status: res.ok ? 'Terkirim' : 'Gagal',
      timestamp: now,
    };

    const nextState: CRMState = {
      ...state,
      leads: state.leads.map((l) =>
        l.id === lead.id ? { ...l, lastContactedAt: now, updatedAt: now } : l
      ),
      waLogs: [logEntry, ...state.waLogs],
    };
    setState(nextState);
    syncIfAutoEnabled(nextState);
    showToast(
      res.ok
        ? `Pesan WhatsApp ke ${lead.name} berhasil dikirim.`
        : `Gagal mengirim WA: ${res.error || 'Periksa pengaturan gateway'}`
    );
  };

  const handleScheduleMessages = (
    items: Array<{ lead: Lead; message: string; scheduledAt: string }>
  ) => {
    const created: ScheduledWA[] = items.map((item, idx) => ({
      id: `sch_${Date.now()}_${idx}`,
      leadId: item.lead.id,
      leadName: item.lead.name,
      phone: item.lead.phone,
      message: item.message,
      scheduledAt: item.scheduledAt,
      status: 'Terjadwal',
      sourceLabel: 'Terjadwal Manual',
    }));

    const nextState: CRMState = {
      ...state,
      scheduledMessages: [...created, ...state.scheduledMessages],
    };
    setState(nextState);
    syncIfAutoEnabled(nextState);
    showToast(`${created.length} pesan WhatsApp berhasil masuk ke antrean jadwal.`);
  };

  const handleRunDueMessages = async () => {
    const now = Date.now();
    const dueItems = state.scheduledMessages.filter(
      (m) => m.status === 'Terjadwal' && new Date(m.scheduledAt).getTime() <= now
    );
    if (dueItems.length === 0) return;

    const updatedMap = new Map<string, ScheduledWA>();
    const newLogs: WALog[] = [];

    for (const item of dueItems) {
      const res = await dispatchWhatsAppMessage(state.config, item.phone, item.message);
      const ts = new Date().toISOString();
      updatedMap.set(item.id, {
        ...item,
        status: res.ok ? 'Terkirim' : 'Gagal',
        sentAt: res.ok ? ts : undefined,
        errorNote: res.ok ? undefined : res.error,
      });
      newLogs.push({
        id: `log_${Date.now()}_${item.id}`,
        leadId: item.leadId,
        leadName: item.leadName,
        phone: item.phone,
        direction: 'Keluar',
        message: item.message,
        triggerLabel: 'Eksekusi Antrean Terjadwal',
        status: res.ok ? 'Terkirim' : 'Gagal',
        timestamp: ts,
      });
    }

    const nextState: CRMState = {
      ...state,
      scheduledMessages: state.scheduledMessages.map((m) => updatedMap.get(m.id) || m),
      waLogs: [...newLogs, ...state.waLogs],
    };
    setState(nextState);
    syncIfAutoEnabled(nextState);
    showToast(`${dueItems.length} pesan jatuh tempo selesai diproses.`);
  };

  const handleSendScheduledNow = async (id: string) => {
    const item = state.scheduledMessages.find((m) => m.id === id);
    if (!item) return;

    const res = await dispatchWhatsAppMessage(state.config, item.phone, item.message);
    const ts = new Date().toISOString();

    const nextState: CRMState = {
      ...state,
      scheduledMessages: state.scheduledMessages.map((m) =>
        m.id === id
          ? {
              ...m,
              status: res.ok ? 'Terkirim' : 'Gagal',
              sentAt: res.ok ? ts : undefined,
              errorNote: res.ok ? undefined : res.error,
            }
          : m
      ),
      waLogs: [
        {
          id: `log_${Date.now()}`,
          leadId: item.leadId,
          leadName: item.leadName,
          phone: item.phone,
          direction: 'Keluar',
          message: item.message,
          triggerLabel: 'Kirim Manual dari Jadwal',
          status: res.ok ? 'Terkirim' : 'Gagal',
          timestamp: ts,
        },
        ...state.waLogs,
      ],
    };
    setState(nextState);
    syncIfAutoEnabled(nextState);
    showToast(
      res.ok
        ? `Pesan terjadwal untuk ${item.leadName} terkirim.`
        : `Gagal mengirim pesan: ${res.error}`
    );
  };

  const handleSaveRule = (
    ruleData: Omit<AutoReplyRule, 'id' | 'hitCount'>,
    existingId?: string
  ) => {
    const nextRules = existingId
      ? state.autoReplyRules.map((r) => (r.id === existingId ? { ...r, ...ruleData } : r))
      : [{ ...ruleData, id: `ar_${Date.now()}`, hitCount: 0 }, ...state.autoReplyRules];

    const nextState: CRMState = { ...state, autoReplyRules: nextRules };
    setState(nextState);
    syncIfAutoEnabled(nextState);
    showToast(`Aturan auto-reply "${ruleData.name}" disimpan.`);
  };

  const handleSimulateIncomingWA = async (leadId: string, incomingMessage: string) => {
    const lead = state.leads.find((l) => l.id === leadId) || {
      id: 'sim_guest',
      name: 'Calon Pelanggan',
      company: '',
      phone: '081200000000',
      email: '',
      product: 'Paket CRM',
      dealValue: 0,
      stage: 'Baru' as LeadStage,
      source: 'WhatsApp Masuk' as const,
      notes: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const incomingLower = incomingMessage.toLowerCase();
    const matched = state.autoReplyRules.find((r) => {
      if (!r.active || r.triggerType !== 'keyword') return false;
      if (r.matchMode === 'all') return true;
      const keys = r.keywords
        .split(',')
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean);
      if (r.matchMode === 'exact') {
        return keys.some((k) => incomingLower === k);
      }
      return keys.some((k) => incomingLower.includes(k));
    });

    const now = new Date().toISOString();
    const inboundLog: WALog = {
      id: `log_in_${Date.now()}`,
      leadId: lead.id,
      leadName: lead.name,
      phone: lead.phone,
      direction: 'Masuk',
      message: incomingMessage,
      triggerLabel: 'Simulasi Pesan Masuk',
      status: 'Diterima',
      timestamp: now,
    };

    if (!matched) {
      setState((prev) => ({
        ...prev,
        waLogs: [inboundLog, ...prev.waLogs],
      }));
      return {};
    }

    const replyText = renderWATemplate(matched.template, lead);
    const res = await dispatchWhatsAppMessage(state.config, lead.phone, replyText);

    const outboundLog: WALog = {
      id: `log_out_${Date.now() + 1}`,
      leadId: lead.id,
      leadName: lead.name,
      phone: lead.phone,
      direction: 'Keluar',
      message: replyText,
      triggerLabel: `Auto-Reply: ${matched.name}`,
      status: res.ok ? 'Terkirim' : 'Gagal',
      timestamp: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      waLogs: [outboundLog, inboundLog, ...prev.waLogs],
      autoReplyRules: prev.autoReplyRules.map((r) =>
        r.id === matched.id ? { ...r, hitCount: r.hitCount + 1 } : r
      ),
    }));

    return { matchedRuleName: matched.name, replyText };
  };

  const handleTestAppsScript = async () => {
    setSyncBusy(true);
    try {
      const res = await callAppsScript(state.config, 'ping');
      if (res.ok) {
        setState((prev) => ({
          ...prev,
          config: {
            ...prev.config,
            connectionStatus: 'Terhubung',
            spreadsheetName: res.spreadsheetName || prev.config.spreadsheetName,
            lastSyncAt: new Date().toISOString(),
          },
        }));
        showToast(`Terhubung ke Google Sheets "${res.spreadsheetName || 'Spreadsheet'}".`);
      } else {
        setState((prev) => ({
          ...prev,
          config: { ...prev.config, connectionStatus: 'Gagal' },
        }));
        showToast(`Koneksi gagal: ${res.error}`);
      }
    } finally {
      setSyncBusy(false);
    }
  };

  const handlePullFromSheet = async () => {
    setSyncBusy(true);
    try {
      const res = await callAppsScript(state.config, 'pullAll');
      if (res.ok) {
        setState((prev) => ({
          ...prev,
          leads: Array.isArray(res.leads) && res.leads.length > 0 ? res.leads : prev.leads,
          products:
            Array.isArray(res.products) && res.products.length > 0 ? res.products : prev.products,
          autoReplyRules:
            Array.isArray(res.autoReplyRules) && res.autoReplyRules.length > 0
              ? res.autoReplyRules
              : prev.autoReplyRules,
          scheduledMessages:
            Array.isArray(res.scheduledMessages) && res.scheduledMessages.length > 0
              ? res.scheduledMessages
              : prev.scheduledMessages,
          waLogs: Array.isArray(res.waLogs) && res.waLogs.length > 0 ? res.waLogs : prev.waLogs,
          config: {
            ...prev.config,
            connectionStatus: 'Terhubung',
            lastSyncAt: new Date().toISOString(),
          },
        }));
        showToast('Data berhasil ditarik dari Google Sheets.');
      } else {
        showToast(`Gagal menarik data: ${res.error}`);
      }
    } finally {
      setSyncBusy(false);
    }
  };

  const handlePushToSheet = async () => {
    setSyncBusy(true);
    try {
      const res = await callAppsScript(state.config, 'pushAll', {
        leads: state.leads,
        products: state.products,
        autoReplyRules: state.autoReplyRules,
        scheduledMessages: state.scheduledMessages,
        waLogs: state.waLogs,
      });
      if (res.ok) {
        setState((prev) => ({
          ...prev,
          config: {
            ...prev.config,
            connectionStatus: 'Terhubung',
            lastSyncAt: res.syncedAt || new Date().toISOString(),
          },
        }));
        showToast('Seluruh data CRM berhasil dikirim ke Google Sheets.');
      } else {
        showToast(`Gagal mengirim data: ${res.error}`);
      }
    } finally {
      setSyncBusy(false);
    }
  };

  const handleRunRemoteTrigger = async () => {
    setSyncBusy(true);
    try {
      const res = await callAppsScript(state.config, 'runScheduledWA');
      if (res.ok) {
        showToast(`Trigger Apps Script selesai: ${res.processed ?? 0} pesan WA diproses.`);
      } else {
        showToast(`Gagal menjalankan trigger: ${res.error}`);
      }
    } finally {
      setSyncBusy(false);
    }
  };

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Dashboard';

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="h-16 px-6 flex items-center border-b border-slate-200 dark:border-slate-800">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            SheetFlow CRM
          </span>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const badgeCount =
              item.id === 'leads'
                ? state.leads.length
                : item.id === 'products'
                ? state.products.length
                : item.id === 'autoreply'
                ? state.autoReplyRules.filter((r) => r.active).length
                : item.id === 'scheduler'
                ? state.scheduledMessages.filter((s) => s.status === 'Terjadwal').length
                : null;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/70 dark:hover:bg-slate-800/60'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {badgeCount !== null && (
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      isActive ? 'text-teal-700 dark:text-teal-300' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="px-4 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('appsscript')}
            className="w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-left hover:border-teal-600/60 transition-colors"
          >
            <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
              {state.config.connectionStatus === 'Terhubung'
                ? 'Google Sheet Terhubung'
                : 'Mode Penyimpanan Lokal'}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {state.config.connectionStatus === 'Terhubung'
                ? state.config.spreadsheetName
                : 'Klik untuk hubungkan Apps Script'}
            </div>
          </button>
        </div>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            {avatarFailed ? (
              <div className="w-9 h-9 rounded-lg bg-teal-700 text-white flex items-center justify-center text-xs font-semibold shrink-0">
                RP
              </div>
            ) : (
              <img
                src="/src/assets/images/avatar_sales_manager_1796949320047.jpg"
                alt="Raka Pratama"
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-9 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            )}
            <div className="min-w-0">
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                Pemilik Usaha
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Akun Perseorangan
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                SheetFlow CRM
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-500"
                aria-label="Tutup menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                      isActive
                        ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-500 dark:text-slate-400 truncate">
              <span>SheetFlow CRM</span>
              <span className="mx-2" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-900 dark:text-slate-100">
                {activeNavLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {state.config.webAppUrl.trim() && (
              <button
                type="button"
                disabled={syncBusy}
                onClick={handlePushToSheet}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncBusy ? 'animate-spin' : ''}`} />
                Sinkron Sheet
              </button>
            )}

            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              aria-label={darkMode ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingLead(null);
                setLeadModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Lead Baru
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {activeTab === 'reports' && (
            <SalesReportView
              leads={state.leads}
              scheduledMessages={state.scheduledMessages}
              waLogs={state.waLogs}
              monthlyTarget={state.monthlyTarget}
              isSheetConnected={state.config.connectionStatus === 'Terhubung'}
              onUpdateTarget={(newTarget) =>
                setState((prev) => ({ ...prev, monthlyTarget: newTarget }))
              }
              onSelectLead={(lead) => setSelectedLeadId(lead.id)}
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'leads' && (
            <LeadsView
              leads={state.leads}
              onOpenAdd={() => {
                setEditingLead(null);
                setLeadModalOpen(true);
              }}
              onSelectLead={(lead) => setSelectedLeadId(lead.id)}
              onChangeStage={handleChangeStage}
              onDeleteLead={handleDeleteLead}
              onOpenSchedule={(ids) => {
                setScheduleLeadIds(ids);
                setScheduleModalOpen(true);
              }}
            />
          )}

          {activeTab === 'products' && (
            <ProductsView
              products={state.products}
              leads={state.leads}
              onSaveProduct={(data, existingId, syncLeadNames) => {
                const now = new Date().toISOString();
                let nextProducts: ProductItem[];
                let nextLeads = state.leads;

                if (existingId) {
                  const prevProduct = state.products.find((p) => p.id === existingId);
                  nextProducts = state.products.map((p) =>
                    p.id === existingId ? { ...p, ...data, updatedAt: now } : p
                  );
                  if (
                    syncLeadNames &&
                    prevProduct &&
                    prevProduct.name.trim() !== data.name.trim()
                  ) {
                    nextLeads = state.leads.map((l) =>
                      l.product.trim().toLowerCase() === prevProduct.name.trim().toLowerCase()
                        ? { ...l, product: data.name, updatedAt: now }
                        : l
                    );
                  }
                  showToast(`Produk "${data.name}" berhasil diperbarui.`);
                } else {
                  const created: ProductItem = {
                    ...data,
                    id: `prd_${Date.now()}`,
                    updatedAt: now,
                  };
                  nextProducts = [created, ...state.products];
                  showToast(`Produk "${data.name}" ditambahkan.`);
                }

                const nextState: CRMState = {
                  ...state,
                  products: nextProducts,
                  leads: nextLeads,
                };
                setState(nextState);
                syncIfAutoEnabled(nextState);
              }}
              onToggleProduct={(id) => {
                const nextState: CRMState = {
                  ...state,
                  products: state.products.map((p) =>
                    p.id === id
                      ? { ...p, active: !p.active, updatedAt: new Date().toISOString() }
                      : p
                  ),
                };
                setState(nextState);
                syncIfAutoEnabled(nextState);
              }}
              onDeleteProduct={(id) => {
                const target = state.products.find((p) => p.id === id);
                const nextState: CRMState = {
                  ...state,
                  products: state.products.filter((p) => p.id !== id),
                };
                setState(nextState);
                syncIfAutoEnabled(nextState);
                if (target) showToast(`Produk "${target.name}" dihapus.`);
              }}
            />
          )}

          {activeTab === 'autoreply' && (
            <AutoReplyView
              rules={state.autoReplyRules}
              leads={state.leads}
              waLogs={state.waLogs}
              onSaveRule={handleSaveRule}
              onToggleRule={(id) =>
                setState((prev) => ({
                  ...prev,
                  autoReplyRules: prev.autoReplyRules.map((r) =>
                    r.id === id ? { ...r, active: !r.active } : r
                  ),
                }))
              }
              onDeleteRule={(id) =>
                setState((prev) => ({
                  ...prev,
                  autoReplyRules: prev.autoReplyRules.filter((r) => r.id !== id),
                }))
              }
              onSimulateIncomingWA={handleSimulateIncomingWA}
            />
          )}

          {activeTab === 'scheduler' && (
            <SchedulerView
              scheduledMessages={state.scheduledMessages}
              onOpenNewSchedule={() => {
                setScheduleLeadIds([]);
                setScheduleModalOpen(true);
              }}
              onRunDueMessages={handleRunDueMessages}
              onSendSingleNow={handleSendScheduledNow}
              onDeleteScheduled={(id) =>
                setState((prev) => ({
                  ...prev,
                  scheduledMessages: prev.scheduledMessages.filter((m) => m.id !== id),
                }))
              }
            />
          )}

          {activeTab === 'appsscript' && (
            <AppsScriptView
              config={state.config}
              onUpdateConfig={(partial: Partial<AppsScriptConfig>) =>
                setState((prev) => ({
                  ...prev,
                  config: { ...prev.config, ...partial },
                }))
              }
              onTestConnection={handleTestAppsScript}
              onPullFromSheet={handlePullFromSheet}
              onPushToSheet={handlePushToSheet}
              onRunRemoteTrigger={handleRunRemoteTrigger}
              syncBusy={syncBusy}
            />
          )}
        </main>
      </div>

      {/* Drawers & Modals */}
      <LeadDetailDrawer
        lead={selectedLead}
        logs={state.waLogs}
        onClose={() => setSelectedLeadId(null)}
        onEdit={(lead) => {
          setEditingLead(lead);
          setLeadModalOpen(true);
        }}
        onChangeStage={handleChangeStage}
        onSendQuickWA={handleSendQuickWA}
        onOpenSchedule={(leadId) => {
          setScheduleLeadIds([leadId]);
          setScheduleModalOpen(true);
        }}
      />

      <LeadModal
        isOpen={leadModalOpen}
        editingLead={editingLead}
        products={state.products}
        onClose={() => setLeadModalOpen(false)}
        onSave={handleSaveLead}
      />

      <ScheduleWAModal
        isOpen={scheduleModalOpen}
        leads={state.leads}
        initialLeadIds={scheduleLeadIds}
        rules={state.autoReplyRules}
        onClose={() => setScheduleModalOpen(false)}
        onSchedule={handleScheduleMessages}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium border border-slate-800 dark:border-slate-200 shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
