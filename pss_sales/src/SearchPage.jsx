import React, { useEffect, useState } from 'react';
import Header from './components/Header';
import { Search, ChevronDown, ChevronUp, FileText, User, Users, AlertCircle, List, LayoutGrid } from 'lucide-react';
import { getPnrs, searchPnrs, searchClients } from './services/api';
import { useAuth } from './utils/AuthContext';
import { filterPnrsByAccess } from './utils/auth';

// Collects every distinct Booking ID stamped anywhere on this PNR (eticket, ancillaries, EMDs,
// SSRs, refund, and booking-history entries) — a PNR's top-level `bookingId` only reflects its
// most recent checkout, so earlier ones only survive on the items/history they created. Search
// across all of them so any past checkout is findable.
const getPnrBookingIds = (pnr) => {
    const ids = new Set();
    const add = (value) => { if (value) ids.add(String(value).toUpperCase()); };
    add(pnr?.bookingId);
    add(pnr?.eticket?.bookingId);
    add(pnr?.refund?.bookingId);
    (pnr?.ancillaries || []).forEach((a) => add(a?.bookingId));
    (pnr?.emdRecords || []).forEach((e) => add(e?.bookingId));
    (pnr?.ssrs || []).forEach((s) => add(s?.bookingId));
    (pnr?.bookingHistory || []).forEach((h) => add(h?.details?.['Booking ID']));
    return Array.from(ids);
};

const pnrMatchesBookingId = (pnr, query) => (
    query ? getPnrBookingIds(pnr).some((id) => id.includes(query)) : false
);

// The Booking ID(s) on this PNR that actually satisfy the current query — used both to display
// the match and to tell BookingManagement which one to jump straight to when opened.
const getMatchingBookingIds = (pnr, query) => {
    const ids = getPnrBookingIds(pnr);
    return query ? ids.filter((id) => id.includes(query)) : ids;
};

const extractRbdCode = (value) => {
    const text = String(value || '').trim().toUpperCase();
    if (!text || text === '-') return null;
    // Convert values like "M9", "Y4", "K " to single-letter RBD.
    const direct = text.match(/\b([A-Z])\d?\b/);
    if (direct) return direct[1];
    // Support lists like "M9/L9/Y9".
    const inList = text.match(/[A-Z]\d?/g);
    if (inList?.length) return inList[0][0];
    return null;
};

