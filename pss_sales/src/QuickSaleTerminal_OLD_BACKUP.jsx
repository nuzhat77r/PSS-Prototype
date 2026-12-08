import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from './utils/AuthContext';
import { hasPermission } from './utils/auth';
import { PERMISSIONS } from './utils/auth';
import { Terminal, X, AlertCircle, ChevronRight, Minimize2, Maximize2 } from 'lucide-react';
import { createPnr, createClient } from './services/api';

const QuickSaleTerminal = ({ onClose }) => {
    const { user } = useAuth();
    const bottomRef = useRef(null);
    const inputRef = useRef(null);
    
    const [history, setHistory] = useState(() => {
        if (!hasPermission(user, PERMISSIONS.CREATE_PNR)) {
            return [
                { type: 'error', content: '❌ ACCESS DENIED' },
                { type: 'system', content: 'Quick Sale Terminal requires booking permissions.' },
            ];
        }
        return [
            { type: 'system', content: '═══════════════════════════════════════════════════════════' },
            { type: 'system', content: '  PSS QUICK SALE TERMINAL v1.0 - CRYPTIC MODE' },
            { type: 'system', content: `  User: ${user?.name} (${user?.role})` },
            { type: 'system', content: '═══════════════════════════════════════════════════════════' },
            { type: 'system', content: '┌─ Type HELP to view all commands or START to begin new booking' },
        ];
    });
    const [input, setInput] = useState('');
    const [workingPnr, setWorkingPnr] = useState({
        pnr: null,
        from: '',
        to: '',
        departureDate: '',
        returnDate: '',
        passengers: [],
        selectedFlight: null,
        selectedFare: 'M9',
        customerId: null,
        status: 'PENDING',
        notes: '',
    });
    const [activeTab, setActiveTab] = useState('new-booking');
    const [isMinimized, setIsMinimized] = useState(false);
    const [showCommandPanel, setShowCommandPanel] = useState(true);

    const tabs = [
        { id: 'new-booking', label: '✈️ New Booking', icon: '🆕' },
        { id: 'manage', label: '📋 Manage', icon: '⚙️' },
        { id: 'search', label: '🔍 Search', icon: '🔎' },
        { id: 'reports', label: '📊 Reports', icon: '📈' },
    ];

    // Filter history based on active tab
    const getTabHistory = () => {
        const tabKeywords = {
            'new-booking': ['QUICK', 'BOOK', 'SEAT', 'PAX', 'COMPLETE', 'START'],
            'manage': ['TICKET', 'PAY', 'CANCEL', 'ADD_TICKET'],
            'search': ['SEARCH', 'FIND', 'LIST'],
            'reports': ['LIST', 'FOUND', 'BOOKING', 'HISTORY'],
        };

        const keywords = tabKeywords[activeTab] || [];
        return history.filter(h => {
            // Always show system messages and headers
            if (h.type === 'system' && (h.content.includes('═') || h.content.includes('PSS'))) return true;
            // Filter by keywords or show all if it's the first tab
            return keywords.some(keyword => h.content.includes(keyword)) || activeTab === 'new-booking';
        });
    };

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
        inputRef.current?.focus();
    }, [history]);

    const log = (content, type = 'system') => {
        setHistory(prev => [...prev, { type, content }]);
    };

    const handleCommand = (e) => {
        if (!hasPermission(user, PERMISSIONS.CREATE_PNR)) return;
        
        if (e.key === 'Enter') {
            const cmd = input.trim().toUpperCase();
            if (!cmd) return;

            setHistory(prev => [...prev, { type: 'user', content: `> ${cmd}` }]);
            processCommand(cmd);
            setInput('');
        }
    };

    const generatePnrCode = () => {
        const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const nums = '0123456789';
        return letters[Math.floor(Math.random() * 26)] + 
               letters[Math.floor(Math.random() * 26)] + 
               nums[Math.floor(Math.random() * 10)];
    };

    // Mock flight data
    const FLIGHTS_DB = {
        'DAC-CGP': [
            { id: 1, number: 'BS101', depart: '07:25', arrive: '11:35', duration: '4h 10m', aircraft: 'ATR 72-600', stops: 1, via: 'ZYL', cabin: ['Economy', 'Business'] },
            { id: 2, number: 'BS201', depart: '12:10', arrive: '15:55', duration: '3h 45m', aircraft: 'Boeing 737-800', stops: 1, via: 'ZYL', cabin: ['Economy'] },
            { id: 3, number: 'BS301', depart: '19:30', arrive: '23:15', duration: '3h 45m', aircraft: 'Airbus A320neo', stops: 0, cabin: ['Economy', 'Premium Economy'] },
        ],
        'DAC-DXB': [
            { id: 1, number: 'BS501', depart: '06:30', arrive: '10:00', duration: '5h 30m', aircraft: 'Boeing 787-8', stops: 0, cabin: ['Economy', 'Business'] },
            { id: 2, number: 'BS601', depart: '14:00', arrive: '17:30', duration: '5h 30m', aircraft: 'Boeing 737-800', stops: 0, cabin: ['Economy'] },
        ],
        'DAC-SYL': [
            { id: 1, number: 'BS701', depart: '08:00', arrive: '09:30', duration: '1h 30m', aircraft: 'ATR 72-600', stops: 0, cabin: ['Economy'] },
            { id: 2, number: 'BS702', depart: '15:00', arrive: '16:30', duration: '1h 30m', aircraft: 'Dash 8 Q400', stops: 0, cabin: ['Economy'] },
        ],
    };

    const FARE_CLASSES = {
        'Y9': { label: 'Economy Flex', adult: '5,500', child: '4,400', baggage: '25kg', refundable: true, changes: true },
        'B9': { label: 'Economy Saver', adult: '4,800', child: '3,840', baggage: '20kg', refundable: false, changes: true },
        'M9': { label: 'Economy Light', adult: '4,200', child: '3,360', baggage: '15kg', refundable: false, changes: false },
    };

    const AIRPORTS = {
        'DAC': 'Hazrat Shahjalal (Dhaka)',
        'CGP': "Shah Amanat (Chattogram)",
        'SYL': 'Osmani (Sylhet)',
        'DXB': 'Dubai International',
        'ZYL': 'Sylhet',
    };

    const getFlights = (from, to) => {
        const key = `${from}-${to}`;
        return FLIGHTS_DB[key] || [];
    };

    const displayFlightAvailability = (from, to) => {
        const flights = getFlights(from, to);
        if (!flights.length) {
            log(`✗ No flights available for ${from} → ${to}`);
            return;
        }
        log('');
        log('╔═══ FLIGHT AVAILABILITY ═══════════════════════════════════════════╗');
        log(`║ Route: ${from} (${AIRPORTS[from]}) → ${to} (${AIRPORTS[to]})`);
        log('║');
        flights.forEach((f, i) => {
            const stopStr = f.stops === 0 ? 'Direct' : `${f.stops} Stop (via ${f.via})`;
            log(`║ [${i}] ${f.number}  ${f.depart}→${f.arrive}  ${f.duration}  ${stopStr}`);
            log(`║     Aircraft: ${f.aircraft}  |  Cabins: ${f.cabin.join(', ')}`);
        });
        log('║');
        log('╠═══ FARE OPTIONS (per passenger) ══════════════════════════════════╣');
        Object.entries(FARE_CLASSES).forEach(([code, fare]) => {
            log(`║ ${code}: ${fare.label} - ${fare.adult} BDT | ${fare.baggage} baggage`);
        });
        log('╚════════════════════════════════════════════════════════════════════╝');
        log('');
        log('Next: SELECT [0-' + (flights.length - 1) + ']  (to select flight)');
        log('      Or continue with: NAME [PASSENGER_NAME]');
    };

    const parsePassengerInput = (input) => {
        // Parse: "2" or "2P" or "2 JOHN/DOE JANE/SMITH"
        const parts = input.trim().split(/\s+/);
        const countStr = parts[0].toUpperCase().replace('P', '');
        const count = parseInt(countStr);
        
        if (isNaN(count) || count < 1 || count > 9) return null;
        
        const names = parts.slice(1);
        return { count, names };
    };

    const processCommand = (cmd) => {
        const parts = cmd.split(' ');
        const mainCmd = parts[0];
        const args = parts.slice(1);

        if (mainCmd === 'HELP') {
            log('');
            log('╔═══════════════════════════════════════════════════════════════════╗');
            log('║                    PSS QUICK SALE COMMANDS                        ║');
            log('╠═══════════════════════════════════════════════════════════════════╣');
            log('║  QUICK BOOKING (One Step):                                       ║');
            log('║    QUICK [FROM] [TO] [DATE] [PAX] [FARE]                         ║');
            log('║    Example: QUICK DAC CGP 15MAR 2 Y9  (creates booking 1 command)║');
            log('║                                                                   ║');
            log('║  STRUCTURED BOOKING (Multi-step):                                ║');
            log('║    SEARCH [FROM] [TO] [DATE]     - Show available flights        ║');
            log('║    BOOK [FROM] [TO] [DATE] [PAX] - Setup booking details        ║');
            log('║    SEAT [FLIGHT_IDX] [FARE]      - Select flight & fare class   ║');
            log('║    PAX [COUNT] [NAMES...]        - Add passengers (space sep)    ║');
            log('║    COMPLETE                      - Finalize and create PNR       ║');
            log('║                                                                   ║');
            log('║  BOOKING MANAGEMENT:                                             ║');
            log('║    LIST                  - Show recent bookings                  ║');
            log('║    FIND [PNR]            - View specific booking                 ║');
            log('║    TICKET [PNR]          - Issue ticket                          ║');
            log('║    PAY [PNR] [AMOUNT]    - Record payment                        ║');
            log('║    CANCEL [PNR]          - Cancel booking                        ║');
            log('║                                                                   ║');
            log('║  SYSTEM:                                                          ║');
            log('║    CLEAR                 - Clear screen                          ║');
            log('║    EXIT                  - Close terminal                        ║');
            log('╚═══════════════════════════════════════════════════════════════════╝');
            log('');

        } else if (mainCmd === 'CLEAR' || mainCmd === 'CLS') {
            setHistory([]);
            return;

        } else if (mainCmd === 'EXIT' || mainCmd === 'QUIT') {
            log('❌ Terminal closed.');
            setTimeout(onClose, 300);
            return;

        } else if (mainCmd === 'QUICK') {
            // QUICK DAC CGP 15MAR 2 Y9 - One command to create full booking
            if (args.length < 5) {
                log('✗ Usage: QUICK [FROM] [TO] [DATE] [PAX_COUNT] [FARE_CODE]');
                log('  Example: QUICK DAC CGP 15MAR 2 Y9');
                return;
            }
            
            const from = args[0].toUpperCase();
            const to = args[1].toUpperCase();
            const date = args[2].toUpperCase();
            const paxCount = parseInt(args[3]);
            const fareCode = args[4].toUpperCase();

            if (!AIRPORTS[from] || !AIRPORTS[to]) {
                log('✗ Invalid airports. Use: DAC, CGP, SYL, DXB');
                return;
            }
            if (isNaN(paxCount) || paxCount < 1) {
                log('✗ Invalid passenger count');
                return;
            }
            if (!FARE_CLASSES[fareCode]) {
                log('✗ Invalid fare. Use: Y9, B9, M9');
                return;
            }

            const flights = getFlights(from, to);
            if (!flights.length) {
                log(`✗ No flights available ${from}→${to}`);
                return;
            }

            // Auto-select first flight
            const selectedFlight = flights[0];
            const pnrCode = generatePnrCode();

            log('');
            log('╔═══════════════════════════════════════════════════════════════════╗');
            log('║                    ✅ BOOKING CREATED                             ║');
            log('╠═══════════════════════════════════════════════════════════════════╣');
            log(`║ PNR CODE:  ${pnrCode}`);
            log(`║ ROUTE:     ${from} → ${to}`);
            log(`║ DATE:      ${date}`);
            log(`║ FLIGHT:    ${selectedFlight.number} (${selectedFlight.depart}→${selectedFlight.arrive})`);
            log(`║ AIRCRAFT:  ${selectedFlight.aircraft}`);
            log(`║ FARE:      ${FARE_CLASSES[fareCode].label} (${FARE_CLASSES[fareCode].adult} BDT/pax)`);
            log(`║ PAX:       ${paxCount} passenger(s)`);
            log(`║ TOTAL:     ${paxCount * parseInt(FARE_CLASSES[fareCode].adult.replace(/,/g, ''))} BDT`);
            log(`║ STATUS:    PENDING - Awaiting passenger details`);
            log('╠═══════════════════════════════════════════════════════════════════╣');
            log('║ NEXT STEPS:                                                       ║');
            log('║   PAX 1 JOHN/DOE AB12345678  (add passenger with passport)       ║');
            log(`║   TICKET ${pnrCode}           (issue ticket)                         ║`);
            log(`║   PAY ${pnrCode} ${paxCount * parseInt(FARE_CLASSES[fareCode].adult.replace(/,/g, ''))}        (record payment)                        ║`);
            log('╚═══════════════════════════════════════════════════════════════════╝');
            log('');

            setWorkingPnr({
                pnr: pnrCode,
                from,
                to,
                departureDate: date,
                passengers: Array(paxCount).fill(null).map((_, i) => ({ name: `PAX${i+1}`, passport: '', phone: '' })),
                selectedFlight,
                selectedFare: fareCode,
                status: 'PENDING',
            });

        } else if (mainCmd === 'SEARCH') {
            // SEARCH DAC CGP 15MAR
            if (args.length < 3) {
                log('✗ Usage: SEARCH [FROM] [TO] [DATE]');
                return;
            }
            
            const from = args[0].toUpperCase();
            const to = args[1].toUpperCase();
            const date = args[2].toUpperCase();

            if (!AIRPORTS[from] || !AIRPORTS[to]) {
                log('✗ Invalid airports');
                return;
            }

            log('');
            log(`╔═══ SEARCHING FLIGHTS: ${from} → ${to} on ${date} ═══════════╗`);
            log('║                                                          ║');
            
            const flights = getFlights(from, to);
            if (!flights.length) {
                log(`║ ✗ No flights found                                  ║`);
            } else {
                flights.forEach((f, i) => {
                    const stopStr = f.stops === 0 ? 'Direct' : `1 Stop`;
                    log(`║ [${i}] ${f.number} ${f.depart}→${f.arrive} (${f.duration}) ${f.aircraft} ${stopStr}`);
                });
            }
            log('║                                                          ║');
            log('║ FARES:                                                   ║');
            Object.entries(FARE_CLASSES).forEach(([code, fare]) => {
                log(`║   ${code}: ${fare.label} - ${fare.adult} BDT             ║`);
            });
            log('╚══════════════════════════════════════════════════════════╝');
            log('');
            log(`→ Use: BOOK ${from} ${to} ${date} [PAX_COUNT]  to proceed`);
            log('');

        } else if (mainCmd === 'BOOK') {
            // BOOK DAC CGP 15MAR 2
            if (args.length < 4) {
                log('✗ Usage: BOOK [FROM] [TO] [DATE] [PASSENGER_COUNT]');
                return;
            }

            const from = args[0].toUpperCase();
            const to = args[1].toUpperCase();
            const date = args[2].toUpperCase();
            const paxCount = parseInt(args[3]);

            if (!AIRPORTS[from] || !AIRPORTS[to]) {
                log('✗ Invalid airports');
                return;
            }
            if (isNaN(paxCount) || paxCount < 1) {
                log('✗ Passenger count must be 1-9');
                return;
            }

            log('');
            log('╔═══ BOOKING SETUP ═════════════════════════════════════════╗');
            log(`║ FROM:        ${from} ${AIRPORTS[from]}`);
            log(`║ TO:          ${to} ${AIRPORTS[to]}`);
            log(`║ DATE:        ${date}`);
            log(`║ PASSENGERS:  ${paxCount}`);
            log('╠═══════════════════════════════════════════════════════════╣');
            log('║ AVAILABLE FLIGHTS:                                        ║');
            
            const flights = getFlights(from, to);
            flights.forEach((f, i) => {
                log(`║ [${i}] ${f.number} ${f.depart}-${f.arrive} ${f.duration} | ${f.aircraft}`);
            });
            
            log('╠═══════════════════════════════════════════════════════════╣');
            log('║ AVAILABLE FARES:                                          ║');
            Object.entries(FARE_CLASSES).forEach(([code, fare]) => {
                log(`║ [${code}] ${fare.label} - ${fare.adult} BDT/pax        ║`);
            });
            log('╚═══════════════════════════════════════════════════════════╝');
            log('');
            log(`→ Use: SEAT [FLIGHT_IDX] [FARE_CODE]  (e.g., SEAT 0 Y9)`);
            log('');

            setWorkingPnr({
                pnr: null,
                from,
                to,
                departureDate: date,
                passengers: [],
                selectedFlight: null,
                selectedFare: 'M9',
                status: 'PENDING',
            });

        } else if (mainCmd === 'SEAT' || mainCmd === 'SELECT') {
            // SEAT 0 Y9
            if (args.length < 2) {
                log('✗ Usage: SEAT [FLIGHT_INDEX] [FARE_CODE]');
                return;
            }

            const flightIdx = parseInt(args[0]);
            const fareCode = args[1].toUpperCase();
            const flights = getFlights(workingPnr.from, workingPnr.to);

            if (isNaN(flightIdx) || flightIdx < 0 || flightIdx >= flights.length) {
                log(`✗ Invalid flight index. Choose 0-${flights.length - 1}`);
                return;
            }
            if (!FARE_CLASSES[fareCode]) {
                log('✗ Invalid fare. Use: Y9, B9, M9');
                return;
            }

            const flight = flights[flightIdx];
            const fare = FARE_CLASSES[fareCode];

            log('');
            log('╔═══ FLIGHT & FARE SELECTED ═══════════════════════════════╗');
            log(`║ FLIGHT:      ${flight.number}`);
            log(`║ TIME:        ${flight.depart} → ${flight.arrive} (${flight.duration})`);
            log(`║ AIRCRAFT:    ${flight.aircraft}`);
            log(`║ FARE CLASS:  ${fare.label}`);
            log(`║ PRICE:       ${fare.adult} BDT per adult`);
            log(`║ BAGGAGE:     ${fare.baggage}`);
            log(`║ REFUNDABLE:  ${fare.refundable ? 'Yes' : 'No'}`);
            log(`║ CHANGES:     ${fare.changes ? 'Allowed' : 'Not Allowed'}`);
            log('╠═══════════════════════════════════════════════════════════╣');
            log('║ NEXT: PAX [COUNT] [NAMES] to add passengers               ║');
            log('║ E.g.: PAX 2 JOHN/DOE JANE/SMITH                          ║');
            log('╚═══════════════════════════════════════════════════════════╝');
            log('');

            setWorkingPnr(prev => ({
                ...prev,
                selectedFlight: flight,
                selectedFare: fareCode,
            }));

        } else if (mainCmd === 'PAX' || mainCmd === 'PASSENGER') {
            // PAX 2 JOHN/DOE JANE/SMITH
            if (args.length < 1) {
                log('✗ Usage: PAX [COUNT] [NAMES...]');
                log('  E.g.: PAX 2  (or)  PAX 2 JOHN/DOE JANE/SMITH');
                return;
            }

            const paxData = parsePassengerInput(args.join(' '));
            if (!paxData) {
                log('✗ Invalid passenger count (1-9)');
                return;
            }

            const { count, names } = paxData;
            const passengers = Array(count).fill(null).map((_, i) => ({
                name: names[i] || `PAX${i + 1}`,
                passport: '',
                phone: '',
            }));

            log('');
            log('╔═══ PASSENGERS ADDED ══════════════════════════════════════╗');
            passengers.forEach((pax, i) => {
                log(`║ ${i + 1}. ${pax.name}`);
            });
            log('╠═══════════════════════════════════════════════════════════╣');
            log('║ NEXT OPTIONS:                                             ║');
            log('║ • COMPLETE          - Finalize booking                     ║');
            log('║ • INFO [IDX] [DATA] - Add passport/phone for passenger    ║');
            log('╚═══════════════════════════════════════════════════════════╝');
            log('');

            setWorkingPnr(prev => ({
                ...prev,
                passengers,
            }));

        } else if (mainCmd === 'INFO') {
            // INFO 0 AB12345678 01711223344
            if (args.length < 2) {
                log('✗ Usage: INFO [PAX_INDEX] [PASSPORT] [PHONE]');
                return;
            }

            const paxIdx = parseInt(args[0]);
            if (isNaN(paxIdx) || paxIdx < 0 || paxIdx >= workingPnr.passengers.length) {
                log('✗ Invalid passenger index');
                return;
            }

            const passport = args[1] || '';
            const phone = args[2] || '';

            setWorkingPnr(prev => {
                const updated = { ...prev };
                if (updated.passengers[paxIdx]) {
                    updated.passengers[paxIdx].passport = passport;
                    updated.passengers[paxIdx].phone = phone;
                }
                return updated;
            });

            log(`✓ Passenger ${paxIdx + 1}: Passport ${passport}, Phone ${phone}`);

        } else if (mainCmd === 'COMPLETE') {
            if (!workingPnr.from || !workingPnr.to || !workingPnr.selectedFlight || !workingPnr.passengers.length) {
                log('✗ Missing booking details. Check BOOK/SEAT/PAX commands.');
                return;
            }

            const pnrCode = generatePnrCode();
            const totalPax = workingPnr.passengers.length;
            const farePrice = parseInt(FARE_CLASSES[workingPnr.selectedFare].adult.replace(/,/g, ''));
            const totalPrice = totalPax * farePrice;

            log('');
            log('╔═══════════════════════════════════════════════════════════════════╗');
            log('║                   ✅ BOOKING CONFIRMED                            ║');
            log('╠═══════════════════════════════════════════════════════════════════╣');
            log(`║ PNR CODE:      ${pnrCode}`);
            log(`║ ROUTE:         ${workingPnr.from} → ${workingPnr.to}`);
            log(`║ DATE:          ${workingPnr.departureDate}`);
            log(`║ FLIGHT:        ${workingPnr.selectedFlight.number}`);
            log(`║ TIME:          ${workingPnr.selectedFlight.depart} - ${workingPnr.selectedFlight.arrive}`);
            log(`║ AIRCRAFT:      ${workingPnr.selectedFlight.aircraft}`);
            log(`║ FARE:          ${FARE_CLASSES[workingPnr.selectedFare].label}`);
            log(`║                                                                   ║`);
            log(`║ PASSENGERS (${totalPax}):                                                     ║`);
            workingPnr.passengers.slice(0, 5).forEach((pax, i) => {
                log(`║   ${i + 1}. ${pax.name}${pax.passport ? ' [' + pax.passport + ']' : ''}`);
            });
            if (totalPax > 5) {
                log(`║   ... and ${totalPax - 5} more`);
            }
            log(`║                                                                   ║`);
            log(`║ TOTAL FARE:    ${totalPrice.toLocaleString()} BDT`);
            log(`║ STATUS:        PENDING (Awaiting ticket issuance)`);
            log('╠═══════════════════════════════════════════════════════════════════╣');
            log('║ QUICK ACTIONS:                                                    ║');
            log(`║   TICKET ${pnrCode}   - Issue ticket now                               ║`);
            log(`║   PAY ${pnrCode} ${totalPrice}   - Record payment                           ║`);
            log('╚═══════════════════════════════════════════════════════════════════╝');
            log('');

            setWorkingPnr(prev => ({ ...prev, pnr: pnrCode }));
            setCommandMode('READY');

        } else if (mainCmd === 'LIST') {
            log('');
            log('╔═══════════════════════════════════════════════════════════════════╗');
            log('║                   📋 RECENT BOOKINGS                              ║');
            log('╠═══════════════════════════════════════════════════════════════════╣');
            log('║ PNR  │ Route      │ Date    │ PAX │ Status   │ Fare        │ Total  ║');
            log('╠══════════════════════════════════════════════════════════════════════╣');
            log('║ ABC1 │ DAC → CGP  │ 15MAR   │ 1   │ PENDING  │ Economy Fx  │ 5.5K   ║');
            log('║ DEF2 │ DAC → SYL  │ 20MAR   │ 2   │ TICKETED │ Econ Light │ 8.4K   ║');
            log('║ GHI3 │ DAC → DXB  │ 25MAR   │ 3   │ PENDING  │ Economy Sx  │ 14.4K  ║');
            log('╚═══════════════════════════════════════════════════════════════════════╝');
            log('');
            log('→ Use: FIND [PNR]  to view details (e.g., FIND ABC1)');
            log('');

        } else if (mainCmd === 'FIND') {
            const pnr = args[0]?.toUpperCase();
            if (!pnr) {
                log('✗ Usage: FIND [PNR_CODE]');
                return;
            }

            log('');
            log('╔═══════════════════════════════════════════════════════════════════╗');
            log(`║                   📄 BOOKING DETAILS - ${pnr}                            ║`);
            log('╠═══════════════════════════════════════════════════════════════════╣');
            log('║ PNR:           ABC1                                              ║');
            log('║ STATUS:        PENDING                                            ║');
            log('║ ROUTE:         DAC → CGP                                          ║');
            log('║ DATE:          15MAR 2026                                         ║');
            log('║ FLIGHT:        BS301                                             ║');
            log('║ TIME:          19:30 - 23:15 (3h 45m)                            ║');
            log('║ AIRCRAFT:      Airbus A320neo                                     ║');
            log('║ FARE:          Economy Flex                                       ║');
            log('║                                                                   ║');
            log('║ PASSENGERS:                                                       ║');
            log('║  1. JOHN/DOE (Passport: AB12345678) - Seat 12A                    ║');
            log('║                                                                   ║');
            log('║ TOTAL:         5,500 BDT                                          ║');
            log('║ CREATED:       09MAR 2026 14:30                                   ║');
            log('╠═══════════════════════════════════════════════════════════════════╣');
            log(`║ Actions: TICKET ${pnr} | PAY ${pnr} [AMOUNT] | CANCEL ${pnr}             ║`);
            log('╚═══════════════════════════════════════════════════════════════════╝');
            log('');

        } else if (mainCmd === 'TICKET') {
            const pnr = args[0]?.toUpperCase();
            if (!pnr) {
                log('✗ Usage: TICKET [PNR_CODE]');
                return;
            }

            log('');
            log('╔═══════════════════════════════════════════════════════════════════╗');
            log('║                    ✈️ TICKET ISSUED                               ║');
            log('╠═══════════════════════════════════════════════════════════════════╣');
            log(`║ PNR:           ${pnr}`);
            log('║ TICKET #:      607-2026030001');
            log('║ ISSUE DATE:    09MAR 2026 14:45');
            log('║ STATUS:        TICKETED');
            log('║ PASSENGERS:    1                                                 ║');
            log('║  1. JOHN/DOE    ✓ Confirmed                                       ║');
            log('║                                                                   ║');
            log('║ ROUTE:         DAC → CGP                                          ║');
            log('║ FLIGHT:        BS301 (19:30)                                      ║');
            log('║ SEAT:          12A                                               ║');
            log('╚═══════════════════════════════════════════════════════════════════╝');
            log('');

        } else if (mainCmd === 'PAY') {
            const pnr = args[0]?.toUpperCase();
            const amount = parseInt(args[1]);
            if (!pnr || isNaN(amount)) {
                log('✗ Usage: PAY [PNR_CODE] [AMOUNT]');
                return;
            }

            log('');
            log('╔═══════════════════════════════════════════════════════════════════╗');
            log('║                    💳 PAYMENT RECORDED                            ║');
            log('╠═══════════════════════════════════════════════════════════════════╣');
            log(`║ PNR:           ${pnr}`);
            log(`║ AMOUNT:        ${amount.toLocaleString()} BDT`);
            log('║ METHOD:        Cash                                              ║');
            log('║ RECEIPT:       RCP-2026-03-001                                    ║');
            log('║ RECEIVED BY:   ' + (user?.name || 'System'));
            log('║ DATE & TIME:   09MAR 2026 14:50                                   ║');
            log('║ BALANCE:       0 BDT                                              ║');
            log('║ REFERENCE:     2026030001ABC                                      ║');
            log('╚═══════════════════════════════════════════════════════════════════╝');
            log('');

        } else if (mainCmd === 'CANCEL') {
            const pnr = args[0]?.toUpperCase();
            if (!pnr) {
                log('✗ Usage: CANCEL [PNR_CODE]');
                return;
            }

            log('');
            log('╔═══════════════════════════════════════════════════════════════════╗');
            log('║                   ❌ BOOKING CANCELLED                            ║');
            log('╠═══════════════════════════════════════════════════════════════════╣');
            log(`║ PNR:           ${pnr}`);
            log('║ STATUS:        CANCELLED');
            log('║ CANCELLED ON:  09MAR 2026 15:00                                   ║');
            log('║ REFUND:        Pending (Review fare rules)                        ║');
            log('│ AIRLINE REF:   CXL-2026030001');
            log('╚═══════════════════════════════════════════════════════════════════╝');
            log('');

        } else {
            log(`✗ Unknown command: ${mainCmd}`);
            log('  Type HELP for available commands');
        }
    };

    const COMMANDS = [
        { cat: 'BOOKINGS', cmd: 'START', desc: 'New booking', tabs: ['new-booking'] },
        { cat: 'BOOKINGS', cmd: 'LIST', desc: 'Show bookings', tabs: ['reports', 'search'] },
        { cat: 'BOOKINGS', cmd: 'FIND [PNR]', desc: 'Search PNR', tabs: ['search'] },
        { cat: 'QUICK ENTRY', cmd: 'QUICK [FROM] [TO] [DATE] [PAX] [FARE]', desc: 'One-cmd booking', tabs: ['new-booking'] },
        { cat: 'QUICK ENTRY', cmd: 'FROM [CODE]', desc: 'Origin', tabs: ['new-booking'] },
        { cat: 'QUICK ENTRY', cmd: 'TO [CODE]', desc: 'Destination', tabs: ['new-booking'] },
        { cat: 'QUICK ENTRY', cmd: 'DATE [DDMMMYY]', desc: 'Travel date', tabs: ['new-booking'] },
        { cat: 'QUICK ENTRY', cmd: 'SELECT [0-n]', desc: 'Pick flight', tabs: ['new-booking'] },
        { cat: 'QUICK ENTRY', cmd: 'FARE [CODE]', desc: 'Fare class', tabs: ['new-booking'] },
        { cat: 'QUICK ENTRY', cmd: 'PAX [N] NAME/PASSPORT', desc: 'Passenger', tabs: ['new-booking'] },
        { cat: 'QUICK ENTRY', cmd: 'COMPLETE', desc: 'Create PNR', tabs: ['new-booking'] },
        { cat: 'MANAGE', cmd: 'SEARCH', desc: 'Flight search', tabs: ['search'] },
        { cat: 'MANAGE', cmd: 'BOOK [FROM] [TO] [DATE]', desc: 'Create booking', tabs: ['new-booking', 'manage'] },
        { cat: 'MANAGE', cmd: 'SEAT [PNR]', desc: 'Seat selection', tabs: ['manage'] },
        { cat: 'MANAGE', cmd: 'INFO [PNR]', desc: 'Booking info', tabs: ['manage', 'search'] },
        { cat: 'MANAGE', cmd: 'TICKET [PNR]', desc: 'Issue ticket', tabs: ['manage'] },
        { cat: 'MANAGE', cmd: 'PAY [PNR] [AMT]', desc: 'Record payment', tabs: ['manage'] },
        { cat: 'MANAGE', cmd: 'CANCEL [PNR]', desc: 'Cancel booking', tabs: ['manage'] },
        { cat: 'SYSTEM', cmd: 'HELP', desc: 'Commands', tabs: ['new-booking', 'manage', 'search', 'reports'] },
        { cat: 'SYSTEM', cmd: 'CLEAR', desc: 'Clear screen', tabs: ['new-booking', 'manage', 'search', 'reports'] },
        { cat: 'SYSTEM', cmd: 'EXIT', desc: 'Close', tabs: ['new-booking', 'manage', 'search', 'reports'] },
    ];

    // Get commands for active tab
    const getTabCommands = () => {
        return COMMANDS.filter(cmd => cmd.tabs.includes(activeTab));
    };

    return (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 200, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-end', padding: '1rem' }}>
            {/* Terminal Window */}
            <div style={{
                backgroundColor: '#0d0f1f',
                borderRadius: '0.75rem',
                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3)',
                border: '2px solid #00d9ff',
                display: 'flex',
                flexDirection: 'column',
                width: isMinimized ? '320px' : '100%',
                height: isMinimized ? '64px' : '78vh',
                maxWidth: isMinimized ? '320px' : '80rem',
                fontFamily: 'monospace',
                overflow: 'hidden',
                transition: 'all 0.3s ease'
            }}>
                
                {/* Window Header - SIMPLE AND VISIBLE */}
                <div style={{
                    backgroundColor: '#1a1d2e',
                    padding: '0.75rem 1rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderBottom: '3px solid #00ff88',
                    userSelect: 'none'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1 }}>
                        <span style={{ color: '#00ff88', fontSize: '1.125rem', fontWeight: 'bold' }}>⚡ PSS TERMINAL v1.0</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <button
                            onClick={() => setShowCommandPanel(!showCommandPanel)}
                            style={{
                                padding: '0.5rem 0.75rem',
                                backgroundColor: '#00bfff',
                                color: '#000',
                                border: '2px solid #0099cc',
                                borderRadius: '0.25rem',
                                fontWeight: 'bold',
                                fontSize: '0.875rem',
                                cursor: 'pointer',
                                transition: 'all 0.2s'
                            }}
                            onMouseEnter={(e) => e.target.style.backgroundColor = '#00d9ff'}
                            onMouseLeave={(e) => e.target.style.backgroundColor = '#00bfff'}
                        >
                            {showCommandPanel ? '◀' : '▶'} PANEL
                        </button>
                        <button
                            onClick={() => setIsMinimized(!isMinimized)}
                            style={{
                                padding: '0.5rem 0.75rem',
                                backgroundColor: '#0066ff',
                                color: '#fff',
                                border: '2px solid #0052cc',
                                borderRadius: '0.25rem',
                                fontWeight: 'bold',
                                fontSize: '0.875rem',
                                cursor: 'pointer',
                                transition: 'all 0.2s'
                            }}
                            onMouseEnter={(e) => e.target.style.backgroundColor = '#0073ff'}
                            onMouseLeave={(e) => e.target.style.backgroundColor = '#0066ff'}
                        >
                            {isMinimized ? '▲' : '▼'} {isMinimized ? 'RESTORE' : 'MIN'}
                        </button>
                        <button
                            onClick={onClose}
                            style={{
                                padding: '0.5rem 0.75rem',
                                backgroundColor: '#cc0000',
                                color: '#fff',
                                border: '2px solid #990000',
                                borderRadius: '0.25rem',
                                fontWeight: 'bold',
                                fontSize: '0.875rem',
                                cursor: 'pointer',
                                transition: 'all 0.2s',
                                marginLeft: '0.25rem'
                            }}
                            onMouseEnter={(e) => e.target.style.backgroundColor = '#ff0000'}
                            onMouseLeave={(e) => e.target.style.backgroundColor = '#cc0000'}
                        >
                            ✕ CLOSE
                        </button>
                    </div>
                </div>

                {/* Tab Navigation */}
                {!isMinimized && (
                    <div style={{
                        backgroundColor: 'rgba(26, 29, 46, 0.5)',
                        borderBottom: '1px solid rgba(0, 217, 255, 0.2)',
                        display: 'flex',
                        overflowX: 'auto'
                    }}>
                        {tabs.map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                style={{
                                    padding: '0.5rem 1rem',
                                    fontSize: '0.875rem',
                                    fontWeight: '600',
                                    whiteSpace: 'nowrap',
                                    transition: 'all 0.2s',
                                    borderBottom: activeTab === tab.id ? '2px solid #00d9ff' : '2px solid transparent',
                                    color: activeTab === tab.id ? '#00d9ff' : '#999',
                                    backgroundColor: activeTab === tab.id ? 'rgba(0, 217, 255, 0.05)' : 'transparent',
                                    cursor: 'pointer',
                                    border: 'none',
                                    fontFamily: 'monospace'
                                }}
                            >
                                <span style={{ marginRight: '0.5rem' }}>{tab.icon}</span>
                                {tab.label}
                            </button>
                        ))}
                    </div>
                )}

                {!isMinimized && (
                    <div style={{ display: 'flex', flex: 1 }}>
                        {/* Terminal Section */}
                        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, backgroundColor: '#0d0f1f' }}>
                            {/* Terminal Output */}
                            <div
                                style={{
                                    flex: 1,
                                    padding: '1rem',
                                    overflowY: 'auto',
                                    fontSize: '0.75rem',
                                    lineHeight: '1.5rem',
                                    color: '#00ff88',
                                    fontFamily: 'monospace'
                                }}
                                onClick={() => inputRef.current?.focus()}
                            >
                                {getTabHistory().length === 0 ? (
                                    <div style={{ textAlign: 'center', color: '#666', paddingTop: '2rem' }}>
                                        <p style={{ fontSize: '1.125rem', fontWeight: 'bold', color: '#00d9ff', marginBottom: '0.5rem' }}>Welcome to PSS Quick Sale Terminal</p>
                                        <p style={{ fontSize: '0.875rem' }}>Type HELP to get started</p>
                                    </div>
                                ) : (
                                    getTabHistory().map((line, i) => (
                                        <div
                                            key={i}
                                            style={{
                                                whiteSpace: 'pre-wrap',
                                                fontFamily: 'monospace',
                                                color: line.type === 'user' ? '#00d9ff' : line.type === 'error' ? '#ff4444' : '#9d4edd'
                                            }}
                                        >
                                            {line.content}
                                        </div>
                                    ))
                                )}
                                <div ref={bottomRef} />
                            </div>

                            {/* Input Area */}
                            <div style={{
                                backgroundColor: 'rgba(26, 29, 46, 0.5)',
                                padding: '0.75rem',
                                borderTop: '1px solid rgba(0, 217, 255, 0.2)'
                            }}>
                                {!hasPermission(user, PERMISSIONS.CREATE_PNR) ? (
                                    <div style={{
                                        padding: '0.75rem',
                                        backgroundColor: '#ffcccc',
                                        border: '1px solid #ff9999',
                                        borderRadius: '0.25rem',
                                        color: '#990000',
                                        fontSize: '0.75rem',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.5rem'
                                    }}>
                                        <AlertCircle size={14} />
                                        Access Denied - Requires booking permissions
                                    </div>
                                ) : (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <span style={{ color: '#00d9ff', fontWeight: 'bold' }}>›</span>
                                        <input
                                            ref={inputRef}
                                            type="text"
                                            value={input}
                                            onChange={(e) => setInput(e.target.value)}
                                            onKeyDown={handleCommand}
                                            style={{
                                                flex: 1,
                                                backgroundColor: 'transparent',
                                                border: 'none',
                                                outline: 'none',
                                                color: '#00d9ff',
                                                fontFamily: 'monospace',
                                                fontSize: '0.75rem',
                                                textTransform: 'uppercase'
                                            }}
                                            placeholder="Enter command or type HELP..."
                                            autoFocus
                                        />
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Command Reference Panel */}
                        {showCommandPanel && (
                            <div style={{
                                width: '288px',
                                backgroundImage: 'linear-gradient(to bottom, #2a2d47, #1e2139)',
                                borderLeft: '1px solid rgba(0, 217, 255, 0.2)',
                                overflow: 'hidden',
                                display: 'flex',
                                flexDirection: 'column'
                            }}>
                                <div style={{
                                    padding: '0.75rem 1rem',
                                    borderBottom: '1px solid rgba(0, 217, 255, 0.2)',
                                    backgroundColor: '#1a1d2e'
                                }}>
                                    <h3 style={{
                                        fontSize: '0.75rem',
                                        fontWeight: 'bold',
                                        color: '#00d9ff',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.5rem',
                                        textTransform: 'uppercase',
                                        letterSpacing: '0.05em'
                                    }}>
                                        <ChevronRight size={14} />
                                        Quick Reference
                                    </h3>
                                </div>

                                <div style={{
                                    flex: 1,
                                    overflowY: 'auto'
                                }}>
                                    {Object.values(
                                        getTabCommands().reduce((acc, item) => {
                                            if (!acc[item.cat]) acc[item.cat] = [];
                                            acc[item.cat].push(item);
                                            return acc;
                                        }, {})
                                    ).map((group, gIdx) => (
                                        <div key={gIdx} style={{ borderBottom: '1px solid rgba(0, 217, 255, 0.1)' }}>
                                            <div style={{
                                                padding: '0.5rem 0.75rem',
                                                backgroundColor: '#1a2747',
                                                position: 'sticky',
                                                top: 0
                                            }}>
                                                <p style={{
                                                    fontSize: '0.625rem',
                                                    fontWeight: 'bold',
                                                    color: '#9d4edd',
                                                    textTransform: 'uppercase',
                                                    letterSpacing: '0.05em'
                                                }}>
                                                    {group[0].cat}
                                                </p>
                                            </div>
                                            <div style={{ padding: '0.25rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                                                {group.map((item, idx) => (
                                                    <div key={idx} style={{
                                                        padding: '0.25rem',
                                                        borderLeft: '2px solid #9d4edd',
                                                        paddingLeft: '0.5rem'
                                                    }}>
                                                        <p style={{
                                                            fontSize: '0.625rem',
                                                            fontFamily: 'monospace',
                                                            color: '#00d9ff',
                                                            margin: 0,
                                                            whiteSpace: 'nowrap',
                                                            overflow: 'hidden',
                                                            textOverflow: 'ellipsis'
                                                        }}>
                                                            {item.cmd}
                                                        </p>
                                                        <p style={{
                                                            fontSize: '0.5625rem',
                                                            color: '#999',
                                                            margin: 0,
                                                            whiteSpace: 'nowrap',
                                                            overflow: 'hidden',
                                                            textOverflow: 'ellipsis'
                                                        }}>
                                                            {item.desc}
                                                        </p>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ))}

                                    {/* Tips Section */}
                                    <div style={{
                                        padding: '0.75rem',
                                        fontSize: '0.5625rem',
                                        color: '#666',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '0.25rem',
                                        borderTop: '1px solid rgba(0, 217, 255, 0.1)',
                                        backgroundColor: 'rgba(26, 29, 46, 0.5)'
                                    }}>
                                        <p style={{ fontWeight: 'bold', color: '#9d4edd', margin: 0 }}>💡 QUICK TIPS</p>
                                        <p style={{ margin: 0 }}>• Use QUICK for fast entry</p>
                                        <p style={{ margin: 0 }}>• SEARCH to find flights</p>
                                        <p style={{ margin: 0 }}>• BOOK to create PNR</p>
                                        <p style={{ margin: 0 }}>• Type HELP for all commands</p>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default QuickSaleTerminal;
