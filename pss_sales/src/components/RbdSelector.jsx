import React from 'react';
import { Check } from 'lucide-react';

// A cleaner fare-class picker — small code-only chips that wrap to fill the available width
// (no horizontal scrolling), with the class label + price revealed in a hover tooltip instead
// of taking up space on the chip itself. Purely presentational: the caller still owns which
// RBD is selected per leg.
const RbdSelector = ({ options, value, onChange, currencyCode = 'BDT', label = 'Select Fare Class' }) => {
    if (!options || options.length === 0) return null;

    return (
        <div className="mt-2">
            <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">{label}</div>
            <div className="flex flex-wrap gap-1.5">
                {options.map((opt) => {
                    const isSelected = value === opt.code;
                    return (
                        <div key={opt.code} className="relative group">
                            <button
                                type="button"
                                onClick={() => onChange(opt.code)}
                                className={`flex items-center gap-1 rounded-lg border pl-2 pr-1.5 py-1 transition-all ${
                                    isSelected
                                        ? 'bg-blue-50 border-blue-500 ring-1 ring-blue-300'
                                        : 'bg-white border-slate-200 hover:border-blue-300 hover:bg-blue-50/40'
                                }`}
                            >
                                <span className={`text-[11px] font-mono font-bold ${isSelected ? 'text-blue-700' : 'text-slate-700'}`}>{opt.code}</span>
                                {isSelected && <Check size={10} strokeWidth={3} className="text-blue-600 shrink-0" />}
                            </button>
                            <div className="pointer-events-none absolute z-20 bottom-full left-1/2 -translate-x-1/2 mb-1.5 opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 transition-all duration-100 whitespace-nowrap rounded-md bg-slate-900 text-white text-[11px] px-2.5 py-1.5 shadow-lg">
                                <div className="font-semibold">{opt.label}</div>
                                <div className="text-slate-200">{currencyCode} {opt.price}</div>
                                <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-x-4 border-x-transparent border-t-4 border-t-slate-900"></div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default RbdSelector;
