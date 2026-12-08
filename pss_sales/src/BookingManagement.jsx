import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Header from './components/Header';
import { useAuth } from './utils/AuthContext';
import { canManagePnr } from './utils/auth';
import {
    Printer, RefreshCw, Layers, Plus, Settings, Link, Share2,
    DollarSign, XCircle, CheckSquare, CreditCard, Edit3,
    FileText, Plane, Download, Trash2, ArrowRight, ArrowLeft, ChevronDown, ChevronUp,
    Filter, MoreHorizontal, Hexagon, Users, PhoneCall, User, Eye, AlertCircle, Clock, Upload,
    ShoppingCart
} from 'lucide-react';
import { getPnrByCode, updatePnr, createPnr, getPnrs, getCustomers, searchClients, inventoryLegs } from './services/api';
import { extractDocumentFields } from './utils/documentExtraction';
import BookingHistoryModal from './components/BookingHistoryModal';
import SeatMap from './SeatMap';
import { processWaitlistForFlight } from './utils/waitlist';
import { useCart } from './contexts/CartContext';
import {
    CART_KIND_LABELS, CART_KIND_BADGE_CLASS, computeRefundForCoupons, isPassengerComplete,
    computeTicketAndAddFlightCheckout, inventoryFieldsOf,
} from './utils/cartHelpers';
import { isInternationalItinerary } from './utils/routePricing';
import AncillaryPicker from './components/AncillaryPicker';
import SsrPicker from './components/SsrPicker';
import { useAncillaryCatalog, useSsrCatalog, paxTypeCode } from './services/inventory';
import { fetchRefundQuote, fetchReissueQuote, withEngineRefund, repricePnr } from './services/pricing';
import IndicativeFareBadge from './components/IndicativeFareBadge';

// Ancillaries come from Inventory's catalogue; the old ancillary type is kept on each item
// (from the product's category kind) for the screens that group by it.
const ANCILLARY_TYPE_OF_KIND = { baggage: 'Baggage', meal: 'Meals', seat: 'Seat', lounge: 'Lounge' };

// Airport/station code → IANA timezone, used to show the booking station's local time
// alongside the agent's own local time when comparing a PNR time limit (e.g. a PNR created
// by a sales agent at the Dubai station).
const STATION_TIMEZONES = {
    DXB: 'Asia/Dubai', AUH: 'Asia/Dubai', SHJ: 'Asia/Dubai', RKT: 'Asia/Dubai',
    DOH: 'Asia/Qatar',
    JED: 'Asia/Riyadh', RUH: 'Asia/Riyadh', DMM: 'Asia/Riyadh', MED: 'Asia/Riyadh',
    KWI: 'Asia/Kuwait',
    BAH: 'Asia/Bahrain',
    MCT: 'Asia/Muscat',
    AMM: 'Asia/Amman',
    BEY: 'Asia/Beirut',
    CAI: 'Africa/Cairo',
    IST: 'Europe/Istanbul', SAW: 'Europe/Istanbul',
    KHI: 'Asia/Karachi', LHE: 'Asia/Karachi', ISB: 'Asia/Karachi',
    DEL: 'Asia/Kolkata', BOM: 'Asia/Kolkata', COK: 'Asia/Kolkata', MAA: 'Asia/Kolkata', BLR: 'Asia/Kolkata', HYD: 'Asia/Kolkata',
    DAC: 'Asia/Dhaka',
    KTM: 'Asia/Kathmandu',
    CMB: 'Asia/Colombo',
    KUL: 'Asia/Kuala_Lumpur',
    SIN: 'Asia/Singapore',
    BKK: 'Asia/Bangkok',
    MNL: 'Asia/Manila',
    HKG: 'Asia/Hong_Kong',
    LHR: 'Europe/London', LGW: 'Europe/London',
    CDG: 'Europe/Paris',
    FRA: 'Europe/Berlin',
    JFK: 'America/New_York', EWR: 'America/New_York',
    ORD: 'America/Chicago',
    LAX: 'America/Los_Angeles',
};

const getStationTimeZone = (cityLabel) => {
    const match = String(cityLabel || '').trim().match(/^([A-Za-z]{3})\b/);
    const code = match ? match[1].toUpperCase() : '';
    return STATION_TIMEZONES[code] || null;
};

const formatInTimeZone = (dateTimeValue, timeZone) => {
    if (!dateTimeValue) return '';
    const d = new Date(dateTimeValue);
    if (Number.isNaN(d.getTime())) return '';
    try {
        return d.toLocaleString('en-GB', {
            timeZone,
            day: '2-digit', month: 'short', year: 'numeric',
            hour: '2-digit', minute: '2-digit', hour12: false,
        });
    } catch {
        return d.toLocaleString();
    }
};

const LOCAL_TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

// Shows the time limit in the agent's own timezone plus the booking station's timezone
// (derived from the City field) so an agent can compare against a PNR time limit set by a
// sales person at another station (e.g. Dubai).
const TimeLimitZones = ({ dateTime, city, className = '' }) => {
    if (!dateTime) return null;
    const stationTz = getStationTimeZone(city);
    const localLabel = formatInTimeZone(dateTime, LOCAL_TIME_ZONE);
    const stationLabel = stationTz ? formatInTimeZone(dateTime, stationTz) : null;
    if (!localLabel) return null;
    return (
        <div className={`flex flex-wrap gap-x-4 gap-y-0.5 text-[10px] text-slate-500 ${className}`}>
            <span><span className="font-semibold text-slate-600">Your time ({LOCAL_TIME_ZONE}):</span> {localLabel}</span>
            {stationLabel && stationTz !== LOCAL_TIME_ZONE && (
                <span><span className="font-semibold text-slate-600">{city} ({stationTz}):</span> {stationLabel}</span>
            )}
        </div>
    );
};

// Hover breakdown for the header's Payment Due indicator — lives inside a `relative group`
// wrapper so it shows on hover of the icon/button next to it.
const PaymentDueTooltip = ({ items, total, formatMoney }) => (
    <div className="pointer-events-none absolute right-0 top-full mt-2 w-64 rounded-lg border border-slate-200 bg-white shadow-xl p-3 text-left z-50 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150">
        <div className="text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-2">
            {items.length ? 'Payment Due' : 'All Payments Settled'}
        </div>
        {items.length ? (
            <div className="space-y-1.5">
                {items.map((item) => (
                    <div key={item.key} className="flex items-center justify-between gap-3 text-xs">
                        <span className="text-slate-600">{item.label}</span>
                        <span className="font-semibold text-rose-600">{formatMoney(item.amount)}</span>
                    </div>
                ))}
                <div className="pt-1.5 mt-1 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">Total Due</span>
                    <span className="font-bold text-rose-700">{formatMoney(total)}</span>
                </div>
            </div>
        ) : (
            <div className="text-xs text-slate-500">No pending payments — balance is zero.</div>
        )}
    </div>
);

const IconButton = ({ icon: Icon, onClick }) => (
    <button
        type="button"
        onClick={onClick}
        className="w-9 h-9 flex items-center justify-center rounded bg-slate-100 hover:bg-slate-200 text-slate-500 border border-slate-200 transition-colors">
        <Icon size={18} />
    </button>
);

const HeaderIconButton = ({ icon: Icon, onClick }) => (
    <button
        type="button"
        onClick={onClick}
        className="w-7 h-7 flex items-center justify-center rounded border border-slate-200 bg-white text-slate-500 hover:bg-slate-100"
    >
        <Icon size={14} />
    </button>
);

const SectionBlock = ({ title, badge, open, onToggle, actions, children, tone = 'neutral', alt = null }) => {
    const toneStyles = {
        neutral: { outer: 'bg-white', header: 'bg-slate-50', body: 'bg-white', accent: 'border-l-slate-200' },
    };
    const stripeStyles = [
        { header: 'bg-[var(--primary-light)]', accent: 'border-l-[var(--primary)]' },
        { header: 'bg-[var(--bg-page)]', accent: 'border-l-slate-400' },
    ];
    const palette = toneStyles[tone] || toneStyles.neutral;
    const stripe = typeof alt === 'number' ? stripeStyles[alt % 2] : null;
    return (
    <div className={`mx-5 mb-1.5 rounded-xl border border-slate-200 ${palette.outer} shadow-sm overflow-hidden border-l-4 ${stripe ? stripe.accent : palette.accent}`}>
        <div className={`flex items-center justify-between min-h-9 px-2 py-0.5 ${stripe ? stripe.header : palette.header} border-b border-slate-300`}>
            <div className="flex items-center gap-3">
                <div className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">{title}</div>
                {badge ? (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[var(--primary-light)] text-[var(--primary)] leading-none border border-[var(--primary)]/20">
                        {badge}
                    </span>
                ) : null}
            </div>
            <div className="flex items-center gap-2 text-slate-700">
                {actions}
                <button
                    type="button"
                    onClick={onToggle}
                    className="w-7 h-7 rounded-full border border-slate-200 bg-white text-slate-600 flex items-center justify-center hover:bg-slate-100"
                    aria-label={open ? `Collapse ${title}` : `Expand ${title}`}
                >
                    {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
            </div>
        </div>
        {open ? (
            <div className={`px-2 py-1.5 ${palette.body}`}>{children}</div>
        ) : null}
    </div>
    );
};

const BookingManagement = ({ searchData, flightSelectionData, customerData, passengerData, onHome, generatedPNR, onBookingClick, onSearchClick, onAddTicket, onViewPNR, onOpenCart, onCashboxClick, onReroute, rerouteContext, onClearReroute }) => {
    const { user } = useAuth();
    const {
        cartItems: allCartItems, addToCart, removeFromCart,
        setActivePnrCode, pendingBookingId,
    } = useCart();
    const [pnrData, setPnrData] = useState(null);
    const [passengersState, setPassengersState] = useState([]);
    const [activePanel, setActivePanel] = useState('timeLimit');
    const [sectionOpen, setSectionOpen] = useState({
        customers: true,
        itinerary: true,
        fares: true,
        contacts: true,
        ssr: true,
        ancillary: true,
        osi: true,
        timeLimit: true,
        remarks: true,
        eticket: false,
        emd: false,
    });
    const [timeLimits, setTimeLimits] = useState([]);
    const [newTimeLimit, setNewTimeLimit] = useState({
        city: 'DXB - Dubai',
        dateTime: '',
        remarks: '',
    });
    const [ssrs, setSsrs] = useState([]);
    const [isSsrOpen, setIsSsrOpen] = useState(false);
    const [editingSsrId, setEditingSsrId] = useState(null);
    const [ssrForm, setSsrForm] = useState({
        code: '',
        segment: '',
        passenger: '',
        status: 'HK',
        remarks: '',
    });
    // Documents uploaded against this PNR — each stored as {id, name, description, dataUrl, mimeType, size, uploadedAt, uploadedBy}
    const [documents, setDocuments] = useState([]);
    const [isUploadDocumentsModalOpen, setIsUploadDocumentsModalOpen] = useState(false);
    const [documentUploadDrafts, setDocumentUploadDrafts] = useState([]);
    const [isReadingDocuments, setIsReadingDocuments] = useState(false);

    // Helper Functions (Moved up to avoid TDZ errors)
    const formatDate = (dateStr) => {
        // No date given — fall back to today (formatted the same way as a real date below)
        // instead of a fixed placeholder that goes stale once the calendar moves past it.
        const todayFallback = () => new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' });
        if (!dateStr) return todayFallback();
        if (dateStr instanceof Date) {
            return dateStr.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        }
        const raw = String(dateStr).trim();
        if (!raw) return todayFallback();
        let parsed = new Date(raw);
        if (Number.isNaN(parsed.getTime())) {
            const slashMatch = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
            if (slashMatch) {
                const day = Number(slashMatch[1]);
                const month = Number(slashMatch[2]) - 1;
                let year = Number(slashMatch[3]);
                if (year < 100) year += 2000;
                parsed = new Date(year, month, day);
            } else {
                const textMatch = raw.match(/^(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})$/);
                if (textMatch) {
                    const day = Number(textMatch[1]);
                    const monthLabel = textMatch[2].slice(0, 3).toLowerCase();
                    const year = Number(textMatch[3]);
                    const monthMap = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
                    const month = monthMap[monthLabel];
                    if (month !== undefined) parsed = new Date(year, month, day);
                }
            }
        }
        if (Number.isNaN(parsed.getTime())) return raw;
        return parsed.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' });
    };

    const formatDateTime = (dateStr, timeStr) => {
        const date = formatDate(dateStr);
        const fallbackTime = '10:00';
        const safeTime = !timeStr || timeStr === 'TBD' ? fallbackTime : timeStr;
        return `${date} ${safeTime}`;
    };

    const formatSegmentTime = (timeStr) => (!timeStr || timeStr === 'TBD' ? '10:00' : timeStr);

    const deriveArrivalTime = (departureTime) => {
        const [hh, mm] = String(departureTime || '').split(':').map((v) => Number(v));
        if (!Number.isFinite(hh) || !Number.isFinite(mm)) return '12:00';
        const totalMinutes = (hh * 60 + mm + 120) % (24 * 60);
        const nextHour = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
        const nextMinute = String(totalMinutes % 60).padStart(2, '0');
        return `${nextHour}:${nextMinute}`;
    };

    const normalizePassengerDependencies = (list = []) => {
        const adults = list
            .map((p, idx) => ({ idx, type: String(p?.type || '').toLowerCase() }))
            .filter((item) => item.type.startsWith('adult'))
            .map((item) => item.idx);
        return list.map((p, idx) => {
            const isInfant = String(p?.type || '').toLowerCase().startsWith('infant');
            const linked = Number.isFinite(p?.linkedAdultIndex) ? Number(p.linkedAdultIndex) : null;
            const safeLinkedAdultIndex = isInfant
                ? (adults.includes(linked) ? linked : (adults.find((adultIdx) => adultIdx !== idx) ?? adults[0] ?? null))
                : null;
            // Every passenger keeps a stable, unique ID for its lifetime (assigned once, preserved
            // across re-renders and PNR splits) so that passengers sharing the same name can still
            // be told apart in Passenger Info and the Split PNR flow.
            const paxId = p.paxId || `PAX${idx + 1}`;
            return { ...p, paxId, linkedAdultIndex: safeLinkedAdultIndex };
        });
    };

    const getRbdSymbol = (seg) => {
        const raw = seg?.rbd || seg?.bookingClass || seg?.class || '';
        if (!raw) return '-';
        const value = String(raw).trim().toUpperCase();
        if (/^[A-Z]{1,2}$/.test(value)) return value;
        if (/^[A-Z]\d+$/.test(value)) return value.replace(/\d+/g, '');
        if (/^[A-Z]{1,2}\d+$/.test(value)) return value.replace(/\d+/g, '');
        return '-';
    };

    // Carrier is derived from the flight number's airline prefix rather than stored per
    // segment — every code currently issued in this system is BS (US-Bangla Airlines), but
    // deriving it keeps interline/codeshare segments from silently mislabeling the carrier.
    const CARRIER_NAMES = { BS: 'US-Bangla Airlines' };
    const getCarrierName = (seg) => {
        const match = String(seg?.flightNumber || '').match(/^([A-Za-z]{2})/);
        const code = match ? match[1].toUpperCase() : 'BS';
        return CARRIER_NAMES[code] || code;
    };
    const getFleetInfo = (seg) => (seg?.aircraft ? `${seg.aircraft} · Non stop` : 'Non stop');

    // History tracking helper
    const addHistoryEntry = (historyArray, type, action, description, details = {}) => {
        const entry = {
            type,
            action,
            description,
            timestamp: new Date().toISOString(),
            performedBy: user?.name || 'System',
            role: user?.role || 'SYSTEM',
            details
        };
        return [...(historyArray || []), entry];
    };

    const passengers = useMemo(() => {
        if (pnrData?.passengers?.length) return pnrData.passengers;
        if (passengerData?.passengers?.length && !pnrData) return passengerData.passengers;
        return [];
    }, [passengerData, pnrData]);

    const segments = useMemo(() => {
        let baseSegments = [];
        if (pnrData?.segments?.length) {
            baseSegments = pnrData.segments.map(seg => ({
                id: seg.id || seg.segmentId || seg.code,
                route: seg.route || `${seg.origin || ''} - ${seg.destination || ''}`,
                date: formatDate(seg.date),
                time: seg.time || 'TBD',
                flightNumber: seg.flightNumber || seg.flightNo || '',
                duration: seg.duration || '',
                class: seg.class || 'Economy',
                status: seg.status || '',
                origin: seg.origin || '',
                destination: seg.destination || '',
                aircraft: seg.aircraft || '',
                // Present only on a passenger-scoped ADD_FLIGHT segment; absent means "everyone."
                passengerIndexes: seg.passengerIndexes,
                // Inventory data: kept so saving the PNR still sells the same flights and seats.
                ...inventoryFieldsOf(seg),
            }));
        } else if (pnrData?.route || pnrData?.origin) {
            baseSegments = [{
                id: 'SEG1',
                route: pnrData.route || `${pnrData.origin || ''} - ${pnrData.destination || ''}`,
                date: formatDate(pnrData.date),
                time: pnrData.flight ? `${pnrData.flight.departure} - ${pnrData.flight.arrival}` : 'TBD',
                flightNumber: pnrData.flight?.flightNumber || '',
                duration: pnrData.flight?.duration || '',
                class: pnrData.flight?.class || ''
            }];
        } else if (flightSelectionData?.selectedFlight && searchData?.route) {
            baseSegments = [{
                id: 'SEG1',
                route: `${searchData.route.origin} - ${searchData.route.destination}`,
                date: formatDate(searchData.date),
                time: `${flightSelectionData.selectedFlight.departure} - ${flightSelectionData.selectedFlight.arrival}`,
                flightNumber: flightSelectionData.selectedFlight.flightNumber,
                duration: flightSelectionData.selectedFlight.duration,
                class: flightSelectionData.selectedFlight.class
            }];
        } else if (searchData?.segments?.length) {
            baseSegments = searchData.segments.map((seg, idx) => ({
                id: seg.id || seg.segmentId || `SEG${idx + 1}`,
                route: `${seg.origin} - ${seg.destination}`,
                date: formatDate(seg.date),
                time: `${seg.departureTime} - ${seg.arrivalTime}`,
                flightNumber: seg.flightNumber,
                duration: seg.duration,
                class: seg.class
            }));
        }

        // Apply reroute replacement
        if (rerouteContext && flightSelectionData && baseSegments.length > 0) {
            const newFlight = flightSelectionData.selectedFlight || flightSelectionData;
            const origin = newFlight.origin || (searchData?.route?.origin);
            const destination = newFlight.destination || (searchData?.route?.destination);
            
            const newSeg = {
                id: `NEWSEG-${Date.now()}`,
                route: `${origin} - ${destination}`,
                date: formatDate(newFlight.date || searchData?.date),
                time: `${newFlight.departure || newFlight.departureTime || ''} - ${newFlight.arrival || newFlight.arrivalTime || ''}`,
                flightNumber: newFlight.flightNumber || newFlight.flightNo || '',
                duration: newFlight.duration || '',
                class: newFlight.class || flightSelectionData.selectedSegments?.[0]?.rbd || 'Economy',
                status: 'HK',
                origin: origin,
                destination: destination,
                // The flights behind this journey, which the Sales API sells in Inventory.
                legs: inventoryLegs(flightSelectionData.selectedSegments),
            };
            
            const updatedSegments = [...baseSegments];
            if (rerouteContext.deletedSegmentIndex >= 0 && rerouteContext.deletedSegmentIndex < updatedSegments.length) {
                updatedSegments[rerouteContext.deletedSegmentIndex] = newSeg;
            }
            return updatedSegments;
        }

        return baseSegments;
    }, [pnrData, flightSelectionData, searchData, rerouteContext]);
    // Any segment crossing a border makes the whole itinerary "international" — passport +
    // visa (with document images) become mandatory API/DOCS data for every passenger before
    // ticketing, not just optional detail.
    const isInternational = useMemo(() => isInternationalItinerary(segments), [segments]);
    // Full requirement for an international itinerary: passport number + the passport image
    // itself, plus visa number + the visa image itself — not just the text fields.
    const isPassengerApiComplete = (passenger = {}) => {
        const api = passenger?.apiInfo || {};
        return Boolean(
            (api.passportNumber || passenger.passport) && api.passportImage
            && api.visaNumber && api.visaImage
        );
    };
    const [ancillaries, setAncillaries] = useState([]);
    // Ancillary requests go through a queue (handled from the SSR section) before payment:
    // PENDING (awaiting accept/reject, auto 1-hour time limit) → ACCEPTED (awaiting payment,
    // deadline set by the accepting person) → PAID (ancillary + EMD created). Missing either
    // deadline auto-rejects the request.
    const [ancillaryRequests, setAncillaryRequests] = useState([]);
    const [acceptingRequestId, setAcceptingRequestId] = useState(null);
    const [acceptDeadlineDraft, setAcceptDeadlineDraft] = useState('');
    const [nowTick, setNowTick] = useState(() => Date.now());
    const [isAncillaryOpen, setIsAncillaryOpen] = useState(false);
    const [editingAncillaryId, setEditingAncillaryId] = useState(null);
    const [ancillaryForm, setAncillaryForm] = useState({
        type: '',
        product: null, // Inventory catalogue product; type/price/name/code come from it
        segment: '',
        passenger: '',
        quantity: 1,
        unitPrice: '',
        remarks: '',
    });
    // Cart items (fare/ancillary/SSR) scoped to this PNR, out of the global cart.
    const cartItems = useMemo(
        () => allCartItems.filter((i) => i.pnrCode === pnrData?.pnr),
        [allCartItems, pnrData?.pnr]
    );
    // Checkout gate (mirrors CartPage.jsx's identical check, same `isPassengerComplete` rule):
    // every passenger this checkout would actually ticket/carry must have a real name + DOB.
    const incompletePassengerNames = useMemo(() => {
        const currentPax = passengersState.length ? passengersState : passengers;
        const names = new Set();
        const nameFor = (p, fallback) => `${p?.firstName || ''} ${p?.lastName || ''}`.trim() || fallback;
        if (cartItems.some((i) => i.kind === 'FARE' || i.kind === 'REROUTE')) {
            currentPax.forEach((p, idx) => {
                if (!isPassengerComplete(p)) names.add(nameFor(p, `Passenger ${idx + 1}`));
            });
        }
        cartItems.filter((i) => i.kind === 'ADD_FLIGHT').forEach((item) => {
            (item.passengerList || []).forEach((entry) => {
                const p = entry.source === 'existing' ? currentPax[entry.existingIndex] : entry;
                if (!isPassengerComplete(p)) names.add(nameFor(p, 'New Passenger'));
            });
        });
        return Array.from(names);
    }, [cartItems, passengersState, passengers]);
    // International itinerary gate: ticketing (a FARE/REROUTE cart item) additionally requires
    // passport + visa (number and document image) for every passenger, not just name + DOB.
    const incompleteApiPassengerNames = useMemo(() => {
        if (!isInternational) return [];
        const currentPax = passengersState.length ? passengersState : passengers;
        const names = [];
        if (cartItems.some((i) => i.kind === 'FARE' || i.kind === 'REROUTE')) {
            currentPax.forEach((p, idx) => {
                if (!isPassengerApiComplete(p)) {
                    const name = `${p?.firstName || ''} ${p?.lastName || ''}`.trim() || `Passenger ${idx + 1}`;
                    names.push(name);
                }
            });
        }
        return names;
    }, [isInternational, cartItems, passengersState, passengers]);
    const cartHubRef = useRef(null);
    const customerSectionRef = useRef(null);
    const itinerarySectionRef = useRef(null);
    const fareSectionRef = useRef(null);
    const contactsSectionRef = useRef(null);
    const ssrSectionRef = useRef(null);
    const osiSectionRef = useRef(null);
    const ancillarySectionRef = useRef(null);
    const timeLimitSectionRef = useRef(null);
    const remarksSectionRef = useRef(null);
    const eticketSectionRef = useRef(null);
    const emdSectionRef = useRef(null);
    const defaultRemarks = ['Customer advised of BS terms and conditions.'];
    const defaultEticketForm = {
        ticketNumber: '',
        ticketNumbers: [],
        status: 'Not Issued',
        issuedOn: '',
    };

    const defaultEmdForm = {
        documentNumber: '',
        type: '',
        amount: '',
    };
    const defaultAgentContactForm = {
        name: '',
        phone: '',
        email: '',
        address: '',
        city: '',
        country: '',
    };
    const defaultPassengerContactForm = {
        name: '',
        phone: '',
        email: '',
        address: '',
        city: '',
        country: '',
    };
    const defaultDestinationContact = {
        name: '',
        phone: '',
        email: '',
        address: '',
        city: '',
        country: '',
    };
    const defaultContactRows = [
        { id: `contact-${Date.now()}-1`, passengerIndex: 0, name: '', email: '', phone: '', mobile: '', countryCode: '+880', communicate: true },
    ];
    const [remarks, setRemarks] = useState(defaultRemarks);
    const [remarkInput, setRemarkInput] = useState('');
    const [pnrStatus, setPnrStatus] = useState('Active');
    const [isActionMenuOpen, setIsActionMenuOpen] = useState(false);
    const [isPrintDropdownOpen, setIsPrintDropdownOpen] = useState(false);
    const [isScrolled, setIsScrolled] = useState(false);
    const [printView, setPrintView] = useState('summary'); // summary | memo | ticket | refund
    const [taxPassengerOpen, setTaxPassengerOpen] = useState({});
    const [isRefundModalOpen, setIsRefundModalOpen] = useState(false);
    const [refundCouponSelection, setRefundCouponSelection] = useState({});
    const [refundSegmentSelection, setRefundSegmentSelection] = useState({});
    const [emdRecords, setEmdRecords] = useState([]);
    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
    const [paymentForm, setPaymentForm] = useState({ method: 'Cash', transactionId: '' });
    const [isSeatMapModalOpen, setIsSeatMapModalOpen] = useState(false);
    const [seatMapDraftAncillary, setSeatMapDraftAncillary] = useState(null);
    const [seatAssignments, setSeatAssignments] = useState({});
    const [seatMapActiveTool, setSeatMapActiveTool] = useState(null);
    const [seatMapLabels, setSeatMapLabels] = useState({});
    const [isSplitModalOpen, setIsSplitModalOpen] = useState(false);
    const [splitSelection, setSplitSelection] = useState({});
    const [isTimeLimitModalOpen, setIsTimeLimitModalOpen] = useState(false);
    const [isCustomerDetailsModalOpen, setIsCustomerDetailsModalOpen] = useState(false);
    const [childPnrs, setChildPnrs] = useState([]);
    // Transfer Booking state
    const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
    const [transferSearchQuery, setTransferSearchQuery] = useState('');
    const [transferSearchResults, setTransferSearchResults] = useState([]);
    const [transferSearchLoading, setTransferSearchLoading] = useState(false);
    const [transferSelectedCustomer, setTransferSelectedCustomer] = useState(null);
    const [transferConfirming, setTransferConfirming] = useState(false);
    const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
    const [eticketForm, setEticketForm] = useState(defaultEticketForm);
    const [emdForm, setEmdForm] = useState(defaultEmdForm);
    const [agentContactForm, setAgentContactForm] = useState(defaultAgentContactForm);
    const [passengerContactForm, setPassengerContactForm] = useState(defaultPassengerContactForm);
    const [destinationContact, setDestinationContact] = useState(defaultDestinationContact);
    const [contactTab, setContactTab] = useState('passenger');
    const [contactRows, setContactRows] = useState(defaultContactRows);
    const [agentContactRows, setAgentContactRows] = useState([]);
    const [emergencyContactRows, setEmergencyContactRows] = useState([]);
    const [contactRefused, setContactRefused] = useState(false);
    const [ancillarySelectAllPassengers, setAncillarySelectAllPassengers] = useState(false);
    const [ancillarySelectedPassengers, setAncillarySelectedPassengers] = useState({});
    const [isAncillaryPassengerModalOpen, setIsAncillaryPassengerModalOpen] = useState(false);
    const [fareViewTab, setFareViewTab] = useState('all');
    const [openItineraryPassengers, setOpenItineraryPassengers] = useState({});
    const defaultApiForm = {
        passportType: 'P',
        passportCountryCode: '',
        passportNumber: '',
        passportSurname: '',
        passportGivenName: '',
        passportDateOfBirth: '',
        passportIssueDate: '',
        passportExpiry: '',
        passportPreviousNumber: '',
        passportIssueCountry: '',
        passportIssuingAuthority: '',
        passportNationality: '',
        passportPlaceOfBirth: '',
        visaNumber: '',
        visaIssueDate: '',
        visaType: '',
        visaExpiry: '',
        visaIssueCountry: '',
        visaContactNumber: '',
        visaEntries: '',
        visaPurpose: '',
        passportImage: '',
        visaImage: '',
    };
    const [isApiModalOpen, setIsApiModalOpen] = useState(false);
    const [apiPassengerIndex, setApiPassengerIndex] = useState(null);
    const [apiForm, setApiForm] = useState(defaultApiForm);
    const [apiDetailTab, setApiDetailTab] = useState('passport');
    const [isExtractingDoc, setIsExtractingDoc] = useState(false);
    const [docExtractMessage, setDocExtractMessage] = useState(null);
    const docFileInputRef = useRef(null);
    const documentUploadInputRef = useRef(null);

    const readFileAsDataUrl = (file) => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });

    const handleDocumentFileChange = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setDocExtractMessage(null);
        setIsExtractingDoc(true);
        try {
            // Keep the actual uploaded image, not just OCR-extracted text — it's the document
            // itself that's required for an international itinerary, alongside the fields.
            const imageDataUrl = await readFileAsDataUrl(file);
            const imageField = apiDetailTab === 'visa' ? 'visaImage' : 'passportImage';
            setApiForm((prev) => ({ ...prev, [imageField]: imageDataUrl }));

            const { default: Tesseract } = await import('tesseract.js');
            const { data } = await Tesseract.recognize(file, 'eng');
            const { fields, matchedCount, hasPassportData, hasVisaData } = extractDocumentFields(data.text || '');
            if (matchedCount === 0) {
                setDocExtractMessage({ type: 'success', text: 'Document image saved. No text fields were recognized automatically — please fill them in manually.' });
            } else {
                setApiForm((prev) => ({ ...prev, ...fields }));
                if (hasPassportData && !hasVisaData) setApiDetailTab('passport');
                else if (hasVisaData && !hasPassportData) setApiDetailTab('visa');
                setDocExtractMessage({ type: 'success', text: `Document image saved and auto-filled ${matchedCount} field${matchedCount === 1 ? '' : 's'}. Please review before submitting.` });
            }
        } catch (err) {
            setDocExtractMessage({ type: 'error', text: 'Failed to read that file. Please try a different image.' });
        } finally {
            setIsExtractingDoc(false);
        }
    };

    const handleRerouteClick = (seg, idx) => {
        if (isSegmentFlown(seg)) return;

        const segmentFareData = pnrData?.fareBreakdown?.segments?.[idx];
        let segmentBaseTotal = 0;
        let segmentTaxTotal = 0;
        if (segmentFareData) {
            segmentBaseTotal = (segmentFareData.passengers || []).reduce((acc, p) => acc + (Number(p.fare) || 0), 0);
            segmentTaxTotal = (segmentFareData.passengers || []).reduce((acc, p) => acc + (Number(p.tax) || 0), 0);
        } else if (segments.length === 2 && pnrData?.totalAmount) {
            segmentBaseTotal = Number(String(pnrData.totalAmount).replace(/,/g, '')) / 2;
        }
        const segmentTotal = segmentBaseTotal + segmentTaxTotal;
        const segmentKey = segmentFareData?.segmentId || segmentFareData?.id || segmentFareData?.code || seg?.id || seg?.route;

        // The penalty/policy is locked to the fare rule captured on the ORIGINAL booking
        // (pnrData.fareRules), not whatever the fare-rule config currently says — a customer
        // who booked under one policy keeps that policy even if it has since changed.
        const penalty = getSegmentPenalty(segmentKey, segmentBaseTotal);

        if (onReroute) {
            onReroute({
                pnrCode: pnrData?.pnr || generatedPNR,
                deletedSegmentIndex: idx,
                deletedSegmentData: seg,
                segmentKey,
                oldSegmentFare: segmentTotal,
                oldBaseFare: segmentBaseTotal,
                oldTax: segmentTaxTotal,
                originalTotal: Number(String(pnrData?.totalAmount || '0').replace(/,/g, '')),
                penalty
            });
        }
    };
    const getCustomerName = () => {
        // Prefer database data when present
        if (pnrData?.customer) {
            if (pnrData.customer.customerId || pnrData.customer.id) {
                return `${pnrData.customer.firstName || ''} ${pnrData.customer.lastName || ''}`.trim() +
                    (pnrData.customer.customerId || pnrData.customer.id ? ` (${pnrData.customer.customerId || pnrData.customer.id})` : '');
            }
            return `${pnrData.customer.firstName || ''} ${pnrData.customer.lastName || ''}`.trim() || 'Customer';
        }
        if (customerData) {
            if (customerData.source === 'existing') {
                return `${customerData.firstName || ''} ${customerData.lastName || ''}`.trim() +
                    (customerData.customerId || customerData.id ? ` (${customerData.customerId || customerData.id})` : '');
            }
            return `${customerData.firstName || ''} ${customerData.lastName || ''}`.trim() || 'Customer';
        }
        return pnrData?.customerName || "PSS PSS (12402190)";
    };

    const getContactInfo = () => {
        // Prefer database data when present
        if (pnrData?.contactInfo?.mobile) {
            return pnrData.contactInfo.mobile;
        }
        if (pnrData?.contactInfo?.phone) {
            return pnrData.contactInfo.phone;
        }
        if (pnrData?.customer?.mobile) {
            return pnrData.customer.mobile;
        }
        if (customerData?.mobile) {
            return customerData.mobile;
        }
        if (customerData?.phone) {
            return customerData.phone;
        }
        if (passengerData?.contactInfo?.mobile) {
            return `+880${passengerData.contactInfo.mobile}`;
        }
        return '+8801700000000';
    };

    const resolvedGeneratedPnr = useMemo(() => {
        if (!generatedPNR) return '';
        if (typeof generatedPNR === 'string') return generatedPNR.trim();
        if (typeof generatedPNR === 'object') {
            return String(generatedPNR.pnr || generatedPNR.code || generatedPNR.pnrCode || '').trim();
        }
        return String(generatedPNR).trim();
    }, [generatedPNR]);

    const pnrRef = resolvedGeneratedPnr || pnrData?.pnr || "08M8OK";
    const customerName = getCustomerName();
    const contactInfo = getContactInfo();
    const displayStatus = pnrData?.status || pnrStatus;
    const currencyCode = pnrData?.currency || 'USD';
    const isTicketed = displayStatus === 'Issued' || displayStatus === 'TICKETED';
    const isRefunded = displayStatus === 'REFUNDED' || displayStatus === 'PARTIALLY_REFUNDED';
    // Set when the itinerary on an issued PNR has been cancelled via "Cancel Ticket" — the PNR
    // record (and any account balance carried forward) survives so it can be reused: the agent
    // adds a fresh itinerary with Add Ticket and issues again on the same PNR.
    const isCancelled = displayStatus === 'CANCELLED' || displayStatus === 'Cancelled';
    const previousBalanceCredit = Number(pnrData?.previousBalance || 0);
    const isTimeLimitExpired = useMemo(() => {
        if (!timeLimits.length) return false;
        const now = new Date();
        return timeLimits.some((tl) => tl.dateTime && new Date(tl.dateTime) < now);
    }, [timeLimits]);

    // Drives the header Time Limit button's color: red if the PNR ticketing time limit has passed,
    // green otherwise (including when none is set).
    const isAnyTimeLimitExpired = timeLimits.length > 0 && isTimeLimitExpired;

    // Helper to format date

    const handleAction = (actionName) => {
        alert(`Action triggered: ${actionName}`);
    };

    const toLocalPickerValue = (raw) => {
        const d = new Date(raw);
        if (Number.isNaN(d.getTime())) return '';
        const p2 = (n) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
    };

    const openTimeLimitModal = () => {
        setNewTimeLimit((prev) => ({
            city: activeTimeLimit?.city || prev.city || 'DXB - Dubai',
            // The date-time picker needs local "YYYY-MM-DDTHH:mm"; stored time limits may be full ISO (UTC).
            dateTime: activeTimeLimit?.dateTime ? toLocalPickerValue(activeTimeLimit.dateTime) : '',
            remarks: activeTimeLimit?.remarks || '',
        }));
        setIsTimeLimitModalOpen(true);
    };

    const handleTimeLimitModalSave = () => {
        if (!newTimeLimit.dateTime) return;
        const previous = activeTimeLimit;
        const entry = { id: `tl-${Date.now()}`, ...newTimeLimit };
        setTimeLimits([entry]);
        handleSaveSection({ timeLimits: [entry] }, {
            type: 'TIME_LIMIT_UPDATED',
            action: 'Time Limit Updated',
            description: `PNR time limit updated to ${new Date(entry.dateTime).toLocaleString()} for ${entry.city}${previous ? ` (previous time limit ${new Date(previous.dateTime).toLocaleString()} removed)` : ''}`,
            details: {
                'City': entry.city,
                'New Date Time': new Date(entry.dateTime).toLocaleString(),
                'Previous Date Time': previous ? new Date(previous.dateTime).toLocaleString() : 'None',
                'Remarks': entry.remarks || '-',
            }
        });
        setIsTimeLimitModalOpen(false);
    };

    const handlePrint = () => {
        document.body.classList.remove('print-memo-active');
        document.body.classList.remove('print-ticket-active');
        setPrintView('summary');
        window.print();
    };

    const handlePrintMemo = () => {
        document.body.classList.add('print-memo-active');
        document.body.classList.remove('print-ticket-active');
        setPrintView('memo');
        setTimeout(() => {
            window.print();
            setPrintView('summary');
            document.body.classList.remove('print-memo-active');
        }, 50);
    };

    const handlePrintTicket = () => {
        document.body.classList.add('print-ticket-active');
        document.body.classList.remove('print-memo-active');
        document.body.classList.remove('print-etkt-active');
        setPrintView('ticket');
        setTimeout(() => {
            window.print();
            setPrintView('summary');
            document.body.classList.remove('print-ticket-active');
        }, 50);
    };

    const handlePrintEtkt = () => {
        document.body.classList.add('print-etkt-active');
        document.body.classList.remove('print-memo-active');
        document.body.classList.remove('print-ticket-active');
        document.body.classList.remove('print-refund-active');
        setPrintView('etkt');
        setTimeout(() => {
            window.print();
            setPrintView('summary');
            document.body.classList.remove('print-etkt-active');
        }, 50);
    };

    const handlePrintRefund = () => {
        document.body.classList.add('print-refund-active');
        document.body.classList.remove('print-memo-active');
        document.body.classList.remove('print-ticket-active');
        document.body.classList.remove('print-etkt-active');
        setPrintView('refund');
        setTimeout(() => {
            window.print();
            setPrintView('summary');
            document.body.classList.remove('print-refund-active');
        }, 50);
    };

    const generateETicketNumber = () => {
        const prefix = '176';
        const tail = String(Math.floor(Math.random() * 1_000_000_0000)).padStart(10, '0');
        return `${prefix}${tail}`;
    };

    const generatePNR = () => {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let pnr = '';
        for (let i = 0; i < 6; i++) {
            pnr += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return pnr;
    };

    const generateCouponNumber = () => {
        return String(Math.floor(Math.random() * 9000) + 1000);
    };

    const buildCouponsFromData = () => {
        if (pnrData?.coupons?.length) return pnrData.coupons;
        const currentPassengers = passengersState.length ? passengersState : passengers;
        const segmentList = segments.length ? segments : [];
        if (!currentPassengers.length || !segmentList.length) return [];
        return currentPassengers.flatMap((p, pIdx) => {
            const ticketNumber = memoTicketNumbers[pIdx] || memoTicketNumbers[0] || generateETicketNumber();
            return segmentList.map((seg, sIdx) => ({
                id: `C-${pIdx}-${sIdx}-${ticketNumber}`,
                ticketNumber,
                couponNumber: `${generateCouponNumber()}${sIdx + 1}`,
                passengerIndex: pIdx,
                passengerName: `${p.firstName || ''} ${p.lastName || ''}`.trim() || `Passenger ${pIdx + 1}`,
                passengerType: p.type || '-',
                segmentKey: seg.id || seg.route || `SEG${sIdx + 1}`,
                route: seg.route || '',
                status: 'OPEN',
            }));
        });
    };

    useEffect(() => {
        if (!resolvedGeneratedPnr) {
            // Clear pnrData if no generatedPNR
            setPnrData(null);
            return;
        }
        let isMounted = true;
        const loadPnr = async () => {
            // Small delay to ensure database has been updated after creation
            await new Promise(resolve => setTimeout(resolve, 100));
            const data = await getPnrByCode(resolvedGeneratedPnr);
            if (isMounted && data) {
                // Only set if we got data and it matches the generatedPNR
                if (data.pnr?.toUpperCase() === resolvedGeneratedPnr.toUpperCase()) {
                    setPnrData(data);
                    // Before payment: Pricing re-prices the PNR if its quote expired or the booking changed since.
                    if (data.id && !['TICKETED', 'Issued', 'CANCELLED', 'REFUNDED'].includes(data.status)) {
                        const res = await repricePnr(data.id);
                        if (isMounted && res?.diff && res.pnr) setPnrData(res.pnr);
                    }
                } else {
                    console.warn('PNR mismatch:', data.pnr, 'expected:', resolvedGeneratedPnr);
                }
            }
        };
        loadPnr();
        return () => { isMounted = false; };
    }, [resolvedGeneratedPnr]);

    useEffect(() => {
        let isMounted = true;
        const loadChildren = async () => {
            if (!pnrData?.pnr) {
                setChildPnrs([]);
                return;
            }
            const all = await getPnrs();
            const children = all.filter((p) => p.parentPnr === pnrData.pnr);
            if (isMounted) setChildPnrs(children);
        };
        loadChildren();
        return () => { isMounted = false; };
    }, [pnrData?.pnr]);

    // Tells the global cart which PNR is currently open, so the drawer knows whether
    // checkout can be triggered from here.
    useEffect(() => {
        setActivePnrCode(pnrData?.pnr || null);
        return () => setActivePnrCode(null);
    }, [pnrData?.pnr, setActivePnrCode]);

    // A freshly booked (not yet ticketed) PNR gets its own fare added to the cart automatically
    // — this is the "cart appears the moment the PNR is generated" behavior. Re-runs (and
    // upserts) whenever the PNR's total changes, so the cart's fare line stays in sync instead
    // of freezing at whatever the total was on first add.
    useEffect(() => {
        // Covers every unpaid/pre-ticket status a PNR can be created with (BOOKED from the
        // normal search flow, ON_HOLD from a promoted waitlist, OPTION from a no-ticket hold) —
        // only an already-issued, cancelled, or refunded PNR should be excluded.
        const notCartable = ['Issued', 'TICKETED', 'CANCELLED', 'Cancelled', 'REFUNDED', 'PARTIALLY_REFUNDED'];
        if (!pnrData?.pnr || notCartable.includes(pnrData.status)) return;
        // pnrData.totalAmount is stored as a display-formatted string (e.g. "12,345.00") —
        // strip thousands separators so cart totals/Number() math don't silently read it as 0.
        const fareAmount = Number(String(pnrData.totalAmount ?? '').replace(/,/g, '')) || 0;
        addToCart({
            id: `fare-${pnrData.pnr}`,
            kind: 'FARE',
            pnrCode: pnrData.pnr,
            label: 'Base Fare',
            passenger: `${passengersState.length || passengers.length || 1} passenger(s)`,
            amount: fareAmount,
        });
    }, [pnrData?.pnr, pnrData?.status, pnrData?.totalAmount, addToCart, passengersState.length, passengers.length]);

    useEffect(() => {
        if (pnrData?.passengers?.length) {
            setPassengersState(normalizePassengerDependencies(pnrData.passengers));
        } else if (passengerData?.passengers?.length && !pnrData) {
            setPassengersState(normalizePassengerDependencies(passengerData.passengers));
        }
        setTimeLimits(pnrData?.timeLimits || []);
        setRemarks(pnrData?.remarks?.length ? pnrData.remarks : defaultRemarks);
        setSsrs(pnrData?.ssrs || []);
        setAncillaries(pnrData?.ancillaries || []);
        setAncillaryRequests(pnrData?.ancillaryRequests || []);
        setDocuments(pnrData?.documents || []);
        setEticketForm(pnrData?.eticket || defaultEticketForm);
        setEmdForm(pnrData?.emd || defaultEmdForm);
        setEmdRecords(pnrData?.emdRecords || pnrData?.emd?.records || []);
        if (pnrData?.agentContact) {
            setAgentContactForm({
                name: pnrData.agentContact.name || '',
                phone: pnrData.agentContact.phone || '',
                email: pnrData.agentContact.email || '',
                address: pnrData.agentContact.address || '',
                city: pnrData.agentContact.city || '',
                country: pnrData.agentContact.country || '',
            });
        } else {
            setAgentContactForm(defaultAgentContactForm);
        }
        if (pnrData?.passengerContact) {
            setPassengerContactForm({
                name: pnrData.passengerContact.name || '',
                phone: pnrData.passengerContact.phone || '',
                email: pnrData.passengerContact.email || '',
                address: pnrData.passengerContact.address || '',
                city: pnrData.passengerContact.city || '',
                country: pnrData.passengerContact.country || '',
            });
        } else if (pnrData?.contactInfo) {
            setPassengerContactForm({
                name: pnrData.contactInfo.name || '',
                phone: pnrData.contactInfo.mobile || pnrData.contactInfo.phone || '',
                email: pnrData.contactInfo.email || '',
                address: pnrData.contactInfo.address || '',
                city: pnrData.contactInfo.city || '',
                country: pnrData.contactInfo.country || '',
            });
        } else {
            setPassengerContactForm(defaultPassengerContactForm);
        }
        setDestinationContact(pnrData?.destinationContact || defaultDestinationContact);
        if (pnrData?.contactDetails) {
            setContactRefused(!!pnrData.contactDetails.refused);
            const normalizeContact = (item, idx) => {
                const legacyNumber = item.number || item.mobile || item.phone || '';
                return {
                    id: item.id || `contact-${pnrData.id || 'pnr'}-${idx}`,
                    passengerIndex: Number.isFinite(item.passengerIndex) ? item.passengerIndex : null,
                    name: item.name || '',
                    email: item.email || '',
                    phone: item.phone || (item.type === 'Phone' ? legacyNumber : ''),
                    mobile: item.mobile || (item.type === 'Mobile' ? legacyNumber : ''),
                    countryCode: item.countryCode || item.country || '+880',
                    communicate: item.communicate ?? true,
                };
            };
            const passengerContacts = pnrData.contactDetails.passengerContacts || pnrData.contactDetails.contacts || [];
            const agentContacts = pnrData.contactDetails.agentContacts || [];
            const emergencyContacts = pnrData.contactDetails.emergencyContacts || [];
            setContactRows(passengerContacts.map(normalizeContact));
            setAgentContactRows(agentContacts.map(normalizeContact));
            setEmergencyContactRows(emergencyContacts.map(normalizeContact));
        } else if (pnrData?.contactInfo || pnrData?.passengerContact) {
            const mobile = pnrData?.contactInfo?.mobile || pnrData?.passengerContact?.phone || '';
            const email = pnrData?.contactInfo?.email || pnrData?.passengerContact?.email || '';
            const seeded = [{ id: `contact-${Date.now()}-1`, passengerIndex: 0, name: '', email, phone: '', mobile, countryCode: '+880', communicate: true }];
            setContactRows(seeded);
            setAgentContactRows([]);
            setEmergencyContactRows([]);
        } else {
            setContactRows(defaultContactRows);
            setAgentContactRows([]);
            setEmergencyContactRows([]);
        }
    }, [pnrData, passengerData]);

    // Ticks every 15s so ancillary request deadlines are re-checked without needing a manual refresh.
    useEffect(() => {
        const interval = setInterval(() => setNowTick(Date.now()), 15000);
        return () => clearInterval(interval);
    }, []);

    // Auto-rejects any ancillary request (pending acceptance, or accepted but unpaid) whose
    // time limit has passed.
    useEffect(() => {
        if (!ancillaryRequests.length) return;
        const now = Date.now();
        const expired = ancillaryRequests.filter((r) => (
            (r.status === 'PENDING' || r.status === 'ACCEPTED') && r.deadline && new Date(r.deadline).getTime() < now
        ));
        if (!expired.length) return;
        const expiredIds = new Set(expired.map((r) => r.id));
        const next = ancillaryRequests.map((r) => (
            expiredIds.has(r.id)
                ? { ...r, status: 'REJECTED', rejectedAt: new Date().toISOString(), rejectedBy: 'System', rejectReason: 'Time limit expired' }
                : r
        ));
        setAncillaryRequests(next);
        handleSaveSection({ ancillaryRequests: next }, {
            type: 'ANCILLARY_REQUEST_AUTO_REJECTED',
            action: 'Ancillary Request Auto-Rejected',
            description: `${expired.length} ancillary request(s) automatically rejected after the time limit passed.`,
            details: {
                'Requests': expired.map((r) => `${r.type} - ${r.passenger}`).join(', '),
            }
        });
    }, [nowTick, ancillaryRequests]);

    useEffect(() => {
        if (pnrData || !customerData) return;
        setPassengerContactForm({
            name: `${customerData.firstName || ''} ${customerData.lastName || ''}`.trim(),
            phone: customerData.mobile || customerData.phone || '',
            email: customerData.email || '',
            address: customerData.address || '',
            city: customerData.city || '',
            country: customerData.country || '',
        });
    }, [customerData, pnrData]);



    const sectorRoute = useMemo(() => {
        if (!segments.length) return '-';
        const points = [];
        segments.forEach((seg, idx) => {
            let origin = seg.origin;
            let destination = seg.destination;
            if ((!origin || !destination) && seg.route) {
                const parts = String(seg.route).split('-').map((part) => part.trim()).filter(Boolean);
                if (parts.length >= 2) {
                    origin = origin || parts[0];
                    destination = destination || parts[parts.length - 1];
                }
            }
            if (idx === 0 && origin) points.push(origin);
            if (destination) points.push(destination);
        });
        return points.length ? points.join('-') : '-';
    }, [segments]);

    const getSegmentKey = (seg, idx) => seg?.id || seg?.segmentId || seg?.route || `SEG${idx + 1}`;
    const isSegmentFlown = (seg) => /flown/i.test(String(seg?.status || ''));
    const normalizeSegmentStatus = (status, fallbackStatus = 'HK') => {
        const raw = String(status || '').trim();
        if (!raw) return fallbackStatus;
        const upper = raw.toUpperCase();
        if (upper === 'HK') return 'HK';
        if (upper === 'TICKETED' || upper === 'ISSUED' || upper === 'CONFIRMED') return 'HK';
        return upper;
    };
    const getPassengerSegmentStatus = (passenger, segKey, fallbackStatus) => {
        if (passenger?.segmentStatusByKey?.[segKey]) {
            return normalizeSegmentStatus(passenger.segmentStatusByKey[segKey], fallbackStatus);
        }
        if (passenger?.segmentStatus?.[segKey]) {
            return normalizeSegmentStatus(passenger.segmentStatus[segKey], fallbackStatus);
        }
        return normalizeSegmentStatus(fallbackStatus, 'HK');
    };
    const getPassengerSeatBySegment = (passenger, seg, segKey) => {
        if (passenger?.segmentSeats?.[segKey]) return passenger.segmentSeats[segKey];
        if (passenger?.seatBySegment?.[segKey]) return passenger.seatBySegment[segKey];
        if (passenger?.seatBySegment?.[seg?.route]) return passenger.seatBySegment[seg.route];
        return passenger?.seatNumber || passenger?.seat || '';
    };

    const ticketRows = useMemo(() => {
        const currentPassengers = passengersState.length ? passengersState : passengers;
        const tickets = eticketForm?.ticketNumbers?.length
            ? eticketForm.ticketNumbers
            : eticketForm?.ticketNumber
                ? [eticketForm.ticketNumber]
                : [];
        return currentPassengers.map((p, idx) => {
            const typeRaw = String(p.type || '').toLowerCase();
            const type =
                typeRaw.startsWith('adult') ? 'ADT' :
                    typeRaw.startsWith('child') ? 'CHD' :
                        typeRaw.startsWith('infant') ? 'INF' :
                            (p.type ? String(p.type).toUpperCase().slice(0, 3) : '-');
            const title = p.title ? `${p.title} ` : '';
            const name = `${title}${p.firstName || ''} ${p.lastName || ''}`.trim() || `Passenger ${idx + 1}`;
            const ticketNo = tickets[idx] || tickets[0] || '-';
            return {
                idx: idx + 1,
                type,
                name,
                ticketNo,
                sector: sectorRoute,
                issuedOn: eticketForm?.issuedOn || '-',
                status: eticketForm?.status || 'OPEN',
            };
        });
    }, [passengersState, passengers, eticketForm, sectorRoute]);

    const primaryContact = useMemo(() => {
        const first = contactRows[0];
        if (!first) return { mobile: '', email: '' };
        return {
            mobile: first.mobile || first.phone || '',
            email: first.email || '',
        };
    }, [contactRows]);

    const currentPassengers = useMemo(
        () => (passengersState.length ? passengersState : passengers),
        [passengersState, passengers]
    );

    const passengersForContact = useMemo(
        () => currentPassengers,
        [currentPassengers]
    );
    const adultPassengerOptions = useMemo(
        () => currentPassengers
            .map((p, idx) => ({
                idx,
                isAdult: String(p?.type || '').toLowerCase().startsWith('adult'),
                label: `${p.title ? `${p.title} ` : ''}${p.firstName || ''} ${p.lastName || ''}`.trim() || `Passenger ${idx + 1}`,
            }))
            .filter((item) => item.isAdult),
        [currentPassengers]
    );
    const passengerDependencies = useMemo(() => {
        const infantByAdult = new Map();
        currentPassengers.forEach((p, idx) => {
            if (!String(p?.type || '').toLowerCase().startsWith('infant')) return;
            const adultIdx = Number.isFinite(p?.linkedAdultIndex) ? Number(p.linkedAdultIndex) : null;
            if (!Number.isFinite(adultIdx)) return;
            if (!infantByAdult.has(adultIdx)) infantByAdult.set(adultIdx, []);
            infantByAdult.get(adultIdx).push(idx);
        });
        return { infantByAdult };
    }, [currentPassengers]);

    const passengerIndexById = useMemo(() => {
        const map = new Map();
        currentPassengers.forEach((p, idx) => {
            const id = p.id || p.passengerId || p.customerId;
            if (id) map.set(String(id), idx);
            if (p.paxId) map.set(String(p.paxId), idx);
        });
        return map;
    }, [currentPassengers]);

    const passengerIndexByName = useMemo(() => {
        const map = new Map();
        currentPassengers.forEach((p, idx) => {
            const first = String(p.firstName || '').trim();
            const last = String(p.lastName || '').trim();
            const full = `${first} ${last}`.trim();
            const addKey = (value) => {
                const key = String(value || '').trim().toLowerCase();
                if (!key) return;
                if (!map.has(key)) map.set(key, idx);
            };
            addKey(full);
            addKey(first);
            addKey(last);
        });
        return map;
    }, [currentPassengers]);

    const resolvePassengerIndex = (item, fallbackIndex = 0) => {
        if (!item) return fallbackIndex;
        if (Number.isFinite(item.passengerIndex)) return item.passengerIndex;
        const rawId = item.paxId || item.passengerId || item.id;
        if (rawId) {
            const byId = passengerIndexById.get(String(rawId));
            if (Number.isFinite(byId)) return byId;
            const match = String(rawId).match(/^P(?:AX)?(\d+)$/i);
            if (match) return Math.max(Number(match[1]) - 1, 0);
        }
        const rawName = item.passenger || item.name || item.passengerName || '';
        const name = String(rawName).trim().toLowerCase();
        if (name) {
            const byName = passengerIndexByName.get(name);
            if (Number.isFinite(byName)) return byName;
            const firstToken = name.split(/\s+/)[0];
            const byToken = passengerIndexByName.get(firstToken);
            if (Number.isFinite(byToken)) return byToken;
        }
        return fallbackIndex;
    };

    const passengerSplitDetails = useMemo(() => {
        const details = currentPassengers.map((p, idx) => ({
            fare: 0,
            tax: 0,
            ssrs: [],
            ancillaries: [],
            emds: [],
        }));

        const fareSegments = pnrData?.fareBreakdown?.segments || [];
        fareSegments.forEach((seg) => {
            (seg.passengers || []).forEach((pax, paxIdx) => {
                const resolvedIndex = resolvePassengerIndex(pax, paxIdx);
                const entry = details[resolvedIndex];
                if (!entry) return;
                entry.fare += Number(pax.fare) || 0;
                entry.tax += Number(pax.tax) || 0;
            });
        });

        (ssrs || []).forEach((item) => {
            const idx = resolvePassengerIndex(item, -1);
            if (idx >= 0 && details[idx]) details[idx].ssrs.push(item);
        });
        (ancillaries || []).forEach((item) => {
            const idx = resolvePassengerIndex(item, -1);
            if (idx >= 0 && details[idx]) details[idx].ancillaries.push(item);
        });
        (emdRecords || []).forEach((item) => {
            const idx = resolvePassengerIndex(item, -1);
            if (idx >= 0 && details[idx]) details[idx].emds.push(item);
        });

        return details;
    }, [currentPassengers, pnrData, ssrs, ancillaries, emdRecords, passengerIndexById, passengerIndexByName]);

    const activeContactRows = useMemo(() => {
        if (contactTab === 'agent') return agentContactRows;
        if (contactTab === 'emergency') return emergencyContactRows;
        return contactRows;
    }, [contactTab, contactRows, agentContactRows, emergencyContactRows]);

    useEffect(() => {
        if (!passengersForContact.length) return;
        const clampPassengerRows = (rows) => rows.map((row) => ({
            ...row,
            passengerIndex: Math.min(Math.max(row.passengerIndex ?? 0, 0), passengersForContact.length - 1),
        }));
        setContactRows((prev) => clampPassengerRows(prev));
    }, [passengersForContact]);
    const activeTimeLimit = useMemo(() => {
        if (!timeLimits.length) return null;
        const max = timeLimits.reduce((latest, item) => {
            if (!latest) return item;
            return new Date(item.dateTime) > new Date(latest.dateTime) ? item : latest;
        }, null);
        return max;
    }, [timeLimits]);

    const getItineraryCabinClass = (seg, idx) => {
        if (idx === 0) return 'Y (Premium Economy)';
        if (idx === 1) return 'J (Business)';
        return seg?.class || 'Economy';
    };
    const getItineraryAircraft = (idx) => {
        if (idx === 0) return 'AT7';
        if (idx === 1) return 'B738';
        return '-';
    };
    const itinerarySegmentStatus = 'HK';

    useEffect(() => {
        if (!searchData?.passengers) return;
        const passengerLabels = [];
        const adults = searchData.passengers.adults || 0;
        const children = searchData.passengers.children || 0;
        const infants = searchData.passengers.infants || 0;
        for (let i = 0; i < adults; i++) passengerLabels.push(`Adult ${i + 1}`);
        for (let i = 0; i < children; i++) passengerLabels.push(`Child ${i + 1}`);
        for (let i = 0; i < infants; i++) passengerLabels.push(`Infant ${i + 1}`);
        setSsrForm((prev) => ({
            ...prev,
            passenger: passengerLabels[0] || prev.passenger || '',
        }));
    }, [searchData]);

    const segmentOptions = useMemo(() => {
        // If DB PNR has segments, prioritize them
        if (pnrData?.segments?.length) {
            return pnrData.segments.map((seg, idx) => ({
                id: `SEG${idx + 1}`,
                label: seg.route || `${seg.origin}-${seg.destination}`,
            }));
        }
        if (searchData?.segments?.length) {
            return searchData.segments.map((seg, idx) => ({
                id: `SEG${idx + 1}`,
                label: `${seg.origin}-${seg.destination}`,
            }));
        }
        if (searchData?.route) {
            return [{ id: 'SEG1', label: `${searchData.route.origin}-${searchData.route.destination}` }];
        }
        if (pnrData?.route) {
            return [{ id: 'SEG1', label: pnrData.route }];
        }
        return [];
    }, [searchData, pnrData]);

    const passengerOptions = useMemo(() => {
        return (passengersState.length ? passengersState : passengers).map((p, idx) => {
            const name = `${p.firstName || ''} ${p.lastName || ''}`.trim() || `Passenger ${idx + 1}`;
            return {
                id: p.id || `P${idx + 1}`,
                label: `${name}${p.type ? ` (${p.type})` : ''}`,
            };
        });
    }, [passengersState, passengers]);

    const selectedAncillaryPassengers = useMemo(() => {
        if (editingAncillaryId) {
            return ancillaryForm.passenger ? [ancillaryForm.passenger] : [];
        }
        if (ancillarySelectAllPassengers) {
            return passengerOptions.map((p) => p.label);
        }
        return passengerOptions
            .map((p) => p.label)
            .filter((label) => !!ancillarySelectedPassengers[label]);
    }, [editingAncillaryId, ancillaryForm.passenger, ancillarySelectAllPassengers, ancillarySelectedPassengers, passengerOptions]);

    const isBaggageAncillary = useMemo(
        () => String(ancillaryForm.type || '').toLowerCase() === 'baggage',
        [ancillaryForm.type]
    );
    const isSeatAncillary = useMemo(
        () => String(ancillaryForm.type || '').toLowerCase() === 'seat',
        [ancillaryForm.type]
    );

    // Ancillaries and SSRs come from Inventory's catalogue. The ancillary form reads it for the
    // chosen segment (else the first) and the chosen passenger(s)' type (route, passenger-type and
    // booking-cutoff rules). segmentOptions and segments are built from the same PNR segments, in order.
    const ancillarySegment = segments[segmentOptions.findIndex((o) => o.label === ancillaryForm.segment)] || segments[0] || null;
    const ancillaryPaxType = (() => {
        const list = passengersState.length ? passengersState : passengers;
        const labels = editingAncillaryId ? [ancillaryForm.passenger].filter(Boolean) : selectedAncillaryPassengers;
        const types = [...new Set(labels.map((label) => paxTypeCode(list[passengerOptions.findIndex((o) => o.label === label)]?.type)))];
        return types.length === 1 ? types[0] : '';
    })();
    // Items from Inventory's catalogue, prices from Pricing (/ancillary-prices) in the PNR's currency.
    const ancillaryCatalog = useAncillaryCatalog(ancillarySegment, ancillaryPaxType, { currency: pnrData?.currency || 'BDT' });
    const ssrCatalog = useSsrCatalog({ origin: segments[0]?.origin || '', destination: segments[0]?.destination || '', currency: pnrData?.currency || 'BDT' });
    const ancillaryMaxQty = ancillaryForm.product?.maxPieces || 10;

    const seatMapPassengersPreview = useMemo(() => {
        const labels = seatMapDraftAncillary?.passengers || [];
        return labels.map((label, idx) => {
            const lower = String(label || '').toLowerCase();
            const passengerType = lower.includes('(child') ? 'C' : (lower.includes('(infant') ? 'I' : 'M');
            return {
                id: idx + 1,
                seq: idx + 1,
                name: label,
                pnr: pnrRef,
                type: passengerType,
                seat: seatAssignments[label] || '',
            };
        });
    }, [seatMapDraftAncillary, seatAssignments, pnrRef]);

    useEffect(() => {
        setAncillarySelectedPassengers((prev) => {
            const valid = new Set(passengerOptions.map((p) => p.label));
            const next = {};
            Object.keys(prev).forEach((label) => {
                if (valid.has(label) && prev[label]) next[label] = true;
            });
            return next;
        });
        if (ancillarySelectAllPassengers && passengerOptions.length === 0) {
            setAncillarySelectAllPassengers(false);
        }
    }, [passengerOptions, ancillarySelectAllPassengers]);

    useEffect(() => {
        if (editingAncillaryId) {
            setIsAncillaryPassengerModalOpen(false);
        }
    }, [editingAncillaryId]);

    useEffect(() => {
        if (editingAncillaryId) return;
        if (isBaggageAncillary) return;
        setAncillaryForm((prev) => {
            if (Number(prev.quantity || 1) === 1) return prev;
            return { ...prev, quantity: 1 };
        });
    }, [isBaggageAncillary, editingAncillaryId]);

    const fareBreakdownBySegment = useMemo(() => {
        const map = new Map();
        const segmentsBreakdown = pnrData?.fareBreakdown?.segments || [];
        segmentsBreakdown.forEach((seg) => {
            const key = seg.segmentId || seg.id || seg.code || seg.route;
            if (key) map.set(key, seg);
        });
        return map;
    }, [pnrData]);

    const formatMoney = (value) => {
        if (value === null || value === undefined || value === '') return '-';
        const num = Number(value);
        if (Number.isNaN(num)) return value;
        return `${currencyCode} ${num.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
    };

    const promoCodeFromPnr = useMemo(() => {
        const promo = pnrData?.promoCode;
        if (!promo) return 'null';
        if (typeof promo === 'string') return promo.trim() || 'null';
        if (typeof promo === 'object') {
            const code = promo.code || promo.promoCode || promo.name || '';
            return String(code).trim() || 'null';
        }
        return 'null';
    }, [pnrData]);

    const memoTicketNumbers = useMemo(() => {
        if (eticketForm?.ticketNumbers?.length) return eticketForm.ticketNumbers;
        if (eticketForm?.ticketNumber) return [eticketForm.ticketNumber];
        return [];
    }, [eticketForm]);

    const splitTax = (taxValue) => {
        const total = Number(taxValue) || 0;
        const govt = total * 0.4;
        const surcharge = total * 0.35;
        const airport = total * 0.15;
        const vat = total - govt - surcharge - airport;
        return [
            { label: 'Government charge', amount: govt },
            { label: 'Surcharge', amount: surcharge },
            { label: 'Airport charge', amount: airport },
            { label: 'VAT', amount: vat },
        ];
    };

    const getCommissionAmount = (passenger = {}) => {
        const fare = Number(passenger.fare) || 0;
        const pct = Number(passenger.commissionPercent ?? passenger.commissionPct ?? passenger.agencyCommissionPercent ?? 0) || 0;
        const amountRaw = passenger.commissionAmount ?? passenger.commission;
        if (amountRaw !== undefined && amountRaw !== null && amountRaw !== '') {
            return Number(amountRaw) || 0;
        }
        return (fare * pct) / 100;
    };

    const mergedFareTable = useMemo(() => {
        const map = new Map();
        segments.forEach((seg) => {
            const fareData = fareBreakdownBySegment.get(seg.id) || fareBreakdownBySegment.get(seg.route);
            const fareClass = getRbdSymbol(seg);
            (fareData?.passengers || []).forEach((p, pIdx) => {
                const name = String(p.name || p.passengerName || `Passenger ${pIdx + 1}`).trim();
                const type = p.type || '-';
                const key = String(
                    p.passengerId || p.id || p.customerId || `${name.toUpperCase()}|${String(type).toUpperCase()}|${pIdx}`
                );
                if (!map.has(key)) {
                    map.set(key, {
                        key,
                        type,
                        name,
                        promoCode: String(p.promoCode || p.promo || p.code || promoCodeFromPnr || 'null').trim() || 'null',
                        fare: 0,
                        tax: 0,
                        discount: 0,
                        commission: 0,
                        total: 0,
                        fareClasses: new Set(),
                        commissionPercents: new Set(),
                    });
                }
                const row = map.get(key);
                const fare = Number(p.fare) || 0;
                const tax = Number(p.tax) || 0;
                const discount = Number(p.discount ?? p.discountAmount ?? 0) || 0;
                const commissionPercent = Number(p.commissionPercent ?? p.commissionPct ?? p.agencyCommissionPercent ?? 0) || 0;
                const commission = getCommissionAmount(p);
                row.fare += fare;
                row.tax += tax;
                row.discount += discount;
                row.commission += commission;
                row.total += fare + tax - discount;
                if (fareClass && fareClass !== '-') row.fareClasses.add(fareClass);
                row.commissionPercents.add(commissionPercent);
            });
        });

        const rows = Array.from(map.values()).map((row) => {
            const classList = Array.from(row.fareClasses);
            const fareClass = classList.length === 0 ? '-' : classList.join('/');
            const pctList = Array.from(row.commissionPercents).sort((a, b) => a - b);
            const pctLabel = pctList.length
                ? pctList.map((value) => Number.isInteger(value) ? String(value) : Number(value).toFixed(2).replace(/\.00$/, '')).join('/')
                : '0';
            return {
                key: row.key,
                type: row.type,
                name: row.name,
                promoCode: row.promoCode,
                fareClass,
                fare: row.fare,
                tax: row.tax,
                discount: row.discount,
                commission: row.commission,
                commissionPercentLabel: pctLabel,
                total: row.total,
            };
        });

        const totals = rows.reduce((acc, row) => {
            acc.fare += row.fare;
            acc.tax += row.tax;
            acc.discount += row.discount;
            acc.commission += row.commission;
            acc.total += row.total;
            return acc;
        }, { fare: 0, tax: 0, discount: 0, commission: 0, total: 0 });

        return { rows, totals };
    }, [segments, fareBreakdownBySegment, promoCodeFromPnr]);

    const fareViewTabs = useMemo(() => {
        const segmentTabs = segments.map((_, idx) => ({ id: `seg-${idx}`, label: `Segment ${idx + 1}` }));
        if (segments.length > 1) {
            return [{ id: 'all', label: 'Total' }, ...segmentTabs];
        }
        return segmentTabs;
    }, [segments]);

    const activeFareViewTab = useMemo(() => {
        if (!fareViewTabs.length) return 'all';
        if (fareViewTabs.some((tab) => tab.id === fareViewTab)) return fareViewTab;
        return segments.length > 1 ? 'all' : 'seg-0';
    }, [fareViewTabs, fareViewTab, segments.length]);

    const generateEmdCode = () => {
        const prefix = 'EMD';
        const tail = String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0');
        return `${prefix}${tail}`;
    };

    // One id per completed cart checkout — stamped across every item created/updated in that
    // checkout (ticket, ancillaries, EMDs, SSRs, refund) so they can all be traced back to the
    // single confirmed payment that produced them.
    const generateBookingId = () => {
        const prefix = 'BK';
        const tail = String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0');
        return `${prefix}${tail}`;
    };

    // Single source of truth for issue-time fare totals — mirrors the Fare & Taxes
    // table's (fare + tax - discount) logic so the Issue modal never diverges from it.
    const issueFareTotals = useMemo(() => {
        const segs = pnrData?.fareBreakdown?.segments || [];
        let baseFareTotal = 0;
        let taxTotal = 0;
        let discountTotal = 0;
        segs.forEach((seg) => {
            (seg.passengers || []).forEach((p) => {
                baseFareTotal += Number(p.fare) || 0;
                taxTotal += Number(p.tax) || 0;
                discountTotal += Number(p.discount ?? p.discountAmount ?? 0) || 0;
            });
        });
        const computedTotal = baseFareTotal + taxTotal - discountTotal;
        const totalAmount = pnrData?.totalAmount
            ? Number(String(pnrData.totalAmount).replace(/,/g, ''))
            : computedTotal;
        return { baseFareTotal, taxTotal, discountTotal, computedTotal, totalAmount };
    }, [pnrData]);

    const issueTotalAmount = useMemo(() => {
        if (pnrData?.totalAmount) return pnrData.totalAmount;
        return issueFareTotals.computedTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }, [pnrData, issueFareTotals]);

    const issueTotalAmountNumeric = useMemo(() => (
        Number(String(issueTotalAmount || '0').replace(/,/g, '')) || 0
    ), [issueTotalAmount]);

    // A prior "Cancel Ticket" on this PNR can leave an account balance (money already collected)
    // that should be applied against the next itinerary's charge instead of billing it again.
    const netIssueTotalAmount = Math.max(issueTotalAmountNumeric - previousBalanceCredit, 0);

    // Drives the header's Payment Due indicator: red with a hover breakdown while anything is
    // outstanding (accepted ancillary requests awaiting payment, or the ticket not yet issued),
    // green with zero balance once everything is settled.
    const paymentDueItems = useMemo(() => {
        const items = [];
        ancillaryRequests
            .filter((r) => r.status === 'ACCEPTED')
            .forEach((r) => {
                items.push({
                    key: `ancillary-due-${r.id}`,
                    label: `Ancillary Payment — ${r.type || 'Ancillary'}${r.passenger ? ` (${r.passenger})` : ''}`,
                    amount: Number(r.amount) || 0,
                });
            });
        if (!isTicketed && !isCancelled && !isRefunded && netIssueTotalAmount > 0) {
            items.push({
                key: 'ticket-due',
                label: 'Ticket Payment (Issuance)',
                amount: netIssueTotalAmount,
            });
        }
        return items;
    }, [ancillaryRequests, isTicketed, isCancelled, isRefunded, netIssueTotalAmount]);

    const totalPaymentDue = paymentDueItems.reduce((sum, item) => sum + item.amount, 0);
    const hasPaymentDue = totalPaymentDue > 0;

    // Fallback only: the cart asks Pricing (/refund-quote, /reissue-quote) first. fareRules come from the quote's penalties.
    const getSegmentPenalty = (segmentKey, baseFareTotal, kind = 'REFUND') => {
        const rules = pnrData?.fareRules?.segments || [];
        const match = rules.find((rule) => rule.segmentId === segmentKey || rule.id === segmentKey || rule.route === segmentKey);
        if (match) {
            const own = kind === 'REISSUE' ? match.reissuePenalty : match.refundPenalty;
            if (own !== undefined && own !== null) return Number(own) || 0;
            if (match.penaltyType === 'amount') return Number(match.penaltyValue) || 0;
            if (match.penaltyType === 'percent') return baseFareTotal * ((Number(match.penaltyValue) || 0) / 100);
        }
        const fallbackPenalty = (pnrData?.currency === 'USD' ? 50 : 2500);
        return rerouteContext ? (rerouteContext.penalty || fallbackPenalty) : fallbackPenalty;
    };

    // Normalizes the newly-selected replacement flight for display. `flightSelectionData` only
    // carries the flat total (plus, where the selection screen supports it, a base/tax split) at
    // its top level — `selectedFlight` itself has no fare fields — so previously the modal read
    // fare/date/time straight off `selectedFlight` and always rendered blank/zero.
    const reissueNewSegmentView = useMemo(() => {
        if (!flightSelectionData) return null;
        const sf = flightSelectionData.selectedFlight || {};
        const rbd = flightSelectionData.selectedRbd;
        const newFare = Number(flightSelectionData.totalFare || flightSelectionData.totalAmount || 0);
        const newTax = Number(flightSelectionData.taxes ?? flightSelectionData.tax ?? 0);
        const newBaseFare = Number(flightSelectionData.baseFare ?? (newFare - newTax));
        return {
            origin: searchData?.route?.origin || sf.origin || '?',
            destination: searchData?.route?.destination || sf.destination || '?',
            date: searchData?.date || sf.date,
            flightNumber: sf.flightNumber || sf.id || '—',
            class: rbd || sf.cabin || '—',
            departure: sf.depart || sf.departure || '—',
            arrival: sf.arrive || sf.arrival || '—',
            fare: newFare,
            baseFare: newBaseFare,
            tax: newTax,
            rbd,
        };
    }, [flightSelectionData, searchData]);

    // Pricing's /reissue-quote for the new itinerary (`segments` already has the replacement flight spliced in):
    // totalToCollect = additional fare + taxes + change penalty. Until it answers (or if it can't), the old
    // fare difference + penalty is shown, marked indicative.
    const [reissueEngine, setReissueEngine] = useState({ key: null, result: null });
    const reissueKey = rerouteContext && flightSelectionData && pnrData?.id
        ? JSON.stringify([pnrData.id, rerouteContext.segmentKey ?? rerouteContext.deletedSegmentIndex, (flightSelectionData.selectedSegments || []).map((x) => [x.inventoryFlightId || x.flightNumber, x.rbd])]) : null;
    useEffect(() => {
        if (!reissueKey) return undefined;
        let cancelled = false;
        setReissueEngine({ key: reissueKey, result: null });
        fetchReissueQuote(pnrData.id, segments).then((result) => { if (!cancelled) setReissueEngine({ key: reissueKey, result }); });
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reissueKey]);
    const reissueQuote = reissueEngine.key === reissueKey ? reissueEngine.result : null;

    const reissueFareSummary = useMemo(() => {
        if (!rerouteContext || !reissueNewSegmentView) return null;
        if (!reissueQuote) return null; // waiting for Pricing

        const oldFare = Number(rerouteContext.oldSegmentFare) || 0;
        const oldBaseFare = Number(rerouteContext.oldBaseFare ?? oldFare);
        const oldTax = Number(rerouteContext.oldTax ?? 0);
        const newFare = reissueNewSegmentView.fare;
        const fareDifference = Math.max(0, newFare - oldFare);
        // Penalty is whatever was locked in on `rerouteContext` when Modify was clicked — i.e. the
        // fare rule that applied to the ORIGINAL booking — so a later change to the fare-rule
        // policy never retroactively changes what this customer owes.
        const penalty = Number(rerouteContext.penalty) || (currencyCode === 'USD' ? 50 : 2500);
        const totalPayable = fareDifference + penalty;
        if (reissueQuote.available) {
            return {
                oldFare, oldBaseFare, oldTax, newFare: Number(reissueQuote.newTotal) || newFare, newBaseFare: reissueNewSegmentView.baseFare, newTax: reissueNewSegmentView.tax,
                fareDifference: (Number(reissueQuote.additionalFare) || 0) + (Number(reissueQuote.additionalTaxes) || 0) + (Number(reissueQuote.additionalSurcharges) || 0),
                penalty: Number(reissueQuote.penalty) || 0, totalPayable: Number(reissueQuote.totalToCollect) || 0, residualValue: reissueQuote.residualValue,
                currency: reissueQuote.currency || currencyCode || 'BDT', engine: reissueQuote, indicative: false,
            };
        }

        return {
            indicative: true,
            indicativeReason: reissueQuote.reason,
            oldFare,
            oldBaseFare,
            oldTax,
            newFare,
            newBaseFare: reissueNewSegmentView.baseFare,
            newTax: reissueNewSegmentView.tax,
            fareDifference,
            penalty,
            totalPayable,
            currency: currencyCode || 'BDT'
        };
    }, [rerouteContext, reissueNewSegmentView, currencyCode, reissueQuote]);

    // Once the agent has reshopped and picked a replacement flight, queue the reroute as a cart
    // item (old segment removed, new segment added, net fare-difference + penalty) instead of
    // opening a separate Reissue/Issue modal — it settles through the same cart checkout as
    // everything else.
    useEffect(() => {
        if (!pnrData?.pnr || !rerouteContext || !reissueFareSummary) return;
        const alreadyQueued = cartItems.some((i) => i.kind === 'REROUTE');
        if (alreadyQueued) return;
        const oldRoute = rerouteContext.deletedSegmentData?.route
            || `${rerouteContext.deletedSegmentData?.origin || '?'}-${rerouteContext.deletedSegmentData?.destination || '?'}`;
        const newRoute = reissueNewSegmentView ? `${reissueNewSegmentView.origin}-${reissueNewSegmentView.destination}` : '?';
        addToCart({
            id: `reroute-${pnrData.pnr}-${rerouteContext.segmentKey || rerouteContext.deletedSegmentIndex}`,
            kind: 'REROUTE',
            pnrCode: pnrData.pnr,
            label: `Reroute: ${oldRoute} → ${newRoute}${reissueFareSummary.indicative ? ' (indicative)' : ''}`,
            passenger: `${passengersState.length || passengers.length || 1} passenger(s)`,
            amount: reissueFareSummary.totalPayable,
            raw: reissueFareSummary.engine
                ? { pricingReissue: { quoteId: reissueFareSummary.engine.quoteId, newQuoteId: reissueFareSummary.engine.newQuoteId }, reissue: reissueFareSummary.engine }
                : { indicative: true, indicativeReason: reissueFareSummary.indicativeReason },
        });
    }, [pnrData?.pnr, rerouteContext, reissueFareSummary, reissueNewSegmentView, cartItems, addToCart, passengersState.length, passengers.length]);

    // Thin wrapper: the actual calculation is shared (src/utils/cartHelpers.js) with the
    // one-click per-segment removal in Order History, so both paths always agree.
    const localRefundPreview = useMemo(() => {
        const coupons = buildCouponsFromData();
        const selectedCouponIds = coupons.filter((c) => refundCouponSelection[c.id]).map((c) => c.id);
        return computeRefundForCoupons(selectedCouponIds, {
            coupons, fareBreakdownBySegment, ancillaries, emdRecords, ssrs, getSegmentPenalty,
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [segments, fareBreakdownBySegment, pnrData, ancillaries, ssrs, emdRecords, refundCouponSelection]);
    // The fare part of the refund from Pricing's /refund-quote (fare less penalty, refundable taxes); ancillary / SSR
    // amounts stay as computed above. Without the engine the local figure is shown, marked indicative.
    const [refundEngine, setRefundEngine] = useState({ key: null, result: null });
    const refundKey = pnrData?.id && localRefundPreview.selectedCoupons?.length ? `${pnrData.id}:${localRefundPreview.selectedCoupons.map((c) => c.id).join(',')}` : null;
    useEffect(() => {
        if (!refundKey) return undefined;
        let cancelled = false;
        fetchRefundQuote(pnrData.id, localRefundPreview.selectedCoupons).then((result) => { if (!cancelled) setRefundEngine({ key: refundKey, result }); });
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [refundKey]);
    const refundPreview = useMemo(() => {
        const engine = refundEngine.key === refundKey ? refundEngine.result : null;
        if (!refundKey) return localRefundPreview;
        if (!engine) return { ...localRefundPreview, loadingEngine: true, indicative: true };
        return withEngineRefund(localRefundPreview, engine);
    }, [localRefundPreview, refundEngine, refundKey]);

    const handleSsrSubmit = () => {
        if (!ssrForm.code || !ssrForm.passenger) return;
        const description = ssrCatalog.codes.find((c) => c.code === ssrForm.code)?.description;
        if (editingSsrId) {
            setSsrs((prev) => {
                const next = prev.map((item) => (item.id === editingSsrId ? { ...item, ...ssrForm, description: description ?? item.description } : item));
                handleSaveSection({ ssrs: next }, {
                    type: 'SSR_EDITED',
                    action: 'SSR Edited',
                    description: `SSR code ${ssrForm.code} edited for passenger ${ssrForm.passenger}`,
                    details: {
                        'SSR Code': ssrForm.code,
                        'Segment': ssrForm.segment,
                        'Passenger': ssrForm.passenger,
                        'Status': ssrForm.status
                    }
                });
                return next;
            });
            setEditingSsrId(null);
        } else {
            // New SSRs are free ($0) line items — queued into the cart alongside ancillaries
            // and the fare, and only persisted once the cart is checked out.
            // Most SSRs are free; a chargeable one (UMNIR, PETC...) has its Pricing price.
            const ssrPrice = Number(ssrCatalog.codes.find((c) => c.code === ssrForm.code)?.price) || 0;
            const draftSsr = { id: `ssr-${Date.now()}`, ...ssrForm, description, amount: ssrPrice };
            addToCart({
                id: draftSsr.id,
                kind: 'SSR',
                pnrCode: pnrData?.pnr,
                label: description ? `${draftSsr.code} · ${description}` : draftSsr.code,
                passenger: draftSsr.passenger,
                segment: draftSsr.segment,
                amount: ssrPrice,
                raw: draftSsr,
            });
        }
        setSsrForm((prev) => ({ ...prev, remarks: '' }));
        setIsSsrOpen(false);
    };

    const handleSsrEdit = (item) => {
        setSsrForm({
            code: item.code,
            segment: item.segment,
            passenger: item.passenger,
            status: item.status,
            remarks: item.remarks,
        });
        setEditingSsrId(item.id);
        setIsSsrOpen(true);
    };

    const handleSsrDelete = (id) => {
        setSsrs((prev) => {
            const deletedItem = prev.find(item => item.id === id);
            const next = prev.filter((item) => item.id !== id);
            handleSaveSection({ ssrs: next }, {
                type: 'SSR_REMOVED',
                action: 'SSR Removed',
                description: `SSR code ${deletedItem?.code} removed`,
                details: {
                    'SSR Code': deletedItem?.code,
                    'Passenger': deletedItem?.passenger,
                    'Segment': deletedItem?.segment
                }
            });
            return next;
        });
        if (editingSsrId === id) {
            setEditingSsrId(null);
            setIsSsrOpen(false);
        }
    };

    const scrollToSsrSection = () => {
        ssrSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setIsSsrOpen(true);
    };

    const scrollToAncillarySection = () => {
        ancillarySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setIsAncillaryOpen(true);
    };

    // Creates a pending ancillary request with an auto 1-hour time limit and drops it into the
    // queue (handled from the SSR section) instead of going straight to payment.
    const createAncillaryRequest = (draft) => {
        const now = new Date();
        const deadline = new Date(now.getTime() + 60 * 60 * 1000).toISOString();
        const request = {
            id: `ancreq-${Date.now()}`,
            ...draft,
            status: 'PENDING',
            requestedAt: now.toISOString(),
            requestedBy: user?.name || 'System',
            deadline,
        };
        setAncillaryRequests((prev) => {
            const next = [...prev, request];
            handleSaveSection({ ancillaryRequests: next }, {
                type: 'ANCILLARY_REQUESTED',
                action: 'Ancillary Requested',
                description: `${draft.type} requested for ${draft.passenger || (draft.passengers || []).join(', ')}. Awaiting acceptance (auto time limit 1 hour).`,
                details: {
                    'Type': draft.type,
                    'Passengers': (draft.passengers || [draft.passenger]).filter(Boolean).join(', '),
                    'Amount': draft.amount,
                    'Time Limit': new Date(deadline).toLocaleString(),
                }
            });
            return next;
        });
        setAncillaryForm((prev) => ({ ...prev, product: null, type: '', quantity: 1, passenger: '', remarks: '', unitPrice: '' }));
        setAncillarySelectAllPassengers(false);
        setAncillarySelectedPassengers({});
        setIsAncillaryOpen(false);
    };

    const handleAncillarySubmit = () => {
        const { product: selectedProduct, ...formFields } = ancillaryForm;
        // Re-read the product from the current catalogue, since the segment/passenger may have changed since it was picked.
        const product = selectedProduct
            && (ancillaryCatalog.categories.flatMap((c) => c.items).find((i) => i.id === selectedProduct.id)
                || (editingAncillaryId ? selectedProduct : null));
        if (!product) {
            alert(selectedProduct ? `${selectedProduct.name} isn't offered for this segment/passenger. Choose an ancillary again.` : 'Choose an ancillary.');
            return;
        }
        if (!product.bookable) {
            alert(`${product.name} can't be sold on this flight: ${product.reason}`);
            return;
        }
        const qty = isBaggageAncillary ? Math.max(1, Math.min(Number(ancillaryForm.quantity || 1), product.maxPieces || 10)) : 1;
        const unitPrice = Number(product.price || 0);
        const baseAmount = qty * unitPrice;
        const category = ancillaryCatalog.categories.find((c) => c.items.some((i) => i.id === product.id));
        // Inventory product fields, kept on the ancillary alongside the existing ones.
        const productFields = {
            type: ANCILLARY_TYPE_OF_KIND[category?.kind] || category?.name || formFields.type || 'Ancillary',
            ancillaryId: product.id, code: product.code, name: product.name,
            category: category?.name || product.category, currency: product.currency, description: product.description,
        };
        if (editingAncillaryId) {
            if (!ancillaryForm.passenger) return;
            setAncillaries((prev) => {
                const next = prev.map((item) => (item.id === editingAncillaryId ? { ...item, ...formFields, ...productFields, quantity: qty, unitPrice, amount: baseAmount } : item));
                handleSaveSection({ ancillaries: next }, {
                    type: 'ANCILLARY_EDITED',
                    action: 'Ancillary Edited',
                    description: `Ancillary edited for ${ancillaryForm.passenger || 'passenger'}`,
                    details: {
                        'Type': ancillaryForm.type,
                        'Passenger': ancillaryForm.passenger,
                        'Quantity': qty,
                        'Unit Price': unitPrice
                    }
                });
                return next;
            });
            setEditingAncillaryId(null);
            setIsAncillaryOpen(false);
            return;
        }
        const amountPerPassenger = baseAmount;
        const targetPassengers = selectedAncillaryPassengers;
        if (!targetPassengers.length) {
            alert('Select at least one passenger.');
            return;
        }
        const draftAncillary = {
            ...formFields,
            ...productFields,
            passenger: targetPassengers.length === 1 ? targetPassengers[0] : `${targetPassengers.length} passengers`,
            passengers: targetPassengers,
            quantity: qty,
            unitPrice,
            amountPerPassenger,
            amount: amountPerPassenger * targetPassengers.length,
        };
        if (isSeatAncillary) {
            setSeatMapDraftAncillary(draftAncillary);
            setSeatAssignments({});
            setSeatMapActiveTool(null);
            setSeatMapLabels({});
            setIsSeatMapModalOpen(true);
            return;
        }
        createAncillaryRequest(draftAncillary);
    };

    const handleSeatMapSelect = (seatNum) => {
        const labels = seatMapDraftAncillary?.passengers || [];
        if (!labels.length) return;
        setSeatAssignments((prev) => {
            const next = { ...prev };
            const occupiedBy = Object.keys(next).find((label) => next[label] === seatNum);
            if (occupiedBy) {
                delete next[occupiedBy];
                return next;
            }
            const targetLabel = labels.find((label) => !next[label]);
            if (!targetLabel) {
                alert('All selected passengers already have a seat. Click an assigned seat to reassign.');
                return prev;
            }
            next[targetLabel] = seatNum;
            return next;
        });
    };

    const handleSeatMapProceedToPayment = () => {
        if (!seatMapDraftAncillary) return;
        const labels = seatMapDraftAncillary.passengers || [];
        const missing = labels.filter((label) => !seatAssignments[label]);
        if (missing.length > 0) {
            alert('Please select seats for all selected passengers before proceeding to payment.');
            return;
        }
        const draft = { ...seatMapDraftAncillary, seatAssignments: { ...seatAssignments } };
        setIsSeatMapModalOpen(false);
        setSeatMapDraftAncillary(null);
        setSeatAssignments({});
        createAncillaryRequest(draft);
    };

    // Expands one queued ANCILLARY cart item's original request (possibly for several
    // passengers) into one paid ancillary + one EMD per passenger. Pure helper — no state
    // writes — so handleCartCheckout can call it once per item and merge the results.
    const expandCartItemToRecords = (cartItem, currentPassengers, bookingId) => {
        const passengerLabels = Array.isArray(cartItem.passengers) && cartItem.passengers.length
            ? cartItem.passengers
            : [cartItem.passenger].filter(Boolean);
        if (!passengerLabels.length) return { ancillaries: [], emdRecords: [] };

        const perPassengerAmount = Number(
            cartItem.amountPerPassenger ?? (Number(cartItem.unitPrice || 0) * Number(cartItem.quantity || 1))
        ) || 0;

        // Strip request-queue-only fields (requestId, status, deadline, etc.) — those belong to
        // the request record, not the issued ancillary.
        const { requestId, status: _status, deadline: _deadline, requestedAt: _requestedAt,
            requestedBy: _requestedBy, acceptedAt: _acceptedAt, acceptedBy: _acceptedBy,
            rejectedAt: _rejectedAt, rejectedBy: _rejectedBy, rejectReason: _rejectReason,
            paidAt: _paidAt, ...ancillaryBase } = cartItem;

        const createdAncillaries = passengerLabels.map((label, idx) => {
            const seatNumber = cartItem.seatAssignments?.[label] || '';
            const passengerIndex = currentPassengers.findIndex((p) => {
                const name = `${p.firstName || ''} ${p.lastName || ''}`.trim();
                return name.toLowerCase() === String(label || '').toLowerCase();
            });
            const passengerRef = passengerIndex >= 0 ? currentPassengers[passengerIndex] : null;
            return {
                id: `anc-${Date.now()}-${requestId || idx}-${idx}`,
                ...ancillaryBase,
                passengers: undefined,
                amountPerPassenger: undefined,
                amount: perPassengerAmount,
                passenger: label,
                seat: seatNumber,
                paymentMethod: paymentForm.method,
                transactionId: paymentForm.transactionId || '',
                bookingId,
                paidAt: new Date().toISOString(),
                passengerId: passengerRef?.id || null,
                passengerIndex: passengerIndex >= 0 ? passengerIndex : null,
            };
        });

        const createdEmdRecords = createdAncillaries.map((ancillaryRecord, idx) => ({
            id: `emd-${Date.now()}-${requestId || idx}-${idx}`,
            code: generateEmdCode(),
            status: 'ISSUED',
            type: cartItem.type || 'Ancillary',
            passenger: ancillaryRecord.passenger,
            passengerId: ancillaryRecord.passengerId,
            passengerIndex: ancillaryRecord.passengerIndex,
            segment: cartItem.segment,
            amount: ancillaryRecord.amount,
            currency: currencyCode,
            paymentMethod: paymentForm.method,
            transactionId: paymentForm.transactionId || '',
            ancillaryId: ancillaryRecord.id,
            bookingId,
            issuedOn: new Date().toISOString().split('T')[0],
        }));

        return { requestId, ancillaries: createdAncillaries, emdRecords: createdEmdRecords };
    };

    // Adds an ACCEPTED ancillary request to the cart (wrapped in the cart's generic item
    // envelope; the SSR/payment logic below reads the original request back out of `raw`).
    const handleAddToCart = (id) => {
        const req = ancillaryRequests.find((r) => r.id === id);
        if (!req || req.status !== 'ACCEPTED') return;
        addToCart({
            id: req.id,
            kind: 'ANCILLARY',
            pnrCode: pnrData?.pnr,
            label: req.name ? (Number(req.quantity) > 1 ? `${req.name} × ${req.quantity}` : req.name) : req.type,
            passenger: req.passenger,
            passengers: req.passengers,
            segment: req.segment,
            amount: req.amount,
            raw: { ...req, requestId: req.id },
        });
    };

    // The single cart checkout: pays for the fare (issuing the ticket), every ANCILLARY item,
    // any queued REFUND/ANCILLARY_REFUND/SSR_REMOVE, applies a SPLIT, and persists every free
    // SSR item — all under one bookingId, in one save, one booking-history entry. There is no
    // separate issue/reissue/split step.
    const handleCartCheckout = async () => {
        try {
            await runCartCheckout();
        } catch (error) {
            console.error('Checkout failed:', error);
            alert(error?.refused ? `Checkout stopped: ${error.message}` : `Checkout failed: ${error?.message || error}`);
        }
    };

    const runCartCheckout = async () => {
        const fareItem = cartItems.find((i) => i.kind === 'FARE');
        const rerouteItem = cartItems.find((i) => i.kind === 'REROUTE');
        const ticketItem = fareItem || rerouteItem;
        const addFlightItems = cartItems.filter((i) => i.kind === 'ADD_FLIGHT');
        const ancillaryItems = cartItems.filter((i) => i.kind === 'ANCILLARY');
        const ssrItems = cartItems.filter((i) => i.kind === 'SSR');
        const refundItem = cartItems.find((i) => i.kind === 'REFUND');
        const ancillaryRefundItems = cartItems.filter((i) => i.kind === 'ANCILLARY_REFUND');
        const ssrRemoveItems = cartItems.filter((i) => i.kind === 'SSR_REMOVE');
        const splitItem = cartItems.find((i) => i.kind === 'SPLIT');
        if (!ticketItem && !addFlightItems.length && !ancillaryItems.length && !ssrItems.length && !refundItem
            && !ancillaryRefundItems.length && !ssrRemoveItems.length && !splitItem) return;
        // A split rewrites the PNR's whole passenger/fare/ancillary/SSR/coupon shape — combining
        // it with other simultaneous changes in one save risks index-mismatch bugs, so it must
        // be checked out alone.
        if (splitItem && cartItems.length > 1) {
            alert('Split PNR must be checked out on its own — remove the other cart items first (or check them out separately), then settle the split.');
            return;
        }
        if ((paymentForm.method === 'Card' || paymentForm.method === 'Online') && !paymentForm.transactionId) {
            alert('Transaction ID is required for card/online payments.');
            return;
        }
        if (incompletePassengerNames.length > 0) {
            alert(`Complete passenger details (name + DOB) before checkout: ${incompletePassengerNames.join(', ')}`);
            return;
        }
        if (incompleteApiPassengerNames.length > 0) {
            alert(`This is an international itinerary — passport and visa details (with document images) are required before ticketing, for: ${incompleteApiPassengerNames.join(', ')}`);
            return;
        }
        if (refundItem && !canManagePnr(user, pnrData)) {
            alert('You do not have permission to process refunds for this booking.');
            return;
        }
        if (splitItem && !canManagePnr(user, pnrData)) {
            alert('You do not have permission to split this booking.');
            return;
        }
        if (ticketItem) {
            if (!canManagePnr(user, pnrData)) {
                alert('You do not have permission to issue tickets for this booking.');
                return;
            }
            if (isRefunded) {
                alert('This PNR has been refunded. Issuing is not allowed.');
                return;
            }
            if (timeLimits.length > 0 && isTimeLimitExpired) {
                alert('Time limit expired. Ticketing is not allowed for this PNR.');
                return;
            }
        }

        const basePassengers = passengersState.length ? passengersState : passengers;
        // Reuse the same Booking ID already shown in the Cart page (assigned the moment the cart
        // had anything in it) rather than generating a new one now.
        const bookingId = pendingBookingId || generateBookingId();
        // Add-Flight items never touch this PNR's own segments/passengers/coupons anymore — each
        // becomes its own brand-new sibling PNR (buildAddFlightChildPnr), sharing this bookingId.
        // `eticketForm`/`basePassengers` may hold unsaved edits (e.g. a custom ticket number), so
        // they're passed in as the PNR snapshot the shared computation reads from.
        const { ticketPatch: computedTicketPatch, childPnrs: newAddFlightPnrs, ticketNumber: computedTicketNumber } = computeTicketAndAddFlightCheckout({
            pnrData: { ...pnrData, passengers: basePassengers, eticket: eticketForm },
            currentSegments: segments, cartItems, paymentForm, bookingId,
        });
        const expanded = ancillaryItems.map((item) => expandCartItemToRecords(item.raw, basePassengers, bookingId));

        const createdAncillaries = expanded.flatMap((e) => e.ancillaries);
        const createdEmdRecords = expanded.flatMap((e) => e.emdRecords);
        const paidRequestIds = new Set(expanded.map((e) => e.requestId).filter(Boolean));
        const newSsrRecords = ssrItems.map((item) => ({ ...item.raw, bookingId }));

        const nextAncillaries = [...ancillaries, ...createdAncillaries];
        const nextEmdRecords = [...emdRecords, ...createdEmdRecords];
        const nextAncillaryRequests = ancillaryRequests.map((r) => (
            paidRequestIds.has(r.id) ? { ...r, status: 'PAID', paidAt: new Date().toISOString() } : r
        ));
        const ssrRemoveIds = new Set(ssrRemoveItems.map((item) => item.raw?.ssrId).filter(Boolean));
        const nextSsrs = [...ssrs, ...newSsrRecords].filter((s) => !ssrRemoveIds.has(s.id));

        const refundedEmdIds = new Set(ancillaryRefundItems.map((item) => item.raw?.emdId).filter(Boolean));
        const nextEmdRecordsAfterRefunds = nextEmdRecords.map((emd) => (
            refundedEmdIds.has(emd.id) ? { ...emd, status: 'REFUNDED', refundedAt: new Date().toISOString() } : emd
        ));

        setAncillaries(nextAncillaries);
        setEmdRecords(nextEmdRecordsAfterRefunds);
        setAncillaryRequests(nextAncillaryRequests);
        setSsrs(nextSsrs);

        const ticketNumber = computedTicketNumber;
        if (computedTicketPatch) {
            setEticketForm(computedTicketPatch.eticket);
            setPassengersState(computedTicketPatch.passengers);
            setPnrStatus('Issued');
            if (rerouteItem && onClearReroute) onClearReroute();
        }

        let refundPatch = {};
        let refundNextStatus = null;
        if (refundItem) {
            const coupons = buildCouponsFromData();
            const selectedIds = refundItem.raw?.selectedCouponIds || [];
            const updatedCoupons = coupons.map((coupon) => (
                selectedIds.includes(coupon.id) ? { ...coupon, status: 'REFUNDED' } : coupon
            ));
            const anyOpen = updatedCoupons.some((c) => c.status === 'OPEN');
            refundNextStatus = anyOpen ? 'PARTIALLY_REFUNDED' : 'REFUNDED';
            const refundData = {
                refundedAt: new Date().toISOString(),
                currency: currencyCode,
                coupons: updatedCoupons.filter((c) => c.status === 'REFUNDED'),
                refundableTotal: -refundItem.amount,
                bookingId,
                // The engine's refund quote the amount came from: the Sales API records the REFUND in Pricing's ledger.
                ...(refundItem.raw?.pricingRefund?.quoteId ? { pricingQuoteId: refundItem.raw.pricingRefund.quoteId, pricingPaxIds: refundItem.raw.pricingRefund.paxIds || [] } : {}),
                ...(refundItem.raw?.indicative ? { indicative: true } : {}),
            };
            setPnrStatus(refundNextStatus);
            refundPatch = {
                status: refundNextStatus,
                refund: refundData,
                coupons: updatedCoupons,
            };
        }

        let splitPatch = {};
        let splitChildPnr = null;
        if (splitItem) {
            splitChildPnr = splitItem.raw?.childData?.pnr || null;
            await createPnr({ ...splitItem.raw.childData, bookingId });
            splitPatch = { ...splitItem.raw.parentUpdate };
            setPassengersState(splitPatch.passengers || []);
            const allPnrs = await getPnrs();
            setChildPnrs(allPnrs.filter((p) => p.parentPnr === pnrData?.pnr));
        }

        await Promise.all(newAddFlightPnrs.map((child) => createPnr(child)));
        if (newAddFlightPnrs.length) {
            const allPnrs = await getPnrs();
            setChildPnrs(allPnrs.filter((p) => p.parentPnr === pnrData?.pnr));
        }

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
            splitItem ? `PNR split — new PNR ${splitChildPnr} created` : null,
        ].filter(Boolean);
        await handleSaveSection({
            ...(computedTicketPatch || {}),
            ...refundPatch,
            ...splitPatch,
            bookingId,
            ancillaries: splitItem ? splitPatch.ancillaries : nextAncillaries,
            emdRecords: splitItem ? splitPatch.emdRecords : nextEmdRecordsAfterRefunds,
            ancillaryRequests: nextAncillaryRequests,
            ssrs: splitItem ? splitPatch.ssrs : nextSsrs,
        }, {
            type: 'CART_CHECKOUT_COMPLETED',
            action: 'Cart Checkout',
            description: `Order ${bookingId}: ${descriptionParts.join(', ')} in one checkout. Net total: ${totalAmount} ${currencyCode}`,
            details: {
                'Order ID': bookingId,
                ...(ticketItem ? { 'Ticket Number': ticketNumber } : {}),
                ...(rerouteItem ? { 'Reroute Amount': rerouteItem.amount } : {}),
                ...(addFlightItems.length ? { 'New PNRs Created': newAddFlightPnrs.map((c) => c.pnr).join(', ') } : {}),
                'Ancillary Items': ancillaryItems.length,
                'SSR Items': ssrItems.length,
                ...(refundItem ? { 'Refund Amount': -refundItem.amount, 'Refund Status': refundNextStatus } : {}),
                ...(ancillaryRefundItems.length ? { 'Ancillary Refunds': ancillaryRefundItems.length } : {}),
                ...(ssrRemoveItems.length ? { 'SSRs Removed': ssrRemoveItems.length } : {}),
                ...(splitItem ? { 'Split Into PNR': splitChildPnr } : {}),
                'Net Total': totalAmount,
                'Payment Method': paymentForm.method,
                'Transaction ID': paymentForm.transactionId || '-',
            }
        });

        if (refundNextStatus === 'REFUNDED') {
            promoteWaitlistForSegments(pnrData?.segments);
        }

        alert(`Checkout complete. Order ID: ${bookingId}${newAddFlightPnrs.length ? ` (new PNR(s): ${newAddFlightPnrs.map((c) => c.pnr).join(', ')})` : ''}`);
        cartItems.forEach((item) => removeFromCart(item.id));
        setIsPaymentModalOpen(false);
        setSeatMapDraftAncillary(null);
        setSeatAssignments({});
        setAncillaryForm((prev) => ({ ...prev, product: null, type: '', quantity: 1, passenger: '', remarks: '', unitPrice: '' }));
        setAncillarySelectAllPassengers(false);
        setAncillarySelectedPassengers({});
        setIsAncillaryOpen(false);
    };

    const handleAncillaryEdit = (item) => {
        setAncillaryForm({
            type: item.type,
            // The saved Inventory product (older ancillaries without one must pick again).
            product: item.ancillaryId ? {
                id: item.ancillaryId, code: item.code, name: item.name, price: item.unitPrice,
                currency: item.currency, description: item.description, category: item.category, bookable: true,
            } : null,
            segment: item.segment,
            passenger: item.passenger,
            quantity: item.quantity,
            unitPrice: item.unitPrice || '',
            remarks: item.remarks,
        });
        setEditingAncillaryId(item.id);
        setAncillarySelectAllPassengers(false);
        setAncillarySelectedPassengers(item.passenger ? { [item.passenger]: true } : {});
        setIsAncillaryOpen(true);
    };

    const handleAncillaryDelete = (id) => {
        setAncillaries((prev) => {
            const deletedItem = prev.find(item => item.id === id);
            const next = prev.filter((item) => item.id !== id);
            const nextEmd = emdRecords.filter((emd) => emd.ancillaryId !== id);
            setEmdRecords(nextEmd);
            handleSaveSection({ ancillaries: next, emdRecords: nextEmd }, {
                type: 'ANCILLARY_REMOVED',
                action: 'Ancillary Removed',
                description: `${deletedItem?.type || 'Ancillary'} removed for passenger ${deletedItem?.passenger}`,
                details: {
                    'Type': deletedItem?.type,
                    'Passenger': deletedItem?.passenger,
                    'Amount': deletedItem?.amount,
                    'Quantity': deletedItem?.quantity
                }
            });
            return next;
        });
        if (editingAncillaryId === id) {
            setEditingAncillaryId(null);
            setIsAncillaryOpen(false);
        }
    };

    // Opens the inline "set payment time limit" control for a pending ancillary request,
    // defaulting to its current (auto 1-hour) deadline.
    const handleAcceptAncillaryRequestStart = (id) => {
        const req = ancillaryRequests.find((r) => r.id === id);
        const base = req?.deadline ? new Date(req.deadline) : new Date(Date.now() + 60 * 60 * 1000);
        const pad = (n) => String(n).padStart(2, '0');
        const local = `${base.getFullYear()}-${pad(base.getMonth() + 1)}-${pad(base.getDate())}T${pad(base.getHours())}:${pad(base.getMinutes())}`;
        setAcceptingRequestId(id);
        setAcceptDeadlineDraft(local);
    };

    const handleAcceptAncillaryRequestCancel = () => {
        setAcceptingRequestId(null);
        setAcceptDeadlineDraft('');
    };

    const handleAcceptAncillaryRequestConfirm = () => {
        if (!acceptDeadlineDraft || !acceptingRequestId) return;
        const deadline = new Date(acceptDeadlineDraft).toISOString();
        setAncillaryRequests((prev) => {
            const next = prev.map((r) => (r.id === acceptingRequestId
                ? { ...r, status: 'ACCEPTED', acceptedAt: new Date().toISOString(), acceptedBy: user?.name || 'System', deadline }
                : r));
            const accepted = next.find((r) => r.id === acceptingRequestId);
            handleSaveSection({ ancillaryRequests: next }, {
                type: 'ANCILLARY_REQUEST_ACCEPTED',
                action: 'Ancillary Request Accepted',
                description: `${accepted?.type || 'Ancillary'} request accepted for ${accepted?.passenger || ''}. Payment due by ${new Date(deadline).toLocaleString()}.`,
                details: {
                    'Type': accepted?.type,
                    'Passenger': accepted?.passenger,
                    'Payment Time Limit': new Date(deadline).toLocaleString(),
                }
            });
            return next;
        });
        setAcceptingRequestId(null);
        setAcceptDeadlineDraft('');
    };

    const handleRejectAncillaryRequest = (id) => {
        setAncillaryRequests((prev) => {
            const target = prev.find((r) => r.id === id);
            const next = prev.map((r) => (r.id === id
                ? { ...r, status: 'REJECTED', rejectedAt: new Date().toISOString(), rejectedBy: user?.name || 'System' }
                : r));
            handleSaveSection({ ancillaryRequests: next }, {
                type: 'ANCILLARY_REQUEST_REJECTED',
                action: 'Ancillary Request Rejected',
                description: `${target?.type || 'Ancillary'} request rejected for ${target?.passenger || ''}.`,
                details: { 'Type': target?.type, 'Passenger': target?.passenger }
            });
            return next;
        });
        if (acceptingRequestId === id) handleAcceptAncillaryRequestCancel();
    };

    const handlePassengerChange = (index, field, value) => {
        if (isTicketed) return;
        setPassengersState((prev) => {
            const next = prev.map((p, i) => (i === index ? { ...p, [field]: value } : p));
            if (field === 'type') {
                const typeLower = String(value || '').toLowerCase();
                if (!typeLower.startsWith('infant')) {
                    next[index] = { ...next[index], linkedAdultIndex: null };
                }
            }
            return normalizePassengerDependencies(next);
        });
    };

    const hasApiInfo = (passenger = {}) => {
        const api = passenger?.apiInfo || {};
        return Boolean(api.passportNumber || api.visaNumber || api.visaContactNumber || passenger.passport);
    };

    const handleOpenApiForm = (idx) => {
        const passenger = passengersState[idx] || {};
        const api = passenger.apiInfo || {};
        const fullName = `${passenger.firstName || ''} ${passenger.lastName || ''}`.trim();
        setApiPassengerIndex(idx);
        setApiForm({
            passportType: api.passportType || 'P',
            passportCountryCode: api.passportCountryCode || '',
            passportNumber: api.passportNumber || passenger.passport || '',
            passportSurname: api.passportSurname || passenger.lastName || '',
            passportGivenName: api.passportGivenName || (passenger.firstName || fullName),
            passportDateOfBirth: api.passportDateOfBirth || passenger.dob || '',
            passportIssueDate: api.passportIssueDate || '',
            passportExpiry: api.passportExpiry || '',
            passportPreviousNumber: api.passportPreviousNumber || '',
            passportIssueCountry: api.passportIssueCountry || '',
            passportIssuingAuthority: api.passportIssuingAuthority || '',
            passportNationality: api.passportNationality || '',
            passportPlaceOfBirth: api.passportPlaceOfBirth || '',
            visaNumber: api.visaNumber || '',
            visaIssueDate: api.visaIssueDate || '',
            visaType: api.visaType || '',
            visaExpiry: api.visaExpiry || '',
            visaIssueCountry: api.visaIssueCountry || '',
            visaContactNumber: api.visaContactNumber || '',
            visaEntries: api.visaEntries || '',
            visaPurpose: api.visaPurpose || '',
            passportImage: api.passportImage || '',
            visaImage: api.visaImage || '',
        });
        setApiDetailTab('passport');
        setDocExtractMessage(null);
        setIsApiModalOpen(true);
    };

    const handleSubmitApiForm = () => {
        if (!Number.isFinite(apiPassengerIndex)) return;
        setPassengersState((prev) => prev.map((p, idx) => {
            if (idx !== apiPassengerIndex) return p;
            return {
                ...p,
                passport: apiForm.passportNumber || p.passport || '',
                apiInfo: { ...apiForm },
            };
        }));
        setIsApiModalOpen(false);
        setApiPassengerIndex(null);
        setApiForm(defaultApiForm);
    };

    const handleSavePassengers = async () => {
        if (!canManagePnr(user, pnrData)) {
            alert('You do not have permission to modify this booking.');
            return;
        }
        if (isTicketed) {
            alert('Passengers are locked after ticketing.');
            return;
        }
        if (!pnrData?.id) return;
        const normalizedPassengers = normalizePassengerDependencies(passengersState);
        const unlinkedInfants = normalizedPassengers.filter((p) => (
            String(p?.type || '').toLowerCase().startsWith('infant') && !Number.isFinite(p?.linkedAdultIndex)
        ));
        if (unlinkedInfants.length) {
            alert('Each infant must be linked to an adult before saving.');
            return;
        }
        const updated = {
            ...pnrData,
            passengers: normalizedPassengers,
        };
        try {
            const saved = await updatePnr(pnrData.id, updated);
            setPnrData(saved);
            setPassengersState(normalizedPassengers);
        } catch (error) {
            console.error('Error updating passengers:', error);
            alert(`Failed to save passenger changes.${error?.refused ? ` ${error.message}` : ''}`);
        }
    };

    const handleSaveSection = async (patch, historyAction = null) => {
        if (!canManagePnr(user, pnrData)) {
            alert('You do not have permission to modify this booking.');
            return;
        }
        if (!pnrData?.id) return;
        
        // Add history entry if action is provided
        let updatedPatch = { ...patch };
        if (historyAction) {
            const newHistory = addHistoryEntry(
                pnrData?.bookingHistory || [],
                historyAction.type,
                historyAction.action,
                historyAction.description,
                historyAction.details
            );
            updatedPatch.bookingHistory = newHistory;
        }
        
        const updated = {
            ...pnrData,
            ...updatedPatch,
        };
        try {
            const saved = await updatePnr(pnrData.id, updated);
            setPnrData(saved);
        } catch (error) {
            console.error('Error updating PNR section:', error);
            alert(`Failed to save changes.${error?.refused ? ` ${error.message}` : ''}`);
        }
    };

    // Reads each newly-selected file as a base64 data URL and stages it (with an editable
    // description) for upload — nothing is saved to the PNR until "Upload" is confirmed.
    const handleDocumentDraftFilesSelected = (e) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        setIsReadingDocuments(true);
        Promise.all(files.map((file) => new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve({
                id: `doc-draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                name: file.name,
                description: '',
                dataUrl: reader.result,
                mimeType: file.type || 'application/octet-stream',
                size: file.size,
            });
            reader.onerror = reject;
            reader.readAsDataURL(file);
        }))).then((drafts) => {
            setDocumentUploadDrafts((prev) => [...prev, ...drafts]);
        }).catch(() => {
            alert('Failed to read one or more files.');
        }).finally(() => {
            setIsReadingDocuments(false);
        });
        e.target.value = '';
    };

    const handleDocumentDraftDescriptionChange = (id, description) => {
        setDocumentUploadDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, description } : d)));
    };

    const handleRemoveDocumentDraft = (id) => {
        setDocumentUploadDrafts((prev) => prev.filter((d) => d.id !== id));
    };

    const handleUploadDocuments = async () => {
        if (!canManagePnr(user, pnrData)) {
            alert('You do not have permission to upload documents for this booking.');
            return;
        }
        if (!documentUploadDrafts.length) return;
        const uploadedAt = new Date().toISOString();
        const newDocuments = documentUploadDrafts.map(({ id, ...draft }) => ({
            id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            ...draft,
            uploadedAt,
            uploadedBy: user?.name || 'Agent',
        }));
        const nextDocuments = [...documents, ...newDocuments];
        setDocuments(nextDocuments);
        setDocumentUploadDrafts([]);
        setIsUploadDocumentsModalOpen(false);
        await handleSaveSection({ documents: nextDocuments }, {
            type: 'DOCUMENTS_UPLOADED',
            action: 'Documents Uploaded',
            description: `${newDocuments.length} document(s) uploaded for PNR ${pnrData.pnr}`,
            details: {
                'Documents': newDocuments.map((d) => d.name).join(', '),
            }
        });
    };

    const handleDeleteDocument = async (docId) => {
        if (!canManagePnr(user, pnrData)) {
            alert('You do not have permission to delete documents for this booking.');
            return;
        }
        const target = documents.find((d) => d.id === docId);
        if (!target) return;
        if (!confirm(`Delete document "${target.name}"?`)) return;
        const nextDocuments = documents.filter((d) => d.id !== docId);
        setDocuments(nextDocuments);
        await handleSaveSection({ documents: nextDocuments }, {
            type: 'DOCUMENT_DELETED',
            action: 'Document Deleted',
            description: `Document "${target.name}" deleted from PNR ${pnrData.pnr}`,
            details: { 'Document': target.name }
        });
    };

    // Same button, two behaviors depending on whether the PNR has been issued:
    //  - Ticketed: cancels the itinerary but keeps the PNR record. The amount already collected
    //    is kept on the PNR as an account balance — refundable via REFUND, or applicable against
    //    a future reissue after Add Ticket. The button then reads "Cancel Booking" again since
    //    isTicketed becomes false.
    //  - Not ticketed (fresh, or already cancelled): cancels the booking/PNR outright.
    // A refund/cancellation may free up a seat on a tracked (limited-inventory) flight —
    // check every affected segment and auto-promote the highest-priority waitlisted
    // passengers into a new (unpaid, time-limited) PNR if seats are now available.
    // No-ops for routes/dates without tracked inventory (see utils/waitlist.js).
    const promoteWaitlistForSegments = (segments) => {
        (segments || []).forEach((seg) => {
            if (!seg?.origin || !seg?.destination || !seg?.date) return;
            processWaitlistForFlight(seg.origin, seg.destination, seg.date, seg.flightNumber).catch((err) => {
                console.error('Error processing waitlist for segment:', seg, err);
            });
        });
    };

    const handleCancelBookingOrTicket = async () => {
        if (!canManagePnr(user, pnrData)) {
            alert(`You do not have permission to cancel this ${isTicketed ? 'ticket' : 'booking'}.`);
            return;
        }
        if (!pnrData?.id) return;

        const rawSegments = pnrData?.segments || [];
        const cancelledSegments = rawSegments.map((seg) => ({ ...seg, status: 'Cancelled' }));

        if (isTicketed) {
            if (!confirm('Cancel this ticket? The itinerary will be cancelled and this PNR can be reused later — add a new itinerary with Add Ticket and issue again.')) {
                return;
            }
            const amountPaid = Number(String(pnrData?.totalAmount || issueTotalAmount || '0').replace(/,/g, '')) || 0;
            const carriedBalance = previousBalanceCredit + amountPaid;

            setPnrStatus('Cancelled');
            await handleSaveSection({
                status: 'CANCELLED',
                ...(rawSegments.length ? { segments: cancelledSegments } : {}),
                previousBalance: carriedBalance,
                eticket: pnrData?.eticket ? { ...pnrData.eticket, status: 'Cancelled' } : pnrData?.eticket,
            }, {
                type: 'TICKET_CANCELLED',
                action: 'Ticket Cancelled',
                description: `Itinerary cancelled for PNR ${pnrData.pnr}. ${formatMoney(carriedBalance)} retained as account balance — refundable, or applicable to the next reissue.`,
                details: {
                    'Account Balance Retained': formatMoney(carriedBalance),
                    'Segments Cancelled': cancelledSegments.map((s) => s.route || `${s.origin || ''}-${s.destination || ''}`).filter(Boolean).join(', ') || '-',
                }
            });
            promoteWaitlistForSegments(rawSegments);
        } else {
            if (!confirm('Cancel this booking? The PNR will be marked cancelled.')) {
                return;
            }
            setPnrStatus('Cancelled');
            await handleSaveSection({
                status: 'CANCELLED',
                ...(rawSegments.length ? { segments: cancelledSegments } : {}),
            }, {
                type: 'BOOKING_CANCELLED',
                action: 'Booking Cancelled',
                description: `Booking cancelled for PNR ${pnrData.pnr}.`,
                details: {}
            });
            promoteWaitlistForSegments(rawSegments);
        }
    };

    // Queues the selected coupons as a REFUND cart item instead of committing immediately —
    // the actual refund (coupon status + PNR status) is applied at cart checkout, alongside
    // whatever else is in the cart, so refunds and new charges settle together in one save.
    const handleAddRefundToCart = () => {
        if (!canManagePnr(user, pnrData)) {
            alert('You do not have permission to process refunds for this booking.');
            return;
        }
        if (!pnrData?.id || !refundPreview.selectedCoupons?.length) return;
        addToCart({
            id: `refund-${Date.now()}`,
            kind: 'REFUND',
            pnrCode: pnrData.pnr,
            label: 'Refund',
            passenger: `${refundPreview.selectedCoupons.length} coupon(s)`,
            amount: -refundPreview.refundableTotal,
            raw: {
                selectedCouponIds: refundPreview.selectedCoupons.map((c) => c.id),
                ...(refundPreview.engine?.available
                    ? { pricingRefund: { quoteId: refundPreview.engine.quoteId, paxIds: refundPreview.engine.paxIds, prorated: refundPreview.engine.prorated } }
                    : { indicative: true, indicativeReason: refundPreview.indicativeReason }),
            },
        });
        setRefundCouponSelection({});
        setIsRefundModalOpen(false);
    };

    const toggleSplitPassengerSelection = (passengerIndex, checked) => {
        setSplitSelection((prev) => {
            const next = { ...prev, [String(passengerIndex)]: checked };
            const row = currentPassengers[passengerIndex];
            const isInfant = String(row?.type || '').toLowerCase().startsWith('infant');
            if (isInfant) {
                const adultIdx = Number.isFinite(row?.linkedAdultIndex) ? Number(row.linkedAdultIndex) : null;
                if (checked && Number.isFinite(adultIdx)) {
                    next[String(adultIdx)] = true;
                }
            } else {
                const dependentInfants = passengerDependencies.infantByAdult.get(passengerIndex) || [];
                dependentInfants.forEach((infantIdx) => {
                    next[String(infantIdx)] = checked;
                });
            }
            return next;
        });
    };

    // Builds the split (same validation/passenger-partition/fare-split math as before) but
    // queues it as a cart item instead of persisting immediately — it settles through the same
    // "Proceed to Payment" checkout as everything else, producing one traceable Booking ID.
    const handleSplitConfirm = async () => {
        if (!canManagePnr(user, pnrData)) {
            alert('You do not have permission to split this booking.');
            return;
        }
        if (!pnrData?.id) return;
        const selectedIds = Object.keys(splitSelection).filter((key) => splitSelection[key]);
        if (selectedIds.length === 0) return;

        const hasDependencyBreak = currentPassengers.some((p, idx) => {
            if (!String(p?.type || '').toLowerCase().startsWith('infant')) return false;
            const infantSelected = selectedIds.includes(String(idx));
            const adultIdx = Number.isFinite(p?.linkedAdultIndex) ? Number(p.linkedAdultIndex) : null;
            if (!Number.isFinite(adultIdx)) return infantSelected;
            const adultSelected = selectedIds.includes(String(adultIdx));
            return infantSelected !== adultSelected;
        });
        if (hasDependencyBreak) {
            alert('Adult and linked infant must be split together.');
            return;
        }

        const selectedPassengerEntries = currentPassengers
            .map((p, idx) => ({ passenger: p, oldIndex: idx }))
            .filter((entry) => selectedIds.includes(String(entry.oldIndex)));
        const remainingPassengerEntries = currentPassengers
            .map((p, idx) => ({ passenger: p, oldIndex: idx }))
            .filter((entry) => !selectedIds.includes(String(entry.oldIndex)));
        const selectedIndexRemap = new Map(selectedPassengerEntries.map((entry, newIdx) => [entry.oldIndex, newIdx]));
        const remainingIndexRemap = new Map(remainingPassengerEntries.map((entry, newIdx) => [entry.oldIndex, newIdx]));
        const remapPassengerLinks = (entries, indexRemap) => entries.map((entry) => {
            const passenger = { ...entry.passenger };
            const isInfant = String(passenger?.type || '').toLowerCase().startsWith('infant');
            if (!isInfant) {
                passenger.linkedAdultIndex = null;
                return passenger;
            }
            const oldAdultIndex = Number.isFinite(passenger?.linkedAdultIndex) ? Number(passenger.linkedAdultIndex) : null;
            passenger.linkedAdultIndex = Number.isFinite(oldAdultIndex) ? (indexRemap.get(oldAdultIndex) ?? null) : null;
            return passenger;
        });
        const selectedPassengers = remapPassengerLinks(selectedPassengerEntries, selectedIndexRemap);
        const remainingPassengers = remapPassengerLinks(remainingPassengerEntries, remainingIndexRemap);
        const selectedIndexSet = new Set(selectedIds.map((id) => Number(id)));
        const remainingIndexSet = new Set(currentPassengers.map((_, idx) => idx).filter((idx) => !selectedIndexSet.has(idx)));

        const buildPassengerLabel = (p, idx) => {
            const name = `${p.firstName || ''} ${p.lastName || ''}`.trim() || `Passenger ${idx + 1}`;
            const paxId = p.paxId ? ` [${p.paxId}]` : '';
            return `${name}${p.type ? ` (${p.type})` : ''}${paxId}`;
        };
        const selectedLabels = selectedPassengers.map((p, idx) => buildPassengerLabel(p, idx));
        const remainingLabels = remainingPassengers.map((p, idx) => buildPassengerLabel(p, idx));

        // Match by resolved passenger index (id/paxId-aware via resolvePassengerIndex), not by
        // name string — two passengers can share the same name, and name-only matching would
        // silently attach an item to the wrong one or duplicate it into both PNRs.
        const splitByPassengers = (items = []) => ({
            selected: items.filter((item) => selectedIndexSet.has(resolvePassengerIndex(item, -1))),
            remaining: items.filter((item) => !selectedIndexSet.has(resolvePassengerIndex(item, -1))),
        });

        const ssrSplit = splitByPassengers(ssrs || []);
        const ancillarySplit = splitByPassengers(ancillaries || []);
        const emdSplit = emdRecords.length
            ? {
                selected: emdRecords.filter((emd) => selectedIndexSet.has(resolvePassengerIndex(emd, -1))),
                remaining: emdRecords.filter((emd) => !selectedIndexSet.has(resolvePassengerIndex(emd, -1))),
            }
            : { selected: [], remaining: [] };

        const coupons = buildCouponsFromData();
        const couponSplit = {
            selected: coupons.filter((c) => selectedIds.includes(String(c.passengerIndex))),
            remaining: coupons.filter((c) => !selectedIds.includes(String(c.passengerIndex))),
        };

        const splitContactsByPassenger = (rows = [], selectedSet) => {
            const selected = [];
            const remaining = [];
            rows.forEach((row, idx) => {
                const resolvedIndex = resolvePassengerIndex(row, idx);
                if (selectedSet.has(resolvedIndex)) {
                    selected.push(row);
                } else {
                    remaining.push(row);
                }
            });
            return { selected, remaining };
        };

        const passengerContacts = pnrData?.contactDetails?.passengerContacts || contactRows || [];
        const { selected: childPassengerContacts, remaining: parentPassengerContacts } =
            splitContactsByPassenger(passengerContacts, selectedIndexSet);

        if (!contactRefused) {
            if (!childPassengerContacts.length) {
                alert('Please add contact details for the split passengers before confirming.');
                return;
            }
            if (!parentPassengerContacts.length) {
                alert('Primary contact is being split. Please add new contact details for the parent PNR before confirming.');
                return;
            }
        }

        const buildContactInfoFromRows = (rows, paxList) => {
            if (!rows?.length) return null;
            const primary = rows[0];
            const idx = resolvePassengerIndex(primary, 0);
            const passenger = paxList?.[idx];
            const name = passenger
                ? `${passenger.title ? `${passenger.title} ` : ''}${passenger.firstName || ''} ${passenger.lastName || ''}`.trim()
                : (primary.name || '').trim();
            return {
                name: name || undefined,
                mobile: primary.mobile || primary.phone || '',
                email: primary.email || '',
            };
        };

        const parentContactInfo = buildContactInfoFromRows(parentPassengerContacts, remainingPassengers);
        const childContactInfo = buildContactInfoFromRows(childPassengerContacts, selectedPassengers);

        const splitFareBreakdown = (fareBreakdown) => {
            if (!fareBreakdown?.segments?.length) return { selected: fareBreakdown, remaining: fareBreakdown };
            const selectedSegments = fareBreakdown.segments.map((seg) => {
                const segPassengers = seg.passengers || [];
                const selected = [];
                segPassengers.forEach((p, idx) => {
                    const resolvedIndex = resolvePassengerIndex(p, idx);
                    if (selectedIndexSet.has(resolvedIndex)) selected.push(p);
                });
                return { ...seg, passengers: selected };
            });
            const remainingSegments = fareBreakdown.segments.map((seg) => {
                const segPassengers = seg.passengers || [];
                const remaining = [];
                segPassengers.forEach((p, idx) => {
                    const resolvedIndex = resolvePassengerIndex(p, idx);
                    if (remainingIndexSet.has(resolvedIndex)) {
                        remaining.push(p);
                    } else if (!selectedIndexSet.has(resolvedIndex)) {
                        remaining.push(p);
                    }
                });
                return { ...seg, passengers: remaining };
            });
            return {
                selected: { ...fareBreakdown, segments: selectedSegments },
                remaining: { ...fareBreakdown, segments: remainingSegments },
            };
        };

        const { selected: selectedFare, remaining: remainingFare } = splitFareBreakdown(pnrData.fareBreakdown);

        const calcTotalAmount = (fareBreakdown) => {
            if (!fareBreakdown?.segments?.length) return 0;
            return fareBreakdown.segments.reduce((sum, seg) => {
                const segTotal = (seg.passengers || []).reduce((acc, p) => acc + (Number(p.fare) || 0) + (Number(p.tax) || 0), 0);
                return sum + segTotal;
            }, 0);
        };

        const childPnr = generatePNR();
        const createdByUserId =
            pnrData?.createdByUserId ||
            (typeof window !== 'undefined' && window.localStorage?.getItem('currentUserId')) ||
            'JB';
        const childData = {
            ...pnrData,
            id: undefined,
            pnr: childPnr,
            createdByUserId,
            parentPnr: pnrData.pnr,
            passengers: selectedPassengers,
            fareBreakdown: selectedFare,
            totalAmount: calcTotalAmount(selectedFare),
            ssrs: ssrSplit.selected,
            ancillaries: ancillarySplit.selected,
            emdRecords: emdSplit.selected,
            coupons: couponSplit.selected,
            contactDetails: {
                ...(pnrData.contactDetails || {}),
                passengerContacts: childPassengerContacts,
            },
            contactInfo: childContactInfo || pnrData.contactInfo,
            passengerContact: childContactInfo || pnrData.passengerContact,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };

        // Add history to child PNR indicating it was created via split
        childData.bookingHistory = addHistoryEntry([], 'PNR_CREATED', 'PNR Created', `PNR created by split from ${pnrData.pnr}`, {
            'Parent PNR': pnrData.pnr,
            'Passengers': selectedLabels.join(', ')
        });

        const parentUpdate = {
            ...pnrData,
            passengers: remainingPassengers,
            fareBreakdown: remainingFare,
            totalAmount: calcTotalAmount(remainingFare),
            ssrs: ssrSplit.remaining,
            ancillaries: ancillarySplit.remaining,
            emdRecords: emdSplit.remaining,
            coupons: couponSplit.remaining,
            contactDetails: {
                ...(pnrData.contactDetails || {}),
                passengerContacts: parentPassengerContacts,
            },
            contactInfo: parentContactInfo || pnrData.contactInfo,
            passengerContact: parentContactInfo || pnrData.passengerContact,
            updatedAt: new Date().toISOString(),
        };
        addToCart({
            id: `split-${pnrData.pnr}-${Date.now()}`,
            kind: 'SPLIT',
            pnrCode: pnrData.pnr,
            label: `Split PNR — new PNR ${childPnr}`,
            passenger: `${selectedLabels.length} passenger(s) moved`,
            amount: 0,
            raw: { childData, parentUpdate },
        });
        setIsSplitModalOpen(false);
        setSplitSelection({});
    };

    // ── Transfer Booking handlers ──────────────────────────────────────────────
    const handleTransferSearch = async (query) => {
        setTransferSearchQuery(query);
        if (!query || query.trim().length < 2) {
            setTransferSearchResults([]);
            return;
        }
        setTransferSearchLoading(true);
        try {
            const [customerResults, clientResults] = await Promise.all([
                getCustomers().catch(() => []),
                searchClients(query.trim()).catch(() => []),
            ]);
            const q = query.trim().toLowerCase();
            const filteredCustomers = customerResults.filter((c) => {
                const name = `${c.firstName || ''} ${c.lastName || ''}`.toLowerCase();
                const id = String(c.id || c.customerId || '').toLowerCase();
                return name.includes(q) || id.includes(q) || (c.email || '').toLowerCase().includes(q) || (c.mobile || c.phone || '').includes(q);
            }).map((c) => ({ ...c, _source: 'customer' }));
            const filteredClients = clientResults
                .filter((c) => !filteredCustomers.find((fc) => fc.id === c.id))
                .map((c) => ({ ...c, _source: 'client' }));
            setTransferSearchResults([...filteredCustomers, ...filteredClients].slice(0, 10));
        } catch (err) {
            console.error('Transfer search error:', err);
            setTransferSearchResults([]);
        } finally {
            setTransferSearchLoading(false);
        }
    };

    const handleTransferConfirm = async () => {
        if (!transferSelectedCustomer) {
            alert('Please select a customer to transfer to.');
            return;
        }
        if (!canManagePnr(user, pnrData)) {
            alert('You do not have permission to transfer this booking.');
            return;
        }
        if (isTicketed) {
            alert('This PNR has been issued and cannot be transferred.');
            return;
        }
        if (!pnrData?.id) {
            alert('Booking data not loaded. Please try again.');
            return;
        }
        setTransferConfirming(true);
        try {
            const newCustomer = {
                id: transferSelectedCustomer.id || transferSelectedCustomer.customerId,
                customerId: transferSelectedCustomer.id || transferSelectedCustomer.customerId,
                firstName: transferSelectedCustomer.firstName || '',
                lastName: transferSelectedCustomer.lastName || '',
                email: transferSelectedCustomer.email || '',
                mobile: transferSelectedCustomer.mobile || transferSelectedCustomer.phone || '',
                phone: transferSelectedCustomer.phone || transferSelectedCustomer.mobile || '',
            };
            const transferLog = {
                from: pnrData.customer || { name: customerName },
                to: newCustomer,
                transferredAt: new Date().toISOString(),
                transferredBy: user?.name || user?.username || 'Agent',
            };
            const updatedPnr = {
                ...pnrData,
                customer: newCustomer,
                customerName: `${newCustomer.firstName} ${newCustomer.lastName}`.trim(),
                contactInfo: {
                    ...(pnrData.contactInfo || {}),
                    name: `${newCustomer.firstName} ${newCustomer.lastName}`.trim(),
                    mobile: newCustomer.mobile,
                    email: newCustomer.email,
                },
                transferHistory: [...(pnrData.transferHistory || []), transferLog],
                updatedAt: new Date().toISOString(),
            };
            const saved = await updatePnr(pnrData.id, updatedPnr);
            setPnrData(saved);
            setIsTransferModalOpen(false);
            setTransferSelectedCustomer(null);
            setTransferSearchQuery('');
            setTransferSearchResults([]);
            alert(`Booking successfully transferred to ${newCustomer.firstName} ${newCustomer.lastName}.`);
        } catch (err) {
            console.error('Transfer error:', err);
            alert(`Failed to transfer booking.${err?.refused ? ` ${err.message}` : ' Please try again.'}`);
        } finally {
            setTransferConfirming(false);
        }
    };
    // ─────────────────────────────────────────────────────────────────────────

    const addContactRow = (tab = 'passenger') => {
        const nextRow = {
            id: `contact-${Date.now()}`,
            passengerIndex: tab === 'passenger' ? 0 : null,
            name: '',
            email: '',
            phone: '',
            mobile: '',
            countryCode: '+880',
            communicate: true,
        };
        if (tab === 'agent') {
            setAgentContactRows((prev) => ([...prev, nextRow]));
            return;
        }
        if (tab === 'emergency') {
            setEmergencyContactRows((prev) => ([...prev, nextRow]));
            return;
        }
        setContactRows((prev) => ([...prev, nextRow]));
    };

    const updateContactRow = (tab, id, patch) => {
        const updater = (prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row));
        if (tab === 'agent') {
            setAgentContactRows((prev) => updater(prev));
            return;
        }
        if (tab === 'emergency') {
            setEmergencyContactRows((prev) => updater(prev));
            return;
        }
        setContactRows((prev) => updater(prev));
    };

    const removeContactRow = (tab, id) => {
        const remover = (prev) => prev.filter((row) => row.id !== id);
        if (tab === 'agent') {
            setAgentContactRows((prev) => remover(prev));
            return;
        }
        if (tab === 'emergency') {
            setEmergencyContactRows((prev) => remover(prev));
            return;
        }
        setContactRows((prev) => remover(prev));
    };

    // Scroll-aware sticky navbar
    useEffect(() => {
        const onScroll = () => setIsScrolled(window.scrollY > 80);
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    const scrollToSection = (ref) => {
        ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const toggleSection = (key) => {
        setSectionOpen((prev) => ({ ...prev, [key]: !prev[key] }));
    };
    const expandAllSections = () => {
        setSectionOpen((prev) => Object.keys(prev).reduce((acc, key) => ({ ...acc, [key]: true }), {}));
    };
    const collapseAllSections = () => {
        setSectionOpen((prev) => Object.keys(prev).reduce((acc, key) => ({ ...acc, [key]: false }), {}));
    };
    const areAllSectionsExpanded = useMemo(
        () => Object.values(sectionOpen).every(Boolean),
        [sectionOpen]
    );

    const handleTopTabClick = (tabId) => {
        switch (tabId) {
            case 'customer':
                setActivePanel(null);


                setSectionOpen((prev) => ({ ...prev, customers: true }));
                scrollToSection(customerSectionRef);
                break;
            case 'itinerary':
                setActivePanel(null);
                setSectionOpen((prev) => ({ ...prev, itinerary: true }));
                scrollToSection(itinerarySectionRef);
                break;
            case 'fares':
                setActivePanel(null);
                setSectionOpen((prev) => ({ ...prev, fares: true }));
                scrollToSection(fareSectionRef);
                break;
            case 'contacts':
                setActivePanel(null);
                setSectionOpen((prev) => ({ ...prev, contacts: true }));
                scrollToSection(contactsSectionRef);
                break;
            case 'ssr':
                setActivePanel(null);
                setSectionOpen((prev) => ({ ...prev, ssr: true }));
                scrollToSsrSection();
                break;
            case 'ancillary':
                setActivePanel(null);
                setSectionOpen((prev) => ({ ...prev, ancillary: true }));
                scrollToAncillarySection();
                break;
            case 'osi':
                setActivePanel(null);
                setSectionOpen((prev) => ({ ...prev, osi: true }));
                scrollToSection(osiSectionRef);
                break;
            case 'timeLimit':
                setActivePanel((prev) => (prev === tabId ? null : tabId));
                setSectionOpen((prev) => ({ ...prev, timeLimit: true }));
                scrollToSection(timeLimitSectionRef);
                break;
            case 'remarks':
                setActivePanel((prev) => (prev === tabId ? null : tabId));
                setSectionOpen((prev) => ({ ...prev, remarks: true }));
                scrollToSection(remarksSectionRef);
                break;
            case 'eticket':
                setActivePanel((prev) => (prev === tabId ? null : tabId));
                setSectionOpen((prev) => ({ ...prev, eticket: true }));
                scrollToSection(eticketSectionRef);
                break;
            case 'emd':
                setActivePanel((prev) => (prev === tabId ? null : tabId));
                setSectionOpen((prev) => ({ ...prev, emd: true }));
                scrollToSection(emdSectionRef);
                break;
            case 'et':
                setActivePanel((prev) => (prev === 'eticket' ? null : 'eticket'));
                setSectionOpen((prev) => ({ ...prev, eticket: true }));
                scrollToSection(eticketSectionRef);
                break;
            default:
                setActivePanel(null);
        }
    };

    const ActionButton = ({ icon: Icon, label, badge, width = "auto", tone = "primary", size = "md", disabled = false, onClick }) => {
        const toneClasses = {
            primary: 'bg-[#147a8c] hover:bg-[#116a7a] text-white',
            neutral: 'bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200',
            danger: 'bg-rose-500 hover:bg-rose-600 text-white',
            outline: 'bg-white hover:bg-slate-50 text-slate-600 border border-slate-200',
        };
        const sizeClasses = {
            sm: 'h-7 px-2.5 text-[10px]',
            md: 'px-4 py-2.5 text-xs',
        };

        return (
        <button
            onClick={onClick || (() => handleAction(label))}
            disabled={disabled}
            className={`
            group flex items-center justify-center gap-2 rounded
            ${toneClasses[tone]}
            ${sizeClasses[size] || sizeClasses.md}
            shadow-sm hover:shadow-md transition-all duration-200
            font-bold tracking-wide
            ${disabled ? 'opacity-50 cursor-not-allowed hover:shadow-none' : ''}
            ${width === 'full' ? 'w-full' : ''}
        `}>
            <Icon size={14} strokeWidth={2.5} className="group-hover:scale-110 transition-transform" />
            <span>{label}</span>
            {badge && <span className="ml-1 bg-white/20 px-1.5 py-0.5 rounded text-[10px]">{badge}</span>}
        </button>
        );
    };




    return (
        <div className="min-h-screen bg-fixed-sky theme-container relative" style={{ fontFamily: '"Segoe UI", Inter, sans-serif' }}>
            <div className="theme-ambient"><span></span><span></span><span></span></div>
            <div className="no-print">
                <Header activeTab="booking" onBookingClick={onBookingClick} onSearchClick={onSearchClick} onCashboxClick={onCashboxClick} showSalesActions />
            </div>

            {isApiModalOpen && (
                <div className="fixed inset-0 z-[80] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="w-full max-w-3xl bg-white rounded-xl border border-slate-200 shadow-xl">
                        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                            <div className="text-sm font-bold text-slate-800">API Information</div>
                            <button
                                type="button"
                                className="text-slate-400 hover:text-slate-700"
                                onClick={() => {
                                    setIsApiModalOpen(false);
                                    setApiPassengerIndex(null);
                                }}
                            >
                                <XCircle size={18} />
                            </button>
                        </div>
                        <div className="px-4 pt-3 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setApiDetailTab('passport')}
                                    className={`px-3 py-1.5 text-xs font-semibold rounded border ${apiDetailTab === 'passport' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-300'}`}
                                >
                                    Passport Details
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setApiDetailTab('visa')}
                                    className={`px-3 py-1.5 text-xs font-semibold rounded border ${apiDetailTab === 'visa' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-300'}`}
                                >
                                    Visa Details
                                </button>
                            </div>
                            <div>
                                <input
                                    ref={docFileInputRef}
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={handleDocumentFileChange}
                                />
                                <button
                                    type="button"
                                    disabled={isExtractingDoc}
                                    onClick={() => docFileInputRef.current?.click()}
                                    className="px-3 py-1.5 text-xs font-semibold rounded border border-indigo-300 bg-indigo-50 text-indigo-700 flex items-center gap-1.5 disabled:opacity-60"
                                >
                                    {isExtractingDoc ? (
                                        <><RefreshCw size={13} className="animate-spin" /> Extracting...</>
                                    ) : (
                                        <><Upload size={13} /> Upload Document & Auto-fill</>
                                    )}
                                </button>
                            </div>
                        </div>
                        {docExtractMessage && (
                            <div className={`mx-4 mt-2 px-3 py-2 rounded text-xs flex items-start gap-1.5 ${docExtractMessage.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                                {docExtractMessage.type === 'success' ? <CheckSquare size={13} className="mt-0.5 shrink-0" /> : <AlertCircle size={13} className="mt-0.5 shrink-0" />}
                                <span>{docExtractMessage.text}</span>
                            </div>
                        )}
                        <div className="p-3 space-y-3 max-h-[70vh] overflow-y-auto">
                            {apiDetailTab === 'passport' ? (
                            <div>
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                                    <div>
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Type</label>
                                        <input value={apiForm.passportType} onChange={(e) => setApiForm((prev) => ({ ...prev, passportType: e.target.value }))} className="h-8 w-full border rounded px-2 text-xs" />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Country Code</label>
                                        <input value={apiForm.passportCountryCode} onChange={(e) => setApiForm((prev) => ({ ...prev, passportCountryCode: e.target.value.toUpperCase() }))} className="h-8 w-full border rounded px-2 text-xs" />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Passport Number</label>
                                        <input value={apiForm.passportNumber} onChange={(e) => setApiForm((prev) => ({ ...prev, passportNumber: e.target.value }))} className="h-8 w-full border rounded px-2 text-xs" />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Nationality</label>
                                        <input value={apiForm.passportNationality} onChange={(e) => setApiForm((prev) => ({ ...prev, passportNationality: e.target.value }))} className="h-8 w-full border rounded px-2 text-xs" />
                                    </div>
                                    <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <div>
                                            <label className="text-xs font-semibold text-slate-600 mb-1 block">Surname</label>
                                            <input value={apiForm.passportSurname} onChange={(e) => setApiForm((prev) => ({ ...prev, passportSurname: e.target.value }))} className="h-8 w-full border rounded px-2 text-xs" />
                                        </div>
                                        <div>
                                            <label className="text-xs font-semibold text-slate-600 mb-1 block">Given Name</label>
                                            <input value={apiForm.passportGivenName} onChange={(e) => setApiForm((prev) => ({ ...prev, passportGivenName: e.target.value }))} className="h-8 w-full border rounded px-2 text-xs" />
                                        </div>
                                    </div>
                                    <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <div>
                                            <label className="text-xs font-semibold text-slate-600 mb-1 block">Issue Date</label>
                                            <input type="date" value={apiForm.passportIssueDate} onChange={(e) => setApiForm((prev) => ({ ...prev, passportIssueDate: e.target.value }))} className="h-8 w-full border rounded px-2 text-xs" />
                                        </div>
                                        <div>
                                            <label className="text-xs font-semibold text-slate-600 mb-1 block">Expiry Date</label>
                                            <input type="date" value={apiForm.passportExpiry} onChange={(e) => setApiForm((prev) => ({ ...prev, passportExpiry: e.target.value }))} className="h-8 w-full border rounded px-2 text-xs" />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Issuing Country</label>
                                        <input value={apiForm.passportIssueCountry} onChange={(e) => setApiForm((prev) => ({ ...prev, passportIssueCountry: e.target.value }))} className="h-8 w-full border rounded px-2 text-xs" />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Issuing Authority</label>
                                        <input value={apiForm.passportIssuingAuthority} onChange={(e) => setApiForm((prev) => ({ ...prev, passportIssuingAuthority: e.target.value }))} className="h-8 w-full border rounded px-2 text-xs" />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Date of Birth</label>
                                        <input type="date" value={apiForm.passportDateOfBirth} onChange={(e) => setApiForm((prev) => ({ ...prev, passportDateOfBirth: e.target.value }))} className="h-8 w-full border rounded px-2 text-xs" />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Place of Birth</label>
                                        <input value={apiForm.passportPlaceOfBirth} onChange={(e) => setApiForm((prev) => ({ ...prev, passportPlaceOfBirth: e.target.value }))} className="h-8 w-full border rounded px-2 text-xs" />
                                    </div>
                                </div>
                                <div className="mt-3">
                                    <label className="text-xs font-semibold text-slate-600 mb-1 block">
                                        Passport Image {isInternational && <span className="text-rose-600">(required)</span>}
                                    </label>
                                    {apiForm.passportImage ? (
                                        <div className="flex items-center gap-3">
                                            <img src={apiForm.passportImage} alt="Passport" className="h-20 w-32 object-cover rounded border border-slate-300" />
                                            <button type="button" onClick={() => setApiForm((prev) => ({ ...prev, passportImage: '' }))} className="text-xs font-semibold text-rose-600 hover:text-rose-700">
                                                Remove Image
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="text-xs text-slate-400 italic">
                                            No passport image uploaded — switch to this tab and use "Upload Document & Auto-fill" above.
                                        </div>
                                    )}
                                </div>
                            </div>
                            ) : (
                            <div>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                                    <div>
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Visa Number</label>
                                        <input value={apiForm.visaNumber} onChange={(e) => setApiForm((prev) => ({ ...prev, visaNumber: e.target.value }))} className="h-8 w-full border rounded px-2 text-xs" />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Visa Type</label>
                                        <input value={apiForm.visaType} onChange={(e) => setApiForm((prev) => ({ ...prev, visaType: e.target.value }))} className="h-8 w-full border rounded px-2 text-xs" />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Issue Date</label>
                                        <input type="date" value={apiForm.visaIssueDate} onChange={(e) => setApiForm((prev) => ({ ...prev, visaIssueDate: e.target.value }))} className="h-8 w-full border rounded px-2 text-xs" />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Expiry Date</label>
                                        <input type="date" value={apiForm.visaExpiry} onChange={(e) => setApiForm((prev) => ({ ...prev, visaExpiry: e.target.value }))} className="h-8 w-full border rounded px-2 text-xs" />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Place of Issue</label>
                                        <input value={apiForm.visaIssueCountry} onChange={(e) => setApiForm((prev) => ({ ...prev, visaIssueCountry: e.target.value }))} className="h-8 w-full border rounded px-2 text-xs" />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Contact Number</label>
                                        <input value={apiForm.visaContactNumber} onChange={(e) => setApiForm((prev) => ({ ...prev, visaContactNumber: e.target.value }))} className="h-8 w-full border rounded px-2 text-xs" />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Entries</label>
                                        <input value={apiForm.visaEntries} onChange={(e) => setApiForm((prev) => ({ ...prev, visaEntries: e.target.value }))} className="h-8 w-full border rounded px-2 text-xs" placeholder="Single / Multiple" />
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Purpose</label>
                                        <input value={apiForm.visaPurpose} onChange={(e) => setApiForm((prev) => ({ ...prev, visaPurpose: e.target.value }))} className="h-8 w-full border rounded px-2 text-xs" />
                                    </div>
                                </div>
                                <div className="mt-3">
                                    <label className="text-xs font-semibold text-slate-600 mb-1 block">
                                        Visa Image {isInternational && <span className="text-rose-600">(required)</span>}
                                    </label>
                                    {apiForm.visaImage ? (
                                        <div className="flex items-center gap-3">
                                            <img src={apiForm.visaImage} alt="Visa" className="h-20 w-32 object-cover rounded border border-slate-300" />
                                            <button type="button" onClick={() => setApiForm((prev) => ({ ...prev, visaImage: '' }))} className="text-xs font-semibold text-rose-600 hover:text-rose-700">
                                                Remove Image
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="text-xs text-slate-400 italic">
                                            No visa image uploaded — switch to this tab and use "Upload Document & Auto-fill" above.
                                        </div>
                                    )}
                                </div>
                            </div>
                            )}
                        </div>
                        <div className="px-4 py-3 border-t border-slate-200 flex justify-end gap-2">
                            <button
                                type="button"
                                className="px-3 py-1.5 text-xs border border-slate-300 rounded"
                                onClick={() => setIsApiModalOpen(false)}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="px-3 py-1.5 text-xs bg-slate-900 text-white rounded"
                                onClick={handleSubmitApiForm}
                            >
                                Submit
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Transfer Booking Modal ── */}
            {isTransferModalOpen && (
                <div className="fixed inset-0 z-[80] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={(e) => { if (e.target === e.currentTarget) setIsTransferModalOpen(false); }}>
                    <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden" style={{ animation: 'fadeInScale 0.25s ease-out' }}>
                        {/* Header */}
                        <div className="bg-gradient-to-r from-indigo-600 to-indigo-500 px-5 py-4 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
                                    <Share2 size={18} className="text-white" />
                                </div>
                                <div>
                                    <div className="text-sm font-bold text-white">Transfer Booking</div>
                                    <div className="text-[11px] text-indigo-200">PNR: {pnrRef}</div>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 hover:text-white transition-colors"
                                onClick={() => setIsTransferModalOpen(false)}
                            >
                                <XCircle size={18} />
                            </button>
                        </div>

                        {/* Issued PNR Warning */}
                        {isTicketed && (
                            <div className="mx-4 mt-3 p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-center gap-2">
                                <AlertCircle size={16} className="text-rose-500 flex-shrink-0" />
                                <span className="text-xs font-semibold text-rose-700">This PNR has been issued/ticketed. Transfer is not allowed for issued bookings.</span>
                            </div>
                        )}

                        {/* Current Customer */}
                        <div className="mx-4 mt-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Current Customer</div>
                            <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center text-xs font-bold">
                                    {(customerName || 'C').charAt(0).toUpperCase()}
                                </div>
                                <div>
                                    <div className="text-sm font-bold text-slate-800">{customerName || 'Unknown'}</div>
                                    <div className="text-[11px] text-slate-500">{contactInfo || '—'}</div>
                                </div>
                            </div>
                        </div>

                        {/* Search Section */}
                        {!isTicketed && (
                            <div className="px-4 pt-3">
                                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5 block">Search New Customer</label>
                                <div className="relative">
                                    <input
                                        type="text"
                                        placeholder="Search by name, ID, email, or phone..."
                                        value={transferSearchQuery}
                                        onChange={(e) => handleTransferSearch(e.target.value)}
                                        className="w-full h-10 pl-10 pr-4 rounded-lg border border-slate-300 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 transition-all"
                                        autoFocus
                                    />
                                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                                        {transferSearchLoading ? (
                                            <RefreshCw size={16} className="animate-spin text-indigo-500" />
                                        ) : (
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                                        )}
                                    </div>
                                </div>

                                {/* Search Results */}
                                {transferSearchResults.length > 0 && (
                                    <div className="mt-2 max-h-[200px] overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-sm divide-y divide-slate-100">
                                        {transferSearchResults.map((c, idx) => {
                                            const name = `${c.firstName || ''} ${c.lastName || ''}`.trim() || c.name || 'Unknown';
                                            const cId = c.id || c.customerId || '';
                                            const isSelected = transferSelectedCustomer?.id === c.id;
                                            return (
                                                <button
                                                    key={c.id || idx}
                                                    type="button"
                                                    onClick={() => setTransferSelectedCustomer(c)}
                                                    className={`w-full px-3 py-2.5 flex items-center gap-3 text-left transition-colors ${
                                                        isSelected
                                                            ? 'bg-indigo-50 border-l-2 border-indigo-500'
                                                            : 'hover:bg-slate-50 border-l-2 border-transparent'
                                                    }`}
                                                >
                                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                                                        isSelected ? 'bg-indigo-500 text-white' : 'bg-slate-100 text-slate-600'
                                                    }`}>
                                                        {name.charAt(0).toUpperCase()}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="text-xs font-bold text-slate-800 truncate">{name}</div>
                                                        <div className="text-[11px] text-slate-500 truncate">
                                                            {cId && <span className="mr-2">ID: {cId}</span>}
                                                            {c.email && <span className="mr-2">{c.email}</span>}
                                                            {(c.mobile || c.phone) && <span>{c.mobile || c.phone}</span>}
                                                        </div>
                                                    </div>
                                                    {isSelected && (
                                                        <CheckSquare size={16} className="text-indigo-500 flex-shrink-0" />
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}

                                {/* No results message */}
                                {transferSearchQuery.length >= 2 && !transferSearchLoading && transferSearchResults.length === 0 && (
                                    <div className="mt-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-center">
                                        <div className="text-xs font-semibold text-amber-700">No customers found for "{transferSearchQuery}"</div>
                                        <div className="text-[11px] text-amber-600 mt-0.5">Try a different search term</div>
                                    </div>
                                )}

                                {/* Selected Customer Preview */}
                                {transferSelectedCustomer && (
                                    <div className="mt-3 p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                                        <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 mb-1.5 flex items-center gap-1.5">
                                            <ArrowRight size={12} /> Transfer To
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center text-xs font-bold">
                                                {(`${transferSelectedCustomer.firstName || ''} ${transferSelectedCustomer.lastName || ''}`.trim() || 'C').charAt(0).toUpperCase()}
                                            </div>
                                            <div>
                                                <div className="text-sm font-bold text-slate-800">
                                                    {`${transferSelectedCustomer.firstName || ''} ${transferSelectedCustomer.lastName || ''}`.trim() || transferSelectedCustomer.name || 'Unknown'}
                                                </div>
                                                <div className="text-[11px] text-slate-500">
                                                    {transferSelectedCustomer.email || transferSelectedCustomer.mobile || transferSelectedCustomer.phone || '—'}
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setTransferSelectedCustomer(null)}
                                                className="ml-auto text-slate-400 hover:text-rose-500 transition-colors"
                                                title="Remove selection"
                                            >
                                                <XCircle size={16} />
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Footer Actions */}
                        <div className="px-4 py-3 mt-2 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
                            <button
                                type="button"
                                className="px-4 py-2 text-xs font-semibold text-slate-600 border border-slate-300 rounded-lg hover:bg-white transition-colors"
                                onClick={() => setIsTransferModalOpen(false)}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className={`px-5 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-2 ${
                                    !transferSelectedCustomer || isTicketed || transferConfirming
                                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                        : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm shadow-indigo-200'
                                }`}
                                disabled={!transferSelectedCustomer || isTicketed || transferConfirming}
                                onClick={handleTransferConfirm}
                            >
                                {transferConfirming ? (
                                    <><RefreshCw size={13} className="animate-spin" /> Transferring...</>
                                ) : (
                                    <><Share2 size={13} /> Confirm Transfer</>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <div className={`container mx-auto pb-28 pt-2 max-w-none animate-in fade-in slide-in-from-bottom-8 duration-700 relative z-10`}>
                {pnrStatus === 'Issued' && (
                    <div className="fixed inset-0 flex items-center justify-center pointer-events-none z-0 overflow-hidden opacity-[0.03]">
                        <div className="text-[20vw] font-black text-[#0f766e] -rotate-45 whitespace-nowrap">
                            ISSUED - TICKETED
                        </div>
                    </div>
                )}
                {/* Sticky Navbar Wrapper - scroll-aware */}
                <div
                    className={`sticky top-[var(--header-height)] z-40 -mx-6 transition-all duration-300 no-print ${
                        isScrolled
                            ? 'bg-white/98 backdrop-blur-xl shadow-[0_4px_24px_-4px_rgba(15,23,42,0.18)] border-b-2 border-[var(--primary)] px-6 pt-1.5'
                            : 'bg-white/95 backdrop-blur-md border-b border-slate-200 px-6 pt-3 rounded-b-2xl shadow-sm'
                    }`}
                    style={{ scrollbarWidth: 'none' }}
                >
                    {/* Single Navbar Row — back icon integrated into PNR block */}
                    <div className="flex items-center justify-between gap-2 min-w-0 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
                        {/* Left Side: Back + PNR, Customer, Contact */}
                        <div className="flex items-center gap-2 md:gap-3 flex-nowrap min-w-0">

                            {/* Back icon + PNR block — grouped together */}
                            <div className="flex items-center gap-1.5">
                                {/* Back arrow icon button */}
                                <button
                                    onClick={onHome}
                                    title="Back to Search"
                                    className={`flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-[var(--primary)] hover:border-[var(--primary)] hover:bg-[var(--primary-light)] transition-all duration-200 flex-shrink-0 ${
                                        isScrolled ? 'w-6 h-6' : 'w-7 h-7'
                                    }`}
                                >
                                    <ArrowLeft size={isScrolled ? 12 : 14} />
                                </button>

                                {/* PNR icon + text */}
                                <div className={`rounded-xl bg-red-50 text-red-500 flex items-center justify-center flex-shrink-0 transition-all duration-300 ${
                                    isScrolled ? 'w-7 h-7' : 'w-8 h-8'
                                }`}>
                                    <svg width={isScrolled ? 13 : 15} height={isScrolled ? 13 : 15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/></svg>
                                </div>
                                <div className="flex flex-col min-w-0">
                                    <span className="text-[9px] text-slate-400 font-semibold uppercase tracking-wider leading-none">PNR</span>
                                    <span className={`font-bold text-slate-800 transition-all duration-300 ${ isScrolled ? 'text-xs' : 'text-sm' }`}>{pnrRef}</span>
                                </div>
                            </div>

                            <div className="w-px h-6 bg-slate-200 hidden sm:block flex-shrink-0"></div>

                            {/* View Details & Status */}
                            <div className="flex items-center gap-2 flex-shrink-0">
                                <button
                                    onClick={() => setIsCustomerDetailsModalOpen(true)}
                                    className={`flex items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition-all duration-300 ${ isScrolled ? 'w-7 h-7' : 'w-8 h-8' }`}
                                    title="View Customer Details"
                                >
                                    <Eye size={isScrolled ? 13 : 15} />
                                </button>

                                <span className={`flex items-center rounded-xl font-black uppercase tracking-widest gap-1.5 shadow-sm transition-all duration-300 ${
                                    isScrolled ? 'px-2.5 h-7 text-[9px]' : 'px-3 h-8 text-[10px]'
                                } ${
                                    isRefunded ? 'bg-rose-600 text-white' : (displayStatus === 'Issued' || displayStatus === 'TICKETED' ? 'bg-[var(--primary)] text-white' : 'bg-emerald-50 text-emerald-700')
                                }`}>
                                    {(displayStatus === 'Issued' || displayStatus === 'TICKETED') && <CheckSquare size={isScrolled ? 10 : 12} />}
                                    {displayStatus}
                                </span>

                                {pnrData?.parentPnr && (
                                    <button
                                        onClick={() => onViewPNR?.({ pnr: pnrData.parentPnr })}
                                        className="hidden lg:flex items-center gap-1.5 rounded-xl border border-blue-100 bg-blue-50 px-2.5 h-7 text-[10px] font-semibold text-blue-700 hover:bg-blue-100"
                                    >
                                        <Link size={11} />Parent: {pnrData.parentPnr}
                                    </button>
                                )}
                                {childPnrs.length > 0 && (
                                    <div className="hidden lg:flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 h-7 text-[10px] font-semibold text-slate-700">
                                        <Users size={11} className="text-slate-400" />
                                        {childPnrs.length === 1 ? (
                                            <button onClick={() => onViewPNR?.(childPnrs[0])} className="text-blue-600 hover:text-blue-700 font-semibold">
                                                Child: {childPnrs[0].pnr}
                                            </button>
                                        ) : (
                                            <>
                                                <span className="text-[9px] uppercase tracking-widest text-slate-400">Children</span>
                                                <select className="h-5 border-none bg-transparent text-[10px] text-slate-700 cursor-pointer focus:outline-none" defaultValue="" onChange={(e) => { const s = childPnrs.find((c) => c.pnr === e.target.value); if (s) onViewPNR?.(s); }}>
                                                    <option value="" disabled>Select</option>
                                                    {childPnrs.map((child) => <option key={child.pnr} value={child.pnr}>{child.pnr}</option>)}
                                                </select>
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Right Side: Actions */}
                        <div className="flex items-center gap-1 flex-shrink-0">
                            <button className={`flex items-center gap-1 rounded-xl border border-slate-200 text-slate-700 font-bold bg-white hover:bg-slate-50 transition-all duration-300 ${ isScrolled ? 'px-2 h-7 text-[10px]' : 'px-2.5 h-8 text-xs' }`}>
                                <span className="text-slate-400">৳</span> BDT <ChevronDown size={11} className="text-slate-400" />
                            </button>

                            <button
                                onClick={() => setIsSplitModalOpen(true)}
                                className={`flex items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800 transition-all duration-300 bg-white ${ isScrolled ? 'w-7 h-7' : 'w-8 h-8' }`}
                                title="Split PNR"
                            >
                                <svg width={isScrolled ? 13 : 15} height={isScrolled ? 13 : 15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="6" x2="6" y1="3" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/></svg>
                            </button>

                            <div className="relative">
                                <button
                                    onClick={() => setIsPrintDropdownOpen((p) => !p)}
                                    className={`flex items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800 transition-all duration-300 bg-white ${ isScrolled ? 'w-7 h-7' : 'w-8 h-8' }`}
                                    title="Print"
                                >
                                    <Printer size={isScrolled ? 13 : 15} />
                                </button>
                                {isPrintDropdownOpen && (
                                    <div className="absolute right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-50 py-1 min-w-[160px]">
                                        {[
                                            { label: 'Summary', handler: handlePrint },
                                            { label: 'Memo', handler: handlePrintMemo },
                                            ...(isTicketed ? [
                                                { label: 'Ticket', handler: handlePrintTicket },
                                                { label: 'ETKT (BSP)', handler: handlePrintEtkt },
                                            ] : []),
                                            ...(isRefunded ? [
                                                { label: 'Refund Receipt', handler: handlePrintRefund },
                                            ] : []),
                                        ].map(({ label, handler }) => (
                                            <button
                                                key={label}
                                                onClick={() => { handler(); setIsPrintDropdownOpen(false); }}
                                                className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                                            >
                                                <Printer size={12} className="text-slate-400" />
                                                {label}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <button
                                onClick={openTimeLimitModal}
                                className={`flex items-center justify-center rounded-xl border transition-all duration-300 ${ isScrolled ? 'w-7 h-7' : 'w-8 h-8' } ${ isAnyTimeLimitExpired ? 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100' : 'border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-emerald-100' }`}
                                title={isAnyTimeLimitExpired ? 'Time Limit — Expired' : 'Time Limit — Valid'}
                            >
                                <Clock size={isScrolled ? 13 : 15} />
                            </button>

                            <div className="relative group">
                                <button
                                    type="button"
                                    className={`flex items-center justify-center rounded-xl border transition-all duration-300 ${ isScrolled ? 'w-7 h-7' : 'w-8 h-8' } ${ hasPaymentDue ? 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100' : 'border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-emerald-100' }`}
                                    aria-label={hasPaymentDue ? 'Payment Due' : 'Payment Settled'}
                                >
                                    <DollarSign size={isScrolled ? 13 : 15} />
                                </button>
                                <PaymentDueTooltip items={paymentDueItems} total={totalPaymentDue} formatMoney={formatMoney} />
                            </div>

                            <button
                                onClick={() => setIsHistoryModalOpen(true)}
                                className={`flex items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800 transition-all duration-300 bg-white ${ isScrolled ? 'w-7 h-7' : 'w-8 h-8' }`}
                                title="View Booking History"
                            >
                                <Clock size={isScrolled ? 13 : 15} />
                            </button>

                            {/* Add Ticket — always available so a new itinerary can be added to this PNR
                                (fresh booking, after a cancellation, or a repeat trip for the same PNR). */}
                            <button
                                onClick={() => onAddTicket?.(pnrData)}
                                className={`flex items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition-all duration-300 ${ isScrolled ? 'w-7 h-7' : 'w-8 h-8' }`}
                                title="Add Ticket — add a new itinerary to this PNR"
                            >
                                <Plus size={isScrolled ? 13 : 15} />
                            </button>

                            <button
                                onClick={() => setIsUploadDocumentsModalOpen(true)}
                                className={`relative flex items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800 transition-all duration-300 bg-white ${ isScrolled ? 'w-7 h-7' : 'w-8 h-8' }`}
                                title="Upload Documents"
                            >
                                <Upload size={isScrolled ? 13 : 15} />
                                {documents.length > 0 && (
                                    <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-indigo-600 text-white text-[9px] font-bold flex items-center justify-center">
                                        {documents.length}
                                    </span>
                                )}
                            </button>

                            {/* CASE 1: Active reroute with flight selected — queued as a cart item, paid via
                                the Cart & Services hub's checkout instead of a separate reissue step. */}
                            {rerouteContext && flightSelectionData ? (
                                <div className="flex items-center gap-2">
                                    {reissueFareSummary && (
                                        <div className="flex flex-col items-end">
                                            <div className="text-[9px] uppercase font-bold text-slate-400">Reroute Added to Cart</div>
                                            <div className="text-xs font-black text-amber-600">{reissueFareSummary.currency} {reissueFareSummary.totalPayable.toLocaleString()}{reissueFareSummary.indicative ? ' *' : ''}</div>
                                        </div>
                                    )}
                                    <span className="flex items-center gap-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 font-bold uppercase tracking-wider whitespace-nowrap px-3 h-8 text-xs">
                                        <ShoppingCart size={13} /> In Cart
                                    </span>
                                </div>
                            ) : (
                                /* CASE 2: Modify (only while an issued itinerary exists) + Refund (issued OR
                                   cancelled — the retained balance can still be paid back) + Issue (only
                                   before anything's issued) + Cancel Ticket/Booking (label follows status). */
                                <div className="flex items-center gap-1">
                                    {previousBalanceCredit > 0 && (
                                        <span className={`font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full whitespace-nowrap ${ isScrolled ? 'px-2 h-7 text-[10px] flex items-center' : 'px-2.5 h-8 text-xs flex items-center' }`}>
                                            Balance: {formatMoney(previousBalanceCredit)}
                                        </span>
                                    )}
                                    {isTicketed && (
                                        <button
                                            onClick={() => {
                                                const firstUnflown = segments.find(s => !isSegmentFlown(s));
                                                const firstUnflownIdx = segments.findIndex(s => !isSegmentFlown(s));
                                                if (firstUnflown) handleRerouteClick(firstUnflown, firstUnflownIdx);
                                            }}
                                            className={`flex items-center gap-1 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm shadow-indigo-200 font-bold uppercase tracking-wider transition-all duration-300 whitespace-nowrap ${ isScrolled ? 'px-2.5 h-7 text-[10px]' : 'px-3 h-8 text-xs' }`}
                                            title="Modify flight — search and select a new flight"
                                        >
                                            <Edit3 size={isScrolled ? 12 : 13} /> Modify
                                        </button>
                                    )}
                                    {(isTicketed || isCancelled) && !isRefunded && (
                                        <button
                                            onClick={() => setIsRefundModalOpen(true)}
                                            className={`flex items-center gap-1 rounded-xl bg-rose-600 text-white hover:bg-rose-700 shadow-sm shadow-rose-200 font-bold uppercase tracking-wider transition-all duration-300 whitespace-nowrap ${ isScrolled ? 'px-2.5 h-7 text-[10px]' : 'px-3 h-8 text-xs' }`}
                                        >
                                            REFUND <ArrowRight size={isScrolled ? 12 : 14} />
                                        </button>
                                    )}
                                    {!isRefunded && (
                                        <button
                                            onClick={handleCancelBookingOrTicket}
                                            className={`flex items-center gap-1 rounded-xl border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 font-bold uppercase tracking-wider transition-all duration-300 whitespace-nowrap ${ isScrolled ? 'px-2.5 h-7 text-[10px]' : 'px-3 h-8 text-xs' }`}
                                            title={isTicketed ? "Cancel this ticket's itinerary — the PNR stays, ready for Add Ticket later" : 'Cancel this booking'}
                                        >
                                            {isTicketed ? 'Cancel Ticket' : 'Cancel Booking'}
                                        </button>
                                    )}
                                </div>
                            )}

                            <button
                                onClick={() => {
                                    setTransferSearchQuery('');
                                    setTransferSearchResults([]);
                                    setTransferSelectedCustomer(null);
                                    setIsTransferModalOpen(true);
                                }}
                                disabled={isTicketed}
                                title={isTicketed ? 'Cannot transfer an issued PNR' : 'Transfer booking to another customer'}
                                className={`flex items-center gap-1 rounded-xl font-bold uppercase tracking-wider transition-all duration-300 whitespace-nowrap ${ isScrolled ? 'px-2.5 h-7 text-[10px]' : 'px-3 h-8 text-xs' } ${ isTicketed ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm shadow-indigo-200' }`}
                            >
                                <Share2 size={isScrolled ? 12 : 14} /> Transfer
                            </button>

                            <div className="relative">
                                <button
                                    onClick={() => setIsActionMenuOpen((prev) => !prev)}
                                    className={`flex items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800 transition-all duration-300 bg-white ${ isScrolled ? 'w-7 h-7' : 'w-8 h-8' }`}
                                    aria-label="Open actions"
                                >
                                    <MoreHorizontal size={isScrolled ? 13 : 15} />
                                </button>
                                {isActionMenuOpen && (
                                    <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 bg-white shadow-lg z-50 overflow-hidden">
                                                <button className="w-full px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => { setIsActionMenuOpen(false); onAddTicket?.(pnrData); }}>
                                                    <Plus size={14} /> Add Ticket
                                                </button>
                                                <button className="w-full px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => { setIsActionMenuOpen(false); scrollToSsrSection(); }}>
                                                    <Settings size={14} /> Ancillaries
                                                </button>
                                                <button
                                                    className={`w-full px-3 py-2 text-xs font-semibold flex items-center gap-2 transition-colors ${
                                                        isTicketed
                                                            ? 'text-slate-400 cursor-not-allowed bg-slate-50'
                                                            : 'text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
                                                    }`}
                                                    disabled={isTicketed}
                                                    title={isTicketed ? 'Cannot transfer an issued PNR' : 'Transfer booking to another customer'}
                                                    onClick={() => {
                                                        if (isTicketed) return;
                                                        setIsActionMenuOpen(false);
                                                        setTransferSearchQuery('');
                                                        setTransferSearchResults([]);
                                                        setTransferSelectedCustomer(null);
                                                        setIsTransferModalOpen(true);
                                                    }}
                                                >
                                                    <Share2 size={14} /> Transfer Booking
                                                    {isTicketed && <span className="ml-auto text-[10px] bg-slate-200 text-slate-500 rounded px-1.5 py-0.5">Issued</span>}
                                                </button>
                                                <button className="w-full px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => { navigator.clipboard.writeText(window.location.href); setIsActionMenuOpen(false); alert('Link copied!'); }}>
                                                    <Link size={14} /> Copy Link
                                                </button>
                                                <button className="w-full px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => { setIsActionMenuOpen(false); setIsHistoryModalOpen(true); }}>
                                                    <Clock size={14} /> Booking History
                                                </button>
                                                <button className="w-full px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => { setIsActionMenuOpen(false); window.location.reload(); }}>
                                                    <RefreshCw size={14} /> Refresh
                                                </button>
                                                <div className="h-px bg-slate-100" />
                                                <button className="w-full px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => { setIsActionMenuOpen(false); handleAction('CRM Tracking'); }}>
                                                    <CheckSquare size={14} /> CRM Tracking
                                                </button>
                                                <button className="w-full px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => { setIsActionMenuOpen(false); handleAction('Travel Policies'); }}>
                                                    <FileText size={14} /> Travel Policies
                                                </button>
                                                <button className="w-full px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => { setIsActionMenuOpen(false); handleAction('PNR Documents'); }}>
                                                    <Download size={14} /> PNR Documents
                                                </button>
                                                <button className="w-full px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => { setIsActionMenuOpen(false); handleAction('Cash'); }}>
                                                    <Download size={14} /> Cash
                                                </button>
                                                <button className="w-full px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => { setIsActionMenuOpen(false); handleAction('Online Payments'); }}>
                                                    <CreditCard size={14} /> Online Payments
                                                </button>
                                                <button className="w-full px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => { setIsActionMenuOpen(false); handleAction('Refund Ancillary'); }}>
                                                    <RefreshCw size={14} /> Refund Ancillary
                                                </button>
                                                <button className="w-full px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" onClick={() => { setIsActionMenuOpen(false); handleAction('Manual Pricing'); }}>
                                                    <Edit3 size={14} /> Manual Pricing
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                        </div> {/* Close Navbar Row */}

                    {/* Top Tabs — merged into the sticky wrapper so it stays static with the PNR bar while scrolling */}
                    <div className="-mx-6 px-6 py-1.5 bg-[#eef2f7] border-t border-slate-300">
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex flex-wrap gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                                {[
                                  { id: 'customer', label: 'Passenger(s)' },
                                  { id: 'itinerary', label: 'Itinerary' },
                                  { id: 'fares', label: 'Fare & Taxes' },
                                  { id: 'contacts', label: 'Contacts' },
                                  { id: 'ssr', label: 'SSR' },
                                  { id: 'ancillary', label: 'Ancillaries' },
                                    { id: 'osi', label: 'OSI' },
                                  { id: 'timeLimit', label: 'Time Limit' },
                                  { id: 'remarks', label: 'Remarks', badge: remarks.length },
                                  { id: 'et', label: 'ET' },
                                  { id: 'emd', label: 'EMD' },
                              ].map((tab) => {
                                const isActive = activePanel === tab.id || (tab.id === 'et' && activePanel === 'eticket');
                                return (
                                    <button
                                        key={tab.id}
                                        onClick={() => handleTopTabClick(tab.id)}
                                        className={`h-8 px-3 inline-flex items-center justify-center rounded-full border transition-colors whitespace-nowrap ${isActive ? 'bg-white text-slate-900 border-slate-200 shadow-sm' : 'bg-slate-100 text-slate-500 border-slate-100 hover:text-slate-700 hover:bg-white'}`}
                                    >
                                        {tab.label}
                                        {typeof tab.badge === 'number' && tab.badge > 0 && (
                                            <span className="ml-1 text-[9px] font-bold bg-slate-200 text-slate-700 px-1 py-0.5 rounded-full leading-none">
                                                {tab.badge}
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                            </div>
                            <div className="flex items-center gap-0.5">
                                <div className="relative">
                                    <button
                                        onClick={() => setIsPrintDropdownOpen((p) => !p)}
                                        className="h-9 px-2.5 inline-flex items-center gap-1 rounded-xl bg-[var(--primary)] text-white hover:bg-[var(--primary-dark)] shadow-sm text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap"
                                        aria-label="Print"
                                    >
                                        <Printer size={14} />
                                        Print
                                        <ChevronDown size={12} />
                                    </button>
                                    {isPrintDropdownOpen && (
                                        <div className="absolute right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-50 py-1 min-w-[170px]">
                                            {[
                                                { label: 'Summary', icon: FileText, handler: handlePrint },
                                                { label: 'Memo', icon: FileText, handler: handlePrintMemo },
                                                ...(isTicketed ? [
                                                    { label: 'Ticket', icon: Printer, handler: handlePrintTicket },
                                                    { label: 'ETKT (BSP Format)', icon: FileText, handler: handlePrintEtkt },
                                                ] : []),
                                                ...(isRefunded ? [
                                                    { label: 'Refund Receipt', icon: FileText, handler: handlePrintRefund },
                                                ] : []),
                                            ].map(({ label, icon: Icon, handler }) => (
                                                <button
                                                    key={label}
                                                    onClick={() => { handler(); setIsPrintDropdownOpen(false); }}
                                                    className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                                                >
                                                    <Icon size={13} className="text-slate-400" />
                                                    {label}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <button
                                    onClick={openTimeLimitModal}
                                    className={`h-9 px-2.5 inline-flex flex-shrink-0 items-center gap-0.5 rounded-xl shadow-sm text-[10px] font-semibold uppercase tracking-normal border transition-colors whitespace-nowrap ${ isAnyTimeLimitExpired ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100' : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100' }`}
                                    aria-label="Time Limit"
                                    title={isAnyTimeLimitExpired ? 'Time Limit — Expired' : 'Time Limit — Valid'}
                                >
                                    <Clock size={13} className="flex-shrink-0" />
                                    Time Limit
                                </button>
                                <div className="relative group">
                                    <button
                                        type="button"
                                        className={`h-9 px-2.5 inline-flex flex-shrink-0 items-center gap-0.5 rounded-xl shadow-sm text-[10px] font-semibold uppercase tracking-normal border transition-colors whitespace-nowrap ${ hasPaymentDue ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100' : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100' }`}
                                        aria-label={hasPaymentDue ? 'Payment Due' : 'Payment Settled'}
                                    >
                                        <DollarSign size={13} className="flex-shrink-0" />
                                        {hasPaymentDue ? 'Payment Due' : 'Payment Settled'}
                                    </button>
                                    <PaymentDueTooltip items={paymentDueItems} total={totalPaymentDue} formatMoney={formatMoney} />
                                </div>
                                <button
                                    onClick={areAllSectionsExpanded ? collapseAllSections : expandAllSections}
                                    className="w-9 h-9 flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shadow-sm"
                                    aria-label={areAllSectionsExpanded ? 'Collapse All Sections' : 'Expand All Sections'}
                                    title={areAllSectionsExpanded ? 'Collapse All' : 'Expand All'}
                                >
                                    {areAllSectionsExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                </button>
                            </div>
                        </div>
                    </div>
                    </div> {/* Close Sticky Navbar Wrapper */}

                    {/* Main Content Card */}
                    <div className={`bg-white rounded-2xl shadow-[0_20px_40px_-30px_rgba(15,23,42,0.35)] overflow-hidden border-t-4 transition-all duration-500 relative z-10 ${pnrStatus === 'Issued' ? 'border-t-blue-600' : 'border-t-transparent border-slate-100 border'}`}>
                        {pnrStatus === 'Issued' && (
                            <div className="bg-[#147a8c] px-6 py-2 flex items-center gap-3 text-white overflow-hidden relative">
                                <div className="absolute top-0 right-0 h-full w-64 bg-white/10 -skew-x-[45deg] translate-x-32" />
                                <CheckSquare size={16} className="animate-bounce" />
                                <span className="text-xs font-black uppercase tracking-[0.2em]">Transaction Complete - E-Ticket Issued Successfully</span>
                            </div>
                        )}

                    <div className="h-1.5" />

                    {/* Cart banner — the actual cart (view/remove/add items, reshop, checkout) now
                        lives on the standalone Cart page; this is just a way in. */}
                    <div ref={cartHubRef} className="mx-6 mt-4 mb-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                            <ShoppingCart size={16} className="text-[#147a8c]" />
                            <span className="text-sm font-bold text-slate-800">Cart</span>
                            {cartItems.length > 0 && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#147a8c] text-white">{cartItems.length} item(s) pending</span>
                            )}
                            {cartItems.length > 0 && pendingBookingId ? (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500" title="Assigned to this pending checkout — becomes the Order ID once payment is confirmed">
                                    Booking ID: {pendingBookingId}
                                </span>
                            ) : pnrData?.bookingId ? (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500" title="Order ID of the last confirmed checkout for this PNR">
                                    Last Order: {pnrData.bookingId}
                                </span>
                            ) : null}
                        </div>
                        <button
                            onClick={() => onOpenCart?.({ pnr: pnrData?.pnr })}
                            className="flex items-center gap-1.5 text-xs font-semibold text-white bg-[#147a8c] rounded-lg px-3 py-1.5 hover:bg-[#0f6a79]"
                        >
                            Manage Cart <ArrowRight size={12} />
                        </button>
                    </div>

                    {/* Passenger Details */}
                    <div ref={customerSectionRef}>
                        <SectionBlock
                            title="Passenger(s)"
                        tone="customers"
                            badge={passengersState.length}
                            open={sectionOpen.customers}
                            onToggle={() => toggleSection('customers')}
                            alt={0}
                            actions={(
                                <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                                    {isInternational ? (
                                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-semibold">Passport &amp; Visa Required (International)</span>
                                    ) : (
                                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold">API Optional (Domestic)</span>
                                    )}
                                    <ActionButton icon={CheckSquare} label="Save Changes" size="sm" tone="outline" onClick={handleSavePassengers} disabled={isTicketed} />
                                </div>
                            )}
                        >
                            {passengersState.length > 0 ? (
                                <div className="border rounded-lg overflow-visible">
                                    <table className="w-full text-sm text-left">
                                        <thead className="bg-slate-50 text-slate-500 font-medium text-xs uppercase border-b">
                                            <tr>
                                                <th className="px-1.5 py-1 w-9">
                                                    <input type="checkbox" className="w-4 h-4" />
                                                </th>
                                                <th className="px-1.5 py-1">Pax ID</th>
                                                <th className="px-1.5 py-1">Type</th>
                                                <th className="px-1.5 py-1">Title</th>
                                                <th className="px-1.5 py-1">First Name</th>
                                                <th className="px-1.5 py-1">Last Name</th>
                                                <th className="px-1.5 py-1">Date of Birth</th>
                                                <th className="px-1.5 py-1">Frequent Flyer</th>
                                                <th className="px-1.5 py-1">Linked Adult</th>
                                                <th className="px-1.5 py-1">API</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {passengersState.map((p, idx) => (
                                                <tr key={p.paxId || `${p.firstName}-${p.lastName}-${idx}`} className="hover:bg-slate-50">
                                                    <td className="px-1.5 py-1">
                                                        <input type="checkbox" className="w-4 h-4" />
                                                    </td>
                                                    <td className="px-1.5 py-1">
                                                        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px] font-semibold">
                                                            {p.paxId || `PAX${idx + 1}`}
                                                        </span>
                                                    </td>
                                                    <td className="px-1.5 py-1">
                                                    <select
                                                        value={p.type || 'Adult'}
                                                        onChange={(e) => handlePassengerChange(idx, 'type', e.target.value)}
                                                        disabled={isTicketed}
                                                        className="h-6 border rounded px-1 text-[11px] bg-white"
                                                    >
                                                            <option>Adult</option>
                                                            <option>Child</option>
                                                            <option>Infant</option>
                                                        </select>
                                                    </td>
                                                    <td className="px-1.5 py-1">
                                                    <select
                                                        value={p.title || 'MR'}
                                                        onChange={(e) => handlePassengerChange(idx, 'title', e.target.value)}
                                                        disabled={isTicketed}
                                                        className="h-6 border rounded px-1 text-[11px] bg-white"
                                                    >
                                                            <option>MR</option>
                                                            <option>MRS</option>
                                                            <option>MS</option>
                                                            <option>MISS</option>
                                                            <option>MASTER</option>
                                                        </select>
                                                    </td>
                                                    <td className="px-1.5 py-1">
                                                    <input
                                                        value={p.firstName || ''}
                                                        onChange={(e) => handlePassengerChange(idx, 'firstName', e.target.value)}
                                                        disabled={isTicketed}
                                                        className="h-6 w-full border rounded px-1 text-[11px]"
                                                    />
                                                    </td>
                                                    <td className="px-1.5 py-1">
                                                    <input
                                                        value={p.lastName || ''}
                                                        onChange={(e) => handlePassengerChange(idx, 'lastName', e.target.value)}
                                                        disabled={isTicketed}
                                                        className="h-6 w-full border rounded px-1 text-[11px]"
                                                    />
                                                    </td>
                                                    <td className="px-1.5 py-1">
                                                    <input
                                                        type="date"
                                                        value={p.dob || ''}
                                                        onChange={(e) => handlePassengerChange(idx, 'dob', e.target.value)}
                                                        disabled={isTicketed}
                                                        className="h-6 w-full border rounded px-1 text-[11px]"
                                                    />
                                                    </td>
                                                    <td className="px-1.5 py-1">
                                                    <input
                                                        value={p.ffp || ''}
                                                        onChange={(e) => handlePassengerChange(idx, 'ffp', e.target.value)}
                                                        disabled={isTicketed}
                                                        placeholder="FFP"
                                                        className="h-6 w-full border rounded px-1 text-[11px]"
                                                    />
                                                    </td>
                                                    <td className="px-1.5 py-1">
                                                        {String(p?.type || '').toLowerCase().startsWith('infant') ? (
                                                            <select
                                                                value={Number.isFinite(p?.linkedAdultIndex) ? String(p.linkedAdultIndex) : ''}
                                                                onChange={(e) => handlePassengerChange(idx, 'linkedAdultIndex', e.target.value === '' ? null : Number(e.target.value))}
                                                                disabled={isTicketed}
                                                                title="Change which adult this infant is linked to"
                                                                className="h-6 w-full border rounded px-1 text-[11px] bg-white"
                                                            >
                                                                <option value="">Select Adult</option>
                                                                {adultPassengerOptions.map((adult) => (
                                                                    <option key={`adult-link-${idx}-${adult.idx}`} value={adult.idx}>
                                                                        {adult.label}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        ) : (
                                                            <span className="text-[11px] text-slate-400">-</span>
                                                        )}
                                                    </td>
                                                    <td className="px-1.5 py-1">
                                                        <div className="flex items-center gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleOpenApiForm(idx)}
                                                                disabled={isTicketed}
                                                                className={`text-[11px] font-semibold ${isTicketed ? 'text-slate-400 cursor-not-allowed' : isInternational && !isPassengerApiComplete(p) ? 'text-rose-600 hover:text-rose-700' : 'text-blue-600 hover:text-blue-700'}`}
                                                            >
                                                                {isInternational ? (isPassengerApiComplete(p) ? 'Complete' : 'Missing') : 'Optional'}
                                                            </button>
                                                            {hasApiInfo(p) && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleOpenApiForm(idx)}
                                                                    className="text-slate-500 hover:text-slate-800"
                                                                    title="View API details"
                                                                >
                                                                    <Eye size={14} />
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="text-sm text-slate-500">No passengers recorded.</div>
                            )}
                        </SectionBlock>
                    </div>
                    {/* Segment Details */}
                    <div ref={itinerarySectionRef}>
                        <SectionBlock
                            title="Itinerary"
                            tone="itinerary"
                            badge={segments.length}
                            open={sectionOpen.itinerary}
                            onToggle={() => toggleSection('itinerary')}
                            alt={1}
                        >
                            {segments.length > 0 ? (
                                <div className="border rounded-lg overflow-hidden">
                                    <table className="w-full text-sm text-left">
                                        <thead className="bg-slate-50 text-slate-500 font-medium text-xs uppercase border-b">
                                            <tr>
                                                <th className="px-1.5 py-1 w-10">
                                                    <input type="checkbox" className="w-4 h-4" />
                                                </th>
                                                <th className="px-1.5 py-1">Seq No</th>
                                                <th className="px-1.5 py-1">Flight Details</th>
                                                <th className="px-1.5 py-1">Aircraft</th>
                                                <th className="px-1.5 py-1">Cabin Class</th>
                                                <th className="px-1.5 py-1">From - To</th>
                                                <th className="px-1.5 py-1">Departure (Local)</th>
                                                <th className="px-1.5 py-1">Arrival (Local)</th>
                                                <th className="px-1.5 py-1">Status</th>
                                                <th className="px-1.5 py-1 text-right"></th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {segments.map((seg, idx) => {
                                                const segmentTime = idx === 1 ? '17:00' : formatSegmentTime(seg.time);
                                                const arrivalTime = formatSegmentTime(seg.arrivalTime || seg.arrival || deriveArrivalTime(segmentTime));
                                                const segmentKey = getSegmentKey(seg, idx);
                                                const detailOpen = Boolean(openItineraryPassengers[segmentKey]);
                                                const bookingLevelStatus =
                                                    isTicketed || /confirmed/i.test(String(displayStatus || ''))
                                                        ? 'HK'
                                                        : itinerarySegmentStatus;
                                                const defaultSegmentStatus = normalizeSegmentStatus(seg.status, bookingLevelStatus);
                                                const flown = isSegmentFlown(seg);
                                                return (
                                                <React.Fragment key={`${segmentKey}-${idx}`}>
                                                <tr className="hover:bg-slate-50">
                                                    <td className="px-1.5 py-1">
                                                        <input type="checkbox" className="w-4 h-4" />
                                                    </td>
                                                    <td className="px-1.5 py-1 text-slate-600">{idx + 1}</td>
                                                    <td className="px-1.5 py-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => setOpenItineraryPassengers((prev) => ({ ...prev, [segmentKey]: !detailOpen }))}
                                                            className="inline-flex items-center gap-0.5 hover:opacity-80"
                                                            title={detailOpen ? 'Hide passenger segment status' : 'Show passenger segment status'}
                                                        >
                                                            <span className="inline-flex items-center justify-center" aria-hidden="true">
                                                                <svg viewBox="0 0 64 32" className="w-4 h-2.5">
                                                                    <defs>
                                                                        <linearGradient id="itnWingBlue" x1="0%" y1="60%" x2="100%" y2="20%">
                                                                            <stop offset="0%" stopColor="#0b3e9b" />
                                                                            <stop offset="55%" stopColor="#1795de" />
                                                                            <stop offset="100%" stopColor="#0a3189" />
                                                                        </linearGradient>
                                                                    </defs>
                                                                    <path d="M2 27 C15 13, 34 6, 62 10 C54 16, 35 24, 2 27 Z" fill="url(#itnWingBlue)" />
                                                                    <path d="M5 25 C15 18, 25 13, 41 11.8 C35 16.4, 24 21.2, 8 24.2 Z" fill="#ffffff" />
                                                                    <path d="M5.6 24 C14.5 18, 23.5 13.6, 38 12.3 C31.5 16.8, 22.8 20.9, 9.6 23.5 Z" fill="#12a654" />
                                                                    <ellipse cx="9.2" cy="18.5" rx="4.5" ry="3.1" fill="#e31b23" />
                                                                    <circle cx="24.5" cy="12.6" r="0.8" fill="#ffffff" />
                                                                    <circle cx="30.8" cy="12.1" r="0.75" fill="#ffffff" />
                                                                    <circle cx="36.8" cy="11.8" r="0.75" fill="#ffffff" />
                                                                    <circle cx="42.6" cy="11.8" r="0.75" fill="#ffffff" />
                                                                    <circle cx="48.1" cy="12.3" r="0.75" fill="#ffffff" />
                                                                    <circle cx="28.4" cy="15.2" r="0.75" fill="#ffffff" />
                                                                    <circle cx="34.8" cy="15.1" r="0.75" fill="#ffffff" />
                                                                    <circle cx="40.9" cy="15.2" r="0.75" fill="#ffffff" />
                                                                    <circle cx="46.2" cy="15.8" r="0.75" fill="#ffffff" />
                                                                    <circle cx="32.2" cy="18.4" r="0.72" fill="#ffffff" />
                                                                    <circle cx="38.4" cy="18.5" r="0.72" fill="#ffffff" />
                                                                </svg>
                                                            </span>
                                                            <span className="text-sm font-bold text-blue-600">{seg.flightNumber || `BS0${idx + 1}0`}</span>
                                                            <ChevronDown size={12} className={`ml-1 text-slate-400 transition-transform ${detailOpen ? 'rotate-180' : ''}`} />
                                                        </button>
                                                    </td>
                                                    <td className="px-1.5 py-1 text-xs font-semibold text-slate-700 uppercase">{getItineraryAircraft(idx)}</td>
                                                    <td className="px-1.5 py-1 text-xs text-slate-500 uppercase">
                                                        {getItineraryCabinClass(seg, idx)}
                                                    </td>
                                                    <td className="px-1.5 py-1">
                                                        <div className="inline-flex items-center gap-1 text-xs font-semibold uppercase text-blue-600">
                                                            <span>{seg.route?.split('-')[0]?.trim() || '-'}</span>
                                                            <span className="text-slate-400">→</span>
                                                            <span>{seg.route?.split('-')[1]?.trim() || '-'}</span>
                                                        </div>
                                                    </td>
                                                    <td className="px-1.5 py-1 text-slate-600">
                                                        <div className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
                                                            <div className="text-sm font-semibold text-slate-700">{arrivalTime}</div>
                                                            <div className="text-[11px] text-blue-500">{formatDate(seg.date)}</div>
                                                        </div>
                                                    </td>
                                                    <td className="px-1.5 py-1 text-slate-600">
                                                        <div className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
                                                            <div className="text-sm font-semibold text-slate-700">{segmentTime}</div>
                                                            <div className="text-[11px] text-blue-500">{formatDate(seg.date)}</div>
                                                        </div>
                                                    </td>
                                                    <td className="px-1.5 py-1 text-xs font-semibold text-emerald-600">{defaultSegmentStatus}</td>
                                                    <td className="px-1.5 py-1 text-right">
                                                        <div className="flex items-center justify-end gap-2">
                                                            {/* PRE-ISSUE: Edit button (disabled when time limit expired) */}
                                                            {!flown && !isTicketed && (
                                                                <button
                                                                    onClick={() => !isTimeLimitExpired && handleRerouteClick(seg, idx)}
                                                                    disabled={isTimeLimitExpired}
                                                                    title={isTimeLimitExpired ? 'Time limit expired – cannot edit segment' : 'Edit segment'}
                                                                    className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                                                                        isTimeLimitExpired
                                                                            ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                                                            : 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                                                                    }`}
                                                                >
                                                                    <Edit3 size={12} /> Edit
                                                                </button>
                                                            )}
                                                            {/* POST-ISSUE: Modify button */}
                                                            {!flown && isTicketed && (
                                                                <button
                                                                    onClick={() => handleRerouteClick(seg, idx)}
                                                                    title="Modify segment (post-issue)"
                                                                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition-all"
                                                                >
                                                                    <Edit3 size={12} /> Modify
                                                                </button>
                                                            )}
                                                            <button className="text-xs text-slate-500 hover:text-slate-800">...</button>
                                                        </div>
                                                    </td>
                                                </tr>
                                                {detailOpen && (
                                                    <tr className="bg-slate-50/40">
                                                        <td className="px-1.5 py-1" />
                                                        <td className="px-1.5 py-1" />
                                                        <td colSpan="3" className="px-1.5 py-1">
                                                            <div className="rounded-md border border-slate-200 bg-white overflow-hidden max-w-[520px]">
                                                                <div className="px-2 py-1 text-[10px] font-semibold text-slate-600 border-b border-slate-200 bg-slate-50">
                                                                    Segment Pax Status
                                                                </div>
                                                                <div className="px-2 py-1">
                                                                    <div className="grid grid-cols-[80px_1fr_60px_70px] gap-2 text-[10px] uppercase text-slate-500 font-semibold border-b border-slate-100 pb-1 mb-1">
                                                                        <span>Type</span>
                                                                        <span>Name</span>
                                                                        <span>Seat</span>
                                                                        <span>Status</span>
                                                                    </div>
                                                                    {currentPassengers.length ? currentPassengers.map((p, pIdx) => {
                                                                        const paxName = `${p.title ? `${p.title} ` : ''}${p.firstName || ''} ${p.lastName || ''}`.trim() || `Passenger ${pIdx + 1}`;
                                                                        const paxType = p.type || '-';
                                                                        const paxStatus = getPassengerSegmentStatus(p, segmentKey, defaultSegmentStatus);
                                                                        const seat = getPassengerSeatBySegment(p, seg, segmentKey);
                                                                        return (
                                                                            <div key={`${segmentKey}-pax-${pIdx}`} className="grid grid-cols-[80px_1fr_60px_70px] gap-2 text-[11px] leading-4 py-0.5">
                                                                                <span className="text-slate-500">{paxType}</span>
                                                                                <span className="text-slate-700 truncate">{paxName}</span>
                                                                                <span className="text-slate-600">{flown ? (seat || '-') : '-'}</span>
                                                                                <span className="font-semibold text-slate-700">{String(paxStatus || '-').toUpperCase()}</span>
                                                                            </div>
                                                                        );
                                                                    }) : (
                                                                        <div className="text-[11px] text-slate-400">No passengers available.</div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td colSpan="5" className="px-1.5 py-1" />
                                                    </tr>
                                                )}
                                                </React.Fragment>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="text-sm text-slate-500">No segments recorded.</div>
                            )}
                        </SectionBlock>
                    </div>
                    {/* Fare & Taxes */}
                    <div ref={fareSectionRef}>
                        <SectionBlock
                            title="Fare & Taxes"
                            tone="fares"
                            open={sectionOpen.fares}
                            onToggle={() => toggleSection('fares')}
                            badge={fareBreakdownBySegment.size}
                            alt={0}
                        >
                            {segments.length > 0 ? (
                                <div className="space-y-3">
                                    {fareViewTabs.length > 1 && (
                                        <div className="flex flex-wrap items-center gap-2">
                                            {fareViewTabs.map((tab) => (
                                                <button
                                                    key={`fare-view-tab-${tab.id}`}
                                                    type="button"
                                                    onClick={() => setFareViewTab(tab.id)}
                                                    className={`px-3 py-1.5 rounded-full border text-[11px] font-semibold uppercase tracking-wide ${
                                                        activeFareViewTab === tab.id
                                                            ? 'bg-slate-900 text-white border-slate-900'
                                                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                                    }`}
                                                >
                                                    {tab.label}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                    {activeFareViewTab !== 'all' && segments.map((seg, idx) => {
                                        if (activeFareViewTab !== `seg-${idx}`) return null;
                                        const fareData = fareBreakdownBySegment.get(seg.id) || fareBreakdownBySegment.get(seg.route);
                                        const segmentFareTotal = (fareData?.passengers || []).reduce((sum, p) => sum + (Number(p.fare) || 0), 0);
                                        const segmentTaxTotal = (fareData?.passengers || []).reduce((sum, p) => sum + (Number(p.tax) || 0), 0);
                                        const segmentDiscountTotal = (fareData?.passengers || []).reduce((sum, p) => sum + (Number(p.discount ?? p.discountAmount ?? 0) || 0), 0);
                                        const segmentGrandTotal = segmentFareTotal + segmentTaxTotal - segmentDiscountTotal;
                                        return (
                                            <div key={`fare-block-${seg.route}-${idx}`} className="rounded-lg border border-slate-200 bg-white">
                                                <div className="flex items-center justify-between px-4 py-2 border-b border-slate-100">
                                                    <div className="text-xs font-semibold text-slate-600">
                                                        Segment {idx + 1} - {seg.route}
                                                    </div>
                                                    <div className="text-[10px] text-slate-400">{seg.date}</div>
                                                </div>
                                                {fareData?.passengers?.length ? (
                                                    <div className="overflow-x-auto">
                                                        <table className="w-full text-sm text-left">
                                                            <thead className="bg-slate-50 text-slate-500 font-medium text-xs uppercase border-b">
                                                                <tr>
                                                                    <th className="px-1.5 py-1">Type</th>
                                                                    <th className="px-1.5 py-1">Passenger</th>
                                                                    <th className="px-1.5 py-1">Fare Class</th>
                                                                    <th className="px-1.5 py-1">Promo Code</th>
                                                                    <th className="px-1.5 py-1">Fare</th>
                                                            <th className="px-1.5 py-1">Tax &amp; Surcharge</th>
                                                                    <th className="px-1.5 py-1">Discount</th>
                                                                    <th className="px-1.5 py-1">Commission (%)</th>
                                                                    <th className="px-1.5 py-1">Total</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody className="divide-y divide-gray-100">
                                                                {fareData.passengers.map((p, pIdx) => {
                                                                    const fare = Number(p.fare) || 0;
                                                                    const tax = Number(p.tax) || 0;
                                                                    const discount = Number(p.discount ?? p.discountAmount ?? 0) || 0;
                                                                    const commissionPercent = Number(p.commissionPercent ?? p.commissionPct ?? p.agencyCommissionPercent ?? 0) || 0;
                                                                    const commissionAmount = getCommissionAmount(p);
                                                                    const total = fare + tax - discount;
                                                                    const promoCode = String(p.promoCode || p.promo || p.code || promoCodeFromPnr || 'null').trim() || 'null';
                                                                    const passengerKey = `${seg.id || seg.route || idx}-${pIdx}`;
                                                                    const breakdown = splitTax(p.tax);
                                                                    return (
                                                                        <React.Fragment key={`fare-row-${idx}-${pIdx}`}>
                                                                            <tr>
                                                                                <td className="px-1.5 py-1 text-slate-500">{p.type || '-'}</td>
                                                                                <td className="px-1.5 py-1 text-slate-700">
                                                                                    {p.name || p.passengerName || `Passenger ${pIdx + 1}`}
                                                                                </td>
                                                                                <td className="px-1.5 py-1 text-slate-500">{getRbdSymbol(seg)}</td>
                                                                                <td className="px-1.5 py-1 text-slate-700">{promoCode}</td>
                                                                                <td className="px-1.5 py-1 text-slate-700">{formatMoney(p.fare)}</td>
                                                                                <td className="px-1.5 py-1 text-slate-700">
                                                                                    <div className="flex items-center gap-2">
                                                                                        <span>{formatMoney(p.tax)}</span>
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => setTaxPassengerOpen((prev) => ({
                                                                                                ...prev,
                                                                                                [passengerKey]: !prev[passengerKey],
                                                                                            }))}
                                                                                            className="text-[10px] font-semibold text-blue-600 hover:text-blue-700"
                                                                                        >
                                                                                            {taxPassengerOpen[passengerKey] ? 'Hide' : 'Show'}
                                                                                        </button>
                                                                                    </div>
                                                                                </td>
                                                                                <td className="px-1.5 py-1 text-slate-700">{formatMoney(discount)}</td>
                                                                                <td className="px-1.5 py-1 text-slate-700">
                                                                                    {formatMoney(commissionAmount)} ({commissionPercent}%)
                                                                                </td>
                                                                                <td className="px-1.5 py-1 text-slate-700 font-semibold">{formatMoney(total)}</td>
                                                                            </tr>
                                                                            {taxPassengerOpen[passengerKey] && (
                                                                                <tr className="bg-slate-50">
                                                                                    <td colSpan="9" className="px-3 py-3">
                                                                                        <div className="rounded-lg border border-slate-200 bg-white p-3">
                                                                                            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-2">
                                                                                                Tax &amp; Surcharge Breakdown — {p.name || p.passengerName || `Passenger ${pIdx + 1}`}
                                                                                            </div>
                                                                                            <div className="flex flex-wrap gap-x-8 gap-y-2">
                                                                                                {breakdown.map((item) => (
                                                                                                    <div key={`${passengerKey}-${item.label}`} className="flex items-baseline gap-2 text-xs whitespace-nowrap">
                                                                                                        <span className="text-slate-500">{item.label}</span>
                                                                                                        <span className="font-semibold text-slate-800 tabular-nums">{formatMoney(item.amount)}</span>
                                                                                                    </div>
                                                                                                ))}
                                                                                            </div>
                                                                                        </div>
                                                                                    </td>
                                                                                </tr>
                                                                            )}
                                                                        </React.Fragment>
                                                                    );
                                                                })}
                                                            </tbody>
                                                            <tfoot className="bg-slate-50 border-t border-slate-200">
                                                                <tr>
                                                                    <td colSpan="3" className="px-1.5 py-1">
                                                                    </td>
                                                                    <td className="px-1.5 py-1 text-xs font-bold uppercase tracking-wide text-slate-600">
                                                                        GRAND TOTAL
                                                                    </td>
                                                                    <td className="px-1.5 py-1 text-slate-800 font-semibold">
                                                                        {formatMoney(segmentFareTotal)}
                                                                    </td>
                                                                    <td className="px-1.5 py-1 text-slate-800 font-semibold">
                                                                        {formatMoney(segmentTaxTotal)}
                                                                    </td>
                                                                    <td className="px-1.5 py-1 text-slate-800 font-semibold">
                                                                        {formatMoney(segmentDiscountTotal)}
                                                                    </td>
                                                                    <td className="px-1.5 py-1 text-slate-800 font-semibold">
                                                                        {formatMoney((fareData?.passengers || []).reduce((sum, p) => sum + getCommissionAmount(p), 0))}
                                                                    </td>
                                                                    <td className="px-1.5 py-1 text-slate-900 font-bold">
                                                                        {formatMoney(segmentGrandTotal)}
                                                                    </td>
                                                                </tr>
                                                            </tfoot>
                                                        </table>
                                                    </div>
                                                ) : (
                                                    <div className="px-1.5 py-1 text-xs text-slate-400">No fare/tax data recorded for this segment.</div>
                                                )}
                                            </div>
                                        );
                                    })}
                                    {segments.length > 1 && activeFareViewTab === 'all' && (
                                        <div className="rounded-lg border border-slate-300 bg-white">
                                            <div className="flex items-center justify-between px-4 py-2 border-b border-slate-100 bg-slate-50">
                                                <div className="text-xs font-semibold text-slate-700 uppercase tracking-wide">
                                                    All Segments Total
                                                </div>
                                                <div className="text-[10px] text-slate-400">Merged Breakdown</div>
                                            </div>
                                            {mergedFareTable.rows.length ? (
                                                <div className="overflow-x-auto">
                                                    <table className="w-full text-sm text-left">
                                                        <thead className="bg-slate-50 text-slate-500 font-medium text-xs uppercase border-b">
                                                            <tr>
                                                                <th className="px-1.5 py-1">Type</th>
                                                                <th className="px-1.5 py-1">Passenger</th>
                                                                <th className="px-1.5 py-1">Fare Class</th>
                                                                <th className="px-1.5 py-1">Promo Code</th>
                                                                <th className="px-1.5 py-1">Fare</th>
                                                    <th className="px-1.5 py-1">Tax &amp; Surcharge</th>
                                                                <th className="px-1.5 py-1">Discount</th>
                                                                <th className="px-1.5 py-1">Commission (%)</th>
                                                                <th className="px-1.5 py-1">Total</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-gray-100">
                                                            {mergedFareTable.rows.map((row, mergedIdx) => {
                                                                const mergedKey = `merged-${row.key}-${mergedIdx}`;
                                                                const breakdown = splitTax(row.tax);
                                                                return (
                                                                    <React.Fragment key={mergedKey}>
                                                                        <tr>
                                                                            <td className="px-1.5 py-1 text-slate-500">{row.type}</td>
                                                                            <td className="px-1.5 py-1 text-slate-700">{row.name}</td>
                                                                            <td className="px-1.5 py-1 text-slate-500">{row.fareClass}</td>
                                                                            <td className="px-1.5 py-1 text-slate-700">{row.promoCode}</td>
                                                                            <td className="px-1.5 py-1 text-slate-700">{formatMoney(row.fare)}</td>
                                                                            <td className="px-1.5 py-1 text-slate-700">
                                                                                <div className="flex items-center gap-2">
                                                                                    <span>{formatMoney(row.tax)}</span>
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() => setTaxPassengerOpen((prev) => ({
                                                                                            ...prev,
                                                                                            [mergedKey]: !prev[mergedKey],
                                                                                        }))}
                                                                                        className="text-[10px] font-semibold text-blue-600 hover:text-blue-700"
                                                                                    >
                                                                                        {taxPassengerOpen[mergedKey] ? 'Hide' : 'Show'}
                                                                                    </button>
                                                                                </div>
                                                                            </td>
                                                                            <td className="px-1.5 py-1 text-slate-700">{formatMoney(row.discount)}</td>
                                                                            <td className="px-1.5 py-1 text-slate-700">
                                                                                {formatMoney(row.commission)} ({row.commissionPercentLabel}%)
                                                                            </td>
                                                                            <td className="px-1.5 py-1 text-slate-700 font-semibold">{formatMoney(row.total)}</td>
                                                                        </tr>
                                                                        {taxPassengerOpen[mergedKey] && (
                                                                            <tr className="bg-slate-50">
                                                                                <td colSpan="9" className="px-3 py-3">
                                                                                    <div className="rounded-lg border border-slate-200 bg-white p-3">
                                                                                        <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-2">
                                                                                            Tax &amp; Surcharge Breakdown — {row.name}
                                                                                        </div>
                                                                                        <div className="flex flex-wrap gap-x-8 gap-y-2">
                                                                                            {breakdown.map((item) => (
                                                                                                <div key={`${mergedKey}-${item.label}`} className="flex items-baseline gap-2 text-xs whitespace-nowrap">
                                                                                                    <span className="text-slate-500">{item.label}</span>
                                                                                                    <span className="font-semibold text-slate-800 tabular-nums">{formatMoney(item.amount)}</span>
                                                                                                </div>
                                                                                            ))}
                                                                                        </div>
                                                                                    </div>
                                                                                </td>
                                                                            </tr>
                                                                        )}
                                                                    </React.Fragment>
                                                                );
                                                            })}
                                                        </tbody>
                                                        <tfoot className="bg-slate-50 border-t border-slate-200">
                                                            <tr>
                                                                <td colSpan="3" className="px-1.5 py-1">
                                                                </td>
                                                                <td className="px-1.5 py-1 text-xs font-bold uppercase tracking-wide text-slate-600">
                                                                    GRAND TOTAL
                                                                </td>
                                                                <td className="px-1.5 py-1 text-slate-800 font-semibold">
                                                                    {formatMoney(mergedFareTable.totals.fare)}
                                                                </td>
                                                                <td className="px-1.5 py-1 text-slate-800 font-semibold">
                                                                    {formatMoney(mergedFareTable.totals.tax)}
                                                                </td>
                                                                <td className="px-1.5 py-1 text-slate-800 font-semibold">
                                                                    {formatMoney(mergedFareTable.totals.discount)}
                                                                </td>
                                                                <td className="px-1.5 py-1 text-slate-800 font-semibold">
                                                                    {formatMoney(mergedFareTable.totals.commission)}
                                                                </td>
                                                                <td className="px-1.5 py-1 text-slate-900 font-bold">
                                                                    {formatMoney(mergedFareTable.totals.total)}
                                                                </td>
                                                            </tr>
                                                        </tfoot>
                                                    </table>
                                                </div>
                                            ) : (
                                                <div className="px-1.5 py-1 text-xs text-slate-400">No merged fare/tax data available.</div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="text-sm text-slate-500">No segments recorded.</div>
                            )}
                        </SectionBlock>
                    </div>
                    <div ref={timeLimitSectionRef}>
                    <SectionBlock
                        title="Time Limit"
                        tone="timeLimit"
                        badge={timeLimits.length}
                        open={sectionOpen.timeLimit}
                        onToggle={() => toggleSection('timeLimit')}
                        alt={1}
                        actions={(
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-amber-700 bg-amber-100 px-2 py-1 rounded-full">TK TL</span>
                                {isTimeLimitExpired && (
                                    <span className="text-xs font-semibold text-rose-700 bg-rose-100 px-2 py-1 rounded-full">Expired</span>
                                )}
                            </div>
                        )}
                    >
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                            <div>
                                <label className="text-xs font-semibold text-slate-600 mb-1 block">City</label>
                                <input
                                    type="text"
                                    value={newTimeLimit.city}
                                    onChange={(e) => setNewTimeLimit((prev) => ({ ...prev, city: e.target.value }))}
                                    className="w-full h-6 border rounded px-1.5 text-[11px] bg-white"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-600 mb-1 block">Date/Time</label>
                                <input
                                    type="datetime-local"
                                    value={newTimeLimit.dateTime}
                                    onChange={(e) => setNewTimeLimit((prev) => ({ ...prev, dateTime: e.target.value }))}
                                    className="w-full h-6 border rounded px-1.5 text-[11px] bg-white"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-600 mb-1 block">Remarks</label>
                                <input
                                    type="text"
                                    value={newTimeLimit.remarks}
                                    onChange={(e) => setNewTimeLimit((prev) => ({ ...prev, remarks: e.target.value }))}
                                    className="w-full h-6 border rounded px-1.5 text-[11px] bg-white"
                                />
                            </div>
                            <div className="flex items-end">
                                <ActionButton
                                    icon={Plus}
                                    label="Add"
                                    onClick={() => {
                                        if (!newTimeLimit.dateTime) return;
                                        setTimeLimits((prev) => {
                                            const next = [
                                            ...prev,
                                            { id: `tl-${Date.now()}`, ...newTimeLimit },
                                            ];
                                            handleSaveSection({ timeLimits: next }, {
                                                type: 'TIME_LIMIT_ADDED',
                                                action: 'Time Limit Added',
                                                description: `Time limit added for ${newTimeLimit.city} at ${new Date(newTimeLimit.dateTime).toLocaleString()}`,
                                                details: {
                                                    'City': newTimeLimit.city,
                                                    'Date Time': new Date(newTimeLimit.dateTime).toLocaleString(),
                                                    'Remarks': newTimeLimit.remarks || '-'
                                                }
                                            });
                                            return next;
                                        });
                                        setNewTimeLimit((prev) => ({ ...prev, dateTime: '', remarks: '' }));
                                    }}
                                />
                            </div>
                        </div>
                        <TimeLimitZones dateTime={newTimeLimit.dateTime} city={newTimeLimit.city} className="mt-1.5" />

                        <div className="mt-4">
                            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Existing Time Limits</div>
                            <div className="space-y-2">
                                {timeLimits.map((item) => (
                                    <div key={item.id} className="flex flex-wrap items-start gap-3 rounded-lg border border-amber-100 bg-white px-3 py-2 text-sm">
                                        <div className="flex flex-col gap-0.5">
                                            <div className="flex flex-wrap items-center gap-3">
                                                <span className="font-semibold text-slate-700">{item.city}</span>
                                                <span className="text-slate-500">- {new Date(item.dateTime).toLocaleString()}</span>
                                                {item.remarks && <span className="text-slate-500">- {item.remarks}</span>}
                                            </div>
                                            <TimeLimitZones dateTime={item.dateTime} city={item.city} />
                                        </div>
                                        <button
                                            onClick={() => setTimeLimits((prev) => {
                                                const next = prev.filter((tl) => tl.id !== item.id);
                                                handleSaveSection({ timeLimits: next }, {
                                                    type: 'TIME_LIMIT_REMOVED',
                                                    action: 'Time Limit Removed',
                                                    description: `Time limit removed for ${item.city} at ${new Date(item.dateTime).toLocaleString()}`,
                                                    details: {
                                                        'City': item.city,
                                                        'Date Time': new Date(item.dateTime).toLocaleString(),
                                                        'Remarks': item.remarks || '-'
                                                    }
                                                });
                                                return next;
                                            })}
                                            className="ml-auto text-xs text-rose-600 hover:text-rose-700"
                                        >
                                            Delete
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>

                    </SectionBlock>
                    </div>

                    <div ref={remarksSectionRef}>
                    <SectionBlock
                        title="Remarks"
                        tone="remarks"
                        badge={remarks.length}
                        open={sectionOpen.remarks}
                        onToggle={() => toggleSection('remarks')}
                        alt={0}
                    >
                        <div className="mb-3">
                            <label className="text-xs font-semibold text-slate-600 mb-1 block">Remark</label>
                            <div className="flex flex-wrap items-center gap-2">
                                <input
                                    type="text"
                                    value={remarkInput}
                                    onChange={(e) => setRemarkInput(e.target.value)}
                                    placeholder="Enter remark"
                                    className="flex-1 min-w-[220px] h-6 border rounded px-1.5 text-[11px] bg-white"
                                />
                                <ActionButton
                                    icon={Plus}
                                    label="Add Remark"
                                    tone="outline"
                                    onClick={() => {
                                        if (!remarkInput.trim()) return;
                                        setRemarks((prev) => {
                                            const next = [...prev, remarkInput.trim()];
                                            handleSaveSection({ remarks: next }, {
                                                type: 'REMARK_ADDED',
                                                action: 'Remark Added',
                                                description: `Remark added: ${remarkInput.trim()}`,
                                                details: {
                                                    'Remark': remarkInput.trim()
                                                }
                                            });
                                            return next;
                                        });
                                        setRemarkInput('');
                                    }}
                                />
                            </div>
                        </div>
                        <div className="space-y-2 text-sm text-slate-700">
                            {remarks.map((item, idx) => (
                                <div key={`remark-${idx}`} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2">
                                    <span>{item}</span>
                                    <button
                                        onClick={() => setRemarks((prev) => {
                                            const removed = prev[idx];
                                            const next = prev.filter((_, i) => i !== idx);
                                            handleSaveSection({ remarks: next }, {
                                                type: 'REMARK_REMOVED',
                                                action: 'Remark Removed',
                                                description: `Remark removed: ${removed}`,
                                                details: { 'Remark': removed }
                                            });
                                            return next;
                                        })}
                                        className="text-xs text-rose-600 hover:text-rose-700"
                                    >
                                        Remove
                                    </button>
                                </div>
                            ))}
                        </div>
                    </SectionBlock>
                    </div>

                    <div ref={eticketSectionRef}>
                    <SectionBlock
                        title="ETicket"
                        tone="eticket"
                        badge="ET"
                        open={sectionOpen.eticket}
                        onToggle={() => toggleSection('eticket')}
                        alt={1}
                    >
                        <div className="mt-4 overflow-x-auto">
                            <table className="w-full text-xs border border-slate-200 rounded-lg overflow-hidden">
                                <thead className="bg-slate-50 text-slate-600 uppercase">
                                    <tr>
                                        <th className="px-1.5 py-1 text-left w-8">No</th>
                                        <th className="px-1.5 py-1 text-left w-14">Type</th>
                                        <th className="px-1.5 py-1 text-left">Name</th>
                                        <th className="px-1.5 py-1 text-left">Ticket No</th>
                                        <th className="px-1.5 py-1 text-left">Route</th>
                                        <th className="px-1.5 py-1 text-left">Date</th>
                                        <th className="px-1.5 py-1 text-left">Status</th>
                                        <th className="px-1.5 py-1 text-left">Miles/Points</th>
                                        <th className="px-1.5 py-1 text-left">Quote Amt</th>
                                        <th className="px-1.5 py-1 text-left w-12">Info</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {ticketRows.length ? ticketRows.map((row) => (
                                        <tr key={`eticket-row-${row.idx}`} className="border-t border-slate-100">
                                            <td className="px-1.5 py-1">{row.idx}</td>
                                            <td className="px-1.5 py-1 font-semibold">{row.type}</td>
                                            <td className="px-1.5 py-1 font-semibold text-slate-700">{row.name}</td>
                                            <td className="px-1.5 py-1">{row.ticketNo}</td>
                                            <td className="px-1.5 py-1">{row.sector}</td>
                                            <td className="px-1.5 py-1">{row.issuedOn}</td>
                                            <td className="px-1.5 py-1">{row.status}</td>
                                            <td className="px-1.5 py-1">-</td>
                                            <td className="px-1.5 py-1">
                                                {pnrData?.totalAmount ? `${currencyCode} ${pnrData.totalAmount}` : '-'}
                                            </td>
                                            <td className="px-1.5 py-1 text-slate-400">•••</td>
                                        </tr>
                                    )) : (
                                        <tr>
                                            <td colSpan={10} className="px-3 py-6 text-center text-slate-400">
                                                No e-ticket data yet.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </SectionBlock>
                    </div>


                    <div ref={emdSectionRef}>
                    <SectionBlock
                        title="EMD"
                        tone="emd"
                        badge={emdRecords.length}
                        open={sectionOpen.emd}
                        onToggle={() => toggleSection('emd')}
                        alt={1}
                    >
                        {emdRecords.length === 0 ? (
                            <div className="text-sm text-slate-500">No EMD records yet. EMDs are generated after ancillary payment.</div>
                        ) : (
                            <div className="border rounded overflow-hidden">
                                <table className="w-full text-xs text-left">
                                    <thead className="bg-slate-50 text-slate-500 font-medium text-xs uppercase border-b">
                                        <tr>
                                            <th className="px-1 py-0.5">Type</th>
                                            <th className="px-1 py-0.5">Passenger</th>
                                            <th className="px-1 py-0.5">Segment</th>
                                            <th className="px-1 py-0.5">EMD Code</th>
                                            <th className="px-1 py-0.5">Amount</th>
                                            <th className="px-1 py-0.5">FOP</th>
                                            <th className="px-1 py-0.5">Transaction ID</th>
                                            <th className="px-1 py-0.5">Status</th>
                                            <th className="px-1 py-0.5 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {emdRecords.map((emd) => (
                                            <tr key={emd.id}>
                                                <td className="px-1 py-0.5 text-slate-600">{emd.type || 'Ancillary'}</td>
                                                <td className="px-1 py-0.5 text-slate-600">{emd.passenger}</td>
                                                <td className="px-1 py-0.5 text-slate-600">{emd.segment || '-'}</td>
                                                <td className="px-1 py-0.5 font-medium text-slate-800">{emd.code}</td>
                                                <td className="px-1 py-0.5 text-slate-600">{formatMoney(emd.amount)}</td>
                                                <td className="px-1 py-0.5 text-slate-600">{emd.paymentMethod}</td>
                                                <td className="px-1 py-0.5 text-slate-600">{emd.transactionId || '-'}</td>
                                                <td className={`px-1 py-0.5 text-xs font-semibold ${emd.status === 'VOID' ? 'text-rose-600' : 'text-emerald-600'}`}>{emd.status}</td>
                                                <td className="px-1 py-0.5 text-right">
                                                    <button
                                                        onClick={() => {
                                                            if (emd.status === 'VOID') return;
                                                            const next = emdRecords.map((item) => item.id === emd.id ? { ...item, status: 'VOID' } : item);
                                                            setEmdRecords(next);
                                                            handleSaveSection({ emdRecords: next }, {
                                                                type: 'EMD_VOIDED',
                                                                action: 'EMD Voided',
                                                                description: `EMD ${emd.code} voided for ${emd.passenger}`,
                                                                details: {
                                                                    'EMD Code': emd.code,
                                                                    'Passenger': emd.passenger,
                                                                    'Amount': emd.amount
                                                                }
                                                            });
                                                        }}
                                                        className={`text-xs ${emd.status === 'VOID' ? 'text-slate-400' : 'text-rose-600 hover:text-rose-700'}`}
                                                    >
                                                        Void
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </SectionBlock>
                    </div>

                    {/* Contacts */}
                    <div ref={contactsSectionRef}>
                        <SectionBlock
                            title="Contacts"
                        tone="contacts"
                            badge={0}
                            open={sectionOpen.contacts}
                            onToggle={() => toggleSection('contacts')}
                            alt={0}
                        >
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 mb-2">
                                <button
                                    type="button"
                                    onClick={() => setContactTab('passenger')}
                                    className={`px-2 py-1 rounded-full border ${contactTab === 'passenger' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-200 text-slate-600'}`}
                                >
                                    Passenger
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setContactTab('agent')}
                                    className={`px-2 py-1 rounded-full border ${contactTab === 'agent' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-200 text-slate-600'}`}
                                >
                                    Agent
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setContactTab('emergency')}
                                    className={`px-2 py-1 rounded-full border ${contactTab === 'emergency' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-200 text-slate-600'}`}
                                >
                                    Emergency
                                </button>
                                <span className="ml-2 text-[10px] uppercase tracking-wide text-slate-500">
                                    {contactTab === 'passenger' ? 'Passenger Contacts' : contactTab === 'agent' ? 'Agent Contacts' : 'Emergency Contacts'}
                                </span>
                            </div>

                            <div className="rounded-lg border border-slate-200 bg-white mb-3">
                                <div className="flex items-center justify-between px-2 py-1 border-b border-slate-100">
                                    <div className="text-[10px] font-semibold text-slate-600 uppercase tracking-wide">Contact Details</div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => addContactRow(contactTab)}
                                            className="px-2 py-0.5 rounded border border-slate-200 text-[10px] font-semibold text-slate-600 bg-white hover:bg-slate-50"
                                        >
                                            + Add
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const primaryPassenger = passengersForContact[contactRows[0]?.passengerIndex ?? 0];
                                                const passengerName = primaryPassenger
                                                    ? `${primaryPassenger.title ? `${primaryPassenger.title} ` : ''}${primaryPassenger.firstName || ''} ${primaryPassenger.lastName || ''}`.trim()
                                                    : customerName;
                                                const nextPassengerContact = {
                                                    ...passengerContactForm,
                                                    name: passengerContactForm.name || passengerName || customerName,
                                                    phone: primaryContact.mobile,
                                                    email: primaryContact.email,
                                                };
                                                setPassengerContactForm(nextPassengerContact);
                                                handleSaveSection({
                                                    contactDetails: {
                                                        refused: contactRefused,
                                                        passengerContacts: contactRows,
                                                        agentContacts: agentContactRows,
                                                        emergencyContacts: emergencyContactRows,
                                                    },
                                                    contactInfo: {
                                                        name: nextPassengerContact.name,
                                                        mobile: nextPassengerContact.phone,
                                                        email: nextPassengerContact.email,
                                                    },
                                                    passengerContact: nextPassengerContact,
                                                });
                                            }}
                                            className="px-2 py-0.5 rounded border border-slate-200 text-[10px] font-semibold text-slate-700 bg-white hover:bg-slate-50"
                                        >
                                            Save
                                        </button>
                                    </div>
                                </div>

                                <div className="overflow-x-auto">
                                    <table className="w-full text-xs text-left">
                                        <thead className="bg-slate-50 text-slate-500 font-medium text-xs uppercase border-b">
                                            <tr>
                                                <th className="px-1 py-0.5">{contactTab === 'passenger' ? 'Linked Passenger' : 'Contact Name'}</th>
                                                <th className="px-1 py-0.5">Email</th>
                                                <th className="px-1 py-0.5">Phone</th>
                                                <th className="px-1 py-0.5">Mobile</th>
                                                <th className="px-1 py-0.5">Code</th>
                                                <th className="px-1 py-0.5 text-center">Comm</th>
                                                <th className="px-1 py-0.5 text-right">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {activeContactRows.length ? activeContactRows.map((row) => (
                                                <tr key={row.id}>
                                                    <td className="px-1 py-0.5">
                                                        {contactTab === 'passenger' ? (
                                                            <select
                                                                value={String(row.passengerIndex ?? 0)}
                                                                onChange={(e) => updateContactRow(contactTab, row.id, { passengerIndex: Number(e.target.value) })}
                                                                className="w-full h-6 border rounded px-1.5 text-[11px] bg-white"
                                                            >
                                                                {passengersForContact.length ? passengersForContact.map((p, idx) => {
                                                                    const name = `${p.title ? `${p.title} ` : ''}${p.firstName || ''} ${p.lastName || ''}`.trim() || `Passenger ${idx + 1}`;
                                                                    return (
                                                                        <option key={`contact-row-pax-${row.id}-${idx}`} value={idx}>
                                                                            {name}
                                                                        </option>
                                                                    );
                                                                }) : (
                                                                    <option value={0}>Passenger 1</option>
                                                                )}
                                                            </select>
                                                        ) : (
                                                            <input
                                                                type="text"
                                                                value={row.name || ''}
                                                                onChange={(e) => updateContactRow(contactTab, row.id, { name: e.target.value })}
                                                                className="w-full h-6 border rounded px-1.5 text-[11px] bg-white"
                                                            />
                                                        )}
                                                    </td>
                                                    <td className="px-1 py-0.5">
                                                        <input
                                                            type="email"
                                                            value={row.email}
                                                            onChange={(e) => updateContactRow(contactTab, row.id, { email: e.target.value })}
                                                            className="w-full h-6 border rounded px-1.5 text-[11px] bg-white"
                                                        />
                                                    </td>
                                                    <td className="px-1 py-0.5">
                                                        <input
                                                            type="text"
                                                            value={row.phone}
                                                            onChange={(e) => updateContactRow(contactTab, row.id, { phone: e.target.value })}
                                                            className="w-full h-6 border rounded px-1.5 text-[11px] bg-white"
                                                        />
                                                    </td>
                                                    <td className="px-1 py-0.5">
                                                        <input
                                                            type="text"
                                                            value={row.mobile}
                                                            onChange={(e) => updateContactRow(contactTab, row.id, { mobile: e.target.value })}
                                                            className="w-full h-6 border rounded px-1.5 text-[11px] bg-white"
                                                        />
                                                    </td>
                                                    <td className="px-1 py-0.5">
                                                        <input
                                                            type="text"
                                                            value={row.countryCode}
                                                            onChange={(e) => updateContactRow(contactTab, row.id, { countryCode: e.target.value })}
                                                            className="w-full h-6 border rounded px-1.5 text-[11px] bg-white"
                                                        />
                                                    </td>
                                                    <td className="px-1 py-0.5 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={!!row.communicate}
                                                            onChange={(e) => updateContactRow(contactTab, row.id, { communicate: e.target.checked })}
                                                            className="h-3.5 w-3.5"
                                                        />
                                                    </td>
                                                    <td className="px-1 py-0.5 text-right">
                                                        <button
                                                            type="button"
                                                            onClick={() => removeContactRow(contactTab, row.id)}
                                                            className="text-slate-400 hover:text-rose-600 text-xs"
                                                            aria-label="Remove contact"
                                                        >
                                                            ×
                                                        </button>
                                                    </td>
                                                </tr>
                                            )) : (
                                                <tr>
                                                    <td colSpan={7} className="px-1 py-1 text-xs text-slate-400">No contacts in this tab.</td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <label className="flex items-center gap-2 text-xs text-slate-600 mt-2">
                                <input
                                    type="checkbox"
                                    checked={contactRefused}
                                    onChange={(e) => setContactRefused(e.target.checked)}
                                />
                                Customer refused to provide contact and is aware they will not receive any communication.
                            </label>
                        </SectionBlock>
                    </div>
                    {/* SSRs */}
                    <div ref={ssrSectionRef}>
                    <SectionBlock
                        title="SSRs"
                        tone="ssr"
                        badge={ssrs.length}
                        open={sectionOpen.ssr}
                        onToggle={() => toggleSection('ssr')}
                        alt={1}
                        actions={(
                            <div className="flex items-center gap-2">
                                <HeaderIconButton
                                    icon={Plus}
                                    onClick={() => setIsSsrOpen((prev) => !prev)}
                                />
                            </div>
                        )}
                    >
                            {ancillaryRequests.filter((r) => r.status === 'PENDING' || r.status === 'ACCEPTED').length > 0 && (
                                <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50/40 p-2">
                                    <div className="text-[11px] font-bold text-amber-700 uppercase tracking-wider mb-2">
                                        Ancillary Request Queue
                                    </div>
                                    <div className="space-y-2">
                                        {ancillaryRequests
                                            .filter((r) => r.status === 'PENDING' || r.status === 'ACCEPTED')
                                            .map((req) => (
                                                <div key={req.id} className="rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="font-semibold text-slate-700">{req.type}</span>
                                                        <span className="text-slate-500">- {req.passenger}</span>
                                                        <span className="text-slate-500">- {formatMoney(req.amount)}</span>
                                                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${req.status === 'ACCEPTED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-100 text-amber-700 border-amber-200'}`}>
                                                            {req.status === 'ACCEPTED' ? 'Accepted — Awaiting Payment' : 'Pending'}
                                                        </span>
                                                        <span className="ml-auto text-[10px] text-slate-500">
                                                            Time limit: {req.deadline ? new Date(req.deadline).toLocaleString() : '-'}
                                                        </span>
                                                    </div>
                                                    {req.status === 'PENDING' && (
                                                        acceptingRequestId === req.id ? (
                                                            <div className="mt-2 flex flex-wrap items-end gap-2">
                                                                <div>
                                                                    <label className="text-[10px] font-semibold text-slate-600 mb-0.5 block">Payment Time Limit</label>
                                                                    <input
                                                                        type="datetime-local"
                                                                        value={acceptDeadlineDraft}
                                                                        onChange={(e) => setAcceptDeadlineDraft(e.target.value)}
                                                                        className="h-6 border rounded px-1.5 text-[11px] bg-white"
                                                                    />
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    onClick={handleAcceptAncillaryRequestConfirm}
                                                                    disabled={!acceptDeadlineDraft}
                                                                    className={`px-2 h-6 rounded text-[11px] font-semibold ${!acceptDeadlineDraft ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-emerald-600 text-white hover:bg-emerald-700'}`}
                                                                >
                                                                    Confirm Accept
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={handleAcceptAncillaryRequestCancel}
                                                                    className="px-2 h-6 rounded text-[11px] font-semibold bg-slate-100 text-slate-600 hover:bg-slate-200"
                                                                >
                                                                    Cancel
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <div className="mt-2 flex items-center gap-2">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleAcceptAncillaryRequestStart(req.id)}
                                                                    className="px-2 h-6 rounded text-[11px] font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
                                                                >
                                                                    Accept
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleRejectAncillaryRequest(req.id)}
                                                                    className="px-2 h-6 rounded text-[11px] font-semibold bg-rose-100 text-rose-700 hover:bg-rose-200"
                                                                >
                                                                    Reject
                                                                </button>
                                                            </div>
                                                        )
                                                    )}
                                                </div>
                                            ))}
                                    </div>
                                </div>
                            )}
                            {isSsrOpen && (
                                <div className="mb-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
                                    <div className="mb-2">
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">SSR Code</label>
                                        <SsrPicker
                                            groups={ssrCatalog.groups}
                                            codes={ssrCatalog.codes}
                                            loading={ssrCatalog.loading}
                                            error={ssrCatalog.error}
                                            pricingNote={ssrCatalog.pricingNote}
                                            value={ssrForm.code}
                                            onChange={(code) => setSsrForm((prev) => ({ ...prev, code }))}
                                        />
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                                        <div>
                                            <label className="text-xs font-semibold text-slate-600 mb-1 block">Segment</label>
                                            <select
                                                value={ssrForm.segment}
                                                onChange={(e) => setSsrForm((prev) => ({ ...prev, segment: e.target.value }))}
                                                className="w-full h-6 border rounded px-1.5 text-[11px] bg-white"
                                            >
                                                <option value="">All Segments</option>
                                                {segmentOptions.map((seg) => (
                                                    <option key={seg.id} value={seg.label}>{seg.label}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-xs font-semibold text-slate-600 mb-1 block">Passenger</label>
                                            <select
                                                value={ssrForm.passenger}
                                                onChange={(e) => setSsrForm((prev) => ({ ...prev, passenger: e.target.value }))}
                                                className="w-full h-6 border rounded px-1.5 text-[11px] bg-white"
                                            >
                                                <option value="">Select Passenger</option>
                                                {passengerOptions.map((p) => (
                                                    <option key={p.id} value={p.label}>{p.label}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-xs font-semibold text-slate-600 mb-1 block">Status</label>
                                            <select
                                                value={ssrForm.status}
                                                onChange={(e) => setSsrForm((prev) => ({ ...prev, status: e.target.value }))}
                                                className="w-full h-6 border rounded px-1.5 text-[11px] bg-white"
                                            >
                                                <option value="HK">HK</option>
                                                <option value="HN">HN</option>
                                                <option value="KK">KK</option>
                                                <option value="RR">RR</option>
                                            </select>
                                        </div>
                                        <div className="flex items-end">
                                            <ActionButton
                                                icon={Plus}
                                                label={editingSsrId ? 'Update SSR' : 'Add SSR'}
                                                onClick={handleSsrSubmit}
                                            />
                                        </div>
                                    </div>
                                    <div className="mt-2">
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Remarks</label>
                                        <input
                                            type="text"
                                            value={ssrForm.remarks}
                                            onChange={(e) => setSsrForm((prev) => ({ ...prev, remarks: e.target.value }))}
                                            className="w-full h-6 border rounded px-1.5 text-[11px] bg-white"
                                        />
                                    </div>
                                </div>
                            )}

                            {ssrs.length > 0 ? (
                                <div className="border rounded overflow-hidden">
                                    <table className="w-full text-xs text-left">
                                        <thead className="bg-slate-50 text-slate-500 font-medium text-xs uppercase border-b">
                                            <tr>
                                                <th className="px-1 py-0.5">Code</th>
                                                <th className="px-1 py-0.5">Passenger</th>
                                                <th className="px-1 py-0.5">Segment</th>
                                                <th className="px-1 py-0.5">Status</th>
                                                <th className="px-1 py-0.5">Remarks</th>
                                                <th className="px-1 py-0.5 text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {ssrs.map((item) => (
                                                <tr key={item.id}>
                                                    <td className="px-1 py-0.5 font-medium text-slate-800">{item.code}</td>
                                                    <td className="px-1 py-0.5 text-slate-600">{item.passenger}</td>
                                                    <td className="px-1 py-0.5 text-slate-600">{item.segment || 'All'}</td>
                                                    <td className="px-1 py-0.5 text-slate-600">{item.status}</td>
                                                    <td className="px-1 py-0.5 text-slate-600">{item.remarks || '-'}</td>
                                                    <td className="px-1 py-0.5 text-right">
                                                        <button
                                                            onClick={() => handleSsrEdit(item)}
                                                            className="text-xs text-slate-600 hover:text-slate-900 mr-3"
                                                        >
                                                            Edit
                                                        </button>
                                                        <button
                                                            onClick={() => handleSsrDelete(item.id)}
                                                            className="text-xs text-rose-600 hover:text-rose-700"
                                                        >
                                                            Delete
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="text-sm text-slate-500">No SSRs added.</div>
                            )}
                        </SectionBlock>
                    </div>
                    {/* Ancillaries */}
                    <div ref={ancillarySectionRef}>
                        <SectionBlock
                            title="Ancillaries"
                            badge={ancillaries.length}
                            open={sectionOpen.ancillary}
                            onToggle={() => toggleSection('ancillary')}
                            tone="ancillary"
                            alt={0}
                            actions={(
                                <div className="flex items-center gap-2">
                                    <HeaderIconButton
                                        icon={Plus}
                                        onClick={() => setIsAncillaryOpen((prev) => !prev)}
                                    />
                                </div>
                            )}
                        >
                            {isAncillaryOpen && (
                                <div className="mb-2 rounded-xl border border-slate-200 bg-white/70 p-2">
                                    <div className="mb-2">
                                        <AncillaryPicker
                                            categories={ancillaryCatalog.categories}
                                            loading={ancillaryCatalog.loading}
                                            error={ancillaryCatalog.error}
                                            value={ancillaryForm.product}
                                            onSelect={(product) => {
                                                const category = ancillaryCatalog.categories.find((c) => c.items.some((i) => i.id === product.id));
                                                setAncillaryForm((prev) => ({
                                                    ...prev,
                                                    product,
                                                    type: ANCILLARY_TYPE_OF_KIND[category?.kind] || category?.name || 'Ancillary',
                                                    unitPrice: product.price,
                                                    quantity: 1,
                                                }));
                                            }}
                                        />
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end">
                                        <div className="md:col-span-2">
                                            <label className="text-xs font-semibold text-slate-600 mb-1 block">Segment</label>
                                            <select
                                                value={ancillaryForm.segment}
                                                onChange={(e) => setAncillaryForm((prev) => ({ ...prev, segment: e.target.value }))}
                                                className="w-full h-6 border rounded px-1.5 text-[11px] bg-white"
                                            >
                                                <option value="">All Segments</option>
                                                {segmentOptions.map((seg) => (
                                                    <option key={seg.id} value={seg.label}>{seg.label}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="md:col-span-2">
                                            <label className="text-xs font-semibold text-slate-600 mb-1 flex items-center justify-between">
                                                <span>Passenger</span>
                                                {!editingAncillaryId && (
                                                    <span className="inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-slate-100 text-slate-700 text-[10px] font-semibold">
                                                        {selectedAncillaryPassengers.length}
                                                    </span>
                                                )}
                                            </label>
                                            {editingAncillaryId ? (
                                                <select
                                                    value={ancillaryForm.passenger}
                                                    onChange={(e) => setAncillaryForm((prev) => ({ ...prev, passenger: e.target.value }))}
                                                    className="w-full h-6 border rounded px-1.5 text-[11px] bg-white"
                                                >
                                                    <option value="">Select Passenger</option>
                                                    {passengerOptions.map((p) => (
                                                        <option key={p.id} value={p.label}>{p.label}</option>
                                                    ))}
                                                </select>
                                            ) : (
                                                <div>
                                                    <button
                                                        type="button"
                                                        onClick={() => setIsAncillaryPassengerModalOpen(true)}
                                                        className="w-full h-6 border rounded px-1.5 text-[11px] bg-white text-left flex items-center justify-between"
                                                    >
                                                        <span className="truncate">
                                                            {ancillarySelectAllPassengers
                                                                ? 'All Passengers'
                                                                : selectedAncillaryPassengers.length > 0
                                                                    ? `${selectedAncillaryPassengers.length} passenger(s) selected`
                                                                    : 'Select passenger(s)'}
                                                        </span>
                                                        <ChevronDown size={14} className="text-slate-400" />
                                                    </button>
                                                    {!ancillarySelectAllPassengers && selectedAncillaryPassengers.length > 0 && (
                                                        <div className="mt-2 flex flex-wrap gap-1.5">
                                                            {selectedAncillaryPassengers.map((label) => (
                                                                <span key={`selected-anc-${label}`} className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-semibold">
                                                                    {label}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                        <div className="md:col-span-1">
                                            <label className="text-xs font-semibold text-slate-600 mb-1 block">Qty</label>
                                            <input
                                                type="number"
                                                min="1"
                                                max={ancillaryMaxQty}
                                                value={isBaggageAncillary ? ancillaryForm.quantity : 1}
                                                disabled={!isBaggageAncillary}
                                                onChange={(e) => {
                                                    const raw = Number(e.target.value || 1);
                                                    const nextQty = Math.max(1, Math.min(raw, ancillaryMaxQty));
                                                    setAncillaryForm((prev) => ({ ...prev, quantity: nextQty }));
                                                }}
                                                className={`w-full h-6 border rounded px-1.5 text-[11px] ${isBaggageAncillary ? 'bg-white' : 'bg-slate-50 text-slate-500 cursor-not-allowed'}`}
                                            />
                                            {!editingAncillaryId && !isBaggageAncillary && (
                                                <div className="text-[10px] text-slate-500 mt-1">
                                                    Auto 1 per passenger
                                                </div>
                                            )}
                                        </div>
                                        <div className="md:col-span-2">
                                            <label className="text-xs font-semibold text-slate-600 mb-1 block">Ancillary</label>
                                            <div className="w-full h-6 border rounded px-1.5 text-[11px] bg-slate-50 text-slate-700 flex items-center justify-between gap-2" title={ancillaryForm.product?.description}>
                                                <span className="truncate">{ancillaryForm.product ? `${ancillaryForm.product.name} (${ancillaryForm.product.code})` : 'Choose above'}</span>
                                                {ancillaryForm.product && (
                                                    <span className="font-semibold whitespace-nowrap">{ancillaryForm.product.currency} {Number(ancillaryForm.product.price || 0).toLocaleString('en-US')}</span>
                                                )}
                                            </div>
                                        </div>
                                        <div className="md:col-span-4">
                                            <label className="text-xs font-semibold text-slate-600 mb-1 block">Remarks</label>
                                            <input
                                                type="text"
                                                value={ancillaryForm.remarks}
                                                onChange={(e) => setAncillaryForm((prev) => ({ ...prev, remarks: e.target.value }))}
                                                className="w-full h-6 border rounded px-1.5 text-[11px] bg-white"
                                            />
                                        </div>
                                        <div className="md:col-span-1 flex items-end">
                                            <ActionButton
                                                icon={Plus}
                                                label={editingAncillaryId ? 'Update' : 'Request'}
                                                onClick={handleAncillarySubmit}
                                            />
                                        </div>
                                    </div>
                                    <div className="mt-2 text-[11px] text-slate-500">
                                        {editingAncillaryId
                                            ? `Total: ${formatMoney((Number(ancillaryForm.unitPrice || 0) * (isBaggageAncillary ? Number(ancillaryForm.quantity || 1) : 1)) || 0)}`
                                            : `Total: ${formatMoney(((Number(ancillaryForm.unitPrice || 0) * (isBaggageAncillary ? Number(ancillaryForm.quantity || 1) : 1)) || 0) * selectedAncillaryPassengers.length)}`
                                        }
                                        {!editingAncillaryId && (
                                            <span className="ml-2">— submits a request; accept/reject it from the SSR section queue.</span>
                                        )}
                                    </div>
                                </div>
                            )}

                            {ancillaryRequests.filter((r) => (r.status === 'PENDING' || r.status === 'ACCEPTED') && !cartItems.some((c) => c.id === r.id)).length > 0 && (
                                <div className="mb-3 border rounded overflow-hidden">
                                    <div className="px-2 py-1 bg-amber-50 text-[11px] font-bold text-amber-700 uppercase tracking-wide border-b border-amber-100">
                                        Requested Ancillaries
                                    </div>
                                    <table className="w-full text-xs text-left">
                                        <thead className="bg-slate-50 text-slate-500 font-medium text-xs uppercase border-b">
                                            <tr>
                                                <th className="px-1 py-0.5">Type</th>
                                                <th className="px-1 py-0.5">Passenger</th>
                                                <th className="px-1 py-0.5">Amount</th>
                                                <th className="px-1 py-0.5">Status</th>
                                                <th className="px-1 py-0.5">Payment Time Limit</th>
                                                <th className="px-1 py-0.5 text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {ancillaryRequests
                                                .filter((r) => (r.status === 'PENDING' || r.status === 'ACCEPTED') && !cartItems.some((c) => c.id === r.id))
                                                .map((req) => (
                                                    <tr key={req.id}>
                                                        <td className="px-1 py-0.5 font-medium text-slate-800">{req.type}</td>
                                                        <td className="px-1 py-0.5 text-slate-600">{req.passenger}</td>
                                                        <td className="px-1 py-0.5 text-slate-600">{formatMoney(req.amount)}</td>
                                                        <td className="px-1 py-0.5">
                                                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${req.status === 'ACCEPTED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-100 text-amber-700 border-amber-200'}`}>
                                                                {req.status === 'ACCEPTED' ? 'Accepted' : 'Pending Acceptance'}
                                                            </span>
                                                        </td>
                                                        <td className="px-1 py-0.5 text-slate-600">{req.deadline ? new Date(req.deadline).toLocaleString() : '-'}</td>
                                                        <td className="px-1 py-0.5 text-right">
                                                            {req.status === 'ACCEPTED' ? (
                                                                <button
                                                                    onClick={() => handleAddToCart(req.id)}
                                                                    className="inline-flex items-center gap-1 text-xs text-[#147a8c] font-semibold hover:underline"
                                                                >
                                                                    <ShoppingCart size={12} /> Add to Cart
                                                                </button>
                                                            ) : (
                                                                <span className="text-[10px] text-slate-400">Awaiting SSR queue approval</span>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            {ancillaries.length > 0 ? (
                                <div className="border rounded overflow-hidden">
                                    <table className="w-full text-xs text-left">
                                        <thead className="bg-slate-50 text-slate-500 font-medium text-xs uppercase border-b">
                                            <tr>
                                                <th className="px-1 py-0.5">Type</th>
                                                <th className="px-1 py-0.5">Passenger</th>
                                                <th className="px-1 py-0.5">Seat</th>
                                                <th className="px-1 py-0.5">Segment</th>
                                                <th className="px-1 py-0.5">Qty</th>
                                                <th className="px-1 py-0.5">Amount</th>
                                                <th className="px-1 py-0.5">Payment</th>
                                                <th className="px-1 py-0.5">Remarks</th>
                                                <th className="px-1 py-0.5 text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {ancillaries.map((item) => (
                                                <tr key={item.id}>
                                                    <td className="px-1 py-0.5 font-medium text-slate-800">{item.type}</td>
                                                    <td className="px-1 py-0.5 text-slate-600">{item.passenger}</td>
                                                    <td className="px-1 py-0.5 text-slate-600">{item.seat || '-'}</td>
                                                    <td className="px-1 py-0.5 text-slate-600">{item.segment || 'All'}</td>
                                                    <td className="px-1 py-0.5 text-slate-600">{item.quantity}</td>
                                                    <td className="px-1 py-0.5 text-slate-600">{formatMoney(item.amount)}</td>
                                                    <td className="px-1 py-0.5 text-slate-600">{item.paymentMethod || '-'}</td>
                                                    <td className="px-1 py-0.5 text-slate-600">{item.remarks || '-'}</td>
                                                    <td className="px-1 py-0.5 text-right">
                                                        <button
                                                            onClick={() => handleAncillaryEdit(item)}
                                                            className="text-xs text-slate-600 hover:text-slate-900 mr-3"
                                                        >
                                                            Edit
                                                        </button>
                                                        <button
                                                            onClick={() => handleAncillaryDelete(item.id)}
                                                            className="text-xs text-rose-600 hover:text-rose-700"
                                                        >
                                                            Delete
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="text-sm text-slate-500">No ancillaries added.</div>
                            )}
                        </SectionBlock>
                    </div>                    {/* OSI */}
                    <div ref={osiSectionRef}>
                        <SectionBlock
                            title="OSI"
                        tone="osi"
                            badge={0}
                            open={sectionOpen.osi}
                            onToggle={() => toggleSection('osi')}
                            alt={1}
                        >
                            <div className="text-sm text-slate-500">No OSI recorded.</div>
                        </SectionBlock>
                    </div>
                    {/* Print Memo */}
                    <div className={`print-only print-memo px-6 pb-6 bg-white ${printView === 'memo' ? '' : 'hidden'}`}>
                        <div className="border-b-4 border-[#147a8c] pb-3 mb-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 rounded-full bg-[#147a8c] text-white font-black flex items-center justify-center">
                                        UB
                                    </div>
                                    <div>
                                        <div className="text-lg font-black text-red-600 tracking-wide">US-BANGLA</div>
                                        <div className="text-xs font-semibold text-slate-600 tracking-[0.3em]">AIRLINES</div>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="text-sm font-bold text-[#147a8c] uppercase">e-ticket</div>
                                    <div className="text-xs text-slate-500">Booking reference</div>
                                    <div className="text-xl font-black text-slate-900">{pnrRef}</div>
                                </div>
                            </div>
                        </div>

                        <div className="border border-slate-200 rounded overflow-hidden mb-4">
                            <table className="w-full text-[10px]">
                                <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider">
                                    <tr>
                                        <th className="px-2 py-2 text-left">Passenger Name</th>
                                        <th className="px-2 py-2 text-left">Ticket Number</th>
                                        <th className="px-2 py-2 text-left">SSR Code / Passenger Info</th>
                                        <th className="px-2 py-2 text-left">Pax. type</th>
                                        <th className="px-2 py-2 text-left">Contact</th>
                                        <th className="px-2 py-2 text-left">Passport Number</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-slate-700">
                                    {passengers.length > 0 ? passengers.map((p, idx) => (
                                        <tr key={`memo-pax-${idx}`}>
                                            <td className="px-2 py-2">{`${p.firstName || ''} ${p.lastName || ''}`.trim() || `Passenger ${idx + 1}`}</td>
                                            <td className="px-2 py-2">{memoTicketNumbers[idx] || memoTicketNumbers[0] || '-'}</td>
                                            <td className="px-2 py-2">{ssrs[idx]?.code || '-'}</td>
                                            <td className="px-2 py-2">{p.type || '-'}</td>
                                            <td className="px-2 py-2">{passengerContactForm.phone || contactInfo}</td>
                                            <td className="px-2 py-2">{p.passport || '-'}</td>
                                        </tr>
                                    )) : (
                                        <tr>
                                            <td className="px-2 py-2 text-slate-400" colSpan="6">No passenger data available.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="mb-4">
                            <div className="text-[11px] font-bold text-slate-800 mb-2">Travel Note:</div>
                            <ul className="text-[10px] text-slate-600 space-y-1">
                                <li>- Please check in at least 1-2 hours before departure.</li>
                                <li>- Valid travel documents are required for all passengers.</li>
                                <li>- Changes are subject to fare rules and penalties.</li>
                                <li>- This memo is not a boarding pass.</li>
                            </ul>
                        </div>

                        <div className="border border-slate-200 rounded overflow-hidden mb-4">
                            <div className="px-2 py-2 text-[11px] font-bold text-slate-800 bg-slate-50 border-b">Travel Itinerary</div>
                            <table className="w-full text-[10px]">
                                <thead className="bg-white text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-2 py-2 text-left">Check-in</th>
                                        <th className="px-2 py-2 text-left">Flight</th>
                                        <th className="px-2 py-2 text-left">From</th>
                                        <th className="px-2 py-2 text-left">To</th>
                                        <th className="px-2 py-2 text-left">Departure</th>
                                        <th className="px-2 py-2 text-left">Arrival</th>
                                        <th className="px-2 py-2 text-left">Departure terminal</th>
                                        <th className="px-2 py-2 text-left">Arrival terminal</th>
                                        <th className="px-2 py-2 text-left">Cabin</th>
                                        <th className="px-2 py-2 text-left">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-slate-700">
                                    {segments.length > 0 ? segments.map((seg, idx) => (
                                        <tr key={`memo-seg-${idx}`}>
                                            <td className="px-2 py-2">-</td>
                                            <td className="px-2 py-2">{seg.flightNumber || '-'}</td>
                                            <td className="px-2 py-2">{seg.route?.split('-')[0]?.trim() || '-'}</td>
                                            <td className="px-2 py-2">{seg.route?.split('-')[1]?.trim() || '-'}</td>
                                            <td className="px-2 py-2">{seg.date}</td>
                                            <td className="px-2 py-2">{seg.time || '-'}</td>
                                            <td className="px-2 py-2">-</td>
                                            <td className="px-2 py-2">-</td>
                                            <td className="px-2 py-2">{seg.class || '-'}</td>
                                            <td className="px-2 py-2">{displayStatus}</td>
                                        </tr>
                                    )) : (
                                        <tr>
                                            <td className="px-2 py-2 text-slate-400" colSpan="10">No segments recorded.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="border border-slate-200 rounded overflow-hidden mb-4">
                            <div className="px-2 py-2 text-[11px] font-bold text-slate-800 bg-slate-50 border-b">Baggage and Fare Details</div>
                            <table className="w-full text-[10px]">
                                <thead className="bg-white text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-2 py-2 text-left">Trip segment</th>
                                        <th className="px-2 py-2 text-left">Pax. type</th>
                                        <th className="px-2 py-2 text-left">Pax. name</th>
                                        <th className="px-2 py-2 text-left">Bag allowance</th>
                                        <th className="px-2 py-2 text-left">Base fare</th>
                                        <th className="px-2 py-2 text-left">Tax</th>
                                        <th className="px-2 py-2 text-left">Total</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-slate-700">
                                    {segments.length > 0 && fareBreakdownBySegment.size > 0 ? (
                                        segments.map((seg) => {
                                            const fareData = fareBreakdownBySegment.get(seg.id) || fareBreakdownBySegment.get(seg.route);
                                            const segmentLabel = seg.route || '-';
                                            if (!fareData?.passengers?.length) {
                                                return (
                                                    <tr key={`memo-fare-${segmentLabel}`}>
                                                        <td className="px-2 py-2">{segmentLabel}</td>
                                                        <td className="px-2 py-2">-</td>
                                                        <td className="px-2 py-2">-</td>
                                                        <td className="px-2 py-2">20 Kg</td>
                                                        <td className="px-2 py-2">-</td>
                                                        <td className="px-2 py-2">-</td>
                                                        <td className="px-2 py-2">-</td>
                                                    </tr>
                                                );
                                            }
                                            return fareData.passengers.map((p, pIdx) => (
                                                <tr key={`memo-fare-${segmentLabel}-${pIdx}`}>
                                                    <td className="px-2 py-2">{segmentLabel}</td>
                                                    <td className="px-2 py-2">{p.type || '-'}</td>
                                                    <td className="px-2 py-2">{p.name || `Passenger ${pIdx + 1}`}</td>
                                                    <td className="px-2 py-2">20 Kg</td>
                                                    <td className="px-2 py-2">{formatMoney(p.fare)}</td>
                                                    <td className="px-2 py-2">{formatMoney(p.tax)}</td>
                                                    <td className="px-2 py-2">{formatMoney((Number(p.fare) || 0) + (Number(p.tax) || 0))}</td>
                                                </tr>
                                            ));
                                        })
                                    ) : (
                                        <tr>
                                            <td className="px-2 py-2 text-slate-400" colSpan="7">Fare breakdown is not available.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="border border-slate-200 rounded overflow-hidden mb-4">
                            <div className="px-2 py-2 text-[11px] font-bold text-slate-800 bg-slate-50 border-b">Fare Rules</div>
                            <table className="w-full text-[10px]">
                                <thead className="bg-white text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-2 py-2 text-left">Trip segment</th>
                                        <th className="px-2 py-2 text-left">Fare validity</th>
                                        <th className="px-2 py-2 text-left">Change fees</th>
                                        <th className="px-2 py-2 text-left">Refund fees</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-slate-700">
                                    {segments.length > 0 ? segments.map((seg, idx) => (
                                        <tr key={`memo-rule-${idx}`}>
                                            <td className="px-2 py-2">{seg.route || '-'}</td>
                                            <td className="px-2 py-2">Not valid before/after departure</td>
                                            <td className="px-2 py-2">Changes permitted with fee</td>
                                            <td className="px-2 py-2">Refunds subject to penalty</td>
                                        </tr>
                                    )) : (
                                        <tr>
                                            <td className="px-2 py-2 text-slate-400" colSpan="4">Fare rules not available.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="border border-slate-200 rounded overflow-hidden mb-4">
                            <div className="px-2 py-2 text-[11px] font-bold text-slate-800 bg-slate-50 border-b">Payment Receipt</div>
                            <div className="p-2 text-[10px] text-slate-700 grid grid-cols-2 gap-2">
                                <div>
                                    <div><span className="font-semibold">Payment mode:</span> {pnrData?.payment?.method || 'Cash'}</div>
                                    <div><span className="font-semibold">Date of issue:</span> {pnrData?.payment?.issuedOn || (eticketForm.issuedOn || '-')}</div>
                                    <div><span className="font-semibold">Place of issue:</span> {pnrData?.payment?.place || '-'}</div>
                                    <div><span className="font-semibold">Ticket issued by:</span> {pnrData?.payment?.issuedBy || '-'}</div>
                                </div>
                                <div>
                                    <div className="font-semibold">Base fare total amount</div>
                                    <div>{pnrData?.payment?.baseFareTotal || formatMoney(pnrData?.totalAmount || '-')}</div>
                                    <div className="font-semibold mt-2">Tax & surcharges total fees</div>
                                    <div>{pnrData?.payment?.taxTotal || '-'}</div>
                                    <div className="font-semibold mt-2">Total ticket fare amount</div>
                                    <div>{pnrData?.payment?.totalFare || formatMoney(pnrData?.totalAmount || '-')}</div>
                                </div>
                            </div>
                        </div>

                        <div className="text-[9px] text-slate-500">
                            * Please arrive at the airport early. Baggage rules and fares are subject to airline policies.
                        </div>
                    </div>

                    {/* Print Summary */}
                    <div className={`print-only print-summary px-6 pb-6 bg-white ${printView === 'summary' ? '' : 'hidden'}`}>
                        <div className="text-xl font-bold text-slate-900 mb-2">PNR Summary</div>
                        <div className="text-sm text-slate-700 mb-4">PNR: <span className="font-semibold">{pnrRef}</span></div>
                        <div className="text-sm font-bold text-slate-800 mb-2">Passengers</div>
                        <ul className="text-sm text-slate-700 mb-4">
                            {passengers.length > 0 ? passengers.map((p, idx) => (
                                <li key={`print-${idx}`}>{p.firstName} {p.lastName} {p.type ? `(${p.type})` : ''}</li>
                            )) : <li>No passengers recorded.</li>}
                        </ul>
                        <div className="text-sm font-bold text-slate-800 mb-2">Route</div>
                        <ul className="text-sm text-slate-700">
                            {segments.length > 0 ? segments.map((seg, idx) => (
                                <li key={`print-seg-${idx}`}>{seg.route} - {seg.date} - {seg.time}</li>
                            )) : <li>No segments recorded.</li>}
                        </ul>
                    </div>

                    {/* Print Ticket – customer-facing e-ticket, laid out to match the airline's own
                        e-ticket document (logo/booking-ref header, itinerary, fare, fare rules,
                        payment receipt), followed by the airline's Terms and Conditions verbatim. */}
                    <div className={`print-only print-ticket px-6 pb-6 bg-white ${printView === 'ticket' ? '' : 'hidden'}`}>
                        {/* ── Header: logo left, e-ticket / booking reference right ── */}
                        <div className="border-b-4 border-[#0d5aa7] pb-3 mb-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-red-600 to-green-700 text-white font-black flex items-center justify-center text-sm">
                                        UB
                                    </div>
                                    <div>
                                        <div className="text-lg font-black text-red-600 tracking-wide leading-none">US-BANGLA</div>
                                        <div className="text-[10px] font-semibold text-slate-600 tracking-[0.35em]">AIRLINES</div>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div
                                        className="h-4 w-32 ml-auto mb-1 opacity-80"
                                        style={{ backgroundImage: 'repeating-linear-gradient(90deg, #0f172a 0px, #0f172a 1px, transparent 1px, transparent 3px)' }}
                                    />
                                    <div className="text-base font-black text-[#0d5aa7] tracking-wide">e-ticket</div>
                                    <div className="text-[10px] text-slate-500">Booking reference #</div>
                                    <div className="text-xl font-black text-slate-900">{pnrRef}</div>
                                </div>
                            </div>
                        </div>

                        {/* ── Passenger table ── */}
                        <div className="border border-slate-200 rounded overflow-hidden mb-4">
                            <table className="w-full text-[10px]">
                                <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider">
                                    <tr>
                                        <th className="px-2 py-2 text-left">Passenger Name</th>
                                        <th className="px-2 py-2 text-left">Ticket Number</th>
                                        <th className="px-2 py-2 text-left">SSR Code / Passenger Info</th>
                                        <th className="px-2 py-2 text-left">Pax. type</th>
                                        <th className="px-2 py-2 text-left">Contact</th>
                                        <th className="px-2 py-2 text-left">Passport Number</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-slate-700">
                                    {passengers.length > 0 ? passengers.map((p, idx) => (
                                        <tr key={`ticket-pax-${idx}`}>
                                            <td className="px-2 py-2">{(p.title ? `${p.title} ` : '')}{`${p.firstName || ''} ${p.lastName || ''}`.trim() || `Passenger ${idx + 1}`}</td>
                                            <td className="px-2 py-2">{memoTicketNumbers[idx] || memoTicketNumbers[0] || '-'}</td>
                                            <td className="px-2 py-2">{ssrs[idx]?.code || '-'}</td>
                                            <td className="px-2 py-2">{p.type || '-'}</td>
                                            <td className="px-2 py-2">{passengerContactForm.phone || contactInfo}</td>
                                            <td className="px-2 py-2">{p.passport || '-'}</td>
                                        </tr>
                                    )) : (
                                        <tr>
                                            <td className="px-2 py-2 text-slate-400" colSpan="6">No passenger data available.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="mb-4">
                            <div className="text-[11px] font-bold text-[#0d5aa7] mb-1.5 underline underline-offset-2">Travel Note:</div>
                            <ul className="text-[9px] text-slate-600 leading-snug space-y-0.5 list-disc pl-4">
                                <li>Check-in counter opens 1:30 hour (Domestic) and 3:00 hour (International) prior to flight departure and closes 30 minutes before domestic and 60 minutes before international flight departure time.</li>
                                <li>Passenger fails to report at check-in before closure time shall be considered as No-Show and refused to board on the same flight.</li>
                                <li>Please report to check-in counter with valid photo ID for domestic and valid travel pass / passport with at least six months validity for international journey.</li>
                                <li>Once the boarding pass is issued / printed, the respective passenger's coupon is considered used — no further voluntary refund / re-issuance claim is acceptable.</li>
                                <li>Boarding gate closes 20 minutes before domestic and 30 minutes before international flight departure time. Passengers failing to report before closure without valid reason will have their ticket / coupon treated as consumed / forfeited.</li>
                                <li>Check-in baggage applicable as per fare rule, maximum within two pieces. Hand carry bag shall not exceed 15 lbs. or 7 Kg.</li>
                                <li>After ticket issuance, passenger name/identity change, transfer, re-route or endorsement etc. are not allowed.</li>
                            </ul>
                        </div>

                        {/* ── Travel Itinerary ── */}
                        <div className="border border-slate-200 rounded overflow-hidden mb-4">
                            <div className="px-2 py-2 text-[11px] font-bold text-[#0d5aa7] bg-slate-50 border-b underline underline-offset-2">Travel Itinerary</div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-[9px] min-w-[720px]">
                                    <thead className="bg-white text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-2 py-2 text-left">Flight</th>
                                            <th className="px-2 py-2 text-left">Carrier</th>
                                            <th className="px-2 py-2 text-left">From</th>
                                            <th className="px-2 py-2 text-left">To</th>
                                            <th className="px-2 py-2 text-left">Departure</th>
                                            <th className="px-2 py-2 text-left">Arrival</th>
                                            <th className="px-2 py-2 text-left">Dep. Terminal</th>
                                            <th className="px-2 py-2 text-left">Arr. Terminal</th>
                                            <th className="px-2 py-2 text-left">Cabin</th>
                                            <th className="px-2 py-2 text-left">Status</th>
                                            <th className="px-2 py-2 text-left">Fleet Info</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {segments.length > 0 ? segments.map((seg, idx) => (
                                            <tr key={`ticket-itin-${idx}`}>
                                                <td className="px-2 py-2 font-semibold">{seg.flightNumber || '-'}</td>
                                                <td className="px-2 py-2">{getCarrierName(seg)}</td>
                                                <td className="px-2 py-2">{seg.origin || seg.route?.split('-')[0]?.trim() || '-'}</td>
                                                <td className="px-2 py-2">{seg.destination || seg.route?.split('-')[1]?.trim() || '-'}</td>
                                                <td className="px-2 py-2">{seg.date} {seg.time?.split('-')[0]?.trim() || ''}</td>
                                                <td className="px-2 py-2">{seg.date} {seg.time?.split('-')[1]?.trim() || ''}</td>
                                                <td className="px-2 py-2">-</td>
                                                <td className="px-2 py-2">-</td>
                                                <td className="px-2 py-2">{seg.class || 'Economy'}</td>
                                                <td className="px-2 py-2">{displayStatus}</td>
                                                <td className="px-2 py-2">{getFleetInfo(seg)}</td>
                                            </tr>
                                        )) : (
                                            <tr>
                                                <td className="px-2 py-2 text-slate-400" colSpan="11">No segments recorded.</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* ── Baggage and Fare Details ── */}
                        <div className="border border-slate-200 rounded overflow-hidden mb-4">
                            <div className="px-2 py-2 text-[11px] font-bold text-[#0d5aa7] bg-slate-50 border-b underline underline-offset-2">Baggage and Fare Details</div>
                            <table className="w-full text-[9px]">
                                <thead className="bg-white text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-2 py-2 text-left">Trip segment</th>
                                        <th className="px-2 py-2 text-left">Pax. type</th>
                                        <th className="px-2 py-2 text-left">Pax. name</th>
                                        <th className="px-2 py-2 text-left">Bag. allowance</th>
                                        <th className="px-2 py-2 text-left">Fare code</th>
                                        <th className="px-2 py-2 text-left">Curr.</th>
                                        <th className="px-2 py-2 text-left">Base fare</th>
                                        <th className="px-2 py-2 text-left">Tax &amp; s/c</th>
                                        <th className="px-2 py-2 text-left">Total fare</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-slate-700">
                                    {segments.length > 0 && fareBreakdownBySegment.size > 0 ? (
                                        segments.flatMap((seg) => {
                                            const fareData = fareBreakdownBySegment.get(seg.id) || fareBreakdownBySegment.get(seg.route);
                                            const segmentLabel = seg.route || '-';
                                            if (!fareData?.passengers?.length) {
                                                return [(
                                                    <tr key={`ticket-fare-${segmentLabel}`}>
                                                        <td className="px-2 py-2">{segmentLabel}</td>
                                                        <td className="px-2 py-2">-</td>
                                                        <td className="px-2 py-2">-</td>
                                                        <td className="px-2 py-2">20 Kg</td>
                                                        <td className="px-2 py-2">{getRbdSymbol(seg)}</td>
                                                        <td className="px-2 py-2">{currencyCode}</td>
                                                        <td className="px-2 py-2">-</td>
                                                        <td className="px-2 py-2">-</td>
                                                        <td className="px-2 py-2">-</td>
                                                    </tr>
                                                )];
                                            }
                                            return fareData.passengers.map((p, pIdx) => (
                                                <tr key={`ticket-fare-${segmentLabel}-${pIdx}`}>
                                                    <td className="px-2 py-2">{segmentLabel}</td>
                                                    <td className="px-2 py-2">{p.type || '-'}</td>
                                                    <td className="px-2 py-2">{p.name || `Passenger ${pIdx + 1}`}</td>
                                                    <td className="px-2 py-2">20 Kg</td>
                                                    <td className="px-2 py-2">{getRbdSymbol(seg)}</td>
                                                    <td className="px-2 py-2">{currencyCode}</td>
                                                    <td className="px-2 py-2">{formatMoney(p.fare).replace(`${currencyCode} `, '')}</td>
                                                    <td className="px-2 py-2">{formatMoney(p.tax).replace(`${currencyCode} `, '')}</td>
                                                    <td className="px-2 py-2 font-semibold">{formatMoney((Number(p.fare) || 0) + (Number(p.tax) || 0)).replace(`${currencyCode} `, '')}</td>
                                                </tr>
                                            ));
                                        })
                                    ) : (
                                        <tr>
                                            <td className="px-2 py-2 text-slate-400" colSpan="9">Fare breakdown is not available.</td>
                                        </tr>
                                    )}
                                </tbody>
                                <tfoot>
                                    <tr className="border-t-2 border-slate-300">
                                        <td className="px-2 py-2 font-bold text-right" colSpan="8">Total amount</td>
                                        <td className="px-2 py-2 font-bold">{formatMoney(mergedFareTable.totals.total).replace(`${currencyCode} `, '')}</td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>

                        {/* ── Fare Rules ── */}
                        <div className="border border-slate-200 rounded overflow-hidden mb-2">
                            <div className="px-2 py-2 text-[11px] font-bold text-[#0d5aa7] bg-slate-50 border-b underline underline-offset-2">Fare Rules</div>
                            <table className="w-full text-[9px]">
                                <thead className="bg-white text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-2 py-2 text-left">Trip segment</th>
                                        <th className="px-2 py-2 text-left">Fare validity</th>
                                        <th className="px-2 py-2 text-left">Change fees **</th>
                                        <th className="px-2 py-2 text-left">Refund fees **</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-slate-700 align-top">
                                    {segments.length > 0 ? segments.map((seg, idx) => (
                                        <tr key={`ticket-rule-${idx}`}>
                                            <td className="px-2 py-2">{seg.route || '-'}</td>
                                            <td className="px-2 py-2">Not valid before {seg.date}<br />Not valid after {seg.date}</td>
                                            <td className="px-2 py-2">Before 24 hour(s) of departure: fee applies<br />Within 24 hour(s) of departure: higher fee applies<br />After departure / no-show: highest fee applies</td>
                                            <td className="px-2 py-2">Before 24 hour(s) of departure: fee applies<br />Within 24 hour(s) of departure: higher fee applies<br />After departure / no-show: highest fee applies</td>
                                        </tr>
                                    )) : (
                                        <tr>
                                            <td className="px-2 py-2 text-slate-400" colSpan="4">Fare rules not available.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <div className="text-[8px] text-slate-500 mb-4 leading-snug">
                            Endorsement: Non-Endorsable/Non-Transferable/Non-Rerouteable. Fare downgrade not allowed during re-issuance. In case of partial refund, same/higher RBD's One Way Fare with applicable charges applied. Valid on {getCarrierName(segments[0] || {}) === 'US-Bangla Airlines' ? 'BS' : 'the issuing carrier'} only.
                            <br />(**) In the case of modification of several trips, the highest penalty on all trips will be applied.
                        </div>

                        {/* ── Payment Receipt ── */}
                        <div className="border border-slate-200 rounded overflow-hidden mb-2">
                            <div className="px-2 py-2 text-[11px] font-bold text-[#0d5aa7] bg-slate-50 border-b underline underline-offset-2">Payment Receipt</div>
                            <div className="p-3 text-[10px] text-slate-700 grid grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <div><span className="font-semibold">Payment mode:</span> {pnrData?.payment?.method || 'Cash'}</div>
                                    <div><span className="font-semibold">Date of issue:</span> {pnrData?.payment?.issuedOn || eticketForm.issuedOn || '-'}</div>
                                    <div><span className="font-semibold">Place of issue:</span> {pnrData?.payment?.place || 'WEB'}</div>
                                    <div><span className="font-semibold">Ticket issued by:</span> {pnrData?.payment?.issuedBy || 'Booking Online'}</div>
                                    {mergedFareTable.totals.discount > 0 && (
                                        <div className="mt-2 inline-block border-2 border-slate-400 rounded px-4 py-2 text-lg font-black text-slate-700 tracking-wide -rotate-3">
                                            Discounted
                                        </div>
                                    )}
                                </div>
                                <div>
                                    <div className="flex justify-between"><span className="font-semibold">Base fare total amount</span><span>{formatMoney(mergedFareTable.totals.fare)}</span></div>
                                    <div className="mt-2">
                                        <div className="font-semibold">Tax &amp; surcharges total fees</div>
                                        <div className="text-[9px] text-slate-500 leading-snug">
                                            {splitTax(mergedFareTable.totals.tax).map((t) => `${t.label}: ${formatMoney(t.amount)}`).join('; ')}
                                        </div>
                                        <div className="text-right">{formatMoney(mergedFareTable.totals.tax)}</div>
                                    </div>
                                    <div className="flex justify-between font-bold mt-2 border-t border-dashed border-slate-300 pt-1">
                                        <span>Total ticket fare amount</span><span>{formatMoney(mergedFareTable.totals.total)}</span>
                                    </div>
                                    <div className="flex justify-between text-slate-500"><span>Other fees*</span><span>{formatMoney(0)}</span></div>
                                    {mergedFareTable.totals.discount > 0 && (
                                        <div className="flex justify-between"><span className="font-semibold">Tour code discount</span><span>{formatMoney(mergedFareTable.totals.discount)}</span></div>
                                    )}
                                    <div className="text-[8px] text-slate-400 mt-1">* not included in the total ticket fare amount</div>
                                </div>
                            </div>
                        </div>

                        <div className="text-[9px] text-slate-500 text-center border-t border-slate-200 pt-2">
                            Us-bangla Airlines : 77, Sohrawardi Avenue, Baridhara Diplomatic Zone, Dhaka - 1212, Bangladesh | E-mail: info@usbair.com | Hotline : 13605 | www.usbair.com
                        </div>

                        {/* ── Terms and Conditions (verbatim, printed as page 2 of the e-ticket) ── */}
                        <div style={{ pageBreakBefore: 'always' }} className="pt-6">
                            <div className="text-center text-lg font-black text-slate-900 mb-3 underline underline-offset-4">Terms and Conditions</div>
                            <ol className="text-[8px] text-slate-700 leading-snug space-y-2 list-decimal pl-4">
                                <li>As used in this contract 'ticket' means this passenger ticket and baggage checks, or the itinerary/receipt if applicable, in the case of an electronic ticket, of which these conditions and the notices form part, "carriage" is equivalent to 'transportation', 'carrier' means all air carriers that carry or undertake to carry you or your baggage under this ticket or perform any other service incidental to such air carriage, 'electronic ticket' means the Itinerary/Receipt issued by or on behalf of Carrier, the Electronic Coupons and, if applicable, a boarding document. 'We' or 'us' means US-BANGLA AIRLINES. If your journey involves an ultimate destination or stop in a country other than the country of departure, international treaties, known as the Warsaw Convention and the Montreal Convention, may be applicable. 'Warsaw Convention' means the Convention for the Unification of certain Rules Relating to international carriage by Air signed at Warsaw, 12th October 1929, or that convention as amended at The Hague, 28th September 1955, whichever may be applicable. These conventions govern and, in some cases, limit the liability of carriers for death of or personal injury to passengers, and in respect to loss of or damage to baggage.</li>
                                <li>Baggage that has been checked during boarding will be delivered to the bearer of the baggage check. If your baggage is damaged or lost, you must report in writing to us immediately on arrival. No complaints will be deemed valid otherwise. Baggage pooling is strictly prohibited for different bookings.</li>
                                <li>This ticket is good for carriage for 90 days/mentioned for domestic travels and for international travels 180 days/mentioned in the ticket from the date of issue, in carrier's tariffs conditions of carriage, or related regulations. The fare for carriage hereunder is subject to change prior to commencement of carriage. Carrier may refuse transportation if the applicable fare has not been paid.</li>
                                <li>We undertake to ensure our best effort to carry you and your baggage with reasonable dispatch. Times shown in timetables or elsewhere are not guaranteed and form no part of this contract. We may without notice substitute alternate carriers or aircraft, and may alter or omit stopping places shown on the ticket in case of necessity. Schedules are subject to change without any prior notice.</li>
                                <li>You are solely responsible for complying with all government travel requirements to undertake such transportation. You shall arrive at the airport by the time fixed by us (check-in counter will be closed 30 minutes before domestic flight departure and 60 minutes before international flight departure) to complete departure formalities. We would deny to aboard you if you fail to report/finish check-in within the time mentioned above.</li>
                                <li>None of our agents, employees or representatives, has the authority to alter, modify or waive any provision contained on the ticket and the conditions of this Contract of Carriage.</li>
                                <li>Liability for loss, delay or damage to baggage is strictly limited for domestic journey unless a higher value is declared in advance and additional charges are paid, the applicable liability limit is USD 20.00 per Kg for International and BDT 1000.00 per kg for domestic only for checked baggage. We shall not be liable for any baggage which is improperly or inadequately packed. We assume no liability for fragile, valuable or perishable articles.</li>
                                <li>
                                    CABIN BAGGAGE ALLOWANCE — Your cabin baggage may be weighed and measured and if necessary, charged for in accordance with valid tariffs. You may carry on board the articles listed below free of charge over and above your free baggage allowance:
                                    <ul className="list-disc pl-4 mt-1 space-y-0.5">
                                        <li>A lady's hand bag, pocket books or purse, which is appropriate to normal travelling dress and is not being used as a container for the transportation of articles which would otherwise be regarded as baggage</li>
                                        <li>An overcoat</li>
                                        <li>An umbrella or walking stick</li>
                                        <li>A laptop or notebook computer</li>
                                        <li>A small camera</li>
                                        <li>A reasonable amount of reading material for the flight</li>
                                        <li>Infant's food for consumption in flight and infant's carrying basket</li>
                                        <li>A fully collapsible wheelchair and/or a pair of crutches and/or other prosthetic devices for the passenger's use provided the passenger is dependent upon them will be carried only in the luggage hold</li>
                                        <li>No pets allowed</li>
                                        <li>Infant's carrying basket and wheelchairs may be used until boarding the aircraft, then will be stowed in the aircraft hold</li>
                                        <li>Infant's stroller provided the infant is on board the aircraft will go in the luggage hold</li>
                                    </ul>
                                </li>
                                <li>GENERAL INFORMATION — Please remember to lock your baggage to prevent it from falling open and to help prevent pilferage of its contents. We are not liable for loss, damage to or delay in the delivery of fragile or perishable items, money, jewellery, precious metals, electronic devices, silverware, negotiable papers, securities and other valuables, business documents, passports and other identification documents, samples, medicines or drugs which are included in your checked and carry on baggage, whether with or without our knowledge.</li>
                                <li>IDENTIFICATION OF PASSENGERS — You may be required to produce appropriate identification at the time of check-in. Appropriate photo identification required to avail any special discount/services.</li>
                                <li>IMPORTANT CHANGE OF ITINERARY — We do not require our passengers to reconfirm their onward or return journey on our services unless we advise you otherwise. However, please contact your agent or our reservations/ticketing office if you wish to change your travel plans.</li>
                                <li>IMPORTANT NOTICE REGARDING UNAUTHORIZED TICKETS — US-BANGLA AIRLINES will not recognize for purposes of carriage any ticket purchased from or resold to any source other than US-BANGLA AIRLINES or its authorized travel agents. Passengers should carefully examine their tickets, particularly the conditions of contract and notices contained therein.</li>
                                <li>REFUNDS — USBA reserves the right to make a refund only to the person named in the ticket or to the person who originally paid for the ticket. Refund will not be entertained if any claim is made after the date of ticket expiry. Ticket issued through any agent must be processed for refund by the issuing agent only. After check-in, coupon price shall be fully forfeited and considered as "used coupon" which cannot be used further.</li>
                                <li>CREDIT/DEBIT CARD PAYMENT — Please be aware that for domestic and cross border transactions, you may be charged an additional fee by your credit card/debit card issuing bank on top of the total online transaction fee. This policy is imposed by certain banks on their customers for domestic cross-border transactions and shall be reflected in your upcoming credit card/debit card statement from your issuing bank. For more information, please contact your issuing bank.</li>
                                <li>IMPORTANT — LABEL YOUR BAG — For the purpose of easy identification, please label all baggage inside and outside with your name and address.</li>
                                <li>RIGHT TO REFUSE CARRIAGE — We may refuse to carry you and/or your baggage from a flight, if this is determined to be necessary or appropriate for safety reasons, or for the comfort and convenience of passengers. You or any other passenger will also be refused carriage, or removed from a flight, if your or their behaviour is such as to threaten safety, good order, or discipline on board the aircraft, or to cause discomfort, inconvenience, or annoyance to passengers or crew members.</li>
                                <li>NOTICE OF GOVERNMENT IMPOSED TAXES, FEES AND SURCHARGES — The price of this ticket may include taxes, fees and charges which are imposed on air transportation by the government, concerned authorities and the carrier. These taxes, fees and charges, which may represent a significant portion of the cost of air travel, are either included in the fare or shown separately in the "TAX" box(es) of this ticket. You may also be required to pay taxes, fees and charges which were not collected at the time of issuance.</li>
                                <li>WEATHER ADVISORY — At times flights are disrupted due to weather conditions that are beyond control. We always try our level best to ensure that our customers do not suffer waiting for their flights at the airports due to any flight disruption and we try to inform them in advance, but at times it is not possible to reach customers due to last minute constraints. As such we would like to recommend to our valued customers to call flight information prior to proceeding to the airport.</li>
                                <li>RESTRICTED AND DANGEROUS ARTICLES IN BAGGAGE — For safety reasons, dangerous goods as defined in the International Air Transport Association (IATA) Dangerous Goods Regulations shall not be carried as, within, or as part of your baggage, including: briefcases and attaché cases with installed alarm or pyrotechnic devices; explosives, munitions, fireworks, flares, firearms, handguns or any other weapons; gases (flammable, non-flammable and poisonous) such as camping gas; flammable liquids such as lighter or heating fuels; flammable solids such as matches and articles which are easily ignited, substances liable to spontaneous combustion, substances which emit flammable gases on contact with water; oxidizing substances (such as bleaching powder and peroxides); poisonous (toxic) and infectious substances; radioactive materials; corrosives (such as mercury, acids, alkalis and wet cell batteries); magnetized materials and miscellaneous dangerous goods as listed in the IATA Dangerous Goods Regulations.</li>
                            </ol>

                            <div className="mt-4 border border-slate-300 rounded overflow-hidden">
                                <div className="px-2 py-1.5 text-[9px] font-bold text-center bg-slate-100 border-b">Check-In Counter</div>
                                <table className="w-full text-[9px]">
                                    <thead className="bg-white text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-2 py-1.5 text-left">Flight Type</th>
                                            <th className="px-2 py-1.5 text-left">Open</th>
                                            <th className="px-2 py-1.5 text-left">Close</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        <tr><td className="px-2 py-1.5">International</td><td className="px-2 py-1.5">3 Hours Before Departure (STD)</td><td className="px-2 py-1.5">60 Minutes Before Departure (STD)</td></tr>
                                        <tr><td className="px-2 py-1.5">Domestic</td><td className="px-2 py-1.5">1 Hour Before Departure (STD)</td><td className="px-2 py-1.5">30 Minutes Before Departure (STD)</td></tr>
                                    </tbody>
                                </table>
                                <div className="text-[7px] text-slate-400 text-right px-2 py-1">STD: Standard time of Departure</div>
                            </div>

                            <div className="mt-3 border border-slate-300 rounded overflow-hidden">
                                <div className="px-2 py-1.5 text-[9px] font-bold text-center bg-slate-100 border-b">Dimensions and Weights of Baggage (all ticket classes)</div>
                                <table className="w-full text-[9px]">
                                    <thead className="bg-white text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-2 py-1.5 text-left">Type</th>
                                            <th className="px-2 py-1.5 text-left">Fleet</th>
                                            <th className="px-2 py-1.5 text-left">Limit</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        <tr><td className="px-2 py-1.5">Cabin Bag</td><td className="px-2 py-1.5">Boeing 737-800</td><td className="px-2 py-1.5">Sum of dimensions (L+B+H) ≤ 115 cm / 46 in · Max weight 7 kgs</td></tr>
                                        <tr><td className="px-2 py-1.5">Cabin Bag</td><td className="px-2 py-1.5">Dash8-Q400</td><td className="px-2 py-1.5">Sum of dimensions (L+B+H) ≤ 72 cm / 28 in · Max weight 7 kgs</td></tr>
                                        <tr><td className="px-2 py-1.5">Cabin Bag</td><td className="px-2 py-1.5">ATR 72-600</td><td className="px-2 py-1.5">Sum of dimensions (L+B+H) ≤ 72 cm / 28 in · Max weight 7 kgs</td></tr>
                                        <tr><td className="px-2 py-1.5">Check-in Bag</td><td className="px-2 py-1.5">All Fleets</td><td className="px-2 py-1.5">Sum of dimensions (L+B+H) ≤ 158 cm / 62 in · Max weight 30 kgs</td></tr>
                                    </tbody>
                                </table>
                            </div>

                            <div className="mt-4 text-[8px] text-slate-500 text-center leading-snug border-t border-slate-200 pt-2">
                                SALES OFFICES: DHAKA: 01777777810-821, CHATTOGRAM: 01777777822-828, COX'S BAZAR: 01777777841-842, SYLHET: 01777777829-830<br />
                                JASHORE: 01777777833-834, SAIDPUR: 01777777844-845, RANGPUR: 01777777847, RAJSHAHI: 01777777850-851<br />
                                reservation@usbair.com &nbsp;·&nbsp; Hotline: 13605 or 01777777800-806 &nbsp;·&nbsp; usbair.com
                            </div>
                        </div>
                    </div>

                    {/* Print ETKT – US-Bangla GDS-style E-Ticket display (matches airline ETKT print) */}
                    <div className={`print-only print-etkt bg-white ${printView === 'etkt' ? '' : 'hidden'}`}
                        style={{ padding: '10px 14px' }}>

                        {/* Per-passenger ETKT pages rendered as a fixed-width terminal dump */}
                        {(() => {
                            const currentPassengers = passengersState.length ? passengersState : passengers;
                            const DASH = '----------------------------------------------------------------';
                            const CARRIER = 'BS';           // US-Bangla Airlines carrier code
                            const AIRLINE = 'US-BANGLA';

                            // Helpers ------------------------------------------------------
                            const pad = (v, n) => String(v ?? '').padEnd(n).substring(0, Math.max(n, String(v ?? '').length));
                            const padR = (v, n) => String(v ?? '').padStart(n);
                            const upper = (v) => String(v ?? '').toUpperCase();
                            const fmtDDMMMYY = (d) => {
                                const dt = d ? new Date(d) : new Date();
                                if (isNaN(dt.getTime())) return 'DDMMMYY';
                                return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' }).toUpperCase().replace(/ /g, '');
                            };
                            const fmtDDMMM = (d) => {
                                const dt = d ? new Date(d) : null;
                                if (!dt || isNaN(dt.getTime())) return 'DDMON';
                                return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }).toUpperCase().replace(/ /g, '');
                            };
                            const fmtFullDate = (d) => {
                                const dt = d ? new Date(d) : new Date();
                                if (isNaN(dt.getTime())) return 'DDMMMYYYY';
                                return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase().replace(/ /g, '');
                            };
                            const groupTktNo = (t) => {
                                const digits = String(t || '').replace(/\D/g, '');
                                if (digits.length === 13) return `${digits.slice(0,3)} ${digits.slice(3,7)} ${digits.slice(7,10)} ${digits.slice(10)}`;
                                return String(t || '-');
                            };
                            const cityCodes = (seg) => {
                                let from = seg.origin, to = seg.destination;
                                if ((!from || !to) && seg.route) {
                                    const parts = String(seg.route).split('-').map(p => p.trim()).filter(Boolean);
                                    from = from || parts[0];
                                    to = to || parts[parts.length - 1];
                                }
                                return { from: upper(from || 'DAC').substring(0, 3), to: upper(to || 'DAC').substring(0, 3) };
                            };
                            const segCarrier = (seg) => {
                                const m = String(seg.flightNumber || '').match(/^([A-Za-z]{2})/);
                                return m ? m[1].toUpperCase() : CARRIER;
                            };
                            const segFlightDigits = (seg) => {
                                const m = String(seg.flightNumber || '').match(/(\d+)/);
                                return m ? m[1] : '000';
                            };

                            const issuedDate = fmtFullDate(eticketForm?.issuedOn || pnrData?.issuedAt);
                            const issuedZ = (() => {
                                const src = eticketForm?.issuedAt || pnrData?.issuedAt || eticketForm?.issuedOn;
                                const dt = src ? new Date(src) : null;
                                if (!dt || isNaN(dt.getTime())) return '0000';
                                return `${String(dt.getUTCHours()).padStart(2, '0')}${String(dt.getUTCMinutes()).padStart(2, '0')}`;
                            })();
                            const agentName = upper(agentContactForm.name || pnrData?.createdBy || 'AGENT');
                            const agencyCity = upper(agentContactForm.city || segments[0]?.origin || 'DAC').substring(0, 3);
                            const officeId = `${CARRIER}${agencyCity}AN`;
                            const agentCode = upper(pnrData?.agentCode || agentContactForm.email?.split('@')[0] || '00000000');
                            const iata = upper(pnrData?.iataNumber || pnrData?.agentIata || 'BD');
                            const acn = upper(pnrData?.acn || pnrData?.acnNumber || '');
                            const tourCode = upper(pnrData?.tourCode || eticketForm?.tourCode || 'N/A');
                            const payMethod = upper(pnrData?.payment?.method || 'CASH');
                            const leid = upper(pnrData?.leid || '0000');
                            const endorsement = upper(pnrData?.endorsement || 'NON-END/SAVER/REWARD UPGDS ALLOWED');
                            const currency = upper(currencyCode || 'BDT');

                            const totalFare = mergedFareTable.totals.fare;
                            const totalTax = mergedFareTable.totals.tax;
                            const totalAmt = mergedFareTable.totals.total;
                            const isIssued = displayStatus === 'Issued' || displayStatus === 'TICKETED';
                            const taxCodes = ['BD', 'E5', 'F6', 'HB', 'IT', 'MJ', 'OW', 'P7', 'P8', 'UT', 'VT', 'ZR'];

                            return currentPassengers.map((pax, pIdx) => {
                                const ticketNoRaw = memoTicketNumbers[pIdx] || memoTicketNumbers[0] || '-';
                                const ticketNoFmt = groupTktNo(ticketNoRaw);
                                const lastName = upper(pax.lastName || '');
                                const firstName = upper(pax.firstName || `PAX${pIdx + 1}`);
                                const titleSuffix = pax.title ? upper(pax.title).replace(/[^A-Z]/g, '') : (String(pax.gender || '').toLowerCase().startsWith('f') ? 'MS' : 'MR');
                                const paxName = `${lastName}/${firstName}${titleSuffix}`;
                                const paxType = upper(pax.type || 'ADT').slice(0, 3) || 'ADT';

                                const paxFareRow = mergedFareTable.rows[pIdx] || mergedFareTable.rows[0];
                                const paxFare = paxFareRow?.fare ?? totalFare;
                                const paxTax = paxFareRow?.tax ?? totalTax;
                                const paxTotal = paxFareRow?.total ?? totalAmt;
                                const taxSplit = splitTax(paxTax);

                                const bagAncillary = ancillaries.find(a =>
                                    String(a.type || '').toLowerCase() === 'baggage' &&
                                    (a.passengerIndex === pIdx || a.passengerIndex === undefined)
                                );
                                const baggageAllowance = bagAncillary?.quantity
                                    ? `${bagAncillary.quantity}${(bagAncillary.unit || 'K').charAt(0).toUpperCase()}`
                                    : (paxType === 'INF' ? '10K' : '30K');

                                // ── Build the full ticket as fixed-width text lines ──
                                const L = [];
                                L.push(`FE*${String(ticketNoRaw).replace(/\D/g, '')}#RW`);
                                L.push('');
                                L.push(`${AIRLINE} ISSUED`);
                                L.push(`ETKT    ${pad(ticketNoFmt, 24)}ACN ${acn}`);
                                L.push(`ISSUED  ${issuedDate} ${issuedZ}Z ${officeId}    AGT ${agentCode} ${iata}  PNR ${pnrRef}`);
                                L.push(`        ${upper(agentContactForm.city || 'DHAKA')} / ${AIRLINE} CTO`);
                                L.push('');
                                L.push(paxName);
                                L.push(DASH);
                                L.push('CP BRDOFF CR FLT  C DATE  ST TIME FARE BASIS      BAG  STATUS');
                                L.push(DASH);
                                L.push(`                         ${ticketNoFmt}`);

                                segments.forEach((seg, sIdx) => {
                                    const { from, to } = cityCodes(seg);
                                    const brdoff = `${from}${to}`;
                                    const cr = segCarrier(seg);
                                    const flt = segFlightDigits(seg);
                                    const cls = getRbdSymbol(seg) !== '-' ? getRbdSymbol(seg).charAt(0) : 'Y';
                                    const date = fmtDDMMM(seg.date);
                                    const time = ((seg.time || '').split('-')[0] || '').replace(/[^0-9]/g, '').padStart(4, '0').substring(0, 4) || '0000';
                                    const fareBasis = upper(seg.fareBasis || seg.fareClass || 'LAZOPBD1/STG4');
                                    const status = isIssued ? 'OK' : 'OPEN';
                                    L.push(
                                        `${pad(sIdx + 1, 2)} ${pad(brdoff, 6)} ${pad(cr, 2)} ${padR(flt, 4)} ${pad(cls, 1)} ${pad(date, 5)} OK ${pad(time, 4)} ${pad(fareBasis, 15)} ${pad(baggageAllowance, 4)} ${status}`
                                    );
                                });
                                if (!segments.length) L.push('   NO SEGMENTS RECORDED');

                                L.push(DASH);
                                L.push('VALIDITY');
                                segments.forEach((seg, sIdx) => {
                                    const v = fmtFullDate(seg.date);
                                    L.push(`CPN${sIdx + 1} ${v}${v}`);
                                });

                                L.push('');
                                L.push(`ENDO    FQ${CARRIER}${String(ticketNoRaw).replace(/\D/g, '').slice(0, 10) || '0000000000'}  ${endorsement}`);

                                // Fare calc line
                                const fcRoute = segments.map((seg, i) => {
                                    const { from, to } = cityCodes(seg);
                                    return i === 0 ? `${from} ${segCarrier(seg)} X/${to}` : `${segCarrier(seg)} X/${to}`;
                                }).join(' ');
                                L.push(`FCALC   ${fcRoute || 'DAC'} Q ${currency}${Number(paxFare).toFixed(2)}END ROE1.000000`);

                                L.push(`FARE    ${currency}${Number(paxFare).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
                                L.push(`EQUIV   ${currency}${Math.round(Number(paxFare)).toLocaleString('en-US')}`);

                                // Taxes – grouped 3 per line like the GDS display
                                const taxItems = taxSplit.filter(t => Number(t.amount) > 0).map((t, i) =>
                                    `${currency}${Math.round(Number(t.amount))}${taxCodes[i % taxCodes.length]}`
                                );
                                if (taxItems.length) {
                                    for (let i = 0; i < taxItems.length; i += 3) {
                                        const chunk = taxItems.slice(i, i + 3).map(x => pad(x, 12)).join('');
                                        L.push(`${i === 0 ? 'TAXES   ' : '        '}${chunk.trimEnd()}`);
                                    }
                                } else {
                                    L.push('TAXES   EXEMPT');
                                }

                                L.push(`TOTAL   ${currency}${Math.round(Number(paxTotal)).toLocaleString('en-US')}`);
                                L.push(`TOUR    ${tourCode}`);
                                L.push(`PAYM    ${payMethod}`);
                                L.push(DASH);
                                L.push('    #TE');
                                L.push(` 01 TOURCODE - ${tourCode}`);
                                L.push(`    ${fmtDDMMMYY(eticketForm?.issuedOn || pnrData?.issuedAt)} ${issuedZ}Z SYS${CARRIER}`);
                                L.push(DASH);
                                L.push(` 02 PNR CREATOR/*/${CARRIER}/${pnrRef}/${agencyCity}/${agentCode}/${agencyCity}/${iata}/*/*/SU/*/*/*/TIC`);
                                L.push(`    KET CREATOR ${officeId}/${agentCode} LEID-${leid}`);
                                L.push(`    ${fmtDDMMMYY(eticketForm?.issuedOn || pnrData?.issuedAt)} ${issuedZ}Z SYS${CARRIER}`);
                                L.push(DASH);
                                L.push(' 03 CLICK THE BAGGAGE TAB FOR ADDITIONAL BAGGAGE DETAILS');
                                L.push(`    ${fmtDDMMMYY(eticketForm?.issuedOn || pnrData?.issuedAt)} ${issuedZ}Z SYS${CARRIER}`);
                                L.push(DASH);
                                L.push('#TE...  ANY ADDITIONAL INFO ABOUT THIS ETKT');
                                L.push(`FE*${String(ticketNoRaw).replace(/\D/g, '')}#BG`);
                                L.push('');
                                L.push('BAGGAGE ALLOWANCE');
                                L.push(DASH);
                                L.push(paxType);
                                {
                                    const first = cityCodes(segments[0] || {});
                                    const last = cityCodes(segments[segments.length - 1] || {});
                                    L.push(` ${CARRIER} ${first.from}${last.to} ${baggageAllowance}`);
                                }
                                L.push('   HTTPS://WWW.USBAIR.COM/EN/BEFORE-YOU-FLY/BAGGAGE/');
                                L.push('');
                                L.push('CARRY ON ALLOWANCE');
                                segments.forEach((seg) => {
                                    const { from, to } = cityCodes(seg);
                                    L.push(` ${segCarrier(seg)} ${from}${to}  1PC`);
                                    L.push('  BAG 1 - NO FEE    CARRY7KG 15LB UPTO45LI 115LCM');
                                });
                                L.push('');
                                L.push('BAGGAGE DISCOUNTS MAY APPLY BASED ON FREQUENT FLYER STATUS/');
                                L.push('ONLINE CHECKIN/FORM OF PAYMENT/MILITARY/ETC.');

                                return (
                                    <pre
                                        key={`etkt-pax-${pIdx}`}
                                        style={{
                                            fontFamily: '"Courier New", Courier, monospace',
                                            fontSize: '10px',
                                            lineHeight: '1.35',
                                            whiteSpace: 'pre',
                                            margin: 0,
                                            color: '#000',
                                            pageBreakAfter: pIdx < currentPassengers.length - 1 ? 'always' : 'auto',
                                        }}
                                    >
                                        {L.join('\n')}
                                    </pre>
                                );
                            });
                        })()}
                    </div>

                    {/* Print Refund Receipt */}
                    <div className={`print-only print-refund px-6 pb-6 bg-white ${printView === 'refund' ? '' : 'hidden'}`}>
                        <div className="border-b-4 border-rose-600 pb-3 mb-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 rounded-full bg-rose-600 text-white font-black flex items-center justify-center">
                                        UB
                                    </div>
                                    <div>
                                        <div className="text-lg font-black text-rose-600 tracking-wide">US-BANGLA</div>
                                        <div className="text-xs font-semibold text-slate-600 tracking-[0.3em]">REFUND RECEIPT</div>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="text-xs text-slate-500">Booking reference</div>
                                    <div className="text-xl font-black text-slate-900">{pnrRef}</div>
                                </div>
                            </div>
                        </div>

                        <div className="border border-slate-200 rounded overflow-hidden mb-4">
                            <div className="px-2 py-2 text-[11px] font-bold text-slate-800 bg-slate-50 border-b">Refund Summary</div>
                            <div className="p-3 text-xs text-slate-700 grid grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <div><span className="font-semibold">Base fare total:</span> {formatMoney(refundPreview.baseFareTotal)}</div>
                                    <div><span className="font-semibold">Taxes total:</span> {formatMoney(refundPreview.taxTotal)}</div>
                                    <div><span className="font-semibold">Other charges:</span> {formatMoney(refundPreview.otherChargesTotal)}</div>
                                    <div><span className="font-semibold">Penalty (base fare only):</span> {formatMoney(refundPreview.penaltyTotal)}</div>
                                </div>
                                <div className="space-y-1">
                                    <div className="text-sm font-bold text-rose-700">Total refundable</div>
                                    <div className="text-xl font-black text-rose-700">{formatMoney(refundPreview.refundableTotal)}</div>
                                    <div className="text-[10px] text-slate-500">Refund date: {pnrData?.refund?.refundedAt ? new Date(pnrData.refund.refundedAt).toLocaleString() : new Date().toLocaleString()}</div>
                                </div>
                            </div>
                        </div>

                        <div className="border border-slate-200 rounded overflow-hidden mb-4">
                            <div className="px-2 py-2 text-[11px] font-bold text-slate-800 bg-slate-50 border-b">Refund by Segment</div>
                            <table className="w-full text-[10px]">
                                <thead className="bg-white text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-2 py-2 text-left">Trip segment</th>
                                        <th className="px-2 py-2 text-right">Base fare</th>
                                        <th className="px-2 py-2 text-right">Tax</th>
                                        <th className="px-2 py-2 text-right">Penalty</th>
                                        <th className="px-2 py-2 text-right">Refundable</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-slate-700">
                                    {refundPreview.segments.length > 0 ? refundPreview.segments.map((seg) => (
                                        <tr key={`refund-seg-${seg.key}`}>
                                            <td className="px-2 py-2">{seg.route}</td>
                                            <td className="px-2 py-2 text-right">{formatMoney(seg.baseFare)}</td>
                                            <td className="px-2 py-2 text-right">{formatMoney(seg.tax)}</td>
                                            <td className="px-2 py-2 text-right">{formatMoney(seg.penalty)}</td>
                                            <td className="px-2 py-2 text-right font-semibold">{formatMoney(seg.refundable)}</td>
                                        </tr>
                                    )) : (
                                        <tr>
                                            <td className="px-2 py-2 text-slate-400" colSpan="5">No refund details available.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="border border-slate-200 rounded overflow-hidden mb-4">
                            <div className="px-2 py-2 text-[11px] font-bold text-slate-800 bg-slate-50 border-b">Refunded Coupons</div>
                            <table className="w-full text-[10px]">
                                <thead className="bg-white text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-2 py-2 text-left">Passenger</th>
                                        <th className="px-2 py-2 text-left">Ticket</th>
                                        <th className="px-2 py-2 text-left">Coupon</th>
                                        <th className="px-2 py-2 text-left">Segment</th>
                                        <th className="px-2 py-2 text-left">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-slate-700">
                                    {refundPreview.selectedCoupons?.length ? refundPreview.selectedCoupons.map((coupon) => (
                                        <tr key={`refund-coupon-${coupon.id}`}>
                                            <td className="px-2 py-2">{coupon.passengerName}</td>
                                            <td className="px-2 py-2">{coupon.ticketNumber}</td>
                                            <td className="px-2 py-2">{coupon.couponNumber}</td>
                                            <td className="px-2 py-2">{coupon.route || coupon.segmentKey}</td>
                                            <td className="px-2 py-2">REFUND</td>
                                        </tr>
                                    )) : (
                                        <tr>
                                            <td className="px-2 py-2 text-slate-400" colSpan="5">No coupons selected for refund.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="border border-slate-200 rounded overflow-hidden">
                            <div className="px-2 py-2 text-[11px] font-bold text-slate-800 bg-slate-50 border-b">Passenger Refund Detail</div>
                            <table className="w-full text-[10px]">
                                <thead className="bg-white text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-2 py-2 text-left">Passenger</th>
                                        <th className="px-2 py-2 text-left">Type</th>
                                        <th className="px-2 py-2 text-right">Base fare</th>
                                        <th className="px-2 py-2 text-right">Tax</th>
                                        <th className="px-2 py-2 text-right">Penalty</th>
                                        <th className="px-2 py-2 text-right">Refundable</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-slate-700">
                                    {refundPreview.segments.flatMap((seg) => seg.passengers).length > 0 ? (
                                        refundPreview.segments.flatMap((seg) => seg.passengers).map((p, idx) => (
                                            <tr key={`refund-pass-${idx}`}>
                                                <td className="px-2 py-2">{p.name}</td>
                                                <td className="px-2 py-2">{p.type}</td>
                                                <td className="px-2 py-2 text-right">{formatMoney(p.baseFare)}</td>
                                                <td className="px-2 py-2 text-right">{formatMoney(p.tax)}</td>
                                                <td className="px-2 py-2 text-right">{formatMoney(p.penalty)}</td>
                                                <td className="px-2 py-2 text-right font-semibold">{formatMoney(p.refundable)}</td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td className="px-2 py-2 text-slate-400" colSpan="6">No passenger refund data.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Flight Footer */}
                    <div className="bg-gradient-to-r from-[#0f6a79] via-[#147a8c] to-[#0f6a79] text-white h-12 flex items-stretch no-print">
                        <div className="px-6 flex items-center gap-3 bg-[#147a8c]/40 min-w-[200px]">
                            <Plane size={18} />
                            <span className="font-bold text-sm tracking-wide">
                                {searchData?.route?.origin || 'DAC'} - {searchData?.route?.destination || 'DXB'}
                            </span>
                        </div>

                        <div className="px-6 flex items-center gap-2 flex-grow border-l border-white/20">
                            <span className="font-medium text-slate-200 text-xs uppercase">Departure</span>
                            <span className="font-bold text-sm">{formatDate(searchData?.date)}</span>
                        </div>

                        <div className="flex items-center">
                            <div className="px-6 h-full flex items-center bg-white/10 italic text-xs font-medium text-slate-100 relative">
                                <div className="absolute left-0 top-0 bottom-0 w-4 bg-[#147a8c] transform -skew-x-12 -ml-2"></div>
                                <span className="relative z-10">Option ends: 20/01/2026 12:08</span>
                            </div>
                            <button
                                onClick={() => { if (confirm('Are you sure you want to cancel?')) handleAction('Cancel Booking'); }}
                                className="h-full px-6 bg-rose-200 hover:bg-rose-300 text-rose-800 text-xs font-bold tracking-wide transition-colors border-l border-white/20"
                            >
                                Cancel booking
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            {isSeatMapModalOpen && (
                <div className="fixed inset-0 z-[112] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-7xl h-[90vh] overflow-hidden border border-slate-200 flex flex-col">
                        <div className="px-6 py-4 bg-[#147a8c] text-white flex items-center justify-between">
                            <div>
                                <div className="font-bold text-lg">Select Seats</div>
                                <div className="text-xs text-teal-50">Choose seats for selected passengers, then proceed to payment.</div>
                            </div>
                            <button
                                onClick={() => {
                                    setIsSeatMapModalOpen(false);
                                    setSeatMapDraftAncillary(null);
                                    setSeatAssignments({});
                                }}
                                className="text-white/80 hover:text-white"
                            >
                                <XCircle size={18} />
                            </button>
                        </div>
                        <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-4">
                            <div className="lg:col-span-1 border-r border-slate-200 p-4 overflow-y-auto bg-slate-50">
                                <div className="text-xs uppercase font-semibold text-slate-500 mb-3">Passengers</div>
                                <div className="space-y-2">
                                    {(seatMapDraftAncillary?.passengers || []).map((label) => (
                                        <div key={`seat-pax-${label}`} className="rounded-lg border border-slate-200 bg-white p-2 text-sm">
                                            <div className="font-semibold text-slate-700">{label}</div>
                                            <div className={`text-xs ${seatAssignments[label] ? 'text-emerald-600' : 'text-slate-500'}`}>
                                                Seat: {seatAssignments[label] || 'Not selected'}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div className="lg:col-span-3 h-full overflow-hidden">
                                <SeatMap
                                    activeTool={seatMapActiveTool}
                                    setActiveTool={setSeatMapActiveTool}
                                    seatLabels={seatMapLabels}
                                    setSeatLabels={setSeatMapLabels}
                                    onSeatSelect={handleSeatMapSelect}
                                    occupiedSeats={new Set(Object.values(seatAssignments))}
                                    pendingSeats={new Set()}
                                    passengers={seatMapPassengersPreview}
                                    showSidebar={false}
                                    minimal
                                    widthClass="w-full"
                                />
                            </div>
                        </div>
                        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-between items-center">
                            <button
                                onClick={() => {
                                    setIsSeatMapModalOpen(false);
                                    setSeatMapDraftAncillary(null);
                                    setSeatAssignments({});
                                }}
                                className="px-1.5 py-1 text-sm font-semibold text-slate-600 hover:text-slate-800"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSeatMapProceedToPayment}
                                className="px-1.5 py-1 text-sm font-semibold bg-[#147a8c] text-white rounded hover:bg-[#0f6a79]"
                            >
                                Submit Request
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {isPaymentModalOpen && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-xl overflow-hidden border border-slate-200">
                        <div className="px-6 py-4 bg-[#147a8c] text-white flex items-center justify-between">
                            <div className="font-bold text-lg">Cart Checkout</div>
                            <button
                                onClick={() => {
                                    setIsPaymentModalOpen(false);
                                    setSeatMapDraftAncillary(null);
                                    setSeatAssignments({});
                                }}
                                className="text-white/80 hover:text-white"
                            >
                                <XCircle size={18} />
                            </button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="text-sm text-slate-600">
                                Confirm one payment for all {cartItems.length} item(s) in the cart.
                            </div>
                            <div className="rounded-lg border border-slate-200 divide-y divide-slate-100 max-h-56 overflow-y-auto">
                                {cartItems.map((item) => (
                                    <div key={item.id} className="p-3 text-sm flex items-center justify-between gap-3">
                                        <div>
                                            <div className="flex items-center gap-1.5">
                                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${CART_KIND_BADGE_CLASS[item.kind] || 'bg-slate-100 text-slate-600'}`}>
                                                    {CART_KIND_LABELS[item.kind] || item.kind}
                                                </span>
                                                <span className="font-semibold">{item.label}</span>
                                            </div>
                                            <div className="text-xs text-slate-500 mt-0.5">
                                                {Array.isArray(item.passengers) && item.passengers.length > 1
                                                    ? `${item.passengers.length} passengers`
                                                    : (item.passenger || '-')} &middot; {item.segment || 'All'}
                                            </div>
                                        </div>
                                        <div className="font-semibold text-slate-800 whitespace-nowrap">
                                            {['SSR', 'SSR_REMOVE', 'SPLIT'].includes(item.kind) ? 'Free' : formatMoney(item.amount || 0)}
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <div className="rounded-lg border border-slate-200 p-3 flex items-center justify-between">
                                <div className="text-xs uppercase text-slate-500 font-semibold">Total</div>
                                <div className="text-2xl font-black text-slate-900">
                                    {formatMoney(cartItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0))}
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs font-semibold text-slate-600 mb-1 block">Payment Method</label>
                                    <select
                                        value={paymentForm.method}
                                        onChange={(e) => setPaymentForm((prev) => ({ ...prev, method: e.target.value }))}
                                        className="w-full h-6 border rounded px-1.5 text-[11px] bg-white"
                                    >
                                        <option>Cash</option>
                                        <option>Card</option>
                                        <option>Online</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-600 mb-1 block">Transaction ID</label>
                                    <input
                                        type="text"
                                        value={paymentForm.transactionId}
                                        onChange={(e) => setPaymentForm((prev) => ({ ...prev, transactionId: e.target.value }))}
                                        placeholder={paymentForm.method === 'Cash' ? 'Not required' : 'Enter transaction ID'}
                                        className="w-full h-6 border rounded px-1.5 text-[11px] bg-white"
                                        disabled={paymentForm.method === 'Cash'}
                                    />
                                </div>
                            </div>
                        </div>
                        {incompletePassengerNames.length > 0 && (
                            <div className="mx-6 mb-3 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                                Complete passenger details (name + DOB) before checkout: <span className="font-semibold">{incompletePassengerNames.join(', ')}</span>
                            </div>
                        )}
                        {incompleteApiPassengerNames.length > 0 && (
                            <div className="mx-6 mb-3 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                                International itinerary — passport &amp; visa details (with document images) required before ticketing: <span className="font-semibold">{incompleteApiPassengerNames.join(', ')}</span>
                            </div>
                        )}
                        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-between items-center">
                            <button
                                onClick={() => {
                                    setIsPaymentModalOpen(false);
                                    setSeatMapDraftAncillary(null);
                                    setSeatAssignments({});
                                }}
                                className="px-1.5 py-1 text-sm font-semibold text-slate-600 hover:text-slate-800"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleCartCheckout}
                                disabled={incompletePassengerNames.length > 0 || incompleteApiPassengerNames.length > 0}
                                className="px-1.5 py-1 text-sm font-semibold bg-[#147a8c] text-white rounded hover:bg-[#0f6a79] disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                {cartItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0) < 0 ? 'Confirm Refund' : 'Confirm Payment'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {isRefundModalOpen && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">

                        {/* ── Header ── */}
                        <div className="px-6 py-4 bg-gradient-to-r from-rose-600 to-rose-700 text-white flex items-center justify-between flex-shrink-0">
                            <div>
                                <div className="font-bold text-base tracking-wide flex items-center gap-2">
                                    <DollarSign size={16} /> Refund PNR — {pnrRef}
                                </div>
                                <div className="text-rose-200 text-xs mt-0.5">Select coupons below. Penalty deducts from base fare only; taxes and ancillaries are fully refundable.</div>
                            </div>
                            <button onClick={() => setIsRefundModalOpen(false)} className="text-white/70 hover:text-white transition-colors">
                                <XCircle size={20} />
                            </button>
                        </div>

                        {/* ── Body ── */}
                        <div className="flex-1 overflow-y-auto min-h-0">
                            <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] divide-y lg:divide-y-0 lg:divide-x divide-slate-200 h-full">

                                {/* ── LEFT: Coupon Selection ── */}
                                <div className="p-5 overflow-y-auto">
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Select Coupons to Refund</div>
                                        <div className="flex items-center gap-3">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const allCoupons = refundPreview.coupons || [];
                                                    const nextSeg = {};
                                                    const nextCpn = {};
                                                    allCoupons.forEach((c) => {
                                                        if (c.status !== 'REFUNDED') {
                                                            nextSeg[c.segmentKey] = true;
                                                            nextCpn[c.id] = true;
                                                        }
                                                    });
                                                    setRefundSegmentSelection(nextSeg);
                                                    setRefundCouponSelection(nextCpn);
                                                }}
                                                className="text-xs font-semibold text-blue-600 hover:text-blue-800"
                                            >
                                                Select All
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => { setRefundSegmentSelection({}); setRefundCouponSelection({}); }}
                                                className="text-xs font-semibold text-slate-400 hover:text-slate-600"
                                            >
                                                Clear
                                            </button>
                                        </div>
                                    </div>

                                    {refundPreview.coupons?.length ? (
                                        <div className="space-y-3">
                                            {Object.entries(
                                                refundPreview.coupons.reduce((acc, c) => {
                                                    const key = c.segmentKey;
                                                    if (!acc[key]) acc[key] = { route: c.route, coupons: [] };
                                                    acc[key].coupons.push(c);
                                                    return acc;
                                                }, {})
                                            ).map(([segKey, group]) => {
                                                const eligibleCoupons = group.coupons.filter((c) => c.status !== 'REFUNDED');
                                                const allSelected = eligibleCoupons.length > 0 && eligibleCoupons.every((c) => refundCouponSelection[c.id]);
                                                return (
                                                    <div key={`seg-grp-${segKey}`} className="rounded-xl border border-slate-200 overflow-hidden">
                                                        {/* Segment header row */}
                                                        <div className="bg-slate-800 text-white px-3 py-2 flex items-center justify-between">
                                                            <div className="flex items-center gap-2">
                                                                <Plane size={11} />
                                                                <span className="text-xs font-bold">{group.route || segKey}</span>
                                                            </div>
                                                            <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer select-none">
                                                                <input
                                                                    type="checkbox"
                                                                    className="accent-rose-500"
                                                                    checked={allSelected}
                                                                    disabled={eligibleCoupons.length === 0}
                                                                    onChange={(e) => {
                                                                        const checked = e.target.checked;
                                                                        setRefundSegmentSelection((prev) => ({ ...prev, [segKey]: checked }));
                                                                        setRefundCouponSelection((prev) => {
                                                                            const next = { ...prev };
                                                                            group.coupons.forEach((c) => {
                                                                                if (c.status !== 'REFUNDED') next[c.id] = checked;
                                                                            });
                                                                            return next;
                                                                        });
                                                                    }}
                                                                />
                                                                All
                                                            </label>
                                                        </div>

                                                        {/* Coupon rows */}
                                                        <div className="divide-y divide-slate-100">
                                                            {group.coupons.map((coupon) => {
                                                                const isRefunded = coupon.status === 'REFUNDED';
                                                                return (
                                                                    <label
                                                                        key={coupon.id}
                                                                        className={`flex items-center justify-between px-3 py-2.5 gap-3 cursor-pointer select-none transition-colors ${isRefunded ? 'opacity-50 cursor-not-allowed bg-slate-50' : 'hover:bg-rose-50/60'}`}
                                                                    >
                                                                        <div className="flex items-center gap-3 min-w-0">
                                                                            <input
                                                                                type="checkbox"
                                                                                className="accent-rose-600 flex-shrink-0"
                                                                                disabled={isRefunded}
                                                                                checked={!!refundCouponSelection[coupon.id]}
                                                                                onChange={(e) => {
                                                                                    const checked = e.target.checked;
                                                                                    setRefundCouponSelection((prev) => ({ ...prev, [coupon.id]: checked }));
                                                                                    if (!checked) setRefundSegmentSelection((prev) => ({ ...prev, [segKey]: false }));
                                                                                }}
                                                                            />
                                                                            <div className="min-w-0">
                                                                                <div className="text-xs font-semibold text-slate-800 truncate">{coupon.passengerName}</div>
                                                                                <div className="text-[10px] text-slate-500">
                                                                                    {coupon.passengerType} &nbsp;·&nbsp; TKT {coupon.ticketNumber} &nbsp;·&nbsp; CPN {coupon.couponNumber}
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                        <span className={`flex-shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full ${isRefunded ? 'bg-rose-100 text-rose-700' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                                                                            {coupon.status}
                                                                        </span>
                                                                    </label>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <div className="text-sm text-slate-400 italic">No coupons available for this PNR.</div>
                                    )}
                                </div>

                                {/* ── RIGHT: Breakdown + EMDs + Summary ── */}
                                <div className="p-5 space-y-5 overflow-y-auto">

                                    {/* Per-Passenger Fare Breakdown */}
                                    <div>
                                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3">Passenger Fare Breakdown</div>
                                        {refundPreview.segments.length === 0 ? (
                                            <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-400">
                                                Select coupons on the left to see the fare breakdown
                                            </div>
                                        ) : (
                                            <div className="space-y-3">
                                                {refundPreview.segments.map((seg) => (
                                                    <div key={`bkdn-${seg.key}`} className="rounded-xl border border-slate-200 overflow-hidden">
                                                        <div className="bg-slate-800 text-white px-3 py-2 flex items-center gap-2 text-xs font-bold">
                                                            <Plane size={11} /> {seg.route}
                                                        </div>
                                                        <table className="w-full text-xs">
                                                            <thead>
                                                                <tr className="bg-slate-50 text-[10px] font-bold uppercase text-slate-400">
                                                                    <th className="px-3 py-1.5 text-left">Passenger</th>
                                                                    <th className="px-3 py-1.5 text-right">Base Fare</th>
                                                                    <th className="px-3 py-1.5 text-right">Tax</th>
                                                                    <th className="px-3 py-1.5 text-right text-rose-500">Penalty</th>
                                                                    <th className="px-3 py-1.5 text-right text-emerald-600">Refundable</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody className="divide-y divide-slate-100">
                                                                {seg.passengers.map((p, pIdx) => (
                                                                    <tr key={`pax-${pIdx}`} className="hover:bg-slate-50/60">
                                                                        <td className="px-3 py-2.5">
                                                                            <div className="font-semibold text-slate-800">{p.name}</div>
                                                                            <div className="text-[10px] text-slate-400 mt-0.5">{p.type}</div>
                                                                        </td>
                                                                        <td className="px-3 py-2.5 text-right text-slate-700 font-medium">{formatMoney(p.baseFare)}</td>
                                                                        <td className="px-3 py-2.5 text-right text-slate-700 font-medium">{formatMoney(p.tax)}</td>
                                                                        <td className="px-3 py-2.5 text-right text-rose-600 font-medium">
                                                                            {p.penalty > 0 ? `-${formatMoney(p.penalty)}` : '—'}
                                                                        </td>
                                                                        <td className="px-3 py-2.5 text-right font-bold text-emerald-700">{formatMoney(p.refundable)}</td>
                                                                    </tr>
                                                                ))}
                                                            </tbody>
                                                            <tfoot>
                                                                <tr className="bg-slate-100 border-t border-slate-200 text-xs font-bold text-slate-700">
                                                                    <td className="px-3 py-2 text-slate-500 font-semibold">Segment Total</td>
                                                                    <td className="px-3 py-2 text-right">{formatMoney(seg.baseFare)}</td>
                                                                    <td className="px-3 py-2 text-right">{formatMoney(seg.tax)}</td>
                                                                    <td className="px-3 py-2 text-right text-rose-600">
                                                                        {seg.penalty > 0 ? `-${formatMoney(seg.penalty)}` : '—'}
                                                                    </td>
                                                                    <td className="px-3 py-2 text-right text-emerald-700">{formatMoney(seg.refundable)}</td>
                                                                </tr>
                                                            </tfoot>
                                                        </table>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {/* Ancillaries & EMDs */}
                                    {(emdRecords.length > 0 || ancillaries.length > 0) && (
                                        <div>
                                            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3">Ancillaries & EMD Records</div>
                                            <div className="rounded-xl border border-slate-200 overflow-hidden">
                                                <table className="w-full text-xs">
                                                    <thead>
                                                        <tr className="bg-slate-50 text-[10px] font-bold uppercase text-slate-400">
                                                            <th className="px-3 py-1.5 text-left">EMD / Service</th>
                                                            <th className="px-3 py-1.5 text-left">Passenger</th>
                                                            <th className="px-3 py-1.5 text-left">Segment</th>
                                                            <th className="px-3 py-1.5 text-right">Amount</th>
                                                            <th className="px-3 py-1.5 text-center">Status</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100">
                                                        {emdRecords.map((emd, idx) => (
                                                            <tr key={emd.code || `emd-${idx}`} className="hover:bg-slate-50/60">
                                                                <td className="px-3 py-2.5">
                                                                    <div className="font-mono font-semibold text-slate-700 text-[11px]">{emd.code}</div>
                                                                    <div className="text-[10px] text-slate-400 mt-0.5">{emd.type || 'Ancillary'}</div>
                                                                </td>
                                                                <td className="px-3 py-2.5 text-slate-600">{emd.passenger || '—'}</td>
                                                                <td className="px-3 py-2.5 text-slate-600">{emd.segment || 'All'}</td>
                                                                <td className="px-3 py-2.5 text-right font-semibold text-slate-700">{formatMoney(emd.amount)}</td>
                                                                <td className="px-3 py-2.5 text-center">
                                                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${emd.status === 'VOID' ? 'bg-rose-100 text-rose-700' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                                                                        {emd.status || 'ISSUED'}
                                                                    </span>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                        {ancillaries
                                                            .filter((a) => !emdRecords.find((e) => e.ancillaryId === a.id))
                                                            .map((anc, idx) => (
                                                                <tr key={anc.id || `anc-${idx}`} className="hover:bg-slate-50/60">
                                                                    <td className="px-3 py-2.5">
                                                                        <div className="font-semibold text-slate-700">{anc.type}</div>
                                                                        <div className="text-[10px] text-slate-400 mt-0.5">{anc.paymentMethod || '—'}</div>
                                                                    </td>
                                                                    <td className="px-3 py-2.5 text-slate-600">{anc.passenger || '—'}</td>
                                                                    <td className="px-3 py-2.5 text-slate-600">{anc.segment || 'All'}</td>
                                                                    <td className="px-3 py-2.5 text-right font-semibold text-slate-700">{formatMoney(anc.amount)}</td>
                                                                    <td className="px-3 py-2.5 text-center">
                                                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                                                                            INCLUDED
                                                                        </span>
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                    </tbody>
                                                    {(emdRecords.length > 0 || ancillaries.length > 0) && (
                                                        <tfoot>
                                                            <tr className="bg-slate-50 border-t border-slate-200 text-xs font-bold text-slate-700">
                                                                <td colSpan={3} className="px-3 py-2 text-slate-500 font-semibold">Total Ancillaries</td>
                                                                <td className="px-3 py-2 text-right">{formatMoney(refundPreview.otherChargesTotal)}</td>
                                                                <td />
                                                            </tr>
                                                        </tfoot>
                                                    )}
                                                </table>
                                            </div>
                                        </div>
                                    )}

                                    {/* Summary box */}
                                    <div className="rounded-2xl border-2 border-rose-200 bg-gradient-to-br from-rose-50 to-white p-5">
                                        <div className="text-[11px] font-bold uppercase tracking-wider text-rose-500 mb-4">Refund Summary</div>
                                        <div className="space-y-2.5 text-sm">
                                            <div className="flex justify-between text-slate-600">
                                                <span>Base Fare</span>
                                                <span className="font-medium">{formatMoney(refundPreview.baseFareTotal)}</span>
                                            </div>
                                            <div className="flex justify-between text-slate-600">
                                                <span>Taxes & Fees</span>
                                                <span className="font-medium">{formatMoney(refundPreview.taxTotal)}</span>
                                            </div>
                                            {refundPreview.otherChargesTotal > 0 && (
                                                <div className="flex justify-between text-slate-600">
                                                    <span>Ancillaries & Services</span>
                                                    <span className="font-medium">{formatMoney(refundPreview.otherChargesTotal)}</span>
                                                </div>
                                            )}
                                            <div className="flex justify-between text-rose-600 font-semibold">
                                                <span>Penalty (base fare)</span>
                                                <span>-{formatMoney(refundPreview.penaltyTotal)}</span>
                                            </div>
                                            <div className="border-t-2 border-rose-200 pt-3 flex justify-between items-baseline">
                                                <span className="text-sm font-bold text-rose-700">Total Refundable</span>
                                                <span className="text-2xl font-black text-rose-700 tracking-tight">{formatMoney(refundPreview.refundableTotal)}</span>
                                            </div>
                                            <div className="text-[10px] text-rose-400 text-right">{currencyCode}</div>
                                            {refundPreview.selectedCoupons?.length > 0 && (
                                                <div className="text-[10px] text-right">
                                                    {refundPreview.loadingEngine ? <span className="text-slate-400">Asking Pricing for the refund…</span>
                                                        : refundPreview.engine ? <span className="text-slate-500">Refund quoted by Pricing{refundPreview.engine.prorated ? ' (part of the ticket)' : ''}</span>
                                                            : <IndicativeFareBadge show note={refundPreview.indicativeReason || 'Pricing could not quote this refund: indicative amount'} />}
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                </div>
                            </div>
                        </div>

                        {/* ── Footer ── */}
                        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-between items-center flex-shrink-0">
                            <button
                                onClick={() => setIsRefundModalOpen(false)}
                                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-white text-sm font-semibold transition-colors"
                            >
                                Cancel
                            </button>
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={handlePrintRefund}
                                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-sm font-semibold flex items-center gap-2 transition-colors"
                                >
                                    <Printer size={14} /> Print Receipt
                                </button>
                                <button
                                    onClick={handleAddRefundToCart}
                                    disabled={!refundPreview.selectedCoupons?.length}
                                    className={`px-5 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-colors ${!refundPreview.selectedCoupons?.length ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-rose-600 text-white hover:bg-rose-700 shadow-sm shadow-rose-200'}`}
                                >
                                    <ShoppingCart size={14} /> Add to Cart
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {isSplitModalOpen && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200">
                        <div className="px-6 py-4 bg-slate-800 text-white flex items-center justify-between">
                            <div className="font-bold text-lg">Split PNR</div>
                            <button
                                onClick={() => setIsSplitModalOpen(false)}
                                className="text-white/80 hover:text-white"
                            >
                                <XCircle size={18} />
                            </button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="text-sm text-slate-600">
                                Select passengers to move to a new PNR. Related SSR, ancillaries, EMD, coupons and fare breakdown will move with them.
                            </div>
                            <div className="grid grid-cols-1 gap-2 text-sm">
                            {currentPassengers.map((p, idx) => {
                                const nameOf = (pax, i) => `${pax?.firstName || ''} ${pax?.lastName || ''}`.trim() || `Passenger ${i + 1}`;
                                const paxIdOf = (pax, i) => pax?.paxId || `PAX${i + 1}`;
                                const name = nameOf(p, idx);
                                const paxId = paxIdOf(p, idx);
                                const detail = passengerSplitDetails[idx] || { fare: 0, tax: 0, ssrs: [], ancillaries: [], emds: [] };
                                const total = (Number(detail.fare) || 0) + (Number(detail.tax) || 0);
                                const ssrLabels = detail.ssrs.map((s) => s.code || s.ssrCode || s.type || 'SSR').filter(Boolean);
                                const ancLabels = detail.ancillaries.map((a) => a.type || a.code || 'Ancillary').filter(Boolean);
                                const emdLabels = detail.emds.map((e) => e.code || e.emdNumber || 'EMD').filter(Boolean);
                                const isInfant = String(p?.type || '').toLowerCase().startsWith('infant');
                                const linkedAdultIdx = Number.isFinite(p?.linkedAdultIndex) ? Number(p.linkedAdultIndex) : null;
                                const linkedAdultName = Number.isFinite(linkedAdultIdx)
                                    ? `${nameOf(currentPassengers[linkedAdultIdx], linkedAdultIdx)} (${paxIdOf(currentPassengers[linkedAdultIdx], linkedAdultIdx)})`
                                    : '-';
                                const dependentInfants = passengerDependencies.infantByAdult.get(idx) || [];
                                const dependentInfantNames = dependentInfants.map((infIdx) => (
                                    `${nameOf(currentPassengers[infIdx], infIdx)} (${paxIdOf(currentPassengers[infIdx], infIdx)})`
                                ));
                                return (
                                        <label key={`split-pax-${paxId}`} className="flex items-center justify-between gap-4 border border-slate-100 rounded px-3 py-2">
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="checkbox"
                                                    checked={!!splitSelection[String(idx)]}
                                                    onChange={(e) => toggleSplitPassengerSelection(idx, e.target.checked)}
                                                />
                                                <div>
                                                    <div className="font-semibold text-slate-700 flex items-center gap-1.5">
                                                        <span>{name}</span>
                                                        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[10px] font-bold">
                                                            {paxId}
                                                        </span>
                                                    </div>
                                                    <div className="text-[11px] text-slate-500">{p.type || '-'}</div>
                                                    <div className="text-[10px] text-amber-700">
                                                        {isInfant
                                                            ? `Depends on Adult: ${linkedAdultName}`
                                                            : (dependentInfants.length
                                                                ? `Dependent Infant: ${dependentInfantNames.join(', ')}`
                                                                : 'Dependent Infant: -')}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex flex-col items-end gap-1 text-[11px] text-slate-600">
                                                <div className="flex items-center gap-3">
                                                    <span className="font-semibold text-slate-700">Fare</span>
                                                    <span>{formatMoney(detail.fare)}</span>
                                                    <span className="font-semibold text-slate-700">Tax</span>
                                                    <span>{formatMoney(detail.tax)}</span>
                                                    <span className="font-semibold text-slate-700">Total</span>
                                                    <span className="text-slate-900 font-bold">{formatMoney(total)}</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                                                        SSR {detail.ssrs.length}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                                                        Anc {detail.ancillaries.length}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                                                        EMD {detail.emds.length}
                                                    </span>
                                                </div>
                                                {(ssrLabels.length || ancLabels.length || emdLabels.length) ? (
                                                    <div className="text-[10px] text-slate-500 text-right">
                                                        {ssrLabels.length ? `SSR: ${ssrLabels.join(', ')}` : 'SSR: -'}
                                                        {ancLabels.length ? ` | Anc: ${ancLabels.join(', ')}` : ' | Anc: -'}
                                                        {emdLabels.length ? ` | EMD: ${emdLabels.join(', ')}` : ' | EMD: -'}
                                                    </div>
                                                ) : (
                                                    <div className="text-[10px] text-slate-400 text-right">SSR: - | Anc: - | EMD: -</div>
                                                )}
                                            </div>
                                        </label>
                                );
                            })}
                            </div>
                        </div>
                        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-between items-center">
                            <button
                                onClick={() => setIsSplitModalOpen(false)}
                                className="px-1.5 py-1 text-sm font-semibold text-slate-600 hover:text-slate-800"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSplitConfirm}
                                className="px-1.5 py-1 text-sm font-semibold bg-slate-800 text-white rounded hover:bg-slate-900 inline-flex items-center gap-1"
                            >
                                <ShoppingCart size={13} /> Add to Cart
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {isTimeLimitModalOpen && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
                        <div className={`px-6 py-4 text-white flex items-center justify-between ${isAnyTimeLimitExpired ? 'bg-rose-600' : 'bg-slate-800'}`}>
                            <div className="flex items-center gap-2 font-bold text-lg">
                                <Clock size={18} />
                                Update Time Limit
                            </div>
                            <button
                                onClick={() => setIsTimeLimitModalOpen(false)}
                                className="text-white/80 hover:text-white"
                            >
                                <XCircle size={18} />
                            </button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="text-sm text-slate-600">
                                Setting a new time limit replaces the current one.
                            </div>
                            <div className="space-y-3">
                                {activeTimeLimit && (
                                    <div className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 space-y-1">
                                        <div>Current: <span className="font-semibold text-slate-700">{activeTimeLimit.city}</span> — {new Date(activeTimeLimit.dateTime).toLocaleString()}</div>
                                        <TimeLimitZones dateTime={activeTimeLimit.dateTime} city={activeTimeLimit.city} />
                                    </div>
                                )}
                                <div>
                                    <label className="text-xs font-semibold text-slate-600 mb-1 block">City</label>
                                    <input
                                        type="text"
                                        value={newTimeLimit.city}
                                        onChange={(e) => setNewTimeLimit((prev) => ({ ...prev, city: e.target.value }))}
                                        className="w-full h-8 border rounded px-2 text-sm bg-white"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-600 mb-1 block">New Date / Time</label>
                                    <input
                                        type="datetime-local"
                                        value={newTimeLimit.dateTime}
                                        onChange={(e) => setNewTimeLimit((prev) => ({ ...prev, dateTime: e.target.value }))}
                                        className="w-full h-8 border rounded px-2 text-sm bg-white"
                                    />
                                </div>
                                <TimeLimitZones dateTime={newTimeLimit.dateTime} city={newTimeLimit.city} />
                                <div>
                                    <label className="text-xs font-semibold text-slate-600 mb-1 block">Remarks</label>
                                    <input
                                        type="text"
                                        value={newTimeLimit.remarks}
                                        onChange={(e) => setNewTimeLimit((prev) => ({ ...prev, remarks: e.target.value }))}
                                        className="w-full h-8 border rounded px-2 text-sm bg-white"
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-between items-center">
                            <button
                                onClick={() => setIsTimeLimitModalOpen(false)}
                                className="px-3 py-1.5 text-sm font-semibold text-slate-600 hover:text-slate-800"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleTimeLimitModalSave}
                                disabled={!newTimeLimit.dateTime}
                                className={`px-4 py-1.5 text-sm font-semibold rounded transition-colors ${ !newTimeLimit.dateTime ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-slate-800 text-white hover:bg-slate-900' }`}
                            >
                                Update Time Limit
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {isAncillaryPassengerModalOpen && !editingAncillaryId && (
                <div className="fixed inset-0 z-[115] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
                        <div className="px-5 py-4 bg-slate-800 text-white flex items-center justify-between">
                            <div className="font-bold text-sm uppercase tracking-wide">Select Passengers</div>
                            <button
                                type="button"
                                onClick={() => setIsAncillaryPassengerModalOpen(false)}
                                className="text-white/80 hover:text-white"
                            >
                                <XCircle size={18} />
                            </button>
                        </div>
                        <div className="p-4 space-y-3">
                            <div className="flex items-center justify-between">
                                <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                                    <input
                                        type="checkbox"
                                        checked={ancillarySelectAllPassengers}
                                        onChange={(e) => {
                                            const checked = e.target.checked;
                                            setAncillarySelectAllPassengers(checked);
                                            if (checked) setAncillarySelectedPassengers({});
                                        }}
                                        className="h-4 w-4"
                                    />
                                    All Passengers
                                </label>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setAncillarySelectAllPassengers(false);
                                        setAncillarySelectedPassengers({});
                                    }}
                                    className="text-xs font-semibold text-slate-500 hover:text-slate-700"
                                >
                                    Clear
                                </button>
                            </div>
                            <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-lg p-3 space-y-2">
                                {passengerOptions.length ? passengerOptions.map((p) => (
                                    <label key={`anc-modal-pax-${p.id}`} className="flex items-center gap-2 text-sm text-slate-700">
                                        <input
                                            type="checkbox"
                                            checked={ancillarySelectAllPassengers ? true : !!ancillarySelectedPassengers[p.label]}
                                            disabled={ancillarySelectAllPassengers}
                                            onChange={(e) => {
                                                const checked = e.target.checked;
                                                setAncillarySelectedPassengers((prev) => ({ ...prev, [p.label]: checked }));
                                            }}
                                            className="h-4 w-4"
                                        />
                                        <span>{p.label}</span>
                                    </label>
                                )) : (
                                    <div className="text-xs text-slate-400">No passengers available.</div>
                                )}
                            </div>
                            <div className="text-xs text-slate-500">
                                Selected: {selectedAncillaryPassengers.length}
                            </div>
                        </div>
                        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setIsAncillaryPassengerModalOpen(false)}
                                className="px-1.5 py-1 text-sm font-semibold bg-slate-800 text-white rounded hover:bg-slate-900"
                            >
                                Done
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {isCustomerDetailsModalOpen && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden border border-slate-200">
                        <div className="px-6 py-4 bg-slate-800 text-white flex items-center justify-between">
                            <div className="flex items-center gap-2 font-bold text-lg">
                                <User size={18} />
                                Customer Details
                            </div>
                            <button
                                onClick={() => setIsCustomerDetailsModalOpen(false)}
                                className="text-white/80 hover:text-white"
                            >
                                <XCircle size={18} />
                            </button>
                        </div>
                        <div className="p-6 space-y-3 text-sm">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-500 flex items-center justify-center flex-shrink-0">
                                    <User size={16} />
                                </div>
                                <div className="min-w-0">
                                    <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Name</div>
                                    <div className="font-bold text-slate-800 truncate">{customerName}</div>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-500 flex items-center justify-center flex-shrink-0">
                                    <PhoneCall size={16} />
                                </div>
                                <div className="min-w-0">
                                    <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Contact</div>
                                    <div className="font-bold text-slate-800 truncate">{contactInfo}</div>
                                </div>
                            </div>
                            {(pnrData?.contactInfo?.email || pnrData?.customer?.email || customerData?.email) && (
                                <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center flex-shrink-0">
                                        <FileText size={16} />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Email</div>
                                        <div className="font-bold text-slate-800 truncate">{pnrData?.contactInfo?.email || pnrData?.customer?.email || customerData?.email}</div>
                                    </div>
                                </div>
                            )}
                            {pnrData?.agencyId && (
                                <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center flex-shrink-0">
                                        <Layers size={16} />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Agency</div>
                                        <div className="font-bold text-slate-800 truncate">{pnrData.agencyId}</div>
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end">
                            <button
                                onClick={() => setIsCustomerDetailsModalOpen(false)}
                                className="px-4 py-1.5 text-sm font-semibold bg-slate-800 text-white rounded hover:bg-slate-900"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {isUploadDocumentsModalOpen && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200 max-h-[85vh] flex flex-col">
                        <div className="px-6 py-4 bg-slate-800 text-white flex items-center justify-between flex-shrink-0">
                            <div className="flex items-center gap-2 font-bold text-lg">
                                <Upload size={18} />
                                Upload Documents
                            </div>
                            <button
                                onClick={() => {
                                    setIsUploadDocumentsModalOpen(false);
                                    setDocumentUploadDrafts([]);
                                }}
                                className="text-white/80 hover:text-white"
                            >
                                <XCircle size={18} />
                            </button>
                        </div>
                        <div className="p-6 space-y-4 overflow-y-auto flex-1">
                            <div>
                                <input
                                    ref={documentUploadInputRef}
                                    type="file"
                                    multiple
                                    className="hidden"
                                    onChange={handleDocumentDraftFilesSelected}
                                />
                                <button
                                    type="button"
                                    disabled={isReadingDocuments}
                                    onClick={() => documentUploadInputRef.current?.click()}
                                    className="w-full flex items-center justify-center gap-2 border-2 border-dashed border-slate-300 rounded-lg py-4 text-sm font-semibold text-slate-500 hover:border-indigo-300 hover:text-indigo-600 hover:bg-indigo-50/50 transition-colors disabled:opacity-60"
                                >
                                    {isReadingDocuments ? (
                                        <><RefreshCw size={15} className="animate-spin" /> Reading file(s)...</>
                                    ) : (
                                        <><Upload size={15} /> Choose file(s) to upload</>
                                    )}
                                </button>
                            </div>

                            {documentUploadDrafts.length > 0 && (
                                <div className="space-y-2">
                                    <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                                        Ready to Upload ({documentUploadDrafts.length})
                                    </div>
                                    {documentUploadDrafts.map((draft) => (
                                        <div key={draft.id} className="border border-slate-200 rounded-lg p-2.5 space-y-1.5">
                                            <div className="flex items-center gap-2">
                                                <FileText size={14} className="text-slate-400 flex-shrink-0" />
                                                <span className="text-sm font-semibold text-slate-700 truncate flex-1">{draft.name}</span>
                                                <span className="text-[10px] text-slate-400 flex-shrink-0">{Math.max(1, Math.round(draft.size / 1024))} KB</span>
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveDocumentDraft(draft.id)}
                                                    className="text-slate-400 hover:text-rose-500 flex-shrink-0"
                                                    title="Remove"
                                                >
                                                    <XCircle size={14} />
                                                </button>
                                            </div>
                                            <input
                                                type="text"
                                                value={draft.description}
                                                onChange={(e) => handleDocumentDraftDescriptionChange(draft.id, e.target.value)}
                                                placeholder="Description (e.g. Passport copy, Visa, NID)"
                                                className="w-full h-7 border rounded px-2 text-xs bg-white"
                                            />
                                        </div>
                                    ))}
                                </div>
                            )}

                            {documents.length > 0 && (
                                <div className="space-y-2 pt-2 border-t border-slate-100">
                                    <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                                        Uploaded Documents ({documents.length})
                                    </div>
                                    {documents.map((doc) => (
                                        <div key={doc.id} className="flex items-center gap-2 border border-slate-100 rounded-lg px-2.5 py-2 bg-slate-50">
                                            <FileText size={14} className="text-slate-400 flex-shrink-0" />
                                            <div className="min-w-0 flex-1">
                                                <div className="text-sm font-semibold text-slate-700 truncate">{doc.name}</div>
                                                <div className="text-[10px] text-slate-500 truncate">
                                                    {doc.description || 'No description'} — {new Date(doc.uploadedAt).toLocaleString()}
                                                </div>
                                            </div>
                                            <a
                                                href={doc.dataUrl}
                                                download={doc.name}
                                                className="text-slate-400 hover:text-indigo-600 flex-shrink-0"
                                                title="View / Download"
                                            >
                                                <Eye size={14} />
                                            </a>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteDocument(doc.id)}
                                                className="text-slate-400 hover:text-rose-500 flex-shrink-0"
                                                title="Delete"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {!documentUploadDrafts.length && !documents.length && (
                                <div className="text-sm text-slate-400 text-center py-2">No documents uploaded yet.</div>
                            )}
                        </div>
                        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-between items-center flex-shrink-0">
                            <button
                                onClick={() => {
                                    setIsUploadDocumentsModalOpen(false);
                                    setDocumentUploadDrafts([]);
                                }}
                                className="px-3 py-1.5 text-sm font-semibold text-slate-600 hover:text-slate-800"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleUploadDocuments}
                                disabled={!documentUploadDrafts.length}
                                className={`px-4 py-1.5 text-sm font-semibold rounded transition-colors ${ !documentUploadDrafts.length ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-slate-800 text-white hover:bg-slate-900' }`}
                            >
                                Upload {documentUploadDrafts.length > 0 ? `${documentUploadDrafts.length} ` : ''}Document{documentUploadDrafts.length === 1 ? '' : 's'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Booking History Modal */}
            <BookingHistoryModal
                pnr={pnrRef}
                history={pnrData?.bookingHistory || []}
                isOpen={isHistoryModalOpen}
                onClose={() => setIsHistoryModalOpen(false)}
                currentUser={user}
            />
        </div>
    );
};

export default BookingManagement;

