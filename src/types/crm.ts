export type LeadStage =
  | 'Baru'
  | 'Dihubungi'
  | 'Follow Up'
  | 'Negosiasi'
  | 'Closing'
  | 'Batal';

export type LeadSource =
  | 'WhatsApp Masuk'
  | 'Instagram Ads'
  | 'Google Ads'
  | 'Website Form'
  | 'Referral'
  | 'Import Sheet';

export interface Lead {
  id: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  product: string;
  dealValue: number;
  stage: LeadStage;
  source: LeadSource;
  notes: string;
  createdAt: string;
  updatedAt: string;
  lastContactedAt?: string;
}

export interface ProductItem {
  id: string;
  name: string;
  category: string;
  price: number;
  description: string;
  active: boolean;
  updatedAt: string;
}

export type AutoReplyTriggerType = 'keyword' | 'new_lead' | 'stage_change';
export type KeywordMatchMode = 'contains' | 'exact' | 'all';

export interface AutoReplyRule {
  id: string;
  name: string;
  triggerType: AutoReplyTriggerType;
  keywords: string;
  matchMode: KeywordMatchMode;
  targetStage?: LeadStage;
  template: string;
  delaySeconds: number;
  active: boolean;
  hitCount: number;
}

export type ScheduledWAStatus = 'Terjadwal' | 'Terkirim' | 'Gagal';

export interface ScheduledWA {
  id: string;
  leadId: string;
  leadName: string;
  phone: string;
  message: string;
  scheduledAt: string;
  status: ScheduledWAStatus;
  sourceLabel: string;
  sentAt?: string;
  errorNote?: string;
}

export interface WALog {
  id: string;
  leadId?: string;
  leadName: string;
  phone: string;
  direction: 'Masuk' | 'Keluar';
  message: string;
  triggerLabel: string;
  status: 'Terkirim' | 'Diterima' | 'Gagal';
  timestamp: string;
}

export type WAGatewayProvider = 'simulator' | 'fonnte' | 'wablas' | 'custom_webhook';

export interface AppsScriptConfig {
  webAppUrl: string;
  secretToken: string;
  spreadsheetName: string;
  waProvider: WAGatewayProvider;
  waApiToken: string;
  customWebhookUrl: string;
  autoSync: boolean;
  lastSyncAt?: string;
  connectionStatus: 'Belum Terhubung' | 'Terhubung' | 'Gagal';
}

export interface CRMState {
  leads: Lead[];
  products: ProductItem[];
  autoReplyRules: AutoReplyRule[];
  scheduledMessages: ScheduledWA[];
  waLogs: WALog[];
  config: AppsScriptConfig;
  monthlyTarget: number;
}

export type ActiveTab =
  | 'reports'
  | 'leads'
  | 'products'
  | 'autoreply'
  | 'scheduler'
  | 'appsscript';
