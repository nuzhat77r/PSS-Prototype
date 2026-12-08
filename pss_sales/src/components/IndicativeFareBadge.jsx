import React from 'react';
import { AlertTriangle } from 'lucide-react';

// "Indicative fare": the price came from Pricing's fallback formula (DUMMY_V1): no fare is filed for this route/class,
// or Pricing couldn't be reached. The amount is confirmed when the booking is priced (spec 05 §6.4).
const IndicativeFareBadge = ({ show, unavailable = false, note, className = '', compact = false }) => {
    if (!show) return null;
    const title = note || (unavailable
        ? 'Pricing is unavailable: this is an indicative fare from the fallback formula.'
        : 'No fare is filed for this route and class: indicative fare from the fallback formula.');
    return (
        <span
            title={title}
            className={`inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 text-amber-700 font-bold uppercase tracking-wide ${compact ? 'px-1.5 py-0 text-[9px]' : 'px-2 py-0.5 text-[10px]'} ${className}`}
        >
            <AlertTriangle size={compact ? 9 : 11} />
            {unavailable ? 'Indicative fare · Pricing offline' : 'Indicative fare'}
        </span>
    );
};

export default IndicativeFareBadge;
