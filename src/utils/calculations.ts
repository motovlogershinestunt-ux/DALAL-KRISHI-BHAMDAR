import type {
  BusinessProfile,
  Challan,
  ChallanItem,
  ChallanPayments,
  ExtraPaymentRow,
  FreightCalculation,
  LedgerEntry,
  RateUnit,
} from '../types';

export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function sanitizeNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function calculateItemRow(input: {
  id: string;
  name: string;
  bags: number;
  weightPerUnit: number;
  rate: number;
  rateUnit: RateUnit;
}): ChallanItem {
  const bags = Math.max(0, sanitizeNumber(input.bags, 0));
  const weightPerUnit = Math.max(0, sanitizeNumber(input.weightPerUnit, 0));
  const rate = Math.max(0, sanitizeNumber(input.rate, 0));
  const totalWeight = round2(bags * weightPerUnit);
  const amount =
    input.rateUnit === 'kg'
      ? round2(totalWeight * rate)
      : round2((totalWeight / 100) * rate);

  return {
    id: input.id,
    name: input.name,
    bags,
    weightPerUnit,
    totalWeight,
    rate,
    rateUnit: input.rateUnit,
    amount,
  };
}

export function calculateChallanTotals(items: ChallanItem[]): {
  totalBags: number;
  totalWeight: number;
  challanAmount: number;
} {
  let totalBags = 0;
  let totalWeight = 0;
  let challanAmount = 0;

  for (const item of items) {
    totalBags += sanitizeNumber(item.bags, 0);
    totalWeight += sanitizeNumber(item.totalWeight, 0);
    challanAmount += sanitizeNumber(item.amount, 0);
  }

  return {
    totalBags: round2(totalBags),
    totalWeight: round2(totalWeight),
    challanAmount: round2(challanAmount),
  };
}

export function calculatePaymentSummary(input: {
  cashAmount: number;
  cashNote: string;
  bankAmount: number;
  bankNote: string;
  otherAmount: number;
  otherNote: string;
  extraPayments: ExtraPaymentRow[];
}): ChallanPayments {
  const cashAmount = Math.max(0, sanitizeNumber(input.cashAmount, 0));
  const bankAmount = Math.max(0, sanitizeNumber(input.bankAmount, 0));
  const otherAmount = sanitizeNumber(input.otherAmount, 0);
  const extraPayments = (input.extraPayments || []).slice(0, 20).map((row) => ({
    ...row,
    amount: sanitizeNumber(row.amount, 0),
  }));

  const extraSum = extraPayments.reduce((acc, row) => acc + row.amount, 0);
  const totalPayments = round2(cashAmount + bankAmount + otherAmount + extraSum);

  return {
    cashAmount: round2(cashAmount),
    cashNote: input.cashNote || '',
    bankAmount: round2(bankAmount),
    bankNote: input.bankNote || '',
    otherAmount: round2(otherAmount),
    otherNote: input.otherNote || '',
    extraPayments,
    totalPayments,
  };
}

export function calculateLedgerBalance(input: {
  previousBalance: number;
  totalPayments: number;
  challanAmount: number;
}): {
  remainingBalance: number;
  netBalanceDue: number;
} {
  const previousBalance = sanitizeNumber(input.previousBalance, 0);
  const totalPayments = sanitizeNumber(input.totalPayments, 0);
  const challanAmount = Math.max(0, sanitizeNumber(input.challanAmount, 0));

  const remainingBalance = round2(previousBalance - totalPayments);
  const netBalanceDue = round2(remainingBalance + challanAmount);

  return { remainingBalance, netBalanceDue };
}

