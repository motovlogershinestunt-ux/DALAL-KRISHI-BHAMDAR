import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
  OWNER_BUSINESS_ID,
  SUPER_ADMIN_EMAIL,
} from '../lib/firebase';
import type {
  ActivityLog,
  BusinessMember,
  BusinessProfile,
  BusinessStatus,
  BusinessTenant,
  Challan,
  Customer,
  LedgerEntry,
  StaffInvite,
  StaffPermissions,
  UserProfile,
} from '../types';
import { FULL_ADMIN_PERMISSIONS } from '../types';
import { DALAL_PROFILE } from '../data/seedData';

function toIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export function slugifyBusinessId(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || 'biz'}-${suffix}`;
}

function trunc(val: string | undefined | null, maxLen: number): string {
  return (val ?? '').trim().slice(0, maxLen);
}

export function sanitizeProfileForFirestore(profile: BusinessProfile): BusinessProfile {
  return {
    businessName: trunc(profile.businessName, 160) || 'My Business',
    tagline: trunc(profile.tagline, 200),
    proprietorName: trunc(profile.proprietorName, 120),
    address: trunc(profile.address, 300),
    mobileNumbers: trunc(profile.mobileNumbers, 120),
    headerGreeting: trunc(profile.headerGreeting, 120),
    logoText: trunc(profile.logoText, 40),
    khataLabel: trunc(profile.khataLabel, 80) || 'Khata / Note',
    challanPrefix: trunc(profile.challanPrefix, 24) || 'CH',
    nextChallanNo: Math.max(1, Math.min(9999999, Math.floor(Number(profile.nextChallanNo) || 1))),
    defaultFreightRatePerTon: Math.max(
      0,
      Math.min(1000000, Number(profile.defaultFreightRatePerTon) || 0)
    ),
  };
}

function mapBusiness(raw: Record<string, unknown>): BusinessTenant {
  return {
    ...(raw as unknown as BusinessTenant),
    createdAt: toIso(raw.createdAt),
    updatedAt: toIso(raw.updatedAt),
  };
}

function mapMember(raw: Record<string, unknown>): BusinessMember {
  return {
    ...(raw as unknown as BusinessMember),
    createdAt: toIso(raw.createdAt),
    updatedAt: toIso(raw.updatedAt),
  };
}

function mapInvite(raw: Record<string, unknown>): StaffInvite {
  return {
    ...(raw as unknown as StaffInvite),
    createdAt: toIso(raw.createdAt),
    updatedAt: toIso(raw.updatedAt),
  };
}

function mapCustomer(raw: Record<string, unknown>): Customer {
  return {
    ...(raw as unknown as Customer),
    createdAt: toIso(raw.createdAt),
    updatedAt: toIso(raw.updatedAt),
  };
}

function mapChallan(raw: Record<string, unknown>): Challan {
  return {
    ...(raw as unknown as Challan),
    createdAt: toIso(raw.createdAt),
    updatedAt: toIso(raw.updatedAt),
  };
}

function mapLedger(raw: Record<string, unknown>): LedgerEntry {
  return {
    ...(raw as unknown as LedgerEntry),
    createdAt: toIso(raw.createdAt),
  };
}

function mapLog(raw: Record<string, unknown>): ActivityLog {
  return {
    ...(raw as unknown as ActivityLog),
    createdAt: toIso(raw.createdAt),
  };
}

export async function ensureUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
}): Promise<{ userProfile: UserProfile; pendingInvites: StaffInvite[] }> {
  const path = `users/${params.uid}`;
  const isSuper = params.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
  const userRef = doc(db, 'users', params.uid);

  let profile: UserProfile;
  let needsCreate = false;
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      needsCreate = true;
      const role = isSuper ? 'super_admin' : 'pending';
      const businessId = isSuper ? OWNER_BUSINESS_ID : '';
      const now = new Date().toISOString();
      profile = {
        uid: params.uid,
        email: params.email,
        displayName: params.displayName || params.email.split('@')[0],
        businessId,
        role,
        createdAt: now,
        updatedAt: now,
      };
    } else {
      const data = snap.data();
      profile = {
        uid: String(data.uid),
        email: String(data.email),
        displayName: String(data.displayName || ''),
        businessId: String(data.businessId || ''),
        role: isSuper ? 'super_admin' : (data.role as UserProfile['role']),
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (needsCreate) {
    try {
      await setDoc(userRef, {
        uid: params.uid,
        email: trunc(params.email, 200),
        displayName: trunc(profile.displayName, 120),
        businessId: profile.businessId,
        role: profile.role,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  // If Super Admin, ensure DALAL KRISHI BHANDER workspace exists
  if (isSuper) {
    await ensureOwnerDalalWorkspace(params.uid, params.email, profile.displayName);
    if (!profile.businessId) {
      profile.businessId = OWNER_BUSINESS_ID;
      try {
        await updateDoc(userRef, {
          businessId: OWNER_BUSINESS_ID,
          role: 'super_admin',
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }
  }

  // Check for any pending staff invitations matching this user's email
  let pendingInvites: StaffInvite[] = [];
  try {
    const invQ = query(
      collection(db, 'staffInvites'),
      where('email', '==', params.email),
      limit(10)
    );
    const invSnap = await getDocs(invQ);
    pendingInvites = invSnap.docs
      .map((d) => mapInvite(d.data()))
      .filter((inv) => inv.status === 'pending');
  } catch {
    pendingInvites = [];
  }

  return { userProfile: profile, pendingInvites };
}

async function ensureOwnerDalalWorkspace(uid: string, email: string, displayName: string) {
  const path = `businesses/${OWNER_BUSINESS_ID}`;
  const bizRef = doc(db, 'businesses', OWNER_BUSINESS_ID);
  let exists = false;
  try {
    const snap = await getDoc(bizRef);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!exists) {
    try {
      const batch = writeBatch(db);
      batch.set(bizRef, {
        id: OWNER_BUSINESS_ID,
        ownerUid: uid,
        ownerEmail: trunc(email, 200),
        status: 'active',
        planLimitChallans: 100000,
        planLimitStaff: 50,
        challanCount: 0,
        staffCount: 1,
        profile: sanitizeProfileForFirestore({
          ...DALAL_PROFILE,
          nextChallanNo: 1001,
        }),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'businesses', OWNER_BUSINESS_ID, 'members', uid), {
        uid,
        businessId: OWNER_BUSINESS_ID,
        email: trunc(email, 200),
        name: trunc(displayName || DALAL_PROFILE.proprietorName, 120),
        phone: trunc(DALAL_PROFILE.mobileNumbers, 40),
        roleTitle: 'Proprietor & Platform Owner',
        role: 'business_admin',
        active: true,
        inviteId: '',
        permissions: { ...FULL_ADMIN_PERMISSIONS },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export async function registerNewBusinessFirestore(params: {
  uid: string;
  email: string;
  displayName: string;
  profile: BusinessProfile;
  updateUserBusinessLink?: boolean;
}): Promise<BusinessTenant> {
  const businessId = slugifyBusinessId(params.profile.businessName);
  const path = `businesses/${businessId}`;
  const shouldLinkUser = params.updateUserBusinessLink !== false;
  try {
    const cleanProfile = sanitizeProfileForFirestore(params.profile);
    const userRef = doc(db, 'users', params.uid);
    const userSnap = shouldLinkUser ? await getDoc(userRef) : null;

    const batch = writeBatch(db);
    batch.set(doc(db, 'businesses', businessId), {
      id: businessId,
      ownerUid: params.uid,
      ownerEmail: trunc(params.email, 200),
      status: 'active',
      planLimitChallans: 1000,
      planLimitStaff: 10,
      challanCount: 0,
      staffCount: 1,
      profile: cleanProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'businesses', businessId, 'members', params.uid), {
      uid: params.uid,
      businessId,
      email: trunc(params.email, 200),
      name: trunc(cleanProfile.proprietorName || params.displayName || 'Business Admin', 120),
      phone: trunc(cleanProfile.mobileNumbers, 40),
      roleTitle: 'Business Admin',
      role: 'business_admin',
      active: true,
      inviteId: '',
      permissions: { ...FULL_ADMIN_PERMISSIONS },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (shouldLinkUser) {
      const nextRole =
        params.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()
          ? 'super_admin'
          : 'business_admin';
      if (userSnap?.exists()) {
        batch.update(userRef, {
          businessId,
          role: nextRole,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(userRef, {
          uid: params.uid,
          email: trunc(params.email, 200),
          displayName: trunc(params.displayName || cleanProfile.proprietorName || params.email.split('@')[0], 120),
          businessId,
          role: nextRole,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    const now = new Date().toISOString();
    return {
      id: businessId,
      ownerUid: params.uid,
      ownerEmail: params.email,
      status: 'active',
      planLimitChallans: 1000,
      planLimitStaff: 10,
      challanCount: 0,
      staffCount: 1,
      profile: cleanProfile,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function acceptStaffInviteFirestore(params: {
  uid: string;
  email: string;
  displayName: string;
  invite: StaffInvite;
}): Promise<void> {
  const path = `businesses/${params.invite.businessId}/members/${params.uid}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'businesses', params.invite.businessId, 'members', params.uid), {
      uid: params.uid,
      businessId: params.invite.businessId,
      email: trunc(params.email, 200),
      name: trunc(params.invite.name || params.displayName || 'Staff', 120),
      phone: trunc(params.invite.phone, 40),
      roleTitle: trunc(params.invite.roleTitle || 'Staff', 80),
      role: 'staff',
      active: true,
      inviteId: params.invite.id,
      permissions: params.invite.permissions,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'staffInvites', params.invite.id), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'users', params.uid), {
      businessId: params.invite.businessId,
      role: 'staff',
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAllBusinessesForSuperAdmin(): Promise<BusinessTenant[]> {
  const path = 'businesses';
  try {
    const q = query(collection(db, 'businesses'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapBusiness(d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchBusinessWorkspace(businessId: string): Promise<{
  business: BusinessTenant | null;
  members: BusinessMember[];
  invites: StaffInvite[];
  customers: Customer[];
  challans: Challan[];
  ledgerEntries: LedgerEntry[];
  activityLogs: ActivityLog[];
}> {
  const path = `businesses/${businessId}`;
  try {
    const bizSnap = await getDoc(doc(db, 'businesses', businessId));
    if (!bizSnap.exists()) {
      return {
        business: null,
        members: [],
        invites: [],
        customers: [],
        challans: [],
        ledgerEntries: [],
        activityLogs: [],
      };
    }
    const business = mapBusiness(bizSnap.data());

    const [membersSnap, invitesSnap, customersSnap, challansSnap, ledgerSnap, logsSnap] =
      await Promise.all([
        getDocs(
          query(
            collection(db, 'businesses', businessId, 'members'),
            where('businessId', '==', businessId),
            limit(50)
          )
        ),
        getDocs(
          query(
            collection(db, 'staffInvites'),
            where('businessId', '==', businessId),
            limit(50)
          )
        ).catch(() => ({ docs: [] })),
        getDocs(
          query(
            collection(db, 'businesses', businessId, 'customers'),
            where('businessId', '==', businessId),
            limit(200)
          )
        ),
        getDocs(
          query(
            collection(db, 'businesses', businessId, 'challans'),
            where('businessId', '==', businessId),
            orderBy('createdAt', 'desc'),
            limit(200)
          )
        ).catch(async () =>
          getDocs(
            query(
              collection(db, 'businesses', businessId, 'challans'),
              where('businessId', '==', businessId),
              limit(200)
            )
          )
        ),
        getDocs(
          query(
            collection(db, 'businesses', businessId, 'ledgerEntries'),
            where('businessId', '==', businessId),
            limit(400)
          )
        ),
        getDocs(
          query(
            collection(db, 'businesses', businessId, 'activityLogs'),
            where('businessId', '==', businessId),
            limit(100)
          )
        ),
      ]);

    const challans = challansSnap.docs
      .map((d) => mapChallan(d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const activityLogs = logsSnap.docs
      .map((d) => mapLog(d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return {
      business,
      members: membersSnap.docs.map((d) => mapMember(d.data())),
      invites: invitesSnap.docs.map((d) => mapInvite(d.data())),
      customers: customersSnap.docs.map((d) => mapCustomer(d.data())),
      challans,
      ledgerEntries: ledgerSnap.docs.map((d) => mapLedger(d.data())),
      activityLogs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateBusinessProfileFirestore(
  businessId: string,
  profile: BusinessProfile
): Promise<void> {
  const path = `businesses/${businessId}`;
  try {
    await updateDoc(doc(db, 'businesses', businessId), {
      profile: sanitizeProfileForFirestore(profile),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTenantGovernanceFirestore(
  businessId: string,
  updates: {
    status: BusinessStatus;
    planLimitChallans: number;
    planLimitStaff: number;
  }
): Promise<void> {
  const path = `businesses/${businessId}`;
  try {
    await updateDoc(doc(db, 'businesses', businessId), {
      status: updates.status,
      planLimitChallans: Math.max(0, Math.min(10000000, Math.floor(updates.planLimitChallans))),
      planLimitStaff: Math.max(0, Math.min(10000, Math.floor(updates.planLimitStaff))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTenantFirestore(businessId: string): Promise<void> {
  const path = `businesses/${businessId}`;
  try {
    await deleteDoc(doc(db, 'businesses', businessId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCustomerFirestore(
  businessId: string,
  customer: Customer,
  isNew: boolean
): Promise<void> {
  const path = `businesses/${businessId}/customers/${customer.id}`;
  try {
    const clean = {
      id: customer.id,
      businessId,
      name: trunc(customer.name, 160),
      address: trunc(customer.address, 300),
      phone: trunc(customer.phone, 40),
      openingBalance: Number(customer.openingBalance) || 0,
      currentBalance: Number(customer.currentBalance) || 0,
      notes: trunc(customer.notes, 400),
      createdByUid: customer.createdByUid,
      createdByName: trunc(customer.createdByName, 120),
    };
    if (isNew) {
      await setDoc(doc(db, 'businesses', businessId, 'customers', customer.id), {
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'businesses', businessId, 'customers', customer.id), {
        name: clean.name,
        address: clean.address,
        phone: clean.phone,
        openingBalance: clean.openingBalance,
        currentBalance: clean.currentBalance,
        notes: clean.notes,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveChallanFirestore(params: {
  businessId: string;
  challan: Challan;
  isNew: boolean;
  nextChallanNo?: number;
  challanCount?: number;
  currentProfile?: BusinessProfile;
  customerBalanceUpdate?: { customerId: string; newBalance: number };
  ledgerEntriesToCreate?: LedgerEntry[];
}): Promise<void> {
  const path = `businesses/${params.businessId}/challans/${params.challan.id}`;
  try {
    const c = params.challan;
    const payload = {
      id: c.id,
      businessId: params.businessId,
      challanNo: trunc(c.challanNo, 60),
      challanSeq: Math.max(0, Math.floor(Number(c.challanSeq) || 0)),
      despatchDate: trunc(c.despatchDate, 32),
      otherDate: trunc(c.otherDate, 32),
      khataNote: trunc(c.khataNote, 200),
      customerId: trunc(c.customerId, 128),
      customerName: trunc(c.customerName, 160),
      customerAddress: trunc(c.customerAddress, 300),
      customerPhone: trunc(c.customerPhone, 40),
      vehicleNo: trunc(c.vehicleNo, 60),
      items: c.items.slice(0, 50),
      totalBags: Number(c.totalBags) || 0,
      totalWeight: Number(c.totalWeight) || 0,
      challanAmount: Number(c.challanAmount) || 0,
      previousBalance: Number(c.previousBalance) || 0,
      payments: {
        cashAmount: Number(c.payments.cashAmount) || 0,
        cashNote: trunc(c.payments.cashNote, 160),
        bankAmount: Number(c.payments.bankAmount) || 0,
        bankNote: trunc(c.payments.bankNote, 160),
        otherAmount: Number(c.payments.otherAmount) || 0,
        otherNote: trunc(c.payments.otherNote, 160),
        extraPayments: (c.payments.extraPayments || []).slice(0, 20),
        totalPayments: Number(c.payments.totalPayments) || 0,
      },
      remainingBalance: Number(c.remainingBalance) || 0,
      netBalanceDue: Number(c.netBalanceDue) || 0,
      freight: {
        enabled: Boolean(c.freight.enabled),
        showOnPrint: Boolean(c.freight.showOnPrint),
        totalWeightKg: Number(c.freight.totalWeightKg) || 0,
        ratePerTon: Number(c.freight.ratePerTon) || 0,
        totalCarrying: Number(c.freight.totalCarrying) || 0,
        advancePaid: Number(c.freight.advancePaid) || 0,
        netPayable: Number(c.freight.netPayable) || 0,
        driverNote: trunc(c.freight.driverNote, 200),
      },
      status: c.status,
      createdByUid: c.createdByUid,
      createdByName: trunc(c.createdByName, 120),
      updatedByUid: c.updatedByUid,
      updatedByName: trunc(c.updatedByName, 120),
    };

    const batch = writeBatch(db);
    const chRef = doc(db, 'businesses', params.businessId, 'challans', c.id);

    if (params.isNew) {
      batch.set(chRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (params.currentProfile && typeof params.challanCount === 'number' && typeof params.nextChallanNo === 'number') {
        batch.update(doc(db, 'businesses', params.businessId), {
          challanCount: params.challanCount,
          profile: sanitizeProfileForFirestore({
            ...params.currentProfile,
            nextChallanNo: params.nextChallanNo,
          }),
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      batch.update(chRef, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }

    if (params.customerBalanceUpdate) {
      batch.update(
        doc(db, 'businesses', params.businessId, 'customers', params.customerBalanceUpdate.customerId),
        {
          currentBalance: params.customerBalanceUpdate.newBalance,
          updatedAt: serverTimestamp(),
        }
      );
    }

    if (params.ledgerEntriesToCreate) {
      for (const entry of params.ledgerEntriesToCreate) {
        batch.set(doc(db, 'businesses', params.businessId, 'ledgerEntries', entry.id), {
          id: entry.id,
          businessId: params.businessId,
          customerId: entry.customerId,
          customerName: trunc(entry.customerName, 160),
          date: trunc(entry.date, 32),
          type: entry.type,
          referenceNo: trunc(entry.referenceNo, 80),
          challanId: trunc(entry.challanId, 128),
          description: trunc(entry.description, 300),
          debit: Math.max(0, Number(entry.debit) || 0),
          credit: Math.max(0, Number(entry.credit) || 0),
          paymentMode: entry.paymentMode,
          runningBalance: Number(entry.runningBalance) || 0,
          createdByUid: entry.createdByUid,
          createdByName: trunc(entry.createdByName, 120),
          createdAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      params.isNew ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function deleteChallanFirestore(businessId: string, challanId: string): Promise<void> {
  const path = `businesses/${businessId}/challans/${challanId}`;
  try {
    await deleteDoc(doc(db, 'businesses', businessId, 'challans', challanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordStandalonePaymentFirestore(params: {
  businessId: string;
  entry: LedgerEntry;
  newCustomerBalance: number;
}): Promise<void> {
  const path = `businesses/${params.businessId}/ledgerEntries/${params.entry.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'businesses', params.businessId, 'ledgerEntries', params.entry.id), {
      id: params.entry.id,
      businessId: params.businessId,
      customerId: params.entry.customerId,
      customerName: trunc(params.entry.customerName, 160),
      date: trunc(params.entry.date, 32),
      type: params.entry.type,
      referenceNo: trunc(params.entry.referenceNo, 80),
      challanId: '',
      description: trunc(params.entry.description, 300),
      debit: Math.max(0, Number(params.entry.debit) || 0),
      credit: Math.max(0, Number(params.entry.credit) || 0),
      paymentMode: params.entry.paymentMode,
      runningBalance: Number(params.entry.runningBalance) || 0,
      createdByUid: params.entry.createdByUid,
      createdByName: trunc(params.entry.createdByName, 120),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'businesses', params.businessId, 'customers', params.entry.customerId), {
      currentBalance: params.newCustomerBalance,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createStaffInviteFirestore(invite: StaffInvite): Promise<void> {
  const path = `staffInvites/${invite.id}`;
  try {
    await setDoc(doc(db, 'staffInvites', invite.id), {
      id: invite.id,
      businessId: invite.businessId,
      businessName: trunc(invite.businessName, 160),
      email: trunc(invite.email.toLowerCase(), 200),
      name: trunc(invite.name, 120),
      phone: trunc(invite.phone, 40),
      roleTitle: trunc(invite.roleTitle, 80),
      permissions: invite.permissions,
      status: 'pending',
      invitedByUid: invite.invitedByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMemberPermissionsFirestore(
  businessId: string,
  memberUid: string,
  updates: {
    name: string;
    phone: string;
    roleTitle: string;
    role: 'business_admin' | 'staff';
    active: boolean;
    permissions: StaffPermissions;
  }
): Promise<void> {
  const path = `businesses/${businessId}/members/${memberUid}`;
  try {
    await updateDoc(doc(db, 'businesses', businessId, 'members', memberUid), {
      name: trunc(updates.name, 120),
      phone: trunc(updates.phone, 40),
      roleTitle: trunc(updates.roleTitle, 80),
      role: updates.role,
      active: updates.active,
      permissions: updates.permissions,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function revokeInviteFirestore(inviteId: string): Promise<void> {
  const path = `staffInvites/${inviteId}`;
  try {
    await updateDoc(doc(db, 'staffInvites', inviteId), {
      status: 'revoked',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function appendActivityLogFirestore(log: ActivityLog): Promise<void> {
  const path = `businesses/${log.businessId}/activityLogs/${log.id}`;
  try {
    await setDoc(doc(db, 'businesses', log.businessId, 'activityLogs', log.id), {
      id: log.id,
      businessId: log.businessId,
      actorUid: log.actorUid,
      actorName: trunc(log.actorName, 120),
      actorRole: log.actorRole,
      action: trunc(log.action, 80),
      entityType: log.entityType,
      entityId: trunc(log.entityId, 128),
      summary: trunc(log.summary, 300),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
