import React, { useMemo, useState } from 'react';
import { Pencil, Printer, Search, Trash2 } from 'lucide-react';
import type { Challan, Language, StaffPermissions } from '../types';
import { formatINR, formatWeight } from '../utils/calculations';
import { t } from '../utils/i18n';

interface ChallanListViewProps {
  lang: Language;
  challans: Challan[];
  permissions: StaffPermissions;
  onNewChallan: () => void;
  onEditChallan: (challan: Challan) => void;
  onDeleteChallan: (challan: Challan) => void;
  onPreviewChallan: (challan: Challan) => void;
}

export const ChallanListView: React.FC<ChallanListViewProps> = ({
  lang,
  challans,
  permissions,
  onNewChallan,
  onEditChallan,
  onDeleteChallan,
  onPreviewChallan,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'cancelled'>('all');
  const [freightFilter, setFreightFilter] = useState<'all' | 'with_freight'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return challans.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (freightFilter === 'with_freight' && !c.freight.enabled) return false;
      if (!q) return true;
      return (
        c.challanNo.toLowerCase().includes(q) ||
        c.customerName.toLowerCase().includes(q) ||
        c.vehicleNo.toLowerCase().includes(q) ||
        c.khataNote.toLowerCase().includes(q) ||
        c.createdByName.toLowerCase().includes(q)
      );
    });
  }, [challans, search, statusFilter, freightFilter]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          {t(lang, 'challans')}
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          {filtered.length} of {challans.length} challans shown
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(lang, 'searchPlaceholder')}
            aria-label="Search challans"
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'active', 'cancelled'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st === 'all' ? 'All' : st === 'active' ? t(lang, 'active') : t(lang, 'cancelled')}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              setFreightFilter((prev) => (prev === 'all' ? 'with_freight' : 'all'))
            }
            className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              freightFilter === 'with_freight'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {freightFilter === 'with_freight' ? 'Freight Included Only' : 'Filter: With Freight'}
          </button>
        </div>
      </div>

      {/* Challan Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm text-slate-500">
              {challans.length === 0 ? t(lang, 'noChallansYet') : 'No challans match your search or filters.'}
            </p>
            {challans.length === 0 && permissions.canCreateChallan && (
              <button
                type="button"
                onClick={onNewChallan}
                className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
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
                  <th className="py-3 px-4 text-right">{t(lang, 'bagsUnits')}</th>
                  <th className="py-3 px-4 text-right">{t(lang, 'totalWeight')}</th>
                  <th className="py-3 px-4 text-right">Current Bill</th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4 text-right">{t(lang, 'netBalanceDue')}</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((ch) => (
                  <tr key={ch.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono-num font-semibold text-slate-900">{ch.challanNo}</div>
                      <div className="text-xs text-slate-500">
                        {ch.despatchDate}
                        {ch.status === 'cancelled' && (
                          <span className="text-red-700 font-semibold"> · Cancelled</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">{ch.customerName}</div>
                      <div className="text-xs text-slate-500">
                        {[
                          ch.vehicleNo ? `Lorry: ${ch.vehicleNo}` : '',
                          ch.khataNote,
                          `By ${ch.createdByName}`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-slate-700 whitespace-nowrap">
                      {ch.totalBags}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-slate-700 whitespace-nowrap">
                      {formatWeight(ch.totalWeight)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-medium text-slate-900 whitespace-nowrap">
                      {permissions.canViewFinancials ? formatINR(ch.challanAmount) : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-emerald-700 whitespace-nowrap">
                      {permissions.canViewFinancials ? formatINR(ch.payments.totalPayments) : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="font-mono-num font-semibold text-slate-900">
                        {permissions.canViewFinancials ? formatINR(ch.netBalanceDue) : '—'}
                      </div>
                      {ch.freight.enabled && (
                        <div className="text-xs font-mono-num text-slate-500">
                          Freight: {formatINR(ch.freight.netPayable)}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onPreviewChallan(ch)}
                          aria-label={`Print or download PDF for ${ch.challanNo}`}
                          className="px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 rounded-md inline-flex items-center gap-1"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Print / PDF</span>
                        </button>
                        {permissions.canEditChallan && (
                          <button
                            type="button"
                            onClick={() => onEditChallan(ch)}
                            aria-label={`Edit challan ${ch.challanNo}`}
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                        {permissions.canDeleteChallan &&
                          (confirmDeleteId === ch.id ? (
                            <div className="inline-flex items-center gap-1 ml-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmDeleteId(null);
                                  onDeleteChallan(ch);
                                }}
                                className="px-2 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(ch.id)}
                              aria-label={`Delete challan ${ch.challanNo}`}
                              className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