export function calculateFreight(input: {
  enabled: boolean;
  showOnPrint: boolean;
  totalWeightKg: number;
  ratePerTon: number;
  advancePaid: number;
  driverNote: string;
}): FreightCalculation {
  const totalWeightKg = Math.max(0, sanitizeNumber(input.totalWeightKg, 0));
  const ratePerTon = Math.max(0, sanitizeNumber(input.ratePerTon, 0));
  const advancePaid = Math.max(0, sanitizeNumber(input.advancePaid, 0));

  const totalCarrying = round2((totalWeightKg / 1000) * ratePerTon);
  const netPayable = round2(totalCarrying - advancePaid);

  return {
    enabled: Boolean(input.enabled),
    showOnPrint: Boolean(input.showOnPrint),
    totalWeightKg: round2(totalWeightKg),
    ratePerTon: round2(ratePerTon),
    totalCarrying,
    advancePaid: round2(advancePaid),
    netPayable,
    driverNote: input.driverNote || '',
  };
}

export function recomputeRunningLedger(
  openingBalance: number,
  entries: LedgerEntry[]
): { entries: LedgerEntry[]; closingBalance: number } {
  const sorted = [...entries].sort((a, b) => {
    const dateCompare = a.date.localeCompare(b.date);
    if (dateCompare !== 0) return dateCompare;
    return a.createdAt.localeCompare(b.createdAt);
  });

  let running = round2(openingBalance);
  const updated = sorted.map((entry) => {
    if (entry.type === 'opening') {
      running = round2(entry.debit - entry.credit);
    } else {
      running = round2(running + sanitizeNumber(entry.debit, 0) - sanitizeNumber(entry.credit, 0));
    }
    return {
      ...entry,
      runningBalance: running,
    };
  });

  return { entries: updated, closingBalance: running };
}

export function formatINR(amount: number): string {
  const safe = sanitizeNumber(amount, 0);
  const isNegative = safe < 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(safe));
  return `${isNegative ? '-' : ''}₹${formatted}`;
}

export function formatINRCompact(amount: number): string {
  const safe = sanitizeNumber(amount, 0);
  const isNegative = safe < 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(Math.abs(safe));
  return `${isNegative ? '-' : ''}₹${formatted}`;
}

export function formatWeight(kg: number): string {
  const safe = round2(sanitizeNumber(kg, 0));
  return `${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(safe)} Kg`;
}

export function formatChallanNumber(prefix: string, seq: number): string {
  const cleanPrefix = (prefix || 'CH').trim();
  const padded = String(Math.max(1, Math.floor(seq))).padStart(4, '0');
  return cleanPrefix ? `${cleanPrefix}-${padded}` : padded;
}

export function buildWhatsAppChallanText(
  challan: Challan,
  profile: BusinessProfile,
  shareUrl?: string
): string {
  const lines = [
    `*${profile.businessName}*`,
    profile.tagline ? `_${profile.tagline}_` : '',
    `———————————————`,
    `Challan No: *${challan.challanNo}*`,
    `Date: ${challan.despatchDate}`,
    `Customer: *${challan.customerName}*`,
    challan.vehicleNo ? `Vehicle/Lorry: ${challan.vehicleNo}` : '',
    `Items: ${challan.items.length} | Bags: ${challan.totalBags} | Weight: ${formatWeight(challan.totalWeight)}`,
    `———————————————`,
    `Current Bill: *${formatINR(challan.challanAmount)}*`,
    `Previous Balance: ${formatINR(challan.previousBalance)}`,
    `Payments Received: ${formatINR(challan.payments.totalPayments)}`,
    `Remaining Prev. Bal: ${formatINR(challan.remainingBalance)}`,
    `*Net Total Balance Due: ${formatINR(challan.netBalanceDue)}*`,
    challan.freight.enabled && challan.freight.showOnPrint
      ? `Truck Carrying Net Payable: ${formatINR(challan.freight.netPayable)}`
      : '',
    profile.mobileNumbers ? `Contact: ${profile.mobileNumbers}` : '',
    shareUrl ? `View Challan: ${shareUrl}` : '',
  ].filter(Boolean);

  return lines.join('\n');
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  const withCountry = digits.length === 10 ? `91${digits}` : digits;
  const base = withCountry ? `https://wa.me/${withCountry}` : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(text)}`;
}
