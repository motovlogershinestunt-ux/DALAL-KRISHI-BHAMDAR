export type Language = 'en' | 'bn';

export type PlatformRole = 'super_admin' | 'business_admin' | 'staff' | 'pending';
export type BusinessStatus = 'pending' | 'active' | 'suspended';
export type RateUnit = 'quintal' | 'kg';
export type ChallanStatus = 'active' | 'cancelled';
export type LedgerEntryType = 'opening' | 'challan' | 'payment' | 'adjustment';
export type PaymentMode = 'cash' | 'bank_upi' | 'other' | 'mixed' | 'none';

export interface StaffPermissions {
  canCreateChallan: boolean;
  canEditChallan: boolean;
  canDeleteChallan: boolean;
  canViewFinancials: boolean;
  canManageCustomers: boolean;
  canRecordPayments: boolean;
}

export interface BusinessProfile {
  businessName: string;
  tagline: string;
  proprietorName: string;
  address: string;
  mobileNumbers: string;
  headerGreeting: string;
  logoText: string;
  khataLabel: string;
  challanPrefix: string;
  nextChallanNo: number;
  defaultFreightRatePerTon: number;
}

export interface BusinessTenant {
  id: string;
  ownerUid: string;
  ownerEmail: string;
  status: BusinessStatus;
  planLimitChallans: number;
  planLimitStaff: number;
  challanCount: number;
  staffCount: number;
  profile: BusinessProfile;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessMember {
  uid: string;
  businessId: string;
  email: string;
  name: string;
  phone: string;
  roleTitle: string;
  role: 'business_admin' | 'staff';
  active: boolean;
  inviteId: string;
  permissions: StaffPermissions;
  createdAt: string;
  updatedAt: string;
}

export interface StaffInvite {
  id: string;
  businessId: string;
  businessName: string;
  email: string;
  name: string;
  phone: string;
  roleTitle: string;
  permissions: StaffPermissions;
  status: 'pending' | 'accepted' | 'revoked';
  invitedByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  businessId: string;
  role: PlatformRole;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  businessId: string;
  name: string;
  address: string;
  phone: string;
  openingBalance: number;
  currentBalance: number;
  notes: string;
  createdByUid: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChallanItem {
  id: string;
  name: string;
  bags: number;
  weightPerUnit: number;
  totalWeight: number;
  rate: number;
  rateUnit: RateUnit;
  amount: number;
}

export interface ExtraPaymentRow {
  id: string;
  label: string;
  amount: number;
  date: string;
  note: string;
}

export interface ChallanPayments {
  cashAmount: number;
  cashNote: string;
  bankAmount: number;
  bankNote: string;
  otherAmount: number;
  otherNote: string;
  extraPayments: ExtraPaymentRow[];
  totalPayments: number;
}

export interface FreightCalculation {
  enabled: boolean;
  showOnPrint: boolean;
  totalWeightKg: number;
  ratePerTon: number;
  totalCarrying: number;
  advancePaid: number;
  netPayable: number;
  driverNote: string;
}

export interface Challan {
  id: string;
  businessId: string;
  challanNo: string;
  challanSeq: number;
  despatchDate: string;
  otherDate: string;
  khataNote: string;
  customerId: string;
  customerName: string;
  customerAddress: string;
  customerPhone: string;
  vehicleNo: string;
  items: ChallanItem[];
  totalBags: number;
  totalWeight: number;
  challanAmount: number;
  previousBalance: number;
  payments: ChallanPayments;
  remainingBalance: number;
  netBalanceDue: number;
  freight: FreightCalculation;
  status: ChallanStatus;
  createdByUid: string;
  createdByName: string;
  updatedByUid: string;
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface LedgerEntry {
  id: string;
  businessId: string;
  customerId: string;
  customerName: string;
  date: string;
  type: LedgerEntryType;
  referenceNo: string;
  challanId: string;
  description: string;
  debit: number;
  credit: number;
  paymentMode: PaymentMode;
  runningBalance: number;
  createdByUid: string;
  createdByName: string;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  businessId: string;
  actorUid: string;
  actorName: string;
  actorRole: 'super_admin' | 'business_admin' | 'staff';
  action: string;
  entityType: 'challan' | 'customer' | 'payment' | 'staff' | 'profile' | 'tenant';
  entityId: string;
  summary: string;
  createdAt: string;
}

export const FULL_ADMIN_PERMISSIONS: StaffPermissions = {
  canCreateChallan: true,
  canEditChallan: true,
  canDeleteChallan: true,
  canViewFinancials: true,
  canManageCustomers: true,
  canRecordPayments: true,
};

export const DEFAULT_STAFF_PERMISSIONS: StaffPermissions = {
  canCreateChallan: true,
  canEditChallan: true,
  canDeleteChallan: false,
  canViewFinancials: false,
  canManageCustomers: true,
  canRecordPayments: true,
};
