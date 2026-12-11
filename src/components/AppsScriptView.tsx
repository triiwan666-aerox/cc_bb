import React, { useMemo, useState } from 'react';
import {
  Check,
  CloudDownload,
  CloudUpload,
  Copy,
  Download,
  Play,
  RefreshCw,
} from 'lucide-react';
import { generateAppsScriptCode } from '../data/appsScriptTemplate';
import { AppsScriptConfig, WAGatewayProvider } from '../types/crm';
import { formatDateTimeID } from '../utils/format';

interface AppsScriptViewProps {
  config: AppsScriptConfig;
  onUpdateConfig: (partial: Partial<AppsScriptConfig>) => void;
  onTestConnection: () => Promise<void>;
  onPullFromSheet: () => Promise<void>;
  onPushToSheet: () => Promise<void>;
  onRunRemoteTrigger: () => Promise<void>;
  syncBusy: boolean;
}

const SETUP_STEPS = [
  {
    num: '01',
    title: 'Buka Google Sheets',
    desc: 'Buat Spreadsheet baru lalu klik menu Ekstensi -> Apps Script.',
  },
  {
    num: '02',
    title: 'Tempel Kode Code.gs',
    desc: 'Salin skrip di bawah ini, tempel menggantikan kode default, lalu Simpan.',
  },
  {
    num: '03',
    title: 'Jalankan Setup Tabel',
    desc: 'Pilih fungsi setupCRMSheets lalu klik Run untuk membuat 6 tab otomatis.',
  },
  {
    num: '04',
    title: 'Deploy Web App',
    desc: 'Deploy sebagai Web App (akses: Anyone) & tempel URL /exec di form.',
  },
];

const SHEET_TABS_INFO = [
  { tab: 'Leads', desc: 'Database prospek, perusahaan, tahap, & nilai deal' },
  { tab: 'Products', desc: 'Katalog produk, kategori, dan harga standar' },
  { tab: 'AutoReplyRules', desc: 'Aturan keyword & template balas WA otomatis' },
  { tab: 'ScheduledWA', desc: 'Antrean pesan WA terjadwal & status kirim' },
  { tab: 'WALogs', desc: 'Riwayat chat masuk & keluar otomatis' },
  { tab: 'SalesSummary', desc: 'Rumus otomatis total omzet & jumlah Closing' },
];

