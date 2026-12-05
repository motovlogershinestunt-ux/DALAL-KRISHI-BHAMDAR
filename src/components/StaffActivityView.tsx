import React, { useState } from 'react';
import { History, Plus, Shield, UserCheck, UserX, X } from 'lucide-react';
import type {
  ActivityLog,
  BusinessMember,
  Language,
  StaffInvite,
  StaffPermissions,
} from '../types';
import { DEFAULT_STAFF_PERMISSIONS } from '../types';
import { t } from '../utils/i18n';

interface StaffActivityViewProps {
  lang: Language;
  members: BusinessMember[];
  invites: StaffInvite[];
  activityLogs: ActivityLog[];
  isBusinessAdmin: boolean;
  planLimitStaff: number;
  onAddStaff: (input: {
    name: string;
    email: string;
    phone: string;
    roleTitle: string;
    permissions: StaffPermissions;
  }) => Promise<void>;
  onUpdateMember: (
    memberUid: string,
    updates: {
      name: string;
      phone: string;
      roleTitle: string;
      role: 'business_admin' | 'staff';
      active: boolean;
      permissions: StaffPermissions;
    }
  ) => Promise<void>;
  onRevokeInvite: (inviteId: string) => Promise<void>;
}

const PERMISSION_LABELS: Array<{ key: keyof StaffPermissions; label: string }> = [
  { key: 'canCreateChallan', label: 'Create Challans' },
  { key: 'canEditChallan', label: 'Edit Challans' },
  { key: 'canDeleteChallan', label: 'Delete Challans' },
  { key: 'canViewFinancials', label: 'View Financial Totals' },
  { key: 'canManageCustomers', label: 'Manage Customers' },
  { key: 'canRecordPayments', label: 'Record Payments' },
];

