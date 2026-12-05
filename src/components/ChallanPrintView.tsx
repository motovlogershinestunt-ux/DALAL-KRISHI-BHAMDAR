import React, { useRef, useState } from 'react';
import { Check, Copy, Download, MessageCircle, Printer, X } from 'lucide-react';
import { getFontEmbedCSS, toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import type { BusinessProfile, Challan, Language } from '../types';
import {
  buildWhatsAppChallanText,
  buildWhatsAppUrl,
  formatINR,
  formatWeight,
} from '../utils/calculations';
import { t } from '../utils/i18n';

let cachedFontEmbedCss: string | null = null;

async function resolveSafeFontEmbedCss(node: HTMLElement): Promise<string | null> {
  if (cachedFontEmbedCss !== null) return cachedFontEmbedCss;

  // Check if any stylesheet is cross-origin opaque (e.g., browser extensions)
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      void sheet.cssRules;
    } catch {
      return null;
    }
  }

  try {
    const css = await Promise.race<string | null>([
      getFontEmbedCSS(node, { cacheBust: false }),
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 2500)),
    ]);
    if (css) {
      cachedFontEmbedCss = css;
      return css;
    }
    return null;
  } catch {
    return null;
  }
}

interface ChallanPrintViewProps {
  challan: Challan;
  profile: BusinessProfile;
  lang: Language;
  onToggleLang: () => void;
  onClose: () => void;
}

