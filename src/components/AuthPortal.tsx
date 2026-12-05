import React, { useState } from 'react';
import { ArrowRight, Building2, CheckCircle2, FileText, ShieldCheck, Truck, Users } from 'lucide-react';
import type { BusinessProfile, Language, StaffInvite } from '../types';

interface AuthPortalProps {
  mode: 'signed_out' | 'onboarding';
  lang: Language;
  onToggleLang: () => void;
  userEmail?: string;
  userName?: string;
  pendingInvites?: StaffInvite[];
  authError?: string | null;
  busy?: boolean;
  onGoogleSignIn: () => void;
  onEnterDemoMode: () => void;
  onRegisterBusiness?: (profile: BusinessProfile) => Promise<void>;
  onAcceptInvite?: (invite: StaffInvite) => Promise<void>;
  onSignOut?: () => void;
}

export const AuthPortal: React.FC<AuthPortalProps> = ({
  mode,
  lang,
  onToggleLang,
  userEmail,
  userName,
  pendingInvites = [],
  authError,
  busy = false,
  onGoogleSignIn,
  onEnterDemoMode,
  onRegisterBusiness,
  onAcceptInvite,
  onSignOut,
}) => {
  const [form, setForm] = useState<BusinessProfile>({
    businessName: '',
    tagline: '',
    proprietorName: userName || '',
    address: '',
    mobileNumbers: '',
    headerGreeting: 'Shree Ganeshay Namah',
    logoText: '',
    khataLabel: 'Khata / Note',
    challanPrefix: 'CH',
    nextChallanNo: 1001,
    defaultFreightRatePerTon: 1200,
  });
  const [formError, setFormError] = useState('');

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.businessName.trim()) {
      setFormError('Please enter your Business Name.');
      return;
    }
    if (!form.proprietorName.trim()) {
      setFormError('Please enter the Proprietor / Authorized Signatory Name.');
      return;
    }
    setFormError('');
    if (onRegisterBusiness) {
      const derivedLogo =
        form.logoText.trim() ||
        form.businessName
          .trim()
          .split(/\s+/)
          .map((w) => w[0])
          .join('')
          .toUpperCase()
          .slice(0, 4);
      await onRegisterBusiness({
        ...form,
        logoText: derivedLogo,
      });
    }
  };

  if (mode === 'onboarding') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            KhataChallan
          </span>
          <div className="flex items-center gap-4 text-sm text-slate-600">
            <span className="truncate max-w-[220px]">{userEmail}</span>
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="text-slate-600 hover:text-slate-900 font-medium whitespace-nowrap shrink-0"
              >
                Sign Out
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-10 space-y-8">
          {pendingInvites.length > 0 && onAcceptInvite && (
            <section className="bg-white border border-emerald-200 rounded-xl p-6 space-y-4">
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-slate-900">
                  Staff Workspace Invitation Found
                </h2>
                <p className="text-sm text-slate-600">
                  Your account ({userEmail}) has been invited to join an existing business workspace.
                </p>
              </div>
              <div className="divide-y divide-slate-200 border-t border-slate-200">
                {pendingInvites.map((inv) => (
                  <div key={inv.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="font-semibold text-slate-900">{inv.businessName}</p>
                      <p className="text-xs text-slate-500">
                        Role: {inv.roleTitle || 'Staff'} · Invited as {inv.name}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onAcceptInvite(inv)}
                      className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      Join {inv.businessName}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Register Your Business Workspace
              </h1>
              <p className="text-sm text-slate-600">
                Set up your private, isolated billing & Khata database. These details appear automatically on your printed Portrait A4 Challans.
              </p>
            </div>

            {(formError || authError) && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                {formError || authError}
              </div>
            )}

            <form onSubmit={handleRegisterSubmit} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="reg-biz-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Business Name *
                  </label>
                  <input
                    id="reg-biz-name"
                    type="text"
                    required
                    value={form.businessName}
                    onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                    placeholder="e.g., SHREE GANESH AGRO TRADERS"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label htmlFor="reg-tagline" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Tagline / Business Subtitle
                  </label>
                  <input
                    id="reg-tagline"
                    type="text"
                    value={form.tagline}
                    onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                    placeholder="e.g., Wholesale Fertilizers, Seeds & Grain"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label htmlFor="reg-proprietor" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Proprietor / Authorized Signatory *
                  </label>
                  <input
                    id="reg-proprietor"
                    type="text"
                    required
                    value={form.proprietorName}
                    onChange={(e) => setForm({ ...form, proprietorName: e.target.value })}
                    placeholder="Full name for challan signature block"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="reg-address" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Full Business Address
                  </label>
                  <input
                    id="reg-address"
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Market Road, District, State - PIN"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label htmlFor="reg-mobile" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Mobile Numbers
                  </label>
                  <input
                    id="reg-mobile"
                    type="text"
                    value={form.mobileNumbers}
                    onChange={(e) => setForm({ ...form, mobileNumbers: e.target.value })}
                    placeholder="+91 98320 00000"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label htmlFor="reg-greeting" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Challan Header Greeting
                  </label>
                  <input
                    id="reg-greeting"
                    type="text"
                    value={form.headerGreeting}
                    onChange={(e) => setForm({ ...form, headerGreeting: e.target.value })}
                    placeholder="জয় মা কালী / Shree Ganeshay Namah"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label htmlFor="reg-prefix" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Challan Prefix
                  </label>
                  <input
                    id="reg-prefix"
                    type="text"
                    value={form.challanPrefix}
                    onChange={(e) => setForm({ ...form, challanPrefix: e.target.value.toUpperCase() })}
                    placeholder="e.g., CH or DKB"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label htmlFor="reg-khata-label" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Custom Khata / Note Label
                  </label>
                  <input
                    id="reg-khata-label"
                    type="text"
                    value={form.khataLabel}
                    onChange={(e) => setForm({ ...form, khataLabel: e.target.value })}
                    placeholder="Khata / Season Note"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <span>{busy ? 'Creating Workspace...' : 'Create Isolated Business Workspace'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 px-6 lg:px-10 py-4 flex items-center justify-between gap-8">
        <a href="#top" className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          KhataChallan
        </a>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <a href="#capabilities" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Challan Engine
          </a>
          <a href="#capabilities" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Customer Khata
          </a>
          <a href="#capabilities" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Truck Freight
          </a>
          <a href="#capabilities" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Multi-Tenant
          </a>
        </nav>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onGoogleSignIn}
            disabled={busy}
            className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            Sign in with Google
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-12 lg:py-16 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <p className="text-xs font-semibold text-emerald-800">
                Multi-Tenant Agri-Trade & Wholesale Ledger Platform · English & বাংলা
              </p>
              <h1
                className="font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-slate-900 leading-[1.12]"
                style={{ textWrap: 'balance' }}
              >
                Challan Billing, Customer Khata &amp; Truck Freight in One Isolated Workspace
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                Built for wholesale traders, fertilizer dealers, and transport operators. Customize every business header, auto-calculate weights per quintal or kg, reconcile multi-mode Khata payments, and print straight vertical Portrait A4 challans.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onGoogleSignIn}
                disabled={busy}
                className="px-5 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <span>{busy ? 'Connecting...' : 'Sign in with Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onEnterDemoMode}
                className="px-5 py-3 text-sm font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Open DALAL KRISHI BHANDER Demo
              </button>
              <button
                type="button"
                onClick={onToggleLang}
                className="px-3.5 py-3 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                {lang === 'en' ? 'বাংলা মোড' : 'English Mode'}
              </button>
            </div>

            {authError && (
              <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                {authError}
              </div>
            )}

            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
              <span>Straight Portrait A4 PDF</span>
              <span aria-hidden="true">·</span>
              <span>Indian Rupee (₹) Formatting</span>
              <span aria-hidden="true">·</span>
              <span>Super Admin &amp; Staff RBAC</span>
              <span aria-hidden="true">·</span>
              <span>WhatsApp Challan Sharing</span>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <p className="text-xs text-slate-500">জয় মা কালী · Sample Challan</p>
                  <p className="font-display text-base font-bold text-slate-900">DALAL KRISHI BHANDER</p>
                </div>
                <span className="font-mono-num text-xs font-semibold text-emerald-800">DKB-1004</span>
              </div>

              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>IFFCO DAP (30 Bags × 50 Kg)</span>
                  <span className="font-mono-num font-medium text-slate-900">₹41,100.00</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Neem Urea (40 Bags × 45 Kg)</span>
                  <span className="font-mono-num font-medium text-slate-900">₹11,160.00</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>MOP Potash (10 Bags × 50 Kg)</span>
                  <span className="font-mono-num font-medium text-slate-900">₹17,200.00</span>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-3 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Previous Khata Balance</span>
                  <span className="font-mono-num">₹42,000.00</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>Payments (Cash + Bank/UPI + Adj.)</span>
                  <span className="font-mono-num">-₹36,960.00</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Current Challan Bill (3,800 Kg)</span>
                  <span className="font-mono-num">+₹69,460.00</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                  <span>Net Total Balance Due</span>
                  <span className="font-mono-num">₹74,500.00</span>
                </div>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-600 flex items-center justify-between">
              <span>Truck Freight (3.8T × ₹1,350 − ₹2,000 Adv.)</span>
              <span className="font-mono-num font-semibold text-slate-900">₹3,130.00</span>
            </div>
          </div>
        </div>

        <section id="capabilities" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-4 border-t border-slate-200">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
            <ShieldCheck className="w-5 h-5 text-emerald-700" />
            <h2 className="font-display text-sm font-bold text-slate-900">Super Admin Control</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Approve, activate, suspend, or set challan limits for every tenant while running DALAL KRISHI BHANDER in its own isolated workspace.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
            <FileText className="w-5 h-5 text-emerald-700" />
            <h2 className="font-display text-sm font-bold text-slate-900">Auto-Calc Challan &amp; PDF</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Bags × Weight, per-Quintal or per-Kg rates, and straight Portrait A4 print/PDF export with Proprietor-only signatory block.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
            <Building2 className="w-5 h-5 text-emerald-700" />
            <h2 className="font-display text-sm font-bold text-slate-900">Customer Khata Ledger</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Auto-pull previous balances, split Cash, Bank/UPI, and custom adjustments, and inspect running balances per customer.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
            <div className="flex items-center gap-2 text-emerald-700">
              <Truck className="w-5 h-5" />
              <Users className="w-4 h-4" />
            </div>
            <h2 className="font-display text-sm font-bold text-slate-900">Freight &amp; Staff RBAC</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Toggle per-ton truck carrying calculations per challan and track every staff action with granular permissions and audit logs.
            </p>
          </div>
        </section>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>
            Platform owner email (<span className="font-mono-num">motovlogershinestunt@gmail.com</span>) receives automatic Super Admin access on Google Sign-In.
          </span>
        </div>
      </main>
    </div>
  );
};
