import React, { useMemo, useState } from 'react';
import { FilePlus2, MessageCircle, Plus, Search, Wallet, X } from 'lucide-react';
import type {
  BusinessProfile,
  Challan,
  Customer,
  Language,
  LedgerEntry,
  PaymentMode,
  StaffPermissions,
} from '../types';
import {
  buildWhatsAppUrl,
  formatINR,
  recomputeRunningLedger,
} from '../utils/calculations';
import { t } from '../utils/i18n';

interface CustomerKhataViewProps {
  lang: Language;
  profile: BusinessProfile;
  customers: Customer[];
  challans: Challan[];
  ledgerEntries: LedgerEntry[];
  selectedCustomerId: string | null;
  permissions: StaffPermissions;
  onSelectCustomer: (id: string) => void;
  onAddCustomer: (input: {
    name: string;
    address: string;
    phone: string;
    openingBalance: number;
    notes: string;
  }) => Promise<void>;
  onRecordPayment: (input: {
    customerId: string;
    date: string;
    amount: number;
    paymentMode: PaymentMode;
    referenceNo: string;
    description: string;
  }) => Promise<void>;
  onNewChallanForCustomer: (customerId: string) => void;
  onPreviewChallan: (challan: Challan) => void;
}

export const CustomerKhataView: React.FC<CustomerKhataViewProps> = ({
  lang,
  profile,
  customers,
  challans,
  ledgerEntries,
  selectedCustomerId,
  permissions,
  onSelectCustomer,
  onAddCustomer,
  onRecordPayment,
  onNewChallanForCustomer,
  onPreviewChallan,
}) => {
  const [search, setSearch] = useState('');
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  const [newCust, setNewCust] = useState({
    name: '',
    address: '',
    phone: '',
    openingBalance: '0',
    notes: '',
  });
  const [custError, setCustError] = useState('');

  const [payForm, setPayForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    amount: '',
    paymentMode: 'cash' as PaymentMode,
    referenceNo: '',
    description: '',
  });
  const [payError, setPayError] = useState('');

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
    );
  }, [customers, search]);

  const activeCustomer =
    customers.find((c) => c.id === selectedCustomerId) || filteredCustomers[0] || null;

  const customerLedger = useMemo(() => {
    if (!activeCustomer) return { entries: [], closingBalance: 0 };
    const entries = ledgerEntries.filter((e) => e.customerId === activeCustomer.id);
    if (entries.length === 0) {
      return { entries: [], closingBalance: activeCustomer.currentBalance };
    }
    const hasOpeningRow = entries.some((e) => e.type === 'opening');
    return recomputeRunningLedger(hasOpeningRow ? 0 : activeCustomer.openingBalance, entries);
  }, [activeCustomer, ledgerEntries]);

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCust.name.trim()) {
      setCustError('Customer name is required.');
      return;
    }
    setCustError('');
    await onAddCustomer({
      name: newCust.name.trim(),
      address: newCust.address.trim(),
      phone: newCust.phone.trim(),
      openingBalance: Number(newCust.openingBalance) || 0,
      notes: newCust.notes.trim(),
    });
    setNewCust({ name: '', address: '', phone: '', openingBalance: '0', notes: '' });
    setShowAddCustomer(false);
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCustomer) return;
    const amt = Number(payForm.amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setPayError('Enter a valid positive payment amount.');
      return;
    }
    setPayError('');
    await onRecordPayment({
      customerId: activeCustomer.id,
      date: payForm.date,
      amount: amt,
      paymentMode: payForm.paymentMode,
      referenceNo: payForm.referenceNo.trim() || `PAY-${Date.now().toString().slice(-4)}`,
      description:
        payForm.description.trim() ||
        `Payment received via ${payForm.paymentMode.replace('_', '/').toUpperCase()}`,
    });
    setPayForm({
      date: new Date().toISOString().slice(0, 10),
      amount: '',
      paymentMode: 'cash',
      referenceNo: '',
      description: '',
    });
    setShowPaymentModal(false);
  };

  const reminderText = activeCustomer
    ? `*${profile.businessName}*\nKhata Statement Reminder\nCustomer: *${activeCustomer.name}*\nCurrent Closing Balance Due: *${formatINR(activeCustomer.currentBalance)}*\n${profile.mobileNumbers ? `Contact: ${profile.mobileNumbers}` : ''}`
    : '';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {t(lang, 'customersKhata')}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {customers.length} customers · Total Receivable:{' '}
            <span className="font-mono-num font-semibold text-slate-900">
              {permissions.canViewFinancials
                ? formatINR(customers.reduce((s, c) => s + Math.max(0, c.currentBalance), 0))
                : 'Restricted'}
            </span>
          </p>
        </div>

        {permissions.canManageCustomers && (
          <button
            type="button"
            onClick={() => setShowAddCustomer(true)}
            className="px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>{t(lang, 'addCustomer')}</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Customer Directory List */}
        <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-3.5 border-b border-slate-200">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer..."
                aria-label="Search customers"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-200 max-h-[580px] overflow-y-auto">
            {filteredCustomers.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No customers found.</div>
            ) : (
              filteredCustomers.map((c) => {
                const isSelected = activeCustomer?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectCustomer(c.id)}
                    className={`w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 transition-colors ${
                      isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className={`text-sm font-semibold truncate ${isSelected ? 'text-emerald-900' : 'text-slate-900'}`}>
                        {c.name}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {c.address || c.phone || 'Khata Account'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono-num text-sm font-semibold ${
                          c.currentBalance > 0
                            ? 'text-amber-700'
                            : c.currentBalance < 0
                              ? 'text-emerald-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {permissions.canViewFinancials ? formatINR(c.currentBalance) : '—'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {c.currentBalance > 0 ? 'Due' : c.currentBalance < 0 ? 'Advance' : 'Settled'}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Detailed Customer Khata Ledger-Book */}
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          {!activeCustomer ? (
            <div className="p-12 text-center text-sm text-slate-500">
              Select a customer to view their complete Khata ledger book.
            </div>
          ) : (
            <div>
              <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    {activeCustomer.name}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {[activeCustomer.address, activeCustomer.phone].filter(Boolean).join(' · ') || 'Customer Khata'}
                  </p>
                  {activeCustomer.notes && (
                    <p className="text-xs text-slate-600 pt-1">{activeCustomer.notes}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {permissions.canRecordPayments && (
                    <button
                      type="button"
                      onClick={() => setShowPaymentModal(true)}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      <span>{t(lang, 'recordPayment')}</span>
                    </button>
                  )}
                  {permissions.canCreateChallan && (
                    <button
                      type="button"
                      onClick={() => onNewChallanForCustomer(activeCustomer.id)}
                      className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <FilePlus2 className="w-3.5 h-3.5" />
                      <span>{t(lang, 'newChallan')}</span>
                    </button>
                  )}
                  <a
                    href={buildWhatsAppUrl(activeCustomer.phone, reminderText)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </div>

              {/* Balance Strip */}
              <div className="grid grid-cols-3 divide-x divide-slate-200 border-b border-slate-200 bg-slate-50 text-center">
                <div className="p-3.5">
                  <p className="text-xs text-slate-500">{t(lang, 'openingBalance')}</p>
                  <p className="font-mono-num text-sm font-semibold text-slate-900 mt-1">
                    {permissions.canViewFinancials ? formatINR(activeCustomer.openingBalance) : '—'}
                  </p>
                </div>
                <div className="p-3.5">
                  <p className="text-xs text-slate-500">Ledger Entries</p>
                  <p className="font-mono-num text-sm font-semibold text-slate-900 mt-1">
                    {customerLedger.entries.length}
                  </p>
                </div>
                <div className="p-3.5">
                  <p className="text-xs text-slate-500">{t(lang, 'closingBalance')}</p>
                  <p className="font-mono-num text-base font-bold text-emerald-800 mt-1">
                    {permissions.canViewFinancials ? formatINR(activeCustomer.currentBalance) : '—'}
                  </p>
                </div>
              </div>

              {/* Chronological Ledger Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-white text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Particulars &amp; Ref</th>
                      <th className="py-3 px-4 text-right">{t(lang, 'debitBilled')}</th>
                      <th className="py-3 px-4 text-right">{t(lang, 'creditPaid')}</th>
                      <th className="py-3 px-4 text-right">{t(lang, 'runningBalance')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {customerLedger.entries.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                          No transactions recorded for this customer yet.
                        </td>
                      </tr>
                    ) : (
                      customerLedger.entries.map((entry) => {
                        const linkedChallan = entry.challanId
                          ? challans.find((c) => c.id === entry.challanId)
                          : undefined;
                        return (
                          <tr key={entry.id} className="hover:bg-slate-50 transition-colors">
                            <td className="py-3 px-4 font-mono-num text-xs text-slate-600 whitespace-nowrap">
                              {entry.date}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-medium text-slate-900 flex items-center gap-2">
                                <span>{entry.description}</span>
                                {linkedChallan && (
                                  <button
                                    type="button"
                                    onClick={() => onPreviewChallan(linkedChallan)}
                                    className="text-xs font-semibold text-emerald-700 hover:underline whitespace-nowrap shrink-0"
                                  >
                                    View PDF
                                  </button>
                                )}
                              </div>
                              <div className="text-xs text-slate-500">
                                {entry.referenceNo} · {entry.type.toUpperCase()}
                                {entry.paymentMode !== 'none'
                                  ? ` · Mode: ${entry.paymentMode.replace('_', '/')}`
                                  : ''}{' '}
                                · By {entry.createdByName}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right font-mono-num text-slate-900 whitespace-nowrap">
                              {entry.debit > 0 && permissions.canViewFinancials
                                ? formatINR(entry.debit)
                                : '—'}
                            </td>
                            <td className="py-3 px-4 text-right font-mono-num text-emerald-700 font-medium whitespace-nowrap">
                              {entry.credit > 0 && permissions.canViewFinancials
                                ? formatINR(entry.credit)
                                : '—'}
                            </td>
                            <td className="py-3 px-4 text-right font-mono-num font-semibold text-slate-900 whitespace-nowrap">
                              {permissions.canViewFinancials ? formatINR(entry.runningBalance) : '—'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Add Customer Modal */}
      {showAddCustomer && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add New Customer"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="font-display text-lg font-bold text-slate-900">{t(lang, 'addCustomer')}</h2>
              <button
                type="button"
                onClick={() => setShowAddCustomer(false)}
                aria-label="Close modal"
                className="p-1 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {custError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {custError}
              </div>
            )}

            <form onSubmit={handleCreateCustomer} className="space-y-3.5">
              <div>
                <label htmlFor="nc-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  {t(lang, 'customerName')} *
                </label>
                <input
                  id="nc-name"
                  type="text"
                  required
                  value={newCust.name}
                  onChange={(e) => setNewCust({ ...newCust, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label htmlFor="nc-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                  {t(lang, 'contactNo')}
                </label>
                <input
                  id="nc-phone"
                  type="text"
                  value={newCust.phone}
                  onChange={(e) => setNewCust({ ...newCust, phone: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="nc-addr" className="block text-xs font-semibold text-slate-700 mb-1">
                  {t(lang, 'address')}
                </label>
                <input
                  id="nc-addr"
                  type="text"
                  value={newCust.address}
                  onChange={(e) => setNewCust({ ...newCust, address: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="nc-open" className="block text-xs font-semibold text-slate-700 mb-1">
                  {t(lang, 'openingBalance')} (₹)
                </label>
                <input
                  id="nc-open"
                  type="number"
                  step="any"
                  value={newCust.openingBalance}
                  onChange={(e) => setNewCust({ ...newCust, openingBalance: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono-num text-right border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="nc-notes" className="block text-xs font-semibold text-slate-700 mb-1">
                  Notes
                </label>
                <input
                  id="nc-notes"
                  type="text"
                  value={newCust.notes}
                  onChange={(e) => setNewCust({ ...newCust, notes: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddCustomer(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
                >
                  {t(lang, 'cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                >
                  Save Customer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Standalone Payment Receipt Modal */}
      {showPaymentModal && activeCustomer && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Record Customer Payment"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {t(lang, 'recordPayment')}
                </h2>
                <p className="text-xs text-slate-500">
                  {activeCustomer.name} · Current Due: {formatINR(activeCustomer.currentBalance)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                aria-label="Close payment modal"
                className="p-1 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {payError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {payError}
              </div>
            )}

            <form onSubmit={handlePaymentSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rp-date" className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Date
                  </label>
                  <input
                    id="rp-date"
                    type="date"
                    value={payForm.date}
                    onChange={(e) => setPayForm({ ...payForm, date: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="rp-mode" className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Mode
                  </label>
                  <select
                    id="rp-mode"
                    value={payForm.paymentMode}
                    onChange={(e) =>
                      setPayForm({ ...payForm, paymentMode: e.target.value as PaymentMode })
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="cash">Cash</option>
                    <option value="bank_upi">Account / Bank / UPI</option>
                    <option value="other">Other / Adjustment</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="rp-amt" className="block text-xs font-semibold text-slate-700 mb-1">
                  Amount Received (₹) *
                </label>
                <input
                  id="rp-amt"
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  value={payForm.amount}
                  onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono-num text-right font-semibold border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label htmlFor="rp-ref" className="block text-xs font-semibold text-slate-700 mb-1">
                  Receipt / UTR Reference
                </label>
                <input
                  id="rp-ref"
                  type="text"
                  value={payForm.referenceNo}
                  onChange={(e) => setPayForm({ ...payForm, referenceNo: e.target.value })}
                  placeholder="e.g., UPI #449120 or Cash Slip #12"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label htmlFor="rp-desc" className="block text-xs font-semibold text-slate-700 mb-1">
                  Note / Remarks
                </label>
                <input
                  id="rp-desc"
                  type="text"
                  value={payForm.description}
                  onChange={(e) => setPayForm({ ...payForm, description: e.target.value })}
                  placeholder="Optional payment remarks"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
                >
                  {t(lang, 'cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                >
                  Save Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