export const StaffActivityView: React.FC<StaffActivityViewProps> = ({
  lang,
  members,
  invites,
  activityLogs,
  isBusinessAdmin,
  planLimitStaff,
  onAddStaff,
  onUpdateMember,
  onRevokeInvite,
}) => {
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [staffForm, setStaffForm] = useState({
    name: '',
    email: '',
    phone: '',
    roleTitle: 'Counter Billing Staff',
    permissions: { ...DEFAULT_STAFF_PERMISSIONS },
  });
  const [formError, setFormError] = useState('');

  const pendingInvites = invites.filter((i) => i.status === 'pending');

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffForm.name.trim() || !staffForm.email.trim()) {
      setFormError('Staff Name and Google Login Email are required.');
      return;
    }
    if (members.length + pendingInvites.length >= planLimitStaff) {
      setFormError(`Staff limit reached (${planLimitStaff}). Contact Super Admin to upgrade your plan.`);
      return;
    }
    setFormError('');
    await onAddStaff({
      name: staffForm.name.trim(),
      email: staffForm.email.trim().toLowerCase(),
      phone: staffForm.phone.trim(),
      roleTitle: staffForm.roleTitle.trim() || 'Staff',
      permissions: staffForm.permissions,
    });
    setStaffForm({
      name: '',
      email: '',
      phone: '',
      roleTitle: 'Counter Billing Staff',
      permissions: { ...DEFAULT_STAFF_PERMISSIONS },
    });
    setShowInviteModal(false);
  };

  const toggleMemberPermission = async (member: BusinessMember, key: keyof StaffPermissions) => {
    if (!isBusinessAdmin || member.role === 'business_admin') return;
    await onUpdateMember(member.uid, {
      name: member.name,
      phone: member.phone,
      roleTitle: member.roleTitle,
      role: member.role,
      active: member.active,
      permissions: {
        ...member.permissions,
        [key]: !member.permissions[key],
      },
    });
  };

  const toggleMemberActive = async (member: BusinessMember) => {
    if (!isBusinessAdmin || member.role === 'business_admin') return;
    await onUpdateMember(member.uid, {
      name: member.name,
      phone: member.phone,
      roleTitle: member.roleTitle,
      role: member.role,
      active: !member.active,
      permissions: member.permissions,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {t(lang, 'staffLogs')}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {members.length} active accounts · {pendingInvites.length} pending invites · Limit {planLimitStaff} staff
          </p>
        </div>

        {isBusinessAdmin && (
          <button
            type="button"
            onClick={() => setShowInviteModal(true)}
            className="px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>{t(lang, 'inviteStaff')}</span>
          </button>
        )}
      </div>

      {/* Staff Accounts & Granular Permissions */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <Shield className="w-4 h-4 text-emerald-700" />
          <h2 className="font-display text-base font-bold text-slate-900">
            Team Accounts &amp; Granular Permissions
          </h2>
        </div>

        <div className="divide-y divide-slate-200">
          {members.map((m) => (
            <div key={m.uid} className="p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-slate-900">{m.name}</p>
                    <span className="text-xs text-slate-500">
                      · {m.role === 'business_admin' ? 'Business Admin' : m.roleTitle || 'Staff'}
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        m.active ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      · {m.active ? 'Active' : 'Suspended'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-mono-num">
                    {m.email}
                    {m.phone ? ` · ${m.phone}` : ''}
                  </p>
                </div>

                {isBusinessAdmin && m.role === 'staff' && (
                  <button
                    type="button"
                    onClick={() => toggleMemberActive(m)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto ${
                      m.active
                        ? 'border-red-200 text-red-700 hover:bg-red-50'
                        : 'border-emerald-200 text-emerald-800 hover:bg-emerald-50'
                    }`}
                  >
                    {m.active ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                    <span>{m.active ? 'Deactivate Staff' : 'Reactivate Staff'}</span>
                  </button>
                )}
              </div>

              {/* Permission Checkboxes */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
                {PERMISSION_LABELS.map(({ key, label }) => {
                  const granted = m.role === 'business_admin' || m.permissions[key];
                  return (
                    <label
                      key={key}
                      className={`flex items-center gap-2 text-xs px-2.5 py-2 rounded-lg border ${
                        granted
                          ? 'bg-emerald-50/50 border-emerald-200 text-slate-800'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      } ${isBusinessAdmin && m.role === 'staff' ? 'cursor-pointer' : 'cursor-default'}`}
                    >
                      <input
                        type="checkbox"
                        checked={granted}
                        disabled={!isBusinessAdmin || m.role === 'business_admin'}
                        onChange={() => toggleMemberPermission(m, key)}
                        className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                      />
                      <span className="truncate">{label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}

          {pendingInvites.length > 0 && (
            <div className="p-5 bg-slate-50 space-y-3">
              <p className="text-xs font-bold text-slate-700">
                Pending Staff Invitations (Auto-joined on Google Sign-In)
              </p>
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg bg-white">
                {pendingInvites.map((inv) => (
                  <div key={inv.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {inv.name} · <span className="text-xs font-normal text-slate-500">{inv.roleTitle}</span>
                      </p>
                      <p className="text-xs font-mono-num text-slate-500">{inv.email}</p>
                    </div>
                    {isBusinessAdmin && (
                      <button
                        type="button"
                        onClick={() => onRevokeInvite(inv.id)}
                        className="px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 border border-red-200 rounded-lg self-start sm:self-auto"
                      >
                        Revoke Invite
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Activity Audit Logs */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <History className="w-4 h-4 text-emerald-700" />
          <h2 className="font-display text-base font-bold text-slate-900">
            {t(lang, 'activityLogs')}
          </h2>
        </div>

        {activityLogs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No staff activity recorded yet. Every challan, payment, and profile edit is logged here automatically.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Timestamp</th>
                  <th className="py-2.5 px-4">Staff / User</th>
                  <th className="py-2.5 px-4">Action</th>
                  <th className="py-2.5 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {activityLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono-num text-xs text-slate-500 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-semibold text-slate-900">{log.actorName}</span>
                      <span className="text-xs text-slate-500"> · {log.actorRole.replace('_', ' ')}</span>
                    </td>
                    <td className="py-3 px-4 font-medium text-emerald-800 whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Invite / Add Staff Modal */}
      {showInviteModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add Staff Account"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {t(lang, 'inviteStaff')}
              </h2>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                aria-label="Close staff modal"
                className="p-1 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {formError}
              </div>
            )}

            <form onSubmit={handleInviteSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="st-name" className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    id="st-name"
                    type="text"
                    required
                    value={staffForm.name}
                    onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="st-email" className="block text-xs font-semibold text-slate-700 mb-1">
                    Google Email Address *
                  </label>
                  <input
                    id="st-email"
                    type="email"
                    required
                    value={staffForm.email}
                    onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                    placeholder="staff@gmail.com"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="st-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                    Phone Number
                  </label>
                  <input
                    id="st-phone"
                    type="text"
                    value={staffForm.phone}
                    onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="st-role" className="block text-xs font-semibold text-slate-700 mb-1">
                    Role / Designation
                  </label>
                  <input
                    id="st-role"
                    type="text"
                    value={staffForm.roleTitle}
                    onChange={(e) => setStaffForm({ ...staffForm, roleTitle: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700">Granular Permissions</p>
                <div className="grid grid-cols-2 gap-2">
                  {PERMISSION_LABELS.map(({ key, label }) => (
                    <label
                      key={key}
                      className="flex items-center gap-2 text-xs text-slate-700 p-2 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={staffForm.permissions[key]}
                        onChange={(e) =>
                          setStaffForm({
                            ...staffForm,
                            permissions: {
                              ...staffForm.permissions,
                              [key]: e.target.checked,
                            },
                          })
                        }
                        className="rounded border-slate-300 text-emerald-700"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
                >
                  {t(lang, 'cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                >
                  Grant Staff Access
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
