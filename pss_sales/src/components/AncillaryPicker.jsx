import React, { useMemo, useState } from 'react';
import { Search, Check, Ban, Star } from 'lucide-react';

// Picks one ancillary from Inventory's catalogue (see useAncillaryCatalog in services/inventory.js):
// category tabs, a search, and product cards with image, details and price (from Pricing's /ancillary-prices;
// `priceSource: 'catalogue'` = Pricing couldn't price it, Inventory's catalogue price is shown). Products Inventory won't
// sell here (route, passenger type, booking cutoff) are shown greyed out with the reason.

const ATTRIBUTE_TEXT = {
    weightKg: (v) => `${v} kg`, maxPieces: (v) => `max ${v} pc`, routeType: (v) => (v && v !== 'ALL' ? `${String(v).toLowerCase()} routes` : ''),
    mealType: (v) => String(v || '').toLowerCase(), calories: (v) => (v ? `${v} kcal` : ''), allergens: (v) => (v ? `Allergens: ${v}` : ''),
    seatType: (v) => String(v || '').replace(/_/g, ' ').toLowerCase(), serviceType: (v) => String(v || '').toLowerCase(),
    wifiDuration: (v) => v, dataLimit: (v) => v, speedTier: (v) => v, coverageType: (v) => String(v || '').toLowerCase(),
    coverageScope: (v) => String(v || '').toLowerCase(), deliveryType: (v) => String(v || '').replace(/_/g, ' ').toLowerCase(),
};
export const describeAttributes = (attributes = {}) => Object.entries(attributes)
    .map(([k, v]) => (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length) ? '' : (ATTRIBUTE_TEXT[k] ? ATTRIBUTE_TEXT[k](v) : '')))
    .filter(Boolean);

const money = (value, currency) => `${currency || 'BDT'} ${(Number(value) || 0).toLocaleString('en-US')}`;

const AncillaryPicker = ({ categories, loading, error, value, onSelect, onlyKinds, compact = false }) => {
    const shown = useMemo(() => (onlyKinds ? categories.filter((c) => onlyKinds.includes(c.kind)) : categories), [categories, onlyKinds]);
    const [categoryId, setCategoryId] = useState(null);
    const [query, setQuery] = useState('');
    const active = shown.find((c) => c.id === categoryId) || shown[0];

    const items = useMemo(() => {
        const q = query.trim().toLowerCase();
        const pool = q ? shown.flatMap((c) => c.items) : (active?.items || []);
        return q ? pool.filter((i) => `${i.name} ${i.code} ${i.description} ${(i.tags || []).join(' ')}`.toLowerCase().includes(q)) : pool;
    }, [shown, active, query]);

    if (loading) return <div className="py-6 text-center text-xs text-slate-400">Loading ancillaries from Inventory…</div>;
    if (error) return <div className="py-4 text-center text-xs text-rose-600">Can't load ancillaries from Inventory: {error.message}</div>;
    if (!shown.length) return <div className="py-6 text-center text-xs text-slate-400">Inventory has no ancillaries for this flight.</div>;

    return (
        <div className="space-y-2.5">
            <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                    type="text" value={query} onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search all ancillaries (name, code, tag)"
                    className="w-full h-8 border rounded-lg pl-8 pr-2 text-xs bg-white"
                />
            </div>
            {!query && shown.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                    {shown.map((c) => {
                        const on = c.id === active?.id;
                        return (
                            <button key={c.id} type="button" onClick={() => setCategoryId(c.id)}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${on ? 'bg-[#147a8c] text-white border-[#147a8c]' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>
                                {c.name} <span className={on ? 'text-white/70' : 'text-slate-400'}>{c.items.filter((i) => i.bookable).length}</span>
                            </button>
                        );
                    })}
                </div>
            )}
            <div className={`grid grid-cols-1 ${compact ? '' : 'sm:grid-cols-2'} gap-2 max-h-80 overflow-y-auto pr-1`}>
                {items.map((item) => {
                    const selected = value?.id === item.id;
                    const details = describeAttributes(item.attributes);
                    return (
                        <button
                            key={item.id} type="button" disabled={!item.bookable} onClick={() => onSelect(item)}
                            title={item.description}
                            className={`text-left flex gap-2.5 rounded-lg border p-2 transition ${selected ? 'border-[#147a8c] ring-2 ring-[#147a8c]/20 bg-[#147a8c]/5' : 'border-slate-200 bg-white hover:border-slate-300'} disabled:opacity-50 disabled:cursor-not-allowed`}
                        >
                            {item.imageUrl
                                ? <img src={item.imageUrl} alt="" loading="lazy" className="w-12 h-12 rounded-md object-cover shrink-0 bg-slate-100" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                                : <div className="w-12 h-12 rounded-md bg-slate-100 shrink-0" />}
                            <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                    <span className="text-xs font-semibold text-slate-800 leading-snug">
                                        {item.featured && <Star size={10} className="inline -mt-0.5 mr-0.5 text-amber-500 fill-amber-400" />}
                                        {item.name}
                                    </span>
                                    <span className="text-xs font-bold text-slate-900 whitespace-nowrap text-right" title={item.priceSource === 'pricing' ? 'Price from Pricing' : item.priceNote}>
                                        {money(item.price, item.currency)}
                                        {item.priceSource === 'catalogue' && <span className="block text-[9px] font-semibold text-amber-600">catalogue price</span>}
                                    </span>
                                </div>
                                <div className="text-[10px] text-slate-400 mt-0.5">
                                    {item.code}{details.length ? ` · ${details.join(' · ')}` : ''}
                                </div>
                                {item.bookable ? (
                                    <div className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">{item.description}</div>
                                ) : (
                                    <div className="text-[10px] text-rose-600 mt-0.5 flex items-center gap-1"><Ban size={10} /> {item.reason}</div>
                                )}
                            </div>
                            {selected && <Check size={14} className="text-[#147a8c] shrink-0 mt-0.5" />}
                        </button>
                    );
                })}
                {!items.length && <div className="col-span-full py-4 text-center text-xs text-slate-400">No ancillaries match “{query}”.</div>}
            </div>
        </div>
    );
};

export default AncillaryPicker;
