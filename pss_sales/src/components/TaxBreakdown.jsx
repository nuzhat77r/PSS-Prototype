import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { formatMoney, quoteTaxLines } from '../services/pricing';

// "Taxes & Fees" row of a price breakdown, expandable to the taxes and surcharges Pricing applied (from its quote),
// one line per code. `total` is the amount the screen already shows; while the quote loads (or when it fails)
// only that total is shown.
const TaxBreakdown = ({ quote, loading, total, currency = 'BDT', defaultOpen = true }) => {
    const [open, setOpen] = useState(defaultOpen);
    const lines = quoteTaxLines(quote);
    const ccy = quote?.currency || currency;
    return (
        <div className="border-t border-gray-100 pt-2">
            <button type="button" onClick={() => setOpen((o) => !o)} disabled={!lines.length}
                className="w-full flex justify-between items-center text-gray-600 disabled:cursor-default" aria-expanded={open}>
                <span className="flex items-center gap-1">
                    Taxes &amp; Fees
                    {lines.length > 0 && <ChevronDown size={12} className={`text-gray-400 transition-transform ${open ? '' : '-rotate-90'}`} />}
                </span>
                <span className="font-semibold">{currency} {formatMoney(total, currency)}</span>
            </button>
            {open && lines.length > 0 && (
                <div className="mt-1.5 ml-1 pl-2 border-l-2 border-gray-100 space-y-1">
                    {lines.map((l) => (
                        <div key={`${l.kind}-${l.code}`} className="flex justify-between text-[11px] text-gray-500" title={l.kind === 'surcharge' ? 'Carrier surcharge' : 'Tax'}>
                            <span><span className="font-semibold text-gray-600">{l.code}</span> {l.name !== l.code ? l.name : ''}</span>
                            <span>{ccy} {formatMoney(l.amount, ccy)}</span>
                        </div>
                    ))}
                    <div className="text-[10px] text-gray-400">From Pricing{quote?.fareBasis ? ` · ${quote.fareBasis}` : ''}</div>
                </div>
            )}
            {loading && !lines.length && <div className="mt-1 text-[10px] text-gray-400">Loading tax details from Pricing…</div>}
        </div>
    );
};

export default TaxBreakdown;
