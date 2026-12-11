import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { LEAD_SOURCES, LEAD_STAGES } from '../data/seedData';
import { Lead, LeadSource, LeadStage, ProductItem } from '../types/crm';

interface LeadModalProps {
  isOpen: boolean;
  editingLead: Lead | null;
  products: ProductItem[];
  onClose: () => void;
  onSave: (data: Omit<Lead, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => void;
}

export function LeadModal({ isOpen, editingLead, products, onClose, onSave }: LeadModalProps) {
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [selectedCatalogId, setSelectedCatalogId] = useState<string>('custom');
  const [product, setProduct] = useState('');
  const [dealValue, setDealValue] = useState('15000000');
  const [stage, setStage] = useState<LeadStage>('Baru');
  const [source, setSource] = useState<LeadSource>('WhatsApp Masuk');
  const [notes, setNotes] = useState('');

  const activeProducts = products.filter((p) => p.active);

  useEffect(() => {
    if (editingLead) {
      setName(editingLead.name);
      setCompany(editingLead.company);
      setPhone(editingLead.phone);
      setEmail(editingLead.email);
      setProduct(editingLead.product);
      const matched = products.find(
        (p) => p.name.trim().toLowerCase() === editingLead.product.trim().toLowerCase()
      );
      setSelectedCatalogId(matched ? matched.id : 'custom');
      setDealValue(String(editingLead.dealValue));
      setStage(editingLead.stage);
      setSource(editingLead.source);
      setNotes(editingLead.notes);
    } else {
      const firstActive = activeProducts[0];
      setName('');
      setCompany('');
      setPhone('');
      setEmail('');
      if (firstActive) {
        setSelectedCatalogId(firstActive.id);
        setProduct(firstActive.name);
        setDealValue(String(firstActive.price));
      } else {
        setSelectedCatalogId('custom');
        setProduct('');
        setDealValue('15000000');
      }
      setStage('Baru');
      setSource('WhatsApp Masuk');
      setNotes('');
    }
  }, [editingLead, isOpen]);

  if (!isOpen) return null;

  const handleSelectCatalog = (id: string) => {
    setSelectedCatalogId(id);
    if (id !== 'custom') {
      const found = products.find((p) => p.id === id);
      if (found) {
        setProduct(found.name);
        setDealValue(String(found.price));
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    onSave(
      {
        name: name.trim(),
        company: company.trim() || 'Perorangan',
        phone: phone.trim(),
        email: email.trim(),
        product: product.trim() || 'Paket CRM Standar',
        dealValue: Math.max(0, Number(dealValue) || 0),
        stage,
        source,
        notes: notes.trim(),
        lastContactedAt: editingLead?.lastContactedAt,
      },
      editingLead?.id
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lead-modal-title"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 id="lead-modal-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {editingLead ? 'Edit Data Lead' : 'Tambah Lead Baru'}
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Nama Lengkap *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Andi Wijaya"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Perusahaan / Bisnis
              </label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Contoh: PT Maju Bersama"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Nomor WhatsApp *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@perusahaan.co.id"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Pilih dari Katalog Produk
              </label>
              <select
                value={selectedCatalogId}
                onChange={(e) => handleSelectCatalog(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {!p.active ? ' (Nonaktif)' : ''}
                  </option>
                ))}
                <option value="custom">Input Nama Produk Manual...</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Estimasi Nilai Deal (IDR)
              </label>
              <input
                type="number"
                min="0"
                step="100000"
                value={dealValue}
                onChange={(e) => setDealValue(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            {selectedCatalogId === 'custom' && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Nama Produk / Layanan (Manual)
                </label>
                <input
                  type="text"
                  value={product}
                  onChange={(e) => setProduct(e.target.value)}
                  placeholder="Contoh: Paket Custom CRM"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Tahap Pipeline
              </label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as LeadStage)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {LEAD_STAGES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Sumber Lead
              </label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as LeadSource)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {LEAD_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Catatan Prospek
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ringkasan kebutuhan klien, tindak lanjut berikutnya, atau detail penawaran..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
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
              className="px-4 py-2 text-sm font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              {editingLead ? 'Simpan Perubahan' : 'Simpan Lead'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
