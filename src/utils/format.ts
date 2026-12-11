import { Lead } from '../types/crm';

export function formatIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function formatIDRCompact(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `Rp ${(amount / 1_000_000_000).toFixed(1)} M`;
  }
  if (amount >= 1_000_000) {
    return `Rp ${(amount / 1_000_000).toFixed(1)} Jt`;
  }
  if (amount >= 1_000) {
    return `Rp ${(amount / 1_000).toFixed(0)} Rb`;
  }
  return `Rp ${amount}`;
}

export function formatDateTimeID(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDateID(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function normalizeWAPhone(phone: string): string {
  const digits = (phone || '').replace(/[^\d]/g, '');
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

export function buildWaMeLink(phone: string, message?: string): string {
  const normalized = normalizeWAPhone(phone);
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${normalized}${query}`;
}

export function toLocalDateTimeInputValue(iso?: string): string {
  const d = iso ? new Date(iso) : new Date(Date.now() + 3600 * 1000);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function exportLeadsToCSV(leads: Lead[], filename = 'sheetflow-leads.csv'): void {
  const headers = [
    'ID',
    'Nama',
    'Perusahaan',
    'No WhatsApp',
    'Email',
    'Produk',
    'Nilai Deal (IDR)',
    'Tahap',
    'Sumber',
    'Catatan',
    'Tanggal Masuk',
  ];

  const escapeCsv = (val: unknown) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = leads.map((l) => [
    l.id,
    l.name,
    l.company,
    l.phone,
    l.email,
    l.product,
    l.dealValue,
    l.stage,
    l.source,
    l.notes,
    formatShortDateID(l.createdAt),
  ]);

  const csvContent = [headers, ...rows]
    .map((row) => row.map(escapeCsv).join(','))
    .join('\n');

  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatRelativeTimeID(iso: string): string {
  const target = new Date(iso).getTime();
  if (Number.isNaN(target)) return '';
  const diffMin = Math.round((target - Date.now()) / 60000);
  if (Math.abs(diffMin) < 1) return 'Sekarang';
  if (diffMin < 0) {
    const absMin = Math.abs(diffMin);
    if (absMin < 60) return `Lewat ${absMin} menit`;
    const hours = Math.round(absMin / 60);
    if (hours < 24) return `Lewat ${hours} jam`;
    return `Lewat ${Math.round(hours / 24)} hari`;
  }
  if (diffMin < 60) return `Dalam ${diffMin} menit`;
  const hours = Math.round(diffMin / 60);
  if (hours < 24) return `Dalam ${hours} jam`;
  return `Dalam ${Math.round(hours / 24)} hari`;
}

