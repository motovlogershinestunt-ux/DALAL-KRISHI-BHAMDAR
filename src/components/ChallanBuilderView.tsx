import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Plus, Printer, Save, Trash2, Truck } from 'lucide-react';
import type {
  BusinessProfile,
  Challan,
  Customer,
  ExtraPaymentRow,
  Language,
  RateUnit,
} from '../types';
import {
  calculateChallanTotals,
  calculateFreight,
  calculateItemRow,
  calculateLedgerBalance,
  calculatePaymentSummary,
  formatChallanNumber,
  formatINR,
  formatWeight,
} from '../utils/calculations';
import { t } from '../utils/i18n';

interface ChallanBuilderViewProps {
  lang: Language;
  profile: BusinessProfile;
  customers: Customer[];
  editingChallan?: Challan | null;
  preselectedCustomerId?: string | null;
  actorUid: string;
  actorName: string;
  businessId: string;
  busy?: boolean;
  onSave: (challan: Challan, openPrintAfter: boolean) => Promise<void>;
  onCancel: () => void;
}

interface DraftItem {
  id: string;
  name: string;
  bags: string;
  weightPerUnit: string;
  rate: string;
  rateUnit: RateUnit;
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export const ChallanBuilderView: React.FC<ChallanBuilderViewProps> = ({
  lang,
  profile,
  customers,
  editingChallan,
  preselectedCustomerId,
  actorUid,
  actorName,
  businessId,
  busy = false,
  onSave,
  onCancel,
}) => {
  const isEditing = Boolean(editingChallan);
  const autoChallanNo = formatChallanNumber(profile.challanPrefix, profile.nextChallanNo);

  const [manualChallanNo, setManualChallanNo] = useState(isEditing);
  const [challanNo, setChallanNo] = useState(editingChallan?.challanNo || autoChallanNo);
  const [despatchDate, setDespatchDate] = useState(editingChallan?.despatchDate || todayISO());
  const [otherDate, setOtherDate] = useState(editingChallan?.otherDate || '');
  const [khataNote, setKhataNote] = useState(editingChallan?.khataNote || '');

  const initialCustomer =
    customers.find((c) => c.id === (editingChallan?.customerId || preselectedCustomerId)) || null;

  const [customerId, setCustomerId] = useState(editingChallan?.customerId || initialCustomer?.id || '');
  const [customerName, setCustomerName] = useState(
    editingChallan?.customerName || initialCustomer?.name || ''
  );
  const [customerAddress, setCustomerAddress] = useState(
    editingChallan?.customerAddress || initialCustomer?.address || ''
  );
  const [customerPhone, setCustomerPhone] = useState(
    editingChallan?.customerPhone || initialCustomer?.phone || ''
  );
  const [vehicleNo, setVehicleNo] = useState(editingChallan?.vehicleNo || '');

  const [items, setItems] = useState<DraftItem[]>(() => {
    if (editingChallan && editingChallan.items.length > 0) {
      return editingChallan.items.map((it) => ({
        id: it.id,
        name: it.name,
        bags: String(it.bags),
        weightPerUnit: String(it.weightPerUnit),
        rate: String(it.rate),
        rateUnit: it.rateUnit,
      }));
    }
    return [
      {
        id: `row_${Date.now()}`,
        name: '',
        bags: '20',
        weightPerUnit: '50',
        rate: '',
        rateUnit: 'quintal',
      },
    ];
  });

  const [previousBalance, setPreviousBalance] = useState<string>(
    editingChallan
      ? String(editingChallan.previousBalance)
      : initialCustomer
        ? String(initialCustomer.currentBalance)
        : '0'
  );
  const [cashAmount, setCashAmount] = useState<string>(
    editingChallan ? String(editingChallan.payments.cashAmount) : '0'
  );
  const [cashNote, setCashNote] = useState(editingChallan?.payments.cashNote || '');
  const [bankAmount, setBankAmount] = useState<string>(
    editingChallan ? String(editingChallan.payments.bankAmount) : '0'
  );
  const [bankNote, setBankNote] = useState(editingChallan?.payments.bankNote || '');
  const [otherAmount, setOtherAmount] = useState<string>(
    editingChallan ? String(editingChallan.payments.otherAmount) : '0'
  );
  const [otherNote, setOtherNote] = useState(editingChallan?.payments.otherNote || '');
  const [extraPayments, setExtraPayments] = useState<ExtraPaymentRow[]>(
    editingChallan?.payments.extraPayments || []
  );

  // Freight state
  const [freightEnabled, setFreightEnabled] = useState(editingChallan?.freight.enabled ?? false);
  const [freightShowOnPrint, setFreightShowOnPrint] = useState(
    editingChallan?.freight.showOnPrint ?? true
  );
  const [freightWeightManual, setFreightWeightManual] = useState(false);
  const [freightWeightOverride, setFreightWeightOverride] = useState<string>(
    editingChallan ? String(editingChallan.freight.totalWeightKg) : '0'
  );
  const [freightRatePerTon, setFreightRatePerTon] = useState<string>(
    editingChallan
      ? String(editingChallan.freight.ratePerTon)
      : String(profile.defaultFreightRatePerTon || 1200)
  );
  const [freightAdvancePaid, setFreightAdvancePaid] = useState<string>(
    editingChallan ? String(editingChallan.freight.advancePaid) : '0'
  );
  const [freightDriverNote, setFreightDriverNote] = useState(
    editingChallan?.freight.driverNote || ''
  );

  const [validationError, setValidationError] = useState('');

  // Keep auto challan number synced if not manual and not editing
  useEffect(() => {
    if (!manualChallanNo && !isEditing) {
      setChallanNo(formatChallanNumber(profile.challanPrefix, profile.nextChallanNo));
    }
  }, [manualChallanNo, isEditing, profile.challanPrefix, profile.nextChallanNo]);

  // Live computed items, totals, payments, ledger, freight
  const computedItems = useMemo(
    () =>
      items.map((row) =>
        calculateItemRow({
          id: row.id,
          name: row.name,
          bags: Number(row.bags) || 0,
          weightPerUnit: Number(row.weightPerUnit) || 0,
          rate: Number(row.rate) || 0,
          rateUnit: row.rateUnit,
        })
      ),
    [items]
  );

  const totals = useMemo(() => calculateChallanTotals(computedItems), [computedItems]);

  const paymentSummary = useMemo(
    () =>
      calculatePaymentSummary({
        cashAmount: Number(cashAmount) || 0,
        cashNote,
        bankAmount: Number(bankAmount) || 0,
        bankNote,
        otherAmount: Number(otherAmount) || 0,
        otherNote,
        extraPayments,
      }),
    [cashAmount, cashNote, bankAmount, bankNote, otherAmount, otherNote, extraPayments]
  );

  const ledgerSummary = useMemo(
    () =>
      calculateLedgerBalance({
        previousBalance: Number(previousBalance) || 0,
        totalPayments: paymentSummary.totalPayments,
        challanAmount: totals.challanAmount,
      }),
    [previousBalance, paymentSummary.totalPayments, totals.challanAmount]
  );

  const effectiveFreightWeight = freightWeightManual
    ? Number(freightWeightOverride) || 0
    : totals.totalWeight;

  const freightSummary = useMemo(
    () =>
      calculateFreight({
        enabled: freightEnabled,
        showOnPrint: freightShowOnPrint,
        totalWeightKg: effectiveFreightWeight,
        ratePerTon: Number(freightRatePerTon) || 0,
        advancePaid: Number(freightAdvancePaid) || 0,
        driverNote: freightDriverNote,
      }),
    [
      freightEnabled,
      freightShowOnPrint,
      effectiveFreightWeight,
      freightRatePerTon,
      freightAdvancePaid,
      freightDriverNote,
    ]
  );

  const handleCustomerSelect = (selectedId: string) => {
    setCustomerId(selectedId);
    const found = customers.find((c) => c.id === selectedId);
    if (found) {
      setCustomerName(found.name);
      setCustomerAddress(found.address);
      setCustomerPhone(found.phone);
      if (!isEditing) {
        setPreviousBalance(String(found.currentBalance));
      }
    }
  };

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `row_${Date.now()}_${prev.length}`,
        name: '',
        bags: '10',
        weightPerUnit: '50',
        rate: '',
        rateUnit: 'quintal',
      },
    ]);
  };

  const handleRemoveItem = (id: string) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((r) => r.id !== id));
  };

  const handleItemChange = (id: string, field: keyof DraftItem, value: string) => {
    setItems((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };

  const handleAddExtraPayment = () => {
    if (extraPayments.length >= 20) return;
    setExtraPayments((prev) => [
      ...prev,
      {
        id: `ext_${Date.now()}_${prev.length}`,
        label: 'Advance / Adjustment',
        amount: 0,
        date: todayISO(),
        note: '',
      },
    ]);
  };

  const handleExtraPaymentChange = (
    id: string,
    field: keyof ExtraPaymentRow,
    value: string | number
  ) => {
    setExtraPayments((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const handleRemoveExtraPayment = (id: string) => {
    setExtraPayments((prev) => prev.filter((row) => row.id !== id));
  };

  const handleSubmit = async (openPrintAfter: boolean) => {
    if (!challanNo.trim()) {
      setValidationError('Challan Number is required.');
      return;
    }
    if (!customerName.trim()) {
      setValidationError('Please select a customer or enter Customer Name.');
      return;
    }
    const validItems = computedItems.filter((it) => it.name.trim().length > 0);
    if (validItems.length === 0) {
      setValidationError('Add at least one item with an Item Name.');
      return;
    }
    const invalidRow = validItems.find((it) => it.bags <= 0 || it.weightPerUnit <= 0);
    if (invalidRow) {
      setValidationError(`Enter valid Bags and Weight (Kg) for "${invalidRow.name}".`);
      return;
    }

    setValidationError('');
    const nowIso = new Date().toISOString();
    const finalTotals = calculateChallanTotals(validItems);
    const finalLedger = calculateLedgerBalance({
      previousBalance: Number(previousBalance) || 0,
      totalPayments: paymentSummary.totalPayments,
      challanAmount: finalTotals.challanAmount,
    });

    const challanObj: Challan = {
      id: editingChallan?.id || `ch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      businessId,
      challanNo: challanNo.trim(),
      challanSeq: editingChallan?.challanSeq ?? profile.nextChallanNo,
      despatchDate: despatchDate || todayISO(),
      otherDate: otherDate.trim(),
      khataNote: khataNote.trim(),
      customerId: customerId || '',
      customerName: customerName.trim(),
      customerAddress: customerAddress.trim(),
      customerPhone: customerPhone.trim(),
      vehicleNo: vehicleNo.trim().toUpperCase(),
      items: validItems,
      totalBags: finalTotals.totalBags,
      totalWeight: finalTotals.totalWeight,
      challanAmount: finalTotals.challanAmount,
      previousBalance: Number(previousBalance) || 0,
      payments: paymentSummary,
      remainingBalance: finalLedger.remainingBalance,
      netBalanceDue: finalLedger.netBalanceDue,
      freight: freightSummary,
      status: editingChallan?.status || 'active',
      createdByUid: editingChallan?.createdByUid || actorUid,
      createdByName: editingChallan?.createdByName || actorName,
      updatedByUid: actorUid,
      updatedByName: actorName,
      createdAt: editingChallan?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    await onSave(challanObj, openPrintAfter);
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Back to Challans"
            className="p-2 text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              {isEditing ? `Edit Challan ${editingChallan?.challanNo}` : t(lang, 'newChallan')}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {profile.businessName} · Auto-calculating weights, ledger balances &amp; optional freight
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
          >
            {t(lang, 'cancel')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleSubmit(false)}
            className="px-4 py-2 text-sm font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{isEditing ? t(lang, 'updateChallan') : t(lang, 'saveChallan')}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleSubmit(true)}
            className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Printer className="w-4 h-4" />
            <span>Save &amp; Print A4 PDF</span>
          </button>
        </div>
      </div>

      {validationError && (
        <div role="alert" className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 font-medium">
          {validationError}
        </div>
      )}

      {/* Section 1: Challan Metadata & Customer Party Details */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 className="font-display text-base font-bold text-slate-900">
            1. Challan &amp; Party Details
          </h2>
          {!isEditing && (
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={manualChallanNo}
                onChange={(e) => setManualChallanNo(e.target.checked)}
                className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>Manual Challan No.</span>
            </label>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="ch-no" className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t(lang, 'challanNo')} *
            </label>
            <input
              id="ch-no"
              type="text"
              value={challanNo}
              readOnly={!manualChallanNo && !isEditing}
              onChange={(e) => setChallanNo(e.target.value)}
              className={`w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 ${
                !manualChallanNo && !isEditing ? 'bg-slate-50 text-slate-700' : 'bg-white'
              }`}
            />
          </div>

          <div>
            <label htmlFor="ch-despatch-date" className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t(lang, 'despatchDate')} *
            </label>
            <input
              id="ch-despatch-date"
              type="date"
              value={despatchDate}
              onChange={(e) => setDespatchDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label htmlFor="ch-other-date" className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t(lang, 'otherDate')}
            </label>
            <input
              id="ch-other-date"
              type="date"
              value={otherDate}
              onChange={(e) => setOtherDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label htmlFor="ch-khata-note" className="block text-xs font-semibold text-slate-700 mb-1.5">
              {profile.khataLabel || t(lang, 'khataNote')}
            </label>
            <input
              id="ch-khata-note"
              type="text"
              value={khataNote}
              onChange={(e) => setKhataNote(e.target.value)}
              placeholder="e.g., Rabi Khata #15"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
          <div>
            <label htmlFor="ch-customer-select" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Select Saved Customer (Auto-pulls Khata)
            </label>
            <select
              id="ch-customer-select"
              value={customerId}
              onChange={(e) => handleCustomerSelect(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="">-- Walk-in / Manual Customer --</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({formatINR(c.currentBalance)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ch-customer-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t(lang, 'customerName')} *
            </label>
            <input
              id="ch-customer-name"
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Party / Shop Name"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label htmlFor="ch-customer-phone" className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t(lang, 'contactNo')}
            </label>
            <input
              id="ch-customer-phone"
              type="text"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="10-digit mobile for WhatsApp"
              className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label htmlFor="ch-vehicle" className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t(lang, 'vehicleNo')}
            </label>
            <input
              id="ch-vehicle"
              type="text"
              value={vehicleNo}
              onChange={(e) => setVehicleNo(e.target.value)}
              placeholder="e.g., WB-41-K-9021"
              className="w-full px-3 py-2 text-sm font-mono-num uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-4">
            <label htmlFor="ch-customer-address" className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t(lang, 'address')}
            </label>
            <input
              id="ch-customer-address"
              type="text"
              value={customerAddress}
              onChange={(e) => setCustomerAddress(e.target.value)}
              placeholder="Village / Town / Market Address"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
        </div>
      </section>

      {/* Section 2: Dynamic Item Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 className="font-display text-base font-bold text-slate-900">
            2. Item &amp; Weight Calculation Table
          </h2>
          <button
            type="button"
            onClick={handleAddItem}
            className="px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t(lang, 'addItemRow')}</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-3 w-10">#</th>
                <th className="py-2.5 px-3">{t(lang, 'itemName')}</th>
                <th className="py-2.5 px-3 w-24 text-right">{t(lang, 'bagsUnits')}</th>
                <th className="py-2.5 px-3 w-28 text-right">{t(lang, 'weightPerUnit')}</th>
                <th className="py-2.5 px-3 w-32 text-right">{t(lang, 'totalWeight')}</th>
                <th className="py-2.5 px-3 w-40">{t(lang, 'rateUnit')}</th>
                <th className="py-2.5 px-3 w-28 text-right">{t(lang, 'rate')}</th>
                <th className="py-2.5 px-3 w-36 text-right">{t(lang, 'amount')}</th>
                <th className="py-2.5 px-3 w-12"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {items.map((row, idx) => {
                const calc = computedItems[idx];
                return (
                  <tr key={row.id} className="align-middle">
                    <td className="py-2.5 px-3 font-mono-num text-xs text-slate-500">{idx + 1}</td>
                    <td className="py-2.5 px-3">
                      <input
                        type="text"
                        aria-label={`Item name row ${idx + 1}`}
                        value={row.name}
                        onChange={(e) => handleItemChange(row.id, 'name', e.target.value)}
                        placeholder="e.g., IFFCO DAP 50 Kg"
                        className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        aria-label={`Bags quantity row ${idx + 1}`}
                        value={row.bags}
                        onChange={(e) => handleItemChange(row.id, 'bags', e.target.value)}
                        className="w-full px-2.5 py-1.5 text-sm text-right font-mono-num border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        aria-label={`Weight per unit kg row ${idx + 1}`}
                        value={row.weightPerUnit}
                        onChange={(e) => handleItemChange(row.id, 'weightPerUnit', e.target.value)}
                        className="w-full px-2.5 py-1.5 text-sm text-right font-mono-num border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-medium text-slate-800 bg-slate-50/70">
                      {calc.totalWeight.toLocaleString('en-IN')} Kg
                    </td>
                    <td className="py-2.5 px-3">
                      <select
                        aria-label={`Rate unit row ${idx + 1}`}
                        value={row.rateUnit}
                        onChange={(e) => handleItemChange(row.id, 'rateUnit', e.target.value as RateUnit)}
                        className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      >
                        <option value="quintal">Quintal (100 Kg)</option>
                        <option value="kg">Per Kg</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        aria-label={`Rate row ${idx + 1}`}
                        value={row.rate}
                        onChange={(e) => handleItemChange(row.id, 'rate', e.target.value)}
                        placeholder="0.00"
                        className="w-full px-2.5 py-1.5 text-sm text-right font-mono-num border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-slate-900 bg-slate-50/70">
                      {formatINR(calc.amount)}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <button
                        type="button"
                        disabled={items.length <= 1}
                        onClick={() => handleRemoveItem(row.id)}
                        aria-label={`Remove item row ${idx + 1}`}
                        className="p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-30 rounded"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-900 text-sm">
                <td colSpan={2} className="py-3 px-3 text-right">
                  {t(lang, 'total')}
                </td>
                <td className="py-3 px-3 text-right font-mono-num">{totals.totalBags}</td>
                <td className="py-3 px-3"></td>
                <td className="py-3 px-3 text-right font-mono-num">{formatWeight(totals.totalWeight)}</td>
                <td colSpan={2} className="py-3 px-3 text-right text-xs text-slate-500 font-normal">
                  Current Challan Bill
                </td>
                <td className="py-3 px-3 text-right font-mono-num text-base font-bold text-emerald-800">
                  {formatINR(totals.challanAmount)}
                </td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Section 3: Account Ledger & Multi-Mode Payment Tracking */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="font-display text-base font-bold text-slate-900">
              3. Multi-Mode Payments &amp; Adjustments
            </h2>
            <button
              type="button"
              onClick={handleAddExtraPayment}
              className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Custom Row</span>
            </button>
          </div>

          <div className="space-y-3">
            {/* Previous Balance */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center pb-3 border-b border-slate-100">
              <label htmlFor="ch-prev-bal" className="sm:col-span-5 text-xs font-semibold text-slate-700">
                {t(lang, 'previousBalance')} (Auto-pulled / Editable)
              </label>
              <div className="sm:col-span-7">
                <input
                  id="ch-prev-bal"
                  type="number"
                  step="any"
                  value={previousBalance}
                  onChange={(e) => setPreviousBalance(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-right font-mono-num font-semibold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            {/* Cash */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
              <label htmlFor="pay-cash" className="sm:col-span-4 text-xs font-semibold text-slate-700">
                {t(lang, 'cashPayment')}
              </label>
              <input
                id="pay-cash"
                type="number"
                min="0"
                step="any"
                value={cashAmount}
                onChange={(e) => setCashAmount(e.target.value)}
                className="sm:col-span-3 px-3 py-2 text-sm text-right font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <input
                type="text"
                aria-label="Cash payment note"
                value={cashNote}
                onChange={(e) => setCashNote(e.target.value)}
                placeholder={t(lang, 'noteRef')}
                className="sm:col-span-5 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            {/* Bank / UPI */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
              <label htmlFor="pay-bank" className="sm:col-span-4 text-xs font-semibold text-slate-700">
                {t(lang, 'bankUpiPayment')}
              </label>
              <input
                id="pay-bank"
                type="number"
                min="0"
                step="any"
                value={bankAmount}
                onChange={(e) => setBankAmount(e.target.value)}
                className="sm:col-span-3 px-3 py-2 text-sm text-right font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <input
                type="text"
                aria-label="Bank or UPI payment note"
                value={bankNote}
                onChange={(e) => setBankNote(e.target.value)}
                placeholder="UPI / NEFT Ref & Date"
                className="sm:col-span-5 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            {/* Other / Advance */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
              <label htmlFor="pay-other" className="sm:col-span-4 text-xs font-semibold text-slate-700">
                {t(lang, 'otherPayment')}
              </label>
              <input
                id="pay-other"
                type="number"
                step="any"
                value={otherAmount}
                onChange={(e) => setOtherAmount(e.target.value)}
                className="sm:col-span-3 px-3 py-2 text-sm text-right font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <input
                type="text"
                aria-label="Other payment note"
                value={otherNote}
                onChange={(e) => setOtherNote(e.target.value)}
                placeholder="Advance / Return / Discount"
                className="sm:col-span-5 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            {/* Extra Dynamic Payment / Adjustment Rows */}
            {extraPayments.map((ext, i) => (
              <div
                key={ext.id}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center pt-2 border-t border-slate-100"
              >
                <input
                  type="text"
                  aria-label={`Extra payment label ${i + 1}`}
                  value={ext.label}
                  onChange={(e) => handleExtraPaymentChange(ext.id, 'label', e.target.value)}
                  placeholder="Label"
                  className="sm:col-span-4 px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-lg"
                />
                <input
                  type="number"
                  step="any"
                  aria-label={`Extra payment amount ${i + 1}`}
                  value={ext.amount}
                  onChange={(e) =>
                    handleExtraPaymentChange(ext.id, 'amount', Number(e.target.value) || 0)
                  }
                  className="sm:col-span-3 px-2.5 py-1.5 text-sm text-right font-mono-num border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  aria-label={`Extra payment note ${i + 1}`}
                  value={ext.note}
                  onChange={(e) => handleExtraPaymentChange(ext.id, 'note', e.target.value)}
                  placeholder="Date / Note"
                  className="sm:col-span-4 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
                <div className="sm:col-span-1 text-right">
                  <button
                    type="button"
                    onClick={() => handleRemoveExtraPayment(ext.id)}
                    aria-label={`Remove extra payment row ${i + 1}`}
                    className="p-1.5 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Live Account Reconciliation Box */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900 border-b border-slate-200 pb-3">
            Account Balance Summary
          </h2>
          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <dt>{t(lang, 'previousBalance')}</dt>
              <dd className="font-mono-num font-medium text-slate-900">
                {formatINR(Number(previousBalance) || 0)}
              </dd>
            </div>
            <div className="flex justify-between text-emerald-700">
              <dt>Less: {t(lang, 'totalPayments')}</dt>
              <dd className="font-mono-num font-semibold">
                -{formatINR(paymentSummary.totalPayments)}
              </dd>
            </div>
            <div className="flex justify-between text-slate-800 pt-2 border-t border-slate-200 font-medium">
              <dt>{t(lang, 'remainingBalance')}</dt>
              <dd className="font-mono-num">{formatINR(ledgerSummary.remainingBalance)}</dd>
            </div>
            <div className="flex justify-between text-slate-800">
              <dt>Add: {t(lang, 'currentChallanAmount')}</dt>
              <dd className="font-mono-num font-medium">+{formatINR(totals.challanAmount)}</dd>
            </div>
            <div className="flex justify-between text-base font-bold text-slate-900 pt-3 border-t-2 border-slate-900">
              <dt>{t(lang, 'netBalanceDue')}</dt>
              <dd className="font-mono-num text-emerald-800">
                {formatINR(ledgerSummary.netBalanceDue)}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Section 4: Optional Truck Carrying / Freight Calculator */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <Truck className="w-5 h-5 text-emerald-700" />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                4. {t(lang, 'truckFreightCalc')}
              </h2>
              <p className="text-xs text-slate-500">
                Optional per-ton lorry carrying calculation — print on challan or save for internal office record.
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={freightEnabled}
              onChange={(e) => setFreightEnabled(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            />
            <span>{t(lang, 'enableFreight')}</span>
          </label>
        </div>

        {freightEnabled && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFreightShowOnPrint(true)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                  freightShowOnPrint
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : 'bg-white border-slate-300 text-slate-600'
                }`}
              >
                {t(lang, 'includeFreightOnPrint')}
              </button>
              <button
                type="button"
                onClick={() => setFreightShowOnPrint(false)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                  !freightShowOnPrint
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-white border-slate-300 text-slate-600'
                }`}
              >
                {t(lang, 'internalOfficeOnly')}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="fr-wt" className="text-xs font-semibold text-slate-700">
                    Total Weight (Kg)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setFreightWeightManual((v) => !v);
                      setFreightWeightOverride(String(totals.totalWeight));
                    }}
                    className="text-[11px] font-medium text-emerald-700 hover:underline"
                  >
                    {freightWeightManual ? 'Sync Auto' : 'Manual'}
                  </button>
                </div>
                <input
                  id="fr-wt"
                  type="number"
                  min="0"
                  step="any"
                  readOnly={!freightWeightManual}
                  value={freightWeightManual ? freightWeightOverride : totals.totalWeight}
                  onChange={(e) => setFreightWeightOverride(e.target.value)}
                  className={`w-full px-3 py-2 text-sm text-right font-mono-num border border-slate-300 rounded-lg ${
                    !freightWeightManual ? 'bg-slate-50 text-slate-700' : 'bg-white'
                  }`}
                />
              </div>

              <div>
                <label htmlFor="fr-rate" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t(lang, 'ratePerTon')}
                </label>
                <input
                  id="fr-rate"
                  type="number"
                  min="0"
                  step="any"
                  value={freightRatePerTon}
                  onChange={(e) => setFreightRatePerTon(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-right font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700 mb-1.5">{t(lang, 'totalCarrying')}</p>
                <div className="px-3 py-2 text-sm text-right font-mono-num font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg">
                  {formatINR(freightSummary.totalCarrying)}
                </div>
              </div>

              <div>
                <label htmlFor="fr-adv" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t(lang, 'lessAdvancePaid')}
                </label>
                <input
                  id="fr-adv"
                  type="number"
                  min="0"
                  step="any"
                  value={freightAdvancePaid}
                  onChange={(e) => setFreightAdvancePaid(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-right font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700 mb-1.5">
                  {t(lang, 'netPayableDriver')}
                </p>
                <div className="px-3 py-2 text-sm text-right font-mono-num font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                  {formatINR(freightSummary.netPayable)}
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="fr-note" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Driver / Transporter Note
              </label>
              <input
                id="fr-note"
                type="text"
                value={freightDriverNote}
                onChange={(e) => setFreightDriverNote(e.target.value)}
                placeholder="Driver name, phone, or transport agency note"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
