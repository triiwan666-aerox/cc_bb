import {
  AppsScriptConfig,
  AutoReplyRule,
  Lead,
  ProductItem,
  ScheduledWA,
  WALog,
} from '../types/crm';

export interface AppsScriptResponse {
  ok: boolean;
  error?: string;
  spreadsheetName?: string;
  syncedAt?: string;
  processed?: number;
  leads?: Lead[];
  products?: ProductItem[];
  autoReplyRules?: AutoReplyRule[];
  scheduledMessages?: ScheduledWA[];
  waLogs?: WALog[];
}

export async function callAppsScript(
  config: AppsScriptConfig,
  action: 'ping' | 'pullAll' | 'pushAll' | 'runScheduledWA',
  payload: Record<string, unknown> = {}
): Promise<AppsScriptResponse> {
  const response = await fetch('/api/apps-script/proxy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      webAppUrl: config.webAppUrl.trim(),
      secret: config.secretToken,
      action,
      payload,
    }),
  });

  const data = (await response.json()) as AppsScriptResponse;
  if (!response.ok && !data.error) {
    return { ok: false, error: `HTTP ${response.status}` };
  }
  return data;
}

export async function dispatchWhatsAppMessage(
  config: AppsScriptConfig,
  phone: string,
  message: string
): Promise<{ ok: boolean; mode?: string; error?: string }> {
  const response = await fetch('/api/wa/dispatch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: config.waProvider,
      apiToken: config.waApiToken,
      customWebhookUrl: config.customWebhookUrl,
      phone,
      message,
    }),
  });

  return (await response.json()) as { ok: boolean; mode?: string; error?: string };
}
