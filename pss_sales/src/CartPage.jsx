import React, { useEffect, useMemo, useState } from 'react';
import Header from './components/Header';
import { ShoppingCart, X, ArrowRight, Plus, RefreshCw, ChevronDown, ChevronUp, Copy, Check, Plane, Luggage, ShieldCheck, Ban } from 'lucide-react';
import { useCart } from './contexts/CartContext';
import { useAuth } from './utils/AuthContext';
import { canManagePnr } from './utils/auth';
import { getPnrByCode, updatePnr, createPnr, getPnrs, inventoryLegs } from './services/api';
import {
    CART_KIND_LABELS, CART_KIND_BADGE_CLASS,
    getPnrBookingIds, getOrderItemsForBookingId, computeRefundForCoupons,
    buildFareBreakdownBySegment, getSegmentPenalty, computeSegmentsWithReroute, normalizeSegments,
    generateBookingId, isPassengerComplete,
    getRouteSummary, getFareTaxBreakdown, getAddFlightRouteSummary, getAddFlightBreakdown,
    computeTicketAndAddFlightCheckout, computeAncillarySsrRefundPatch, buildTimeLimitPatch, isTimeLimitLocked,
} from './utils/cartHelpers';
import TimeLimitControl from './components/TimeLimitControl';
import TripDetails from './components/TripDetails';
import AncillaryPicker from './components/AncillaryPicker';
import SsrPicker from './components/SsrPicker';
import { useAncillaryCatalog, useSsrCatalog, paxTypeCode } from './services/inventory';
import { fetchRefundQuote, fetchReissueQuote, withEngineRefund, repricePnr } from './services/pricing';
import { airportName } from './services/inventory';

