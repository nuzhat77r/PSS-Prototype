import React, { useState } from 'react';
import { CURRENCY_CONFIG } from '../utils/routePricing';
import '../services/pricing'; // loads Pricing's exchange rates into CURRENCY_CONFIG
import { X, Info, DollarSign, ChevronDown, Calendar, CreditCard, MapPin, CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react';

const parseMoney = (val) => {
    if (val === null || val === undefined || val === '') return 0;
    const num = Number(String(val).replace(/,/g, ''));
    return Number.isNaN(num) ? 0 : num;
};

const formatAmount = (num) => (Number(num) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const IssueModal = ({ isOpen, onClose, pnrRef, totalAmount, currency, breakdown, subtotals, onIssueSuccess }) => {
    if (!isOpen) return null;

    // totalPayable is derived directly from the booking record (totalAmount prop) —
    // every figure in this modal traces back to this single number, never a hardcoded one.
    const totalPayable = parseMoney(totalAmount);

    const [form, setForm] = useState({
        pointOfSale: 'DAC-07 Baridhara',
        currency: currency === 'USD' ? 'USD' : 'Taka',
        rate: '1.000000',
        transactionDate: new Date().toISOString().slice(0, 16).replace('T', ' '),
        heading: `Cash-in transaction for PNR ${pnrRef}`,
        formOfPayment: '',
        referenceNo: '',
        amount: formatAmount(totalPayable),
    });
    const [touched, setTouched] = useState(false);

    const amountNum = parseMoney(form.amount);
    const balance = Math.round((totalPayable - amountNum) * 100) / 100;
    const currencyLabel = currency || 'BDT';

    const handleAction = () => {
        setTouched(true);
        if (!form.formOfPayment) return;
        const payload = {
            ...form,
            pnrRef,
            totalPayable: formatAmount(totalPayable),
        };
        if (onIssueSuccess) onIssueSuccess(payload);
        onClose();
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl overflow-hidden border border-slate-200 flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="bg-blue-600 px-6 py-4 flex items-center justify-between text-white">
                    <div className="flex items-center gap-3">
                        <div className="bg-white/20 p-2 rounded-lg">
                            <DollarSign size={20} />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold tracking-tight leading-tight">Issue Ticket &amp; Cash-in</h2>
                            <div className="text-xs text-blue-100 font-medium">PNR {pnrRef}</div>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-white/10 rounded-full transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-6">
                    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
                        {/* Payment Details */}
                        <div className="lg:col-span-3 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                            <div className="flex items-center gap-2 px-5 py-3 bg-slate-50 border-b border-slate-200 text-slate-700 font-bold text-sm">
                                <CreditCard size={16} className="text-blue-600" />
                                Payment Details
                            </div>
                            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <Field label="Point of sale" icon={<MapPin size={12} />}>
                                    <div className="relative">
                                        <select
                                            className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 appearance-none pr-8"
                                            value={form.pointOfSale}
                                            onChange={(e) => setForm({ ...form, pointOfSale: e.target.value })}
                                        >
                                            <option>DAC-07 Baridhara</option>
                                            <option>DAC-01 Head Office</option>
                                        </select>
                                        <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                    </div>
                                </Field>

                                <div className="grid grid-cols-2 gap-2">
                                    <Field label="Currency">
                                        <div className="relative">
                                            <select
                                                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 appearance-none pr-8"
                                                value={form.currency}
                                                onChange={(e) => {
                                                    const nextCurrency = e.target.value;
                                                    let nextRate = '1.000000';
                                                    let nextAmount = form.amount;
                                                    const numericAmount = parseMoney(form.amount);
                                                    // Pricing's exchange rate (BDT per 1 USD); without it the amount isn't converted.
                                                    const usd = CURRENCY_CONFIG.USD?.rate;
                                                    if (usd && form.currency === 'Taka' && nextCurrency === 'USD') {
                                                        nextAmount = (numericAmount / usd).toFixed(2);
                                                        nextRate = (1 / usd).toFixed(6);
                                                    } else if (usd && form.currency === 'USD' && nextCurrency === 'Taka') {
                                                        nextAmount = (numericAmount * usd).toFixed(2);
                                                        nextRate = usd.toFixed(6);
                                                    } else if (!usd && form.currency !== nextCurrency) {
                                                        window.alert('No exchange rate from Pricing yet: the amount was not converted.');
                                                    }
                                                    setForm({ ...form, currency: nextCurrency, rate: nextRate, amount: nextAmount });
                                                }}
                                            >
                                                <option value="Taka">Taka</option>
                                                <option value="USD">USD</option>
                                            </select>
                                            <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                        </div>
                                    </Field>
                                    <Field label="Rate">
                                        <input
                                            type="text"
                                            className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 text-right"
                                            value={form.rate}
                                            onChange={(e) => setForm({ ...form, rate: e.target.value })}
                                        />
                                    </Field>
                                </div>

                                <Field label="Transaction date" icon={<Calendar size={12} />}>
                                    <input
                                        type="text"
                                        className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
                                        value={form.transactionDate}
                                        onChange={(e) => setForm({ ...form, transactionDate: e.target.value })}
                                    />
                                </Field>

                                <Field label="Form of payment" required error={touched && !form.formOfPayment ? 'Required' : null}>
                                    <div className="relative">
                                        <select
                                            className={`w-full bg-white border rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/40 appearance-none pr-8 ${touched && !form.formOfPayment ? 'border-rose-400' : 'border-slate-200 focus:border-blue-500'}`}
                                            value={form.formOfPayment}
                                            onChange={(e) => setForm({ ...form, formOfPayment: e.target.value })}
                                        >
                                            <option value="">Select</option>
                                            <option value="CASH">Cash</option>
                                            <option value="CARD">Credit Card</option>
                                            <option value="CHEQUE">Cheque</option>
                                        </select>
                                        <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                    </div>
                                </Field>

                                <Field label="Reference no.">
                                    <input
                                        type="text"
                                        className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
                                        placeholder="Optional"
                                        value={form.referenceNo}
                                        onChange={(e) => setForm({ ...form, referenceNo: e.target.value })}
                                    />
                                </Field>

                                <Field label="Heading" full>
                                    <input
                                        type="text"
                                        className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
                                        value={form.heading}
                                        onChange={(e) => setForm({ ...form, heading: e.target.value })}
                                    />
                                </Field>

                                <Field label="Amount to collect" full>
                                    <input
                                        type="text"
                                        className="w-full bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 text-base font-black text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500/40 text-right"
                                        value={form.amount}
                                        onChange={(e) => setForm({ ...form, amount: e.target.value })}
                                    />
                                </Field>

                                <div className="sm:col-span-2">
                                    {Math.abs(balance) < 0.01 ? (
                                        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
                                            <CheckCircle2 size={14} /> Matches the booking's total payable amount
                                        </div>
                                    ) : balance > 0 ? (
                                        <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-600">
                                            <AlertTriangle size={14} /> Balance due after this payment: {currencyLabel} {formatAmount(balance)}
                                        </div>
                                    ) : (
                                        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                                            <AlertTriangle size={14} /> Change due to customer: {currencyLabel} {formatAmount(-balance)}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Price Breakdown */}
                        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                            <div className="flex items-center gap-2 px-5 py-3 bg-slate-50 border-b border-slate-200 text-slate-700 font-bold text-sm">
                                <Info size={16} className="text-blue-600" />
                                Price Breakdown
                            </div>
                            <div className="p-5 flex-1 flex flex-col">
                                <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                                    {breakdown ? (
                                        breakdown.map((item, idx) => (
                                            <div key={idx} className="flex justify-between items-start text-sm gap-3">
                                                <div>
                                                    <div className="text-slate-700 font-medium">{item.label}</div>
                                                    {item.sub && <div className="text-slate-400 text-[11px]">{item.sub}</div>}
                                                </div>
                                                <div className="text-slate-900 font-bold whitespace-nowrap">{currencyLabel} {item.value}</div>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="flex justify-between items-center text-sm">
                                            <div className="text-slate-600 font-medium">Total fare (all passengers)</div>
                                            <div className="text-slate-900 font-bold">{currencyLabel} {formatAmount(totalPayable)}</div>
                                        </div>
                                    )}
                                </div>

                                {subtotals && (
                                    <div className="mt-3 pt-3 border-t border-dashed border-slate-200 space-y-1.5 text-xs text-slate-500">
                                        <div className="flex justify-between">
                                            <span>Base Fare</span>
                                            <span className="font-semibold text-slate-700">{currencyLabel} {formatAmount(subtotals.baseFareTotal)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span>Taxes &amp; Fees</span>
                                            <span className="font-semibold text-slate-700">{currencyLabel} {formatAmount(subtotals.taxTotal)}</span>
                                        </div>
                                        {subtotals.discountTotal > 0 && (
                                            <div className="flex justify-between text-rose-500">
                                                <span>Discount</span>
                                                <span className="font-semibold">- {currencyLabel} {formatAmount(subtotals.discountTotal)}</span>
                                            </div>
                                        )}
                                    </div>
                                )}

                                <div className="pt-3 mt-3 border-t border-slate-200 flex justify-between items-center">
                                    <div className="text-slate-900 font-black uppercase text-xs tracking-widest">Total Payable</div>
                                    <div className="text-xl font-black text-blue-700">{currencyLabel} {formatAmount(totalPayable)}</div>
                                </div>
                                <div className="mt-1 text-[11px] text-slate-400">Synced with booking {pnrRef}</div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="bg-slate-50 border-t border-slate-200 p-6 flex justify-between items-center">
                    <button
                        onClick={onClose}
                        className="px-6 py-2.5 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-200 transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleAction}
                        className="px-8 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-black shadow-lg shadow-blue-200 transition-all flex items-center gap-2"
                    >
                        Cash in &amp; Issue <ArrowRight size={18} />
                    </button>
                </div>
            </div>
        </div>
    );
};

const Field = ({ label, icon, required, error, full, children }) => (
    <div className={full ? 'sm:col-span-2' : ''}>
        <div className="flex items-center gap-1 text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-1.5">
            {icon}
            {label}
            {required && <span className="text-rose-500">*</span>}
        </div>
        {children}
        {error && <div className="text-[11px] text-rose-500 font-semibold mt-1">{error}</div>}
    </div>
);

export default IssueModal;
