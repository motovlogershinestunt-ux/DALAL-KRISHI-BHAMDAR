import React from 'react';
import { ArrowUpRight, Printer } from 'lucide-react';
import type { Challan, Customer, Language, StaffPermissions } from '../types';
import { formatINR, formatWeight } from '../utils/calculations';
import { t } from '../utils/i18n';

interface DashboardViewProps {
  lang: Language;
  businessName: string;
  challans: Challan[];
  customers: Customer[];
  permissions: StaffPermissions;
  planLimitChallans: number;
  onNewChallan: (customerId?: string) => void;
  onPreviewChallan: (challan: Challan) => void;
  onOpenCustomerKhata: (customerId: string) => void;
  onNavigateChallans: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  lang,
  businessName,
  challans,
  customers,
  permissions,
  planLimitChallans,
  onNewChallan,
  onPreviewChallan,
  onOpenCustomerKhata,
  onNavigateChallans,
}) => {
  const activeChallans = challans.filter((c) => c.status === 'active');
  const totalBilled = activeChallans.reduce((sum, c) => sum + c.challanAmount, 0);
  const totalCollected = activeChallans.reduce((sum, c) => sum + c.payments.totalPayments, 0);
  const totalOutstanding = customers.reduce((sum, c) => sum + Math.max(0, c.currentBalance), 0);

  const recentChallans = challans.slice(0, 6);
  const sortedCustomers = [...customers]
    .sort((a, b) => b.currentBalance - a.currentBalance)
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          {businessName}
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          {activeChallans.length} active challans · {customers.length} customer khata accounts · Plan usage {challans.length} / {planLimitChallans.toLocaleString('en-IN')}
        </p>
      </div>

      {/* 4-Column Flat KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" aria-label="Financial Summary">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{t(lang, 'totalChallans')}</p>
          <p className="font-mono-num text-2xl font-semibold text-slate-900 mt-2">
            {activeChallans.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {activeChallans.reduce((acc, c) => acc + c.totalBags, 0).toLocaleString('en-IN')} bags despatched
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{t(lang, 'totalBilled')}</p>
          <p className="font-mono-num text-2xl font-semibold text-slate-900 mt-2">
            {permissions.canViewFinancials ? formatINR(totalBilled) : 'Restricted'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {formatWeight(activeChallans.reduce((acc, c) => acc + c.totalWeight, 0))} total weight
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{t(lang, 'totalCollected')}</p>
          <p className="font-mono-num text-2xl font-semibold text-emerald-700 mt-2">
            {permissions.canViewFinancials ? formatINR(totalCollected) : 'Restricted'}
          </p>
          <p className="text-xs text-slate-500 mt-1">Cash, Bank/UPI &amp; adjustments</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{t(lang, 'outstandingDue')}</p>
          <p className="font-mono-num text-2xl font-semibold text-amber-700 mt-2">
            {permissions.canViewFinancials ? formatINR(totalOutstanding) : 'Restricted'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Across {customers.filter((c) => c.currentBalance > 0).length} open khata accounts
          </p>
        </div>
      </section>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Recent Challans Table */}
        <section className="xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-bold text-slate-900">
              {t(lang, 'recentChallans')}
            </h2>
            <button
              type="button"
              onClick={onNavigateChallans}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>View All</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentChallans.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-slate-500">{t(lang, 'noChallansYet')}</p>
              {permissions.canCreateChallan && (
                <button
                  type="button"
                  onClick={() => onNewChallan()}
                  className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors"
                >
                  {t(lang, 'createFirstChallan')}
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">{t(lang, 'challanNo')}</th>
                    <th className="py-3 px-4">{t(lang, 'customerName')}</th>
                    <th className="py-3 px-4 text-right">{t(lang, 'totalWeight')}</th>
                    <th className="py-3 px-4 text-right">{t(lang, 'amount')}</th>
                    <th className="py-3 px-4 text-right">{t(lang, 'netBalanceDue')}</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {recentChallans.map((ch) => (
                    <tr key={ch.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono-num font-semibold text-slate-900">{ch.challanNo}</div>
                        <div className="text-xs text-slate-500">{ch.despatchDate}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{ch.customerName}</div>
                        <div className="text-xs text-slate-500">
                          {ch.vehicleNo || 'Direct'} · By {ch.createdByName}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-slate-700 whitespace-nowrap">
                        {formatWeight(ch.totalWeight)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-medium text-slate-900 whitespace-nowrap">
                        {permissions.canViewFinancials ? formatINR(ch.challanAmount) : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-semibold text-slate-900 whitespace-nowrap">
                        {permissions.canViewFinancials ? formatINR(ch.netBalanceDue) : '—'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onPreviewChallan(ch)}
                          aria-label={`Print or preview challan ${ch.challanNo}`}
                          className="px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 rounded-md transition-colors inline-flex items-center gap-1"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>PDF</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Customer Khata Summary */}
        <section className="xl:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-bold text-slate-900">
              {t(lang, 'topCustomerDues')}
            </h2>
          </div>

          {sortedCustomers.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No customer khata accounts added yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {sortedCustomers.map((cust) => (
                <div key={cust.id} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenCustomerKhata(cust.id)}
                      className="text-sm font-semibold text-slate-900 hover:text-emerald-700 truncate block text-left"
                    >
                      {cust.name}
                    </button>
                    <p className="text-xs text-slate-500 truncate">
                      {cust.address || cust.phone || 'Customer Khata'}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`font-mono-num text-sm font-semibold ${
                        cust.currentBalance > 0
                          ? 'text-amber-700'
                          : cust.currentBalance < 0
                            ? 'text-emerald-700'
                            : 'text-slate-500'
                      }`}
                    >
                      {permissions.canViewFinancials ? formatINR(cust.currentBalance) : '—'}
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenCustomerKhata(cust.id)}
                      className="text-xs text-emerald-700 hover:underline font-medium"
                    >
                      Open Khata
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