export const ChallanPrintView: React.FC<ChallanPrintViewProps> = ({
  challan,
  profile,
  lang,
  onToggleLang,
  onClose,
}) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showFreightOverride, setShowFreightOverride] = useState<boolean>(
    challan.freight.enabled && challan.freight.showOnPrint
  );

  const shareText = buildWhatsAppChallanText(challan, profile);
  const waUrl = buildWhatsAppUrl(challan.customerPhone, shareText);

  const handleDownloadPdf = async () => {
    if (!sheetRef.current || exporting) return;
    setExporting(true);
    try {
      const fontEmbedCSS = await resolveSafeFontEmbedCss(sheetRef.current);
      const dataUrl = await toPng(sheetRef.current, {
        cacheBust: false,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        ...(fontEmbedCSS ? { fontEmbedCSS } : { skipFonts: true }),
      });
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      pdf.addImage(dataUrl, 'PNG', 0, 0, pageWidth, pageHeight, undefined, 'FAST');
      pdf.save(`${challan.challanNo.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
    } catch (err) {
      console.error('PDF export failed:', err);
      window.print();
    } finally {
      setExporting(false);
    }
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/65 overflow-y-auto flex flex-col items-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Portrait A4 Print Preview for Challan ${challan.challanNo}`}
    >
      {/* Top Action Toolbar (Hidden on Print) */}
      <div className="no-print w-full max-w-[210mm] bg-white border border-slate-200 rounded-xl px-4 py-3 mb-4 space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono-num text-sm font-bold text-slate-900">
              {challan.challanNo}
            </span>
            <span className="text-xs text-slate-500">Portrait A4 (210 × 297 mm)</span>
            {challan.freight.enabled && (
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showFreightOverride}
                  onChange={(e) => setShowFreightOverride(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-700"
                />
                <span>Include Freight</span>
              </label>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Print Preview"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleLang}
              className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0"
            >
              {lang === 'en' ? 'বাংলা প্রিন্ট' : 'English Print'}
            </button>

            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>{t(lang, 'shareWhatsApp')}</span>
            </a>

            <button
              type="button"
              onClick={handleCopyText}
              className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : t(lang, 'copySummary')}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exporting}
              onClick={handleDownloadPdf}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exporting ? 'Generating PDF...' : t(lang, 'downloadPdf')}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t(lang, 'printDirect')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Strict Vertical Portrait A4 Sheet Container */}
      <div className="w-full overflow-x-auto flex justify-center pb-6">
        <div
          ref={sheetRef}
          id="challan-a4-sheet"
          data-testid="challan-a4-sheet"
          className="print-only-sheet bg-white shadow-lg border border-slate-300 flex flex-col justify-between shrink-0"
          style={{
            width: '210mm',
            minHeight: '297mm',
            padding: '11mm 12mm',
            color: '#0f172a',
            backgroundColor: '#ffffff',
          }}
        >
          <div className="space-y-4">
            {/* Business Header */}
            <header className="border-b-2 border-[#0f172a] pb-3 text-center space-y-1">
              {profile.headerGreeting && (
                <p className="text-[11px] font-semibold tracking-wide text-[#065f46]">
                  {profile.headerGreeting}
                </p>
              )}
              <div className="flex items-center justify-center gap-3">
                {profile.logoText && (
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-md border-2 border-[#0f172a] font-display text-xs font-extrabold tracking-tight text-[#0f172a]">
                    {profile.logoText}
                  </span>
                )}
                <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0f172a] uppercase">
                  {profile.businessName}
                </h1>
              </div>
              {profile.tagline && (
                <p className="text-xs font-medium text-[#334155]">{profile.tagline}</p>
              )}
              <p className="text-xs text-[#334155]">{profile.address}</p>
              <p className="text-xs font-semibold text-[#0f172a]">
                {profile.proprietorName ? `Prop: ${profile.proprietorName}` : ''}
                {profile.proprietorName && profile.mobileNumbers ? ' · ' : ''}
                {profile.mobileNumbers ? `Mob: ${profile.mobileNumbers}` : ''}
              </p>
              <div className="pt-1.5">
                <span className="inline-block border border-[#0f172a] px-3 py-0.5 text-[11px] font-bold tracking-wider uppercase">
                  {t(lang, 'challanReceiptTitle')}
                </span>
              </div>
            </header>

            {/* Party & Challan Metadata Grid */}
            <div className="grid grid-cols-12 border border-[#cbd5e1] text-xs">
              <div className="col-span-7 p-3 border-r border-[#cbd5e1] space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#475569]">
                  {t(lang, 'customerName')}
                </p>
                <p className="text-sm font-bold text-[#0f172a]">{challan.customerName}</p>
                {challan.customerAddress && (
                  <p className="text-xs text-[#334155]">
                    {t(lang, 'address')}: {challan.customerAddress}
                  </p>
                )}
                {challan.customerPhone && (
                  <p className="text-xs font-mono-num text-[#334155]">
                    {t(lang, 'contactNo')}: {challan.customerPhone}
                  </p>
                )}
              </div>

              <div className="col-span-5 p-3 space-y-1.5">
                <div className="flex justify-between gap-2">
                  <span className="text-[#475569] font-medium">{t(lang, 'challanNo')}:</span>
                  <span className="font-mono-num font-bold text-[#0f172a]">{challan.challanNo}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#475569] font-medium">{t(lang, 'despatchDate')}:</span>
                  <span className="font-mono-num font-semibold text-[#0f172a]">{challan.despatchDate}</span>
                </div>
                {challan.otherDate && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#475569] font-medium">{t(lang, 'otherDate')}:</span>
                    <span className="font-mono-num text-[#0f172a]">{challan.otherDate}</span>
                  </div>
                )}
                {challan.vehicleNo && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#475569] font-medium">{t(lang, 'vehicleNo')}:</span>
                    <span className="font-mono-num font-semibold text-[#0f172a]">{challan.vehicleNo}</span>
                  </div>
                )}
                {challan.khataNote && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#475569] font-medium">
                      {profile.khataLabel || t(lang, 'khataNote')}:
                    </span>
                    <span className="font-medium text-[#0f172a] text-right">{challan.khataNote}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Item Table */}
            <table className="w-full border-collapse border border-[#94a3b8] text-xs">
              <thead>
                <tr className="bg-[#f1f5f9] text-[#0f172a] font-bold">
                  <th className="border border-[#94a3b8] py-2 px-2 text-center w-8">
                    {t(lang, 'slNo')}
                  </th>
                  <th className="border border-[#94a3b8] py-2 px-2.5 text-left">
                    {t(lang, 'itemName')}
                  </th>
                  <th className="border border-[#94a3b8] py-2 px-2 text-right w-16">
                    {t(lang, 'bagsUnits')}
                  </th>
                  <th className="border border-[#94a3b8] py-2 px-2 text-right w-20">
                    {t(lang, 'weightPerUnit')}
                  </th>
                  <th className="border border-[#94a3b8] py-2 px-2 text-right w-24">
                    {t(lang, 'totalWeight')}
                  </th>
                  <th className="border border-[#94a3b8] py-2 px-2 text-right w-28">
                    {t(lang, 'rate')}
                  </th>
                  <th className="border border-[#94a3b8] py-2 px-2.5 text-right w-28">
                    {t(lang, 'amount')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {challan.items.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="border border-[#cbd5e1] py-2 px-2 text-center font-mono-num">
                      {idx + 1}
                    </td>
                    <td className="border border-[#cbd5e1] py-2 px-2.5 font-medium text-[#0f172a]">
                      {item.name}
                    </td>
                    <td className="border border-[#cbd5e1] py-2 px-2 text-right font-mono-num">
                      {item.bags}
                    </td>
                    <td className="border border-[#cbd5e1] py-2 px-2 text-right font-mono-num">
                      {item.weightPerUnit} Kg
                    </td>
                    <td className="border border-[#cbd5e1] py-2 px-2 text-right font-mono-num font-medium">
                      {formatWeight(item.totalWeight)}
                    </td>
                    <td className="border border-[#cbd5e1] py-2 px-2 text-right font-mono-num">
                      ₹{item.rate.toLocaleString('en-IN')}/{item.rateUnit === 'kg' ? 'Kg' : 'Qtl'}
                    </td>
                    <td className="border border-[#cbd5e1] py-2 px-2.5 text-right font-mono-num font-semibold">
                      {formatINR(item.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#f8fafc] font-bold text-[#0f172a]">
                  <td colSpan={2} className="border border-[#94a3b8] py-2 px-2.5 text-right">
                    {t(lang, 'total')}
                  </td>
                  <td className="border border-[#94a3b8] py-2 px-2 text-right font-mono-num">
                    {challan.totalBags}
                  </td>
                  <td className="border border-[#94a3b8] py-2 px-2"></td>
                  <td className="border border-[#94a3b8] py-2 px-2 text-right font-mono-num">
                    {formatWeight(challan.totalWeight)}
                  </td>
                  <td className="border border-[#94a3b8] py-2 px-2 text-right text-[11px]">
                    Bill Total
                  </td>
                  <td className="border border-[#94a3b8] py-2 px-2.5 text-right font-mono-num text-sm">
                    {formatINR(challan.challanAmount)}
                  </td>
                </tr>
              </tfoot>
            </table>

            {/* Payment Breakdown & Account Ledger Reconciliation */}
            <div className="grid grid-cols-12 gap-4 items-start pt-1">
              {/* Left: Payment Breakdown */}
              <div className="col-span-6 border border-[#cbd5e1] p-3 text-xs space-y-2">
                <p className="font-bold text-[#0f172a] border-b border-[#e2e8f0] pb-1">
                  {t(lang, 'paymentsReceived')}
                </p>
                <div className="space-y-1.5">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#334155]">
                      {t(lang, 'cashPayment')}
                      {challan.payments.cashNote ? ` (${challan.payments.cashNote})` : ''}
                    </span>
                    <span className="font-mono-num font-medium shrink-0">
                      {formatINR(challan.payments.cashAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#334155]">
                      {t(lang, 'bankUpiPayment')}
                      {challan.payments.bankNote ? ` (${challan.payments.bankNote})` : ''}
                    </span>
                    <span className="font-mono-num font-medium shrink-0">
                      {formatINR(challan.payments.bankAmount)}
                    </span>
                  </div>
                  {(challan.payments.otherAmount !== 0 || challan.payments.otherNote) && (
                    <div className="flex justify-between gap-2">
                      <span className="text-[#334155]">
                        {t(lang, 'otherPayment')}
                        {challan.payments.otherNote ? ` (${challan.payments.otherNote})` : ''}
                      </span>
                      <span className="font-mono-num font-medium shrink-0">
                        {formatINR(challan.payments.otherAmount)}
                      </span>
                    </div>
                  )}
                  {challan.payments.extraPayments.map((ext) => (
                    <div key={ext.id} className="flex justify-between gap-2">
                      <span className="text-[#334155]">
                        {ext.label}
                        {ext.note ? ` (${ext.note})` : ''}
                      </span>
                      <span className="font-mono-num font-medium shrink-0">
                        {formatINR(ext.amount)}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between gap-2 pt-1.5 border-t border-[#cbd5e1] font-bold text-[#0f172a]">
                    <span>{t(lang, 'totalPayments')}</span>
                    <span className="font-mono-num">{formatINR(challan.payments.totalPayments)}</span>
                  </div>
                </div>
              </div>

              {/* Right: Account Balance Statement */}
              <div className="col-span-6 border border-[#0f172a] p-3 text-xs space-y-1.5">
                <p className="font-bold text-[#0f172a] border-b border-[#cbd5e1] pb-1">
                  Khata / Account Balance Summary
                </p>
                <div className="flex justify-between">
                  <span className="text-[#334155]">{t(lang, 'previousBalance')}</span>
                  <span className="font-mono-num font-medium">
                    {formatINR(challan.previousBalance)}
                  </span>
                </div>
                <div className="flex justify-between text-[#065f46]">
                  <span>Less: {t(lang, 'totalPayments')}</span>
                  <span className="font-mono-num font-medium">
                    -{formatINR(challan.payments.totalPayments)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#e2e8f0] pt-1 font-medium">
                  <span>{t(lang, 'remainingBalance')}</span>
                  <span className="font-mono-num">{formatINR(challan.remainingBalance)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Add: {t(lang, 'currentChallanAmount')}</span>
                  <span className="font-mono-num font-medium">
                    +{formatINR(challan.challanAmount)}
                  </span>
                </div>
                <div className="flex justify-between border-t-2 border-[#0f172a] pt-1.5 text-sm font-extrabold text-[#0f172a]">
                  <span>{t(lang, 'netBalanceDue')}</span>
                  <span className="font-mono-num">{formatINR(challan.netBalanceDue)}</span>
                </div>
              </div>
            </div>

            {/* Optional Truck Freight Section (Only if Enabled & Shown on Print) */}
            {challan.freight.enabled && showFreightOverride && (
              <div className="border border-[#cbd5e1] bg-[#f8fafc] p-3 text-xs space-y-2">
                <div className="flex justify-between items-center border-b border-[#cbd5e1] pb-1">
                  <span className="font-bold text-[#0f172a]">{t(lang, 'truckFreightCalc')}</span>
                  {challan.freight.driverNote && (
                    <span className="text-[#475569]">{challan.freight.driverNote}</span>
                  )}
                </div>
                <div className="grid grid-cols-5 gap-2 text-center">
                  <div>
                    <p className="text-[10px] text-[#475569]">Total Weight</p>
                    <p className="font-mono-num font-semibold">
                      {formatWeight(challan.freight.totalWeightKg)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#475569]">Rate / Ton</p>
                    <p className="font-mono-num font-semibold">
                      {formatINR(challan.freight.ratePerTon)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#475569]">{t(lang, 'totalCarrying')}</p>
                    <p className="font-mono-num font-semibold">
                      {formatINR(challan.freight.totalCarrying)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#475569]">{t(lang, 'lessAdvancePaid')}</p>
                    <p className="font-mono-num font-semibold">
                      -{formatINR(challan.freight.advancePaid)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#065f46] font-bold">Net Payable</p>
                    <p className="font-mono-num font-bold text-[#065f46]">
                      {formatINR(challan.freight.netPayable)}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Clean Footer: Business Proprietor / Authorized Signatory ONLY (No Receiver or Driver Lines) */}
          <footer className="pt-10 mt-6 border-t border-[#e2e8f0] flex items-end justify-between text-xs">
            <div className="text-[10px] text-[#64748b] space-y-0.5">
              <p>Prepared by: {challan.createdByName}</p>
              <p>E. &amp; O. E. · Computer Generated Challan Statement</p>
            </div>

            <div className="text-right min-w-[210px]">
              <p className="text-xs font-bold text-[#0f172a]">
                {t(lang, 'proprietorSign')} {profile.businessName}
              </p>
              <div className="h-12 border-b border-[#0f172a] mt-2 mb-1.5" />
              <p className="text-[11px] font-semibold text-[#334155]">
                {profile.proprietorName
                  ? `${profile.proprietorName} · ${t(lang, 'authorizedSignatory')}`
                  : t(lang, 'authorizedSignatory')}
              </p>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
};