export function AppsScriptView({
  config,
  onUpdateConfig,
  onTestConnection,
  onPullFromSheet,
  onPushToSheet,
  onRunRemoteTrigger,
  syncBusy,
}: AppsScriptViewProps) {
  const [copied, setCopied] = useState(false);

  const scriptSource = useMemo(
    () => generateAppsScriptCode(config.secretToken),
    [config.secretToken]
  );

  const handleCopyCode = async () => {
    await navigator.clipboard.writeText(scriptSource);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadCode = () => {
    const blob = new Blob([scriptSource], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Code.gs';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Integrasi Google Sheets Apps Script
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Hubungkan CRM ini dengan Google Sheets Anda untuk sinkronisasi data lead, aturan auto-reply, dan jadwal WhatsApp.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
          <span>Status:</span>
          <span
            className={`px-2 py-0.5 font-medium rounded-md border ${
              config.connectionStatus === 'Terhubung'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                : config.connectionStatus === 'Gagal'
                ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
            }`}
          >
            {config.connectionStatus}
          </span>
          {config.lastSyncAt && (
            <span>· Sinkronisasi terakhir {formatDateTimeID(config.lastSyncAt)}</span>
          )}
        </div>
      </div>

      {/* Clear 4-Step Visual Setup Guide */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {SETUP_STEPS.map((step) => (
          <div
            key={step.num}
            className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl"
          >
            <div className="text-xs font-mono font-semibold text-teal-700 dark:text-teal-400">
              Langkah {step.num}
            </div>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1">
              {step.title}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              {step.desc}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Connection & WA Gateway Settings */}
        <div className="xl:col-span-5 space-y-5">
          <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Koneksi Web App Apps Script
            </h2>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                URL Web App Apps Script (/exec)
              </label>
              <input
                type="url"
                value={config.webAppUrl}
                onChange={(e) => onUpdateConfig({ webAppUrl: e.target.value })}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Secret Token Keamanan
                </label>
                <input
                  type="text"
                  value={config.secretToken}
                  onChange={(e) => onUpdateConfig({ secretToken: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Nama Spreadsheet
                </label>
                <input
                  type="text"
                  value={config.spreadsheetName}
                  onChange={(e) => onUpdateConfig({ spreadsheetName: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={config.autoSync}
                onChange={(e) => onUpdateConfig({ autoSync: e.target.checked })}
                className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              Auto-Push ke Google Sheets setiap ada perubahan data
            </label>

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                disabled={syncBusy || !config.webAppUrl.trim()}
                onClick={onTestConnection}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45 whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncBusy ? 'animate-spin' : ''}`} />
                Tes Koneksi
              </button>

              <button
                type="button"
                disabled={syncBusy || !config.webAppUrl.trim()}
                onClick={onRunRemoteTrigger}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45 whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                Jalankan Trigger WA
              </button>

              <button
                type="button"
                disabled={syncBusy || !config.webAppUrl.trim()}
                onClick={onPullFromSheet}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-45 whitespace-nowrap"
              >
                <CloudDownload className="w-3.5 h-3.5" />
                Tarik dari Sheet
              </button>

              <button
                type="button"
                disabled={syncBusy || !config.webAppUrl.trim()}
                onClick={onPushToSheet}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-45 whitespace-nowrap"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                Kirim ke Sheet
              </button>
            </div>
          </div>

          <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Pengaturan Gateway WhatsApp
            </h2>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Provider Pengiriman WA
              </label>
              <select
                value={config.waProvider}
                onChange={(e) =>
                  onUpdateConfig({ waProvider: e.target.value as WAGatewayProvider })
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="simulator">Mode Simulasi Lokal (Tanpa API Token)</option>
                <option value="fonnte">Fonnte API (api.fonnte.com)</option>
                <option value="wablas">Wablas API (wablas.com)</option>
                <option value="custom_webhook">Custom HTTPS Webhook</option>
              </select>
            </div>

            {config.waProvider !== 'simulator' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  API Token / Secret Key Gateway
                </label>
                <input
                  type="password"
                  value={config.waApiToken}
                  onChange={(e) => onUpdateConfig({ waApiToken: e.target.value })}
                  placeholder="Tempel token API gateway Anda..."
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            )}

            {config.waProvider === 'custom_webhook' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  URL Webhook Gateway (HTTPS)
                </label>
                <input
                  type="url"
                  value={config.customWebhookUrl}
                  onChange={(e) => onUpdateConfig({ customWebhookUrl: e.target.value })}
                  placeholder="https://gateway-anda.com/api/send-wa"
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            )}

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Struktur 6 Tab Google Sheets yang Dibuat Otomatis:
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {SHEET_TABS_INFO.map((item) => (
                  <div key={item.tab} className="py-1.5 flex items-center justify-between gap-2">
                    <span className="font-mono font-medium text-teal-700 dark:text-teal-400">
                      {item.tab}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 text-right">
                      {item.desc}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Code.gs Viewer */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Script Google Apps Script (Code.gs)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Salin dan tempel ke editor Apps Script Google Sheets Anda.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Tersalin' : 'Salin Kode'}
              </button>
              <button
                type="button"
                onClick={handleDownloadCode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh Code.gs
              </button>
            </div>
          </div>

          <pre className="p-5 text-xs font-mono leading-relaxed overflow-auto max-h-[640px] bg-slate-950 text-slate-200">
            <code>{scriptSource}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
