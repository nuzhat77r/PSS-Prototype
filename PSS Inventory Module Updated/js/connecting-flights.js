// ===== PERSISTENT DATA MANAGEMENT =====
        const STORAGE_KEY = 'connectingFlightsData';
        const HISTORY_KEY = 'flightHistory';
        const DATA_VERSION_KEY = 'cfDataVersion';
        const CURRENT_DATA_VERSION = '3'; // bump to force refresh when data format changes
        const ROWS_PER_PAGE = 30; // <-- 30 rows per page

        // ===== Fare assignment: each segment's share is based on its distance (the shares of a connecting flight always total 100%) =====
        const AIRPORT_GEO = {
            DAC: [23.8433, 90.3978], BZL: [22.8010, 90.3012], CGP: [22.2496, 91.8133], CXB: [21.4522, 91.9639], JSR: [23.1838, 89.1608], RJH: [24.4372, 88.6165], SPD: [25.7592, 88.9089], ZYL: [24.9632, 91.8668],
            BKK: [13.6900, 100.7501], CAN: [23.3924, 113.2988], CCU: [22.6547, 88.4467], DEL: [28.5562, 77.1000], DOH: [25.2731, 51.6081], DXB: [25.2532, 55.3657], JED: [21.6796, 39.1565], KTM: [27.6966, 85.3591],
            KUL: [2.7456, 101.7072], MAA: [12.9941, 80.1709], MCT: [23.5933, 58.2844], SIN: [1.3644, 103.9915], AUH: [24.4330, 54.6511]
        };
        function distanceKm(a, b) {   // great-circle distance (haversine)
            const A = AIRPORT_GEO[a], B = AIRPORT_GEO[b]; if (!A || !B) return 400;   // unknown airport: nominal distance
            const R = 6371, rad = x => x * Math.PI / 180, dLat = rad(B[0] - A[0]), dLon = rad(B[1] - A[1]);
            const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(A[0])) * Math.cos(rad(B[0])) * Math.sin(dLon / 2) ** 2;
            return Math.max(1, Math.round(2 * R * Math.asin(Math.sqrt(h))));
        }
        const routeKm = route => { const p = String(route).split(' - '); return distanceKm(p[0], p[1]); };
        // whole-number percentages proportional to distance that always add up to exactly 100
        function fareShares(routes) {
            const km = routes.map(routeKm), total = km.reduce((a, b) => a + b, 0) || 1;
            const raw = km.map(k => k / total * 100), out = raw.map(Math.floor);
            let left = 100 - out.reduce((a, b) => a + b, 0);
            raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0]).forEach(x => { if (left > 0) { out[x[1]]++; left--; } });
            return out;
        }
        const pctText = n => String(n).padStart(2, '0') + '%';

        // ===== Transit time rules for a connecting flight =====
        //  domestic: 30-60 mins | to / from India or Nepal: 60-90 mins | other international: 90-120 mins (wide-body long haul, e.g. DAC-DXB on the A330, needs the full 120)
        const BD_AIRPORTS = ['DAC', 'BZL', 'CGP', 'CXB', 'JSR', 'RJH', 'SPD', 'ZYL'];
        const SHORT_INTL = ['CCU', 'DEL', 'MAA', 'KTM'];
        const LONG_HAUL = ['DXB', 'DOH', 'JED', 'MCT', 'AUH', 'SIN', 'KUL', 'BKK', 'CAN'];
        function transitRule(routes) {
            const ap = []; routes.forEach(r => String(r || '').split(' - ').forEach(a => { if (a) ap.push(a); }));
            const foreign = ap.filter(a => AIRPORT_GEO[a] && !BD_AIRPORTS.includes(a));
            if (!foreign.length) return { min: 30, max: 60, def: 45, kind: 'domestic' };
            if (foreign.every(a => SHORT_INTL.includes(a))) return { min: 60, max: 90, def: 75, kind: 'international (India / Nepal)' };
            return { min: 90, max: 120, def: foreign.some(a => LONG_HAUL.includes(a)) ? 120 : 105, kind: 'international' };
        }
        const transitMins = v => { const m = /\d+/.exec(String(v || '')); return m ? parseInt(m[0], 10) : NaN; };
        // ===== Times of operation: "dep arr" per segment (e.g. 08:35 11:30LT). The 2nd segment leaves after the transit time. =====
        const hm = m => { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
        function blockMinutes(route) {   // flying time from the distance: turboprop speed inside Bangladesh, jet speed otherwise
            const p = String(route).split(' - '), dom = BD_AIRPORTS.includes(p[0]) && BD_AIRPORTS.includes(p[1]);
            return Math.max(25, Math.round((15 + routeKm(route) / (dom ? 430 : 790) * 60) / 5) * 5);
        }
        function buildTimes(routes, transit, seed) {
            let t = 300 + (Math.abs(parseInt(seed, 10) || 0) * 35) % 360;   // first departure between 05:00 and 11:00, in 5 minute steps
            return routes.map(r => { const dep = t, arr = dep + blockMinutes(r); t = arr + (isNaN(transit) ? 60 : transit); return hm(dep) + ' ' + hm(arr) + 'LT'; });
        }
        // ===== GMT on hover: local time -> GMT using each airport's UTC offset =====
        const AIRPORT_UTC = { DAC: 6, BZL: 6, CGP: 6, CXB: 6, JSR: 6, RJH: 6, SPD: 6, ZYL: 6, BKK: 7, CAN: 8, CCU: 5.5, DEL: 5.5, DOH: 3, DXB: 4, JED: 3, KTM: 5.75, KUL: 8, MAA: 5.5, MCT: 4, SIN: 8, AUH: 4 };
        function gmtAttr(s) {
            const m = /^(\d{2}):(\d{2}) (\d{2}):(\d{2})LT$/.exec(s.time1 || ''), r = String(s.route || '').split(' - ');
            if (!m || r.length < 2) return '';
            const dep = +m[1] * 60 + +m[2], arr = +m[3] * 60 + +m[4], block = ((arr - dep) % 1440 + 1440) % 1440, off = AIRPORT_UTC[r[0]] === undefined ? 6 : AIRPORT_UTC[r[0]];
            const depG = dep - Math.round(off * 60), arrG = depG + block, day = x => Math.floor(x / 1440);
            return ` data-gmt="${hm(depG)}|${day(depG)}|${hm(arrG)}|${day(arrG)}|${r[0]}|${r[1]}|${off}"`;
        }
        (function initGmtTip() {
            const tip = document.createElement('div'); tip.id = 'gmtTip'; tip.className = 'gmt-tip'; document.body.appendChild(tip);
            const dayTag = d => d < 0 ? '<em>−1 day</em>' : d > 0 ? '<em>+1 day</em>' : '';
            document.addEventListener('mouseover', e => {
                const el = e.target.closest && e.target.closest('.t-line[data-gmt]'); if (!el) return;
                const g = el.dataset.gmt.split('|'), off = parseFloat(g[6]), offTxt = 'GMT' + (off >= 0 ? '+' : '−') + (Number.isInteger(off) ? Math.abs(off) : Math.abs(off).toString().replace('.75', ':45').replace('.5', ':30'));
                tip.innerHTML = '<div class="gt-head"><i class="fa-solid fa-earth-asia"></i> Global time <span>GMT</span></div>' +
                    '<div class="gt-row"><span class="gt-k"><i class="fa-solid fa-plane-departure"></i>Departure<b>' + g[4] + '</b></span><span class="gt-v">' + g[0] + dayTag(+g[1]) + '</span></div>' +
                    '<div class="gt-row"><span class="gt-k"><i class="fa-solid fa-plane-arrival"></i>Arrival<b>' + g[5] + '</b></span><span class="gt-v">' + g[2] + dayTag(+g[3]) + '</span></div>' +
                    '<div class="gt-foot">Local time shown is ' + offTxt + ' at ' + g[4] + '</div>';
                tip.classList.add('show');
                const r = el.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
                let left = r.right + 12, side = 'right';
                if (left + tw > window.innerWidth - 8) { left = r.left - tw - 12; side = 'left'; }
                tip.dataset.side = side; tip.style.left = Math.max(8, left) + 'px'; tip.style.top = Math.max(8, r.top + r.height / 2 - th / 2) + 'px';
            });
            document.addEventListener('mouseout', e => { const el = e.target.closest && e.target.closest('.t-line[data-gmt]'); if (el) tip.classList.remove('show'); });
            window.addEventListener('scroll', () => tip.classList.remove('show'), true);
        })();
        const randomTransit = rule => (rule.min + 5 * Math.floor(Math.random() * ((rule.max - rule.min) / 5 + 1))) + ' mins';

        // Default data generation (same as before, but wrapped in a function)
        function generateDefaultData() {
            const flights = [];
            const flightNumbers = ["BS 350", "BS 143", "BS 101", "BS 202", "BS 303", "BS 404", "BS 505", "BS 606", "BS 707", "BS 808"];
            // Connecting route pairs: seg1 = A→B, seg2 = B→C (B is the transit point)
            // 30 connecting flights: 15 domestic + 15 international (50 / 50), all through Dhaka
            const domesticRoutes = [
                { seg1: ["JSR", "DAC"], seg2: ["DAC", "CXB"] }, { seg1: ["ZYL", "DAC"], seg2: ["DAC", "CGP"] }, { seg1: ["RJH", "DAC"], seg2: ["DAC", "CXB"] },
                { seg1: ["SPD", "DAC"], seg2: ["DAC", "CGP"] }, { seg1: ["BZL", "DAC"], seg2: ["DAC", "JSR"] }, { seg1: ["CGP", "DAC"], seg2: ["DAC", "ZYL"] },
                { seg1: ["CXB", "DAC"], seg2: ["DAC", "RJH"] }, { seg1: ["JSR", "DAC"], seg2: ["DAC", "SPD"] }, { seg1: ["ZYL", "DAC"], seg2: ["DAC", "BZL"] },
                { seg1: ["RJH", "DAC"], seg2: ["DAC", "CGP"] }, { seg1: ["SPD", "DAC"], seg2: ["DAC", "CXB"] }, { seg1: ["BZL", "DAC"], seg2: ["DAC", "ZYL"] },
                { seg1: ["CGP", "DAC"], seg2: ["DAC", "JSR"] }, { seg1: ["CXB", "DAC"], seg2: ["DAC", "SPD"] }, { seg1: ["JSR", "DAC"], seg2: ["DAC", "RJH"] }
            ];
            const internationalRoutes = [
                { seg1: ["JSR", "DAC"], seg2: ["DAC", "CCU"] }, { seg1: ["CGP", "DAC"], seg2: ["DAC", "DEL"] }, { seg1: ["ZYL", "DAC"], seg2: ["DAC", "KTM"] },
                { seg1: ["CXB", "DAC"], seg2: ["DAC", "MAA"] }, { seg1: ["RJH", "DAC"], seg2: ["DAC", "DXB"] }, { seg1: ["SPD", "DAC"], seg2: ["DAC", "SIN"] },
                { seg1: ["BZL", "DAC"], seg2: ["DAC", "KUL"] }, { seg1: ["CGP", "DAC"], seg2: ["DAC", "BKK"] }, { seg1: ["ZYL", "DAC"], seg2: ["DAC", "DOH"] },
                { seg1: ["JSR", "DAC"], seg2: ["DAC", "JED"] }, { seg1: ["CCU", "DAC"], seg2: ["DAC", "CXB"] }, { seg1: ["DXB", "DAC"], seg2: ["DAC", "CGP"] },
                { seg1: ["SIN", "DAC"], seg2: ["DAC", "ZYL"] }, { seg1: ["KUL", "DAC"], seg2: ["DAC", "JSR"] }, { seg1: ["MCT", "DAC"], seg2: ["DAC", "RJH"] }
            ];
            domesticRoutes.forEach(r => r.intl = false); internationalRoutes.forEach(r => r.intl = true);
            const connectingRoutes = domesticRoutes.flatMap((d, i) => [internationalRoutes[i], d]);   // alternate so every page shows both
            const airports = ["AUH", "DAC", "CXB", "JSR", "ZYL", "CGP", "SPD", "RJH", "BZL", "TKR"];
            const origins = ["AUH", "DAC", "CXB", "JSR", "ZYL", "CGP", "SPD", "RJH", "BZL", "TKR"];
            const destinations = ["DAC", "CXB", "JSR", "ZYL", "CGP", "SPD", "AUH", "CGP", "ZYL", "DAC"];
            const transitTimes = ["150 mins", "120 mins", "90 mins", "180 mins", "210 mins", "75 mins", "135 mins", "165 mins", "105 mins", "195 mins"];
            
            const fareAssignments = [
                ["92%", "08%"], ["85%", "15%"], ["78%", "22%"], ["95%", "05%"], ["88%", "12%"],
                ["80%", "20%"], ["90%", "10%"], ["82%", "18%"], ["76%", "24%"], ["94%", "06%"],
                ["60%", "40%"], ["62%", "38%"], ["55%", "45%"], ["70%", "30%"], ["65%", "35%"],
                ["75%", "25%"], ["68%", "32%"], ["72%", "28%"], ["58%", "42%"], ["81%", "19%"]
            ];
            
            const daysPatterns = [
                [true, true, true, true, true, true, true], // All days
                [true, false, true, false, true, false, true], // Mo, We, Fr, Su
                [false, true, false, true, false, true, false], // Tu, Th, Sa
                [true, true, true, true, true, false, false], // Mo-Fr
                [false, false, false, false, false, true, true], // Sa, Su
                [true, true, true, false, false, false, false], // Mo, Tu, We
                [false, false, false, true, true, true, true], // Th, Fr, Sa, Su
                [true, false, false, true, false, false, true], // Mo, Th, Su
                [false, true, true, false, true, true, false] // Tu, We, Fr, Sa
            ];
            
            const dayAbbreviations = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
            const history = {};
            
            for (let i = 1; i <= connectingRoutes.length; i++) {
                const routeIndex = i - 1;
                const route = connectingRoutes[routeIndex];
                const legNo = Math.floor(routeIndex / 2);   // domestic legs BS 1xx, international BS 3xx
                const seg1Flight = 'BS ' + ((route.intl ? 301 : 101) + legNo * 2), seg2Flight = 'BS ' + ((route.intl ? 302 : 102) + legNo * 2);
                const transitIndex = Math.floor(Math.random() * transitTimes.length);
                const fareIndex = Math.floor(Math.random() * fareAssignments.length);
                const daysIndex = Math.floor(Math.random() * daysPatterns.length);
                
                // every connecting flight is running today: it started 1-5 months ago and ends 2-7 months from now
                const today = new Date(); today.setHours(0, 0, 0, 0);
                const startDate = new Date(today); startDate.setDate(startDate.getDate() - (30 + Math.floor(Math.random() * 121)));
                const endDate = new Date(today); endDate.setDate(endDate.getDate() + (60 + Math.floor(Math.random() * 151)));
                
                const formatDate = (date) => {
                    const day = date.getDate().toString().padStart(2, '0');
                    const month = (date.getMonth() + 1).toString().padStart(2, '0');
                    const year = date.getFullYear();
                    return `${day}-${month}-${year}`;
                };
                
                const flightId = 150000 + i;
                const segRoutes = [route.seg1.join(' - '), route.seg2.join(' - ')];
                const transitStr = randomTransit(transitRule(segRoutes));
                const segTimes = buildTimes(segRoutes, transitMins(transitStr), flightId);
                const flightData = {
                    id: flightId,
                    segments: [
                        { 
                            flight: seg1Flight,
                            route: `${route.seg1[0]} - ${route.seg1[1]}`, 
                            time1: segTimes[0],
                            time2: ""
                        },
                        { 
                            flight: seg2Flight,
                            route: `${route.seg2[0]} - ${route.seg2[1]}`, 
                            time1: segTimes[1],
                            time2: ""
                        }
                    ],
                    transitTime: transitStr,
                    fareAssignment: fareShares([route.seg1.join(' - '), route.seg2.join(' - ')]).map(pctText),   // by distance
                    daysPattern: daysPatterns[daysIndex],
                    validity: [formatDate(startDate), formatDate(endDate)],
                    published: Math.random() > 0.3,
                    mode: i % 3 === 0 ? 'auto' : 'manual'   // how the route was generated
                };
                
                flights.push(flightData);
                
                // Create history data for this flight
                history[flightId] = [
                    { 
                        date: "2024-03-15 14:30", 
                        user: "Admin User", 
                        action: "Created", 
                        description: "Initial creation of connecting flight" 
                    },
                    { 
                        date: "2024-03-16 09:15", 
                        user: "Supervisor", 
                        action: "Updated", 
                        description: "Adjusted transit time from 120 mins to " + randomTransit(transitRule([route.seg1.join(' - '), route.seg2.join(' - ')]))
                    },
                    { 
                        date: "2024-03-17 11:45", 
                        user: "Admin User", 
                        action: "Updated", 
                        description: "Modified fare assignment to " + fareShares([route.seg1.join(' - '), route.seg2.join(' - ')]).map(pctText).join("/")
                    },
                    { 
                        date: "2024-03-18 16:20", 
                        user: "Manager", 
                        action: "Published", 
                        description: flightData.published ? "Flight published for booking" : "Flight unpublished" 
                    }
                ];
            }
            return { flights, history };
        }

        // Load or initialize data
        function loadPersistentData() {
            // Version check: clear old data if format changed
            const storedVersion = localStorage.getItem(DATA_VERSION_KEY);
            if (storedVersion !== CURRENT_DATA_VERSION) {
                localStorage.removeItem(STORAGE_KEY);
                localStorage.removeItem(HISTORY_KEY);
                localStorage.setItem(DATA_VERSION_KEY, CURRENT_DATA_VERSION);
            }

            const storedFlights = localStorage.getItem(STORAGE_KEY);
            const storedHistory = localStorage.getItem(HISTORY_KEY);
            
            if (storedFlights && storedHistory) {
                try {
                    connectingFlightsData.length = 0;
                    const parsedFlights = JSON.parse(storedFlights);
                    parsedFlights.forEach(f => connectingFlightsData.push(f));
                    // fare assignment always follows the distance of the segments
                    connectingFlightsData.forEach(f => { if (f.segments && f.segments.length) f.fareAssignment = fareShares(f.segments.map(s => s.route)).map(pctText); });
                    // transit time must sit inside the allowed range of its route (domestic / India-Nepal / international)
                    connectingFlightsData.forEach(f => {
                        if (!f.segments || !f.segments.length) return;
                        if (!f.mode) f.mode = parseInt(f.id, 10) % 3 === 0 ? 'auto' : 'manual';
                        const rule = transitRule(f.segments.map(s => s.route)), m = transitMins(f.transitTime);
                        if (isNaN(m) || m < rule.min || m > rule.max) f.transitTime = Math.min(rule.max, Math.max(rule.min, isNaN(m) ? rule.def : m)) + ' mins';
                        // validity: every flight must be running today. Rows whose period has ended or not started are moved to a current period (same length, min. 60 days).
                        if (f.validity && f.validity.length === 2) {
                            const P = d => { const a = String(d).split('-'); return new Date(+a[2], a[1] - 1, +a[0]); }, F = d => String(d.getDate()).padStart(2, '0') + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + d.getFullYear();
                            const t0 = new Date(); t0.setHours(0, 0, 0, 0); const vs = P(f.validity[0]), ve = P(f.validity[1]);
                            if (isNaN(vs) || isNaN(ve) || vs > t0 || ve < t0) {
                                const len = isNaN(vs) || isNaN(ve) ? 180 : Math.max(60, Math.round((ve - vs) / 864e5));
                                const back = 20 + (parseInt(f.id, 10) * 7) % 70, ns = new Date(t0), ne = new Date(t0);
                                ns.setDate(ns.getDate() - back); ne.setDate(ne.getDate() + Math.max(30, len - back));
                                f.validity = [F(ns), F(ne)];
                            }
                        }
                        // times of operation: one "dep arr LT" line per segment; rebuild any row that still has the old format
                        if (f.segments.some(s => !/^\d{2}:\d{2} \d{2}:\d{2}LT$/.test(s.time1 || ''))) {
                            const tt = buildTimes(f.segments.map(s => s.route), transitMins(f.transitTime), f.id);
                            f.segments.forEach((s, k) => { s.time1 = tt[k]; s.time2 = ''; });
                        }
                    });
                    
                    const parsedHistory = JSON.parse(storedHistory);
                    Object.assign(flightHistory, parsedHistory);
                } catch (e) {
                    console.warn("Failed to parse stored data, using defaults");
                    const defaults = generateDefaultData();
                    connectingFlightsData.length = 0;
                    defaults.flights.forEach(f => connectingFlightsData.push(f));
                    Object.assign(flightHistory, defaults.history);
                }
            } else {
                const defaults = generateDefaultData();
                defaults.flights.forEach(f => connectingFlightsData.push(f));
                Object.assign(flightHistory, defaults.history);
            }
        }

        // Save both datasets to localStorage
        function persistAllData() {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(connectingFlightsData));
            localStorage.setItem(HISTORY_KEY, JSON.stringify(flightHistory));
        }

        // Global variables
        const connectingFlightsData = [];
        const flightHistory = {};
        // Activity log seed data (newest-first)
        let activityLogs = [
            { id: 12, type: 'update', route: 'DAC → CGP → CXB', user: 'Admin User',   timestamp: '2026-06-24 09:42:11', details: 'Updated transit time and fare assignment for connecting flight' },
            { id: 11, type: 'create', route: 'DAC → DXB → LHR', user: 'Admin User',   timestamp: '2026-06-23 17:15:48', details: 'Created connecting flight via generate form' },
            { id: 10, type: 'delete', route: 'CGP → DAC → JFK', user: 'Maruf Boksh',  timestamp: '2026-06-23 11:03:27', details: 'Deleted obsolete connecting flight from inventory' },
            { id: 9,  type: 'update', route: 'DAC → SIN → SYD', user: 'Admin User',   timestamp: '2026-06-22 14:38:55', details: 'Updated days of operation pattern for connecting flight' },
            { id: 8,  type: 'create', route: 'ZYL → DAC → BKK', user: 'Maruf Boksh',  timestamp: '2026-06-22 08:21:09', details: 'Created connecting flight via generate form' },
            { id: 7,  type: 'update', route: 'DAC → DOH → CDG', user: 'Admin User',   timestamp: '2026-06-21 19:57:33', details: 'Updated validity period for connecting flight' },
            { id: 6,  type: 'create', route: 'CXB → DAC → KUL', user: 'Admin User',   timestamp: '2026-06-21 10:12:44', details: 'Created connecting flight via generate form' },
            { id: 5,  type: 'delete', route: 'DAC → IST → AMS', user: 'Maruf Boksh',  timestamp: '2026-06-20 16:45:02', details: 'Deleted duplicate connecting flight entry' },
            { id: 4,  type: 'update', route: 'JSR → DAC → DXB', user: 'Admin User',   timestamp: '2026-06-20 09:30:18', details: 'Updated published status and fare for connecting flight' },
            { id: 3,  type: 'create', route: 'DAC → KTM → PEK', user: 'Admin User',   timestamp: '2026-06-19 13:08:51', details: 'Created connecting flight via generate form' },
            { id: 2,  type: 'create', route: 'RJH → DAC → SIN', user: 'Maruf Boksh',  timestamp: '2026-06-19 07:55:26', details: 'Created connecting flight via generate form' },
            { id: 1,  type: 'update', route: 'DAC → CGP → DXB', user: 'Admin User',   timestamp: '2026-06-18 18:22:40', details: 'Updated transit time for connecting flight' }
        ];
        let currentPage = 1;
        let filteredData = [];
        let flightToDelete = null;
        let currentFlightId = null;
        let isEditMode = false;

        // ===== Activity Logs (al-* timeline design) =====
        let cfAlActiveFilter = 'all';
        let cfAlSearchQuery = '';
        let cfAlControlsWired = false;

        const cfAlIcons  = { added:'fa-plus-circle', edited:'fa-pen', deleted:'fa-trash', export:'fa-download' };

        // Map activity-log type -> visual category
        function cfAlGetCategory(type) {
            switch ((type || '').toLowerCase()) {
                case 'create': return 'added';
                case 'update': return 'edited';
                case 'delete': return 'deleted';
                default:       return 'edited';
            }
        }

        // Map history action -> visual category
        function cfHistoryGetCategory(action) {
            switch ((action || '').toLowerCase()) {
                case 'created': return 'added';
                case 'updated': return 'edited';
                case 'deleted':
                case 'removed': return 'deleted';
                default:        return 'edited';
            }
        }

        function cfAlUpdateStats() {
            const counts = { added:0, edited:0, deleted:0, export:0 };
            activityLogs.forEach(log => { const c = cfAlGetCategory(log.type); if (counts[c] !== undefined) counts[c]++; });
            const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
            setTxt('cfAlStatAdded',   counts.added);
            setTxt('cfAlStatEdited',  counts.edited);
            setTxt('cfAlStatDeleted', counts.deleted);
            setTxt('cfAlStatExport',  counts.export);
        }

        function cfAlRenderTimeline() {
            const timeline  = document.getElementById('cfAlTimeline');
            const countText = document.getElementById('cfAlCount');
            if (!timeline) return;

            const q = cfAlSearchQuery.toLowerCase();
            const filtered = activityLogs.filter(log => {
                const cat = cfAlGetCategory(log.type);
                const matchFilter = cfAlActiveFilter === 'all' || cat === cfAlActiveFilter;
                const matchSearch = !q
                    || (log.route     && log.route.toLowerCase().includes(q))
                    || (log.details   && log.details.toLowerCase().includes(q))
                    || (log.user      && log.user.toLowerCase().includes(q))
                    || (log.type      && log.type.toLowerCase().includes(q))
                    || (log.timestamp && log.timestamp.toLowerCase().includes(q));
                return matchFilter && matchSearch;
            }).slice(0, 10); // show only the 10 most recent matching logs

            if (countText) countText.textContent = `${filtered.length} entr${filtered.length === 1 ? 'y' : 'ies'}`;

            if (filtered.length === 0) {
                timeline.innerHTML = `<div class="al-empty"><i class="fas fa-inbox"></i><p>No log entries found</p></div>`;
                return;
            }

            timeline.innerHTML = filtered.map((log, i) => {
                const cat   = cfAlGetCategory(log.type);
                const icon  = cfAlIcons[cat] || 'fa-circle';
                const label = (log.type || '').toUpperCase();
                return `
                <div class="al-entry" style="animation-delay:${i * 0.04}s">
                    <div class="al-entry-icon ${cat}"><i class="fas ${icon}"></i></div>
                    <div class="al-entry-body">
                        <div class="al-entry-top">
                            <span class="al-badge ${cat}">${label}</span>
                            <span style="font-size:13px;font-weight:600;color:#1e293b;">${log.route || ''}</span>
                        </div>
                        <div class="al-entry-detail">${log.details || ''}</div>
                        <div class="al-entry-meta">
                            <span class="al-meta-item"><i class="fas fa-user"></i>${log.user || ''}</span>
                            <span class="al-meta-item"><i class="fas fa-clock"></i>${log.timestamp || ''}</span>
                        </div>
                    </div>
                </div>`;
            }).join('');
        }

        function cfAlExportCsv() {
            const esc = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
            let csv = 'Timestamp,Type,Route,Details,User\n';
            activityLogs.forEach(log => {
                csv += [esc(log.timestamp), esc(log.type), esc(log.route), esc(log.details), esc(log.user)].join(',') + '\n';
            });
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.setAttribute('hidden', '');
            a.setAttribute('href', url);
            a.setAttribute('download', 'connecting-flights-activity-logs.csv');
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
        }

        // Wire toolbar controls once, reset state, then render
        function loadActivityLogs() {
            cfAlActiveFilter = 'all';
            cfAlSearchQuery  = '';

            const modal = document.getElementById('activityLogsModal');
            if (!modal) return;

            // Reset filter tabs visual state
            modal.querySelectorAll('.al-filter-tab').forEach(b => {
                b.className = 'al-filter-tab';
                if (b.dataset.filter === 'all') b.classList.add('f-all');
            });

            const search = document.getElementById('cfAlSearch');
            if (search) search.value = '';

            if (!cfAlControlsWired) {
                if (search) {
                    search.oninput = () => { cfAlSearchQuery = search.value; cfAlRenderTimeline(); };
                }
                modal.querySelectorAll('.al-filter-tab').forEach(btn => {
                    btn.onclick = () => {
                        cfAlActiveFilter = btn.dataset.filter;
                        modal.querySelectorAll('.al-filter-tab').forEach(b => b.className = 'al-filter-tab');
                        const cls = cfAlActiveFilter === 'all'     ? 'f-all'
                                  : cfAlActiveFilter === 'added'    ? 'f-added'
                                  : cfAlActiveFilter === 'edited'   ? 'f-edited'
                                  : cfAlActiveFilter === 'deleted'  ? 'f-deleted' : 'f-all';
                        btn.classList.add(cls);
                        cfAlRenderTimeline();
                    };
                });
                const expBtn = document.getElementById('cfAlExport');
                if (expBtn) expBtn.onclick = cfAlExportCsv;
                cfAlControlsWired = true;
            }

            cfAlUpdateStats();
            cfAlRenderTimeline();
        }

        const dayIds = ["dayMo", "dayTu", "dayWe", "dayTh", "dayFr", "daySa", "daySu"];
        const dayAbbreviations = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

        // Initialize date pickers
        let dateFromPicker, dateToPicker, validityFromPicker, validityToPicker;
        function initDatePickers() {
            dateFromPicker = flatpickr("#dateFrom", {
                dateFormat: "d-m-Y",
                onChange: function(selectedDates, dateStr) {
                    if (dateToPicker) dateToPicker.set("minDate", dateStr);
                    currentPage = 1; initializeTable();
                }
            });
            dateToPicker = flatpickr("#dateTo", {
                dateFormat: "d-m-Y",
                onChange: function(selectedDates, dateStr) {
                    if (dateFromPicker) dateFromPicker.set("maxDate", dateStr);
                    currentPage = 1; initializeTable();
                }
            });
            validityFromPicker = flatpickr("#validityFrom", { dateFormat: "d-m-Y", allowInput: true });
            validityToPicker   = flatpickr("#validityTo",   { dateFormat: "d-m-Y", allowInput: true });
        }

        // Toggle form
        function toggleFormSection(show) {
            const formSection = document.getElementById('formSection');
            const tableSection = document.getElementById('tableSection');
            if (show) {
                formSection.classList.add('active');
                tableSection.classList.add('split-active');
            } else {
                formSection.classList.remove('active');
                tableSection.classList.remove('split-active');
                resetForm();
            }
        }

        // ---------- dynamic flight segments (limited by "Maximum number of flight schedules") ----------
        const MIN_SEGMENTS = 2, MAX_SEGMENTS_LIMIT = 6;
        const routeChain = f => f.segments.map(s => s.route).join(' → ');
        function segCount() { return 2 + document.querySelectorAll('#extraSegments .seg-extra').length; }
        function maxSeg() { const v = parseInt(document.getElementById('maxSegments').value, 10); return isNaN(v) ? MIN_SEGMENTS : Math.min(MAX_SEGMENTS_LIMIT, Math.max(MIN_SEGMENTS, v)); }
        function segHint(msg, bad) { const h = document.getElementById('segHint'); h.textContent = msg; h.classList.toggle('bad', !!bad); }
        function refreshSegUI() {
            const n = segCount(), max = maxSeg(), btn = document.getElementById('addSegmentBtn');
            btn.disabled = n >= max;
            btn.innerHTML = n >= max ? '<i class="fa-solid fa-lock"></i> Maximum of ' + max + ' segments reached' : '<i class="fa-solid fa-plus"></i> Add flight segment (' + n + ' of ' + max + ')';
            segHint(n + ' of ' + max + ' flight schedules used', false);
            updateFareBox();
            const extras = document.querySelectorAll('#extraSegments .seg-extra');
            extras.forEach((el, i) => { const rm = el.querySelector('.seg-remove'); if (rm) rm.style.display = i === extras.length - 1 ? '' : 'none'; });
        }
        function addSegmentBlock(data) {
            const n = segCount() + 1, wrap = document.createElement('div');
            wrap.className = 'form-group seg-block seg-extra seg-' + n; wrap.dataset.seg = n;
            const org = document.getElementById('segment2Origin').innerHTML, dst = document.getElementById('segment2Destination').innerHTML;
            wrap.innerHTML = '<label><span class="seg-badge">' + n + '</span> Flight Segment ' + n + '<button type="button" class="seg-remove" title="Remove this segment"><i class="fa-solid fa-xmark"></i> Remove</button></label>' +
                '<div class="form-row"><div class="form-col"><input type="text" id="segment' + n + 'Flight" class="form-input" placeholder="Flight Number (e.g., BS 143)"></div>' +
                '<div class="form-col"><select id="segment' + n + 'Origin" class="form-select">' + org + '</select></div>' +
                '<div class="form-col"><select id="segment' + n + 'Destination" class="form-select">' + dst + '</select></div></div>' +
                '<div class="form-row"><div class="form-col"><input type="text" id="segment' + n + 'Time1" class="form-input" placeholder="Time 1 (e.g., 08:30 09:20LT)"></div>' +
                '<div class="form-col"><input type="text" id="segment' + n + 'Time2" class="form-input" placeholder="Time 2 (e.g., 12:45 13:50LT)"></div></div>';
            document.getElementById('extraSegments').appendChild(wrap);
            if (data) {
                const r = (data.route || '').split(' - ');
                document.getElementById('segment' + n + 'Flight').value = data.flight || '';
                document.getElementById('segment' + n + 'Origin').value = r[0] || '';
                document.getElementById('segment' + n + 'Destination').value = r[1] || '';
                document.getElementById('segment' + n + 'Time1').value = data.time1 || '';
                document.getElementById('segment' + n + 'Time2').value = data.time2 || '';
            }
            wrap.querySelector('.seg-remove').addEventListener('click', () => { wrap.remove(); refreshSegUI(); });
            refreshSegUI();
        }
        function clearExtraSegments() { document.getElementById('extraSegments').innerHTML = ''; refreshSegUI(); }
        // returns the extra segments (3, 4, ...) or null when one of them is incomplete
        function collectExtraSegments() {
            const out = [];
            for (let n = 3; n <= segCount(); n++) {
                const f = document.getElementById('segment' + n + 'Flight').value, o = document.getElementById('segment' + n + 'Origin').value, d = document.getElementById('segment' + n + 'Destination').value;
                if (!f || !o || !d) return null;
                out.push({ flight: f, route: o + ' - ' + d, time1: document.getElementById('segment' + n + 'Time1').value, time2: document.getElementById('segment' + n + 'Time2').value });
            }
            return out;
        }
        document.getElementById('addSegmentBtn').addEventListener('click', () => {
            if (segCount() >= maxSeg()) { segHint('The maximum number of flight schedules (' + maxSeg() + ') is reached', true); return; }
            addSegmentBlock(null);
        });
        document.getElementById('maxSegments').addEventListener('input', function () {
            const v = parseInt(this.value, 10);
            if (isNaN(v)) { refreshSegUI(); return; }
            if (v < segCount()) { segHint('You already have ' + segCount() + ' segments: remove one before lowering the maximum', true); return; }
            if (v > MAX_SEGMENTS_LIMIT) { this.value = MAX_SEGMENTS_LIMIT; }
            refreshSegUI();
        });
        document.getElementById('maxSegments').addEventListener('blur', function () {
            const n = segCount(); let v = parseInt(this.value, 10);
            if (isNaN(v) || v < MIN_SEGMENTS) v = MIN_SEGMENTS;
            if (v < n) v = n;
            if (v > MAX_SEGMENTS_LIMIT) v = MAX_SEGMENTS_LIMIT;
            this.value = v; refreshSegUI();
        });
        // fare assignment: one read-only share per segment, recalculated from the distance whenever an airport or a segment changes
        function updateFareBox() {
            const box = document.getElementById('fareBox'); if (!box) return;
            const n = segCount(), routes = [], colors = ['#4a90d9', '#3fb27a', '#8b5cf6', '#e0607e', '#2aa5c4', '#6b7686'];
            for (let k = 1; k <= n; k++) { const o = document.getElementById('segment' + k + 'Origin'), d = document.getElementById('segment' + k + 'Destination'); routes.push(o && d && o.value && d.value ? o.value + ' - ' + d.value : null); }
            const done = routes.every(r => r), shares = done ? fareShares(routes) : null;
            let h = '<div class="fare-bar">' + routes.map((r, i) => '<span style="width:' + (done ? shares[i] : 100 / n) + '%;background:' + colors[i] + '">' + (done ? pctText(shares[i]) : '') + '</span>').join('') + '</div><div class="fare-items">';
            routes.forEach((r, i) => { h += '<div class="fare-item"><label for="fareAssignment' + (i + 1) + '"><i style="background:' + colors[i] + '"></i>Fare Assignment Line ' + (i + 1) + '</label><input type="text" id="fareAssignment' + (i + 1) + '" class="form-input" readonly value="' + (done ? pctText(shares[i]) : '') + '" placeholder="Select airports"><small>' + (r ? routeKm(r).toLocaleString() + ' km · ' + r : 'Choose the airports of segment ' + (i + 1)) + '</small></div>'; });
            box.innerHTML = h + '</div><div class="fare-total">Total ' + (done ? '100%' : '—') + '</div>';
            updateTransit(routes, done);
        }
        // transit time: allowed range follows the route; the field is filled with the recommended value until the user types their own
        function updateTransit(routes, done) {
            const input = document.getElementById('transitTime'), hint = document.getElementById('transitHint'); if (!input || !hint) return;
            if (!done) { hint.textContent = 'Select the airports to see the allowed transit time'; hint.classList.remove('bad'); return; }
            const rule = transitRule(routes), m = transitMins(input.value);
            if (!input.value || input.dataset.auto === '1') { input.value = rule.def + ' mins'; input.dataset.auto = '1'; }
            const cur = transitMins(input.value), bad = isNaN(cur) || cur < rule.min || cur > rule.max;
            hint.textContent = 'Allowed for a ' + rule.kind + ' connection: ' + rule.min + '–' + rule.max + ' mins' + (rule.max === 120 && rule.def === 120 ? ' (wide-body long haul needs the extra time)' : '');
            hint.classList.toggle('bad', bad);
        }
        document.getElementById('transitTime').addEventListener('input', function () { this.dataset.auto = '0'; updateFareBox(); });
        document.getElementById('connectingFlightForm').addEventListener('change', e => { if (/^segment\d+(Origin|Destination)$/.test(e.target.id)) updateFareBox(); });
        refreshSegUI();

        function resetForm() {
            document.getElementById('connectingFlightForm').reset();
            document.getElementById('flightId').value = '';
            document.getElementById('formTitle').textContent = 'Add New Connecting Flight';
            dayIds.forEach(dayId => document.getElementById(dayId).checked = false);
            document.getElementById('published').checked = true;
            document.getElementById('segment1Origin').value = '';
            document.getElementById('segment1Destination').value = '';
            document.getElementById('segment2Origin').value = '';
            document.getElementById('segment2Destination').value = '';
            document.getElementById('maxSegments').value = 2;
            document.getElementById('transitTime').dataset.auto = '1';
            clearExtraSegments();
            currentFlightId = null;
            isEditMode = false;
        }

        function loadFlightIntoForm(flightId) {
            const flight = connectingFlightsData.find(f => f.id === flightId);
            if (!flight) return;
            currentFlightId = flightId;
            isEditMode = true;
            document.getElementById('formTitle').textContent = `Edit Connecting Flight #${flightId}`;
            document.getElementById('flightId').value = flight.id;
            
            const seg1Route = flight.segments[0].route.split(' - ');
            document.getElementById('segment1Flight').value = flight.segments[0].flight;
            document.getElementById('segment1Origin').value = seg1Route[0];
            document.getElementById('segment1Destination').value = seg1Route[1];
            document.getElementById('segment1Time1').value = flight.segments[0].time1;
            document.getElementById('segment1Time2').value = flight.segments[0].time2;
            
            const seg2Route = flight.segments[1].route.split(' - ');
            document.getElementById('segment2Flight').value = flight.segments[1].flight;
            document.getElementById('segment2Origin').value = seg2Route[0];
            document.getElementById('segment2Destination').value = seg2Route[1];
            document.getElementById('segment2Time1').value = flight.segments[1].time1;
            document.getElementById('segment2Time2').value = flight.segments[1].time2;
            clearExtraSegments();
            for (let i = 2; i < flight.segments.length; i++) addSegmentBlock(flight.segments[i]);
            document.getElementById('maxSegments').value = flight.maxSegments || Math.max(2, flight.segments.length);
            refreshSegUI();
            
            document.getElementById('transitTime').value = flight.transitTime;
            document.getElementById('transitTime').dataset.auto = '0';
            updateFareBox();
            document.getElementById('published').checked = flight.published;
            updateFareBox();
            
            dayIds.forEach((dayId, index) => {
                document.getElementById(dayId).checked = flight.daysPattern[index];
            });
            
            document.getElementById('validityFrom').value = flight.validity[0];
            document.getElementById('validityTo').value = flight.validity[1];
            
            toggleFormSection(true);
        }

        function saveFlight() {
            const flightId = isEditMode ? currentFlightId : Math.max(...connectingFlightsData.map(f => f.id), 150050) + 1;
            const segment1Flight = document.getElementById('segment1Flight').value;
            const segment1Origin = document.getElementById('segment1Origin').value;
            const segment1Destination = document.getElementById('segment1Destination').value;
            const segment1Time1 = document.getElementById('segment1Time1').value;
            const segment1Time2 = document.getElementById('segment1Time2').value;
            const segment2Flight = document.getElementById('segment2Flight').value;
            const segment2Origin = document.getElementById('segment2Origin').value;
            const segment2Destination = document.getElementById('segment2Destination').value;
            const segment2Time1 = document.getElementById('segment2Time1').value;
            const segment2Time2 = document.getElementById('segment2Time2').value;
            const transitTime = document.getElementById('transitTime').value;
            const published = document.getElementById('published').checked;
            const fareValues = Array.from({ length: segCount() }, (_, i) => (document.getElementById('fareAssignment' + (i + 1)) || {}).value || '');
            const daysPattern = dayIds.map(dayId => document.getElementById(dayId).checked);
            const validityFrom = document.getElementById('validityFrom').value;
            const validityTo = document.getElementById('validityTo').value;

            const extraSegs = collectExtraSegments();
            if (segCount() > maxSeg()) { alert('The form has ' + segCount() + ' segments but the maximum number of flight schedules is ' + maxSeg() + '.'); return; }
            if (extraSegs === null || !segment1Flight || !segment1Origin || !segment1Destination || !segment2Flight || !segment2Origin || !segment2Destination || !transitTime || !validityFrom || !validityTo) {
                alert('Please fill in all required fields.');
                return;
            }

            const tRule = transitRule([segment1Origin + ' - ' + segment1Destination, segment2Origin + ' - ' + segment2Destination, ...extraSegs.map(s => s.route)]), tMins = transitMins(transitTime);
            if (isNaN(tMins) || tMins < tRule.min || tMins > tRule.max) {
                alert('The transit time must be between ' + tRule.min + ' and ' + tRule.max + ' mins for a ' + tRule.kind + ' connecting flight.');
                return;
            }

            const flightData = {
                id: flightId,
                segments: [
                    { flight: segment1Flight, route: `${segment1Origin} - ${segment1Destination}`, time1: segment1Time1, time2: segment1Time2 },
                    { flight: segment2Flight, route: `${segment2Origin} - ${segment2Destination}`, time1: segment2Time1, time2: segment2Time2 },
                    ...extraSegs
                ],
                maxSegments: maxSeg(),
                transitTime: transitTime,
                fareAssignment: fareValues,
                daysPattern: daysPattern,
                validity: [validityFrom, validityTo],
                published: published,
                mode: (connectingFlightsData.find(f => f.id === flightId) || {}).mode || 'manual'   // flights saved from this form are manual
            };

            const flightRoute = routeChain(flightData);
            if (isEditMode) {
                const index = connectingFlightsData.findIndex(f => f.id === flightId);
                if (index !== -1) {
                    connectingFlightsData[index] = flightData;
                    if (!flightHistory[flightId]) flightHistory[flightId] = [];
                    flightHistory[flightId].push({ date: new Date().toLocaleString(), user: "Admin User", action: "Updated", description: "Flight details updated via form" });
                    activityLogs.unshift({ id: activityLogs.length + 1, type: 'update', route: flightRoute, user: 'Admin User', timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19), details: 'Updated connecting flight details via form' });
                }
            } else {
                connectingFlightsData.push(flightData);
                flightHistory[flightId] = [ { date: new Date().toLocaleString(), user: "Admin User", action: "Created", description: "Flight created via form" } ];
                activityLogs.unshift({ id: activityLogs.length + 1, type: 'create', route: flightRoute, user: 'Admin User', timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19), details: 'Created connecting flight via generate form' });
            }

            persistAllData(); // <-- SAVE TO LOCALSTORAGE

            currentPage = 1;
            initializeTable();
            toggleFormSection(false);
        }

        // Parse DD-MM-YYYY string → Date object
        function parseDate(str) {
            if (!str) return null;
            const parts = str.split('-');
            if (parts.length !== 3) return null;
            // parts: [DD, MM, YYYY]
            return new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
        }

        // Get start/end of a named date range relative to today
        function getNamedRange(filter) {
            const now = new Date();
            const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            switch (filter) {
                case 'today':
                    return { from: today, to: today };
                case 'yesterday': {
                    const y = new Date(today); y.setDate(y.getDate() - 1);
                    return { from: y, to: y };
                }
                case 'last7days': {
                    const f = new Date(today); f.setDate(f.getDate() - 6);
                    return { from: f, to: today };
                }
                case 'thisMonth':
                    return { from: new Date(today.getFullYear(), today.getMonth(), 1),
                             to:   new Date(today.getFullYear(), today.getMonth() + 1, 0) };
                case 'lastMonth':
                    return { from: new Date(today.getFullYear(), today.getMonth() - 1, 1),
                             to:   new Date(today.getFullYear(), today.getMonth(), 0) };
                case 'thisYear':
                    return { from: new Date(today.getFullYear(), 0, 1),
                             to:   new Date(today.getFullYear(), 11, 31) };
                case 'lastYear':
                    return { from: new Date(today.getFullYear() - 1, 0, 1),
                             to:   new Date(today.getFullYear() - 1, 11, 31) };
                default: return null;
            }
        }

        // ===== Search and Filter card =====
        const CF_AIRPORT_NAMES = { DAC: 'Dhaka', BZL: 'Barishal', CGP: 'Chattogram', CXB: "Cox's Bazar", JSR: 'Jashore', RJH: 'Rajshahi', SPD: 'Saidpur', ZYL: 'Sylhet', BKK: 'Bangkok', CAN: 'Guangzhou', CCU: 'Kolkata', DEL: 'Delhi', DOH: 'Doha', DXB: 'Dubai', JED: 'Jeddah', KTM: 'Kathmandu', KUL: 'Kuala Lumpur', MAA: 'Chennai', MCT: 'Muscat', SIN: 'Singapore' };
        const CF_DEFAULTS = { minConn: '30', maxConn: '120', genMin: '10', genMax: '300' };
        const cfEl = id => document.getElementById(id);
        const cfDays = new Set();
        // everything a flight can be searched by, as one lower-case text
        function cfHay(f) {
            const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
            const parts = [f.id, f.transitTime, f.published ? 'published' : 'draft unpublished non published', f.mode === 'auto' ? 'automatic automatically' : 'manual manually', (f.fareAssignment || []).join(' '), (f.validity || []).join(' '), f.daysPattern.map((on, i) => on ? DAYS[i] : '').join(' ')];
            f.segments.forEach(s => { const r = String(s.route).split(' - '); parts.push(s.flight, String(s.flight).replace(/\s+/g, ''), s.route, r.join(' '), s.time1 || '', r.map(a => CF_AIRPORT_NAMES[a] || '').join(' ')); });
            return parts.join(' | ').toLowerCase();
        }        const cfDate = id => { const v = cfEl(id).value.trim(), d = v ? parseDate(v) : null; return d && !isNaN(d) ? d : null; };   // typed text that is not a date is ignored
        function cfRead() {
            const num = id => { const v = parseInt(cfEl(id).value, 10); return isNaN(v) ? null : v; };
            const r = {
                dep: cfEl('cfDep').value, arr: cfEl('cfArr').value, from: cfDate('cfFrom'), to: cfDate('cfTo'),
                airline: cfEl('cfAirline').value.trim().toUpperCase(), flightNo: cfEl('cfFlightNo').value.trim(), transit: cfEl('cfTransit').value, days: [...cfDays],
                status: (document.querySelector('input[name="cfStatus"]:checked') || {}).value || 'all', mode: (document.querySelector('input[name="cfMode"]:checked') || {}).value || 'all',
                minConn: num('cfMinConn'), maxConn: num('cfMaxConn'), genMin: num('cfGenMin'), genMax: num('cfGenMax')
            };
            // a start after the end is read the other way round
            if (r.from && r.to && r.from > r.to) { const t = r.from; r.from = r.to; r.to = t; }
            if (r.minConn !== null && r.maxConn !== null && r.minConn > r.maxConn) { const t = r.minConn; r.minConn = r.maxConn; r.maxConn = t; }
            if (r.genMin !== null && r.genMax !== null && r.genMin > r.genMax) { const t = r.genMin; r.genMin = r.genMax; r.genMax = t; }
            return r;
        }
        function cfMatch(flight, f) {
            const ends = flight.segments.map(s => String(s.route).split(' - '));
            // Departure / Arrival: the airports the passenger can travel between on this connecting flight.
            // stops = origin, every transit airport, final destination (e.g. JSR, DAC, CXB). Departure must come before arrival.
            const stops = [ends[0][0]].concat(ends.map(e => e[1]));
            const di = f.dep ? stops.indexOf(f.dep) : -1, ai = f.arr ? stops.lastIndexOf(f.arr) : -1;
            if (f.dep && (di < 0 || di >= stops.length - 1)) return false;
            if (f.arr && ai < 1) return false;
            if (f.dep && f.arr && di >= ai) return false;
            if (f.from || f.to) {   // validity overlaps the chosen dates
                const vf = parseDate(flight.validity[0]), vt = parseDate(flight.validity[1]);
                if (!vf || !vt) return false;
                if (f.from && vt < f.from) return false;
                if (f.to && vf > f.to) return false;
            }
            if (f.airline && !flight.segments.some(s => String(s.flight).replace(/\s+/g, '').toUpperCase().startsWith(f.airline))) return false;
            if (f.flightNo && !flight.segments.some(s => String(s.flight).replace(/\D+/g, '').includes(f.flightNo.replace(/\D+/g, '')))) return false;
            if (f.transit && !ends.slice(0, -1).some(e => e[1] === f.transit)) return false;
            if (f.days.length && !f.days.every(d => flight.daysPattern[d])) return false;
            if (f.status === 'pub' && !flight.published) return false;
            if (f.status === 'non' && flight.published) return false;
            if (f.mode !== 'all' && (flight.mode || 'manual') !== f.mode) return false;
            const t = transitMins(flight.transitTime), lo = Math.max(f.minConn === null ? 0 : f.minConn, f.genMin === null ? 0 : f.genMin), hi = Math.min(f.maxConn === null ? Infinity : f.maxConn, f.genMax === null ? Infinity : f.genMax);
            if (!isNaN(t) && (t < lo || t > hi)) return false;
            return true;
        }
        function cfCountActive() {
            const f = cfRead(); let n = 0;
            if (cfEl('cfQuery').value.trim()) n++; if (f.dep) n++; if (f.arr) n++; if (f.from) n++; if (f.to) n++; if (f.airline) n++; if (f.flightNo) n++; if (f.transit) n++; if (f.days.length) n++;
            if (f.status !== 'all') n++; if (f.mode !== 'all') n++;
            if (String(cfEl('cfMinConn').value) !== CF_DEFAULTS.minConn || String(cfEl('cfMaxConn').value) !== CF_DEFAULTS.maxConn) n++;
            if (String(cfEl('cfGenMin').value) !== CF_DEFAULTS.genMin || String(cfEl('cfGenMax').value) !== CF_DEFAULTS.genMax) n++;
            const chip = cfEl('cfActive'); chip.style.display = n ? '' : 'none'; chip.textContent = n + ' active';
            if (cfEl('cfCount')) cfEl('cfCount').innerHTML = '';   // the result count text was removed from the header
            [['cfMinConn', 'cfMaxConn'], ['cfGenMin', 'cfGenMax']].forEach(pr => { const a = parseInt(cfEl(pr[0]).value, 10), b = parseInt(cfEl(pr[1]).value, 10), bad = !isNaN(a) && !isNaN(b) && a > b; cfEl(pr[0]).classList.toggle('bad', bad); cfEl(pr[1]).classList.toggle('bad', bad); });
        }
        function cfRun() { currentPage = 1; initializeTable(); cfCountActive(); }
        function cfReset() {
            ['cfDep', 'cfArr', 'cfTransit'].forEach(id => cfEl(id).value = '');
            ['cfAirline', 'cfFlightNo', 'cfQuery'].forEach(id => cfEl(id).value = '');
            cfFromPicker.clear(); cfToPicker.clear(); cfFromPicker.set('maxDate', null); cfToPicker.set('minDate', null);
            cfEl('cfMinConn').value = CF_DEFAULTS.minConn; cfEl('cfMaxConn').value = CF_DEFAULTS.maxConn; cfEl('cfGenMin').value = CF_DEFAULTS.genMin; cfEl('cfGenMax').value = CF_DEFAULTS.genMax;
            cfDays.clear(); document.querySelectorAll('#cfDays button').forEach(b => b.classList.remove('on'));
            document.querySelector('input[name="cfStatus"][value="all"]').checked = true; document.querySelector('input[name="cfMode"][value="all"]').checked = true;
            cfRun();
        }
        let cfFromPicker, cfToPicker;
        (function cfInit() {
            const opts = (all) => '<option value="">' + all + '</option>' + Object.keys(CF_AIRPORT_NAMES).map(c => '<option value="' + c + '">' + c + ' - ' + CF_AIRPORT_NAMES[c] + '</option>').join('');
            cfEl('cfDep').innerHTML = opts('All airports'); cfEl('cfArr').innerHTML = opts('All airports'); cfEl('cfTransit').innerHTML = opts('Any transit airport');
            cfFromPicker = flatpickr('#cfFrom', { dateFormat: 'd-m-Y', allowInput: true, onChange: (d, str) => { if (cfToPicker) cfToPicker.set('minDate', str || null); cfRun(); } });
            cfToPicker = flatpickr('#cfTo', { dateFormat: 'd-m-Y', allowInput: true, onChange: (d, str) => { if (cfFromPicker) cfFromPicker.set('maxDate', str || null); cfRun(); } });
            document.querySelectorAll('#cfDays button').forEach(b => b.addEventListener('click', () => { const d = +b.dataset.d; if (cfDays.has(d)) { cfDays.delete(d); b.classList.remove('on'); } else { cfDays.add(d); b.classList.add('on'); } cfRun(); }));
            cfEl('cfSearch').addEventListener('click', cfRun); cfEl('cfReset').addEventListener('click', cfReset);
            cfEl('cfToggle').addEventListener('click', () => { const closed = cfEl('cfFilter').classList.toggle('collapsed'); cfEl('cfToggle').setAttribute('aria-expanded', String(!closed)); cfEl('cfToggle').querySelector('span').textContent = closed ? 'Expand Filters' : 'Collapse Filters'; });
            cfEl('cfQueryClear').addEventListener('click', () => { cfEl('cfQuery').value = ''; cfEl('cfQuery').focus(); cfRun(); });
            cfEl('cfQuery').addEventListener('keydown', e => { if (e.key === 'Escape') { cfEl('cfQuery').value = ''; cfRun(); } });
            let deb; cfEl('cfFilter').addEventListener('input', e => { if (e.target.id === 'cfFrom' || e.target.id === 'cfTo') return; clearTimeout(deb); deb = setTimeout(cfRun, 200); });
            cfEl('cfFilter').addEventListener('change', e => { if (e.target.tagName === 'SELECT' || e.target.type === 'radio') cfRun(); });
            cfEl('cfFilter').addEventListener('keydown', e => { if (e.key === 'Enter') cfRun(); });
        })();

        function applyFilters() {
            const generalSearch = ((cfEl('cfQuery') ? cfEl('cfQuery').value : '') + ' ' + document.getElementById('generalSearch').value).toLowerCase().trim();
            const dateFilter    = document.getElementById('dateFilter').value;
            const showPublished = document.getElementById('showPublishedFilter').checked;
            const dateFromVal   = document.getElementById('dateFrom').value;
            const dateToVal     = document.getElementById('dateTo').value;

            // Resolve date range
            let rangeFrom = null, rangeTo = null;
            if (dateFilter === 'custom') {
                rangeFrom = parseDate(dateFromVal);
                rangeTo   = parseDate(dateToVal);
            } else if (dateFilter) {
                const r = getNamedRange(dateFilter);
                if (r) { rangeFrom = r.from; rangeTo = r.to; }
            }

            const cfF = cfRead();
            filteredData = connectingFlightsData.filter(flight => {
                // Text search: every word typed must be found somewhere in the flight (id, flights, routes, airports, times, dates, days, status...)
                if (generalSearch) {
                    const hay = cfHay(flight);
                    if (!generalSearch.split(/\s+/).every(t => hay.includes(t))) return false;
                }

                // Date filter — checks if the flight's validity period OVERLAPS with the selected range
                if (rangeFrom || rangeTo) {
                    const vFrom = parseDate(flight.validity[0]);
                    const vTo   = parseDate(flight.validity[1]);
                    if (vFrom && vTo) {
                        // Overlap: validity starts before range ends AND validity ends after range starts
                        if (rangeFrom && vTo < rangeFrom) return false;
                        if (rangeTo   && vFrom > rangeTo) return false;
                    } else {
                        return false; // can't parse → exclude
                    }
                }

                // Published filter
                if (!showPublished && flight.published) return false;

                // Search and Filter card
                if (!cfMatch(flight, cfF)) return false;

                return true;
            });
        }

        function initializeTable() {
            const tableBody = document.getElementById('tableBody');
            if (!tableBody) return;
            tableBody.innerHTML = '';
            
            applyFilters();
            
            const entriesCount = document.getElementById('entriesCount');
            if (entriesCount) entriesCount.textContent = filteredData.length;
            
            const totalPages = Math.ceil(filteredData.length / ROWS_PER_PAGE);
            const startIndex = (currentPage - 1) * ROWS_PER_PAGE;
            const endIndex = Math.min(startIndex + ROWS_PER_PAGE, filteredData.length);
            const pageData = filteredData.slice(startIndex, endIndex);

            pageData.forEach(flight => {
                const row = document.createElement('tr');
                let detailsHTML = '<div class="flight-details">';
                flight.segments.forEach((segment, idx) => {
                    const segLabel = 'SEG ' + (idx + 1);
                    const rp = String(segment.route).split(' - ');
                    detailsHTML += `<div class="flight-segment" title="${segLabel}"><span class="flight-number">${segment.flight}</span><span class="flight-route"><b>${rp[0]}</b><i class="fa-solid fa-plane"></i><b>${rp[1] || ''}</b></span></div>`;
                });
                detailsHTML += '</div>';
                
                const timesHTML = `<div class="time-operation">${flight.segments.map(s => `<div class="t-line"${gmtAttr(s)}>${s.time1 || '—'}</div>`).join('')}</div>`;   // one line per segment: departure, arrival (hover = GMT)
                const faresHTML = flight.fareAssignment.map(fare => `<span class="fare-percentage">${fare}</span>`).join('');
                
                let daysHTML = '<div class="days-of-operation">';
                flight.daysPattern.forEach((isSelected, index) => {
                    const dayClass = isSelected ? 'day-box selected' : 'day-box';
                    daysHTML += `<div class="${dayClass}">${dayAbbreviations[index]}</div>`;
                });
                daysHTML += '</div>';
                
                const validityHTML = `<div class="period"><div class="pr"><span class="pl">From</span><b>${flight.validity[0]}</b></div><div class="pr"><span class="pl">To</span><b>${flight.validity[1]}</b></div></div>`;
                const transitHTML = `<span class="transit-badge"><i class="fa-solid fa-clock"></i>${flight.transitTime}</span>`;
                const publishedHTML = `<input type="checkbox" class="published-checkbox" data-id="${flight.id}" ${flight.published ? 'checked' : ''}>`;
                const actionHTML = `<div class="action-buttons-container"><button class="action-btn action-btn-edit" data-id="${flight.id}" title="Edit"><i class="fa-solid fa-pencil"></i></button><button class="action-btn action-btn-delete" data-id="${flight.id}" title="Delete"><i class="fa-solid fa-trash"></i></button></div>`;
                const historyHTML = `<button class="history-btn" data-id="${flight.id}" title="View history" aria-label="View history"><i class="fa-solid fa-eye"></i></button>`;
                
                row.innerHTML = `
                    <td class="id-cell">${flight.id}</td>
                    <td class="flight-details-cell">${detailsHTML}</td>
                    <td class="time-cell">${timesHTML}</td>
                    <td class="transit-cell">${transitHTML}</td>
                    <td class="fare-cell">${faresHTML}</td>
                    <td class="days-cell">${daysHTML}</td>
                    <td class="period-cell">${validityHTML}</td>
                    <td class="published-cell">${publishedHTML}</td>
                    <td class="action-cell">${actionHTML}</td>
                    <td class="history-cell">${historyHTML}</td>
                `;
                tableBody.appendChild(row);
            });

            if (!pageData.length) {
                const er = document.createElement('tr');
                er.innerHTML = '<td colspan="10" class="cf-empty"><i class="fa-regular fa-folder-open"></i><b>No connecting flights match your search</b><span>Change the filters or press Reset to see all flights.</span></td>';
                tableBody.appendChild(er);
            }
            updatePaginationInfo();
            updatePaginationControls();
            attachEventListeners();
            cfCountActive();
        }

        function updatePaginationInfo() {
            const totalItems = filteredData.length;
            const startItem = totalItems > 0 ? (currentPage - 1) * ROWS_PER_PAGE + 1 : 0;
            const endItem = Math.min(currentPage * ROWS_PER_PAGE, totalItems);
            document.getElementById('pageInfo').textContent = `Showing ${startItem} to ${endItem} of ${totalItems} entries`;
        }

        function updatePaginationControls() {
            const totalPages = Math.ceil(filteredData.length / ROWS_PER_PAGE);
            const firstPageBtn = document.getElementById('firstPage');
            const prevPageBtn = document.getElementById('prevPage');
            const nextPageBtn = document.getElementById('nextPage');
            const lastPageBtn = document.getElementById('lastPage');
            const pageInput = document.getElementById('pageInput');
            
            firstPageBtn.disabled = currentPage === 1 || filteredData.length === 0;
            prevPageBtn.disabled = currentPage === 1 || filteredData.length === 0;
            nextPageBtn.disabled = currentPage === totalPages || totalPages === 0;
            lastPageBtn.disabled = currentPage === totalPages || totalPages === 0;

            const pageNumbersContainer = document.getElementById('pageNumbers');
            pageNumbersContainer.innerHTML = '';
            if (totalPages <= 1 || filteredData.length === 0) {
                const pageSpan = document.createElement('span');
                pageSpan.className = 'page-number active';
                pageSpan.textContent = '1';
                pageNumbersContainer.appendChild(pageSpan);
            } else {
                for (let i = 1; i <= totalPages; i++) {
                    const pageElement = document.createElement('span');
                    pageElement.className = 'page-number';
                    if (i === currentPage) pageElement.classList.add('active');
                    pageElement.textContent = i;
                    pageElement.addEventListener('click', function() { currentPage = i; initializeTable(); });
                    pageNumbersContainer.appendChild(pageElement);
                }
            }
            if (pageInput) {
                pageInput.value = currentPage;
                pageInput.max = totalPages || 1;
                pageInput.disabled = totalPages <= 1;
            }
        }

        function attachEventListeners() {
            document.querySelectorAll('.action-btn-edit').forEach(btn => {
                btn.addEventListener('click', function() {
                    loadFlightIntoForm(parseInt(this.getAttribute('data-id')));
                });
            });
            document.querySelectorAll('.action-btn-delete').forEach(btn => {
                btn.addEventListener('click', function() {
                    const id = parseInt(this.getAttribute('data-id'));
                    const flight = connectingFlightsData.find(f => f.id === id);
                    if (flight) {
                        flightToDelete = id;
                        document.getElementById('deleteFlightId').textContent = id;
                        document.getElementById('deleteFlightRoute').textContent = routeChain(flight);
                        new bootstrap.Modal(document.getElementById('deleteModal')).show();
                    }
                });
            });
            document.querySelectorAll('.history-btn').forEach(btn => {
                btn.addEventListener('click', function() {
                    const id = parseInt(this.getAttribute('data-id'));
                    const flight = connectingFlightsData.find(f => f.id === id);
                    const history = flightHistory[id] || [];
                    const route = flight ? routeChain(flight) : '';

                    const subtitle = document.getElementById('historyModalSubtitle');
                    if (subtitle) subtitle.textContent = `ID: ${id}  •  ${route}`;

                    const timeline = document.getElementById('cfHistoryTimeline');
                    const countText = document.getElementById('cfHistoryCount');
                    if (countText) countText.textContent = `${history.length} entr${history.length === 1 ? 'y' : 'ies'}`;

                    if (history.length === 0) {
                        timeline.innerHTML = `<div class="al-empty"><i class="fas fa-inbox"></i><p>No history available.</p></div>`;
                    } else {
                        timeline.innerHTML = history.map((item, i) => {
                            const cat = cfHistoryGetCategory(item.action);
                            const icon = cfAlIcons[cat] || 'fa-circle';
                            const label = (item.action || 'Changed').toUpperCase();
                            return `
                            <div class="al-entry" style="animation-delay:${i * 0.04}s">
                                <div class="al-entry-icon ${cat}"><i class="fas ${icon}"></i></div>
                                <div class="al-entry-body">
                                    <div class="al-entry-top">
                                        <span class="al-badge ${cat}">${label}</span>
                                        <span style="font-size:13px;font-weight:600;color:#1e293b;">${item.action || ''}</span>
                                    </div>
                                    <div class="al-entry-detail">${item.description || ''}</div>
                                    <div class="al-entry-meta">
                                        <span class="al-meta-item"><i class="fas fa-user"></i>${item.user || ''}</span>
                                        <span class="al-meta-item"><i class="fas fa-clock"></i>${item.date || ''}</span>
                                    </div>
                                </div>
                            </div>`;
                        }).join('');
                    }
                    new bootstrap.Modal(document.getElementById('historyModal')).show();
                });
            });
            document.querySelectorAll('.published-checkbox').forEach(checkbox => {
                checkbox.addEventListener('change', function() {
                    const id = parseInt(this.getAttribute('data-id'));
                    const flight = connectingFlightsData.find(f => f.id === id);
                    if (flight) {
                        flight.published = this.checked;
                        persistAllData(); // <-- SAVE TO LOCALSTORAGE on checkbox toggle
                    }
                });
            });
        }

        // DOM Ready
        document.addEventListener('DOMContentLoaded', function() {
            loadPersistentData(); // Load from localStorage or generate defaults
            initDatePickers();
            initializeTable();

            // Sidebar toggle
            document.getElementById('sidebarToggle').addEventListener('click', function(e) {
                e.preventDefault();
                document.getElementById('sidebar').classList.toggle('collapsed');
                const icon = this.querySelector('i');
                if (document.getElementById('sidebar').classList.contains('collapsed')) {
                    icon.classList.remove('fa-chevron-left');
                    icon.classList.add('fa-chevron-right');
                } else {
                    icon.classList.remove('fa-chevron-right');
                    icon.classList.add('fa-chevron-left');
                }
                localStorage.setItem('sidebarCollapsed', document.getElementById('sidebar').classList.contains('collapsed'));
            });
            if (localStorage.getItem('sidebarCollapsed') === 'true') {
                document.getElementById('sidebar').classList.add('collapsed');
                document.getElementById('sidebarToggle').querySelector('i').classList.replace('fa-chevron-left', 'fa-chevron-right');
            }

            // Highlight active sidebar link based on current page URL
            const currentPageUrl = window.location.href;
            document.querySelectorAll('.feature-link, .submenu-item').forEach(link => {
                link.classList.remove('active');
                if (link.href && currentPageUrl.includes(link.getAttribute('href').split('/').pop())) {
                    link.classList.add('active');
                }
            });

            // Submenu toggle for Ancillary & SSR Groups
            const ancillaryTrigger = document.getElementById('ancillaryTrigger');
            const expandIconBtn = document.getElementById('expandIconBtn');
            const ancillarySubmenuItems = document.getElementById('ancillarySubmenuItems');
            if (ancillaryTrigger && expandIconBtn && ancillarySubmenuItems) {
                expandIconBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const isExpanded = ancillaryTrigger.getAttribute('aria-expanded') === 'true';
                    ancillaryTrigger.setAttribute('aria-expanded', !isExpanded);
                    ancillarySubmenuItems.classList.toggle('expanded', !isExpanded);
                });
            }

            document.getElementById('adminButton').addEventListener('click', function() {
                window.location.href = '../PSS Admin Module/homepage.html';
            });

            document.getElementById('addFlightBtn').addEventListener('click', function() {
                resetForm();
                const newId = Math.max(...connectingFlightsData.map(f => f.id), 150050) + 1;
                document.getElementById('flightId').value = newId;
                toggleFormSection(true);
            });

            document.getElementById('activityLogsBtn').addEventListener('click', function() {
                loadActivityLogs();
                new bootstrap.Modal(document.getElementById('activityLogsModal')).show();
            });

            document.getElementById('exportDataBtn').addEventListener('click', function() {
                const maxSegCols = Math.max(2, ...filteredData.map(f => f.segments.length));
                let csv = 'ID,' + Array.from({ length: maxSegCols }, (_, i) => 'Segment ' + (i + 1)).join(',') + ',Transit Time,Fare Assignment,Days of Operation,Validity Start,Validity End,Published\n';
                filteredData.forEach(flight => {
                    const segCols = Array.from({ length: maxSegCols }, (_, i) => flight.segments[i] ? '"' + flight.segments[i].flight + ' ' + flight.segments[i].route + '"' : '""').join(',');
                    const days = flight.daysPattern.map((sel, idx) => sel ? dayAbbreviations[idx] : '').filter(d => d).join(', ');
                    csv += `${flight.id},${segCols},${flight.transitTime},${flight.fareAssignment.join('/')},"${days}","${flight.validity[0]}","${flight.validity[1]}",${flight.published ? 'Yes' : 'No'}\n`;
                });
                const blob = new Blob([csv], { type: 'text/csv' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = 'connecting_flights.csv';
                a.click();
            });

            document.getElementById('cancelFormBtn').addEventListener('click', function() { toggleFormSection(false); });
            document.getElementById('saveFormBtn').addEventListener('click', saveFlight);
            
            document.getElementById('clearFiltersBtn').addEventListener('click', function() {
                document.getElementById('generalSearch').value = '';
                document.getElementById('dateFilter').value = '';
                if (dateFromPicker) dateFromPicker.clear();
                if (dateToPicker)   dateToPicker.clear();
                document.getElementById('customDateRange').style.display = 'none';
                document.getElementById('showPublishedFilter').checked = true;
                currentPage = 1;
                initializeTable();
            });

            // Live search — instant results on every keystroke
            document.getElementById('generalSearch').addEventListener('input', function() {
                currentPage = 1;
                initializeTable();
            });

            // Show Published toggle — instant
            document.getElementById('showPublishedFilter').addEventListener('change', function() {
                currentPage = 1;
                initializeTable();
            });

            document.getElementById('dateFilter').addEventListener('change', function() {
                document.getElementById('customDateRange').style.display = this.value === 'custom' ? 'flex' : 'none';
                if (this.value !== 'custom') { document.getElementById('dateFrom').value = ''; document.getElementById('dateTo').value = ''; currentPage = 1; initializeTable(); }
            });

            const paginationIds = ['firstPage', 'prevPage', 'nextPage', 'lastPage'];
            paginationIds.forEach(id => {
                document.getElementById(id).addEventListener('click', function() {
                    if (this.disabled) return;
                    const totalPages = Math.ceil(filteredData.length / ROWS_PER_PAGE);
                    if (id === 'firstPage' && currentPage > 1) currentPage = 1;
                    if (id === 'prevPage' && currentPage > 1) currentPage--;
                    if (id === 'nextPage' && currentPage < totalPages) currentPage++;
                    if (id === 'lastPage' && currentPage < totalPages) currentPage = totalPages;
                    initializeTable();
                });
            });

            document.getElementById('pageInput').addEventListener('change', function() {
                if (this.disabled) return;
                const totalPages = Math.ceil(filteredData.length / ROWS_PER_PAGE);
                let page = parseInt(this.value);
                if (isNaN(page) || page < 1) page = 1;
                else if (page > totalPages) page = totalPages;
                currentPage = page;
                this.value = page;
                initializeTable();
            });

            document.getElementById('confirmDeleteBtn').addEventListener('click', function() {
                if (flightToDelete) {
                    const index = connectingFlightsData.findIndex(f => f.id === flightToDelete);
                    if (index !== -1) {
                        const deletedFlight = connectingFlightsData[index];
                        const deletedRoute = routeChain(deletedFlight);
                        connectingFlightsData.splice(index, 1);
                        delete flightHistory[flightToDelete];
                        activityLogs.unshift({ id: activityLogs.length + 1, type: 'delete', route: deletedRoute, user: 'Admin User', timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19), details: 'Deleted connecting flight from inventory' });
                        persistAllData(); // <-- SAVE AFTER DELETE
                        filteredData = [...connectingFlightsData];
                        currentPage = 1;
                        initializeTable();
                    }
                    flightToDelete = null;
                    bootstrap.Modal.getInstance(document.getElementById('deleteModal')).hide();
                }
            });
        });
        // ===== COLOR CUSTOMIZER =====
        const COLOR_PREFS_KEY = 'colorPreferences';
        
        const presetThemes = {
            navy:    { sidebar: '#00275e', headerHL: '#1A3C7A', primary: '#00275e', primaryLight: '#1A3C7A', hoverBorder: '#d32f2f', tableHeader: '#00275e', daySelected: '#00275e' },
            teal:    { sidebar: '#0d4d4d', headerHL: '#0d6e6e', primary: '#0d6e6e', primaryLight: '#0d9488', hoverBorder: '#f59e0b', tableHeader: '#0d4d4d', daySelected: '#0d6e6e' },
            slate:   { sidebar: '#0f172a', headerHL: '#1e293b', primary: '#1e293b', primaryLight: '#334155', hoverBorder: '#3b82f6', tableHeader: '#0f172a', daySelected: '#1e293b' },
            emerald: { sidebar: '#052e16', headerHL: '#065f46', primary: '#065f46', primaryLight: '#047857', hoverBorder: '#f59e0b', tableHeader: '#052e16', daySelected: '#065f46' },
            crimson: { sidebar: '#450a0a', headerHL: '#7f1d1d', primary: '#7f1d1d', primaryLight: '#991b1b', hoverBorder: '#f59e0b', tableHeader: '#450a0a', daySelected: '#7f1d1d' },
            purple:  { sidebar: '#2e1065', headerHL: '#4c1d95', primary: '#4c1d95', primaryLight: '#5b21b6', hoverBorder: '#f59e0b', tableHeader: '#2e1065', daySelected: '#4c1d95' },
            indigo:  { sidebar: '#1e1b4b', headerHL: '#312e81', primary: '#312e81', primaryLight: '#3730a3', hoverBorder: '#f59e0b', tableHeader: '#1e1b4b', daySelected: '#312e81' },
            orange:  { sidebar: '#431407', headerHL: '#7c2d12', primary: '#7c2d12', primaryLight: '#9a3412', hoverBorder: '#3b82f6', tableHeader: '#431407', daySelected: '#7c2d12' },
            rose:     { sidebar: '#4c0519', headerHL: '#9f1239', primary: '#9f1239', primaryLight: '#be123c', hoverBorder: '#f59e0b', tableHeader: '#4c0519', daySelected: '#9f1239' }
        };

        function applyCSSVars(prefs) {
            const root = document.documentElement;
            if (prefs.sidebar)      root.style.setProperty('--sidebar-bg', prefs.sidebar);
            if (prefs.headerHL)     root.style.setProperty('--header-highlight-bg', prefs.headerHL);
            if (prefs.primary)      root.style.setProperty('--primary', prefs.primary);
            if (prefs.primaryLight) root.style.setProperty('--primary-light', prefs.primaryLight);
            if (prefs.hoverBorder)  root.style.setProperty('--hover-border', prefs.hoverBorder);
            if (prefs.success)      root.style.setProperty('--success', prefs.success);
            if (prefs.warning)      root.style.setProperty('--warning', prefs.warning);
            if (prefs.danger)       root.style.setProperty('--danger', prefs.danger);
            if (prefs.bgBody)       root.style.setProperty('--bg-body', prefs.bgBody);
            if (prefs.daySelected)  root.style.setProperty('--day-box-selected', prefs.daySelected);
            // Update table header gradient via CSS variable workaround
            if (prefs.tableHeader) {
                document.querySelectorAll('.table-custom thead th').forEach(th => {
                    th.style.background = `linear-gradient(180deg, ${prefs.tableHeader} 0%, ${prefs.primary || prefs.tableHeader} 100%)`;
                });
            }
        }

        function syncInputsToPrefs(prefs) {
            if (prefs.sidebar)      document.getElementById('cc-sidebar-bg').value = prefs.sidebar;
            if (prefs.headerHL)     document.getElementById('cc-header-highlight').value = prefs.headerHL;
            if (prefs.hoverBorder)  document.getElementById('cc-hover-border').value = prefs.hoverBorder;
            if (prefs.primary)      document.getElementById('cc-primary').value = prefs.primary;
            if (prefs.primaryLight) document.getElementById('cc-primary-light').value = prefs.primaryLight;
            if (prefs.tableHeader)  document.getElementById('cc-table-header').value = prefs.tableHeader;
            if (prefs.success)      document.getElementById('cc-success').value = prefs.success;
            if (prefs.warning)      document.getElementById('cc-warning').value = prefs.warning;
            if (prefs.danger)       document.getElementById('cc-danger').value = prefs.danger;
            if (prefs.bgBody)       document.getElementById('cc-bg-body').value = prefs.bgBody;
            if (prefs.daySelected)  document.getElementById('cc-day-selected').value = prefs.daySelected;
        }

        function getInputPrefs() {
            return {
                sidebar:      document.getElementById('cc-sidebar-bg').value,
                headerHL:     document.getElementById('cc-header-highlight').value,
                hoverBorder:  document.getElementById('cc-hover-border').value,
                primary:      document.getElementById('cc-primary').value,
                primaryLight: document.getElementById('cc-primary-light').value,
                tableHeader:  document.getElementById('cc-table-header').value,
                success:      document.getElementById('cc-success').value,
                warning:      document.getElementById('cc-warning').value,
                danger:       document.getElementById('cc-danger').value,
                bgBody:       document.getElementById('cc-bg-body').value,
                daySelected:  document.getElementById('cc-day-selected').value,
            };
        }

        // Load saved color prefs
        (function() {
            try {
                const saved = localStorage.getItem(COLOR_PREFS_KEY);
                if (saved) { const p = JSON.parse(saved); applyCSSVars(p); syncInputsToPrefs(p); }
            } catch(e) {}
        })();

        // Make the color customizer toggle draggable anywhere on the page.
        // Docks (vertical tab) when dropped near the left/right edge, otherwise
        // becomes a free-floating horizontal button wherever it's placed.
        (function() {
            const btn = document.getElementById('customizerToggleBtn');
            const DRAG_POS_KEY = 'colorCustomizerTogglePos';
            const EDGE_DOCK_THRESHOLD = 40;
            let dragging = false, moved = false, startX = 0, startY = 0, startLeft = 0, startTop = 0;

            function clamp(value, max) {
                if (typeof value !== 'number' || !isFinite(value)) value = 0;
                if (typeof max !== 'number' || !isFinite(max)) max = 0;
                return Math.max(0, Math.min(value, max));
            }

            function isValidPos(pos) {
                if (!pos || typeof pos !== 'object') return false;
                if (pos.mode !== 'left' && pos.mode !== 'right' && pos.mode !== 'floating') return false;
                if (typeof pos.top !== 'number' || !isFinite(pos.top)) return false;
                if (pos.mode === 'floating' && (typeof pos.left !== 'number' || !isFinite(pos.left))) return false;
                return true;
            }

            function applyPosition(pos) {
                btn.classList.remove('docked-left', 'floating');
                btn.style.transform = 'none';
                const top = clamp(pos.top, window.innerHeight - btn.offsetHeight);
                if (pos.mode === 'left') {
                    btn.style.left = '0px';
                    btn.style.right = 'auto';
                    btn.style.top = top + 'px';
                    btn.classList.add('docked-left');
                } else if (pos.mode === 'right') {
                    btn.style.right = '0px';
                    btn.style.left = 'auto';
                    btn.style.top = top + 'px';
                } else {
                    const left = clamp(pos.left, window.innerWidth - btn.offsetWidth);
                    btn.style.left = left + 'px';
                    btn.style.right = 'auto';
                    btn.style.top = top + 'px';
                    btn.classList.add('floating');
                }
            }

            try {
                const raw = localStorage.getItem(DRAG_POS_KEY);
                if (raw) {
                    const saved = JSON.parse(raw);
                    if (isValidPos(saved)) {
                        applyPosition(saved);
                    } else {
                        localStorage.removeItem(DRAG_POS_KEY);
                    }
                }
            } catch (e) {
                try { localStorage.removeItem(DRAG_POS_KEY); } catch (e2) {}
            }

            btn.addEventListener('mousedown', function(e) {
                dragging = true;
                moved = false;
                const rect = btn.getBoundingClientRect();
                startX = e.clientX;
                startY = e.clientY;
                startLeft = rect.left;
                startTop = rect.top;
                // Switch to free left/top positioning while dragging
                btn.style.left = startLeft + 'px';
                btn.style.right = 'auto';
                btn.style.top = startTop + 'px';
                btn.style.transform = 'none';
                btn.style.transition = 'none';
                btn.style.cursor = 'grabbing';
                document.body.style.userSelect = 'none';
                e.preventDefault();
            });

            document.addEventListener('mousemove', function(e) {
                if (!dragging) return;
                const dx = e.clientX - startX;
                const dy = e.clientY - startY;
                if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
                const newLeft = clamp(startLeft + dx, window.innerWidth - btn.offsetWidth);
                const newTop = clamp(startTop + dy, window.innerHeight - btn.offsetHeight);
                btn.style.left = newLeft + 'px';
                btn.style.top = newTop + 'px';
                // Live preview of the mode it will snap to on drop
                if (newLeft <= EDGE_DOCK_THRESHOLD) {
                    btn.classList.add('docked-left');
                    btn.classList.remove('floating');
                } else if (window.innerWidth - (newLeft + btn.offsetWidth) <= EDGE_DOCK_THRESHOLD) {
                    btn.classList.remove('docked-left', 'floating');
                } else {
                    btn.classList.add('floating');
                    btn.classList.remove('docked-left');
                }
            });

            document.addEventListener('mouseup', function() {
                if (!dragging) return;
                dragging = false;
                btn.style.transition = '';
                btn.style.cursor = 'grab';
                document.body.style.userSelect = '';
                if (moved) {
                    const rect = btn.getBoundingClientRect();
                    let pos;
                    if (rect.left <= EDGE_DOCK_THRESHOLD) {
                        pos = { mode: 'left', top: rect.top };
                    } else if (window.innerWidth - rect.right <= EDGE_DOCK_THRESHOLD) {
                        pos = { mode: 'right', top: rect.top };
                    } else {
                        pos = { mode: 'floating', top: rect.top, left: rect.left };
                    }
                    applyPosition(pos);
                    try { localStorage.setItem(DRAG_POS_KEY, JSON.stringify(pos)); } catch (e) {}
                }
            });

            btn.addEventListener('click', function(e) {
                if (moved) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    moved = false;
                }
            }, true);
        })();

        document.getElementById('customizerToggleBtn').addEventListener('click', () => {
            document.getElementById('customizerPanel').classList.toggle('open');
        });
        document.getElementById('customizerClose').addEventListener('click', () => {
            document.getElementById('customizerPanel').classList.remove('open');
        });

        // Preset swatches
        document.querySelectorAll('.preset-swatch').forEach(swatch => {
            swatch.addEventListener('click', function() {
                document.querySelectorAll('.preset-swatch').forEach(s => s.classList.remove('active'));
                this.classList.add('active');
                const theme = presetThemes[this.dataset.preset];
                if (theme) { applyCSSVars(theme); syncInputsToPrefs(theme); }
            });
        });

        // Live preview on color input change
        document.querySelectorAll('.customizer-body input[type="color"]').forEach(inp => {
            inp.addEventListener('input', () => applyCSSVars(getInputPrefs()));
        });

        // Apply & Save
        document.getElementById('customizerApply').addEventListener('click', () => {
            const prefs = getInputPrefs();
            applyCSSVars(prefs);
            localStorage.setItem(COLOR_PREFS_KEY, JSON.stringify(prefs));
            document.getElementById('customizerPanel').classList.remove('open');
        });

        // Reset
        document.getElementById('customizerReset').addEventListener('click', () => {
            localStorage.removeItem(COLOR_PREFS_KEY);
            const defaults = presetThemes.navy;
            applyCSSVars({ ...defaults, success: '#10b981', warning: '#f59e0b', danger: '#ef4444', bgBody: '#f4f7fa', daySelected: '#00275e' });
            syncInputsToPrefs({ ...defaults, success: '#10b981', warning: '#f59e0b', danger: '#ef4444', bgBody: '#f4f7fa', daySelected: '#00275e' });
            document.querySelectorAll('.preset-swatch').forEach(s => s.classList.remove('active'));
            document.querySelector('[data-preset="navy"]').classList.add('active');
        });
