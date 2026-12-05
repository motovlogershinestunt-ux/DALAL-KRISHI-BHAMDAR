import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateItemRow,
  calculateChallanTotals,
  calculatePaymentSummary,
  calculateLedgerBalance,
  calculateFreight,
  recomputeRunningLedger,
  formatINR,
  formatChallanNumber,
  buildWhatsAppChallanText,
} from './calculations';

test('calculateItemRow computes weight and bill amount per Quintal (100 Kg)', () => {
  const row = calculateItemRow({
    id: '1',
    name: 'Urea Fertilizer',
    bags: 40,
    weightPerUnit: 50,
    rate: 1250,
    rateUnit: 'quintal',
  });
  assert.equal(row.totalWeight, 2000);
  assert.equal(row.amount, 25000);
});

test('calculateItemRow computes weight and bill amount per Kg', () => {
  const row = calculateItemRow({
    id: '2',
    name: 'Mustard Seed',
    bags: 12,
    weightPerUnit: 25,
    rate: 62.5,
    rateUnit: 'kg',
  });
  assert.equal(row.totalWeight, 300);
  assert.equal(row.amount, 18750);
});

test('calculateChallanTotals aggregates multiple item rows accurately', () => {
  const row1 = calculateItemRow({
    id: '1',
    name: 'DAP 50Kg',
    bags: 30,
    weightPerUnit: 50,
    rate: 2700,
    rateUnit: 'quintal',
  });
  const row2 = calculateItemRow({
    id: '2',
    name: 'Potash 50Kg',
    bags: 20,
    weightPerUnit: 50,
    rate: 3100,
    rateUnit: 'quintal',
  });
  const totals = calculateChallanTotals([row1, row2]);
  assert.equal(totals.totalBags, 50);
  assert.equal(totals.totalWeight, 2500);
  assert.equal(totals.challanAmount, 71500);
});

test('calculatePaymentSummary & calculateLedgerBalance compute remaining and net balance due', () => {
  const payments = calculatePaymentSummary({
    cashAmount: 10000,
    cashNote: 'Cash at shop',
    bankAmount: 15000,
    bankNote: 'SBI UPI',
    otherAmount: 2500,
    otherNote: 'Return adjustment',
    extraPayments: [
      { id: 'e1', label: 'Advance Adjusted', amount: 2500, date: '2026-12-01', note: 'Old advance' },
    ],
  });
  assert.equal(payments.totalPayments, 30000);

  const ledger = calculateLedgerBalance({
    previousBalance: 45000,
    totalPayments: payments.totalPayments,
    challanAmount: 71500,
  });
  assert.equal(ledger.remainingBalance, 15000);
  assert.equal(ledger.netBalanceDue, 86500);
});

test('calculateFreight computes carrying per Ton (1000 Kg) and net payable to driver', () => {
  const freight = calculateFreight({
    enabled: true,
    showOnPrint: true,
    totalWeightKg: 8500,
    ratePerTon: 1400,
    advancePaid: 4000,
    driverNote: 'WB-53-B-4412',
  });
  assert.equal(freight.totalCarrying, 11900);
  assert.equal(freight.netPayable, 7900);
});

test('recomputeRunningLedger produces accurate chronological closing balances', () => {
  const result = recomputeRunningLedger(10000, [
    {
      id: 'l2',
      businessId: 'b1',
      customerId: 'c1',
      customerName: 'Test Agro',
      date: '2026-12-03',
      type: 'payment',
      referenceNo: 'PAY-1',
      challanId: '',
      description: 'UPI Receipt',
      debit: 0,
      credit: 12000,
      paymentMode: 'bank_upi',
      runningBalance: 0,
      createdByUid: 'u1',
      createdByName: 'Admin',
      createdAt: '2026-12-03T10:00:00Z',
    },
    {
      id: 'l1',
      businessId: 'b1',
      customerId: 'c1',
      customerName: 'Test Agro',
      date: '2026-12-01',
      type: 'challan',
      referenceNo: 'DKB-0001',
      challanId: 'ch1',
      description: 'Challan #1',
      debit: 25000,
      credit: 0,
      paymentMode: 'none',
      runningBalance: 0,
      createdByUid: 'u1',
      createdByName: 'Admin',
      createdAt: '2026-12-01T10:00:00Z',
    },
  ]);

  assert.equal(result.entries[0].id, 'l1');
  assert.equal(result.entries[0].runningBalance, 35000);
  assert.equal(result.entries[1].id, 'l2');
  assert.equal(result.entries[1].runningBalance, 23000);
  assert.equal(result.closingBalance, 23000);
});

test('formatINR formats numbers using Indian lakh/crore grouping', () => {
  assert.equal(formatINR(124500.5), '₹1,24,500.50');
  assert.equal(formatINR(-2500), '-₹2,500.00');
  assert.equal(formatChallanNumber('DKB', 42), 'DKB-0042');
});

test('buildWhatsAppChallanText includes business name, challan details, and net due', () => {
  const text = buildWhatsAppChallanText(
    {
      id: 'ch1',
      businessId: 'dalal-krishi-bhander',
      challanNo: 'DKB-0101',
      challanSeq: 101,
      despatchDate: '2026-12-05',
      otherDate: '',
      khataNote: 'Kharif',
      customerId: 'c1',
      customerName: 'Biswajit Krishi Kendra',
      customerAddress: 'Burdwan',
      customerPhone: '9876543210',
      vehicleNo: 'WB-41-K-9021',
      items: [calculateItemRow({ id: '1', name: 'Urea', bags: 20, weightPerUnit: 50, rate: 1200, rateUnit: 'quintal' })],
      totalBags: 20,
      totalWeight: 1000,
      challanAmount: 12000,
      previousBalance: 5000,
      payments: calculatePaymentSummary({
        cashAmount: 3000,
        cashNote: '',
        bankAmount: 0,
        bankNote: '',
        otherAmount: 0,
        otherNote: '',
        extraPayments: [],
      }),
      remainingBalance: 2000,
      netBalanceDue: 14000,
      freight: calculateFreight({
        enabled: false,
        showOnPrint: false,
        totalWeightKg: 1000,
        ratePerTon: 0,
        advancePaid: 0,
        driverNote: '',
      }),
      status: 'active',
      createdByUid: 'u1',
      createdByName: 'Admin',
      updatedByUid: 'u1',
      updatedByName: 'Admin',
      createdAt: '2026-12-05T10:00:00Z',
      updatedAt: '2026-12-05T10:00:00Z',
    },
    {
      businessName: 'DALAL KRISHI BHANDER',
      tagline: 'Wholesale Fertilizer, Seeds & Agri-Inputs',
      proprietorName: 'S. Dalal',
      address: 'Memari, Purba Bardhaman, WB',
      mobileNumbers: '+91 98320 00112',
      headerGreeting: 'জয় মা কালী',
      logoText: 'DKB',
      khataLabel: 'Khata / Note',
      challanPrefix: 'DKB',
      nextChallanNo: 102,
      defaultFreightRatePerTon: 1200,
    }
  );
  assert.ok(text.includes('DALAL KRISHI BHANDER'));
  assert.ok(text.includes('DKB-0101'));
  assert.ok(text.includes('₹14,000.00'));
});
