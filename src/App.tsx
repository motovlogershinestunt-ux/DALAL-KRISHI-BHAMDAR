import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  BookOpen,
  Building2,
  FilePlus2,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  auth,
  OWNER_BUSINESS_ID,
  signInWithGoogle,
  signOutFirebase,
  SUPER_ADMIN_EMAIL,
  testConnection,
} from './lib/firebase';
import type {
  ActivityLog,
  BusinessMember,
  BusinessProfile,
  BusinessStatus,
  BusinessTenant,
  Challan,
  Customer,
  Language,
  LedgerEntry,
  PaymentMode,
  StaffInvite,
  StaffPermissions,
  UserProfile,
} from './types';
import { FULL_ADMIN_PERMISSIONS } from './types';
import { createInitialDemoState, type DemoStoreState } from './data/seedData';
import {
  acceptStaffInviteFirestore,
  appendActivityLogFirestore,
  createStaffInviteFirestore,
  deleteChallanFirestore,
  deleteTenantFirestore,
  ensureUserProfile,
  fetchAllBusinessesForSuperAdmin,
  fetchBusinessWorkspace,
  makeSafeId,
  recordStandalonePaymentFirestore,
  registerNewBusinessFirestore,
  revokeInviteFirestore,
  saveChallanFirestore,
  saveCustomerFirestore,
  slugifyBusinessId,
  updateBusinessProfileFirestore,
  updateMemberPermissionsFirestore,
  updateTenantGovernanceFirestore,
} from './services/dataService';
import { round2 } from './utils/calculations';
import { t } from './utils/i18n';
import { AuthPortal } from './components/AuthPortal';
import { DashboardView } from './components/DashboardView';
import { ChallanListView } from './components/ChallanListView';
import { ChallanBuilderView } from './components/ChallanBuilderView';
import { ChallanPrintView } from './components/ChallanPrintView';
import { CustomerKhataView } from './components/CustomerKhataView';
import { StaffActivityView } from './components/StaffActivityView';
import { BusinessProfileView } from './components/BusinessProfileView';
import { SuperAdminView } from './components/SuperAdminView';

type ActiveTab =
  | 'dashboard'
  | 'challans'
  | 'new_challan'
  | 'khata'
  | 'staff'
  | 'profile'
  | 'super_admin';

type DemoPersona = 'super_admin' | 'business_admin' | 'staff_restricted';

const DEMO_STORAGE_KEY = 'khatachallan_demo_store_v1';

function loadDemoStore(): DemoStoreState {
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoStoreState;
      if (parsed && Array.isArray(parsed.businesses) && parsed.businesses.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to initial seed
  }
  return createInitialDemoState();
}

