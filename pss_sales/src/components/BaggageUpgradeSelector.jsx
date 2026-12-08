import React from 'react';
import { Luggage, Check } from 'lucide-react';
import { getBaggageUpsellOptions } from '../utils/baggageOffers';

// Offers extra checked-baggage tiers on top of whatever the fare's own class already includes.
// `value` is the selected tier's kg (or null/undefined for "keep the included allowance only").
// `includedText` ("2 pieces") overrides the "<includedKg>kg" label, for a piece-concept fare filed in Pricing.
const BaggageUpgradeSelector = ({ includedKg, includedText, value, onChange, currencyCode = 'BDT' }) => {
    const tiers = getBaggageUpsellOptions(currencyCode).filter((t) => t.available); // priced at Pricing's exchange rates

    return (
        <div className="mt-2 rounded-lg border border-slate-200 overflow-hidden">
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border-b border-slate-200">
                <Luggage size={12} className="text-slate-500" />
                <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wide">Baggage</span>
                <span className="ml-auto text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-1.5 py-0.5">
                    {includedText || `${includedKg}kg`}{/\d/.test(includedText || '0') ? ' included' : ''}
                </span>
            </div>
            <div className="p-1.5 flex flex-wrap gap-1.5">
                {!tiers.length && <span className="text-[10px] text-slate-400 px-1">Extra baggage prices unavailable (no exchange rate from Pricing)</span>}
                {tiers.map((tier) => {
                    const isSelected = value === tier.kg;
                    return (
                        <button
                            key={tier.kg}
                            type="button"
                            onClick={() => onChange(isSelected ? null : tier.kg)}
                            className={`flex items-center gap-1.5 rounded-lg border pl-2 pr-2.5 py-1 transition-all ${
                                isSelected
                                    ? 'bg-blue-50 border-blue-500 ring-1 ring-blue-300'
                                    : 'bg-white border-slate-200 hover:border-blue-300 hover:bg-blue-50/40'
                            }`}
                        >
                            {isSelected && <Check size={11} strokeWidth={3} className="text-blue-600 shrink-0" />}
                            <span className="text-[11px] font-bold text-slate-800">{tier.kg}kg</span>
                            <span className={`text-[11px] font-semibold ${isSelected ? 'text-blue-700' : 'text-slate-500'}`}>
                                +{currencyCode} {tier.priceLabel}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

export default BaggageUpgradeSelector;
