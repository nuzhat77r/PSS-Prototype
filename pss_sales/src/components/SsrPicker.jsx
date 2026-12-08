import React, { useMemo, useState } from 'react';
import { Search, Check } from 'lucide-react';

// Picks an SSR code from Inventory's SSR catalogue (see useSsrCatalog in services/inventory.js):
// group chips as set up in SSR Management, a search over code and description, and the codes list.

// Prices (most SSRs are free) come from Pricing with the catalogue (`price`, `priced`); `pricingNote` explains a missing price.
const SsrPicker = ({ groups, codes, loading, error, value, onChange, pricingNote }) => {
    const [groupId, setGroupId] = useState('all');
    const [query, setQuery] = useState('');

    const list = useMemo(() => {
        const q = query.trim().toLowerCase();
        const pool = groupId === 'all' ? codes : (groups.find((g) => g.id === groupId)?.codes || []);
        return q ? pool.filter((c) => `${c.code} ${c.description}`.toLowerCase().includes(q)) : pool;
    }, [groups, codes, groupId, query]);

    if (loading) return <div className="py-6 text-center text-xs text-slate-400">Loading SSR codes from Inventory…</div>;
    if (error) return <div className="py-4 text-center text-xs text-rose-600">Can't load SSR codes from Inventory: {error.message}</div>;

    const selected = codes.find((c) => c.code === value);
    return (
        <div className="space-y-2.5">
            <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                    type="text" value={query} onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search SSR code or description (e.g. WCHR, meal)"
                    className="w-full h-8 border rounded-lg pl-8 pr-2 text-xs bg-white"
                />
            </div>
            <div className="flex flex-wrap gap-1.5">
                {[{ id: 'all', description: 'All', codes }, ...groups].map((g) => {
                    const on = g.id === groupId;
                    return (
                        <button key={g.id} type="button" onClick={() => setGroupId(g.id)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border capitalize ${on ? 'bg-[#147a8c] text-white border-[#147a8c]' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>
                            {g.description} <span className={on ? 'text-white/70' : 'text-slate-400'}>{g.codes.length}</span>
                        </button>
                    );
                })}
            </div>
            <div className="max-h-60 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100 bg-white">
                {list.map((c) => {
                    const on = c.code === value;
                    return (
                        <button key={c.code} type="button" onClick={() => onChange(c.code)}
                            className={`w-full text-left px-3 py-1.5 flex items-center gap-3 text-xs ${on ? 'bg-[#147a8c]/5' : 'hover:bg-slate-50'}`}>
                            <span className={`w-12 font-mono font-bold ${on ? 'text-[#147a8c]' : 'text-slate-800'}`}>{c.code}</span>
                            <span className="flex-1 text-slate-600">{c.description}</span>
                            {c.priced && Number(c.price) > 0 && <span className="font-semibold text-slate-700 whitespace-nowrap">{c.currency} {Number(c.price).toLocaleString('en-US')}</span>}
                            {on && <Check size={13} className="text-[#147a8c]" />}
                        </button>
                    );
                })}
                {!list.length && <div className="py-4 text-center text-xs text-slate-400">No SSR codes match “{query}”.</div>}
            </div>
            {pricingNote && <div className="text-[10px] text-amber-600">{pricingNote}</div>}
            {selected && <div className="text-[11px] text-slate-500">Selected: <span className="font-bold text-slate-800">{selected.code}</span> · {selected.description}</div>}
        </div>
    );
};

export default SsrPicker;