const getResultDisplay = (result, idx, searchType) => {
    const statusRaw = String(result?.status || '').toUpperCase();
    const normalizedStatus = statusRaw === 'CONFIRMED' ? 'TICKETED' : statusRaw;
    const statusClass =
        normalizedStatus === 'TICKETED' || normalizedStatus === 'ISSUED'
            ? 'bg-blue-100 text-blue-700'
            : normalizedStatus === 'BOOKED'
                ? 'bg-sky-100 text-sky-700'
                : (normalizedStatus === 'REFUNDED' || normalizedStatus === 'PARTIALLY_REFUNDED')
                    ? 'bg-rose-100 text-rose-700'
                    : normalizedStatus === 'CANCELLED'
                        ? 'bg-orange-100 text-orange-700'
                        : 'bg-gray-100 text-gray-700';
    const rowStatusClass =
        normalizedStatus === 'ISSUED'
            ? 'bg-blue-50 hover:bg-blue-100'
            : normalizedStatus === 'BOOKED'
                ? 'bg-sky-50 hover:bg-sky-100'
                : (normalizedStatus === 'REFUNDED' || normalizedStatus === 'PARTIALLY_REFUNDED')
                    ? 'bg-rose-50 hover:bg-rose-100'
                    : normalizedStatus === 'CANCELLED'
                        ? 'bg-orange-50 hover:bg-orange-100'
                        : 'bg-white hover:bg-slate-50';
    const segs = Array.isArray(result?.segments) ? result.segments : [];
    const segmentRoutes = segs
        .map((s) => {
            const origin = String(s?.origin || '').trim();
            const destination = String(s?.destination || '').trim();
            if (origin && destination) return `${origin}-${destination}`;
            return String(s?.route || '').trim();
        })
        .filter(Boolean);
    const routeDisplay = segmentRoutes.length ? segmentRoutes.join(' | ') : (result?.route || '-');
    const segmentFlights = segs
        .map((s) => String(s?.flightNumber || s?.flightNo || s?.flight || '').trim())
        .filter(Boolean);
    const flightDisplay = segmentFlights.length ? segmentFlights.join(' | ') : (result?.flightNumber || result?.flightNo || '-');
    const journeyType = (() => {
        if (result?.journeyType) return result.journeyType;
        if (result?.tripType) return result.tripType;
        if (segs.length <= 1) return 'One Way';
        if (segs.length > 2) return 'Multi City';
        const first = segs[0] || {};
        const second = segs[1] || {};
        const outOrg = String(first.origin || '').trim().toUpperCase();
        const outDst = String(first.destination || '').trim().toUpperCase();
        const inOrg = String(second.origin || '').trim().toUpperCase();
        const inDst = String(second.destination || '').trim().toUpperCase();
        if (outOrg && outDst && inOrg && inDst && outOrg === inDst && outDst === inOrg) return 'Round Trip';
        return 'Multi City';
    })();
    const rbds = [
        result?.rbd,
        result?.bookingClass,
        ...(Array.isArray(result?.segments) ? result.segments.flatMap((s) => [s?.rbd, s?.bookingClass, s?.class]) : []),
        ...(Array.isArray(result?.fareBreakdown?.segments) ? result.fareBreakdown.segments.flatMap((s) => [s?.rbd, s?.bookingClass, s?.class]) : []),
    ]
        .map(extractRbdCode)
        .filter(Boolean);
    const rowRbd = rbds.length ? Array.from(new Set(rbds)).join(' / ') : '-';
    const paxCounts = (() => {
        const pax = Array.isArray(result?.passengers) ? result.passengers : [];
        let A = 0; let C = 0; let I = 0;
        pax.forEach((p) => {
            const type = String(p?.type || '').toLowerCase();
            if (type.startsWith('infant')) { I += 1; return; }
            if (type.startsWith('child')) { C += 1; return; }
            A += 1;
        });
        return { A, C, I };
    })();
    const ticketDisplay = (() => {
        const t1 = result?.eticket?.ticketNumber;
        const t2 = result?.eticket?.ticketNumbers || [];
        if (t2.length > 0) return t2.join(', ');
        if (t1) return t1;
        return '-';
    })();
    const paxNames = Array.isArray(result?.passengers)
        ? result.passengers.map(p => `${p.lastName || ''}/${p.firstName || ''}`).join(', ')
        : '-';
    const amount = (() => {
        if (result?.totalAmount === undefined || result?.totalAmount === null || String(result.totalAmount).trim() === '') {
            return '-';
        }
        const parsed = Number(String(result.totalAmount).replace(/,/g, '').trim());
        if (Number.isNaN(parsed)) return String(result.totalAmount);
        return parsed.toFixed(2);
    })();
    const currency = result?.currency || '-';
    const timestampSource = result?.createdAt || result?.updatedAt || result?.date;
    const timestampDisplay = (() => {
        if (!timestampSource) return '-';
        const dt = new Date(timestampSource);
        if (Number.isNaN(dt.getTime())) return String(timestampSource);
        const yyyy = dt.getFullYear();
        const mm = String(dt.getMonth() + 1).padStart(2, '0');
        const dd = String(dt.getDate()).padStart(2, '0');
        const hh = String(dt.getHours()).padStart(2, '0');
        const min = String(dt.getMinutes()).padStart(2, '0');
        const ss = String(dt.getSeconds()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
    })();
    const userId = result?.createdByUserId || result?.createdBy?.id || result?.userId || 'JB';
    const fallbackPos = (() => {
        const seed = String(result?.pnr || result?.id || idx);
        const lastCode = seed.charCodeAt(seed.length - 1) || 0;
        return lastCode % 2 === 0 ? 'Baridhara J Block' : 'Airport Counter';
    })();
    const pointOfSale = result?.pointOfSale || result?.pos || result?.salesPoint || result?.sourceOffice || fallbackPos;

    return {
        normalizedStatus, statusClass, rowStatusClass, routeDisplay, flightDisplay, journeyType, rowRbd,
        paxCounts, ticketDisplay, paxNames, amount, currency, timestampDisplay, userId, pointOfSale,
    };
};

const SearchPage = ({ onQuickSale, onBookingClick, onViewPNR, onOpenCart, onSearchClick, onCashboxClick }) => {
    const { user } = useAuth();
    const [activeSection, setActiveSection] = useState(null);
    const [searchResults, setSearchResults] = useState([]);
    const [isSearching, setIsSearching] = useState(false);
    // Defaults to Booking ID — the most common lookup once a cart/checkout is in play, and the
    // one users land on first when retrieving either a pending Booking ID or a confirmed Order
    // ID (same underlying value, just relabeled once payment completes — see 'orderId' below).
    const [searchType, setSearchType] = useState('bookingId'); // 'pnr', 'customer', 'passenger', 'payment', 'bookingId', 'orderId'
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [viewMode, setViewMode] = useState('table'); // 'table', 'card'
    const [quickSearchQuery, setQuickSearchQuery] = useState('');
    // 'bookingId' and 'orderId' search the exact same field (a checkout's id is shown as
    // "Booking ID" while pending and relabeled "Order ID" once payment completes) — one boolean
    // covers both so the matching/rendering logic below doesn't need to be duplicated.
    const isBookingIdSearch = searchType === 'bookingId' || searchType === 'orderId';
    const bookingIdColumnLabel = searchType === 'orderId' ? 'Order ID' : 'Booking ID';

    // Form states for each section
    const [pnrFilters, setPnrFilters] = useState({
        pnr: '',
        bookingRef: '',
        ticketNumber: '',
        origin: '',
        destination: '',
        departureDate: '',
        passengerName: '',
        parentPnr: ''
    });

    const [customerFilters, setCustomerFilters] = useState({
        firstName: '',
        lastName: '',
        customerId: '',
        email: '',
        phone: '',
        ffpNumber: ''
    });

    const [passengerFilters, setPassengerFilters] = useState({
        couponStatus: '',
        onlyItineraryCancelled: false,
        passengerType: '',
        email: '',
        surname: '',
        firstName: '',
        groupName: '',
        passengerId: '',
        frequentFlyerProgram: '',
        luggageNumber: '',
        flightNumber: '',
        flightNumberValue: '',
        departureDate: '',
        from: 'Departure',
        to: 'Arrival',
        displayArchives: false
    });

    const [paymentFilters, setPaymentFilters] = useState({
        transactionId: '',
        paymentMethod: '',
        cardLast4: '',
        dateFrom: '',
        dateTo: '',
        amount: ''
    });

    const [ticketFilters, setTicketFilters] = useState({
        ticketNumber: '',
        crs: 'Other CRS',
        createdFrom: '',
        createdTo: '',
        by: '',
        issuingPartner: '',
        onlyItineraryCancelled: false,
        displayArchives: false
    });

    const [couponFilters, setCouponFilters] = useState({
        couponStatus: '',
        couponNumber: '',
        createdFrom: '',
        createdTo: '',
        by: '',
        fareBasis: '',
        issuingPartner: '',
        displayArchives: false,
        wlToBeConfirmed: false,
        optionsToHandle: false,
        openCouponsOnly: false
    });

    const [myPnrsFilters, setMyPnrsFilters] = useState({
        dateFrom: '',
        dateTo: ''
    });

    const toggleSection = (section) => {
        setActiveSection(activeSection === section ? null : section);
    };

    const flattenPnrsForTickets = (pnrs) => {
        const flat = [];
        pnrs.forEach((pnr) => {
            const t1 = pnr.eticket?.ticketNumber;
            const t2 = Array.isArray(pnr.eticket?.ticketNumbers) && pnr.eticket.ticketNumbers.length > 0
                ? pnr.eticket.ticketNumbers
                : (t1 ? [t1] : []);

            if (t2.length === 0) return;

            t2.forEach((ticketNum, idx) => {
                const allPax = Array.isArray(pnr.passengers) ? pnr.passengers : [];
                // Map the corresponding passenger by exact index, or fallback to the first passenger if lengths mismatch
                const pax = allPax[idx] || allPax[0] || {};

                flat.push({
                    ...pnr,
                    eticket: {
                        ...pnr.eticket,
                        ticketNumber: ticketNum,
                        ticketNumbers: [ticketNum]
                    },
                    passengers: [pax],
                    uniqueRowKey: `${pnr.pnr || pnr.id}-tkt-${ticketNum}-${idx}`
                });
            });
        });
        return flat;
    };

    useEffect(() => {
        const loadDefaultData = async () => {
            setIsSearching(true);
            try {
                if (searchType === 'pnr' || searchType === 'myPnrs' || isBookingIdSearch) {
                    const all = await getPnrs();
                    const accessible = filterPnrsByAccess(all, user);
                    setSearchResults(accessible);
                } else if (searchType === 'ticket') {
                    const all = await getPnrs();
                    const accessible = filterPnrsByAccess(all, user);
                    setSearchResults(flattenPnrsForTickets(accessible));
                } else {
                    setSearchResults([]);
                }
            } catch (err) {
                console.error(err);
                setSearchResults([]);
            } finally {
                setIsSearching(false);
            }
        };
        loadDefaultData();
    }, [searchType, user]);

    const handlePnrSearch = async () => {
        setIsSearching(true);
        try {
            const all = await getPnrs();
            // Apply RBAC filtering first
            const accessible = filterPnrsByAccess(all, user);
            const term = pnrFilters.pnr.trim().toUpperCase();
            const parentTerm = pnrFilters.parentPnr.trim().toUpperCase();
            const filtered = accessible.filter((p) => {
                if (term && p.pnr?.toUpperCase() !== term) return false;
                if (parentTerm && p.parentPnr?.toUpperCase() !== parentTerm) return false;
                if (pnrFilters.origin && !(p.route || '').includes(pnrFilters.origin)) return false;
                if (pnrFilters.destination && !(p.route || '').includes(pnrFilters.destination)) return false;
                if (pnrFilters.departureDate && p.date !== pnrFilters.departureDate) return false;
                if (pnrFilters.passengerName) {
                    const nameTerm = pnrFilters.passengerName.toLowerCase();
                    const names = (p.passengers || []).map((psg) => `${psg.firstName || ''} ${psg.lastName || ''}`.toLowerCase());
                    if (!names.some((n) => n.includes(nameTerm))) return false;
                }
                return true;
            });
            setSearchResults(filtered);
        } catch (err) {
            console.error(err);
        } finally {
            setIsSearching(false);
        }
    };

    const handleCustomerSearch = async () => {
        setIsSearching(true);
        try {
            const query = customerFilters.firstName || customerFilters.lastName || customerFilters.customerId;
            const results = await searchClients(query);
            setSearchResults(results);
        } catch (err) {
            console.error(err);
        } finally {
            setIsSearching(false);
        }
    };

    const handleQuickSearch = async () => {
        setIsSearching(true);
        try {
            if (searchType === 'pnr') {
                const query = quickSearchQuery.trim();
                if (!query) {
                    const all = await getPnrs();
                    setSearchResults(all);
                } else {
                    const results = await searchPnrs(query);
                    setSearchResults(results);
                }
            } else if (searchType === 'childPnrs') {
                const all = await getPnrs();
                const term = quickSearchQuery.trim().toUpperCase();
                const results = all.filter((p) => p.parentPnr?.toUpperCase() === term);
                setSearchResults(results);
            } else if (searchType === 'myPnrs') {
                const results = await getPnrs();
                setSearchResults(results);
            } else if (searchType === 'customer') {
                const results = await searchClients(quickSearchQuery);
                setSearchResults(results);
            } else if (searchType === 'ticket') {
                const query = quickSearchQuery.trim();
                const all = await getPnrs();
                const accessible = filterPnrsByAccess(all, user);
                const flattened = flattenPnrsForTickets(accessible);

                if (!query) {
                    setSearchResults(flattened);
                } else {
                    const results = flattened.filter(p => p.eticket?.ticketNumber?.includes(query));
                    setSearchResults(results);
                }
            } else if (isBookingIdSearch) {
                const query = quickSearchQuery.trim().toUpperCase();
                const all = await getPnrs();
                const accessible = filterPnrsByAccess(all, user);
                const results = query ? accessible.filter((p) => pnrMatchesBookingId(p, query)) : accessible;
                setSearchResults(results);
            }
            // Add other search types as needed
        } catch (err) {
            console.error(err);
        } finally {
            setIsSearching(false);
        }
    };

    const AccordionSection = ({ title, icon: Icon, isActive, onToggle, children }) => (
        <div className="border border-gray-200 rounded-lg overflow-hidden mb-4">
            <button
                onClick={onToggle}
                className={`w-full px-6 py-4 flex items-center justify-between transition-colors ${isActive ? 'bg-teal-600 text-white' : 'bg-teal-700 text-white hover:bg-teal-600'
                    }`}
            >
                <div className="flex items-center gap-3">
                    <Icon size={20} />
                    <span className="font-semibold text-sm">{title}</span>
                </div>
                {isActive ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
            </button>
            {isActive && (
                <div className="p-6 bg-white animate-in fade-in slide-in-from-top-2 duration-200">
                    {children}
                </div>
            )}
        </div>
    );

    const quickSearchNeedsInput = !['pnr', 'myPnrs', 'bookingId', 'orderId'].includes(searchType);

    return (
        <div className="min-h-screen bg-[var(--bg-page)] theme-container relative overflow-hidden">
            <div className="theme-ambient"><span /><span /><span /></div>
            <Header onQuickSale={onQuickSale} onBookingClick={onBookingClick} onSearchClick={onSearchClick} onCashboxClick={onCashboxClick} activeTab="search" />

            <main className="container mt-8 relative z-10">
                {/* Page header - Redesigned to match Dashboard theme */}
                <div className="mb-7 rounded-2xl overflow-hidden relative header-wave-container" style={{ background: 'var(--dash-header)' }}>
                    <div className="px-8 py-10 relative z-10">
                        <div className="flex items-center gap-2 mb-3">
                            <div className="flex items-center bg-white/20 backdrop-blur-md py-1 px-3 gap-1.5 rounded-full border border-white/30">
                                <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse"></div>
                                <span className="text-white/90 text-[10px] font-bold uppercase tracking-wider">
                                    Global Search
                                </span>
                            </div>
                        </div>
                        <h1 className="text-3xl font-black text-white">Search Records</h1>
                        <p className="text-white/70 text-sm mt-1 max-w-lg">
                            Find PNRs, customers, passengers, and payment records across the global system.
                        </p>
                    </div>
                </div>

                {/* Quick Search Bar */}
                <div className="card p-6 mb-6">
                    <div className="flex gap-4 items-end">
                        <div className="flex-shrink-0 w-48">
                            <label className="text-xs font-semibold text-gray-700 mb-1 block">Search Type</label>
                            <select
                                value={searchType}
                                onChange={(e) => setSearchType(e.target.value)}
                                className="w-full h-11 border rounded px-3 text-sm focus:border-blue-500 outline-none bg-white"
                            >
                                <option value="pnr">PNR Number</option>
                                <option value="myPnrs">My PNRs</option>
                                <option value="ticket">Ticket Number</option>
                                <option value="coupon">Coupon Number</option>
                                <option value="childPnrs">Child PNRs by Parent</option>
                                <option value="customer">Customer</option>
                                <option value="passenger">Passenger</option>
                                <option value="payment">Payment</option>
                                <option value="bookingId">Booking ID</option>
                                <option value="orderId">Order ID</option>
                            </select>
                        </div>

                        <div className="flex-1">
                            <label className="text-xs font-semibold text-gray-700 mb-1 block">
                                {searchType === 'pnr' && 'Enter PNR Number'}
                                {searchType === 'myPnrs' && 'Search My PNRs'}
                                {searchType === 'ticket' && 'Enter Ticket Number'}
                                {searchType === 'coupon' && 'Enter Coupon Number'}
                                {searchType === 'childPnrs' && 'Enter Parent PNR'}
                                {searchType === 'customer' && 'Enter Customer Name or ID'}
                                {searchType === 'passenger' && 'Enter Passenger Name'}
                                {searchType === 'payment' && 'Enter Transaction ID'}
                                {searchType === 'bookingId' && 'Enter Booking ID'}
                                {searchType === 'orderId' && 'Enter Order ID'}
                            </label>
                            <input
                                type="text"
                                value={quickSearchQuery}
                                onChange={(e) => setQuickSearchQuery(e.target.value)}
                                onKeyPress={(e) => e.key === 'Enter' && handleQuickSearch()}
                                placeholder={
                                    searchType === 'pnr' ? 'e.g., XJ9KY2' :
                                        searchType === 'myPnrs' ? 'Optional: Filter by PNR number' :
                                            searchType === 'ticket' ? 'e.g., 1234567890123' :
                                                searchType === 'coupon' ? 'e.g., COUP123' :
                                                    searchType === 'childPnrs' ? 'e.g., XJ9KY2' :
                                                        searchType === 'customer' ? 'e.g., John Doe or 10109766' :
                                                            searchType === 'passenger' ? 'e.g., Smith' :
                                                                searchType === 'bookingId' ? 'Optional: Filter by Booking ID, e.g. BK123456' :
                                                                    searchType === 'orderId' ? 'Optional: Filter by Order ID, e.g. BK123456' :
                                                                        'e.g., TXN123456'
                                }
                                className="w-full h-11 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                            />
                        </div>

                        <button
                            onClick={handleQuickSearch}
                            disabled={isSearching || (quickSearchNeedsInput && !quickSearchQuery.trim())}
                            className="h-11 px-6 bg-blue-600 text-white rounded text-sm font-bold shadow hover:bg-blue-700 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <Search size={16} /> Search
                        </button>

                        <button
                            onClick={() => setShowAdvanced(!showAdvanced)}
                            className={`h-11 px-4 rounded text-sm font-bold flex items-center gap-2 transition-colors ${showAdvanced
                                ? 'bg-teal-600 text-white hover:bg-teal-700'
                                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                }`}
                        >
                            <FileText size={16} /> Advanced Search
                        </button>
                    </div>
                </div>

                {/* Advanced Search Filters */}
                {showAdvanced && (
                    <div className="mb-6">
                        {/* My PNRs - Only show when searchType is 'myPnrs' */}
                        {searchType === 'myPnrs' && (
                            <AccordionSection
                                title="My PNRs Date Filter"
                                icon={FileText}
                                isActive={activeSection === 'myPnrs'}
                                onToggle={() => toggleSection('myPnrs')}
                            >
                                <div className="mb-4">
                                    <label className="text-xs font-semibold text-gray-700 mb-1 block">PNRs created between</label>
                                    <div className="flex gap-2 items-center">
                                        <input
                                            type="date"
                                            value={myPnrsFilters.dateFrom}
                                            onChange={(e) => setMyPnrsFilters({ ...myPnrsFilters, dateFrom: e.target.value })}
                                            className="flex-1 h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                        <span className="text-gray-500">to</span>
                                        <input
                                            type="date"
                                            value={myPnrsFilters.dateTo}
                                            onChange={(e) => setMyPnrsFilters({ ...myPnrsFilters, dateTo: e.target.value })}
                                            className="flex-1 h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                </div>

                                <div className="flex justify-end">
                                    <button
                                        onClick={handleQuickSearch}
                                        disabled={isSearching}
                                        className="bg-blue-600 text-white px-6 py-2 rounded text-sm font-bold shadow hover:bg-blue-700 flex items-center gap-2 disabled:opacity-50"
                                    >
                                        <Search size={16} /> Search My PNRs
                                    </button>
                                </div>
                            </AccordionSection>
                        )}

                        {/* PNR Search - Only show when searchType is 'pnr' */}
                        {searchType === 'pnr' && (
                            <AccordionSection
                                title="Advanced PNR Filters"
                                icon={FileText}
                                isActive={activeSection === 'pnr'}
                                onToggle={() => toggleSection('pnr')}
                            >
                                <div className="grid grid-cols-3 gap-4 mb-4">
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">PNR / Record Locator</label>
                                        <input
                                            type="text"
                                            value={pnrFilters.pnr}
                                            onChange={(e) => setPnrFilters({ ...pnrFilters, pnr: e.target.value })}
                                            placeholder="e.g., XJ9KY2"
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Booking Reference</label>
                                        <input
                                            type="text"
                                            value={pnrFilters.bookingRef}
                                            onChange={(e) => setPnrFilters({ ...pnrFilters, bookingRef: e.target.value })}
                                            placeholder="Enter booking ref"
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Ticket Number</label>
                                        <input
                                            type="text"
                                            value={pnrFilters.ticketNumber}
                                            onChange={(e) => setPnrFilters({ ...pnrFilters, ticketNumber: e.target.value })}
                                            placeholder="13-digit ticket number"
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-4 gap-4 mb-4">
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Origin</label>
                                        <input
                                            type="text"
                                            value={pnrFilters.origin}
                                            onChange={(e) => setPnrFilters({ ...pnrFilters, origin: e.target.value })}
                                            placeholder="DAC"
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Destination</label>
                                        <input
                                            type="text"
                                            value={pnrFilters.destination}
                                            onChange={(e) => setPnrFilters({ ...pnrFilters, destination: e.target.value })}
                                            placeholder="DXB"
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Departure Date</label>
                                        <input
                                            type="date"
                                            value={pnrFilters.departureDate}
                                            onChange={(e) => setPnrFilters({ ...pnrFilters, departureDate: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Passenger Name</label>
                                        <input
                                            type="text"
                                            value={pnrFilters.passengerName}
                                            onChange={(e) => setPnrFilters({ ...pnrFilters, passengerName: e.target.value })}
                                            placeholder="Last name"
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-3 gap-4 mb-4">
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Parent PNR</label>
                                        <input
                                            type="text"
                                            value={pnrFilters.parentPnr}
                                            onChange={(e) => setPnrFilters({ ...pnrFilters, parentPnr: e.target.value })}
                                            placeholder="Parent PNR"
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                </div>

                                <div className="flex justify-end">
                                    <button
                                        onClick={handlePnrSearch}
                                        disabled={isSearching}
                                        className="bg-blue-600 text-white px-6 py-2 rounded text-sm font-bold shadow hover:bg-blue-700 flex items-center gap-2 disabled:opacity-50"
                                    >
                                        <Search size={16} /> Search
                                    </button>
                                </div>
                            </AccordionSection>
                        )}

                        {/* Customer Search - Only show when searchType is 'customer' */}
                        {searchType === 'customer' && (
                            <AccordionSection
                                title="Search by customer"
                                icon={User}
                                isActive={activeSection === 'customer'}
                                onToggle={() => toggleSection('customer')}
                            >
                                <div className="grid grid-cols-3 gap-4 mb-4">
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">First Name</label>
                                        <input
                                            type="text"
                                            value={customerFilters.firstName}
                                            onChange={(e) => setCustomerFilters({ ...customerFilters, firstName: e.target.value })}
                                            placeholder="Enter first name"
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Last Name</label>
                                        <input
                                            type="text"
                                            value={customerFilters.lastName}
                                            onChange={(e) => setCustomerFilters({ ...customerFilters, lastName: e.target.value })}
                                            placeholder="Enter last name"
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Customer ID</label>
                                        <input
                                            type="text"
                                            value={customerFilters.customerId}
                                            onChange={(e) => setCustomerFilters({ ...customerFilters, customerId: e.target.value })}
                                            placeholder="e.g., 10109766"
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-3 gap-4 mb-4">
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Email Address</label>
                                        <input
                                            type="email"
                                            value={customerFilters.email}
                                            onChange={(e) => setCustomerFilters({ ...customerFilters, email: e.target.value })}
                                            placeholder="customer@email.com"
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Phone Number</label>
                                        <input
                                            type="text"
                                            value={customerFilters.phone}
                                            onChange={(e) => setCustomerFilters({ ...customerFilters, phone: e.target.value })}
                                            placeholder="+880..."
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">FFP Number</label>
                                        <input
                                            type="text"
                                            value={customerFilters.ffpNumber}
                                            onChange={(e) => setCustomerFilters({ ...customerFilters, ffpNumber: e.target.value })}
                                            placeholder="Frequent flyer number"
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                </div>

                                <div className="flex justify-end">
                                    <button
                                        onClick={handleCustomerSearch}
                                        disabled={isSearching}
                                        className="bg-blue-600 text-white px-6 py-2 rounded text-sm font-bold shadow hover:bg-blue-700 flex items-center gap-2 disabled:opacity-50"
                                    >
                                        <Search size={16} /> Search Customers
                                    </button>
                                </div>
                            </AccordionSection>
                        )}

                        {/* Ticket Search - Only show when searchType is 'ticket' */}
                        {searchType === 'ticket' && (
                            <AccordionSection
                                title="Search by ticket number"
                                icon={FileText}
                                isActive={activeSection === 'ticket'}
                                onToggle={() => toggleSection('ticket')}
                            >
                                <div className="grid grid-cols-2 gap-4 mb-4">
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">IATA Ticket Number</label>
                                        <input
                                            type="text"
                                            value={ticketFilters.ticketNumber}
                                            onChange={(e) => setTicketFilters({ ...ticketFilters, ticketNumber: e.target.value })}
                                            placeholder="13-digit ticket number"
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">CRS</label>
                                        <select
                                            value={ticketFilters.crs}
                                            onChange={(e) => setTicketFilters({ ...ticketFilters, crs: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none bg-white"
                                        >
                                            <option value="Other CRS">Other CRS</option>
                                            <option value="Amadeus">Amadeus</option>
                                            <option value="Sabre">Sabre</option>
                                            <option value="Galileo">Galileo</option>
                                            <option value="Worldspan">Worldspan</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 gap-4 mb-4">
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Ticket created between</label>
                                        <div className="flex gap-2 items-center">
                                            <input
                                                type="date"
                                                value={ticketFilters.createdFrom}
                                                onChange={(e) => setTicketFilters({ ...ticketFilters, createdFrom: e.target.value })}
                                                className="flex-1 h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                            />
                                            <span className="text-gray-500">and</span>
                                            <input
                                                type="date"
                                                value={ticketFilters.createdTo}
                                                onChange={(e) => setTicketFilters({ ...ticketFilters, createdTo: e.target.value })}
                                                className="flex-1 h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4 mb-4">
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">By</label>
                                        <select
                                            value={ticketFilters.by}
                                            onChange={(e) => setTicketFilters({ ...ticketFilters, by: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none bg-white"
                                        >
                                            <option value="">---</option>
                                            <option value="agent">Agent</option>
                                            <option value="system">System</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Issuing partner</label>
                                        <select
                                            value={ticketFilters.issuingPartner}
                                            onChange={(e) => setTicketFilters({ ...ticketFilters, issuingPartner: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none bg-white"
                                        >
                                            <option value="">---</option>
                                            <option value="partner1">Partner 1</option>
                                            <option value="partner2">Partner 2</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="flex gap-6 mb-4">
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={ticketFilters.onlyItineraryCancelled}
                                            onChange={(e) => setTicketFilters({ ...ticketFilters, onlyItineraryCancelled: e.target.checked })}
                                            className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                                        />
                                        <span className="text-sm text-gray-700">Only Itinerary Cancelled</span>
                                    </label>
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={ticketFilters.displayArchives}
                                            onChange={(e) => setTicketFilters({ ...ticketFilters, displayArchives: e.target.checked })}
                                            className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                                        />
                                        <span className="text-sm text-gray-700">Display Archives</span>
                                    </label>
                                </div>

                                <div className="flex justify-end">
                                    <button
                                        onClick={async () => {
                                            setIsSearching(true);
                                            try {
                                                const all = await getPnrs();
                                                const accessible = filterPnrsByAccess(all, user);
                                                const flattened = flattenPnrsForTickets(accessible);
                                                const term = ticketFilters.ticketNumber.trim();

                                                const results = flattened.filter((p) => {
                                                    const t = p.eticket?.ticketNumber || '';
                                                    if (term && !t.includes(term)) return false;
                                                    // Basic date filtering based on issuedOn or createdAt can go here
                                                    return true;
                                                });
                                                setSearchResults(results);
                                            } catch (err) {
                                                console.error(err);
                                            } finally {
                                                setIsSearching(false);
                                            }
                                        }}
                                        disabled={isSearching}
                                        className="bg-blue-600 text-white px-6 py-2 rounded text-sm font-bold shadow hover:bg-blue-700 flex items-center gap-2 disabled:opacity-50"
                                    >
                                        <Search size={16} /> Search Tickets
                                    </button>
                                </div>
                            </AccordionSection>
                        )}

                        {/* Coupon Search - Only show when searchType is 'coupon' */}
                        {searchType === 'coupon' && (
                            <AccordionSection
                                title="Search By Coupons Information"
                                icon={FileText}
                                isActive={activeSection === 'coupon'}
                                onToggle={() => toggleSection('coupon')}
                            >
                                <div className="grid grid-cols-2 gap-4 mb-4">
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Coupon status</label>
                                        <select
                                            value={couponFilters.couponStatus}
                                            onChange={(e) => setCouponFilters({ ...couponFilters, couponStatus: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none bg-white"
                                        >
                                            <option value="">---</option>
                                            <option value="open">Open</option>
                                            <option value="used">Used</option>
                                            <option value="refunded">Refunded</option>
                                            <option value="exchanged">Exchanged</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Coupon Number</label>
                                        <input
                                            type="text"
                                            value={couponFilters.couponNumber}
                                            onChange={(e) => setCouponFilters({ ...couponFilters, couponNumber: e.target.value })}
                                            placeholder="Enter coupon number"
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 gap-4 mb-4">
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Coupon created between</label>
                                        <div className="flex gap-2 items-center">
                                            <input
                                                type="date"
                                                value={couponFilters.createdFrom}
                                                onChange={(e) => setCouponFilters({ ...couponFilters, createdFrom: e.target.value })}
                                                className="flex-1 h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                            />
                                            <span className="text-gray-500">and</span>
                                            <input
                                                type="date"
                                                value={couponFilters.createdTo}
                                                onChange={(e) => setCouponFilters({ ...couponFilters, createdTo: e.target.value })}
                                                className="flex-1 h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="grid grid-cols-3 gap-4 mb-4">
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">By</label>
                                        <select
                                            value={couponFilters.by}
                                            onChange={(e) => setCouponFilters({ ...couponFilters, by: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none bg-white"
                                        >
                                            <option value="">---</option>
                                            <option value="agent">Agent</option>
                                            <option value="system">System</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Fare Basis</label>
                                        <select
                                            value={couponFilters.fareBasis}
                                            onChange={(e) => setCouponFilters({ ...couponFilters, fareBasis: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none bg-white"
                                        >
                                            <option value="">---</option>
                                            <option value="economy">Economy</option>
                                            <option value="business">Business</option>
                                            <option value="first">First Class</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Issuing partner</label>
                                        <select
                                            value={couponFilters.issuingPartner}
                                            onChange={(e) => setCouponFilters({ ...couponFilters, issuingPartner: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none bg-white"
                                        >
                                            <option value="">---</option>
                                            <option value="partner1">Partner 1</option>
                                            <option value="partner2">Partner 2</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4 mb-4">
                                    <div className="flex flex-col gap-2">
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={couponFilters.displayArchives}
                                                onChange={(e) => setCouponFilters({ ...couponFilters, displayArchives: e.target.checked })}
                                                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                                            />
                                            <span className="text-sm text-gray-700">Display Archives</span>
                                        </label>
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={couponFilters.optionsToHandle}
                                                onChange={(e) => setCouponFilters({ ...couponFilters, optionsToHandle: e.target.checked })}
                                                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                                            />
                                            <span className="text-sm text-gray-700">Options To Handle</span>
                                        </label>
                                    </div>
                                    <div className="flex flex-col gap-2">
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={couponFilters.wlToBeConfirmed}
                                                onChange={(e) => setCouponFilters({ ...couponFilters, wlToBeConfirmed: e.target.checked })}
                                                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                                            />
                                            <span className="text-sm text-gray-700">WL To Be Confirmed</span>
                                        </label>
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={couponFilters.openCouponsOnly}
                                                onChange={(e) => setCouponFilters({ ...couponFilters, openCouponsOnly: e.target.checked })}
                                                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                                            />
                                            <span className="text-sm text-gray-700">Open coupons only</span>
                                        </label>
                                    </div>
                                </div>

                                <div className="flex justify-end">
                                    <button
                                        disabled={isSearching}
                                        className="bg-blue-600 text-white px-6 py-2 rounded text-sm font-bold shadow hover:bg-blue-700 flex items-center gap-2 disabled:opacity-50"
                                    >
                                        <Search size={16} /> Search
                                    </button>
                                </div>
                            </AccordionSection>
                        )}

                        {/* Passenger Search - Only show when searchType is 'passenger' */}
                        {searchType === 'passenger' && (
                            <AccordionSection
                                title="Search By Passenger Information"
                                icon={Users}
                                isActive={activeSection === 'passenger'}
                                onToggle={() => toggleSection('passenger')}
                            >
                                <div className="grid grid-cols-2 gap-4 mb-4">
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Coupon status</label>
                                        <select
                                            value={passengerFilters.couponStatus}
                                            onChange={(e) => setPassengerFilters({ ...passengerFilters, couponStatus: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none bg-white"
                                        >
                                            <option value="">---</option>
                                            <option value="confirmed">Confirmed</option>
                                            <option value="pending">Pending</option>
                                            <option value="cancelled">Cancelled</option>
                                        </select>
                                    </div>
                                    <div className="flex items-end">
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={passengerFilters.onlyItineraryCancelled}
                                                onChange={(e) => setPassengerFilters({ ...passengerFilters, onlyItineraryCancelled: e.target.checked })}
                                                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                                            />
                                            <span className="text-sm text-gray-700">Only itinerary Cancelled</span>
                                        </label>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4 mb-4">
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Passenger Type</label>
                                        <select
                                            value={passengerFilters.passengerType}
                                            onChange={(e) => setPassengerFilters({ ...passengerFilters, passengerType: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none bg-white"
                                        >
                                            <option value="">---</option>
                                            <option value="adult">Adult</option>
                                            <option value="child">Child</option>
                                            <option value="infant">Infant</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Passenger email address</label>
                                        <input
                                            type="email"
                                            value={passengerFilters.email}
                                            onChange={(e) => setPassengerFilters({ ...passengerFilters, email: e.target.value })}
                                            placeholder="email@example.com"
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4 mb-4">
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Surname</label>
                                        <input
                                            type="text"
                                            value={passengerFilters.surname}
                                            onChange={(e) => setPassengerFilters({ ...passengerFilters, surname: e.target.value })}
                                            placeholder="Last name"
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">FirstName</label>
                                        <input
                                            type="text"
                                            value={passengerFilters.firstName}
                                            onChange={(e) => setPassengerFilters({ ...passengerFilters, firstName: e.target.value })}
                                            placeholder="First name"
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4 mb-4">
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Group name</label>
                                        <input
                                            type="text"
                                            value={passengerFilters.groupName}
                                            onChange={(e) => setPassengerFilters({ ...passengerFilters, groupName: e.target.value })}
                                            placeholder="Group name"
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Passenger ID</label>
                                        <input
                                            type="text"
                                            value={passengerFilters.passengerId}
                                            onChange={(e) => setPassengerFilters({ ...passengerFilters, passengerId: e.target.value })}
                                            placeholder="Passenger ID"
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4 mb-4">
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Luggage Number</label>
                                        <input
                                            type="text"
                                            value={passengerFilters.luggageNumber}
                                            onChange={(e) => setPassengerFilters({ ...passengerFilters, luggageNumber: e.target.value })}
                                            placeholder="Luggage number"
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Frequent flyer program</label>
                                        <input
                                            type="text"
                                            value={passengerFilters.frequentFlyerProgram}
                                            onChange={(e) => setPassengerFilters({ ...passengerFilters, frequentFlyerProgram: e.target.value })}
                                            placeholder="FFP number"
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4 mb-4">
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Flight Number</label>
                                        <div className="flex gap-2">
                                            <select
                                                value={passengerFilters.flightNumber}
                                                onChange={(e) => setPassengerFilters({ ...passengerFilters, flightNumber: e.target.value })}
                                                className="w-32 h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none bg-white"
                                            >
                                                <option value="US Bangla">US Bangla</option>
                                                <option value="Biman">Biman</option>
                                                <option value="NovoAir">NovoAir</option>
                                            </select>
                                            <input
                                                type="text"
                                                value={passengerFilters.flightNumberValue}
                                                onChange={(e) => setPassengerFilters({ ...passengerFilters, flightNumberValue: e.target.value })}
                                                placeholder="Flight number"
                                                className="flex-1 h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Departure Date</label>
                                        <input
                                            type="date"
                                            value={passengerFilters.departureDate}
                                            onChange={(e) => setPassengerFilters({ ...passengerFilters, departureDate: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4 mb-4">
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">From</label>
                                        <select
                                            value={passengerFilters.from}
                                            onChange={(e) => setPassengerFilters({ ...passengerFilters, from: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none bg-white"
                                        >
                                            <option value="Departure">Departure</option>
                                            <option value="DAC">DAC - Dhaka</option>
                                            <option value="CXB">CXB - Cox's Bazar</option>
                                            <option value="DXB">DXB - Dubai</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">To</label>
                                        <select
                                            value={passengerFilters.to}
                                            onChange={(e) => setPassengerFilters({ ...passengerFilters, to: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none bg-white"
                                        >
                                            <option value="Arrival">Arrival</option>
                                            <option value="DAC">DAC - Dhaka</option>
                                            <option value="CXB">CXB - Cox's Bazar</option>
                                            <option value="DXB">DXB - Dubai</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="flex items-center gap-6 mb-4">
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={passengerFilters.displayArchives}
                                            onChange={(e) => setPassengerFilters({ ...passengerFilters, displayArchives: e.target.checked })}
                                            className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                                        />
                                        <span className="text-sm text-gray-700">Display Archives</span>
                                    </label>
                                </div>

                                <div className="flex justify-end">
                                    <button
                                        disabled={isSearching}
                                        className="bg-blue-600 text-white px-6 py-2 rounded text-sm font-bold shadow hover:bg-blue-700 flex items-center gap-2 disabled:opacity-50"
                                    >
                                        <Search size={16} /> Search
                                    </button>
                                </div>
                            </AccordionSection>
                        )}
                    </div>
                )}

                {/* Search Results - Always Visible */}
                <div className="card p-3">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-sm font-bold text-gray-700 flex items-center gap-2">
                            <Search size={16} className="text-blue-600" />
                            Search Results {searchResults.length > 0 && `(${searchResults.length})`}
                        </h3>
                        <div className="flex items-center gap-1 rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                            <button
                                type="button"
                                onClick={() => setViewMode('table')}
                                title="Table view"
                                className={`p-1.5 rounded-md transition ${viewMode === 'table' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-400 hover:text-slate-600'}`}
                            >
                                <List size={15} />
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('card')}
                                title="Card view"
                                className={`p-1.5 rounded-md transition ${viewMode === 'card' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-400 hover:text-slate-600'}`}
                            >
                                <LayoutGrid size={15} />
                            </button>
                        </div>
                    </div>

                    {searchResults.length > 0 ? (
                        viewMode === 'card' ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                                {searchResults.map((result, idx) => {
                                    const d = getResultDisplay(result, idx, searchType);
                                    const clickable = Boolean(result?.pnr);
                                    const matchedBookingIds = isBookingIdSearch
                                        ? getMatchingBookingIds(result, quickSearchQuery.trim().toUpperCase())
                                        : [];
                                    return (
                                        <div
                                            key={result.uniqueRowKey || `${result?.pnr || result?.id || 'card'}-${idx}`}
                                            onClick={() => {
                                                if (!clickable) return;
                                                if (isBookingIdSearch) {
                                                    onOpenCart?.({ ...result, focusBookingId: matchedBookingIds[0] });
                                                } else {
                                                    onViewPNR?.(result);
                                                }
                                            }}
                                            className={`card p-3 transition ${clickable ? 'cursor-pointer hover:shadow-md hover:border-blue-300' : 'opacity-70'}`}
                                        >
                                            <div className="flex items-start justify-between gap-2 mb-2">
                                                <span className="text-sm font-bold text-blue-600">{result?.pnr || '-'}</span>
                                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium whitespace-nowrap ${d.statusClass}`}>
                                                    {d.normalizedStatus || '-'}
                                                </span>
                                            </div>
                                            <div className="text-xs font-semibold text-slate-700 mb-0.5">{d.routeDisplay}</div>
                                            <div className="text-[11px] text-slate-500 mb-2">{d.flightDisplay}</div>
                                            <div className="text-[11px] text-slate-500 mb-2">{d.journeyType} &middot; RBD {d.rowRbd}</div>

                                            {searchType === 'ticket' ? (
                                                <div className="text-[11px] text-slate-600 mb-2">
                                                    <div>Ticket: {d.ticketDisplay}</div>
                                                    <div className="truncate">{d.paxNames}</div>
                                                </div>
                                            ) : (
                                                <div className="text-[11px] text-slate-600 mb-2">
                                                    {d.paxCounts.A} Adult{d.paxCounts.C ? `, ${d.paxCounts.C} Child` : ''}{d.paxCounts.I ? `, ${d.paxCounts.I} Infant` : ''}
                                                </div>
                                            )}
                                            {isBookingIdSearch && (
                                                <div className="text-[11px] text-indigo-600 font-semibold mb-2 truncate" title={matchedBookingIds.join(', ')}>
                                                    {bookingIdColumnLabel}{matchedBookingIds.length > 1 ? 's' : ''}: {matchedBookingIds.join(', ') || '-'}
                                                </div>
                                            )}

                                            <div className="flex items-end justify-between border-t border-slate-100 pt-2">
                                                <span className="text-[10px] text-slate-400">{d.timestampDisplay}</span>
                                                <span className="text-sm font-semibold text-slate-800">{d.currency} {d.amount}</span>
                                            </div>
                                            <div className="flex items-center justify-between mt-1">
                                                <span className="text-[10px] text-slate-400">{d.pointOfSale}</span>
                                                <span className="text-[10px] text-slate-400">{d.userId}</span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="overflow-x-auto rounded-lg border border-slate-200">
                                <table className="w-full text-left text-[11px]">
                                    <thead className="bg-slate-100 text-slate-600 uppercase text-[10px] tracking-wide">
                                        <tr>
                                            <th className="px-2 py-2">PNR Code</th>
                                            <th className="px-2 py-2">Route Info</th>
                                            <th className="px-2 py-2">Flight Number</th>
                                            <th className="px-2 py-2">Status</th>
                                            <th className="px-2 py-2">Journey Type</th>
                                            <th className="px-2 py-2">RBD</th>
                                            {searchType === 'ticket' ? (
                                                <>
                                                    <th className="px-2 py-2">Ticket Number</th>
                                                    <th className="px-2 py-2">Name</th>
                                                </>
                                            ) : (
                                                <>
                                                    <th className="px-2 py-2">AD</th>
                                                    <th className="px-2 py-2">CH</th>
                                                    <th className="px-2 py-2">IN</th>
                                                </>
                                            )}
                                            {isBookingIdSearch && <th className="px-2 py-2">{bookingIdColumnLabel}</th>}
                                            <th className="px-2 py-2">Date</th>
                                            <th className="px-2 py-2">Currency</th>
                                            <th className="px-2 py-2 text-right">Amount</th>
                                            <th className="px-2 py-2">Point Of Sale</th>
                                            <th className="px-2 py-2">User ID</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-300">
                                        {searchResults.map((result, idx) => {
                                            const d = getResultDisplay(result, idx, searchType);
                                            const matchedBookingIds = isBookingIdSearch
                                                ? getMatchingBookingIds(result, quickSearchQuery.trim().toUpperCase())
                                                : [];
                                            return (
                                                <tr
                                                    key={result.uniqueRowKey || `${result?.pnr || result?.id || 'row'}-${idx}`}
                                                    onClick={() => {
                                                        if (!result?.pnr) return;
                                                        if (isBookingIdSearch) {
                                                            onOpenCart?.({ ...result, focusBookingId: matchedBookingIds[0] });
                                                        } else {
                                                            onViewPNR?.(result);
                                                        }
                                                    }}
                                                    className={`${result?.pnr ? `cursor-pointer ${d.rowStatusClass}` : ''}`}
                                                >
                                                    <td className="px-2 py-2 text-[12px] font-bold text-blue-600">{result?.pnr || '-'}</td>
                                                    <td className="px-2 py-2 text-slate-700">{d.routeDisplay}</td>
                                                    <td className="px-2 py-2 text-slate-700">{d.flightDisplay}</td>
                                                    <td className="px-2 py-2">
                                                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${d.statusClass}`}>
                                                            {d.normalizedStatus || '-'}
                                                        </span>
                                                    </td>
                                                    <td className="px-2 py-2 text-slate-700">{d.journeyType}</td>
                                                    <td className="px-2 py-2 text-slate-700">{d.rowRbd}</td>
                                                    {searchType === 'ticket' ? (
                                                        <>
                                                            <td className="px-2 py-2 text-slate-700">{d.ticketDisplay}</td>
                                                            <td className="px-2 py-2 text-slate-700">{d.paxNames}</td>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <td className="px-2 py-2 text-slate-700">{d.paxCounts.A}</td>
                                                            <td className="px-2 py-2 text-slate-700">{d.paxCounts.C}</td>
                                                            <td className="px-2 py-2 text-slate-700">{d.paxCounts.I}</td>
                                                        </>
                                                    )}
                                                    {isBookingIdSearch && (
                                                        <td className="px-2 py-2 font-semibold text-indigo-600">{matchedBookingIds.join(', ') || '-'}</td>
                                                    )}
                                                    <td className="px-2 py-2 text-slate-700">{d.timestampDisplay}</td>
                                                    <td className="px-2 py-2 text-slate-700">{d.currency}</td>
                                                    <td className="px-2 py-2 text-right font-semibold text-slate-800">{d.amount}</td>
                                                    <td className="px-2 py-2 text-slate-700">{d.pointOfSale}</td>
                                                    <td className="px-2 py-2 text-slate-700">{d.userId}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )
                    ) : (
                        <div className="text-center py-8 text-gray-400">
                            <Search size={32} className="mx-auto mb-2 opacity-30" />
                            <p className="text-sm">No results yet</p>
                            <p className="text-xs mt-1">Use the search bar above or advanced filters</p>
                        </div>
                    )}
                </div>
            </main >
        </div >
    );
};

export default SearchPage;
