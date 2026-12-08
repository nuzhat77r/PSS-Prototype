import React, { useEffect, useState } from 'react';
import { PlaneTakeoff, PlaneLanding, Calendar, ArrowRightLeft, Search, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../utils/AuthContext';
import TravelerSelector from './TravelerSelector';
import AvailabilityOptions from './AvailabilityOptions';
import { useInventoryAirports } from '../services/inventory';

const formatAirportOption = (airport) => `${airport.code} - ${airport.city}, ${airport.country}`;

// Airport <option>s grouped for a dropdown. Every active operating airport in Inventory is listed. For a
// destination (`from` = the chosen origin) that origin's City Pairs and scheduled routes come first.
// Otherwise airports with routes come first, then every other active airport.
const airportOptionGroups = (airports, keyPrefix, from) => {
    const origin = from && airports.find((a) => a.code === from);
    const partners = new Set(origin ? [...(origin.cityPairPartners || []), ...(origin.scheduledTo || [])] : []);
    const groups = origin
        ? [
            [`City pairs and routes from ${origin.code}`, airports.filter((a) => partners.has(a.code))],
            ['Other airports with routes', airports.filter((a) => !partners.has(a.code) && a.hasRoutes && a.code !== from)],
            ['Other active airports', airports.filter((a) => !partners.has(a.code) && !a.hasRoutes && a.code !== from)],
        ]
        : [
            ['Airports with routes', airports.filter((a) => a.hasRoutes)],
            ['Other active airports', airports.filter((a) => !a.hasRoutes)],
        ];
    return groups.filter(([, list]) => list.length).map(([label, list]) => (
        <optgroup key={`${keyPrefix}-${label}`} label={label}>
            {list.map((airport) => (
                <option key={`${keyPrefix}-${airport.code}`} value={airport.code}>{formatAirportOption(airport)}</option>
            ))}
        </optgroup>
    ));
};
const CABIN_OPTIONS = ['Any Cabin', 'Economy', 'Business', 'Premium Economy', 'First Class'];

const getLocalYMD = (dateString) => {
    if (!dateString) return '';
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

// Default dates shown before the user picks their own — anchored to today (not a fixed
// calendar date) so the form never shows a stale year once time has moved on.
const addDays = (days) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d;
};
const formatDisplayDate = (date) => {
    const day = date.getDate();
    const month = date.toLocaleString('en-US', { month: 'short' });
    return `${day} ${month} ${date.getFullYear()}`;
};

const SearchForm = ({ onSearch, initialData }) => {
    const { user } = useAuth();
    // Airports the Inventory module's active flight schedules serve.
    const { airports: AIRPORT_OPTIONS, error: airportsError } = useInventoryAirports();
    const isAgency = user?.role === 'AGENCY' || user?.role === 'CORPORATE';

    const [activeTab, setActiveTab] = useState('One Way');
    const [flightDetails, setFlightDetails] = useState({
        origin: 'DAC',
        destination: 'CXB',
        departure: formatDisplayDate(addDays(7)),
        returnDate: formatDisplayDate(addDays(10)),
        // Default Multi-City Segments
        segments: [
            { origin: 'DAC', destination: 'CGP', date: getLocalYMD(addDays(7)) },
            { origin: 'CGP', destination: 'DAC', date: getLocalYMD(addDays(12)) }
        ]
    });

    const [travelers, setTravelers] = useState({
        adults: 1,
        children: 0,
        infants: 0
    });

    const handleSwap = () => {
        setFlightDetails(prev => ({
            ...prev,
            origin: prev.destination,
            destination: prev.origin
        }));
    };

    const handleTravelerUpdate = (type, delta) => {
        setTravelers(prev => ({
            ...prev,
            [type]: Math.max(0, prev[type] + delta)
        }));
    };

    const [options, setOptions] = useState({
        promoCode: '',
        fareType: 'Public Fares',
        currency: 'BDT',
        cabinClass: 'Any Cabin',
        displayRealAvailability: isAgency ? false : false,
        showClosedRbd: true,
        nonStopOnly: isAgency ? true : false,
    });

    const [isGroup, setIsGroup] = useState(false);

    const [initialized, setInitialized] = useState(false);
    useEffect(() => {
        if (!initialData || initialized) return;
        if (initialData.type) setActiveTab(initialData.type);
        if (initialData.route) {
            setFlightDetails((prev) => ({
                ...prev,
                origin: initialData.route.origin || prev.origin,
                destination: initialData.route.destination || prev.destination,
            }));
        }
        if (initialData.date) {
            setFlightDetails((prev) => ({ ...prev, departure: initialData.date }));
        }
        if (initialData.returnDate) {
            setFlightDetails((prev) => ({ ...prev, returnDate: initialData.returnDate }));
        }
        if (initialData.segments) {
            setFlightDetails((prev) => ({ ...prev, segments: initialData.segments }));
        }
        if (initialData.passengers) {
            setTravelers(initialData.passengers);
        }
        if (initialData.options) {
            setOptions((prev) => ({ ...prev, ...initialData.options, cabinClass: initialData.options.cabinClass || prev.cabinClass }));
        }
        setInitialized(true);
    }, [initialData, initialized]);

    const handleSearch = () => {
        const totalPax = travelers.adults + travelers.children + travelers.infants;
        const searchData = {
            type: activeTab,
            route: { origin: flightDetails.origin, destination: flightDetails.destination },
            date: flightDetails.departure,
            returnDate: flightDetails.returnDate,
            segments: flightDetails.segments, // Include Multi-City segments
            passengers: travelers,
            totalPax,
            isGroup, // Group PNR flag
            options // Include options (currency, etc)
        };

        if (onSearch) {
            onSearch(searchData);
        } else {
            // Fallback for testing purely the form
            alert(`
                Searching Flights:
                ------------------
                Type: ${activeTab}
                Route: ${flightDetails.origin} -> ${flightDetails.destination}
                Date: ${flightDetails.departure}
                Passengers: ${totalPax}
                Group PNR: ${isGroup ? 'Yes' : 'No'}
                Currency: ${options.currency}
                Cabin: ${options.cabinClass}
            `);
        }
    };

    const tabs = ['One Way', 'Round Trip', 'Multi-City'];

    return (
        <div className="rounded-2xl border border-white/70 bg-white/75 backdrop-blur-lg shadow-[0_20px_55px_-35px_rgba(2,132,199,0.55)] p-5 md:p-6 text-gray-700" style={{ fontFamily: '"Segoe UI", Inter, sans-serif' }}>
            {airportsError && (
                <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    Can't reach the Inventory module, so there are no airports or flights to search. Start it with start-all.bat and reload.
                </div>
            )}
            {/* Tabs */}
            <div className="flex items-center gap-2 border-b border-slate-200/70 mb-6 pb-2">
                {tabs.map(tab => (
                    <button
                        key={tab}
                        type="button"
                        onClick={() => setActiveTab(tab)}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${activeTab === tab
                            ? 'text-gray-800 bg-gray-100 border border-gray-300'
                            : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100 border border-transparent'
                            }`}
                        style={{ fontFamily: 'inherit' }}
                    >
                        {tab}
                    </button>
                ))}
            </div>

            <div className="flex flex-col lg:flex-row gap-8">
                {/* Left Column: Flight Details */}
                <div className="flex-1">
                    <div className="flex flex-col gap-4 rounded-xl border border-slate-100 bg-white/70 p-4">
                        {activeTab === 'Multi-City' ? (
                            // Multi-City View
                            <div className="space-y-3">
                                {flightDetails.segments?.map((segment, index) => (
                                    <div key={index} className="rounded-lg border border-slate-200 bg-slate-50/70 p-2 relative">
                                        <div className="text-[10px] font-bold text-cyan-700 uppercase tracking-wider mb-1">Flight {index + 1}</div>
                                        {index >= 2 && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const newSegments = flightDetails.segments.filter((_, i) => i !== index);
                                                    setFlightDetails({ ...flightDetails, segments: newSegments });
                                                }}
                                                className="absolute top-2 right-2 p-1 rounded-md border border-red-200 text-red-500 bg-white hover:bg-red-50"
                                                title={`Delete Flight ${index + 1}`}
                                            >
                                                <Trash2 size={13} />
                                            </button>
                                        )}
                                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
                                            <div>
                                                    <label className="block text-[11px] text-[var(--text-main)] font-medium mb-1 uppercase tracking-wide">Departure Airport</label>
                                                <div className="relative group">
                                                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                                                        <PlaneTakeoff size={18} />
                                                    </div>
                                                    <select
                                                        value={segment.origin}
                                                        onChange={(e) => {
                                                            const newSegments = [...flightDetails.segments];
                                                            newSegments[index].origin = e.target.value;
                                                            setFlightDetails({ ...flightDetails, segments: newSegments });
                                                        }}
                                                        className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 transition-shadow outline-none focus:border-cyan-400 bg-white"
                                                    >
                                                        {airportOptionGroups(AIRPORT_OPTIONS, `seg-origin-${index}`)}
                                                    </select>
                                                </div>
                                            </div>
                                            <div>
                                                    <label className="block text-[11px] text-[var(--text-main)] font-medium mb-1 uppercase tracking-wide">Arrival Airport</label>
                                                <div className="relative group">
                                                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                                                        <PlaneLanding size={18} />
                                                    </div>
                                                    <select
                                                        value={segment.destination}
                                                        onChange={(e) => {
                                                            const newSegments = [...flightDetails.segments];
                                                            newSegments[index].destination = e.target.value;
                                                            setFlightDetails({ ...flightDetails, segments: newSegments });
                                                        }}
                                                        className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 transition-shadow outline-none focus:border-cyan-400 bg-white"
                                                    >
                                                        {airportOptionGroups(AIRPORT_OPTIONS, `seg-dest-${index}`, segment.origin)}
                                                    </select>
                                                </div>
                                            </div>
                                            <div>
                                                <label className="block text-[11px] text-[var(--text-main)] font-medium mb-1 uppercase tracking-wide">Departure</label>
                                                <div className="relative group">
                                                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                                                        <Calendar size={18} />
                                                    </div>
                                                    <input
                                                        type="date"
                                                        value={segment.date}
                                                        onChange={(e) => {
                                                            const newSegments = [...flightDetails.segments];
                                                            newSegments[index].date = e.target.value;
                                                            setFlightDetails({ ...flightDetails, segments: newSegments });
                                                        }}
                                                        className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 transition-shadow outline-none focus:border-cyan-400 bg-white"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2">
                                    <label className="block text-[11px] text-[var(--text-main)] font-medium mb-1 uppercase tracking-wide">Cabin (All Segments)</label>
                                    <select
                                        className="w-full h-9 px-3 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 transition-shadow focus:border-cyan-400 outline-none bg-white"
                                        value={options.cabinClass}
                                        onChange={(e) => setOptions((prev) => ({ ...prev, cabinClass: e.target.value }))}
                                    >
                                        {CABIN_OPTIONS.map((cabin) => (
                                            <option key={cabin} value={cabin}>{cabin}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="text-right">
                                    <button
                                        className="inline-flex items-center gap-1 text-xs text-[var(--primary)] font-bold hover:underline"
                                        onClick={() => {
                                            const lastSegment = flightDetails.segments[flightDetails.segments.length - 1];
                                            const newOrigin = lastSegment ? lastSegment.destination : '';
                                            const newSegments = [...flightDetails.segments, { origin: newOrigin, destination: '', date: '' }];
                                            setFlightDetails({ ...flightDetails, segments: newSegments });
                                        }}
                                    >
                                        <Plus size={14} /> Add Flight
                                    </button>
                                </div>
                            </div>
                        ) : (
                            // One Way & Round Trip View
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                                <div className="rounded-xl border border-sky-100 bg-gradient-to-br from-sky-50 via-blue-50 to-white p-3 space-y-2.5">
                                    <div>
                                        <label className="block text-xs text-slate-500 font-medium mb-1.5 uppercase tracking-wide">Departure Airport</label>
                                        <div className="relative group">
                                            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--primary)] group-focus-within:text-[var(--primary-dark)] transition-colors">
                                                <PlaneTakeoff size={20} />
                                            </div>
                                            <select
                                                value={flightDetails.origin}
                                                onChange={(e) => setFlightDetails({ ...flightDetails, origin: e.target.value })}
                                                className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 text-sm font-semibold text-slate-800 transition-shadow focus:border-cyan-400 outline-none bg-white"
                                            >
                                                {airportOptionGroups(AIRPORT_OPTIONS, 'origin')}
                                            </select>
                                        </div>
                                    </div>
                                    <div className="relative">
                                        <label className="block text-xs text-slate-500 font-medium mb-1.5 uppercase tracking-wide">Arrival Airport</label>
                                        <button
                                            onClick={handleSwap}
                                            className="absolute top-0 right-0 p-1.5 text-slate-500 hover:text-cyan-700 hover:bg-cyan-50 rounded-full border border-slate-200 transition-all active:scale-95 transform hover:rotate-180 bg-white"
                                            title="Swap Origin and Destination"
                                        >
                                            <ArrowRightLeft size={14} />
                                        </button>
                                        <div className="relative group">
                                            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-green-600">
                                                <PlaneLanding size={20} />
                                            </div>
                                            <select
                                                value={flightDetails.destination}
                                                onChange={(e) => setFlightDetails({ ...flightDetails, destination: e.target.value })}
                                                className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 text-sm font-semibold text-slate-800 transition-shadow focus:border-cyan-400 outline-none bg-white"
                                            >
                                                {airportOptionGroups(AIRPORT_OPTIONS, 'destination', flightDetails.origin)}
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                <div className="rounded-xl border border-sky-100 bg-gradient-to-br from-sky-50 via-blue-50 to-white p-3 space-y-2.5">
                                    <div>
                                        <label className="block text-xs text-slate-500 font-medium mb-1.5 uppercase tracking-wide">Departure</label>
                                        <div className="relative group">
                                            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">
                                                <Calendar size={20} />
                                            </div>
                                            <input
                                                type="date"
                                                value={getLocalYMD(flightDetails.departure)}
                                                onChange={(e) => setFlightDetails({ ...flightDetails, departure: e.target.value })}
                                                className="w-full min-w-0 h-10 pl-9 pr-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-500 transition-shadow [color-scheme:light] focus:border-cyan-400 outline-none bg-white"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs text-slate-500 font-medium mb-1.5 uppercase tracking-wide">Return</label>
                                        <div className="relative group">
                                            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">
                                                <Calendar size={20} />
                                            </div>
                                            <input
                                                type="date"
                                                value={activeTab === 'Round Trip' ? getLocalYMD(flightDetails.returnDate) : ''}
                                                onChange={(e) => setFlightDetails({ ...flightDetails, returnDate: e.target.value })}
                                                disabled={activeTab !== 'Round Trip'}
                                                className="w-full min-w-0 h-10 pl-9 pr-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-500 transition-shadow [color-scheme:light] focus:border-cyan-400 outline-none bg-white disabled:bg-slate-100 disabled:text-slate-400"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="rounded-xl border border-sky-100 bg-gradient-to-br from-sky-50 via-blue-50 to-white p-3 space-y-2.5">
                                    <div>
                                        <label className="block text-xs text-slate-500 font-medium mb-1.5 uppercase tracking-wide">Cabin</label>
                                        <select
                                            className="w-full min-w-0 h-10 px-3 rounded-lg border border-slate-200 text-sm font-semibold text-slate-800 transition-shadow focus:border-cyan-400 outline-none bg-white"
                                            value={options.cabinClass}
                                            onChange={(e) => setOptions((prev) => ({ ...prev, cabinClass: e.target.value }))}
                                        >
                                            {CABIN_OPTIONS.map((cabin) => (
                                                <option key={cabin} value={cabin}>{cabin}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs text-slate-500 font-medium mb-1.5 uppercase tracking-wide">Flexible Search</label>
                                        <select
                                            className="w-full min-w-0 h-10 px-3 rounded-lg border border-slate-200 text-sm font-semibold text-slate-800 transition-shadow focus:border-cyan-400 outline-none bg-white"
                                            defaultValue="exact"
                                        >
                                            <option value="exact">Exact Dates</option>
                                            <option value="1">+/- 1 Day</option>
                                            <option value="2">+/- 2 Days</option>
                                            <option value="3">+/- 3 Days</option>
                                            <option value="7">+/- 7 Days</option>
                                        </select>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <AvailabilityOptions options={options} onChange={setOptions} isAgency={isAgency} />
                </div>

                {/* Right Column: Traveler Composition */}
                <div className="w-full lg:w-[320px]">
                    <TravelerSelector
                        counts={travelers}
                        onUpdate={handleTravelerUpdate}
                        isGroup={isGroup}
                        onToggleGroup={(value) => setIsGroup(value)}
                        isAgency={isAgency}
                    />
                </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex justify-end mt-8" style={{ position: 'relative', zIndex: 100 }}>
                <button
                    type="button"
                    onClick={handleSearch}
                    className="bg-cyan-600 hover:bg-cyan-700 active:bg-cyan-800 text-white px-8 py-3 rounded-xl font-semibold flex items-center gap-2 shadow-lg shadow-cyan-200 transition-all transform hover:translate-y-[-1px] active:translate-y-[1px] cursor-pointer select-none"
                    style={{
                        background: 'linear-gradient(135deg, #0891b2 0%, #0e7490 100%)',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '12px',
                        padding: '12px 32px',
                        fontSize: '15px',
                        fontWeight: '700',
                        fontFamily: '"Segoe UI", Inter, sans-serif',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '10px',
                        boxShadow: '0 6px 24px -4px rgba(8,145,178,0.55), 0 2px 8px -2px rgba(8,145,178,0.35)',
                        transition: 'all 0.2s ease',
                        textTransform: 'none',
                        letterSpacing: '0',
                        lineHeight: '1',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'linear-gradient(135deg, #0e7490 0%, #155e75 100%)'; e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 10px 28px -4px rgba(8,145,178,0.6), 0 4px 12px -2px rgba(8,145,178,0.4)'; }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'linear-gradient(135deg, #0891b2 0%, #0e7490 100%)'; e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 6px 24px -4px rgba(8,145,178,0.55), 0 2px 8px -2px rgba(8,145,178,0.35)'; }}
                    onMouseDown={e => { e.currentTarget.style.transform = 'translateY(1px)'; }}
                    onMouseUp={e => { e.currentTarget.style.transform = 'translateY(-2px)'; }}
                >
                    <Search size={20} />
                    Search Flight
                </button>
            </div>
        </div>
    );
};

export default SearchForm;
