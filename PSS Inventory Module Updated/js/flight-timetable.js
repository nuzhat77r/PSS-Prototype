// Days abbreviations and patterns
        const dayAbbreviations = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
        const daysPatterns = [
            [true, true, true, true, true, true, true],  // All days
            [true, false, true, false, true, false, true], // Mo, We, Fr, Su
            [false, true, false, true, false, true, false], // Tu, Th, Sa
            [true, true, true, true, true, false, false], // Mo-Fr
            [false, false, false, false, false, true, true], // Sa, Su
            [true, true, true, false, false, false, false], // Mo, Tu, We
            [false, false, false, true, true, true, true], // Th, Fr, Sa, Su
            [true, false, false, true, false, false, true], // Mo, Th, Su
            [false, true, true, false, true, true, false] // Tu, We, Fr, Sa
        ];

        // ----- US-Bangla Airlines network (Dhaka hub). Flight numbers/frequencies are illustrative. -----
        // term = terminal at that airport (Dhaka: D domestic, 1 international; Chennai 2, Bangkok 1); base = first flight number, dur = block time (min), tz = destination local-time offset from Dhaka (min), slots = daily frequencies
        const NETWORK = [
            { name: "Chattogram",   code: "CGP", type: "domestic", term: "D",       base: 101, dur: 50,  tz: 0,    slots: 5, pat: 0 },
            { name: "Cox's Bazar",  code: "CXB", type: "domestic", term: "D",       base: 141, dur: 70,  tz: 0,    slots: 6, pat: 0 },
            { name: "Sylhet",       code: "ZYL", type: "domestic", term: "D",       base: 151, dur: 50,  tz: 0,    slots: 3, pat: 0 },
            { name: "Jashore",      code: "JSR", type: "domestic", term: "D",       base: 131, dur: 50,  tz: 0,    slots: 3, pat: 3 },
            { name: "Saidpur",      code: "SPD", type: "domestic", term: "D",       base: 161, dur: 65,  tz: 0,    slots: 2, pat: 3 },
            { name: "Rajshahi",     code: "RJH", type: "domestic", term: "D",       base: 121, dur: 55,  tz: 0,    slots: 2, pat: 1 },
            { name: "Barishal",     code: "BZL", type: "domestic", term: "D",       base: 111, dur: 45,  tz: 0,    slots: 2, pat: 1 },
            { name: "Kolkata",      code: "CCU", type: "international", term: "T2", base: 311, dur: 60,  tz: -30,  slots: 2, pat: 0 },
            { name: "Chennai",      code: "MAA", type: "international", term: "2",  base: 313, dur: 165, tz: -30,  slots: 1, pat: 1 },
            { name: "Kathmandu",    code: "KTM", type: "international", term: "Intl", base: 301, dur: 135, tz: -15,  slots: 1, pat: 3 },
            { name: "Kuala Lumpur", code: "KUL", type: "international", term: "T1", base: 341, dur: 285, tz: 120,  slots: 2, pat: 0 },
            { name: "Bangkok",      code: "BKK", type: "international", term: "1",    base: 351, dur: 175, tz: 60,   slots: 1, pat: 1 },
            { name: "Singapore",    code: "SIN", type: "international", term: "T1", base: 361, dur: 270, tz: 120,  slots: 1, pat: 2 },
            { name: "Guangzhou",    code: "CAN", type: "international", term: "T2", base: 381, dur: 245, tz: 120,  slots: 1, pat: 2 },
            { name: "Dubai",        code: "DXB", type: "international", term: "T1", base: 321, dur: 330, tz: -120, slots: 2, pat: 0 },
            { name: "Muscat",       code: "MCT", type: "international", term: "T1", base: 331, dur: 320, tz: -120, slots: 1, pat: 1 },
            { name: "Doha",         code: "DOH", type: "international", term: "Main", base: 371, dur: 330, tz: -180, slots: 1, pat: 3 }
        ];
        const HUB = { name: "Dhaka", code: "DAC" };
        const label = c => `${c.name} (${c.code})`;
        const MAX_ROWS_PER_TABLE = 10;

        // route key -> flights; routes listed in display order
        const domesticFlightData = {}, internationalFlightData = {};
        let DOMESTIC_ROUTES = [], INTERNATIONAL_ROUTES = [];

        function generateDaysHTML(daysPattern) {
            let html = '<div class="days-operation">';
            daysPattern.forEach((sel, i) => {
                html += `<div class="day-box ${sel ? 'selected' : ''}">${dayAbbreviations[i]}</div>`;
            });
            html += '</div>';
            return html;
        }

        function parseDate(dateString) {
            let [day, month, year] = dateString.split('-');
            return new Date(`${year}-${month}-${day}`);
        }

        function isFlightInDateRange(flight, startDate, endDate) {
            let flightStart = parseDate(flight.startDate);
            let flightEnd = parseDate(flight.endDate);
            return flightStart <= endDate && flightEnd >= startDate;
        }

        let isDateFilterActive = false;
        let currentStartDate = null;
        let currentEndDate = null;
        let currentFlightType = "";

        // Splits flights into tables of varying size (4–10 rows each); deterministic per route so a re-render looks the same
        const chunkRows = (arr, max, seedStr = '') => {
            let seed = 0;
            for (const ch of seedStr) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
            const out = [];
            for (let i = 0; i < arr.length;) {
                seed = (seed * 1664525 + 1013904223) >>> 0;
                const size = 4 + (seed >>> 16) % (max - 3);      // 4..max
                out.push(arr.slice(i, i + size));
                i += size;
            }
            return out;
        };

        function visibleFlights(list) {
            let flights = list || [];
            if (isDateFilterActive && currentStartDate && currentEndDate) {
                flights = flights.filter(f => isFlightInDateRange(f, currentStartDate, currentEndDate));
            }
            return flights;
        }

        // Light header colours: [gradient start, gradient end, icon start, icon end] - one per flight type
        const TYPE_PALETTE = {
            domestic:      ["#d5f5e9", "#effbf6", "#0f9f78", "#2dd4a8"],   // mint green
            international: ["#e4e0fb", "#f5f3fe", "#6d4fe0", "#9b82f5"]    // lavender
        };
        function routePalette(type) {
            return TYPE_PALETTE[type] || TYPE_PALETTE.domestic;
        }

        // Builds one table per 10 flights of each route
        function renderRouteTables(containerId, routes, dataObj, badge) {
            const parts = [];
            routes.forEach(route => {
                const chunks = chunkRows(visibleFlights(dataObj[route]), MAX_ROWS_PER_TABLE, route);
                chunks.forEach((rows, ci) => {
                    const tag = chunks.length > 1 ? `<span class="part-tag">${ci + 1} / ${chunks.length}</span>` : '';
                    const body = rows.map(f => `<tr>
                        <td>${f.startDate}</td><td>${f.endDate}</td><td>${f.flightNumber}</td><td>${f.operatedBy}</td>
                        <td>${f.departureTime}</td><td>${f.arrivalTime}</td><td>${f.terminal}</td><td>${generateDaysHTML(f.daysPattern)}</td></tr>`).join('');
                    const pal = routePalette(badge);
                    parts.push(`<div class="flight-timetable-table ${badge}" style="--h1:${pal[0]};--h2:${pal[1]};--c1:${pal[2]};--c2:${pal[3]}">
                        <div class="table-header"><div class="route-title"><i class="fa-solid fa-plane"></i><span>${route}</span>${tag}</div><span class="flight-status-badge ${badge}"><i class="fa-solid ${badge === 'domestic' ? 'fa-house-flag' : 'fa-earth-asia'}"></i>${badge.toUpperCase()}</span></div>
                        <table><thead><tr><th>Start Date</th><th>End Date</th><th>Flight Number</th><th>Operated By</th><th>Departure Time</th><th>Arrival Time</th><th>Terminal</th><th>Days of Operation</th></tr></thead><tbody>${body}</tbody></table>
                    </div>`);
                });
            });
            return parts;
        }

        // Domestic and international tables are shown mixed together (alternating), not in separate blocks
        function renderTables() {
            const container = document.getElementById('domesticTablesContainer');
            document.getElementById('internationalTablesContainer').style.display = 'none';
            container.style.display = 'block';
            const dom = currentFlightType === "international" ? [] : renderRouteTables(null, DOMESTIC_ROUTES, domesticFlightData, 'domestic');
            const intl = currentFlightType === "domestic" ? [] : renderRouteTables(null, INTERNATIONAL_ROUTES, internationalFlightData, 'international');
            const mixed = [];
            for (let i = 0; i < Math.max(dom.length, intl.length); i++) {
                if (i < dom.length) mixed.push(dom[i]);
                if (i < intl.length) mixed.push(intl[i]);
            }
            container.innerHTML = mixed.join('');
        }

        // ----- Timetable generation (simulates fetching a large dataset for the chosen timeframe) -----
        const pad2 = n => String(n).padStart(2, '0');
        const DAY_MS = 86400000;
        const fmtDMY = ms => { const d = new Date(ms); return `${pad2(d.getUTCDate())}-${pad2(d.getUTCMonth() + 1)}-${d.getUTCFullYear()}`; };
        const fmtHM = mins => { const m = ((mins % 1440) + 1440) % 1440; return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`; };

        function buildRouteFlights(m, startMs, endMs) {
            const totalDays = Math.round((endMs - startMs) / DAY_MS) + 1;
            const periodLen = totalDays <= 120 ? 10 : 30;
            const flights = [];
            const intl = m.type === "international";
            const first = intl ? 330 + (m.base * 37) % 780 + (m.ret ? 120 : 0) : 360 + (m.ret ? 40 : 0);
            const gap = intl ? 480 : Math.floor(840 / m.slots);
            for (let pi = 0, ps = startMs; ps <= endMs && pi < 120; pi++, ps += periodLen * DAY_MS) {
                const pe = Math.min(ps + (periodLen - 1) * DAY_MS, endMs);
                for (let s = 0; s < m.slots; s++) {
                    const dep = first + s * gap + ((pi + s) % 3) * 5;
                    const arr = dep + m.dur + m.tz;
                    flights.push({
                        startDate: fmtDMY(ps), endDate: fmtDMY(pe),
                        flightNumber: `BS ${m.base + s * 2 + (m.ret ? 1 : 0)}`, operatedBy: "BS",
                        departureTime: `${fmtHM(dep)} (LT)`,
                        arrivalTime: `${fmtHM(arr)} (${arr >= 1440 ? '+1' : 'LT'})`,
                        terminal: m.ret ? m.term : (intl ? "1" : "D"),   // terminal at the departure airport
                        daysPattern: daysPatterns[(m.pat + Math.floor(pi / 2) + s) % daysPatterns.length]
                    });
                }
            }
            return flights;
        }

        function generateTimetableData(startMs, endMs) {
            DOMESTIC_ROUTES = []; INTERNATIONAL_ROUTES = [];
            Object.keys(domesticFlightData).forEach(k => delete domesticFlightData[k]);
            Object.keys(internationalFlightData).forEach(k => delete internationalFlightData[k]);
            NETWORK.forEach(d => {
                const domestic = d.type === "domestic";
                const store = domestic ? domesticFlightData : internationalFlightData;
                const list = domestic ? DOMESTIC_ROUTES : INTERNATIONAL_ROUTES;
                [false, true].forEach(ret => {
                    const key = ret ? `${label(d)} → ${label(HUB)}` : `${label(HUB)} → ${label(d)}`;
                    store[key] = buildRouteFlights({ ...d, ret, tz: ret ? -d.tz : d.tz }, startMs, endMs);
                    list.push(key);
                });
            });
        }
function showNotification(msg, type = 'info') {
            const toast = document.getElementById('notificationToast');
            const msgSpan = document.getElementById('notificationMessage');
            msgSpan.textContent = msg;
            toast.className = 'notification-toast ' + type;
            toast.classList.add('show');
            setTimeout(() => toast.classList.remove('show'), 3000);
        }

        let timetableGenerated = false, generating = false;
        const $id = id => document.getElementById(id);

        let summaryRange = null, publishState = 'draft';
        function renderSummary(startVal, endVal) {
            if (startVal) summaryRange = { startVal, endVal };
            if (!summaryRange) return;
            const routes = [];
            if (currentFlightType !== "international") DOMESTIC_ROUTES.forEach(r => routes.push(domesticFlightData[r]));
            if (currentFlightType !== "domestic") INTERNATIONAL_ROUTES.forEach(r => routes.push(internationalFlightData[r]));
            const total = routes.reduce((n, a) => n + a.length, 0);
            const unique = new Set(routes.flat().map(f => f.flightNumber)).size;
            const nice = iso => { const [y, m, d] = iso.split('-'); return `${d} ${MONTH_NAMES[+m - 1].slice(0, 3)} ${y}`; };
            $id('genSummary').innerHTML = `
                <div class="gb-program">
                    <span class="gb-label">Flight Program</span>
                    <div class="gb-range"><b>${nice(summaryRange.startVal)}</b><i class="fa-solid fa-arrow-right-long"></i><b>${nice(summaryRange.endVal)}</b></div>
                </div>
                <div class="gb-stat"><div><b>${total.toLocaleString()}</b><span>Flight entries</span></div></div>
                <div class="gb-stat"><div><b>${unique}</b><span>Flight numbers</span></div></div>
                <div class="gb-stat"><div><b>${routes.length}</b><span>Routes</span></div></div>
                <div class="gb-stat"><div><b>${(Math.round((Date.parse(summaryRange.endVal) - Date.parse(summaryRange.startVal)) / DAY_MS) + 1).toLocaleString()}</b><span>Days covered</span></div></div>`;
        }

        // Publish is a separate step: it pushes the generated draft live (Create only builds the draft)
        let publishing = false;
        function publishTimetable() {
            if (!timetableGenerated || publishing) return;
            const btn = $id('publishBtn');
            publishing = true; btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>Publishing…';
            setTimeout(() => {
                publishing = false;
                btn.innerHTML = '<i class="fa-solid fa-circle-check"></i>Published';
                publishState = 'live'; renderSummary();
                showNotification('Flight timetable published to all systems!', 'success');
            }, 1500);
        }
        function resetPublishButton() {
            const btn = $id('publishBtn');
            btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i>Publish';
            btn.disabled = true;
            $id('exportBtn').disabled = true;
        }

        function createTimetable() {
            if (generating) return;
            const startVal = $id('startDate').value, endVal = $id('endDate').value;
            if (!startVal || !endVal) { showNotification('Please select both start and end dates.', 'warning'); return; }
            const startMs = Date.parse(startVal), endMs = Date.parse(endVal);
            if (startMs > endMs) { showNotification('Start date cannot be after end date!', 'warning'); return; }
            const days = Math.round((endMs - startMs) / DAY_MS) + 1;
            if (days > 1100) { showNotification('Please choose a timeframe of up to 3 years.', 'warning'); return; }

            generating = true;
            $id('timetableResults').style.display = 'none';
            $id('genLoading').style.display = 'block';
            $id('createBtn').disabled = true; resetPublishButton();
            const bar = $id('genProgressBar'), text = $id('genLoadingText');
            const steps = ['Connecting to schedule service…', 'Fetching flight schedules…', 'Resolving routes and aircraft…', 'Building timetable…'];
            const duration = Math.min(4000, 800 + days * 6);          // longer timeframe → longer fetch
            const t0 = performance.now();
            const timer = setInterval(() => {
                const pct = Math.min(100, ((performance.now() - t0) / duration) * 100);
                bar.style.width = pct + '%';
                text.textContent = `${steps[Math.min(steps.length - 1, Math.floor(pct / 26))]} (${days.toLocaleString()} days)`;
                if (pct >= 100) {
                    clearInterval(timer);
                    generateTimetableData(startMs, endMs);
                    isDateFilterActive = true; currentStartDate = new Date(startVal); currentEndDate = new Date(endVal);
                    publishState = 'draft'; renderSummary(startVal, endVal);
                    renderTables();
                    $id('genLoading').style.display = 'none';
                    $id('timetableResults').style.display = 'block';
                    $id('createBtn').disabled = false; $id('publishBtn').disabled = false; $id('exportBtn').disabled = false;
                    timetableGenerated = true; generating = false;
                    showNotification('Timetable generated successfully.', 'success');
                }
            }, 60);
        }

        // ----- Custom date picker (replaces the browser's native calendar) -----
        const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
        const dpIso = (y, m, d) => `${y}-${pad2(m + 1)}-${pad2(d)}`;
        const dpShow = iso => iso ? iso.split('-').reverse().join('/') : '';
        const dp = { el: null, key: null, y: 0, m: 0 };
        const dpFields = () => ({ start: { hid: $id('startDate'), txt: $id('startDateText') }, end: { hid: $id('endDate'), txt: $id('endDateText') } });

        function dpRender() {
            const f = dpFields(), startV = f.start.hid.value, endV = f.end.hid.value, cur = f[dp.key].hid.value;
            const now = new Date(), todayIso = dpIso(now.getFullYear(), now.getMonth(), now.getDate());
            const first = new Date(dp.y, dp.m, 1).getDay(), dim = new Date(dp.y, dp.m + 1, 0).getDate();
            let cells = '';
            for (let i = 0; i < 42; i++) {
                const d = new Date(dp.y, dp.m, 1 - first + i), iso = dpIso(d.getFullYear(), d.getMonth(), d.getDate());
                const cls = ['dp-day'];
                if (d.getMonth() !== dp.m) cls.push('other');
                if (d.getDay() === 5) cls.push('we');
                if (iso === todayIso) cls.push('today');
                if (startV && endV && iso > startV && iso < endV) cls.push('range');
                if (iso === cur) cls.push('sel');
                if (dp.key === 'end' && startV && iso < startV) cls.push('dis');
                cells += `<button type="button" class="${cls.join(' ')}" data-iso="${iso}">${d.getDate()}</button>`;
            }
            dp.el.innerHTML = `
                <div class="dp-head">
                    <div class="dp-nav"><button type="button" data-nav="-12" title="Previous year"><i class="fa-solid fa-angles-left"></i></button><button type="button" data-nav="-1" title="Previous month"><i class="fa-solid fa-angle-left"></i></button></div>
                    <div class="dp-title"><b>${MONTH_NAMES[dp.m]}</b><span>${dp.y}</span></div>
                    <div class="dp-nav"><button type="button" data-nav="1" title="Next month"><i class="fa-solid fa-angle-right"></i></button><button type="button" data-nav="12" title="Next year"><i class="fa-solid fa-angles-right"></i></button></div>
                </div>
                <div class="dp-body"><div class="dp-week">${['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => `<span>${d}</span>`).join('')}</div><div class="dp-grid">${cells}</div></div>
                <div class="dp-foot"><button type="button" data-act="clear">Clear</button><button type="button" data-act="today">Today</button></div>`;
        }

        function dpOpen(key) {
            if (!dp.el) {
                dp.el = document.createElement('div'); dp.el.className = 'dp-pop'; document.body.appendChild(dp.el);
                dp.el.addEventListener('click', e => {
                    const nav = e.target.closest('[data-nav]'), day = e.target.closest('.dp-day'), act = e.target.closest('[data-act]');
                    if (nav) { const t = dp.y * 12 + dp.m + (+nav.dataset.nav); dp.y = Math.floor(t / 12); dp.m = t % 12; dpRender(); }
                    else if (day && !day.classList.contains('dis')) dpPick(day.dataset.iso);
                    else if (act) {
                        if (act.dataset.act === 'clear') { dpPick(''); }
                        else { const n = new Date(); dpPick(dpIso(n.getFullYear(), n.getMonth(), n.getDate())); }
                    }
                });
                document.addEventListener('mousedown', e => { if (dp.el.style.display === 'block' && !dp.el.contains(e.target) && !e.target.closest('.dp-wrap')) dpClose(); });
                document.addEventListener('keydown', e => { if (e.key === 'Escape') dpClose(); });
                window.addEventListener('resize', dpClose);
            }
            dp.key = key;
            const f = dpFields()[key], base = f.hid.value || dpFields().start.hid.value || null;
            const d = base ? new Date(base + 'T00:00') : new Date();
            dp.y = d.getFullYear(); dp.m = d.getMonth();
            dpRender();
            const r = f.txt.getBoundingClientRect();
            dp.el.style.display = 'block';
            const h = dp.el.offsetHeight;
            dp.el.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 312)) + 'px';
            dp.el.style.top = (r.bottom + 8 + h > window.innerHeight ? Math.max(8, r.top - h - 8) : r.bottom + 8) + 'px';
        }
        function dpClose() { if (dp.el) dp.el.style.display = 'none'; }
        function dpPick(iso) {
            const f = dpFields(), key = dp.key;
            f[key].hid.value = iso; f[key].txt.value = dpShow(iso);
            if (key === 'start' && iso && f.end.hid.value && f.end.hid.value < iso) { f.end.hid.value = ''; f.end.txt.value = ''; }
            dpClose();
            if (key === 'start' && iso && !f.end.hid.value) setTimeout(() => dpOpen('end'), 120);   // continue straight to the end date
        }
        ['start', 'end'].forEach(k => {
            const t = $id(k + 'DateText');
            t.addEventListener('click', () => dpOpen(k));
            t.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dpOpen(k); } });
        });

        function clearAllFilters() {
            if (generating) return;
            $id('startDate').value = ''; $id('endDate').value = '';
            $id('startDateText').value = ''; $id('endDateText').value = '';
            dpClose();
            isDateFilterActive = false; currentStartDate = null; currentEndDate = null;
            timetableGenerated = false;
            $id('timetableResults').style.display = 'none';
            resetPublishButton();
        }
        
        function applyTypeFilter() {
            currentFlightType = document.getElementById('flightTypeFilter').value;
            renderTables(); renderSummary();
            let msg = currentFlightType ? `Showing ${currentFlightType} flights only.` : 'Showing all flights.';
            showNotification(msg, 'info');
        }

        function exportToExcel() {
            try {
                const today = new Date();
                const dateStr = today.toISOString().split('T')[0].replace(/-/g, '');
                const wb = XLSX.utils.book_new();
                let sheetIndex = 1;
                
                if (currentFlightType !== "international") {
                    const domesticRoutes = DOMESTIC_ROUTES;
                    for (let i = 0; i < domesticRoutes.length; i++) {
                        let flights = [...domesticFlightData[domesticRoutes[i]]];
                        if (isDateFilterActive && currentStartDate && currentEndDate) {
                            flights = flights.filter(f => isFlightInDateRange(f, currentStartDate, currentEndDate));
                        }
                        if (flights.length === 0) continue;
                        const wsData = [[`Flight Timetable - ${domesticRoutes[i]} (Domestic)`], [], ["Start Date", "End Date", "Flight Number", "Operated By", "Departure Time", "Arrival Time", "Terminal", "Days of Operation"]];
                        flights.forEach(f => {
                            const daysText = f.daysPattern.map((v, idx) => v ? dayAbbreviations[idx] : '').filter(v => v).join(', ');
                            wsData.push([f.startDate, f.endDate, f.flightNumber, f.operatedBy, f.departureTime, f.arrivalTime, f.terminal, daysText]);
                        });
                        const ws = XLSX.utils.aoa_to_sheet(wsData);
                        ws['!cols'] = [{wch:15},{wch:15},{wch:15},{wch:12},{wch:18},{wch:18},{wch:10},{wch:25}];
                        XLSX.utils.book_append_sheet(wb, ws, `Domestic_${sheetIndex++}`);
                    }
                }
                if (currentFlightType !== "domestic") {
                    const internationalRoutes = INTERNATIONAL_ROUTES;
                    for (let i = 0; i < internationalRoutes.length; i++) {
                        let flights = [...internationalFlightData[internationalRoutes[i]]];
                        if (isDateFilterActive && currentStartDate && currentEndDate) {
                            flights = flights.filter(f => isFlightInDateRange(f, currentStartDate, currentEndDate));
                        }
                        if (flights.length === 0) continue;
                        const wsData = [[`Flight Timetable - ${internationalRoutes[i]} (International)`], [], ["Start Date", "End Date", "Flight Number", "Operated By", "Departure Time", "Arrival Time", "Terminal", "Days of Operation"]];
                        flights.forEach(f => {
                            const daysText = f.daysPattern.map((v, idx) => v ? dayAbbreviations[idx] : '').filter(v => v).join(', ');
                            wsData.push([f.startDate, f.endDate, f.flightNumber, f.operatedBy, f.departureTime, f.arrivalTime, f.terminal, daysText]);
                        });
                        const ws = XLSX.utils.aoa_to_sheet(wsData);
                        ws['!cols'] = [{wch:15},{wch:15},{wch:15},{wch:12},{wch:18},{wch:18},{wch:10},{wch:25}];
                        XLSX.utils.book_append_sheet(wb, ws, `International_${sheetIndex++}`);
                    }
                }
                const fileName = `Flight_Timetable_${dateStr}.xlsx`;
                XLSX.writeFile(wb, fileName);
                showNotification('Flight timetable exported successfully!', 'success');
            } catch(e) {
                console.error(e);
                showNotification('Error exporting data.', 'warning');
            }
        }

        document.addEventListener('DOMContentLoaded', function() {
            document.getElementById('createBtn').addEventListener('click', createTimetable);
            document.getElementById('clearFilterBtn').addEventListener('click', clearAllFilters);
            document.getElementById('exportBtn').addEventListener('click', () => {
                if (!timetableGenerated) { showNotification('Generate a timetable first.', 'warning'); return; }
                const btn = document.getElementById('exportBtn');
                if (btn.classList.contains('busy')) return;
                btn.classList.add('busy');
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>Exporting…</span>';
                setTimeout(() => {
                    exportToExcel();
                    btn.classList.remove('busy');
                    btn.classList.add('done');
                    btn.innerHTML = '<i class="fa-solid fa-circle-check"></i><span>Exported</span>';
                    setTimeout(() => {
                        btn.classList.remove('done');
                        btn.innerHTML = '<i class="fa-solid fa-file-arrow-down"></i><span>Export Data</span>';
                    }, 1600);
                }, 500);
            });
            document.getElementById('publishBtn').addEventListener('click', () => {
                if (!timetableGenerated || publishing || !summaryRange) return;
                const long = iso => { const [y, m, d] = iso.split('-'); return `${MONTH_NAMES[+m - 1].slice(0, 3)} ${d}, ${y}`; };
                $id('publishModalText').innerHTML = `This will make the timetable for <b>${long(summaryRange.startVal)} – ${long(summaryRange.endVal)}</b> public. Do you want to proceed?`;
                $id('publishModal').classList.add('open');
            });
            const closePublishModal = () => $id('publishModal').classList.remove('open');
            $id('publishCancel').addEventListener('click', closePublishModal);
            $id('publishConfirm').addEventListener('click', () => { closePublishModal(); publishTimetable(); });
            $id('publishModal').addEventListener('mousedown', e => { if (e.target.id === 'publishModal') closePublishModal(); });
            document.addEventListener('keydown', e => { if (e.key === 'Escape') closePublishModal(); });
            document.getElementById('flightTypeFilter').addEventListener('change', applyTypeFilter);
        });

        const moduleBtns = document.querySelectorAll('.module-btn');
        const adminBtn = document.getElementById('adminButton');
        const sidebar = document.getElementById('sidebar');
        const sidebarToggle = document.getElementById('sidebarToggle');
        sidebarToggle.addEventListener('click', function(e) {
            e.preventDefault();
            sidebar.classList.toggle('collapsed');
            let icon = this.querySelector('i');
            if (sidebar.classList.contains('collapsed')) {
                icon.classList.remove('fa-chevron-left');
                icon.classList.add('fa-chevron-right');
            } else {
                icon.classList.remove('fa-chevron-right');
                icon.classList.add('fa-chevron-left');
            }
            localStorage.setItem('sidebarCollapsed', sidebar.classList.contains('collapsed'));
        });
        if (localStorage.getItem('sidebarCollapsed') === 'true') {
            sidebar.classList.add('collapsed');
            sidebarToggle.querySelector('i').classList.remove('fa-chevron-left');
            sidebarToggle.querySelector('i').classList.add('fa-chevron-right');
        }

        // Highlight active sidebar link based on current page URL
        const currentPage = window.location.href;
        document.querySelectorAll('.feature-link, .submenu-item').forEach(link => {
            link.classList.remove('active');
            if (link.href && currentPage.includes(link.getAttribute('href').split('/').pop())) {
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
        adminBtn.addEventListener('click', () => { window.location.href = '../PSS Admin Module/homepage.html'; });
        moduleBtns.forEach(btn => {
            if (btn !== adminBtn) {
                btn.addEventListener('click', function() {
                    moduleBtns.forEach(b => b.classList.remove('active'));
                    this.classList.add('active');
                    console.log(`Switching to ${this.textContent.trim()} module`);
                });
            }
        });
;

    (function() {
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
        try {
            const saved = localStorage.getItem(COLOR_PREFS_KEY);
            if (saved) { const p = JSON.parse(saved); applyCSSVars(p); syncInputsToPrefs(p); }
        } catch(e) {}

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
    })();
