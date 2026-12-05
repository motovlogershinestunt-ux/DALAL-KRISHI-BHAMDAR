import React, { useMemo, useState } from 'react';
import { ArrowRight, Building2, Plus, Search, ShieldCheck, Trash2, X } from 'lucide-react';
import type { BusinessProfile, BusinessStatus, BusinessTenant } from '../types';
import { OWNER_BUSINESS_ID } from '../lib/firebase';

interface SuperAdminViewProps {
  businesses: BusinessTenant[];
  activeBusinessId: string;
  onEnterWorkspace: (businessId: string) => void;
  onUpdateTenant: (
    businessId: string,
    updates: { status: BusinessStatus; planLimitChallans: number; planLimitStaff: number }
  ) => Promise<void>;
  onDeleteTenant: (businessId: string) => Promise<void>;
  onCreateTenant: (input: {
    ownerEmail: string;
    profile: BusinessProfile;
    planLimitChallans: number;
    planLimitStaff: number;
  }) => Promise<void>;
}

export const SuperAdminView: React.FC<SuperAdminViewProps> = ({
  businesses,
  activeBusinessId,
  onEnterWorkspace,
  onUpdateTenant,
  onDeleteTenant,
  onCreateTenant,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BusinessStatus>('all');
  const [editingLimitsId, setEditingLimitsId] = useState<string | null>(null);
  const [limitChallanDraft, setLimitChallanDraft] = useState('1000');
  const [limitStaffDraft, setLimitStaffDraft] = useState('10');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [newBiz, setNewBiz] = useState({
    businessName: '',
    tagline: '',
    proprietorName: '',
    ownerEmail: '',
    address: '',
    mobileNumbers: '',
    challanPrefix: 'CH',
    planLimitChallans: '1000',
    planLimitStaff: '5',
  });

  const stats = useMemo(() => {
    const activeCount = businesses.filter((b) => b.status === 'active').length;
    const pendingCount = businesses.filter((b) => b.status === 'pending').length;
    const totalChallans = businesses.reduce((sum, b) => sum + b.challanCount, 0);
    const totalUsers = businesses.reduce((sum, b) => sum + b.staffCount, 0);
    return { activeCount, pendingCount, totalChallans, totalUsers };
  }, [businesses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return businesses.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.profile.businessName.toLowerCase().includes(q) ||
        b.profile.proprietorName.toLowerCase().includes(q) ||
        b.ownerEmail.toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q)
      );
    });
  }, [businesses, search, statusFilter]);

  const handleOpenLimits = (b: BusinessTenant) => {
    setEditingLimitsId(b.id);
    setLimitChallanDraft(String(b.planLimitChallans));
    setLimitStaffDraft(String(b.planLimitStaff));
  };

  const handleSaveLimits = async (b: BusinessTenant) => {
    await onUpdateTenant(b.id, {
      status: b.status,
      planLimitChallans: Math.max(0, Number(limitChallanDraft) || 0),
      planLimitStaff: Math.max(1, Number(limitStaffDraft) || 1),
    });
    setEditingLimitsId(null);
  };

  const handleCreateTenantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBiz.businessName.trim() || !newBiz.ownerEmail.trim()) return;
    await onCreateTenant({
      ownerEmail: newBiz.ownerEmail.trim().toLowerCase(),
      planLimitChallans: Math.max(10, Number(newBiz.planLimitChallans) || 1000),
      planLimitStaff: Math.max(1, Number(newBiz.planLimitStaff) || 5),
      profile: {
        businessName: newBiz.businessName.trim(),
        tagline: newBiz.tagline.trim(),
        proprietorName: newBiz.proprietorName.trim(),
        address: newBiz.address.trim(),
        mobileNumbers: newBiz.mobileNumbers.trim(),
        headerGreeting: 'Shree Ganeshay Namah',
        logoText: newBiz.businessName
          .trim()
          .split(/\s+/)
          .map((w) => w[0])
          .join('')
          .toUpperCase()
          .slice(0, 4),
        khataLabel: 'Khata / Note',
        challanPrefix: newBiz.challanPrefix.trim().toUpperCase() || 'CH',
        nextChallanNo: 1001,
        defaultFreightRatePerTon: 1200,
      },
    });
    setNewBiz({
      businessName: '',
      tagline: '',
      proprietorName: '',
      ownerEmail: '',
      address: '',
      mobileNumbers: '',
      challanPrefix: 'CH',
      planLimitChallans: '1000',
      planLimitStaff: '5',
    });
    setShowCreateModal(false);
  };

  const dalalTenant = businesses.find((b) => b.id === OWNER_BUSINESS_ID);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="max-w-xl">
          <div className="flex items-center gap-2 text-emerald-800 text-xs font-semibold mb-1">
            <ShieldCheck className="w-4 h-4" />
            <span>Platform Owner Control Center</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Super Admin Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Govern registered multi-tenant businesses, manage subscription limits, and switch directly into DALAL KRISHI BHANDER.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {dalalTenant && (
            <button
              type="button"
              onClick={() => onEnterWorkspace(dalalTenant.id)}
              className="px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Building2 className="w-4 h-4" />
              <span>Open DALAL KRISHI BHANDER</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Business Tenant</span>
          </button>
        </div>
      </div>

      {/* Platform KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Businesses</p>
          <p className="font-mono-num text-2xl font-semibold text-slate-900 mt-2">
            {businesses.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {stats.activeCount} active · {stats.pendingCount} pending approval
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Active Platform Users</p>
          <p className="font-mono-num text-2xl font-semibold text-slate-900 mt-2">
            {stats.totalUsers}
          </p>
          <p className="text-xs text-slate-500 mt-1">Business admins &amp; staff accounts</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Challans Generated</p>
          <p className="font-mono-num text-2xl font-semibold text-emerald-700 mt-2">
            {stats.totalChallans.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-slate-500 mt-1">Across all isolated tenant workspaces</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Platform Owner Business</p>
          <p className="font-display text-base font-bold text-slate-900 mt-2 truncate">
            DALAL KRISHI BHANDER
          </p>
          <p className="text-xs text-emerald-700 font-medium mt-1">
            Isolated Workspace · {dalalTenant?.challanCount ?? 0} challans
          </p>
        </div>
      </section>

      {/* Tenant Directory */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tenants by business name, proprietor, or email..."
              aria-label="Search tenants"
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start md:self-auto">
            {(['all', 'active', 'pending', 'suspended'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 capitalize ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Business &amp; Owner</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Challans / Limit</th>
                <th className="py-3 px-4 text-right">Staff / Limit</th>
                <th className="py-3 px-4 text-right">Governance Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filtered.map((b) => {
                const isOwnerBiz = b.id === OWNER_BUSINESS_ID;
                const isCurrent = b.id === activeBusinessId;
                return (
                  <tr key={b.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900 flex items-center gap-2">
                        <span>{b.profile.businessName}</span>
                        {isOwnerBiz && (
                          <span className="text-xs font-semibold text-emerald-800">
                            · Platform Owner
                          </span>
                        )}
                        {isCurrent && (
                          <span className="text-xs text-slate-500">· Active View</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        {b.profile.proprietorName || 'Proprietor'} · {b.ownerEmail}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold capitalize ${
                          b.status === 'active'
                            ? 'text-emerald-700'
                            : b.status === 'pending'
                              ? 'text-amber-700'
                              : 'text-red-700'
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num whitespace-nowrap">
                      {editingLimitsId === b.id ? (
                        <input
                          type="number"
                          aria-label={`Challan limit for ${b.profile.businessName}`}
                          value={limitChallanDraft}
                          onChange={(e) => setLimitChallanDraft(e.target.value)}
                          className="w-24 px-2 py-1 text-xs text-right border border-slate-300 rounded"
                        />
                      ) : (
                        <span>
                          {b.challanCount} / {b.planLimitChallans.toLocaleString('en-IN')}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num whitespace-nowrap">
                      {editingLimitsId === b.id ? (
                        <input
                          type="number"
                          aria-label={`Staff limit for ${b.profile.businessName}`}
                          value={limitStaffDraft}
                          onChange={(e) => setLimitStaffDraft(e.target.value)}
                          className="w-16 px-2 py-1 text-xs text-right border border-slate-300 rounded"
                        />
                      ) : (
                        <span>
                          {b.staffCount} / {b.planLimitStaff}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEnterWorkspace(b.id)}
                          className="px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-md"
                        >
                          Open Workspace
                        </button>

                        {editingLimitsId === b.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleSaveLimits(b)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-md"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingLimitsId(null)}
                              className="px-2 py-1.5 text-xs text-slate-600"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenLimits(b)}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-md"
                          >
                            Limits
                          </button>
                        )}

                        {!isOwnerBiz && b.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateTenant(b.id, {
                                status: 'active',
                                planLimitChallans: b.planLimitChallans,
                                planLimitStaff: b.planLimitStaff,
                              })
                            }
                            className="px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md"
                          >
                            Approve
                          </button>
                        )}

                        {!isOwnerBiz && b.status === 'active' && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateTenant(b.id, {
                                status: 'suspended',
                                planLimitChallans: b.planLimitChallans,
                                planLimitStaff: b.planLimitStaff,
                              })
                            }
                            className="px-2.5 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md"
                          >
                            Suspend
                          </button>
                        )}

                        {!isOwnerBiz && b.status === 'suspended' && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateTenant(b.id, {
                                status: 'active',
                                planLimitChallans: b.planLimitChallans,
                                planLimitStaff: b.planLimitStaff,
                              })
                            }
                            className="px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md"
                          >
                            Activate
                          </button>
                        )}

                        {!isOwnerBiz &&
                          (confirmDeleteId === b.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmDeleteId(null);
                                  onDeleteTenant(b.id);
                                }}
                                className="px-2 py-1 text-xs font-semibold text-white bg-red-600 rounded"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 text-xs text-slate-600"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(b.id)}
                              aria-label={`Delete tenant ${b.profile.businessName}`}
                              className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add Tenant Business Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Provision New Business Tenant"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Add New Business Tenant
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close modal"
                className="p-1 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTenantSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label htmlFor="nt-name" className="block text-xs font-semibold text-slate-700 mb-1">
                    Business Name *
                  </label>
                  <input
                    id="nt-name"
                    type="text"
                    required
                    value={newBiz.businessName}
                    onChange={(e) => setNewBiz({ ...newBiz, businessName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="nt-prop" className="block text-xs font-semibold text-slate-700 mb-1">
                    Proprietor Name
                  </label>
                  <input
                    id="nt-prop"
                    type="text"
                    value={newBiz.proprietorName}
                    onChange={(e) => setNewBiz({ ...newBiz, proprietorName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="nt-email" className="block text-xs font-semibold text-slate-700 mb-1">
                    Owner Email *
                  </label>
                  <input
                    id="nt-email"
                    type="email"
                    required
                    value={newBiz.ownerEmail}
                    onChange={(e) => setNewBiz({ ...newBiz, ownerEmail: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="nt-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                    Mobile Numbers
                  </label>
                  <input
                    id="nt-phone"
                    type="text"
                    value={newBiz.mobileNumbers}
                    onChange={(e) => setNewBiz({ ...newBiz, mobileNumbers: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="nt-prefix" className="block text-xs font-semibold text-slate-700 mb-1">
                    Challan Prefix
                  </label>
                  <input
                    id="nt-prefix"
                    type="text"
                    value={newBiz.challanPrefix}
                    onChange={(e) => setNewBiz({ ...newBiz, challanPrefix: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="nt-chlim" className="block text-xs font-semibold text-slate-700 mb-1">
                    Challan Limit
                  </label>
                  <input
                    id="nt-chlim"
                    type="number"
                    min="10"
                    value={newBiz.planLimitChallans}
                    onChange={(e) => setNewBiz({ ...newBiz, planLimitChallans: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="nt-stlim" className="block text-xs font-semibold text-slate-700 mb-1">
                    Staff Limit
                  </label>
                  <input
                    id="nt-stlim"
                    type="number"
                    min="1"
                    value={newBiz.planLimitStaff}
                    onChange={(e) => setNewBiz({ ...newBiz, planLimitStaff: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                >
                  Create Tenant
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
