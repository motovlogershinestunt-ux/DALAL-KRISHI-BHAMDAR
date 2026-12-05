import React, { useEffect, useState } from 'react';
import { Check, Save } from 'lucide-react';
import type { BusinessProfile, Language } from '../types';
import { formatChallanNumber } from '../utils/calculations';
import { t } from '../utils/i18n';

interface BusinessProfileViewProps {
  lang: Language;
  profile: BusinessProfile;
  canEdit: boolean;
  onSaveProfile: (profile: BusinessProfile) => Promise<void>;
}

export const BusinessProfileView: React.FC<BusinessProfileViewProps> = ({
  lang,
  profile,
  canEdit,
  onSaveProfile,
}) => {
  const [form, setForm] = useState<BusinessProfile>(profile);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setForm(profile);
  }, [profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    if (!form.businessName.trim()) {
      setError('Business Name is required.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      await onSaveProfile(form);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {t(lang, 'businessSettings')}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Customize your printed Portrait A4 Challan header, signatory block, Khata labels, and numbering sequence.
          </p>
        </div>
        {savedToast && (
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
            <Check className="w-4 h-4" />
            <span>Profile saved</span>
          </span>
        )}
      </div>

      {/* Live Printed Challan Header Preview */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <p className="text-xs font-semibold text-slate-500 mb-3">
          Live Printed Challan Header Preview
        </p>
        <div className="border-2 border-slate-900 rounded-lg p-5 text-center space-y-1 bg-white">
          {form.headerGreeting && (
            <p className="text-xs font-semibold text-emerald-800">{form.headerGreeting}</p>
          )}
          <div className="flex items-center justify-center gap-3">
            {form.logoText && (
              <span className="inline-flex items-center justify-center w-9 h-9 rounded border-2 border-slate-900 font-display text-xs font-extrabold text-slate-900">
                {form.logoText}
              </span>
            )}
            <p className="font-display text-xl sm:text-2xl font-extrabold uppercase tracking-tight text-slate-900">
              {form.businessName || 'YOUR BUSINESS NAME'}
            </p>
          </div>
          {form.tagline && <p className="text-xs font-medium text-slate-600">{form.tagline}</p>}
          {form.address && <p className="text-xs text-slate-600">{form.address}</p>}
          <p className="text-xs font-semibold text-slate-900">
            {form.proprietorName ? `Prop: ${form.proprietorName}` : ''}
            {form.proprietorName && form.mobileNumbers ? ' · ' : ''}
            {form.mobileNumbers ? `Mob: ${form.mobileNumbers}` : ''}
          </p>
          <p className="text-[11px] font-mono-num text-slate-500 pt-1">
            Next Challan: {formatChallanNumber(form.challanPrefix, form.nextChallanNo)} · Field Label: {form.khataLabel || 'Khata / Note'}
          </p>
        </div>
      </section>

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="bp-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Business Name *
            </label>
            <input
              id="bp-name"
              type="text"
              disabled={!canEdit}
              value={form.businessName}
              onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 disabled:bg-slate-50"
            />
          </div>

          <div>
            <label htmlFor="bp-tagline" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Tagline / Subtitle
            </label>
            <input
              id="bp-tagline"
              type="text"
              disabled={!canEdit}
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>

          <div>
            <label htmlFor="bp-prop" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Proprietor / Authorized Signatory Name
            </label>
            <input
              id="bp-prop"
              type="text"
              disabled={!canEdit}
              value={form.proprietorName}
              onChange={(e) => setForm({ ...form, proprietorName: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="bp-addr" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Full Address
            </label>
            <input
              id="bp-addr"
              type="text"
              disabled={!canEdit}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>

          <div>
            <label htmlFor="bp-mob" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Mobile Numbers
            </label>
            <input
              id="bp-mob"
              type="text"
              disabled={!canEdit}
              value={form.mobileNumbers}
              onChange={(e) => setForm({ ...form, mobileNumbers: e.target.value })}
              className="w-full px-3.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>

          <div>
            <label htmlFor="bp-greeting" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Header Greeting (English / বাংলা)
            </label>
            <input
              id="bp-greeting"
              type="text"
              disabled={!canEdit}
              value={form.headerGreeting}
              onChange={(e) => setForm({ ...form, headerGreeting: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>

          <div>
            <label htmlFor="bp-logo" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Logo Monogram / Short Code
            </label>
            <input
              id="bp-logo"
              type="text"
              maxLength={6}
              disabled={!canEdit}
              value={form.logoText}
              onChange={(e) => setForm({ ...form, logoText: e.target.value.toUpperCase() })}
              className="w-full px-3.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>

          <div>
            <label htmlFor="bp-khata" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Custom Khata / Note Field Label
            </label>
            <input
              id="bp-khata"
              type="text"
              disabled={!canEdit}
              value={form.khataLabel}
              onChange={(e) => setForm({ ...form, khataLabel: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>

          <div>
            <label htmlFor="bp-prefix" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Challan Number Prefix
            </label>
            <input
              id="bp-prefix"
              type="text"
              disabled={!canEdit}
              value={form.challanPrefix}
              onChange={(e) => setForm({ ...form, challanPrefix: e.target.value.toUpperCase() })}
              className="w-full px-3.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>

          <div>
            <label htmlFor="bp-seq" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Next Auto-Increment Challan No.
            </label>
            <input
              id="bp-seq"
              type="number"
              min="1"
              disabled={!canEdit}
              value={form.nextChallanNo}
              onChange={(e) =>
                setForm({ ...form, nextChallanNo: Math.max(1, Number(e.target.value) || 1) })
              }
              className="w-full px-3.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>

          <div>
            <label htmlFor="bp-freight" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Default Freight Rate per Ton (₹)
            </label>
            <input
              id="bp-freight"
              type="number"
              min="0"
              disabled={!canEdit}
              value={form.defaultFreightRatePerTon}
              onChange={(e) =>
                setForm({ ...form, defaultFreightRatePerTon: Math.max(0, Number(e.target.value) || 0) })
              }
              className="w-full px-3.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>
        </div>

        {canEdit && (
          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : t(lang, 'saveChanges')}</span>
            </button>
          </div>
        )}
      </form>
    </div>
  );
};