const formatAmount = (value) => (Number(value) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const getInitials = (firstName, lastName) => (`${(firstName || '').charAt(0)}${(lastName || '').charAt(0)}`.toUpperCase() || '?');

// The full-page cart. With no specific PNR (opened from the header icon) it shows everything
// queued across every booking. With a PNR (opened from a Booking ID search result, or a
// "Manage Cart" link from Booking Management) it becomes the self-sufficient place to manage
// that one booking: view/remove/refund items, add ancillaries/SSRs, reshop a flight, and settle
// payment — without ever needing to open Booking Management.
const CartPage = (props) => (
    props.pnrCode ? <PnrCartView {...props} /> : <GlobalCartView {...props} />
);

const GlobalCartView = ({ onQuickSale, onBookingClick, onSearchClick, onCashboxClick, onOpenCart, onViewPNR }) => {
    const { user } = useAuth();
    const { cartItems, removeFromCart, cartTotal, pendingBookingId, refreshPendingBookingId } = useCart();
    const [pnrDataByCode, setPnrDataByCode] = useState({});
    const [copiedCode, setCopiedCode] = useState(null);
    const [paymentForm, setPaymentForm] = useState({ method: 'Cash', transactionId: '' });
    const [isCheckingOut, setIsCheckingOut] = useState(false);
    // Which items the user wants to include in the next Complete Payment — defaults to
    // everything, but items can be unchecked so only a subset settles now while the rest stays
    // in the cart under its own (refreshed) Booking ID.
    const [selectedItemIds, setSelectedItemIds] = useState(() => new Set(cartItems.map((i) => i.id)));
    const seenItemIdsRef = React.useRef(new Set(cartItems.map((i) => i.id)));
    useEffect(() => {
        setSelectedItemIds((prev) => {
            const next = new Set();
            cartItems.forEach((i) => {
                // A brand-new item (never seen in this cart before) defaults to selected; an
                // item the user already had a choice about keeps whatever they last set.
                if (prev.has(i.id) || !seenItemIdsRef.current.has(i.id)) next.add(i.id);
            });
            return next;
        });
        seenItemIdsRef.current = new Set(cartItems.map((i) => i.id));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cartItems.map((i) => i.id).join(',')]);
    const toggleItemSelected = (id) => setSelectedItemIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
    });
    const selectedTotal = cartItems.reduce((sum, item) => sum + (selectedItemIds.has(item.id) ? (Number(item.amount) || 0) : 0), 0);

    const groups = cartItems.reduce((acc, item) => {
        const code = item.pnrCode || 'Unknown';
        acc[code] = acc[code] || [];
        acc[code].push(item);
        return acc;
    }, {});
    const groupCodes = Object.keys(groups);

    useEffect(() => {
        let cancelled = false;
        groupCodes.forEach((code) => {
            if (code === 'Unknown' || pnrDataByCode[code]) return;
            getPnrByCode(code).then((data) => {
                if (!cancelled && data) setPnrDataByCode((prev) => ({ ...prev, [code]: data }));
            }).catch(() => {});
        });
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [groupCodes.join(',')]);

    // Time limit beside each item: it's the item's PNR's, so every item of that PNR moves together.
    const saveGroupTimeLimit = async (code, change) => {
        const groupPnrData = pnrDataByCode[code];
        if (!groupPnrData) throw new Error('The PNR is still loading.');
        const saved = await updatePnr(groupPnrData.id, { ...groupPnrData, ...buildTimeLimitPatch(groupPnrData, change, user) });
        setPnrDataByCode((prev) => ({ ...prev, [code]: saved }));
    };

    const handleCopyCode = (code) => {
        navigator.clipboard?.writeText(code).then(() => {
            setCopiedCode(code);
            setTimeout(() => setCopiedCode(null), 1500);
        }).catch(() => {});
    };

    // Every passenger this single combined payment would actually ticket, across every PNR
    // currently in the cart — same rule as the per-PNR gate (name + DOB), just checked group by
    // group so the message can say which PNR/passenger still needs details.
    const incompletePassengerNotes = groupCodes.flatMap((code) => {
        const groupPnrData = pnrDataByCode[code];
        const groupItems = groups[code].filter((i) => selectedItemIds.has(i.id));
        if (!groupPnrData || !groupItems.length) return [];
        const names = new Set();
        const nameFor = (p, fallback) => `${p?.firstName || ''} ${p?.lastName || ''}`.trim() || fallback;
        if (groupItems.some((i) => i.kind === 'FARE')) {
            (groupPnrData.passengers || []).forEach((p, idx) => {
                if (!isPassengerComplete(p)) names.add(nameFor(p, `Passenger ${idx + 1}`));
            });
        }
        groupItems.filter((i) => i.kind === 'ADD_FLIGHT').forEach((item) => {
            (item.passengerList || []).forEach((entry) => {
                const p = entry.source === 'existing' ? groupPnrData.passengers?.[entry.existingIndex] : entry;
                if (!isPassengerComplete(p)) names.add(nameFor(p, 'New Passenger'));
            });
        });
        return names.size ? [`${code}: ${Array.from(names).join(', ')}`] : [];
    });

    // One combined checkout across every PNR currently in the cart — one Booking ID, one payment
    // action. Each PNR (and every sibling PNR an Add-Flight item spawns) is still saved
    // individually under the hood, since they're separate records, but the user only clicks once.
    const handleCompletePayment = async () => {
        // Only the checked items settle now — anything left unchecked stays in the cart under a
        // freshly refreshed Booking ID once this batch's ID graduates to an Order ID.
        const selectedGroupCodes = groupCodes.filter((code) => groups[code].some((i) => selectedItemIds.has(i.id)));
        if (!selectedGroupCodes.length) return;
        if ((paymentForm.method === 'Card' || paymentForm.method === 'Online') && !paymentForm.transactionId) {
            alert('Transaction ID is required for card/online payments.');
            return;
        }
        if (incompletePassengerNotes.length > 0) {
            alert(`Complete passenger details (name + DOB) before checkout:\n${incompletePassengerNotes.join('\n')}`);
            return;
        }
        setIsCheckingOut(true);
        try {
            // Reuse the same Booking ID already shown throughout the cart (assigned the moment
            // the cart had anything in it) rather than generating a new one now.
            const bookingId = pendingBookingId || generateBookingId();
            const processedCodes = [];
            const skippedCodes = [];
            const allChildPnrs = [];
            const processedItemIds = [];
            for (const code of selectedGroupCodes) {
                const groupPnrData = pnrDataByCode[code];
                const groupItems = groups[code].filter((i) => selectedItemIds.has(i.id));
                if (!groupPnrData) { skippedCodes.push(`${code} (still loading)`); continue; }
                if (!canManagePnr(user, groupPnrData)) { skippedCodes.push(`${code} (no permission)`); continue; }

                const { ticketPatch, childPnrs } = computeTicketAndAddFlightCheckout({
                    pnrData: groupPnrData, currentSegments: normalizeSegments(groupPnrData), cartItems: groupItems, paymentForm, bookingId,
                });
                const { patch: ancillarySsrRefundPatch } = computeAncillarySsrRefundPatch({
                    pnrData: groupPnrData, cartItems: groupItems, paymentForm, bookingId,
                });
                const bookingHistory = [
                    ...(groupPnrData.bookingHistory || []),
                    {
                        type: 'CART_CHECKOUT_COMPLETED', action: 'Cart Checkout (combined payment)',
                        description: `Order ${bookingId}: settled from the global cart alongside ${selectedGroupCodes.length - 1} other PNR(s).`,
                        timestamp: new Date().toISOString(), performedBy: user?.name || 'System', role: user?.role || 'SYSTEM',
                        details: { 'Order ID': bookingId, 'Payment Method': paymentForm.method },
                    },
                ];
                await updatePnr(groupPnrData.id, { ...groupPnrData, ...(ticketPatch || {}), ...ancillarySsrRefundPatch, bookingId, bookingHistory });
                await Promise.all(childPnrs.map((child) => createPnr(child)));
                allChildPnrs.push(...childPnrs);
                processedCodes.push(code);
                processedItemIds.push(...groupItems.map((i) => i.id));
            }

            processedItemIds.forEach((id) => removeFromCart(id));
            setPaymentForm({ method: 'Cash', transactionId: '' });
            // If anything remains in the cart (unselected items, or items whose group failed),
            // the spent Booking ID must not be reused for that remaining, still-unpaid batch.
            if (cartItems.some((i) => !processedItemIds.includes(i.id))) {
                refreshPendingBookingId();
            }

            const summary = [
                `Order ID: ${bookingId}`,
                `PNRs paid (${processedCodes.length}): ${processedCodes.join(', ')}`,
                allChildPnrs.length ? `New PNR(s) created (${allChildPnrs.length}): ${allChildPnrs.map((c) => c.pnr).join(', ')}` : null,
                skippedCodes.length ? `Skipped: ${skippedCodes.join(', ')}` : null,
            ].filter(Boolean).join('\n');
            alert(summary);
        } finally {
            setIsCheckingOut(false);
        }
    };

    return (
        <div className="min-h-screen bg-[var(--bg-page)] theme-container relative overflow-hidden">
            <Header onQuickSale={onQuickSale} onBookingClick={onBookingClick} onSearchClick={onSearchClick} onCashboxClick={onCashboxClick} activeTab="booking" />
            <main className="container mt-8 relative z-10 pb-16">
                <div className="flex items-center gap-2 mb-1">
                    <ShoppingCart size={22} className="text-[#147a8c]" />
                    <h1 className="text-xl font-bold text-gray-800">Cart</h1>
                    {cartItems.length > 0 && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#147a8c] text-white">{cartItems.length}</span>
                    )}
                </div>
                {groupCodes.length > 0 && (
                    <div className="flex items-center gap-2 text-xs text-slate-500 mb-6 flex-wrap">
                        <span>
                            Booking ID <span className="font-bold text-slate-800">{pendingBookingId}</span> will cover all {groupCodes.length} PNR(s) below once you Complete Payment — each PNR is its own booking/flight, settled together.
                        </span>
                    </div>
                )}

                {groupCodes.length === 0 ? (
                    <div className="card p-10 text-center text-slate-400">
                        <ShoppingCart size={36} className="mx-auto mb-3 opacity-30" />
                        <p className="text-sm">Your cart is empty.</p>
                        <p className="text-xs mt-1">Search a PNR or Booking ID to start managing a booking's cart.</p>
                    </div>
                ) : (
                    <div className="space-y-5">
                        {groupCodes.map((code) => {
                            const items = groups[code];
                            const groupTotal = items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
                            const groupPnrData = pnrDataByCode[code];
                            return (
                                <div key={code} className="card overflow-hidden">
                                    <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
                                        <div className="flex items-center gap-2">
                                            <span className="font-bold text-sm text-slate-800">PNR: {code}</span>
                                            <button onClick={() => handleCopyCode(code)} className="text-slate-400 hover:text-slate-700" title="Copy PNR">
                                                {copiedCode === code ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                                            </button>
                                        </div>
                                        <div className="flex items-center gap-3 flex-wrap">
                                            <button
                                                onClick={() => onOpenCart?.({ pnr: code, openSection: 'ancillary' })}
                                                className="flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-[#147a8c]"
                                            >
                                                <Plus size={12} /> Ancillary
                                            </button>
                                            <button
                                                onClick={() => onOpenCart?.({ pnr: code, openSection: 'ssr' })}
                                                className="flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-[#147a8c]"
                                            >
                                                <Plus size={12} /> SSR
                                            </button>
                                            <button
                                                onClick={() => onViewPNR?.({ pnr: code })}
                                                className="text-xs font-semibold text-slate-600 hover:text-[#147a8c]"
                                            >
                                                Booking Management
                                            </button>
                                            <button
                                                onClick={() => onOpenCart?.({ pnr: code })}
                                                className="flex items-center gap-1.5 text-xs font-semibold text-[#147a8c] hover:underline"
                                            >
                                                Manage Item <ArrowRight size={13} />
                                            </button>
                                        </div>
                                    </div>
                                    <div className="divide-y divide-slate-100">
                                        {items.map((item) => {
                                            const route = item.kind === 'FARE' ? getRouteSummary(groupPnrData)
                                                : item.kind === 'ADD_FLIGHT' ? getAddFlightRouteSummary(item)
                                                    : null;
                                            const breakdown = item.kind === 'FARE' ? getFareTaxBreakdown(groupPnrData)
                                                : item.kind === 'ADD_FLIGHT' ? getAddFlightBreakdown(item, groupPnrData)
                                                    : null;
                                            return (
                                            <div key={item.id} className="px-5 py-3 flex items-center justify-between gap-3">
                                                <div className="flex items-start gap-3">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedItemIds.has(item.id)}
                                                        onChange={() => toggleItemSelected(item.id)}
                                                        className="mt-1 w-4 h-4 accent-[#147a8c] shrink-0"
                                                        title="Include in Complete Payment"
                                                    />
                                                    <div>
                                                    <div className="flex items-center gap-1.5">
                                                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${CART_KIND_BADGE_CLASS[item.kind] || 'bg-slate-100 text-slate-600'}`}>
                                                            {CART_KIND_LABELS[item.kind] || item.kind}
                                                        </span>
                                                        <span className="text-sm font-semibold text-slate-800">{route || item.label}</span>
                                                    </div>
                                                    <div className="text-xs text-slate-500 mt-0.5">
                                                        {Array.isArray(item.passengers) && item.passengers.length > 1
                                                            ? `${item.passengers.length} passengers`
                                                            : (item.passenger || '-')}
                                                        {item.segment && <> &middot; {item.segment}</>}
                                                    </div>
                                                    {breakdown && (breakdown.fare > 0 || breakdown.tax > 0) && (
                                                        <div className="text-[11px] text-slate-400 mt-0.5">
                                                            Fare {formatAmount(breakdown.fare)} &middot; Taxes {formatAmount(breakdown.tax)}
                                                        </div>
                                                    )}
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-4">
                                                    <TimeLimitControl
                                                        timeLimits={groupPnrData?.timeLimits}
                                                        onSave={groupPnrData && canManagePnr(user, groupPnrData) ? (change) => saveGroupTimeLimit(code, change) : undefined}
                                                        readOnly={!groupPnrData || isTimeLimitLocked(groupPnrData)}
                                                        readOnlyReason={groupPnrData && isTimeLimitLocked(groupPnrData) ? groupPnrData.status.toLowerCase() : ''}
                                                    />
                                                    <span className="text-sm font-semibold text-slate-800 whitespace-nowrap">
                                                        {['SSR', 'SSR_REMOVE', 'SPLIT'].includes(item.kind) ? 'Free' : formatAmount(item.amount)}
                                                    </span>
                                                    <button
                                                        onClick={() => removeFromCart(item.id)}
                                                        className="text-slate-400 hover:text-rose-600"
                                                        title="Remove from cart"
                                                    >
                                                        <X size={16} />
                                                    </button>
                                                </div>
                                            </div>
                                            );
                                        })}
                                    </div>
                                    <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                                        <span className="text-xs text-slate-500">Subtotal</span>
                                        <span className="font-bold text-slate-900">{formatAmount(groupTotal)}</span>
                                    </div>
                                </div>
                            );
                        })}

                        <div className="card p-5 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-sm font-semibold text-slate-600">
                                    {selectedItemIds.size === cartItems.length ? 'Grand Total' : `Selected Total (${selectedItemIds.size} of ${cartItems.length} items)`}
                                </span>
                                <span className="text-2xl font-black text-slate-900">{formatAmount(selectedTotal)}</span>
                            </div>
                            <div className="text-xs text-slate-400">
                                {selectedItemIds.size === cartItems.length
                                    ? <>One combined payment for Booking ID <span className="font-semibold text-slate-600">{pendingBookingId}</span>, across all {groupCodes.length} PNR(s) above.</>
                                    : <>Uncheck items above to leave them in the cart. Paid items get Order ID <span className="font-semibold text-slate-600">{pendingBookingId}</span> — anything left behind moves to a new Booking ID.</>}
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <select
                                    value={paymentForm.method}
                                    onChange={(e) => setPaymentForm((prev) => ({ ...prev, method: e.target.value }))}
                                    className="h-9 border rounded px-2 text-sm bg-white"
                                >
                                    <option>Cash</option><option>Card</option><option>Online</option>
                                </select>
                                <input
                                    type="text" value={paymentForm.transactionId}
                                    onChange={(e) => setPaymentForm((prev) => ({ ...prev, transactionId: e.target.value }))}
                                    placeholder={paymentForm.method === 'Cash' ? 'Not required' : 'Transaction ID'}
                                    disabled={paymentForm.method === 'Cash'}
                                    className="h-9 border rounded px-2 text-sm bg-white"
                                />
                            </div>
                            {incompletePassengerNotes.length > 0 && (
                                <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                                    Complete passenger details (name + DOB) before checkout:
                                    <ul className="list-disc pl-4 mt-1">
                                        {incompletePassengerNotes.map((note) => <li key={note}>{note}</li>)}
                                    </ul>
                                </div>
                            )}
                            <button
                                disabled={isCheckingOut || selectedItemIds.size === 0 || incompletePassengerNotes.length > 0}
                                onClick={handleCompletePayment}
                                className="w-full py-2.5 rounded-lg text-sm font-semibold bg-[#147a8c] text-white hover:bg-[#0f6a79] disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                {isCheckingOut ? 'Processing…' : selectedItemIds.size === cartItems.length ? 'Complete Payment' : `Pay Selected (${selectedItemIds.size})`}
                            </button>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
};

const PnrCartView = ({
    onQuickSale, onBookingClick, onSearchClick, onCashboxClick, onViewPNR,
    pnrCode, focusBookingId, openSection, searchData, flightSelectionData, onReroute, rerouteContext, onClearReroute,
}) => {
    const { user } = useAuth();
    const { cartItems: allCartItems, addToCart, removeFromCart, pendingBookingId, refreshPendingBookingId } = useCart();
    // Which of THIS PNR's cart items to include in the next payment — same select-a-subset
    // pattern as the global cart, defaulting to everything selected.
    const [selectedItemIds, setSelectedItemIds] = useState(() => new Set());
    const seenItemIdsRef = React.useRef(new Set());

    const [pnrData, setPnrData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [paymentForm, setPaymentForm] = useState({ method: 'Cash', transactionId: '' });
    const [isAncillaryFormOpen, setIsAncillaryFormOpen] = useState(false);
    const [ancillaryForm, setAncillaryForm] = useState({
        type: '', product: null, segment: '', passenger: '', quantity: 1, unitPrice: 0, remarks: '',
    });
    const [isSsrFormOpen, setIsSsrFormOpen] = useState(false);
    const [ssrForm, setSsrForm] = useState({ code: '', segment: '', passenger: '', status: 'HK', remarks: '' });
    const [expandedOrderId, setExpandedOrderId] = useState(null);
    // Cart-item drawer: FARE/ADD_FLIGHT rows expand into their own passenger-details editor +
    // scoped Ancillary/SSR mini-form, instead of only the one shared, unscoped form below.
    const [expandedCartItemId, setExpandedCartItemId] = useState(null);
    const [itemAncillaryDrafts, setItemAncillaryDrafts] = useState({});
    const [itemSsrDrafts, setItemSsrDrafts] = useState({});
    const [passengersDraft, setPassengersDraft] = useState(null);
    const [addFlightPassengerDrafts, setAddFlightPassengerDrafts] = useState({});
    const [orderNumberCopied, setOrderNumberCopied] = useState(false);
    const [showFareBreakdown, setShowFareBreakdown] = useState(false);
    // Drawer (Riyadh-Air-style): which leg's Guests/Flight details tab is active per item, which
    // single guest row is expanded for inline editing, and which quick-action mini-form (Add
    // Bags / Add SSR) is currently open — all keyed by cart item id.
    const [activeLegByItem, setActiveLegByItem] = useState({});
    const [expandedGuestKey, setExpandedGuestKey] = useState(null);
    const [activeQuickAction, setActiveQuickAction] = useState({});

    useEffect(() => {
        let isMounted = true;
        setLoading(true);
        getPnrByCode(pnrCode).then(async (data) => {
            if (!isMounted) return;
            setPnrData(data);
            setLoading(false);
            // Before payment: Pricing re-prices the PNR if its quote expired or the booking changed since.
            if (data?.id && !['TICKETED', 'Issued', 'CANCELLED', 'REFUNDED'].includes(data.status)) {
                const res = await repricePnr(data.id);
                if (isMounted && res?.diff && res.pnr) setPnrData(res.pnr);
            }
        }).catch(() => { if (isMounted) setLoading(false); });
        return () => { isMounted = false; };
    }, [pnrCode]);

    useEffect(() => {
        if (focusBookingId) setExpandedOrderId(focusBookingId);
    }, [focusBookingId]);

    // A "+ Ancillary"/"+ SSR" quick action from the global cart list jumps straight here with
    // that form already expanded, instead of landing on a blank Manage Cart page.
    useEffect(() => {
        if (openSection === 'ancillary') setIsAncillaryFormOpen(true);
        else if (openSection === 'ssr') setIsSsrFormOpen(true);
    }, [openSection]);

    const savePnrTimeLimit = async (change) => {
        const saved = await updatePnr(pnrData.id, { ...pnrData, ...buildTimeLimitPatch(pnrData, change, user) });
        setPnrData(saved);
    };

    const passengers = pnrData?.passengers || [];
    const currencyCode = pnrData?.currency || 'USD';
    const isTicketed = pnrData?.status === 'Issued' || pnrData?.status === 'TICKETED';
    const timeLimits = pnrData?.timeLimits || [];
    const isTimeLimitExpired = useMemo(
        () => timeLimits.some((tl) => tl.dateTime && new Date(tl.dateTime) < new Date()),
        [timeLimits]
    );
    const isRefundedStatus = pnrData?.status === 'REFUNDED' || pnrData?.status === 'PARTIALLY_REFUNDED';

    const segments = useMemo(
        () => computeSegmentsWithReroute(pnrData, rerouteContext, flightSelectionData, searchData),
        [pnrData, rerouteContext, flightSelectionData, searchData]
    );
    const fareBreakdownBySegment = useMemo(() => buildFareBreakdownBySegment(pnrData), [pnrData]);
    const getSegPenalty = (segmentKey, baseFareTotal) => getSegmentPenalty(pnrData, segmentKey, baseFareTotal, rerouteContext);
    // Refund amounts from Pricing's /refund-quote (fare, penalty, refundable taxes); ancillary / SSR refunds stay as
    // the cart computes them. When the engine can't be asked the cart's own figure is used, marked indicative.
    const engineRefund = async (targetPnr, couponIds, local) => {
        const selected = (targetPnr?.coupons || []).filter((c) => couponIds.includes(c.id));
        const engine = targetPnr?.id ? await fetchRefundQuote(targetPnr.id, selected) : { available: false, reason: 'No PNR' };
        const merged = withEngineRefund(local, engine);
        return {
            merged,
            raw: {
                selectedCouponIds: couponIds,
                ...(engine.available ? { pricingRefund: { quoteId: engine.quoteId, paxIds: engine.paxIds, prorated: engine.prorated } } : { indicative: true, indicativeReason: engine.reason }),
            },
            suffix: engine.available ? '' : ' (indicative)',
        };
    };
    const rerouteQueuing = React.useRef(false);
    const pastBookingIds = useMemo(() => getPnrBookingIds(pnrData), [pnrData]);
    // A Booking ID can span MULTIPLE PNRs now (Add-Flight spawns its own sibling PNR per flight,
    // sharing the checkout's Booking ID) — Order History needs every PNR that carries one of this
    // PNR's Booking IDs, not just this one, or a combined checkout's other flights go missing.
    const [allPnrsForHistory, setAllPnrsForHistory] = useState([]);
    useEffect(() => {
        let cancelled = false;
        if (!pastBookingIds.length) { setAllPnrsForHistory([]); return; }
        getPnrs().then((all) => { if (!cancelled) setAllPnrsForHistory(all || []); }).catch(() => {});
        return () => { cancelled = true; };
    }, [pastBookingIds.length, pnrData?.pnr]);
    const getSiblingPnrsForBookingId = (id) => allPnrsForHistory.filter(
        (p) => p.pnr !== pnrData?.pnr && getPnrBookingIds(p).includes(id)
    );
    const cartItems = useMemo(
        () => allCartItems.filter((i) => i.pnrCode === pnrData?.pnr),
        [allCartItems, pnrData?.pnr]
    );
    useEffect(() => {
        setSelectedItemIds((prev) => {
            const next = new Set();
            cartItems.forEach((i) => {
                if (prev.has(i.id) || !seenItemIdsRef.current.has(i.id)) next.add(i.id);
            });
            return next;
        });
        seenItemIdsRef.current = new Set(cartItems.map((i) => i.id));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cartItems.map((i) => i.id).join(',')]);
    const toggleItemSelected = (id) => setSelectedItemIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
    });
    const selectedCartItems = useMemo(() => cartItems.filter((i) => selectedItemIds.has(i.id)), [cartItems, selectedItemIds]);
    const segmentOptions = segments.map((s) => ({ id: s.id, label: s.route }));
    const passengerOptions = passengers.map((p, idx) => ({
        id: idx, label: `${p.firstName || ''} ${p.lastName || ''}`.trim() || `Passenger ${idx + 1}`,
    }));

    // Ancillaries and SSRs come from Inventory's catalogue. The Add Ancillary panel reads it for the chosen
    // segment and passenger (route, passenger-type and booking-cutoff rules); item quick actions for the trip.
    const ancillarySegment = segments.find((s) => s.route === ancillaryForm.segment) || segments[0] || null;
    const ancillaryPaxType = paxTypeCode(passengers[passengerOptions.find((o) => o.label === ancillaryForm.passenger)?.id]?.type);
    // Items from Inventory's catalogue, prices from Pricing (/ancillary-prices) in the PNR's currency.
    const ancillaryCatalog = useAncillaryCatalog(ancillarySegment, ancillaryPaxType, { currency: currencyCode });
    const tripCatalog = useAncillaryCatalog(segments[0] || null, '', { currency: currencyCode });
    const ssrCatalog = useSsrCatalog({ origin: segments[0]?.origin || '', destination: segments[0]?.destination || '', currency: currencyCode });
    const baggageProducts = (tripCatalog.categories.find((c) => c.kind === 'baggage')?.items || []).filter((i) => i.bookable);

    const formatMoney = (value) => `${currencyCode} ${formatAmount(value)}`;

    const handleCopyOrderNumber = () => {
        if (!pnrData?.pnr) return;
        navigator.clipboard?.writeText(pnrData.pnr).then(() => {
            setOrderNumberCopied(true);
            setTimeout(() => setOrderNumberCopied(false), 1500);
        }).catch(() => {});
    };

    // Checkout gate: every passenger this checkout would actually ticket/carry — the whole PNR
    // party if a FARE item is in cart, plus whoever's on each ADD_FLIGHT item — must have real
    // first/last name and a DOB before payment can proceed.
    const incompletePassengerNames = useMemo(() => {
        const names = new Set();
        const nameFor = (p, fallback) => `${p?.firstName || ''} ${p?.lastName || ''}`.trim() || fallback;
        if (selectedCartItems.some((i) => i.kind === 'FARE')) {
            passengers.forEach((p, idx) => {
                if (!isPassengerComplete(p)) names.add(nameFor(p, `Passenger ${idx + 1}`));
            });
        }
        selectedCartItems.filter((i) => i.kind === 'ADD_FLIGHT').forEach((item) => {
            (item.passengerList || []).forEach((entry) => {
                const p = entry.source === 'existing' ? passengers[entry.existingIndex] : entry;
                if (!isPassengerComplete(p)) names.add(nameFor(p, 'New Passenger'));
            });
        });
        return Array.from(names);
    }, [selectedCartItems, passengers]);

    // A freshly booked (not yet ticketed) PNR gets its own fare added to the cart automatically.
    // Covers every unpaid/pre-ticket status a PNR can be created with (BOOKED from the normal
    // search flow, ON_HOLD from a promoted waitlist, OPTION from a no-ticket hold) — only an
    // already-issued, cancelled, or refunded PNR should be excluded.
    useEffect(() => {
        const notCartable = ['Issued', 'TICKETED', 'CANCELLED', 'Cancelled', 'REFUNDED', 'PARTIALLY_REFUNDED'];
        if (!pnrData?.pnr || notCartable.includes(pnrData.status)) return;
        const fareAmount = Number(String(pnrData.totalAmount ?? '').replace(/,/g, '')) || 0;
        addToCart({
            id: `fare-${pnrData.pnr}`,
            kind: 'FARE',
            pnrCode: pnrData.pnr,
            label: 'Base Fare',
            passenger: `${passengers.length || 1} passenger(s)`,
            amount: fareAmount,
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pnrData?.pnr, pnrData?.status, pnrData?.totalAmount]);

    // Once reshopping an EXISTING segment (from this page) returns with a new flight picked,
    // queue the reroute. "Add Flight" (isAddition) is a completely separate, independent cart
    // addition — handled by the next effect below, not this one.
    useEffect(() => {
        if (!pnrData?.pnr || !rerouteContext || rerouteContext.pnrCode !== pnrData.pnr || !flightSelectionData) return;
        if (rerouteContext.isAddition) return;
        const alreadyQueued = cartItems.some((i) => i.kind === 'REROUTE');
        if (alreadyQueued || rerouteQueuing.current) return;
        // The flight-selection screens' onContinue payload carries fare at the TOP level
        // (`totalFare`) and route inside `selectedSegments[]` — `selectedFlight` is just the raw
        // flight-card object (id/duration/aircraft), it never has origin/destination/totalFare.
        const newSegments = flightSelectionData.selectedSegments || [];
        const newFare = Number(flightSelectionData.totalFare ?? flightSelectionData.totalAmount ?? flightSelectionData.price ?? 0);
        const newOrigin = newSegments[0]?.origin || flightSelectionData.origin || searchData?.route?.origin || '?';
        const newDestination = newSegments[newSegments.length - 1]?.destination || flightSelectionData.destination || searchData?.route?.destination || '?';
        const newRoute = `${newOrigin}-${newDestination}`;
        const oldFare = Number(rerouteContext.oldSegmentFare) || 0;
        const oldRoute = rerouteContext.deletedSegmentData?.route || 'Segment';
        // Pricing's /reissue-quote prices the whole new itinerary at today's fares: additional fare + taxes + the
        // change penalty (a lower new fare leaves a residual, not a refund). Without the engine: the old
        // fare difference + penalty, marked indicative.
        rerouteQueuing.current = true;
        fetchReissueQuote(pnrData.id, segments).then((q) => {
            const fallbackAmount = Math.max(0, newFare - oldFare) + (Number(rerouteContext.penalty) || (currencyCode === 'USD' ? 50 : 2500));
            addToCart({
                id: `reroute-${pnrData.pnr}-${rerouteContext.segmentKey || rerouteContext.deletedSegmentIndex}`,
                kind: 'REROUTE',
                pnrCode: pnrData.pnr,
                label: `Reroute: ${oldRoute} → ${newRoute}${q?.available ? '' : ' (indicative)'}`,
                passenger: `${passengers.length || 1} passenger(s)`,
                amount: q?.available ? Number(q.totalToCollect) || 0 : fallbackAmount,
                raw: q?.available
                    ? { pricingReissue: { quoteId: q.quoteId, newQuoteId: q.newQuoteId }, reissue: q }
                    : { indicative: true, indicativeReason: q?.reason },
            });
        }).finally(() => { rerouteQueuing.current = false; });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pnrData?.pnr, rerouteContext, flightSelectionData, cartItems, searchData]);

    // "Add Flight" returning from search/selection — an independent shopping-cart line item,
    // priced and passenger-scoped only for whoever was picked in the Add Flight panel (any
    // subset of existing passengers and/or brand-new ones), never touching the existing
    // itinerary. Clears the reroute hand-off immediately after queueing (rather than at
    // checkout, like a true reroute does) so it never lingers as a preview segment — it's a cart
    // item now, not part of the confirmed itinerary until paid for.
    useEffect(() => {
        if (!pnrData?.pnr || !rerouteContext?.isAddition || rerouteContext.pnrCode !== pnrData.pnr || !flightSelectionData) return;
        const newSegments = flightSelectionData.selectedSegments || [];
        const totalFare = Number(flightSelectionData.totalFare ?? flightSelectionData.totalAmount ?? flightSelectionData.price ?? 0);
        const baseFare = Number(flightSelectionData.baseFare ?? 0);
        const taxes = Number(flightSelectionData.taxes ?? 0);
        const newOrigin = newSegments[0]?.origin || flightSelectionData.origin || searchData?.route?.origin || '?';
        const newDestination = newSegments[newSegments.length - 1]?.destination || flightSelectionData.destination || searchData?.route?.destination || '?';
        const passengerList = rerouteContext.passengerList || [];
        const paxCount = searchData?.passengers
            ? (Number(searchData.passengers.adults) || 0) + (Number(searchData.passengers.children) || 0) + (Number(searchData.passengers.infants) || 0)
            : passengerList.length;
        // Per-passenger-type fares Pricing gave the selection (the new PNR is priced again by Pricing when it is created).
        const typeFares = flightSelectionData.fare?.pricing;
        const unitFares = typeFares ? {
            adult: typeFares.adult, child: typeFares.child, infant: typeFares.infant, tax: typeFares.tax,
        } : {
            adult: paxCount > 0 ? baseFare / paxCount : baseFare, child: paxCount > 0 ? baseFare / paxCount : baseFare, infant: 0,
            tax: paxCount > 0 ? taxes / paxCount : 0,
        };
        addToCart({
            id: `addflight-${pnrData.pnr}-${Date.now()}`,
            kind: 'ADD_FLIGHT',
            pnrCode: pnrData.pnr,
            label: `New Flight: ${newOrigin}-${newDestination}`,
            passenger: `${passengerList.length} passenger(s)`,
            amount: totalFare,
            flightData: {
                origin: newOrigin, destination: newDestination,
                date: newSegments[0]?.date || flightSelectionData.date,
                time: `${newSegments[0]?.depart || ''} - ${newSegments[newSegments.length - 1]?.arrive || ''}`,
                flightNumber: newSegments[0]?.flightNumber || '',
                duration: flightSelectionData.selectedFlight?.duration || '',
                class: newSegments[0]?.rbd || 'Economy',
                legs: inventoryLegs(newSegments),
            },
            passengerList,
            unitFares,
        });
        onClearReroute?.();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pnrData?.pnr, rerouteContext, flightSelectionData, searchData]);

    const addHistoryEntry = (historyArray, type, action, description, details = {}) => ([
        ...(historyArray || []),
        { type, action, description, timestamp: new Date().toISOString(), performedBy: user?.name || 'System', role: user?.role || 'SYSTEM', details },
    ]);

    const handleSaveSection = async (patch, historyAction = null) => {
        if (!canManagePnr(user, pnrData)) {
            alert('You do not have permission to modify this booking.');
            return;
        }
        if (!pnrData?.id) return;
        const updatedPatch = { ...patch };
        if (historyAction) {
            updatedPatch.bookingHistory = addHistoryEntry(
                pnrData?.bookingHistory || [], historyAction.type, historyAction.action, historyAction.description, historyAction.details
            );
        }
        try {
            const saved = await updatePnr(pnrData.id, { ...pnrData, ...updatedPatch });
            setPnrData(saved);
        } catch (err) {
            console.error('Error updating PNR:', err);
            alert(`Failed to save changes.${err?.refused ? ` ${err.message}` : ''}`);
        }
    };

    // "Reshop Flight" on a segment — same reroute hand-off Booking Management's Modify button
    // uses, just triggered from here and tagged to return to this page once a flight is picked.
    const handleReshopSegment = (seg, idx) => {
        if (/flown/i.test(String(seg?.status || ''))) return;
        const segmentFareData = pnrData?.fareBreakdown?.segments?.[idx];
        let segmentBaseTotal = 0;
        let segmentTaxTotal = 0;
        if (segmentFareData) {
            segmentBaseTotal = (segmentFareData.passengers || []).reduce((acc, p) => acc + (Number(p.fare) || 0), 0);
            segmentTaxTotal = (segmentFareData.passengers || []).reduce((acc, p) => acc + (Number(p.tax) || 0), 0);
        }
        const segmentTotal = segmentBaseTotal + segmentTaxTotal;
        const segmentKey = segmentFareData?.segmentId || segmentFareData?.id || seg?.id || seg?.route;
        const penalty = getSegPenalty(segmentKey, segmentBaseTotal);
        onReroute?.({
            pnrCode: pnrData?.pnr,
            deletedSegmentIndex: idx,
            deletedSegmentData: seg,
            segmentKey,
            oldSegmentFare: segmentTotal,
            oldBaseFare: segmentBaseTotal,
            oldTax: segmentTaxTotal,
            originalTotal: Number(String(pnrData?.totalAmount || '0').replace(/,/g, '')),
            penalty,
            returnTo: 'cart',
        });
    };

    // Plain delete of one flight — "reshopping" here isn't a locked 1:1 swap, it's the cart:
    // add any flight, remove any flight, independently. A ticketed segment queues a refund for
    // its coupons (same math the Order History per-segment remove uses); an unticketed one has
    // nothing to refund, so it's just spliced out of the itinerary and saved immediately.
    const handleRemoveSegment = async (seg, idx) => {
        if (/flown/i.test(String(seg?.status || ''))) {
            alert('This flight has already flown — it cannot be removed.');
            return;
        }
        const segmentFareData = pnrData?.fareBreakdown?.segments?.[idx];
        const segmentKey = segmentFareData?.segmentId || segmentFareData?.id || seg?.id || seg?.route;
        const couponIds = (pnrData?.coupons || []).filter((c) => c.segmentKey === segmentKey).map((c) => c.id);
        if (!couponIds.length) {
            if (!window.confirm(`Remove ${seg.route} from this itinerary? It hasn't been ticketed yet, so there's nothing to refund.`)) return;
            const nextSegments = segments.filter((_, i) => i !== idx);
            const nextFareSegments = (pnrData?.fareBreakdown?.segments || []).filter((_, i) => i !== idx);
            await handleSaveSection(
                { segments: nextSegments, fareBreakdown: { ...(pnrData?.fareBreakdown || {}), segments: nextFareSegments } },
                { type: 'SEGMENT_REMOVED', action: 'Remove Flight', description: `Removed unticketed flight ${seg.route} from the itinerary.` }
            );
            return;
        }
        const result = computeRefundForCoupons(couponIds, {
            coupons: pnrData?.coupons || [], fareBreakdownBySegment, ancillaries: pnrData?.ancillaries || [],
            emdRecords: pnrData?.emdRecords || [], ssrs: pnrData?.ssrs || [], getSegmentPenalty: getSegPenalty,
        });
        const { merged, raw, suffix } = await engineRefund(pnrData, couponIds, result);
        addToCart({
            id: `refund-seg-${pnrData.pnr}-${segmentKey}`,
            kind: 'REFUND',
            pnrCode: pnrData.pnr,
            label: `Refund: ${seg.route}${suffix}`,
            passenger: `${passengers.length || 1} passenger(s)`,
            amount: -merged.refundableTotal,
            raw,
        });
    };

    // Pure "build + add" logic, shared by the one global (unscoped) Ancillary/SSR form below and
    // the new per-item drawer mini-forms (which just supply a scoped segment/passenger).
    // Old ancillary types, kept on the cart item for the screens that group by them.
    const ANCILLARY_TYPE_OF_KIND = { baggage: 'Baggage', meal: 'Meals', seat: 'Seat', lounge: 'Lounge' };
    const addAncillaryItemToCart = ({ product, segment, passenger, quantity, remarks }) => {
        if (!product || !passenger) {
            alert('Select an ancillary and a passenger.');
            return false;
        }
        if (!product.bookable) {
            alert(`${product.name} can't be sold on this flight: ${product.reason}`);
            return false;
        }
        const qty = Math.max(1, Math.min(Number(quantity || 1), product.maxPieces || 10));
        const price = Number(product.price || 0);
        const amount = qty * price;
        const category = [...ancillaryCatalog.categories, ...tripCatalog.categories].find((c) => c.items.some((i) => i.id === product.id));
        const type = ANCILLARY_TYPE_OF_KIND[category?.kind] || category?.name || 'Ancillary';
        addToCart({
            id: `anc-draft-${Date.now()}`,
            kind: 'ANCILLARY',
            pnrCode: pnrData.pnr,
            label: qty > 1 ? `${product.name} × ${qty}` : product.name,
            passenger,
            segment,
            amount,
            raw: {
                type, segment, passenger,
                passengers: [passenger], quantity: qty, unitPrice: price, amountPerPassenger: amount,
                remarks,
                // Inventory product
                ancillaryId: product.id, code: product.code, name: product.name, category: category?.name,
                currency: product.currency, description: product.description,
            },
        });
        return true;
    };

    const addSsrItemToCart = ({ code, segment, passenger, status, remarks }) => {
        if (!code || !passenger) {
            alert('Choose an SSR code and a passenger.');
            return false;
        }
        const ssrCode = ssrCatalog.codes.find((c) => c.code === code);
        const description = ssrCode?.description;
        // Most SSRs are free; a chargeable one (e.g. UMNIR, PETC) has its Pricing price.
        const amount = Number(ssrCode?.price) || 0;
        addToCart({
            id: `ssr-draft-${Date.now()}`,
            kind: 'SSR',
            pnrCode: pnrData.pnr,
            label: description ? `${code} · ${description}` : code,
            passenger,
            segment,
            amount,
            raw: { id: `ssr-${Date.now()}`, code, description, segment, passenger, status, remarks, amount, currency: ssrCode?.currency || currencyCode },
        });
        return true;
    };

    const handleAddAncillaryToCart = () => {
        if (addAncillaryItemToCart(ancillaryForm)) {
            setAncillaryForm((prev) => ({ ...prev, product: null, quantity: 1, remarks: '' }));
            setIsAncillaryFormOpen(false);
        }
    };

    const handleAddSsrToCart = () => {
        if (addSsrItemToCart(ssrForm)) {
            setSsrForm((prev) => ({ ...prev, remarks: '' }));
            setIsSsrFormOpen(false);
        }
    };

    // Per-item drawer draft helpers (FARE/ADD_FLIGHT rows) — a small, item-scoped Ancillary/SSR
    // form rather than the one shared unscoped form above.
    const getItemAncillaryDraft = (item) => itemAncillaryDrafts[item.id] || { product: null, passenger: '', quantity: 1, remarks: '' };
    const setItemAncillaryDraft = (itemId, patch) => setItemAncillaryDrafts((prev) => ({
        ...prev, [itemId]: { ...getItemAncillaryDraft({ id: itemId }), ...patch },
    }));
    const getItemSsrDraft = (item) => itemSsrDrafts[item.id] || { code: '', passenger: '', status: 'HK', remarks: '' };
    const setItemSsrDraft = (itemId, patch) => setItemSsrDrafts((prev) => ({
        ...prev, [itemId]: { ...getItemSsrDraft({ id: itemId }), ...patch },
    }));

    // The passenger names an item's own mini-form may choose from — every PNR passenger for the
    // Base Fare item, or just this ADD_FLIGHT item's own (existing + brand-new) passengers.
    const getItemPassengerNames = (item) => {
        if (item.kind === 'ADD_FLIGHT') {
            return (item.passengerList || []).map((entry) => (
                entry.source === 'existing'
                    ? (`${passengers[entry.existingIndex]?.firstName || ''} ${passengers[entry.existingIndex]?.lastName || ''}`.trim() || `Passenger ${entry.existingIndex + 1}`)
                    : (`${entry.firstName || ''} ${entry.lastName || ''}`.trim() || 'New Passenger')
            ));
        }
        return passengerOptions.map((p) => p.label);
    };
    const getItemSegmentLabel = (item) => (
        item.kind === 'ADD_FLIGHT' ? `${item.flightData?.origin || '?'}-${item.flightData?.destination || '?'}` : ''
    );

    const handleAddItemAncillary = (item) => {
        const draft = getItemAncillaryDraft(item);
        if (addAncillaryItemToCart({ ...draft, segment: getItemSegmentLabel(item) })) {
            setItemAncillaryDrafts((prev) => ({ ...prev, [item.id]: { ...draft, passenger: '', remarks: '' } }));
        }
    };
    const handleAddItemSsr = (item) => {
        const draft = getItemSsrDraft(item);
        if (addSsrItemToCart({ ...draft, segment: getItemSegmentLabel(item) })) {
            setItemSsrDrafts((prev) => ({ ...prev, [item.id]: { ...draft, remarks: '' } }));
        }
    };

    // Base Fare drawer — edits the PNR's real passenger records (title/name/type/dob). Lazily
    // seeds the draft from `passengers` on first edit, inside the updater itself so it's never
    // racing the `setPassengersDraft` that creates it.
    const handlePassengerDraftChange = (idx, field, value) => {
        setPassengersDraft((prev) => {
            const base = prev || passengers.map((p) => ({ ...p }));
            return base.map((p, i) => (i === idx ? { ...p, [field]: value } : p));
        });
    };
    const handleSavePassengersDraft = async () => {
        if (!passengersDraft) return;
        await handleSaveSection({ passengers: passengersDraft });
        setPassengersDraft(null);
    };

    // ADD_FLIGHT drawer — edits only that item's own brand-new (`source: 'new'`) passenger
    // entries; `existing` entries point at a real PNR passenger, edited via the Fare drawer above.
    const getAddFlightPassengerDraft = (itemId, idx, entry) => addFlightPassengerDrafts[`${itemId}-${idx}`] || entry;
    const handleAddFlightPassengerDraftChange = (itemId, idx, entry, field, value) => {
        const key = `${itemId}-${idx}`;
        setAddFlightPassengerDrafts((prev) => ({ ...prev, [key]: { ...(prev[key] || entry), [field]: value } }));
    };
    const handleSaveAddFlightPassenger = (item, idx) => {
        const key = `${item.id}-${idx}`;
        const draft = addFlightPassengerDrafts[key];
        if (!draft) return;
        const patchedList = (item.passengerList || []).map((entry, i) => (i === idx ? { ...entry, ...draft } : entry));
        addToCart({ ...item, passengerList: patchedList });
        setAddFlightPassengerDrafts((prev) => { const next = { ...prev }; delete next[key]; return next; });
    };

    // `targetPnr` defaults to the PNR this page is open on, but Order History now shows every
    // sibling PNR sharing a Booking ID too (an Add-Flight-spawned flight lives on its own PNR) —
    // removing one of THOSE queues the refund against its own record, not the page's PNR.
    const handleRemoveOrderItem = async (bookingId, item, targetPnr = pnrData) => {
        if (!targetPnr) return;
        const isOwnPnr = targetPnr?.pnr === pnrData?.pnr;
        const targetFareBreakdownBySegment = isOwnPnr ? fareBreakdownBySegment : buildFareBreakdownBySegment(targetPnr);
        const targetGetSegPenalty = (segmentKey, baseFareTotal) => getSegmentPenalty(targetPnr, segmentKey, baseFareTotal, isOwnPnr ? rerouteContext : null);
        if (item.kind === 'FARE') {
            if (!item.removable) return;
            const result = computeRefundForCoupons(item.couponIds, {
                coupons: targetPnr?.coupons || [], fareBreakdownBySegment: targetFareBreakdownBySegment, ancillaries: targetPnr?.ancillaries || [],
                emdRecords: targetPnr?.emdRecords || [], ssrs: targetPnr?.ssrs || [], getSegmentPenalty: targetGetSegPenalty,
            });
            const { merged, raw, suffix } = await engineRefund(targetPnr, item.couponIds, result);
            addToCart({
                id: `refund-${bookingId}-${item.couponIds.join('-')}`,
                kind: 'REFUND',
                pnrCode: targetPnr.pnr,
                label: `Refund: ${item.label}${suffix}`,
                passenger: item.detail,
                amount: -merged.refundableTotal,
                raw,
            });
            if (!isOwnPnr) alert(`Refund queued for PNR ${targetPnr.pnr} — settle it from that PNR's own cart, or the global Cart page.`);
            return;
        }
        if (item.kind === 'ANCILLARY' && item.removable) {
            addToCart({
                id: `ancrefund-${item.ancillaryId}`, kind: 'ANCILLARY_REFUND', pnrCode: targetPnr.pnr,
                label: `Refund: ${item.label}`, passenger: item.detail, amount: -item.amount,
                raw: { ancillaryId: item.ancillaryId, emdId: item.emdId },
            });
            if (!isOwnPnr) alert(`Refund queued for PNR ${targetPnr.pnr} — settle it from that PNR's own cart, or the global Cart page.`);
        } else if (item.kind === 'SSR' && item.removable) {
            addToCart({
                id: `ssrremove-${item.ssrId}`, kind: 'SSR_REMOVE', pnrCode: targetPnr.pnr,
                label: `Remove SSR: ${item.label}`, passenger: item.detail, amount: 0,
                raw: { ssrId: item.ssrId },
            });
            if (!isOwnPnr) alert(`Removal queued for PNR ${targetPnr.pnr} — settle it from that PNR's own cart, or the global Cart page.`);
        }
    };

    // Self-contained checkout (no shared engine with BookingManagement.jsx — see plan notes on
    // that trade-off). Covers: fresh ticketing, reroute reissuance, ancillaries, SSRs, and
    // refunds (whole-ticket, per-segment, or per-ancillary). Split PNR stays Booking-Management-
    // only; it isn't offered from this trimmed page.
    const handleCartCheckout = async () => {
        // Only the checked items settle now; anything left unchecked stays in this PNR's cart.
        const cartItems = selectedCartItems;
        const fareItem = cartItems.find((i) => i.kind === 'FARE');
        const rerouteItem = cartItems.find((i) => i.kind === 'REROUTE');
        const ticketItem = fareItem || rerouteItem;
        const addFlightItems = cartItems.filter((i) => i.kind === 'ADD_FLIGHT');
        const ancillaryItems = cartItems.filter((i) => i.kind === 'ANCILLARY');
        const ssrItems = cartItems.filter((i) => i.kind === 'SSR');
        const refundItem = cartItems.find((i) => i.kind === 'REFUND');
        const ancillaryRefundItems = cartItems.filter((i) => i.kind === 'ANCILLARY_REFUND');
        const ssrRemoveItems = cartItems.filter((i) => i.kind === 'SSR_REMOVE');
        if (!ticketItem && !addFlightItems.length && !ancillaryItems.length && !ssrItems.length && !refundItem && !ancillaryRefundItems.length && !ssrRemoveItems.length) return;
        if ((paymentForm.method === 'Card' || paymentForm.method === 'Online') && !paymentForm.transactionId) {
            alert('Transaction ID is required for card/online payments.');
            return;
        }
        if (incompletePassengerNames.length > 0) {
            alert(`Complete passenger details (name + DOB) before checkout: ${incompletePassengerNames.join(', ')}`);
            return;
        }
        if (!canManagePnr(user, pnrData)) {
            alert('You do not have permission to modify this booking.');
            return;
        }
        if (ticketItem) {
            if (isRefundedStatus) { alert('This PNR has been refunded. Issuing is not allowed.'); return; }
            if (timeLimits.length > 0 && isTimeLimitExpired) { alert('Time limit expired. Ticketing is not allowed for this PNR.'); return; }
        }

        // Reuse the same Booking ID already shown throughout the cart (assigned the moment the
        // cart had anything in it) rather than generating a new one now.
        const bookingId = pendingBookingId || generateBookingId();
        // Add-Flight items never touch this PNR's own segments/passengers/coupons anymore — each
        // becomes its own brand-new sibling PNR (buildAddFlightChildPnr), sharing this bookingId.
        const { ticketPatch, childPnrs, ticketNumber } = computeTicketAndAddFlightCheckout({
            pnrData, currentSegments: segments, cartItems, paymentForm, bookingId,
        });
        const { patch: ancillarySsrRefundPatch, refundNextStatus } = computeAncillarySsrRefundPatch({
            pnrData, cartItems, paymentForm, bookingId,
        });

        if (rerouteItem && onClearReroute) onClearReroute();
        await Promise.all(childPnrs.map((child) => createPnr(child)));

        const totalAmount = cartItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
        const descriptionParts = [
            fareItem ? `Ticket ${ticketNumber} issued` : null,
            rerouteItem ? `Reroute processed (ticket ${ticketNumber} reissued)` : null,
            addFlightItems.length ? `${addFlightItems.length} new PNR(s) created for added flight(s)` : null,
            ancillaryItems.length ? `${ancillaryItems.length} ancillary item(s) paid` : null,
            ssrItems.length ? `${ssrItems.length} SSR(s) added` : null,
            refundItem ? `refund processed for ${refundItem.raw?.selectedCouponIds?.length || 0} coupon(s)` : null,
            ancillaryRefundItems.length ? `${ancillaryRefundItems.length} ancillary refund(s) processed` : null,
            ssrRemoveItems.length ? `${ssrRemoveItems.length} SSR(s) removed` : null,
        ].filter(Boolean);

        await handleSaveSection({
            ...(ticketPatch || {}), ...ancillarySsrRefundPatch, bookingId,
        }, {
            type: 'CART_CHECKOUT_COMPLETED',
            action: 'Cart Checkout',
            description: `Order ${bookingId}: ${descriptionParts.join(', ')} in one checkout. Net total: ${totalAmount} ${currencyCode}`,
            details: {
                'Order ID': bookingId,
                ...(ticketItem ? { 'Ticket Number': ticketNumber } : {}),
                ...(addFlightItems.length ? { 'New PNRs Created': childPnrs.map((c) => c.pnr).join(', ') } : {}),
                'Ancillary Items': ancillaryItems.length,
                'SSR Items': ssrItems.length,
                ...(refundItem ? { 'Refund Amount': -refundItem.amount, 'Refund Status': refundNextStatus } : {}),
                'Net Total': totalAmount, 'Payment Method': paymentForm.method, 'Transaction ID': paymentForm.transactionId || '-',
            },
        });

        alert(`Checkout complete. Order ID: ${bookingId}${childPnrs.length ? ` (new PNR(s): ${childPnrs.map((c) => c.pnr).join(', ')})` : ''}`);
        const paidIds = new Set(cartItems.map((item) => item.id));
        cartItems.forEach((item) => removeFromCart(item.id));
        setPaymentForm({ method: 'Cash', transactionId: '' });
        // pendingBookingId is cart-wide, not per-PNR — check the whole cart (every PNR), not just
        // this one, before deciding the spent id needs replacing for what's left behind.
        if (allCartItems.some((i) => !paidIds.has(i.id))) {
            refreshPendingBookingId();
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[var(--bg-page)] theme-container">
                <Header onQuickSale={onQuickSale} onBookingClick={onBookingClick} onSearchClick={onSearchClick} onCashboxClick={onCashboxClick} activeTab="booking" />
                <main className="container mt-8"><div className="card p-10 text-center text-slate-400 text-sm">Loading booking…</div></main>
            </div>
        );
    }
    if (!pnrData) {
        return (
            <div className="min-h-screen bg-[var(--bg-page)] theme-container">
                <Header onQuickSale={onQuickSale} onBookingClick={onBookingClick} onSearchClick={onSearchClick} onCashboxClick={onCashboxClick} activeTab="booking" />
                <main className="container mt-8"><div className="card p-10 text-center text-slate-400 text-sm">PNR {pnrCode} not found.</div></main>
            </div>
        );
    }

    const cartTotal = cartItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const selectedTotal = selectedCartItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    // Fare/Taxes broken out explicitly (not just a lump "Fare: X" per kind) — the Base Fare item
    // draws its split from the PNR's real fareBreakdown, each ADD_FLIGHT item from its own
    // stored per-type unit fares. Anything else (Ancillary/SSR/Refund/Reroute) has no fare/tax
    // split of its own, so it stays listed by kind as before.
    let fareTotal = 0;
    let taxTotal = 0;
    if (cartItems.some((i) => i.kind === 'FARE')) {
        const b = getFareTaxBreakdown(pnrData);
        fareTotal += b.fare;
        taxTotal += b.tax;
    }
    cartItems.filter((i) => i.kind === 'ADD_FLIGHT').forEach((item) => {
        const b = getAddFlightBreakdown(item, pnrData);
        fareTotal += b.fare;
        taxTotal += b.tax;
    });
    const otherTotalsByKind = cartItems
        .filter((i) => i.kind !== 'FARE' && i.kind !== 'ADD_FLIGHT')
        .reduce((acc, item) => {
            acc[item.kind] = (acc[item.kind] || 0) + (Number(item.amount) || 0);
            return acc;
        }, {});
    const fareRouteSummary = segments.map((s) => s.route).filter(Boolean).join(', ');
    const overviewOrigin = segments[0]?.origin || '?';
    const overviewDestination = segments[segments.length - 1]?.destination || overviewOrigin;

    return (
        <div className="min-h-screen bg-slate-50 theme-container relative overflow-hidden">
            <Header onQuickSale={onQuickSale} onBookingClick={onBookingClick} onSearchClick={onSearchClick} onCashboxClick={onCashboxClick} activeTab="booking" />
            <main className="container mt-10 relative z-10 pb-16">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-1">
                    <h1 className="text-3xl font-bold text-slate-900">My Cart</h1>
                    <button onClick={() => onViewPNR?.({ pnr: pnrData.pnr })} className="text-xs font-semibold text-slate-500 hover:underline">
                        View full booking details →
                    </button>
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-600 mb-8 flex-wrap">
                    <span>PNR: <span className="font-bold text-slate-900">{pnrData.pnr}</span></span>
                    <button onClick={handleCopyOrderNumber} className="text-slate-400 hover:text-slate-700" title="Copy PNR">
                        {orderNumberCopied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                    </button>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 uppercase">{pnrData.status}</span>
                    {cartItems.length > 0 && pendingBookingId ? (
                        <span className="text-xs text-slate-400">· Booking ID (on checkout): <span className="font-semibold text-slate-600">{pendingBookingId}</span></span>
                    ) : pnrData.bookingId ? (
                        <span className="text-xs text-slate-400">· Order ID: {pnrData.bookingId}</span>
                    ) : null}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                <div className="lg:col-span-2 space-y-5">

                {/* Add Ancillary / SSR — from Inventory's catalogue */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className={`card overflow-hidden ${isAncillaryFormOpen ? 'md:col-span-2' : ''}`}>
                        <button onClick={() => setIsAncillaryFormOpen((v) => !v)} className="w-full px-5 py-3 bg-slate-50 border-b border-slate-200 font-bold text-sm text-slate-800 flex items-center justify-between">
                            <span className="flex items-center gap-1.5"><Plus size={14} /> Add Ancillary</span>
                            {isAncillaryFormOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </button>
                        {isAncillaryFormOpen && (
                            <div className="p-5 space-y-3">
                                <div className="grid grid-cols-2 gap-3">
                                    <label className="text-[11px] font-semibold text-slate-500">Flight
                                        <select value={ancillaryForm.segment} onChange={(e) => setAncillaryForm((prev) => ({ ...prev, segment: e.target.value, product: null }))} className="mt-1 w-full h-9 border rounded px-2 text-sm bg-white font-normal text-slate-800">
                                            <option value="">All Segments</option>
                                            {segmentOptions.map((s) => <option key={s.id} value={s.label}>{s.label}</option>)}
                                        </select>
                                    </label>
                                    <label className="text-[11px] font-semibold text-slate-500">Passenger
                                        <select value={ancillaryForm.passenger} onChange={(e) => setAncillaryForm((prev) => ({ ...prev, passenger: e.target.value, product: null }))} className="mt-1 w-full h-9 border rounded px-2 text-sm bg-white font-normal text-slate-800">
                                            <option value="">Select Passenger</option>
                                            {passengerOptions.map((p) => <option key={p.id} value={p.label}>{p.label}</option>)}
                                        </select>
                                    </label>
                                </div>
                                <AncillaryPicker
                                    categories={ancillaryCatalog.categories}
                                    loading={ancillaryCatalog.loading}
                                    error={ancillaryCatalog.error}
                                    value={ancillaryForm.product}
                                    onSelect={(product) => setAncillaryForm((prev) => ({ ...prev, product, quantity: 1 }))}
                                />
                                {ancillaryForm.product && (
                                    <div className="rounded-lg border border-[#147a8c]/30 bg-[#147a8c]/5 p-3 space-y-2">
                                        <div className="flex items-center justify-between gap-3">
                                            <div className="min-w-0">
                                                <div className="text-sm font-semibold text-slate-800 truncate">{ancillaryForm.product.name}</div>
                                                <div className="text-[11px] text-slate-500">
                                                    {ancillaryForm.product.code}
                                                    {ancillaryForm.product.closesAt && <> · booking closes {new Date(ancillaryForm.product.closesAt).toLocaleString()}</>}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                <label className="text-[11px] text-slate-500">Qty</label>
                                                <input
                                                    type="number" min={1} max={ancillaryForm.product.maxPieces || 10} value={ancillaryForm.quantity}
                                                    onChange={(e) => setAncillaryForm((prev) => ({ ...prev, quantity: e.target.value }))}
                                                    className="w-14 h-8 border rounded px-2 text-sm bg-white"
                                                />
                                                <span className="text-sm font-bold text-slate-900 whitespace-nowrap">
                                                    {ancillaryForm.product.currency} {(Number(ancillaryForm.product.price) * Math.max(1, Math.min(Number(ancillaryForm.quantity || 1), ancillaryForm.product.maxPieces || 10))).toLocaleString('en-US')}
                                                </span>
                                            </div>
                                        </div>
                                        <input type="text" value={ancillaryForm.remarks} onChange={(e) => setAncillaryForm((prev) => ({ ...prev, remarks: e.target.value }))} placeholder="Remarks (optional)" className="w-full h-9 border rounded px-2 text-sm bg-white" />
                                    </div>
                                )}
                                <button
                                    onClick={handleAddAncillaryToCart}
                                    disabled={!ancillaryForm.product || !ancillaryForm.passenger}
                                    className="w-full py-2 rounded-lg text-sm font-semibold bg-[#147a8c] text-white hover:bg-[#0f6a79] disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {!ancillaryForm.passenger ? 'Select a passenger' : !ancillaryForm.product ? 'Choose an ancillary' : 'Add to Cart'}
                                </button>
                            </div>
                        )}
                    </div>

                    <div className={`card overflow-hidden ${isSsrFormOpen ? 'md:col-span-2' : ''}`}>
                        <button onClick={() => setIsSsrFormOpen((v) => !v)} className="w-full px-5 py-3 bg-slate-50 border-b border-slate-200 font-bold text-sm text-slate-800 flex items-center justify-between">
                            <span className="flex items-center gap-1.5"><Plus size={14} /> Add SSR</span>
                            {isSsrFormOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </button>
                        {isSsrFormOpen && (
                            <div className="p-5 space-y-3">
                                <div className="grid grid-cols-3 gap-3">
                                    <label className="text-[11px] font-semibold text-slate-500">Flight
                                        <select value={ssrForm.segment} onChange={(e) => setSsrForm((prev) => ({ ...prev, segment: e.target.value }))} className="mt-1 w-full h-9 border rounded px-2 text-sm bg-white font-normal text-slate-800">
                                            <option value="">All Segments</option>
                                            {segmentOptions.map((s) => <option key={s.id} value={s.label}>{s.label}</option>)}
                                        </select>
                                    </label>
                                    <label className="text-[11px] font-semibold text-slate-500">Passenger
                                        <select value={ssrForm.passenger} onChange={(e) => setSsrForm((prev) => ({ ...prev, passenger: e.target.value }))} className="mt-1 w-full h-9 border rounded px-2 text-sm bg-white font-normal text-slate-800">
                                            <option value="">Select Passenger</option>
                                            {passengerOptions.map((p) => <option key={p.id} value={p.label}>{p.label}</option>)}
                                        </select>
                                    </label>
                                    <label className="text-[11px] font-semibold text-slate-500">Status
                                        <select value={ssrForm.status} onChange={(e) => setSsrForm((prev) => ({ ...prev, status: e.target.value }))} className="mt-1 w-full h-9 border rounded px-2 text-sm bg-white font-normal text-slate-800">
                                            {[['HK', 'HK · Confirmed'], ['HN', 'HN · Requested'], ['KK', 'KK · Confirmed by airline'], ['RR', 'RR · Reconfirmed']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                                        </select>
                                    </label>
                                </div>
                                <SsrPicker
                                    groups={ssrCatalog.groups}
                                    codes={ssrCatalog.codes}
                                    loading={ssrCatalog.loading}
                                    error={ssrCatalog.error}
                                    pricingNote={ssrCatalog.pricingNote}
                                    value={ssrForm.code}
                                    onChange={(code) => setSsrForm((prev) => ({ ...prev, code }))}
                                />
                                <input type="text" value={ssrForm.remarks} onChange={(e) => setSsrForm((prev) => ({ ...prev, remarks: e.target.value }))} placeholder="Remarks (optional)" className="w-full h-9 border rounded px-2 text-sm" />
                                <button
                                    onClick={handleAddSsrToCart}
                                    disabled={!ssrForm.code || !ssrForm.passenger}
                                    className="w-full py-2 rounded-lg text-sm font-semibold bg-[#147a8c] text-white hover:bg-[#0f6a79] disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {!ssrForm.passenger ? 'Select a passenger' : !ssrForm.code ? 'Choose an SSR code' : 'Add to Cart'}
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* Live cart */}
                <div className="card overflow-hidden">
                    <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 font-bold text-sm text-slate-800">Cart Items</div>
                    {cartItems.length === 0 ? (
                        <div className="px-5 py-6 text-center text-xs text-slate-400">Add ancillaries/SSRs above, or remove an item from Order History, to build the cart.</div>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {cartItems.map((item) => {
                                const isExpandable = item.kind === 'FARE' || item.kind === 'ADD_FLIGHT';
                                const isExpanded = isExpandable && expandedCartItemId === item.id;
                                const itemPassengerNames = isExpandable ? getItemPassengerNames(item) : [];
                                const itemLegs = item.kind === 'FARE'
                                    ? segments.map((seg, i) => ({
                                        key: seg.id || i, label: seg.route, date: seg.date,
                                        origin: seg.origin, destination: seg.destination, time: seg.time,
                                        duration: seg.duration, flightNumber: seg.flightNumber, arrivalTime: seg.arrivalTime,
                                        departureTerminal: seg.departureTerminal, arrivalTerminal: seg.arrivalTerminal,
                                    }))
                                    : item.kind === 'ADD_FLIGHT'
                                        ? [{
                                            key: 'leg-0', label: `${item.flightData?.origin || '?'} to ${item.flightData?.destination || '?'}`,
                                            date: item.flightData?.date, origin: item.flightData?.origin, destination: item.flightData?.destination,
                                            time: item.flightData?.time, duration: item.flightData?.duration, flightNumber: item.flightData?.flightNumber,
                                            arrivalTime: item.flightData?.arrivalTime,
                                            departureTerminal: item.flightData?.departureTerminal, arrivalTerminal: item.flightData?.arrivalTerminal,
                                        }]
                                        : [];
                                const activeLegIndex = Math.min(activeLegByItem[item.id] || 0, Math.max(itemLegs.length - 1, 0));
                                const activeLeg = itemLegs[activeLegIndex];
                                const itemGuestEntries = item.kind === 'FARE'
                                    ? (passengersDraft || passengers).map((p, idx) => ({ key: `${item.id}-p-${idx}`, p, editable: true, idx, source: 'fare' }))
                                    : item.kind === 'ADD_FLIGHT'
                                        ? (item.passengerList || []).map((entry, idx) => ({
                                            key: `${item.id}-p-${idx}`,
                                            p: entry.source === 'existing' ? passengers[entry.existingIndex] : getAddFlightPassengerDraft(item.id, idx, entry),
                                            editable: entry.source === 'new', idx, source: 'addflight', entry,
                                        }))
                                        : [];
                                return (
                                    <div key={item.id}>
                                        <div className="px-5 py-3 flex items-center gap-3">
                                            <input
                                                type="checkbox"
                                                checked={selectedItemIds.has(item.id)}
                                                onChange={() => toggleItemSelected(item.id)}
                                                className="w-4 h-4 accent-[#147a8c] shrink-0"
                                                title="Include in this payment"
                                            />
                                            <div className="w-11 h-11 shrink-0 rounded-xl bg-[#147a8c]/10 flex items-center justify-center text-[#147a8c]">
                                                {['FARE', 'ADD_FLIGHT', 'REROUTE'].includes(item.kind) ? <Plane size={18} />
                                                    : item.kind === 'ANCILLARY' ? <Luggage size={18} />
                                                        : item.kind === 'SSR' ? <ShieldCheck size={18} />
                                                            : <Ban size={18} />}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => isExpandable && setExpandedCartItemId(isExpanded ? null : item.id)}
                                                className={`flex-1 text-left min-w-0 ${isExpandable ? '' : 'cursor-default'}`}
                                            >
                                                <div className="flex items-center gap-1.5">
                                                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${CART_KIND_BADGE_CLASS[item.kind] || 'bg-slate-100 text-slate-600'}`}>
                                                        {CART_KIND_LABELS[item.kind] || item.kind}
                                                    </span>
                                                    <span className="text-sm font-semibold text-slate-800">{item.kind === 'FARE' ? (fareRouteSummary || item.label) : item.label}</span>
                                                    {isExpandable && (isExpanded ? <ChevronUp size={13} className="text-slate-400" /> : <ChevronDown size={13} className="text-slate-400" />)}
                                                </div>
                                                <div className="text-xs text-slate-500 mt-0.5">{item.passenger || '-'}</div>
                                            </button>
                                            <div className="flex items-center gap-4">
                                                <TimeLimitControl
                                                    timeLimits={pnrData?.timeLimits}
                                                    onSave={pnrData && canManagePnr(user, pnrData) ? savePnrTimeLimit : undefined}
                                                    readOnly={!pnrData || isTimeLimitLocked(pnrData)}
                                                    readOnlyReason={pnrData && isTimeLimitLocked(pnrData) ? String(pnrData.status).toLowerCase() : ''}
                                                />
                                                <span className="text-sm font-semibold text-slate-800 whitespace-nowrap">
                                                    {['SSR', 'SSR_REMOVE'].includes(item.kind) ? 'Free' : formatAmount(item.amount)}
                                                </span>
                                                <button onClick={() => removeFromCart(item.id)} className="text-slate-400 hover:text-rose-600" title="Remove from cart">
                                                    <X size={16} />
                                                </button>
                                            </div>
                                        </div>

                                        {isExpanded && (
                                            <div className="px-5 pb-5 bg-slate-50/60 border-t border-slate-100">
                                                {/* Action pills */}
                                                <div className="flex flex-wrap gap-2 pt-4 pb-1">
                                                    <button
                                                        onClick={() => alert('Seat selection needs the seat map — please use Booking Management for seat ancillaries.')}
                                                        className="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                                                    >
                                                        Choose seats
                                                    </button>
                                                    <button
                                                        onClick={() => {
                                                            setItemAncillaryDraft(item.id, { product: null });
                                                            setActiveQuickAction((prev) => ({ ...prev, [item.id]: prev[item.id] === 'bags' ? null : 'bags' }));
                                                        }}
                                                        className="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                                                    >
                                                        Add bags
                                                    </button>
                                                    <button
                                                        onClick={() => setActiveQuickAction((prev) => ({ ...prev, [item.id]: prev[item.id] === 'ssr' ? null : 'ssr' }))}
                                                        className="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                                                    >
                                                        Add SSR
                                                    </button>
                                                    <button
                                                        disabled={!(item.kind === 'FARE' && isTicketed)}
                                                        onClick={() => handleReshopSegment(segments[activeLegIndex], activeLegIndex)}
                                                        className="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-slate-200 text-slate-400 disabled:cursor-not-allowed enabled:text-slate-700 enabled:hover:bg-slate-50"
                                                    >
                                                        Change flight
                                                    </button>
                                                    <button disabled className="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-slate-200 text-slate-400 cursor-not-allowed">
                                                        Cancel flight
                                                    </button>
                                                </div>

                                                {activeQuickAction[item.id] === 'bags' && (
                                                    <div className="bg-white border border-slate-200 rounded-lg p-2.5 my-2">
                                                        <div className="grid grid-cols-2 gap-1.5">
                                                            <select
                                                                value={getItemAncillaryDraft(item).product?.id || ''}
                                                                onChange={(e) => setItemAncillaryDraft(item.id, { product: baggageProducts.find((b) => String(b.id) === e.target.value) || null })}
                                                                className="h-8 border rounded px-1.5 text-xs bg-white"
                                                            >
                                                                <option value="">{tripCatalog.loading ? 'Loading baggage…' : baggageProducts.length ? 'Extra baggage' : 'No baggage on sale'}</option>
                                                                {baggageProducts.map((b) => <option key={b.id} value={b.id}>{b.name} · {b.currency} {Number(b.price).toLocaleString('en-US')}</option>)}
                                                            </select>
                                                            <select
                                                                value={getItemAncillaryDraft(item).passenger}
                                                                onChange={(e) => setItemAncillaryDraft(item.id, { passenger: e.target.value })}
                                                                className="h-8 border rounded px-1.5 text-xs bg-white"
                                                            >
                                                                <option value="">Passenger</option>
                                                                {itemPassengerNames.map((n) => <option key={n} value={n}>{n}</option>)}
                                                            </select>
                                                        </div>
                                                        <button onClick={() => handleAddItemAncillary(item)} className="mt-1.5 w-full h-7 rounded text-[11px] font-semibold bg-[#147a8c] text-white hover:bg-[#0f6a79]">Add to Cart</button>
                                                    </div>
                                                )}
                                                {activeQuickAction[item.id] === 'ssr' && (
                                                    <div className="bg-white border border-slate-200 rounded-lg p-2.5 my-2">
                                                        <div className="grid grid-cols-2 gap-1.5">
                                                            <select
                                                                value={getItemSsrDraft(item).code}
                                                                onChange={(e) => setItemSsrDraft(item.id, { code: e.target.value })}
                                                                className="h-8 border rounded px-1.5 text-xs bg-white"
                                                            >
                                                                <option value="">{ssrCatalog.loading ? 'Loading SSRs…' : 'SSR code'}</option>
                                                                {ssrCatalog.groups.map((g) => (
                                                                    <optgroup key={g.id} label={g.description}>
                                                                        {g.codes.map((c) => <option key={c.code} value={c.code}>{c.code} · {c.description}</option>)}
                                                                    </optgroup>
                                                                ))}
                                                            </select>
                                                            <select
                                                                value={getItemSsrDraft(item).passenger}
                                                                onChange={(e) => setItemSsrDraft(item.id, { passenger: e.target.value })}
                                                                className="h-8 border rounded px-1.5 text-xs bg-white"
                                                            >
                                                                <option value="">Passenger</option>
                                                                {itemPassengerNames.map((n) => <option key={n} value={n}>{n}</option>)}
                                                            </select>
                                                        </div>
                                                        <button onClick={() => handleAddItemSsr(item)} className="mt-1.5 w-full h-7 rounded text-[11px] font-semibold bg-[#147a8c] text-white hover:bg-[#0f6a79]">Add to Cart</button>
                                                    </div>
                                                )}

                                                {/* Guests / Flight details */}
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-3">
                                                    <div>
                                                        <div className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">Guests</div>
                                                        <div className="space-y-2">
                                                            {itemGuestEntries.map(({ key, p, editable, idx, source, entry }) => {
                                                                const complete = isPassengerComplete(p);
                                                                const name = `${p?.firstName || ''} ${p?.lastName || ''}`.trim() || 'New Passenger';
                                                                const isRowExpanded = expandedGuestKey === key;
                                                                return (
                                                                    <div key={key} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setExpandedGuestKey(isRowExpanded ? null : key)}
                                                                            className="w-full flex items-center gap-3 px-3 py-2.5 text-left"
                                                                        >
                                                                            <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold flex items-center justify-center shrink-0">
                                                                                {getInitials(p?.firstName, p?.lastName)}
                                                                            </div>
                                                                            <span className="flex-1 text-sm font-semibold text-slate-800 uppercase truncate">{name}</span>
                                                                            <span className={`text-[11px] font-bold whitespace-nowrap ${complete ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                                                {complete ? 'Complete' : 'Incomplete'}
                                                                            </span>
                                                                            {isRowExpanded ? <ChevronUp size={14} className="text-slate-400 shrink-0" /> : <ChevronDown size={14} className="text-slate-400 shrink-0" />}
                                                                        </button>
                                                                        {isRowExpanded && (
                                                                            <div className="px-3 pb-3">
                                                                                {source === 'fare' && (
                                                                                    <>
                                                                                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center bg-slate-50 border border-slate-200 rounded-lg p-2">
                                                                                            <select value={p.title || 'MR'} onChange={(e) => handlePassengerDraftChange(idx, 'title', e.target.value)} className="h-8 border rounded px-1.5 text-xs bg-white">
                                                                                                {['MR', 'MRS', 'MS', 'MSTR', 'MISS'].map((t) => <option key={t} value={t}>{t}</option>)}
                                                                                            </select>
                                                                                            <input type="text" value={p.firstName || ''} onChange={(e) => handlePassengerDraftChange(idx, 'firstName', e.target.value)} placeholder="First name" className="h-8 border rounded px-1.5 text-xs" />
                                                                                            <input type="text" value={p.lastName || ''} onChange={(e) => handlePassengerDraftChange(idx, 'lastName', e.target.value)} placeholder="Last name" className="h-8 border rounded px-1.5 text-xs" />
                                                                                            <select value={p.type || 'Adult'} onChange={(e) => handlePassengerDraftChange(idx, 'type', e.target.value)} className="h-8 border rounded px-1.5 text-xs bg-white">
                                                                                                {['Adult', 'Child', 'Infant'].map((t) => <option key={t} value={t}>{t}</option>)}
                                                                                            </select>
                                                                                            <input type="date" value={p.dob || ''} onChange={(e) => handlePassengerDraftChange(idx, 'dob', e.target.value)} className="h-8 border rounded px-1.5 text-xs" />
                                                                                        </div>
                                                                                        {passengersDraft && (
                                                                                            <button onClick={handleSavePassengersDraft} className="mt-2 text-xs font-semibold bg-slate-800 text-white rounded-lg px-3 py-1.5 hover:bg-slate-900">
                                                                                                Save Passenger Details
                                                                                            </button>
                                                                                        )}
                                                                                    </>
                                                                                )}
                                                                                {source === 'addflight' && editable && (
                                                                                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center bg-white border border-emerald-200 rounded-lg p-2">
                                                                                        <select value={p.title || 'MR'} onChange={(e) => handleAddFlightPassengerDraftChange(item.id, idx, entry, 'title', e.target.value)} className="h-8 border rounded px-1.5 text-xs bg-white">
                                                                                            {['MR', 'MRS', 'MS', 'MSTR', 'MISS'].map((t) => <option key={t} value={t}>{t}</option>)}
                                                                                        </select>
                                                                                        <input type="text" value={p.firstName || ''} onChange={(e) => handleAddFlightPassengerDraftChange(item.id, idx, entry, 'firstName', e.target.value)} placeholder="First name" className="h-8 border rounded px-1.5 text-xs" />
                                                                                        <input type="text" value={p.lastName || ''} onChange={(e) => handleAddFlightPassengerDraftChange(item.id, idx, entry, 'lastName', e.target.value)} placeholder="Last name" className="h-8 border rounded px-1.5 text-xs" />
                                                                                        <select value={p.type || 'Adult'} onChange={(e) => handleAddFlightPassengerDraftChange(item.id, idx, entry, 'type', e.target.value)} className="h-8 border rounded px-1.5 text-xs bg-white">
                                                                                            {['Adult', 'Child', 'Infant'].map((t) => <option key={t} value={t}>{t}</option>)}
                                                                                        </select>
                                                                                        <div className="flex items-center gap-1.5">
                                                                                            <input type="date" value={p.dob || ''} onChange={(e) => handleAddFlightPassengerDraftChange(item.id, idx, entry, 'dob', e.target.value)} className="h-8 border rounded px-1.5 text-xs flex-1" />
                                                                                            <button onClick={() => handleSaveAddFlightPassenger(item, idx)} className="text-[10px] font-semibold bg-slate-800 text-white rounded px-2 py-1.5 hover:bg-slate-900 whitespace-nowrap">Save</button>
                                                                                        </div>
                                                                                    </div>
                                                                                )}
                                                                                {source === 'addflight' && !editable && (
                                                                                    <div className="text-xs text-slate-400">Edit via the Base Fare's Guests list above.</div>
                                                                                )}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <div className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">Flight details</div>
                                                        {itemLegs.length > 1 && (
                                                            <div className="flex gap-4 border-b border-slate-200 mb-3">
                                                                {itemLegs.map((leg, i) => (
                                                                    <button
                                                                        key={leg.key}
                                                                        type="button"
                                                                        onClick={() => setActiveLegByItem((prev) => ({ ...prev, [item.id]: i }))}
                                                                        className={`pb-2 text-xs font-semibold border-b-2 -mb-px whitespace-nowrap ${i === activeLegIndex ? 'border-[#147a8c] text-[#147a8c]' : 'border-transparent text-slate-400'}`}
                                                                    >
                                                                        {leg.label}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        )}
                                                        {activeLeg && (() => {
                                                            const [depart, arriveFromTime] = String(activeLeg.time || '').split(' - ');
                                                            const arrive = arriveFromTime || activeLeg.arrivalTime;
                                                            return (
                                                                <div className="bg-white border border-slate-200 rounded-xl p-4">
                                                                    <div className="flex gap-3">
                                                                        <div className="flex flex-col items-center pt-1.5">
                                                                            <div className="w-2 h-2 rounded-full bg-[#147a8c] shrink-0"></div>
                                                                            <div className="w-px flex-1 bg-slate-200 my-1"></div>
                                                                            <div className="w-2 h-2 rounded-full border-2 border-[#147a8c] shrink-0"></div>
                                                                        </div>
                                                                        <div className="flex-1 space-y-5">
                                                                            <div>
                                                                                <div className="text-sm font-bold text-slate-900">{depart || '--:--'}</div>
                                                                                <div className="text-sm text-slate-700">{airportName(activeLeg.origin)} ({activeLeg.origin})</div>
                                                                                {activeLeg.departureTerminal && <div className="text-xs text-slate-400">{activeLeg.departureTerminal}</div>}
                                                                            </div>
                                                                            <div>
                                                                                <div className="text-sm font-bold text-slate-900">{arrive || '--:--'}</div>
                                                                                <div className="text-sm text-slate-700">{airportName(activeLeg.destination)} ({activeLeg.destination})</div>
                                                                                {activeLeg.arrivalTerminal && <div className="text-xs text-slate-400">{activeLeg.arrivalTerminal}</div>}
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                    {(activeLeg.duration || activeLeg.flightNumber) && (
                                                                        <div className="text-xs text-slate-400 pl-5 mt-2">
                                                                            {activeLeg.flightNumber}{activeLeg.duration ? ` · ${activeLeg.duration}` : ''}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            );
                                                        })()}
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Itinerary */}
                <TripDetails
                    segments={segments}
                    passengers={passengers}
                    onReshop={isTicketed ? handleReshopSegment : undefined}
                    onRemove={handleRemoveSegment}
                />

                {/* Order History */}
                {pastBookingIds.length > 0 && (
                    <div className="card overflow-hidden">
                        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 font-bold text-sm text-slate-800">Order History ({pastBookingIds.length})</div>
                        <div className="divide-y divide-slate-200">
                            {pastBookingIds.map((id) => {
                                const isOpen = expandedOrderId === id;
                                const isFocused = focusBookingId === id;
                                const siblingPnrs = isOpen ? getSiblingPnrsForBookingId(id) : [];
                                const orderItems = isOpen ? [
                                    ...getOrderItemsForBookingId(pnrData, id).map((item) => ({ ...item, pnrCode: pnrData.pnr })),
                                    ...siblingPnrs.flatMap((sib) => getOrderItemsForBookingId(sib, id).map((item) => ({ ...item, pnrCode: sib.pnr }))),
                                ] : [];
                                return (
                                    <div key={id} className={isFocused ? 'ring-2 ring-inset ring-[#147a8c]/40' : ''}>
                                        <button onClick={() => setExpandedOrderId(isOpen ? null : id)} className="w-full px-5 py-3 flex items-center justify-between text-left hover:bg-slate-50 transition-colors">
                                            <span className="text-sm font-semibold text-slate-700">
                                                Order {id}
                                                {isFocused && <span className="ml-2 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#147a8c] text-white">Searched</span>}
                                            </span>
                                            {isOpen ? <ChevronUp size={14} className="text-slate-400" /> : <ChevronDown size={14} className="text-slate-400" />}
                                        </button>
                                        {isOpen && (
                                            orderItems.length === 0 ? (
                                                <div className="px-5 pb-3 text-xs text-slate-400">No details found for this booking.</div>
                                            ) : (
                                                <div className="divide-y divide-slate-100 border-t border-slate-100">
                                                    {orderItems.map((item, idx) => (
                                                        <div key={idx} className="px-5 py-2.5 flex items-center justify-between gap-3">
                                                            <div>
                                                                <div className="flex items-center gap-1.5">
                                                                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${CART_KIND_BADGE_CLASS[item.kind] || 'bg-slate-100 text-slate-600'}`}>
                                                                        {CART_KIND_LABELS[item.kind] || item.kind}
                                                                    </span>
                                                                    <span className="text-sm font-semibold text-slate-800">{item.label}</span>
                                                                    {item.reversedNote && (
                                                                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500">{item.reversedNote}</span>
                                                                    )}
                                                                    {item.pnrCode !== pnrData.pnr && (
                                                                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-teal-50 text-teal-700">PNR {item.pnrCode}</span>
                                                                    )}
                                                                </div>
                                                                {item.detail && <div className="text-xs text-slate-500 mt-0.5">{item.detail}</div>}
                                                            </div>
                                                            <div className="flex items-center gap-3">
                                                                {item.amount !== null && (
                                                                    <span className="text-sm font-semibold text-slate-800 whitespace-nowrap">
                                                                        {item.amount === 0 ? 'Free' : formatAmount(item.amount)}
                                                                    </span>
                                                                )}
                                                                {(item.kind === 'FARE' || item.removable) && (
                                                                    <button
                                                                        onClick={() => handleRemoveOrderItem(id, item, item.pnrCode === pnrData.pnr ? pnrData : siblingPnrs.find((sib) => sib.pnr === item.pnrCode))}
                                                                        className="text-slate-400 hover:text-rose-600"
                                                                        title={item.pnrCode === pnrData.pnr ? 'Remove / refund this item' : `Remove / refund this item on PNR ${item.pnrCode}`}
                                                                    >
                                                                        <X size={14} />
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                </div>

                {/* Order summary — sticky sidebar */}
                <div className="lg:col-span-1 lg:sticky lg:top-6">
                    <div className="card overflow-hidden">
                        <div className="p-5">
                            <div className="flex items-baseline justify-between">
                                <span className="text-lg font-bold text-slate-900">
                                    {selectedCartItems.length === cartItems.length ? 'Total' : `Selected (${selectedCartItems.length} of ${cartItems.length})`}
                                </span>
                                <span className="text-2xl font-black text-slate-900">{formatMoney(selectedTotal)}</span>
                            </div>
                            <div className="text-xs text-slate-400 mt-0.5">
                                {selectedCartItems.length === cartItems.length ? 'Inclusive of all taxes' : 'Uncheck items to leave them in the cart under a new Booking ID.'}
                            </div>
                        </div>

                        <div className="border-t border-slate-200 px-5 py-3 space-y-2">
                            {fareRouteSummary && (fareTotal > 0 || taxTotal > 0) && (
                                <div className="text-xs font-semibold text-slate-500 mb-1">{fareRouteSummary}</div>
                            )}
                            {(fareTotal > 0 || taxTotal > 0) && (
                                <>
                                    <div className="flex items-center justify-between text-sm">
                                        <span className="text-slate-600">Fare</span>
                                        <span className="font-semibold text-slate-800">{formatMoney(fareTotal)}</span>
                                    </div>
                                    <div className="flex items-center justify-between text-sm">
                                        <span className="text-slate-600">Taxes and Charges</span>
                                        <span className="font-semibold text-slate-800">{formatMoney(taxTotal)}</span>
                                    </div>
                                </>
                            )}
                            {Object.entries(otherTotalsByKind).map(([kind, amount]) => (
                                <div key={kind} className="flex items-center justify-between text-sm">
                                    <span className="text-slate-600">{CART_KIND_LABELS[kind] || kind}</span>
                                    <span className="font-semibold text-slate-800">{formatMoney(amount)}</span>
                                </div>
                            ))}
                            <button
                                type="button"
                                onClick={() => setShowFareBreakdown((v) => !v)}
                                className="text-xs font-semibold text-[#147a8c] underline underline-offset-2"
                            >
                                {showFareBreakdown ? 'Show less' : 'Show more'}
                            </button>
                            {showFareBreakdown && (
                                <div className="pt-2 space-y-1.5 text-xs text-slate-500">
                                    {cartItems.map((item) => (
                                        <div key={item.id} className="flex items-center justify-between">
                                            <span className="truncate pr-2">
                                                {item.kind === 'FARE' ? (fareRouteSummary || item.label) : item.label}
                                                {item.passenger ? ` · ${item.passenger}` : ''}
                                            </span>
                                            <span className="whitespace-nowrap">{['SSR', 'SSR_REMOVE'].includes(item.kind) ? 'Free' : formatMoney(item.amount)}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="border-t border-slate-200 px-5 py-4 space-y-3">
                            <div className="grid grid-cols-2 gap-3">
                                <select
                                    value={paymentForm.method}
                                    onChange={(e) => setPaymentForm((prev) => ({ ...prev, method: e.target.value }))}
                                    className="h-9 border rounded px-2 text-sm bg-white"
                                >
                                    <option>Cash</option><option>Card</option><option>Online</option>
                                </select>
                                <input
                                    type="text" value={paymentForm.transactionId}
                                    onChange={(e) => setPaymentForm((prev) => ({ ...prev, transactionId: e.target.value }))}
                                    placeholder={paymentForm.method === 'Cash' ? 'Not required' : 'Transaction ID'}
                                    disabled={paymentForm.method === 'Cash'}
                                    className="h-9 border rounded px-2 text-sm bg-white"
                                />
                            </div>
                            {incompletePassengerNames.length > 0 && (
                                <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                                    Complete passenger details (name + DOB) before checkout: <span className="font-semibold">{incompletePassengerNames.join(', ')}</span>
                                </div>
                            )}
                            <button
                                disabled={selectedCartItems.length === 0 || incompletePassengerNames.length > 0}
                                onClick={handleCartCheckout}
                                className="w-full py-2.5 rounded-lg text-sm font-semibold bg-[#147a8c] text-white hover:bg-[#0f6a79] disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                {selectedTotal < 0 ? 'Proceed to Refund' : selectedCartItems.length === cartItems.length ? 'Proceed to Payment' : `Pay Selected (${selectedCartItems.length})`}
                            </button>
                            <div className="text-[11px] text-slate-400 text-center">Terms apply to changes, cancellations, and refunds.</div>
                        </div>
                    </div>
                </div>
                </div>
            </main>
        </div>
    );
};

export default CartPage;