export default function App() {
  const [lang, setLang] = useState<Language>('en');
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [pendingInvites, setPendingInvites] = useState<StaffInvite[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  // Interactive Demo Mode state
  const [demoMode, setDemoMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  });
  const [demoStore, setDemoStore] = useState<DemoStoreState>(() => loadDemoStore());
  const [demoPersona, setDemoPersona] = useState<DemoPersona>('super_admin');
  const [demoBusinessId, setDemoBusinessId] = useState<string>(OWNER_BUSINESS_ID);

  // Live Firestore Workspace state
  const [liveBusinesses, setLiveBusinesses] = useState<BusinessTenant[]>([]);
  const [liveBusiness, setLiveBusiness] = useState<BusinessTenant | null>(null);
  const [liveMembers, setLiveMembers] = useState<BusinessMember[]>([]);
  const [liveInvites, setLiveInvites] = useState<StaffInvite[]>([]);
  const [liveCustomers, setLiveCustomers] = useState<Customer[]>([]);
  const [liveChallans, setLiveChallans] = useState<Challan[]>([]);
  const [liveLedger, setLiveLedger] = useState<LedgerEntry[]>([]);
  const [liveLogs, setLiveLogs] = useState<ActivityLog[]>([]);
  const [activeBusinessId, setActiveBusinessId] = useState<string>(OWNER_BUSINESS_ID);

  // Navigation & UI overlays
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [editingChallan, setEditingChallan] = useState<Challan | null>(null);
  const [preselectedCustomerId, setPreselectedCustomerId] = useState<string | null>(null);
  const [selectedKhataCustomerId, setSelectedKhataCustomerId] = useState<string | null>(null);
  const [printPreviewChallan, setPrintPreviewChallan] = useState<Challan | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((prev) => (prev === msg ? null : prev)), 3200);
  }, []);

  // Persist Demo Store changes
  useEffect(() => {
    if (!demoMode) return;
    try {
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(demoStore));
    } catch {
      // Ignore storage quota errors
    }
  }, [demoMode, demoStore]);

  // Startup connection validation
  useEffect(() => {
    testConnection();
  }, []);

  // Load workspace data for live Firebase user
  const refreshLiveWorkspace = useCallback(
    async (bizId: string, isSuper: boolean) => {
      if (!bizId) return;
      setLoadingWorkspace(true);
      try {
        const [ws, allBiz] = await Promise.all([
          fetchBusinessWorkspace(bizId),
          isSuper ? fetchAllBusinessesForSuperAdmin() : Promise.resolve([]),
        ]);
        setLiveBusiness(ws.business);
        setLiveMembers(ws.members);
        setLiveInvites(ws.invites);
        setLiveCustomers(ws.customers);
        setLiveChallans(ws.challans);
        setLiveLedger(ws.ledgerEntries);
        setLiveLogs(ws.activityLogs);
        if (isSuper) {
          setLiveBusinesses(allBiz);
        }
      } finally {
        setLoadingWorkspace(false);
      }
    },
    []
  );

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      if (!user || !user.email) {
        setUserProfile(null);
        setPendingInvites([]);
        setAuthReady(true);
        return;
      }

      setDemoMode(false);
      setLoadingWorkspace(true);
      try {
        const { userProfile: prof, pendingInvites: invs } = await ensureUserProfile({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || user.email.split('@')[0],
        });
        setUserProfile(prof);
        setPendingInvites(invs);
        const isSuper = user.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
        if (prof.businessId) {
          setActiveBusinessId(prof.businessId);
          await refreshLiveWorkspace(prof.businessId, isSuper);
        }
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Failed to load profile.');
      } finally {
        setLoadingWorkspace(false);
        setAuthReady(true);
      }
    });
    return unsub;
  }, [refreshLiveWorkspace]);

  // Derived active workspace data (unified across Demo Mode & Live Firestore)
  const currentBizId = demoMode ? demoBusinessId : activeBusinessId;

  const currentBusiness: BusinessTenant | null = useMemo(() => {
    if (demoMode) {
      return demoStore.businesses.find((b) => b.id === demoBusinessId) || demoStore.businesses[0] || null;
    }
    return liveBusiness;
  }, [demoMode, demoStore.businesses, demoBusinessId, liveBusiness]);

  const allBusinesses: BusinessTenant[] = demoMode ? demoStore.businesses : liveBusinesses;
  const members: BusinessMember[] = demoMode
    ? demoStore.membersByBusiness[currentBizId] || []
    : liveMembers;
  const invites: StaffInvite[] = demoMode
    ? demoStore.invites.filter((i) => i.businessId === currentBizId)
    : liveInvites;
  const customers: Customer[] = demoMode
    ? demoStore.customersByBusiness[currentBizId] || []
    : liveCustomers;
  const challans: Challan[] = demoMode
    ? demoStore.challansByBusiness[currentBizId] || []
    : liveChallans;
  const ledgerEntries: LedgerEntry[] = demoMode
    ? demoStore.ledgerByBusiness[currentBizId] || []
    : liveLedger;
  const activityLogs: ActivityLog[] = demoMode
    ? demoStore.logsByBusiness[currentBizId] || []
    : liveLogs;

  const isSuperAdmin = demoMode
    ? demoPersona === 'super_admin'
    : Boolean(fbUser?.email && fbUser.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase());

  const currentMember: BusinessMember | null = useMemo(() => {
    if (demoMode) {
      if (demoPersona === 'super_admin' || demoPersona === 'business_admin') {
        return members.find((m) => m.role === 'business_admin') || members[0] || null;
      }
      return (
        members.find((m) => m.role === 'staff' && !m.permissions.canDeleteChallan) ||
        members.find((m) => m.role === 'staff') ||
        null
      );
    }
    if (!fbUser) return null;
    return members.find((m) => m.uid === fbUser.uid) || null;
  }, [demoMode, demoPersona, members, fbUser]);

  const isBusinessAdmin =
    isSuperAdmin ||
    (currentBusiness && fbUser && currentBusiness.ownerUid === fbUser.uid) ||
    currentMember?.role === 'business_admin';

  const permissions: StaffPermissions = useMemo(() => {
    if (isBusinessAdmin) return FULL_ADMIN_PERMISSIONS;
    if (currentMember) return currentMember.permissions;
    return FULL_ADMIN_PERMISSIONS;
  }, [isBusinessAdmin, currentMember]);

  const actorInfo = useMemo(() => {
    if (demoMode) {
      if (demoPersona === 'staff_restricted' && currentMember) {
        return { uid: currentMember.uid, name: currentMember.name, role: 'staff' as const };
      }
      return {
        uid: 'demo-super-admin',
        name: currentBusiness?.profile.proprietorName || 'Subrata Dalal',
        role: demoPersona === 'super_admin' ? ('super_admin' as const) : ('business_admin' as const),
      };
    }
    return {
      uid: fbUser?.uid || 'user',
      name: currentMember?.name || userProfile?.displayName || fbUser?.email || 'User',
      role: isSuperAdmin
        ? ('super_admin' as const)
        : isBusinessAdmin
          ? ('business_admin' as const)
          : ('staff' as const),
    };
  }, [demoMode, demoPersona, currentMember, currentBusiness, fbUser, userProfile, isSuperAdmin, isBusinessAdmin]);

  // ==================== HANDLERS ====================

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setAuthError(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (demoMode) {
      setDemoMode(false);
      setActiveTab('dashboard');
      return;
    }
    await signOutFirebase();
    setLiveBusiness(null);
    setActiveTab('dashboard');
  };

  const handleRegisterBusiness = async (profile: BusinessProfile) => {
    if (!fbUser || !fbUser.email) return;
    setBusy(true);
    setAuthError(null);
    try {
      const created = await registerNewBusinessFirestore({
        uid: fbUser.uid,
        email: fbUser.email,
        displayName: fbUser.displayName || profile.proprietorName,
        profile,
      });
      setUserProfile((prev) =>
        prev ? { ...prev, businessId: created.id, role: isSuperAdmin ? 'super_admin' : 'business_admin' } : prev
      );
      setActiveBusinessId(created.id);
      await refreshLiveWorkspace(created.id, isSuperAdmin);
      setActiveTab('dashboard');
      showNotice(`Workspace "${created.profile.businessName}" is ready.`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to create workspace.');
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptInvite = async (invite: StaffInvite) => {
    if (!fbUser || !fbUser.email) return;
    setBusy(true);
    try {
      await acceptStaffInviteFirestore({
        uid: fbUser.uid,
        email: fbUser.email,
        displayName: fbUser.displayName || invite.name,
        invite,
      });
      setUserProfile((prev) =>
        prev ? { ...prev, businessId: invite.businessId, role: 'staff' } : prev
      );
      setActiveBusinessId(invite.businessId);
      setPendingInvites([]);
      await refreshLiveWorkspace(invite.businessId, false);
      setActiveTab('dashboard');
      showNotice(`Joined ${invite.businessName} workspace.`);
    } finally {
      setBusy(false);
    }
  };

  const recordLog = async (
    bizId: string,
    action: string,
    entityType: ActivityLog['entityType'],
    entityId: string,
    summary: string
  ) => {
    const log: ActivityLog = {
      id: makeSafeId('log'),
      businessId: bizId,
      actorUid: actorInfo.uid,
      actorName: actorInfo.name,
      actorRole: actorInfo.role,
      action,
      entityType,
      entityId,
      summary,
      createdAt: new Date().toISOString(),
    };
    if (demoMode) {
      setDemoStore((prev) => ({
        ...prev,
        logsByBusiness: {
          ...prev.logsByBusiness,
          [bizId]: [log, ...(prev.logsByBusiness[bizId] || [])],
        },
      }));
    } else {
      await appendActivityLogFirestore(log);
      setLiveLogs((prev) => [log, ...prev]);
    }
  };

  const handleSaveChallan = async (challan: Challan, openPrintAfter: boolean) => {
    if (!currentBusiness) return;
    const isNew = !editingChallan;
    if (isNew && currentBusiness.challanCount >= currentBusiness.planLimitChallans) {
      showNotice('Challan usage limit reached for this business plan.');
      return;
    }

    setBusy(true);
    try {
      const nextSeq = isNew
        ? Math.max(currentBusiness.profile.nextChallanNo + 1, challan.challanSeq + 1)
        : currentBusiness.profile.nextChallanNo;
      const newCount = isNew ? currentBusiness.challanCount + 1 : currentBusiness.challanCount;

      const ledgerToAdd: LedgerEntry[] = [];
      let customerBalanceUpdate: { customerId: string; newBalance: number } | undefined;

      if (challan.customerId && isNew) {
        customerBalanceUpdate = {
          customerId: challan.customerId,
          newBalance: challan.netBalanceDue,
        };
        if (challan.payments.totalPayments > 0) {
          const modesUsed = [
            challan.payments.cashAmount > 0 ? 'cash' : '',
            challan.payments.bankAmount > 0 ? 'bank_upi' : '',
            challan.payments.otherAmount !== 0 || challan.payments.extraPayments.length > 0
              ? 'other'
              : '',
          ].filter(Boolean);
          const paymentMode: PaymentMode =
            modesUsed.length > 1 ? 'mixed' : ((modesUsed[0] as PaymentMode) || 'other');

          ledgerToAdd.push({
            id: makeSafeId('ledp'),
            businessId: currentBusiness.id,
            customerId: challan.customerId,
            customerName: challan.customerName,
            date: challan.despatchDate,
            type: 'payment',
            referenceNo: challan.challanNo,
            challanId: challan.id,
            description: `Payments with Challan ${challan.challanNo}`,
            debit: 0,
            credit: challan.payments.totalPayments,
            paymentMode,
            runningBalance: challan.remainingBalance,
            createdByUid: actorInfo.uid,
            createdByName: actorInfo.name,
            createdAt: new Date().toISOString(),
          });
        }
        ledgerToAdd.push({
          id: makeSafeId('ledc'),
          businessId: currentBusiness.id,
          customerId: challan.customerId,
          customerName: challan.customerName,
          date: challan.despatchDate,
          type: 'challan',
          referenceNo: challan.challanNo,
          challanId: challan.id,
          description: `Despatch Challan ${challan.challanNo} (${challan.totalBags} bags · ${challan.totalWeight} Kg)`,
          debit: challan.challanAmount,
          credit: 0,
          paymentMode: 'none',
          runningBalance: challan.netBalanceDue,
          createdByUid: actorInfo.uid,
          createdByName: actorInfo.name,
          createdAt: new Date(Date.now() + 10).toISOString(),
        });
      } else if (challan.customerId && !isNew && editingChallan) {
        const diff = round2(challan.netBalanceDue - editingChallan.netBalanceDue);
        const targetCust = customers.find((c) => c.id === challan.customerId);
        if (targetCust && diff !== 0) {
          customerBalanceUpdate = {
            customerId: challan.customerId,
            newBalance: round2(targetCust.currentBalance + diff),
          };
        }
      }

      if (demoMode) {
        setDemoStore((prev) => {
          const prevCh = prev.challansByBusiness[currentBusiness.id] || [];
          const nextCh = isNew
            ? [challan, ...prevCh]
            : prevCh.map((c) => (c.id === challan.id ? challan : c));

          const prevCusts = prev.customersByBusiness[currentBusiness.id] || [];
          const nextCusts = customerBalanceUpdate
            ? prevCusts.map((c) =>
                c.id === customerBalanceUpdate.customerId
                  ? { ...c, currentBalance: customerBalanceUpdate.newBalance, updatedAt: new Date().toISOString() }
                  : c
              )
            : prevCusts;

          const prevLed = prev.ledgerByBusiness[currentBusiness.id] || [];
          const nextLed = [...prevLed, ...ledgerToAdd];

          const nextBusinesses = prev.businesses.map((b) =>
            b.id === currentBusiness.id
              ? {
                  ...b,
                  challanCount: newCount,
                  profile: { ...b.profile, nextChallanNo: nextSeq },
                  updatedAt: new Date().toISOString(),
                }
              : b
          );

          return {
            ...prev,
            businesses: nextBusinesses,
            challansByBusiness: { ...prev.challansByBusiness, [currentBusiness.id]: nextCh },
            customersByBusiness: { ...prev.customersByBusiness, [currentBusiness.id]: nextCusts },
            ledgerByBusiness: { ...prev.ledgerByBusiness, [currentBusiness.id]: nextLed },
          };
        });
      } else {
        await saveChallanFirestore({
          businessId: currentBusiness.id,
          challan,
          isNew,
          nextChallanNo: nextSeq,
          challanCount: newCount,
          currentProfile: currentBusiness.profile,
          customerBalanceUpdate,
          ledgerEntriesToCreate: ledgerToAdd,
        });
        await refreshLiveWorkspace(currentBusiness.id, isSuperAdmin);
      }

      await recordLog(
        currentBusiness.id,
        isNew ? 'Created Challan' : 'Updated Challan',
        'challan',
        challan.id,
        `${isNew ? 'Issued' : 'Edited'} ${challan.challanNo} for ${challan.customerName} (${challan.totalBags} bags, ₹${challan.challanAmount.toLocaleString('en-IN')})`
      );

      setEditingChallan(null);
      setPreselectedCustomerId(null);
      setActiveTab('challans');
      showNotice(`Challan ${challan.challanNo} saved.`);
      if (openPrintAfter) {
        setPrintPreviewChallan(challan);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteChallan = async (challan: Challan) => {
    if (!currentBusiness) return;
    if (demoMode) {
      setDemoStore((prev) => ({
        ...prev,
        challansByBusiness: {
          ...prev.challansByBusiness,
          [currentBusiness.id]: (prev.challansByBusiness[currentBusiness.id] || []).filter(
            (c) => c.id !== challan.id
          ),
        },
      }));
    } else {
      await deleteChallanFirestore(currentBusiness.id, challan.id);
      setLiveChallans((prev) => prev.filter((c) => c.id !== challan.id));
    }
    await recordLog(
      currentBusiness.id,
      'Deleted Challan',
      'challan',
      challan.id,
      `Deleted challan ${challan.challanNo} (${challan.customerName})`
    );
    showNotice(`Deleted challan ${challan.challanNo}.`);
  };

  const handleAddCustomer = async (input: {
    name: string;
    address: string;
    phone: string;
    openingBalance: number;
    notes: string;
  }) => {
    if (!currentBusiness) return;
    const now = new Date().toISOString();
    const cust: Customer = {
      id: makeSafeId('cust'),
      businessId: currentBusiness.id,
      name: input.name,
      address: input.address,
      phone: input.phone,
      openingBalance: round2(input.openingBalance),
      currentBalance: round2(input.openingBalance),
      notes: input.notes,
      createdByUid: actorInfo.uid,
      createdByName: actorInfo.name,
      createdAt: now,
      updatedAt: now,
    };

    const openingEntry: LedgerEntry | null =
      input.openingBalance !== 0
        ? {
            id: makeSafeId('ledo'),
            businessId: currentBusiness.id,
            customerId: cust.id,
            customerName: cust.name,
            date: now.slice(0, 10),
            type: 'opening',
            referenceNo: 'OPENING',
            challanId: '',
            description: 'Opening Khata Balance',
            debit: Math.max(0, round2(input.openingBalance)),
            credit: Math.max(0, round2(-input.openingBalance)),
            paymentMode: 'none',
            runningBalance: round2(input.openingBalance),
            createdByUid: actorInfo.uid,
            createdByName: actorInfo.name,
            createdAt: now,
          }
        : null;

    if (demoMode) {
      setDemoStore((prev) => ({
        ...prev,
        customersByBusiness: {
          ...prev.customersByBusiness,
          [currentBusiness.id]: [cust, ...(prev.customersByBusiness[currentBusiness.id] || [])],
        },
        ledgerByBusiness: openingEntry
          ? {
              ...prev.ledgerByBusiness,
              [currentBusiness.id]: [...(prev.ledgerByBusiness[currentBusiness.id] || []), openingEntry],
            }
          : prev.ledgerByBusiness,
      }));
    } else {
      await saveCustomerFirestore(currentBusiness.id, cust, true);
      if (openingEntry) {
        await recordStandalonePaymentFirestore({
          businessId: currentBusiness.id,
          entry: openingEntry,
          newCustomerBalance: cust.currentBalance,
        });
      }
      await refreshLiveWorkspace(currentBusiness.id, isSuperAdmin);
    }

    setSelectedKhataCustomerId(cust.id);
    await recordLog(
      currentBusiness.id,
      'Added Customer',
      'customer',
      cust.id,
      `Created Khata account for ${cust.name} (Opening ₹${cust.openingBalance.toLocaleString('en-IN')})`
    );
    showNotice(`Customer "${cust.name}" added to Khata.`);
  };

  const handleRecordPayment = async (input: {
    customerId: string;
    date: string;
    amount: number;
    paymentMode: PaymentMode;
    referenceNo: string;
    description: string;
  }) => {
    if (!currentBusiness) return;
    const cust = customers.find((c) => c.id === input.customerId);
    if (!cust) return;

    const newBalance = round2(cust.currentBalance - input.amount);
    const entry: LedgerEntry = {
      id: makeSafeId('pay'),
      businessId: currentBusiness.id,
      customerId: cust.id,
      customerName: cust.name,
      date: input.date,
      type: 'payment',
      referenceNo: input.referenceNo,
      challanId: '',
      description: input.description,
      debit: 0,
      credit: round2(input.amount),
      paymentMode: input.paymentMode,
      runningBalance: newBalance,
      createdByUid: actorInfo.uid,
      createdByName: actorInfo.name,
      createdAt: new Date().toISOString(),
    };

    if (demoMode) {
      setDemoStore((prev) => ({
        ...prev,
        customersByBusiness: {
          ...prev.customersByBusiness,
          [currentBusiness.id]: (prev.customersByBusiness[currentBusiness.id] || []).map((c) =>
            c.id === cust.id ? { ...c, currentBalance: newBalance, updatedAt: new Date().toISOString() } : c
          ),
        },
        ledgerByBusiness: {
          ...prev.ledgerByBusiness,
          [currentBusiness.id]: [...(prev.ledgerByBusiness[currentBusiness.id] || []), entry],
        },
      }));
    } else {
      await recordStandalonePaymentFirestore({
        businessId: currentBusiness.id,
        entry,
        newCustomerBalance: newBalance,
      });
      await refreshLiveWorkspace(currentBusiness.id, isSuperAdmin);
    }

    await recordLog(
      currentBusiness.id,
      'Recorded Payment',
      'payment',
      entry.id,
      `Received ₹${input.amount.toLocaleString('en-IN')} (${input.paymentMode.replace('_', '/')}) from ${cust.name}`
    );
    showNotice(`Payment of ₹${input.amount.toLocaleString('en-IN')} recorded.`);
  };

  const handleAddStaff = async (input: {
    name: string;
    email: string;
    phone: string;
    roleTitle: string;
    permissions: StaffPermissions;
  }) => {
    if (!currentBusiness) return;
    const now = new Date().toISOString();
    if (demoMode) {
      const newMember: BusinessMember = {
        uid: makeSafeId('staff'),
        businessId: currentBusiness.id,
        email: input.email,
        name: input.name,
        phone: input.phone,
        roleTitle: input.roleTitle,
        role: 'staff',
        active: true,
        inviteId: makeSafeId('inv'),
        permissions: input.permissions,
        createdAt: now,
        updatedAt: now,
      };
      setDemoStore((prev) => ({
        ...prev,
        businesses: prev.businesses.map((b) =>
          b.id === currentBusiness.id ? { ...b, staffCount: b.staffCount + 1 } : b
        ),
        membersByBusiness: {
          ...prev.membersByBusiness,
          [currentBusiness.id]: [...(prev.membersByBusiness[currentBusiness.id] || []), newMember],
        },
      }));
    } else {
      const invite: StaffInvite = {
        id: makeSafeId('inv'),
        businessId: currentBusiness.id,
        businessName: currentBusiness.profile.businessName,
        email: input.email,
        name: input.name,
        phone: input.phone,
        roleTitle: input.roleTitle,
        permissions: input.permissions,
        status: 'pending',
        invitedByUid: actorInfo.uid,
        createdAt: now,
        updatedAt: now,
      };
      await createStaffInviteFirestore(invite);
      setLiveInvites((prev) => [invite, ...prev]);
    }

    await recordLog(
      currentBusiness.id,
      'Added Staff',
      'staff',
      input.email,
      `Granted staff access to ${input.name} (${input.email}) as ${input.roleTitle}`
    );
    showNotice(`Staff access configured for ${input.name}.`);
  };

  const handleUpdateMember = async (
    memberUid: string,
    updates: {
      name: string;
      phone: string;
      roleTitle: string;
      role: 'business_admin' | 'staff';
      active: boolean;
      permissions: StaffPermissions;
    }
  ) => {
    if (!currentBusiness) return;
    if (demoMode) {
      setDemoStore((prev) => ({
        ...prev,
        membersByBusiness: {
          ...prev.membersByBusiness,
          [currentBusiness.id]: (prev.membersByBusiness[currentBusiness.id] || []).map((m) =>
            m.uid === memberUid ? { ...m, ...updates, updatedAt: new Date().toISOString() } : m
          ),
        },
      }));
    } else {
      await updateMemberPermissionsFirestore(currentBusiness.id, memberUid, updates);
      setLiveMembers((prev) =>
        prev.map((m) => (m.uid === memberUid ? { ...m, ...updates } : m))
      );
    }
    await recordLog(
      currentBusiness.id,
      'Updated Staff Permissions',
      'staff',
      memberUid,
      `Updated access/permissions for ${updates.name} (${updates.active ? 'Active' : 'Deactivated'})`
    );
  };

  const handleRevokeInvite = async (inviteId: string) => {
    if (!currentBusiness) return;
    if (demoMode) {
      setDemoStore((prev) => ({
        ...prev,
        invites: prev.invites.map((i) => (i.id === inviteId ? { ...i, status: 'revoked' } : i)),
      }));
    } else {
      await revokeInviteFirestore(inviteId);
      setLiveInvites((prev) =>
        prev.map((i) => (i.id === inviteId ? { ...i, status: 'revoked' } : i))
      );
    }
    showNotice('Staff invitation revoked.');
  };

  const handleSaveProfile = async (profile: BusinessProfile) => {
    if (!currentBusiness) return;
    if (demoMode) {
      setDemoStore((prev) => ({
        ...prev,
        businesses: prev.businesses.map((b) =>
          b.id === currentBusiness.id ? { ...b, profile, updatedAt: new Date().toISOString() } : b
        ),
      }));
    } else {
      await updateBusinessProfileFirestore(currentBusiness.id, profile);
      setLiveBusiness((prev) => (prev ? { ...prev, profile } : prev));
    }
    await recordLog(
      currentBusiness.id,
      'Updated Business Profile',
      'profile',
      currentBusiness.id,
      `Updated branding & settings for ${profile.businessName}`
    );
    showNotice('Business profile and challan header saved.');
  };

  // Super Admin Tenant Governance Handlers
  const handleEnterWorkspace = async (businessId: string) => {
    if (demoMode) {
      setDemoBusinessId(businessId);
      setActiveTab('dashboard');
      return;
    }
    setActiveBusinessId(businessId);
    await refreshLiveWorkspace(businessId, isSuperAdmin);
    setActiveTab('dashboard');
  };

  const handleUpdateTenant = async (
    businessId: string,
    updates: { status: BusinessStatus; planLimitChallans: number; planLimitStaff: number }
  ) => {
    if (demoMode) {
      setDemoStore((prev) => ({
        ...prev,
        businesses: prev.businesses.map((b) =>
          b.id === businessId ? { ...b, ...updates, updatedAt: new Date().toISOString() } : b
        ),
      }));
    } else {
      await updateTenantGovernanceFirestore(businessId, updates);
      setLiveBusinesses((prev) =>
        prev.map((b) => (b.id === businessId ? { ...b, ...updates } : b))
      );
      if (liveBusiness?.id === businessId) {
        setLiveBusiness((prev) => (prev ? { ...prev, ...updates } : prev));
      }
    }
    showNotice(`Tenant updated (${updates.status}).`);
  };

  const handleDeleteTenant = async (businessId: string) => {
    if (businessId === OWNER_BUSINESS_ID) return;
    if (demoMode) {
      setDemoStore((prev) => ({
        ...prev,
        businesses: prev.businesses.filter((b) => b.id !== businessId),
      }));
      if (demoBusinessId === businessId) {
        setDemoBusinessId(OWNER_BUSINESS_ID);
      }
    } else {
      await deleteTenantFirestore(businessId);
      setLiveBusinesses((prev) => prev.filter((b) => b.id !== businessId));
      if (activeBusinessId === businessId) {
        await handleEnterWorkspace(OWNER_BUSINESS_ID);
      }
    }
    showNotice('Business tenant deleted.');
  };

  const handleCreateTenantBySuperAdmin = async (input: {
    ownerEmail: string;
    profile: BusinessProfile;
    planLimitChallans: number;
    planLimitStaff: number;
  }) => {
    const now = new Date().toISOString();
    const newId = slugifyBusinessId(input.profile.businessName);
    const tenant: BusinessTenant = {
      id: newId,
      ownerUid: demoMode ? makeSafeId('owner') : fbUser?.uid || makeSafeId('owner'),
      ownerEmail: input.ownerEmail,
      status: 'active',
      planLimitChallans: input.planLimitChallans,
      planLimitStaff: input.planLimitStaff,
      challanCount: 0,
      staffCount: 1,
      profile: input.profile,
      createdAt: now,
      updatedAt: now,
    };

    if (demoMode) {
      setDemoStore((prev) => ({
        ...prev,
        businesses: [tenant, ...prev.businesses],
        membersByBusiness: {
          ...prev.membersByBusiness,
          [newId]: [
            {
              uid: tenant.ownerUid,
              businessId: newId,
              email: input.ownerEmail,
              name: input.profile.proprietorName || 'Business Admin',
              phone: input.profile.mobileNumbers,
              roleTitle: 'Business Admin',
              role: 'business_admin',
              active: true,
              inviteId: '',
              permissions: { ...FULL_ADMIN_PERMISSIONS },
              createdAt: now,
              updatedAt: now,
            },
          ],
        },
        customersByBusiness: { ...prev.customersByBusiness, [newId]: [] },
        challansByBusiness: { ...prev.challansByBusiness, [newId]: [] },
        ledgerByBusiness: { ...prev.ledgerByBusiness, [newId]: [] },
        logsByBusiness: { ...prev.logsByBusiness, [newId]: [] },
      }));
    } else if (fbUser) {
      const created = await registerNewBusinessFirestore({
        uid: fbUser.uid,
        email: fbUser.email || input.ownerEmail,
        displayName: input.profile.proprietorName || 'Business Admin',
        profile: input.profile,
        updateUserBusinessLink: false,
      });
      await updateTenantGovernanceFirestore(created.id, {
        status: 'active',
        planLimitChallans: input.planLimitChallans,
        planLimitStaff: input.planLimitStaff,
      });
      const refreshed = await fetchAllBusinessesForSuperAdmin();
      setLiveBusinesses(refreshed);
    }
    showNotice(`Tenant "${input.profile.businessName}" provisioned.`);
  };

  // ==================== RENDER GATES ====================

  if (!authReady && !demoMode) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm font-medium text-slate-600">Loading KhataChallan workspace...</div>
      </div>
    );
  }

  if (!demoMode && !fbUser) {
    return (
      <AuthPortal
        mode="signed_out"
        lang={lang}
        onToggleLang={() => setLang((l) => (l === 'en' ? 'bn' : 'en'))}
        authError={authError}
        busy={busy}
        onGoogleSignIn={handleGoogleSignIn}
        onEnterDemoMode={() => {
          setDemoMode(true);
          setActiveTab('dashboard');
        }}
      />
    );
  }

  if (!demoMode && fbUser && (!userProfile?.businessId || (!currentBusiness && !loadingWorkspace))) {
    return (
      <AuthPortal
        mode="onboarding"
        lang={lang}
        onToggleLang={() => setLang((l) => (l === 'en' ? 'bn' : 'en'))}
        userEmail={fbUser.email || ''}
        userName={fbUser.displayName || ''}
        pendingInvites={pendingInvites}
        authError={authError}
        busy={busy}
        onGoogleSignIn={handleGoogleSignIn}
        onEnterDemoMode={() => setDemoMode(true)}
        onRegisterBusiness={handleRegisterBusiness}
        onAcceptInvite={handleAcceptInvite}
        onSignOut={handleSignOut}
      />
    );
  }

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    visible: boolean;
  }> = [
    { id: 'dashboard', label: t(lang, 'dashboard'), icon: LayoutDashboard, visible: true },
    { id: 'challans', label: t(lang, 'challans'), icon: FileText, visible: true },
    { id: 'khata', label: t(lang, 'customersKhata'), icon: BookOpen, visible: true },
    { id: 'staff', label: t(lang, 'staffLogs'), icon: Users, visible: true },
    { id: 'profile', label: t(lang, 'businessSettings'), icon: Settings, visible: true },
    { id: 'super_admin', label: t(lang, 'superAdmin'), icon: ShieldCheck, visible: isSuperAdmin },
  ];

  const breadcrumbLabel =
    activeTab === 'super_admin'
      ? 'Platform Super Admin'
      : activeTab === 'new_challan'
        ? editingChallan
          ? `Edit ${editingChallan.challanNo}`
          : t(lang, 'newChallan')
        : navItems.find((n) => n.id === activeTab)?.label || 'Dashboard';

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar (248px) */}
      <aside className="no-print hidden lg:flex lg:flex-col w-[248px] shrink-0 bg-white border-r border-slate-200 min-h-screen sticky top-0 h-screen">
        <div className="px-5 py-4 border-b border-slate-200">
          <p className="font-display text-base font-extrabold tracking-tight text-slate-900 truncate">
            {currentBusiness?.profile.businessName || 'KhataChallan'}
          </p>
          <p className="text-xs text-slate-500 mt-0.5 truncate">
            {demoMode ? t(lang, 'demoMode') : t(lang, 'liveCloud')} · {actorInfo.role.replace('_', ' ')}
          </p>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Workspace Navigation">
          {navItems
            .filter((item) => item.visible)
            .map((item) => {
              const Icon = item.icon;
              const isActive =
                activeTab === item.id || (activeTab === 'new_challan' && item.id === 'challans');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setEditingChallan(null);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-900 font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-700' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
        </nav>

        {/* Bottom Workspace Role & Account Controls */}
        <div className="p-3.5 border-t border-slate-200 space-y-3">
          {demoMode && (
            <div className="space-y-1.5">
              <label htmlFor="demo-role-select" className="block text-[11px] font-semibold text-slate-500">
                Preview Role
              </label>
              <select
                id="demo-role-select"
                value={demoPersona}
                onChange={(e) => {
                  const next = e.target.value as DemoPersona;
                  setDemoPersona(next);
                  if (next !== 'super_admin' && activeTab === 'super_admin') {
                    setActiveTab('dashboard');
                  }
                }}
                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
              >
                <option value="super_admin">Super Admin (Owner)</option>
                <option value="business_admin">Business Admin</option>
                <option value="staff_restricted">Staff (Godown Clerk)</option>
              </select>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">{actorInfo.name}</p>
              <p className="text-[11px] text-slate-500 truncate">
                {demoMode ? 'DALAL KRISHI BHANDER' : fbUser?.email}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label={t(lang, 'signOut')}
              title={t(lang, 'signOut')}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[82vw] bg-white h-full flex flex-col border-r border-slate-200">
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
              <span className="font-display text-sm font-bold text-slate-900 truncate">
                {currentBusiness?.profile.businessName || 'KhataChallan'}
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems
                .filter((i) => i.visible)
                .map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setEditingChallan(null);
                        setMobileNavOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg ${
                        isActive ? 'bg-emerald-50 text-emerald-900 font-semibold' : 'text-slate-700'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
            </nav>
            <div className="p-3 border-t border-slate-200 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 truncate">{actorInfo.name}</span>
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  handleSignOut();
                }}
                className="text-xs font-semibold text-red-700 px-2 py-1"
              >
                {t(lang, 'signOut')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, Language & Primary Action on right */}
        <header className="no-print sticky top-0 z-20 bg-white border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <Building2 className="w-4 h-4 text-emerald-700 shrink-0 hidden sm:block" />
              <span className="hidden sm:inline font-semibold text-slate-900 truncate">
                {currentBusiness?.profile.businessName || 'KhataChallan'}
              </span>
              <span className="hidden sm:inline text-slate-400" aria-hidden="true">/</span>
              <span className="font-semibold sm:font-normal text-slate-900 sm:text-slate-600 truncate">
                {breadcrumbLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setLang((l) => (l === 'en' ? 'bn' : 'en'))}
              className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {lang === 'en' ? 'বাংলা' : 'EN'}
            </button>

            {permissions.canCreateChallan && activeTab !== 'new_challan' && activeTab !== 'super_admin' && (
              <button
                type="button"
                onClick={() => {
                  setEditingChallan(null);
                  setPreselectedCustomerId(null);
                  setActiveTab('new_challan');
                }}
                className="px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>{t(lang, 'newChallan')}</span>
              </button>
            )}
          </div>
        </header>

        {/* Suspended Tenant Banner */}
        {currentBusiness && currentBusiness.status === 'suspended' && (
          <div className="no-print bg-red-50 border-b border-red-200 px-6 py-2.5 text-xs font-semibold text-red-800">
            This business workspace is currently suspended by the Platform Super Admin. Contact support to reactivate billing.
          </div>
        )}

        {/* Inline Toast Notice */}
        {notice && (
          <div
            role="status"
            className="no-print bg-emerald-50 border-b border-emerald-200 px-6 py-2 text-xs font-semibold text-emerald-900 flex items-center justify-between"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notification"
              className="text-emerald-700 hover:text-emerald-950"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <main className="no-print flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {loadingWorkspace || !currentBusiness ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
              Loading workspace records...
            </div>
          ) : activeTab === 'dashboard' ? (
            <DashboardView
              lang={lang}
              businessName={currentBusiness.profile.businessName}
              challans={challans}
              customers={customers}
              permissions={permissions}
              planLimitChallans={currentBusiness.planLimitChallans}
              onNewChallan={(custId) => {
                setEditingChallan(null);
                setPreselectedCustomerId(custId || null);
                setActiveTab('new_challan');
              }}
              onPreviewChallan={(ch) => setPrintPreviewChallan(ch)}
              onOpenCustomerKhata={(custId) => {
                setSelectedKhataCustomerId(custId);
                setActiveTab('khata');
              }}
              onNavigateChallans={() => setActiveTab('challans')}
            />
          ) : activeTab === 'challans' ? (
            <ChallanListView
              lang={lang}
              challans={challans}
              permissions={permissions}
              onNewChallan={() => {
                setEditingChallan(null);
                setPreselectedCustomerId(null);
                setActiveTab('new_challan');
              }}
              onEditChallan={(ch) => {
                setEditingChallan(ch);
                setActiveTab('new_challan');
              }}
              onDeleteChallan={handleDeleteChallan}
              onPreviewChallan={(ch) => setPrintPreviewChallan(ch)}
            />
          ) : activeTab === 'new_challan' ? (
            <ChallanBuilderView
              lang={lang}
              profile={currentBusiness.profile}
              customers={customers}
              editingChallan={editingChallan}
              preselectedCustomerId={preselectedCustomerId}
              actorUid={actorInfo.uid}
              actorName={actorInfo.name}
              businessId={currentBusiness.id}
              busy={busy}
              onSave={handleSaveChallan}
              onCancel={() => {
                setEditingChallan(null);
                setPreselectedCustomerId(null);
                setActiveTab('challans');
              }}
            />
          ) : activeTab === 'khata' ? (
            <CustomerKhataView
              lang={lang}
              profile={currentBusiness.profile}
              customers={customers}
              challans={challans}
              ledgerEntries={ledgerEntries}
              selectedCustomerId={selectedKhataCustomerId}
              permissions={permissions}
              onSelectCustomer={setSelectedKhataCustomerId}
              onAddCustomer={handleAddCustomer}
              onRecordPayment={handleRecordPayment}
              onNewChallanForCustomer={(custId) => {
                setEditingChallan(null);
                setPreselectedCustomerId(custId);
                setActiveTab('new_challan');
              }}
              onPreviewChallan={(ch) => setPrintPreviewChallan(ch)}
            />
          ) : activeTab === 'staff' ? (
            <StaffActivityView
              lang={lang}
              members={members}
              invites={invites}
              activityLogs={activityLogs}
              isBusinessAdmin={Boolean(isBusinessAdmin)}
              planLimitStaff={currentBusiness.planLimitStaff}
              onAddStaff={handleAddStaff}
              onUpdateMember={handleUpdateMember}
              onRevokeInvite={handleRevokeInvite}
            />
          ) : activeTab === 'profile' ? (
            <BusinessProfileView
              lang={lang}
              profile={currentBusiness.profile}
              canEdit={Boolean(isBusinessAdmin)}
              onSaveProfile={handleSaveProfile}
            />
          ) : activeTab === 'super_admin' && isSuperAdmin ? (
            <SuperAdminView
              businesses={allBusinesses}
              activeBusinessId={currentBusiness.id}
              onEnterWorkspace={handleEnterWorkspace}
              onUpdateTenant={handleUpdateTenant}
              onDeleteTenant={handleDeleteTenant}
              onCreateTenant={handleCreateTenantBySuperAdmin}
            />
          ) : null}
        </main>
      </div>

      {/* Portrait A4 Print / PDF Overlay */}
      {printPreviewChallan && currentBusiness && (
        <ChallanPrintView
          challan={printPreviewChallan}
          profile={currentBusiness.profile}
          lang={lang}
          onToggleLang={() => setLang((l) => (l === 'en' ? 'bn' : 'en'))}
          onClose={() => setPrintPreviewChallan(null)}
        />
      )}
    </div>
  );
}
