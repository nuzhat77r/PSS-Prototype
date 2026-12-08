/* ===== View router: flight-lists.html?view=<name> ===== */
(function () {
    var DEFAULT_VIEW = 'list';
    var requested = new URLSearchParams(location.search).get('view');
    var active = document.querySelector('template[data-view="' + requested + '"]') ? requested : DEFAULT_VIEW;
    document.documentElement.setAttribute('data-view', active);
    window.__PAGE_VIEW = active;
    document.querySelectorAll('template[data-view]').forEach(function (t) {
        if (t.dataset.view === active) {
            if (t.dataset.title) document.title = t.dataset.title;
            t.replaceWith(t.content);
        } else {
            t.remove();
        }
    });
})();

/* ===== view: list ===== */
if (window.__PAGE_VIEW === 'list') {
            // (JavaScript remains exactly the same as in the provided file, with history modal addition)
            document.addEventListener('DOMContentLoaded', function() {
                const aircraftTypes = [
                    { code: "333", name: "Airbus A330-300" },
                    { code: "738", name: "Boeing 737-800" },
                    { code: "7M8", name: "Boeing 737-8 MAX" },
                    { code: "AT7", name: "ATR 72-600" }
                ];

                const cabinTypes = [
                    { code: "F", name: "First Class" },
                    { code: "J", name: "Business Class" },
                    { code: "Y", name: "Economy Class" },
                    { code: "W", name: "Premium Economy" }
                ];

                const capacityOptions = [360, 290, 220, 150, 120, 75];

                function getRandomInt(min, max) {
                    return Math.floor(Math.random() * (max - min + 1)) + min;
                }

                function calculateAvailable(capacity, booked, ticketed, notTicketed, voided) {
                    return capacity - ((booked + ticketed + notTicketed) - voided);
                }

                function calculateLoadFactor(capacity, booked, ticketed, notTicketed, voided) {
                    const used = (booked + ticketed + notTicketed) - voided;
                    return Math.round((used / capacity) * 100);
                }

                const flightData = [];
                const INTL_AIRPORTS = ['CCU', 'MAA', 'DEL', 'KTM', 'KUL', 'SIN', 'BKK', 'DXB', 'MCT', 'JED'];
                // Dashboard fleet: model, registration, seats
                const FLEET_AC = {
                    A330: { model: 'Airbus A330-300', seats: 436 }, B738: { model: 'Boeing 737-800', seats: 189 },
                    MAX: { model: 'Boeing 737-8 MAX', seats: 189 }, ATR: { model: 'ATR 72-600', seats: 70 }
                };
                const pad2 = n => String(n).padStart(2, '0');
                // [flight, route, departure HH:MM, block minutes, aircraft key, registration]  (5 domestic + 15 international)
                const scheduleDef = [
                    ['BS201', 'DAC → CCU', '08:00', 60, 'B738', 'S2-AHA'], ['BS202', 'CCU → DAC', '10:00', 60, 'B738', 'S2-AHA'],
                    ['BS101', 'DAC → CXB', '07:00', 55, 'B738', 'S2-AHB'], ['BS211', 'DAC → KTM', '12:30', 105, 'B738', 'S2-AHC'],
                    ['BS212', 'KTM → DAC', '15:00', 105, 'B738', 'S2-AHC'], ['BS221', 'DAC → DEL', '09:30', 165, 'B738', 'S2-AHD'],
                    ['BS131', 'DAC → CGP', '09:00', 45, 'ATR', 'S2-AKA'], ['BS231', 'DAC → MAA', '06:30', 180, 'B738', 'S2-AHE'],
                    ['BS307', 'DAC → SIN', '23:00', 270, 'A330', 'S2-AGA'], ['BS308', 'SIN → DAC', '08:30', 270, 'A330', 'S2-AGA'],
                    ['BS141', 'DAC → JSR', '11:00', 40, 'ATR', 'S2-AKC'], ['BS313', 'DAC → KUL', '22:00', 240, 'A330', 'S2-AGB'],
                    ['BS314', 'KUL → DAC', '07:00', 240, 'A330', 'S2-AGB'], ['BS321', 'DAC → MCT', '13:00', 285, 'MAX', 'S2-AMB'],
                    ['BS151', 'DAC → ZYL', '15:00', 50, 'ATR', 'S2-AKB'], ['BS331', 'DAC → BKK', '18:00', 150, 'MAX', 'S2-AMA'],
                    ['BS341', 'DAC → DXB', '02:30', 330, 'A330', 'S2-AGA'], ['BS342', 'DXB → DAC', '09:30', 330, 'A330', 'S2-AGA'],
                    ['BS102', 'CXB → DAC', '17:00', 55, 'MAX', 'S2-AMA'], ['BS351', 'DAC → JED', '00:30', 420, 'A330', 'S2-AGB']
                ];
                const schedule = scheduleDef.map(function (d) {
                    const hh = parseInt(d[2].slice(0, 2), 10), mm = parseInt(d[2].slice(3), 10), end = hh * 60 + mm + d[3];
                    const ac = FLEET_AC[d[4]], ends = route => route.split(' → ');
                    return {
                        flight: d[0], route: d[1],
                        time: d[2] + ' → ' + pad2(Math.floor(end / 60) % 24) + ':' + pad2(end % 60) + ' LT',
                        duration: (d[3] >= 60 ? Math.floor(d[3] / 60) + 'h' : '') + (d[3] % 60 ? (d[3] >= 60 ? ' ' : '') + (d[3] % 60) + 'm' : ''),
                        model: ac.model, reg: d[5], capacity: ac.seats,
                        international: ends(d[1]).some(a => INTL_AIRPORTS.includes(a))
                    };
                });
                // Every flight operates today: e.g. "Mon 09DEC25"
                const dayLabel = d => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()] + ' ' + pad2(d.getDate()) +
                    ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][d.getMonth()] + String(d.getFullYear()).slice(-2);
                const todayLabel = dayLabel(new Date());
                // Flights are spread over seven days starting today (today + the next 6), e.g. "Mon 02NOV26"
                const days = Array.from({ length: 7 }, (_, k) => { const d = new Date(); d.setDate(d.getDate() + k); return dayLabel(d); });

                for (let i = 0; i < 20; i++) {
                    const sch = schedule[i];
                    let capacity = sch.capacity;
                    const targetLoadFactor = getRandomInt(70, 90);
                    const targetUsedSeats = Math.round(capacity * (targetLoadFactor / 100));
                
                    let booked = getRandomInt(Math.floor(targetUsedSeats * 0.7), Math.min(targetUsedSeats, capacity));
                    let voided = getRandomInt(0, Math.min(10, Math.floor(booked * 0.3)));
                    let notTicketed = getRandomInt(0, Math.min(20, Math.floor(booked * 0.3)));
                    const remainingUsedAfterVoid = targetUsedSeats + voided;
                    let ticketed = Math.max(0, remainingUsedAfterVoid - booked - notTicketed);
                
                    const totalUsed = booked + ticketed + notTicketed;
                    if (totalUsed > capacity) {
                        const adjustment = totalUsed - capacity;
                        if (notTicketed >= adjustment) {
                            notTicketed -= adjustment;
                        } else {
                            const remainingAdjustment = adjustment - notTicketed;
                            notTicketed = 0;
                            booked = Math.max(0, booked - remainingAdjustment);
                        }
                    }
                
                    let available = calculateAvailable(capacity, booked, ticketed, notTicketed, voided);
                    const loadFactor = calculateLoadFactor(capacity, booked, ticketed, notTicketed, voided);
                    const cabin = { code: 'Y', name: 'Economy' };   // every flight is shown as Y - Economy
                
                    if (available < 0) {
                        const adjustment = Math.abs(available);
                        booked = Math.max(0, booked - adjustment);
                        available = calculateAvailable(capacity, booked, ticketed, notTicketed, voided);
                    }
                
                    const ac = { model: sch.model, reg: sch.reg };
                
                    // Parse day for date filtering
                    const dayParts = days[i % days.length].split(' ');
                    const dayDateStr = dayParts[1]; // e.g., "09DEC25"
                
                    flightData.push({
                        id: i + 1,
                        flight: sch.flight,
                        route: sch.route,
                        time: sch.time,
                        day: days[i % days.length],
                        dayShort: dayParts[0],
                        dayDate: dayDateStr,
                        duration: sch.duration,
                        aircraftModel: ac.model,
                        aircraftReg: ac.reg,
                        cabinCode: cabin.code,
                        cabinName: cabin.name,
                        capacity: capacity,
                        booked: booked,
                        ticketed: ticketed,
                        notTicketed: notTicketed,
                        voided: voided,
                        available: available,
                        loadFactor: loadFactor + "%",
                        loadFactorValue: loadFactor,
                        salesOpen: Math.random() > 0.3,
                        invStatus: ['AS', 'AS', 'AS', 'CC', 'AS', 'CN', 'AS', 'CC'][i % 8],   // AS flight open / CN not operating / CC FC:WL closed
                        locked: i === 2 || i === 5 || i === 10,   // the 3rd, 6th and 11th flights are shown locked
                        international: sch.international,
                        eTicket: true,   // all flights are e-ticketing eligible (shown as /E)
                        departure: sch.route.split(' → ')[0],
                        arrival: sch.route.split(' → ')[1]
                    });
                }

                // The Flight List data is kept between visits (and shared with the Passenger Transfer page), so transfers show up here.
                const FD_VERSION = '6';   // bumped: fleet changed (737-8 MAX added, other aircraft removed, new seat capacities), so old saved flights are regenerated
                try {
                    const saved = JSON.parse(localStorage.getItem('flightData') || 'null');
                    if (saved && localStorage.getItem('flightDataVersion') === FD_VERSION && saved.length === flightData.length &&
                        saved.every((s, i) => s.flight === flightData[i].flight && s.route === flightData[i].route)) {
                        saved.forEach((s, i) => { const fresh = { cabinCode: flightData[i].cabinCode, cabinName: flightData[i].cabinName }; Object.assign(flightData[i], s); if (/club/i.test(s.cabinName || '') || s.cabinCode === 'C') Object.assign(flightData[i], fresh); });   // Club Class no longer exists: such records take the newly generated cabin
                    } else { localStorage.setItem('flightDataVersion', FD_VERSION); }
                } catch (e) {}
                flightData.forEach((f, i) => { const lbl = days[i % days.length], dp = lbl.split(' '); f.day = lbl; f.dayShort = dp[0]; f.dayDate = dp[1]; });   // rolling 7-day window from today, even over saved data
                flightData.forEach(f => { f.cabinCode = 'Y'; f.cabinName = 'Economy'; });   // every flight is Y - Economy; overrides cabins saved by earlier versions
                flightData.forEach(f => { f.eTicket = true; });   // all flights are e-ticketing eligible; overrides values saved by earlier versions
                localStorage.setItem('flightData', JSON.stringify(flightData));

                const moduleButtons = document.querySelectorAll('.module-btn');
                const adminButton = document.getElementById('adminButton');
                const sidebar = document.getElementById('sidebar');
                const sidebarToggle = document.getElementById('sidebarToggle');
                const searchButton = document.getElementById('searchButton');
                const resetBtn = document.getElementById('resetBtn');
                const searchFilterContainer = document.getElementById('searchFilterContainer');
                const searchFilterBtn = document.getElementById('searchFilterBtn');
                const flightTableBody = document.getElementById('flightTableBody');
                const paginationInfo = document.getElementById('paginationInfo');
                const pageNumbers = document.getElementById('pageNumbers');
                const prevPageBtn = document.getElementById('prevPage');
                const nextPageBtn = document.getElementById('nextPage');
                const firstPageBtn = document.getElementById('firstPage');
                const lastPageBtn = document.getElementById('lastPage');
                const pageInput = document.getElementById('pageInput');
                const statusChangeModal = document.getElementById('statusChangeModal');
                const modalClose = document.getElementById('modalClose');
                const modalCancel = document.getElementById('modalCancel');
                const modalConfirm = document.getElementById('modalConfirm');
                const modalFlightNumber = document.getElementById('modalFlightNumber');
                const modalMessage = document.getElementById('modalMessage');
                const deleteModal = document.getElementById('deleteModal');
                const deleteModalClose = document.getElementById('deleteModalClose');
                const deleteModalCancel = document.getElementById('deleteModalCancel');
                const deleteModalConfirm = document.getElementById('deleteModalConfirm');
                const deleteFlightNumber = document.getElementById('deleteFlightNumber');
                const lockModal = document.getElementById('lockModal');
                const lockModalClose = document.getElementById('lockModalClose');
                const lockModalCancel = document.getElementById('lockModalCancel');
                const lockModalConfirm = document.getElementById('lockModalConfirm');
                const lockFlightNumber = document.getElementById('lockFlightNumber');
                const lockActionText = document.getElementById('lockActionText');
            
                let currentFlightToChange = null;
                let currentToggleToChange = null;
                let flightToDelete = null;
                let deleteRowToRemove = null;
                let flightToLock = null;
                let lockRowToUpdate = null;
                let lockAction = null;
                let activeTooltip = null;
                let currentPage = 1;
                let filteredFlightData = [...flightData];
                const itemsPerPage = 15;

                // A passenger transfer made in another tab updates the seat figures here straight away
                window.addEventListener('storage', function (e) {
                    if (e.key !== 'flightData' || !e.newValue) return;
                    try {
                        JSON.parse(e.newValue).forEach(function (s) {
                            const f = flightData.find(x => x.id === s.id);
                            if (f) ['flight', 'route', 'time', 'duration', 'departure', 'arrival', 'international', 'aircraftModel', 'aircraftReg', 'capacity', 'salesOpen', 'booked', 'ticketed', 'notTicketed', 'voided', 'available', 'loadFactor', 'loadFactorValue'].forEach(k => { if (s[k] !== undefined) f[k] = s[k]; });
                        });
                        renderTable(currentPage);
                    } catch (err) {}
                });

                // --- history modal elements ---
                const historyModal = document.getElementById('historyModal');
                const historyModalTitle = document.getElementById('historyModalTitle');
                const historyModalClose = document.getElementById('historyModalClose');
                const historyModalGotIt = document.getElementById('historyModalGotIt');

                function closeHistoryModal() {
                    historyModal.classList.remove('active');
                }
                historyModalClose.addEventListener('click', closeHistoryModal);
                historyModalGotIt.addEventListener('click', closeHistoryModal);
                window.addEventListener('click', (e) => {
                    if (e.target === historyModal) closeHistoryModal();
                });

                // ===== Activity Logs (al-* timeline design) =====
                const activityLogModal = document.getElementById('activityLogModal');
                const flAlUsers = ['sarah.ahmed', 'rafiq.khan', 'admin', 'farzana.b', 'nazrul.islam', 'tahmina.c'];
                let flActivityLogs = [];
                let flAlActiveFilter = 'all';
                let flAlSearchQuery  = '';
                let flAlExportWired  = false;

                // Activity entries are derived from what the Flight List actually shows now (locks, inventory status, closed sales,
                // load factor, aircraft assignments, voided coupons, new flights, exports), newest first
                function flAlBuildLogs() {
                    const src = (typeof flightData !== 'undefined' && flightData.length) ? flightData : [];
                    const now = Date.now(), logs = [];
                    const who = f => flAlUsers[(String(f.flight).split('').reduce((s, c) => s + c.charCodeAt(0), 0)) % flAlUsers.length];
                    const add = (type, f, details, user) => logs.push({ type, flight: f ? f.flight : 'ALL', route: f ? f.route : 'All flights', user: user || (f ? who(f) : 'admin'), ts: 0, details });
                    const INV = { CC: 'CC · FC:WL closed', CN: 'CN · flight not operating' };

                    src.forEach((f, i) => {
                        if (f.locked) add('update', f, `Emergency lock applied · sales and inventory status frozen · ${f.aircraftModel} (${f.aircraftReg})`);
                        if (f.invStatus && f.invStatus !== 'AS') add('update', f, `Inventory status set to ${INV[f.invStatus] || f.invStatus}`);
                        if (f.salesOpen === false) add('update', f, `Sales closed · Booked ${f.booked} · Ticketed ${f.ticketed} · Not ticketed ${f.notTicketed}`);
                        if ((+f.loadFactorValue || parseInt(f.loadFactor, 10) || 0) >= 88) add('update', f, `High load factor ${f.loadFactor} · Cap ${f.capacity} · Avail ${f.available}`);
                        if (/MAX/i.test(f.aircraftModel || '')) add('update', f, `Aircraft assigned ${f.aircraftModel} (${f.aircraftReg}) · ${f.capacity} seats`);
                        if ((+f.voided || 0) >= 5) add('delete', f, `${f.voided} voided coupons released back to inventory · Avail ${f.available}`);
                        if (i % 7 === 0) add('create', f, `New flight added to schedule · ${f.day} · ${f.aircraftModel} (${f.aircraftReg})`);
                    });
                    if (src.length) {
                        add('export', src[0], `Passenger list exported · ${src[0].booked + src[0].ticketed + src[0].notTicketed - (src[0].voided || 0)} passengers`, 'admin');
                        add('export', null, `Flight list exported (CSV) · ${src.length} flights`, 'admin');
                    }
                    if (!logs.length) add('update', { flight: 'BS101', route: 'DAC → CXB' }, 'No flight activity recorded yet', 'admin');

                    // spread the entries over the last hours, newest first (stable order)
                    logs.forEach((a, i) => {
                        a.ts = now - (i * 23 + 7) * 60000;
                        const d = new Date(a.ts);
                        a.time = d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).replace(',', '');
                    });
                    return logs.sort((a, b) => b.ts - a.ts);
                }

                function flAlGetCategory(type) {
                    switch ((type || '').toLowerCase()) {
                        case 'create': return 'added';
                        case 'update': return 'edited';
                        case 'delete': return 'deleted';
                        case 'export': return 'export';
                        default:       return 'edited';
                    }
                }
                const flAlIcons  = { added:'fa-plus-circle', edited:'fa-pen', deleted:'fa-trash', export:'fa-download' };
                const flAlLabels = { added:'CREATE', edited:'UPDATE', deleted:'DELETE', export:'EXPORT' };

                function flAlUpdateStats() {
                    const counts = { added:0, edited:0, deleted:0, export:0 };
                    flActivityLogs.forEach(a => { const c = flAlGetCategory(a.type); if (counts[c] !== undefined) counts[c]++; });
                    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
                    setTxt('flAlStatAdded',   counts.added);
                    setTxt('flAlStatEdited',  counts.edited);
                    setTxt('flAlStatDeleted', counts.deleted);
                    setTxt('flAlStatExport',  counts.export);
                }

                function flAlRenderTimeline() {
                    const timeline = document.getElementById('flAlTimeline');
                    const countEl  = document.getElementById('flAlCount');
                    if (!timeline) return;
                    const q = flAlSearchQuery.toLowerCase();
                    const filtered = flActivityLogs.filter(a => {
                        const cat = flAlGetCategory(a.type);
                        const matchFilter = flAlActiveFilter === 'all' || cat === flAlActiveFilter;
                        const matchSearch = !q
                            || (a.flight  && a.flight.toLowerCase().includes(q))
                            || (a.route   && a.route.toLowerCase().includes(q))
                            || (a.user    && a.user.toLowerCase().includes(q))
                            || (a.details && a.details.toLowerCase().includes(q))
                            || (a.time    && a.time.toLowerCase().includes(q))
                            || (a.type    && a.type.toLowerCase().includes(q));
                        return matchFilter && matchSearch;
                    });

                    if (countEl) countEl.textContent = `${filtered.length} entr${filtered.length === 1 ? 'y' : 'ies'}`;

                    if (filtered.length === 0) {
                        timeline.innerHTML = `<div class="al-empty"><i class="fa-solid fa-inbox"></i><p>No log entries found</p></div>`;
                        return;
                    }
                    timeline.innerHTML = filtered.slice(0, 40).map((a, i) => {
                        const cat   = flAlGetCategory(a.type);
                        const icon  = flAlIcons[cat]  || 'fa-circle';
                        const label = flAlLabels[cat] || (a.type || '').toUpperCase();
                        return `
                        <div class="al-entry" style="animation-delay:${i * 0.04}s">
                            <div class="al-entry-icon ${cat}"><i class="fa-solid ${icon}"></i></div>
                            <div class="al-entry-body">
                                <div class="al-entry-top">
                                    <span class="al-badge ${cat}">${label}</span>
                                    <span style="font-size:13px;font-weight:600;color:#1e293b;">${a.flight || ''} — ${a.route || ''}</span>
                                </div>
                                <div class="al-entry-detail">${a.details || ''}</div>
                                <div class="al-entry-meta">
                                    <span class="al-meta-item"><i class="fa-solid fa-user"></i>${a.user || ''}</span>
                                    <span class="al-meta-item"><i class="fa-solid fa-clock"></i>${a.time || ''}</span>
                                </div>
                            </div>
                        </div>`;
                    }).join('');
                }

                function flAlExportCsv() {
                    const rows = [['Time', 'Type', 'Flight', 'Route', 'Details', 'User']];
                    flActivityLogs.forEach(a => {
                        rows.push([a.time, a.type, a.flight, a.route, a.details, a.user]);
                    });
                    const csv = rows.map(r => r.map(c => `"${String(c == null ? '' : c).replace(/"/g, '""')}"`).join(',')).join('\n');
                    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;
                    const ts = new Date().toISOString().slice(0, 19).replace(/[:]/g, '-');
                    link.download = `Flight_List_Activity_Log_${ts}.csv`;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    URL.revokeObjectURL(url);
                }

                function setupActivityLogControls() {
                    flActivityLogs = flAlBuildLogs();
                    flAlActiveFilter = 'all';
                    flAlSearchQuery  = '';

                    const tabs = activityLogModal.querySelectorAll('.al-filter-tab');
                    tabs.forEach(b => {
                        b.className = 'al-filter-tab';
                        if (b.dataset.filter === 'all') b.classList.add('f-all');
                        b.onclick = () => {
                            flAlActiveFilter = b.dataset.filter;
                            tabs.forEach(x => x.className = 'al-filter-tab');
                            const cls = flAlActiveFilter === 'all'     ? 'f-all'
                                      : flAlActiveFilter === 'added'    ? 'f-added'
                                      : flAlActiveFilter === 'edited'   ? 'f-edited'
                                      : flAlActiveFilter === 'deleted'  ? 'f-deleted'
                                      : flAlActiveFilter === 'export'   ? 'f-export' : 'f-all';
                            b.classList.add(cls);
                            flAlRenderTimeline();
                        };
                    });

                    const si = document.getElementById('flAlSearch');
                    if (si) { si.value = ''; si.oninput = () => { flAlSearchQuery = si.value; flAlRenderTimeline(); }; }

                    if (!flAlExportWired) {
                        const expBtn = document.getElementById('flAlExport');
                        if (expBtn) expBtn.addEventListener('click', flAlExportCsv);
                        flAlExportWired = true;
                    }

                    flAlUpdateStats();
                    flAlRenderTimeline();
                }

                function openActivityLogModal() {
                    setupActivityLogControls();
                    activityLogModal.classList.add('active');
                }
                function closeActivityLogModal() {
                    activityLogModal.classList.remove('active');
                }
                const activityLogBtn = document.getElementById('activityLogBtn');
                if (activityLogBtn) activityLogBtn.addEventListener('click', openActivityLogModal);
                const flAlClose = document.getElementById('flAlClose');
                if (flAlClose) flAlClose.addEventListener('click', closeActivityLogModal);
                activityLogModal.addEventListener('click', (e) => {
                    if (e.target === activityLogModal) closeActivityLogModal();
                });

                // --- dynamic history generator for a given flight (rich mock data) ---
                function generateFlightHistory(flight) {
                    const baseDate = new Date(); 
                    const entries = [];
                    const actions = ['Inventory updated', 'Sales opened', 'Sales closed', 'RBD modified', 'Aircraft change', 'Seat map adjusted', 'Overbooking alert', 'Lock applied', 'Unlock applied', 'Schedule change'];
                    const users = ['sarah.ahmed', 'rafiq.khan', 'admin', 'farzana.b', 'nazrul.islam', 'tahmina.c'];
                    for (let i=0; i<4; i++) {
                        const offset = i*15;
                        const d = new Date(baseDate.getTime() - offset*60000);
                        const timeStr = d.toLocaleString('en-GB', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit', hour12: false }).replace(',','');
                        entries.push({
                            time: timeStr,
                            action: actions[Math.floor(Math.random()*actions.length)],
                            user: users[Math.floor(Math.random()*users.length)],
                            details: `Flight ${flight.flight} · ${flight.route} · ${flight.aircraftModel}`,
                            comment: `Load factor ${flight.loadFactorValue}% · Cap ${flight.capacity} · Avail ${flight.available}`
                        });
                    }
                    // most recent first
                    return entries.sort((a,b)=> new Date(b.time) - new Date(a.time));
                }

                // Map a history action string to an al-* visual category
                function historyCatFromAction(action) {
                    const a = (action || '').toLowerCase();
                    if (a.includes('open') || a.includes('creat') || a.includes('add') || a.includes('unlock')) return 'added';
                    if (a.includes('close') || a.includes('lock') || a.includes('delet') || a.includes('remov')) return 'deleted';
                    return 'edited';
                }
                const historyIcons  = { added:'fa-plus-circle', edited:'fa-pen', deleted:'fa-trash' };
                const historyTimeline    = document.getElementById('historyTimeline');
                const historyCount       = document.getElementById('historyCount');
                const historyModalSubtitle = document.getElementById('historyModalSubtitle');

                function showHistoryModal(flight) {
                    historyModalTitle.innerText = `History · ${flight.flight}`;
                    if (historyModalSubtitle) historyModalSubtitle.textContent = `${flight.flight} · ${flight.route}`;
                    const historyEntries = generateFlightHistory(flight);

                    if (historyCount) historyCount.textContent = `${historyEntries.length} entr${historyEntries.length === 1 ? 'y' : 'ies'}`;

                    if (historyEntries.length === 0) {
                        historyTimeline.innerHTML = `<div class="al-empty"><i class="fa-regular fa-folder-open"></i><p>No history records found.</p></div>`;
                    } else {
                        historyTimeline.innerHTML = historyEntries.map((entry, i) => {
                            const cat  = historyCatFromAction(entry.action);
                            const icon = historyIcons[cat] || 'fa-circle';
                            const detail = (entry.details || '') + (entry.comment ? `<br><span style="color:#16a34a;"><i class="fa-regular fa-message" style="font-size:10px;"></i> ${entry.comment}</span>` : '');
                            return `
                            <div class="al-entry" style="animation-delay:${i * 0.04}s">
                                <div class="al-entry-icon ${cat}"><i class="fa-solid ${icon}"></i></div>
                                <div class="al-entry-body">
                                    <div class="al-entry-top">
                                        <span class="al-badge ${cat}">${cat.toUpperCase()}</span>
                                        <span style="font-size:13px;font-weight:600;color:#1e293b;">${entry.action || ''}</span>
                                    </div>
                                    <div class="al-entry-detail">${detail}</div>
                                    <div class="al-entry-meta">
                                        <span class="al-meta-item"><i class="fa-solid fa-user"></i>${entry.user || ''}</span>
                                        <span class="al-meta-item"><i class="fa-solid fa-clock"></i>${entry.time || ''}</span>
                                    </div>
                                </div>
                            </div>`;
                        }).join('');
                    }
                    historyModal.classList.add('active');
                }

                // Local time is GMT+6 (Dhaka): GMT view subtracts six hours from each "HH:MM" in the schedule time
                function displayTime(time) {
                    const gmt = document.getElementById('display-gmt') && document.getElementById('display-gmt').checked;
                    if (!gmt) return time;
                    return time.replace(/(\d{2}):(\d{2})/g, (m, h, mi) => pad2((parseInt(h, 10) + 18) % 24) + ':' + mi).replace(/\s*LT$/, '') + ' GMT';
                }
                // Indicative revenue (USD): paying passengers x a fare that grows with the block time
                function flightRevenue(f) {
                    const m = /(?:(\d+)h)?\s*(?:(\d+)m)?/.exec(f.duration || '');
                    const mins = (parseInt(m[1], 10) || 0) * 60 + (parseInt(m[2], 10) || 0);
                    const pax = Math.max(0, f.booked + f.ticketed + f.notTicketed - f.voided);
                    return pax * Math.round(35 + mins * 0.45);
                }

                function renderTable(page) {
                    flightTableBody.innerHTML = '';
                    const startIndex = (page - 1) * itemsPerPage;
                    const endIndex = Math.min(startIndex + itemsPerPage, filteredFlightData.length);
                    const showRevenue = document.getElementById('flight-revenue') && document.getElementById('flight-revenue').checked;

                    if (!filteredFlightData.length) {
                        flightTableBody.innerHTML = '<tr class="no-results-row"><td colspan="14" style="text-align:center;padding:40px 12px;color:#6b7280;"><i class="fa-solid fa-plane-slash" style="font-size:22px;display:block;margin-bottom:8px;"></i>No flights match your search. Adjust the filters or press Reset.</td></tr>';
                        return;
                    }

                    for (let i = startIndex; i < endIndex; i++) {
                        const flight = filteredFlightData[i];
                        const row = document.createElement('tr');
                        row.dataset.id = flight.id;

                        if (flight.locked) row.classList.add('locked');
                    
                        const scheduleHtml = `
                            <div class="schedule-content">
                                <div class="flight-code-container">
                                    <div class="flight-number-schedule">${flight.flight}</div>${flight.eTicket ? '<span class="e-ticket-badge">/E</span>' : ''}
                                </div>
                                <div class="flight-details">
                                    <button type="button" class="route-schedule route-btn" data-id="${flight.id}" title="Open the flight passenger list">${flight.route}</button>
                                    <div class="time-schedule" data-lt="${flight.time}">${displayTime(flight.time)}</div>
                                </div>
                                <div class="schedule-meta">
                                    <div class="meta-line"><i class="fa-regular fa-calendar"></i><span class="day-date">${flight.day}</span><span class="duration">${flight.duration}</span></div>
                                    <div class="meta-line"><button type="button" class="seatmap-link" title="View seat map" data-id="${flight.id}"><i class="fa-solid fa-plane"></i></button><span class="aircraft-model">${flight.aircraftModel}</span><span class="aircraft-reg">${flight.aircraftReg}</span></div>
                                    ${showRevenue ? `<div class="meta-line flight-revenue-line"><i class="fa-solid fa-sack-dollar"></i><span>Revenue: USD ${flightRevenue(flight).toLocaleString('en-US')}</span></div>` : ''}
                                </div>
                            </div>
                        `;
                    
                        const salesClass = flight.salesOpen ? 'open' : 'close';
                        const salesText = flight.salesOpen ? 'Open' : 'Close';
                        const salesChecked = flight.salesOpen ? 'checked' : '';
                        const cabinDisplay = `${flight.cabinCode} - ${flight.cabinName}`;
                        const cabinClass = `cabin-${flight.cabinCode}`;
                        const lockIconClass = flight.locked ? 'fa-lock-open' : 'fa-lock';
                        const lockButtonClass = flight.locked ? 'lock locked' : 'lock';
                        const lockTooltip = flight.locked ? 'Unlock Flight' : 'Emergency Lock';
                    
                        row.innerHTML = `
                            <td class="schedule-cell">${scheduleHtml}</td>
                            <td class="cabin-cell ${cabinClass}">${cabinDisplay}</td>
                            <td>${flight.capacity}</td>
                            <td>${flight.booked}</td>
                            <td class="ticketed-cell">${flight.ticketed}</td>
                            <td class="not-ticketed-cell">${flight.notTicketed}</td>
                            <td class="voided-cell">${flight.voided}</td>
                            <td>${flight.available}</td>
                            <td>${flight.loadFactor}</td>
                            <td><div class="sales-toggle-container"><input type="checkbox" class="sales-checkbox" title="${salesText}" data-flight="${flight.flight}-${flight.id}" ${salesChecked} ${flight.locked ? 'disabled' : ''}></div></td>
                            <td><div class="action-buttons"><button class="action-btn edit ${flight.locked ? 'disabled' : ''}" title="Edit"><i class="fa-solid fa-pen"></i></button><button class="action-btn transfer-pax ${flight.locked ? 'disabled' : ''}" title="Transfer Pax" onclick="window.location.href='flight-lists.html?view=transfer-pax&flight=${flight.flight}&route=${encodeURIComponent(flight.route)}&time=${encodeURIComponent(flight.time)}&date=${encodeURIComponent(flight.day)}&aircraft=${encodeURIComponent(flight.aircraftModel)}&capacity=${flight.capacity}&booked=${flight.booked}&ticketed=${flight.ticketed}&notTicketed=${flight.notTicketed}&voided=${flight.voided}&available=${flight.available}&loadFactor=${encodeURIComponent(flight.loadFactor)}&cabinCode=${flight.cabinCode}&cabinName=${encodeURIComponent(flight.cabinName)}"><i class="fa-solid fa-user-group"></i></button><button class="action-btn pngov ${flight.international ? (flight.locked ? 'disabled' : '') : 'pngov-na'}"${flight.international ? ' title="PNRGov"' : ''}><i class="fa-solid fa-file-invoice"></i></button><button class="action-btn rbds ${flight.locked ? 'disabled' : ''}" title="RBD Offer"><i class="fa-solid fa-cube"></i></button><button class="action-btn ${lockButtonClass}" title="${lockTooltip}"><i class="fa-solid ${lockIconClass}"></i></button><button class="action-btn booking-progress ${flight.locked ? 'disabled' : ''}" title="Booking in Progress"><i class="fa-solid fa-spinner"></i></button></div></td>
                            <td class="comm-cell"><div class="comm-buttons">${['SSM', 'ASM', 'AVS'].map(t => `<button type="button" class="comm-btn ${t.toLowerCase()}" title="Send ${t} for ${flight.flight}" data-type="${t}" data-id="${flight.id}"><i class="fa-solid fa-message"></i>${t}</button>`).join('')}</div></td>
                            <td class="history-cell"><div class="history-icon" title="View History" data-flight-idx="${i}"><i class="fa-solid fa-eye"></i></div></td>
                            <td><select class="inv-status inv-${flight.invStatus || 'AS'}" data-id="${flight.id}" ${flight.locked ? 'disabled' : ''}>${INV_STATUS.map(o => `<option value="${o[0]}"${o[0] === (flight.invStatus || 'AS') ? ' selected' : ''}>${o[1]}</option>`).join('')}</select></td>
                        `;
                    
                        flightTableBody.appendChild(row);
                    }
                
                    attachSalesToggleListeners();
                    attachInvStatusListeners();
                    attachActionButtonListeners();
                    attachHistoryIconListeners(); // new listener for history icons
                }

                // +++ new: attach history icon click listener +++
                function attachHistoryIconListeners() {
                    document.querySelectorAll('.history-icon').forEach((icon, idx) => {
                        icon.removeEventListener('click', window.historyClickHandler); // avoid duplicates
                        const handler = function(e) {
                            e.preventDefault();
                            const row = this.closest('tr');
                            const flightNumber = row.querySelector('.flight-number-schedule').textContent;
                            // find flight object from filteredFlightData using row index approximate
                            const rowIndex = Array.from(row.parentNode.children).indexOf(row);
                            const globalIndex = (currentPage - 1) * itemsPerPage + rowIndex;
                            if (filteredFlightData[globalIndex]) {
                                const hf = filteredFlightData[globalIndex];   // History opens in its own tab, read from the same flight data
                                window.open('flight-lists.html?history=true&id=' + encodeURIComponent(hf.id) + '&flight=' + encodeURIComponent(hf.flight), '_blank');
                            } else {
                                alert('Flight data not found');
                            }
                        };
                        icon.addEventListener('click', handler);
                        icon.historyClickHandler = handler; // store for removal
                    });
                }

                flightTableBody.addEventListener('click', function (e) {
                    const cb = e.target.closest('.comm-btn');
                    if (cb && cb.dataset.type === 'AVS') { window.open('flight-lists.html?ssm=true&kind=avs&id=' + encodeURIComponent(cb.dataset.id), '_blank'); return; }   // same page, AVS version
                    if (cb && (cb.dataset.type === 'SSM' || cb.dataset.type === 'ASM')) { window.open('flight-lists.html?ssm=true' + (cb.dataset.type === 'ASM' ? '&type=ASM' : '') + '&id=' + encodeURIComponent(cb.dataset.id), '_blank'); return; }
                    const b = e.target.closest('.seatmap-link');
                    if (b) window.open('flight-lists.html?seatmap=true&id=' + encodeURIComponent(b.dataset.id), '_blank');
                });

                const INV_STATUS = [['AS', 'AS-Flight open'], ['CN', 'CN-Flight not operating'], ['CC', 'CC-FC:WL closed']];
                function attachInvStatusListeners() {
                    document.querySelectorAll('.inv-status:not(:disabled)').forEach(sel => sel.addEventListener('change', function () {
                        this.className = 'inv-status inv-' + this.value;
                        const f = flightData.find(x => String(x.id) === this.dataset.id);
                        if (f) { f.invStatus = this.value; try { localStorage.setItem('flightData', JSON.stringify(flightData)); } catch (e) {} }
                    }));
                }

                function attachSalesToggleListeners() {
                    document.querySelectorAll('.sales-checkbox:not(:disabled)').forEach(toggle => {
                        toggle.addEventListener('change', function() {
                            const flightId = this.getAttribute('data-flight');
                            currentFlightToChange = flightId;
                            currentToggleToChange = this;
                            modalFlightNumber.textContent = flightId;
                            modalMessage.textContent = `Are you sure you want to ${this.checked ? 'open' : 'close'} sales for flight ${flightId}?`;
                            statusChangeModal.classList.add('active');
                        });
                    });
                }

                function showTooltip(element, text) {
                    if (activeTooltip) activeTooltip.remove();
                    const tooltip = document.createElement('div');
                    tooltip.className = 'tooltip';
                    tooltip.textContent = text;
                    const rect = element.getBoundingClientRect();
                    tooltip.style.position = 'fixed';
                    tooltip.style.top = (rect.top - 35) + 'px';
                    tooltip.style.left = (rect.left + rect.width / 2) + 'px';
                    tooltip.style.transform = 'translateX(-50%)';
                    document.body.appendChild(tooltip);
                    setTimeout(() => tooltip.classList.add('show'), 10);
                    activeTooltip = tooltip;
                    return tooltip;
                }

                flightTableBody.addEventListener('mouseover', function (e) {
                    const badge = e.target.closest('.e-ticket-badge');
                    if (badge && !badge.contains(e.relatedTarget)) showTooltip(badge, 'This flight is eligible for E - Ticketing');
                });
                flightTableBody.addEventListener('mouseout', function (e) {
                    const badge = e.target.closest('.e-ticket-badge');
                    if (badge && !badge.contains(e.relatedTarget)) hideTooltip();
                });

                function hideTooltip() {
                    if (activeTooltip) {
                        activeTooltip.classList.remove('show');
                        setTimeout(() => {
                            if (activeTooltip && activeTooltip.parentNode) {
                                activeTooltip.parentNode.removeChild(activeTooltip);
                            }
                            activeTooltip = null;
                        }, 200);
                    }
                }

                function handleEditClick(flightNumber, flightRow) {
                    // Get the flight data for the clicked row
                    const route = flightRow.querySelector('.route-schedule').textContent;
                    const time = flightRow.querySelector('.time-schedule').dataset.lt;
                    const date = flightRow.querySelector('.day-date').textContent;
                    const aircraftElem = flightRow.querySelector('.aircraft-model');
                    const aircraft = aircraftElem ? aircraftElem.textContent : '';
                    const aircraftRegElem = flightRow.querySelector('.aircraft-reg');
                    const aircraftReg = aircraftRegElem ? aircraftRegElem.textContent : '';
                    const cabinCell = flightRow.querySelector('.cabin-cell');
                    const cabinFull = cabinCell.textContent;
                    const cabinCode = cabinCell.classList[1] ? cabinCell.classList[1].replace('cabin-', '') : 'Y';
                    const cabinName = cabinFull.split(' - ')[1] || 'Economy';
                    const capacity = flightRow.querySelector('td:nth-child(3)').textContent;
                
                    // Find the flight in flightData
                    const flight = flightData.find(f => f.flight === flightNumber && f.route === route);
                
                    // Create flight edit data object
                    const flightEditData = {
                        flightNumber: flightNumber,
                        route: route,
                        time: time,
                        date: date,
                        aircraftModel: aircraft,
                        aircraftReg: aircraftReg,
                        cabinCode: cabinCode,
                        cabinName: cabinName,
                        capacity: capacity,
                        airlineCode: flightNumber.substring(0, 2),
                        flightNum: flightNumber.substring(2),
                        aircraftFull: aircraft + ' ' + aircraftReg,
                        cabinFull: cabinFull
                    };
                
                    // Save to localStorage for edit page
                    localStorage.setItem('currentEditFlight', JSON.stringify(flightEditData));
                
                    // Open edit page
                    window.open('flight-lists.html?view=edit-flight-list', '_blank');
                }

                function handleDeleteClick(flightNumber, row) {
                    flightToDelete = flightNumber;
                    deleteRowToRemove = row;
                    deleteFlightNumber.textContent = flightNumber;
                    deleteModal.classList.add('active');
                }

                function handleTransferPaxClick(flightNumber, route, time, date, aircraft, capacity, booked, ticketed, notTicketed, voided, available, loadFactor, cabinCode, cabinName) {
                    const url = `flight-lists.html?view=transfer-pax&flight=${flightNumber}&route=${encodeURIComponent(route)}&time=${encodeURIComponent(time)}&date=${encodeURIComponent(date)}&aircraft=${encodeURIComponent(aircraft)}&capacity=${capacity}&booked=${booked}&ticketed=${ticketed}&notTicketed=${notTicketed}&voided=${voided}&available=${available}&loadFactor=${encodeURIComponent(loadFactor)}&cabinCode=${cabinCode}&cabinName=${encodeURIComponent(cabinName)}`;
                    window.open(url, '_blank');
                }

                function handlePNRGovClick(flightNumber, route, time, date, aircraft, capacity, booked) {
                    const url = `flight-lists.html?pnrgov=true&flight=${encodeURIComponent(flightNumber)}&route=${encodeURIComponent(route || '')}&time=${encodeURIComponent(time || '')}&date=${encodeURIComponent(date || '')}&aircraft=${encodeURIComponent(aircraft || '')}&capacity=${encodeURIComponent(capacity || '')}&booked=${encodeURIComponent(booked || '')}`;
                    window.open(url, '_blank');
                }

                function handleRBDOfferClick(flightNumber, route, date) {
                    // Open the same customized Offer Template page (offer-template.html?view=settings) used by the flight preview
                    // Operating day = the flight's weekday (same value flight-lists.html?view=edit-flight-list pre-selects)
                    const DAYCODE = { Mon: 'Mo', Tue: 'Tu', Wed: 'We', Thu: 'Th', Fri: 'Fr', Sat: 'Sa', Sun: 'Su' };
                    // Same weekly pattern as flight-lists.html?view=edit-flight-list: domestic 4-5 days, international 2-3 days, includes own weekday
                    const W = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'], d0 = Math.max(0, W.indexOf(DAYCODE[String((date || '')).trim().split(' ')[0]] || 'Mo'));
                let s = 2166136261; String(flightNumber + '|' + route + '|' + date).split('').forEach(c => { s = Math.imul(s ^ c.charCodeAt(0), 16777619) >>> 0; });
                const rnd = () => { s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6D2B79F5) >>> 0; return ((s ^ (s >>> 14)) >>> 0) / 4294967296; };
                const intl = String(route || '').split('→').some(a => INTL_AIRPORTS.includes(a.trim()));
                const n = (intl ? 2 : 4) + Math.floor(rnd() * 2), others = [0, 1, 2, 3, 4, 5, 6].filter(i => i !== d0);
                for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [others[i], others[j]] = [others[j], others[i]]; }
                const picked = [d0, ...others.slice(0, n - 1)].sort((a, b) => a - b).map(i => W[i]);
                    const operatingDays = picked.join(', ');
                    const settingsUrl = `offer-template.html?view=settings&fromPreview=true&source=flightList&flightNumber=${encodeURIComponent(flightNumber)}&route=${encodeURIComponent(route || '')}&dateRange=${encodeURIComponent(date || '')}&operatingDays=${encodeURIComponent(operatingDays)}`;
                    window.open(settingsUrl, '_blank');
                }

                function handleLockClick(flightNumber, row, isCurrentlyLocked) {
                    flightToLock = flightNumber;
                    lockRowToUpdate = row;
                    lockAction = isCurrentlyLocked ? 'unlock' : 'lock';
                    lockFlightNumber.textContent = flightNumber;
                    lockActionText.textContent = lockAction;
                    lockModal.classList.add('active');
                }

                function handleBookingProgressClick(flightNumber) {
                    window.open('flight-lists.html?view=booking-in-progress', '_blank');
                }

                // PNRGov does not apply to domestic flights: hovering the button explains why
                let naTip = null;
                function hideNaTip() { if (naTip) { naTip.remove(); naTip = null; } }
                function attachPnrgovNaTips() {
                    document.querySelectorAll('.action-btn.pngov-na').forEach(btn => {
                        btn.addEventListener('mouseenter', function () {
                            hideNaTip();
                            naTip = document.createElement('div');
                            naTip.className = 'pg-na-tip';
                            naTip.innerHTML = '<div class="pg-na-head"><i class="fa-solid fa-circle-info"></i><b>PNRGov not required</b></div><div>PNRGov is only applicable to international flights.</div>';
                            document.body.appendChild(naTip);
                            const r = this.getBoundingClientRect(), w = naTip.offsetWidth, h = naTip.offsetHeight, m = 10;
                            const above = r.top - h - 12 >= m;
                            let left = Math.max(m, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - m));
                            naTip.style.left = left + 'px';
                            naTip.style.top = (above ? r.top - h - 12 : r.bottom + 12) + 'px';
                            naTip.classList.add(above ? 'above' : 'below');
                            naTip.style.setProperty('--arrow-x', Math.max(14, Math.min(w - 14, r.left + r.width / 2 - left)) + 'px');
                            requestAnimationFrame(() => naTip && naTip.classList.add('show'));
                        });
                        btn.addEventListener('mouseleave', hideNaTip);
                    });
                }

    // the route button opens the flight's passenger list in a new tab
                function attachRouteButtons() {
                    document.querySelectorAll('.route-btn').forEach(btn => btn.addEventListener('click', function (e) {
                        e.stopPropagation();
                        window.open('flight-lists.html?paxlist=true&id=' + encodeURIComponent(this.dataset.id), '_blank');
                    }));
                }
                function attachActionButtonListeners() {
                    document.querySelectorAll('.action-btn:not(.disabled)').forEach(button => {
                        button.addEventListener('mouseenter', function(e) {
                            const title = this.getAttribute('title');
                            if (title) showTooltip(this, title);
                        });
                        button.addEventListener('mouseleave', hideTooltip);
                        button.addEventListener('click', function(e) {
                            hideTooltip();
                            const title = this.getAttribute('title');
                            const flightRow = this.closest('tr');
                            const flightNumber = flightRow.querySelector('.flight-number-schedule').textContent;
                            if (this.classList.contains('pngov-na')) return;   // PNRGov is international-only
                            const isLockedButton = this.classList.contains('lock');
                        
                            if (isLockedButton) {
                                const isCurrentlyLocked = this.classList.contains('locked');
                                handleLockClick(flightNumber, flightRow, isCurrentlyLocked);
                                return;
                            }
                        
                            switch(title) {
                                case 'Edit': 
                                    handleEditClick(flightNumber, flightRow); 
                                    break;
                                case 'Delete': 
                                    handleDeleteClick(flightNumber, flightRow); 
                                    break;
                                case 'Transfer Pax':
                                    const route = flightRow.querySelector('.route-schedule').textContent;
                                    const time = flightRow.querySelector('.time-schedule').dataset.lt;
                                    const date = flightRow.querySelector('.day-date').textContent;
                                    const aircraftElem = flightRow.querySelector('.aircraft-model');
                                    const aircraft = aircraftElem ? aircraftElem.textContent : '';
                                    const cabinCell = flightRow.querySelector('.cabin-cell');
                                    const cabinCode = cabinCell.classList[1] ? cabinCell.classList[1].replace('cabin-', '') : 'Y';
                                    const cabinName = cabinCell.textContent.split(' - ')[1] || 'Economy';
                                    const capacity = flightRow.querySelector('td:nth-child(3)').textContent;
                                    const booked = flightRow.querySelector('td:nth-child(4)').textContent;
                                    const ticketed = flightRow.querySelector('td:nth-child(5)').textContent;
                                    const notTicketed = flightRow.querySelector('td:nth-child(6)').textContent;
                                    const voided = flightRow.querySelector('td:nth-child(7)').textContent;
                                    const available = flightRow.querySelector('td:nth-child(8)').textContent;
                                    const loadFactor = flightRow.querySelector('td:nth-child(9)').textContent;
                                    handleTransferPaxClick(flightNumber, route, time, date, aircraft, capacity, booked, ticketed, notTicketed, voided, available, loadFactor, cabinCode, cabinName);
                                    break;
                                case 'PNRGov': {
                                    const pgRoute = flightRow.querySelector('.route-schedule')?.textContent || '';
                                    const pgTime = flightRow.querySelector('.time-schedule')?.dataset.lt || '';
                                    const pgDate = flightRow.querySelector('.day-date')?.textContent || '';
                                    const pgAc = flightRow.querySelector('.aircraft-model')?.textContent || '';
                                    const pgCap = flightRow.querySelector('td:nth-child(3)')?.textContent || '';
                                    const pgBooked = flightRow.querySelector('td:nth-child(4)')?.textContent || '';
                                    handlePNRGovClick(flightNumber, pgRoute, pgTime, pgDate, pgAc, pgCap, pgBooked);
                                    break;
                                }
                                case 'RBD Offer': {
                                    const rbdRoute = flightRow.querySelector('.route-schedule')?.textContent || '';
                                    const rbdDate = flightRow.querySelector('.day-date')?.textContent || '';
                                    handleRBDOfferClick(flightNumber, rbdRoute, rbdDate);
                                    break;
                                }
                                case 'Booking in Progress': handleBookingProgressClick(flightNumber); break;
                            }
                        });
                    });
                
                    attachPnrgovNaTips();
                    attachRouteButtons();
                }

                function updatePaginationInfo() {
                    const totalItems = filteredFlightData.length;
                    const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
                    currentPage = Math.min(Math.max(1, currentPage), totalPages);
                    const startIndex = totalItems ? (currentPage - 1) * itemsPerPage + 1 : 0;
                    const endIndex = Math.min(currentPage * itemsPerPage, totalItems);
                    paginationInfo.textContent = `Showing ${startIndex} to ${endIndex} of ${totalItems} flights`;

                    prevPageBtn.disabled = currentPage <= 1;
                    nextPageBtn.disabled = currentPage >= totalPages;
                    firstPageBtn.disabled = currentPage <= 1;
                    lastPageBtn.disabled = currentPage >= totalPages;

                    pageInput.value = currentPage;
                    pageInput.max = totalPages;
                }

                function updatePageNumbers() {
                    pageNumbers.innerHTML = '';
                    const totalItems = filteredFlightData.length;
                    const totalPages = Math.ceil(totalItems / itemsPerPage);
                
                    if (totalPages <= 1) return;

                    function addPageNumber(page) {
                        const pageElement = document.createElement('span');
                        pageElement.className = 'page-number';
                        if (page === currentPage) pageElement.classList.add('active');
                        pageElement.textContent = page;
                        pageElement.addEventListener('click', function() {
                            if (page !== currentPage) {
                                currentPage = page;
                                initializeTable();
                            }
                        });
                        pageNumbers.appendChild(pageElement);
                    }

                    addPageNumber(1);

                    if (totalPages > 1) {
                        if (currentPage > 3) {
                            const ellipsis = document.createElement('span');
                            ellipsis.className = 'page-number';
                            ellipsis.textContent = '...';
                            ellipsis.style.cursor = 'default';
                            pageNumbers.appendChild(ellipsis);
                        }

                        let startPage = Math.max(2, currentPage - 1);
                        let endPage = Math.min(totalPages - 1, currentPage + 1);
                    
                        if (currentPage === 1) {
                            startPage = 2;
                            endPage = Math.min(3, totalPages - 1);
                        } else if (currentPage === totalPages) {
                            startPage = Math.max(2, totalPages - 2);
                            endPage = totalPages - 1;
                        }

                        for (let i = startPage; i <= endPage; i++) {
                            if (i > 1 && i < totalPages) addPageNumber(i);
                        }

                        if (currentPage < totalPages - 2) {
                            const ellipsis = document.createElement('span');
                            ellipsis.className = 'page-number';
                            ellipsis.textContent = '...';
                            ellipsis.style.cursor = 'default';
                            pageNumbers.appendChild(ellipsis);
                        }

                        addPageNumber(totalPages);
                    }
                }

                function initializeTable() {
                    renderTable(currentPage);
                    updatePaginationInfo();
                    updatePageNumbers();
                }

                initializeTable();

                sidebarToggle.addEventListener('click', function(e) {
                    e.preventDefault();
                    e.stopPropagation();
                    sidebar.classList.toggle('collapsed');
                    const icon = this.querySelector('i');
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

                adminButton.addEventListener('click', function() {
                    window.location.href = '../PSS Admin Module/homepage.html';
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

                moduleButtons.forEach(button => {
                    if (button === adminButton) return;
                    button.addEventListener('click', function() {
                        moduleButtons.forEach(btn => btn.classList.remove('active'));
                        this.classList.add('active');
                        console.log(`Switching to ${this.textContent.trim()} module`);
                    });
                });

                document.querySelectorAll('.feature-link').forEach(link => {
                    const linkHref = link.getAttribute('href');
                    if (linkHref && linkHref.includes(window.location.pathname.split('/').pop())) {
                        link.classList.add('active');
                    }
                });

                function initAircraftTypeDropdown() {
                    const dropdown = document.getElementById('aircraft-type-dropdown');
                    const optionsContainer = document.getElementById('aircraft-type-options');
                    let selectedAircraftTypes = [];
                
                    aircraftTypes.forEach(aircraft => {
                        const option = document.createElement('div');
                        option.className = 'multi-select-option';
                        option.innerHTML = `<div class="multi-select-option-content"><input type="checkbox" id="aircraft-${aircraft.code}" value="${aircraft.code}"><label for="aircraft-${aircraft.code}">${aircraft.code} - ${aircraft.name}</label></div><i class="fas fa-check check-icon" style="display: none;"></i>`;
                        optionsContainer.appendChild(option);
                    
                        option.querySelector('input[type="checkbox"]').addEventListener('change', function() {
                            if (this.checked) {
                                selectedAircraftTypes.push(aircraft);
                                option.querySelector('.check-icon').style.display = 'inline';
                            } else {
                                selectedAircraftTypes = selectedAircraftTypes.filter(item => item.code !== aircraft.code);
                                option.querySelector('.check-icon').style.display = 'none';
                            }
                            updateSelectedDisplay();
                        });
                    });
                
                    const selectAllOption = document.createElement('div');
                    selectAllOption.className = 'multi-select-option select-all-option';
                    selectAllOption.innerHTML = `<div class="multi-select-option-content"><input type="checkbox" id="select-all-aircraft"><label for="select-all-aircraft">Select All</label></div>`;
                    optionsContainer.insertBefore(selectAllOption, optionsContainer.firstChild);
                
                    selectAllOption.querySelector('input[type="checkbox"]').addEventListener('change', function() {
                        const checkboxes = optionsContainer.querySelectorAll('input[type="checkbox"]:not(#select-all-aircraft)');
                        const checkIcons = optionsContainer.querySelectorAll('.check-icon');
                        if (this.checked) {
                            checkboxes.forEach(cb => cb.checked = true);
                            checkIcons.forEach(icon => icon.style.display = 'inline');
                            selectedAircraftTypes = [...aircraftTypes];
                        } else {
                            checkboxes.forEach(cb => cb.checked = false);
                            checkIcons.forEach(icon => icon.style.display = 'none');
                            selectedAircraftTypes = [];
                        }
                        updateSelectedDisplay();
                    });
                
                    dropdown.addEventListener('click', function(e) {
                        e.stopPropagation();
                        optionsContainer.classList.toggle('show');
                        this.querySelector('i').classList.toggle('fa-chevron-down');
                        this.querySelector('i').classList.toggle('fa-chevron-up');
                    });
                
                    document.addEventListener('click', function(e) {
                        if (!optionsContainer.contains(e.target) && !dropdown.contains(e.target)) {
                            optionsContainer.classList.remove('show');
                            dropdown.querySelector('i').classList.remove('fa-chevron-up');
                            dropdown.querySelector('i').classList.add('fa-chevron-down');
                        }
                    });
                
                    function updateSelectedDisplay() {
                        if (selectedAircraftTypes.length === 0) {
                            dropdown.querySelector('span').textContent = 'Select Aircraft Types';
                        } else if (selectedAircraftTypes.length === aircraftTypes.length) {
                            dropdown.querySelector('span').textContent = 'All Aircraft Types';
                        } else {
                            dropdown.querySelector('span').textContent = `${selectedAircraftTypes.length} Selected`;
                        }
                    
                        const selectAllCheckbox = selectAllOption.querySelector('input[type="checkbox"]');
                        if (selectedAircraftTypes.length === aircraftTypes.length) {
                            selectAllCheckbox.checked = true;
                            selectAllCheckbox.indeterminate = false;
                        } else if (selectedAircraftTypes.length > 0) {
                            selectAllCheckbox.checked = false;
                            selectAllCheckbox.indeterminate = true;
                        } else {
                            selectAllCheckbox.checked = false;
                            selectAllCheckbox.indeterminate = false;
                        }
                    }
                
                    updateSelectedDisplay();
                }

                function initDayButtons() {
                    document.querySelectorAll('.day-button').forEach(button => {
                        button.addEventListener('click', function() {
                            this.classList.toggle('active');
                            this.setAttribute('aria-pressed', this.classList.contains('active'));
                            performSearch();
                        });
                    });
                }

                initAircraftTypeDropdown();
                initDayButtons();

                const monthMap = { JAN: '01', FEB: '02', MAR: '03', APR: '04', MAY: '05', JUN: '06', JUL: '07', AUG: '08', SEP: '09', OCT: '10', NOV: '11', DEC: '12' };
                // "09DEC25" -> "2025-12-09" (ISO strings compare correctly as text, and avoid UTC/local date shifts)
                function flightIsoDate(f) {
                    const s = f.dayDate || '';
                    return '20' + s.substring(5, 7) + '-' + (monthMap[s.substring(2, 5)] || '01') + '-' + s.substring(0, 2);
                }
                function aircraftCode(model) {
                    return /ATR/.test(model) ? 'AT7' : /MAX/.test(model) ? '7M8' : /737/.test(model) ? '738' : /A330/.test(model) ? '333' : '';
                }
                function reverseRoute(route) { return route.split(' → ').reverse().join(' → '); }
                function lfValue(f) { return typeof f.loadFactorValue === 'number' ? f.loadFactorValue : parseInt(f.loadFactor, 10) || 0; }
                const $v = id => document.getElementById(id).value.trim();
                const $c = id => document.getElementById(id).checked;

                // Advanced search function
                function performSearch() {
                    const airlineCode = $v('airline-code').toUpperCase();
                    const flightNumber = $v('flight-number-code');
                    const aircraftReg = $v('aircraft-registration');
                    const departureAirport = $v('departure-airport');
                    const arrivalAirport = $v('arrival-airport');
                    const connectingAirport = $v('connecting-airport');
                    let flightFrom = $v('flight-from');
                    let flightTo = $v('flight-to');
                    if (flightFrom && flightTo && flightFrom > flightTo) {   // keep the range valid
                        [flightFrom, flightTo] = [flightTo, flightFrom];
                        document.getElementById('flight-from').value = flightFrom;
                        document.getElementById('flight-to').value = flightTo;
                    }
                    const lfFromRaw = $v('load-factor-from'), lfToRaw = $v('load-factor-to');
                    let loadFactorFrom = lfFromRaw === '' ? null : Math.min(100, parseInt(lfFromRaw, 10) || 0);
                    let loadFactorTo = lfToRaw === '' ? null : Math.min(100, parseInt(lfToRaw, 10) || 0);
                    if (loadFactorFrom !== null && loadFactorTo !== null && loadFactorFrom > loadFactorTo) {
                        [loadFactorFrom, loadFactorTo] = [loadFactorTo, loadFactorFrom];
                        document.getElementById('load-factor-from').value = loadFactorFrom;
                        document.getElementById('load-factor-to').value = loadFactorTo;
                    }

                    const dayMap = { Mo: 'Mon', Tu: 'Tue', We: 'Wed', Th: 'Thu', Fr: 'Fri', Sa: 'Sat', Su: 'Sun' };
                    const selectedDays = Array.from(document.querySelectorAll('.day-button.active')).map(b => dayMap[b.getAttribute('data-day')]);

                    const onlyFlightsAvailable = $c('only-flights-available');
                    const showOverbooked = $c('show-overbooked-flight');
                    const includeLocked = $c('include-locked-flights');
                    const pendingReservations = $c('pending-reservations');
                    const oppositeLegs = $c('display-opposite-legs');

                    const selectedAircraftCodes = Array.from(document.querySelectorAll('#aircraft-type-options input[type="checkbox"]:not(#select-all-aircraft):checked')).map(cb => cb.value);

                    const matches = flight => {
                        if (airlineCode && !flight.flight.startsWith(airlineCode)) return false;
                        if (flightNumber && !flight.flight.substring(2).includes(flightNumber)) return false;
                        if (aircraftReg && flight.aircraftReg !== aircraftReg) return false;
                        if (selectedAircraftCodes.length && !selectedAircraftCodes.includes(aircraftCode(flight.aircraftModel))) return false;
                        if (departureAirport && flight.departure !== departureAirport) return false;
                        if (arrivalAirport && flight.arrival !== arrivalAirport) return false;
                        if (connectingAirport && !flight.route.split(' → ').includes(connectingAirport)) return false;
                        const iso = flightIsoDate(flight);
                        if (flightFrom && iso < flightFrom) return false;
                        if (flightTo && iso > flightTo) return false;
                        const lf = lfValue(flight);
                        if (loadFactorFrom !== null && lf < loadFactorFrom) return false;
                        if (loadFactorTo !== null && lf > loadFactorTo) return false;
                        if (selectedDays.length && !selectedDays.includes(flight.day.split(' ')[0])) return false;
                        if (onlyFlightsAvailable && (flight.available <= 0 || !flight.salesOpen)) return false;
                        if (showOverbooked && flight.available >= 0) return false;
                        if (!includeLocked && flight.locked) return false;
                        if (pendingReservations && flight.notTicketed <= 0) return false;
                        return true;
                    };

                    let result = flightData.filter(matches);
                    if (oppositeLegs) {   // also list the return leg of every flight that matched
                        const routes = new Set(result.map(f => reverseRoute(f.route)));
                        flightData.forEach(f => { if (routes.has(f.route) && !result.includes(f) && (includeLocked || !f.locked)) result.push(f); });
                        result.sort((a, b) => a.id - b.id);
                    }
                    filteredFlightData = result;
                    currentPage = 1;
                    initializeTable();
                }

                let searchTimer = null;
                function debouncedSearch() { clearTimeout(searchTimer); searchTimer = setTimeout(performSearch, 250); }

                searchButton.addEventListener('click', performSearch);

                // Display options: LT / GMT are exclusive (one is always on), revenue adds a line to each flight
                const gmtBox = document.getElementById('display-gmt'), ltBox = document.getElementById('display-lt'), revenueBox = document.getElementById('flight-revenue');
                gmtBox.addEventListener('change', function() { ltBox.checked = !this.checked; renderTable(currentPage); });
                ltBox.addEventListener('change', function() { gmtBox.checked = !this.checked; renderTable(currentPage); });
                revenueBox.addEventListener('change', function() { renderTable(currentPage); });
                document.getElementById('display-opposite-legs').addEventListener('change', performSearch);

                resetBtn.addEventListener('click', function() {
                    document.getElementById('airline-code').value = 'BS';
                    document.getElementById('flight-number-code').value = '';
                    const selAll = document.getElementById('select-all-aircraft');
                    selAll.checked = false;
                    selAll.dispatchEvent(new Event('change'));   // clears the multi-select state and label
                    ['aircraft-registration', 'departure-airport', 'connecting-airport', 'arrival-airport', 'flight-from', 'flight-to', 'load-factor-from', 'load-factor-to']
                        .forEach(id => { document.getElementById(id).value = ''; });
                    gmtBox.checked = false;
                    ltBox.checked = true;
                    revenueBox.checked = false;
                    document.getElementById('display-opposite-legs').checked = false;
                    document.querySelectorAll('.day-button').forEach(button => { button.classList.remove('active'); button.setAttribute('aria-pressed', 'false'); });
                    ['only-flights-available', 'show-overbooked-flight', 'include-locked-flights', 'pending-reservations'].forEach(id => { document.getElementById(id).checked = false; });
                    performSearch();
                });

                // Filters apply as soon as they change
                ['only-flights-available', 'show-overbooked-flight', 'include-locked-flights', 'pending-reservations'].forEach(id => {
                    document.getElementById(id).addEventListener('change', performSearch);
                });
                ['airline-code', 'flight-number-code', 'load-factor-from', 'load-factor-to'].forEach(id => {
                    document.getElementById(id).addEventListener('input', debouncedSearch);
                    document.getElementById(id).addEventListener('keydown', e => { if (e.key === 'Enter') performSearch(); });
                });
                ['aircraft-registration', 'departure-airport', 'arrival-airport', 'connecting-airport', 'flight-from', 'flight-to'].forEach(id => {
                    document.getElementById(id).addEventListener('change', performSearch);
                });
                document.getElementById('aircraft-type-options').addEventListener('change', performSearch);


                searchFilterBtn.addEventListener('click', function() {
                    searchFilterContainer.classList.toggle('expanded');
                    this.classList.toggle('active');
                    this.innerHTML = searchFilterContainer.classList.contains('expanded') ? '<i class="fa-solid fa-times"></i> Hide Filter' : '<i class="fa-solid fa-filter"></i> Search by Filter';
                });

                prevPageBtn.addEventListener('click', function() {
                    if (!this.disabled) { currentPage--; initializeTable(); }
                });

                nextPageBtn.addEventListener('click', function() {
                    if (!this.disabled) { currentPage++; initializeTable(); }
                });

                firstPageBtn.addEventListener('click', function() {
                    if (!this.disabled) { currentPage = 1; initializeTable(); }
                });

                lastPageBtn.addEventListener('click', function() {
                    if (!this.disabled) { 
                        const totalPages = Math.ceil(filteredFlightData.length / itemsPerPage);
                        currentPage = totalPages; 
                        initializeTable(); 
                    }
                });

                pageInput.addEventListener('change', function() {
                    let page = parseInt(this.value);
                    const totalPages = Math.ceil(filteredFlightData.length / itemsPerPage);
                    if (isNaN(page) || page < 1) page = 1;
                    else if (page > totalPages) page = totalPages;
                    currentPage = page;
                    this.value = page;
                    initializeTable();
                });

                modalClose.addEventListener('click', function() {
                    statusChangeModal.classList.remove('active');
                    if (currentToggleToChange) currentToggleToChange.checked = !currentToggleToChange.checked;
                });

                modalCancel.addEventListener('click', function() {
                    statusChangeModal.classList.remove('active');
                    if (currentToggleToChange) currentToggleToChange.checked = !currentToggleToChange.checked;
                });

                modalConfirm.addEventListener('click', function() {
                    if (currentToggleToChange) {
                        const newState = currentToggleToChange.checked;
                        currentToggleToChange.title = newState ? 'Open' : 'Close';
                        const f = flightData.find(x => x.id === Number(String(currentFlightToChange).split('-').pop()));
                        if (f) { f.salesOpen = newState; saveFlights(); }
                        statusChangeModal.classList.remove('active');
                        currentFlightToChange = null;
                        currentToggleToChange = null;
                    }
                });

                deleteModalClose.addEventListener('click', () => deleteModal.classList.remove('active'));
                deleteModalCancel.addEventListener('click', () => deleteModal.classList.remove('active'));

                function saveFlights() { try { localStorage.setItem('flightData', JSON.stringify(flightData)); } catch (e) {} }

                deleteModalConfirm.addEventListener('click', function() {
                    if (flightToDelete && deleteRowToRemove) {
                        const id = Number(deleteRowToRemove.dataset.id);
                        filteredFlightData = filteredFlightData.filter(f => f.id !== id);
                        deleteModal.classList.remove('active');
                        alert(`Flight ${flightToDelete} has been deleted successfully.`);
                        flightToDelete = null;
                        deleteRowToRemove = null;
                        currentPage = Math.min(currentPage, Math.max(1, Math.ceil(filteredFlightData.length / itemsPerPage)));
                        initializeTable();
                    }
                });

                lockModalClose.addEventListener('click', () => lockModal.classList.remove('active'));
                lockModalCancel.addEventListener('click', () => lockModal.classList.remove('active'));

                lockModalConfirm.addEventListener('click', function() {
                    if (flightToLock && lockRowToUpdate && lockAction) {
                        const flight = flightData.find(f => f.id === Number(lockRowToUpdate.dataset.id));
                        if (flight) {
                            flight.locked = (lockAction === 'lock');
                            saveFlights();
                            alert(`Flight ${flightToLock} has been ${flight.locked ? 'locked. All actions are now disabled.' : 'unlocked. All actions are now enabled.'}`);
                        }
                        lockModal.classList.remove('active');
                        flightToLock = null;
                        lockRowToUpdate = null;
                        lockAction = null;
                        renderTable(currentPage);   // redraws the row with fresh listeners
                    }
                });

                document.getElementById('airline-code').addEventListener('input', function() {
                    this.value = this.value.toUpperCase().replace(/[^A-Z0-9]/g, '').substring(0, 2);
                });

                document.getElementById('flight-number-code').addEventListener('input', function() {
                    this.value = this.value.replace(/[^0-9]/g, '').substring(0, 4);
                });

                ['load-factor-from', 'load-factor-to'].forEach(id => {
                    document.getElementById(id).addEventListener('input', function() {
                        let digits = this.value.replace(/[^0-9]/g, '').substring(0, 3);
                        if (digits !== '' && parseInt(digits, 10) > 100) digits = '100';
                        this.value = digits;   // stays empty when cleared, so the filter can be turned off
                    });
                });

                performSearch();   // initial list follows the same rules as the filters (e.g. locked flights hidden unless included)

                setTimeout(() => {
                    if (flightTableBody.innerHTML.trim() === '') initializeTable();
                }, 100);
            });

            window.addEventListener('load', function() {
                const flightTableBody = document.getElementById('flightTableBody');
                if (flightTableBody && flightTableBody.innerHTML.trim() === '') {
                    console.log('Table empty on window load');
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
    ;

        (function () {
            if (new URLSearchParams(location.search).get('pnrgov') !== 'true') return;   /* only the PNRGov tab shows this view */
            document.getElementById('pnrgovView').style.display = 'block';
            document.body.style.overflow = 'hidden';
        })();

    (function () { if (new URLSearchParams(location.search).get('pnrgov') !== 'true') return;
        // ----- flight context (sent from the Flight List page) -----
        const q = new URLSearchParams(location.search);
        const flight = q.get('flight') || 'BS326';
        const route = q.get('route') || 'CAN → DAC';
        const timeRaw = q.get('time') || '05:00 → 09:30 LT';
        const dateRaw = q.get('date') || '';

        const MON = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
        const pad = n => String(n).padStart(2, '0');
        // date like "Mon 09DEC25" -> dd, month index, yyyy ; falls back to today
        const dm = /(\d{1,2})\s*([A-Za-z]{3})\s*(\d{2,4})?/.exec(dateRaw);
        const now = new Date();
        const day = dm ? +dm[1] : now.getDate();
        const mon = dm ? Math.max(0, MON.indexOf(dm[2].toUpperCase())) : now.getMonth();
        const year = dm && dm[3] ? (dm[3].length === 2 ? 2000 + +dm[3] : +dm[3]) : now.getFullYear();
        const depTime = ((timeRaw.match(/\d{1,2}:\d{2}/) || ['05:00'])[0]).padStart(5, '0') + ':00';
        const depStr = pad(day) + '/' + pad(mon + 1) + '/' + year + ' ' + depTime;
        const titleDate = pad(day) + MON[mon].charAt(0) + MON[mon].slice(1).toLowerCase();

        // ----- airport -> country, and the PNRGOV (APIS) messages required per country -----
        const COUNTRY = { DAC:'BD', CGP:'BD', CXB:'BD', JSR:'BD', RJH:'BD', SPD:'BD', ZYL:'BD', BZL:'BD', IRD:'BD', CCU:'IN', MAA:'IN', DEL:'IN', KTM:'NP', KUL:'MY', SIN:'SG', BKK:'TH', DXB:'AE', MCT:'OM', JED:'SA', MED:'SA', RUH:'SA', DOH:'QA', CAN:'CN', HKG:'HK', LHR:'GB', CMB:'LK' };
        const NAME = { BD:'Bangladesh', IN:'India', NP:'Nepal', MY:'Malaysia', SG:'Singapore', TH:'Thailand', AE:'UAE', OM:'Oman', SA:'Saudi Arabia', QA:'Qatar', CN:'China', HK:'Hong Kong', GB:'United Kingdom', LK:'Sri Lanka' };
        const RULES = { CN:['72.1','24.1','2.1','1.1'], MY:['72.1','24.1','4.1'], SA:['72.1','24.1','2.1'], IN:['24.1','4.1'], TH:['24.1','4.1'], OM:['24.1','4.1'] };
        const DEFAULT_RULE = ['24.1', '2.1'];

        // ----- build one row per leg x message type -----
        const stops = route.split(/\s*(?:→|->|-)\s*/).filter(Boolean);
        const legs = [];
        for (let i = 0; i + 1 < stops.length; i++) legs.push([stops[i], stops[i + 1]]);
        const items = [];
        legs.forEach(function (leg) {
            const a = COUNTRY[leg[0]] || 'BD', b = COUNTRY[leg[1]] || 'BD';
            const cc = b !== 'BD' ? b : (a !== 'BD' ? a : 'BD');          // the foreign end decides the rules
            (RULES[cc] || DEFAULT_RULE).forEach(function (h) {
                items.push({ id: flight + '|' + leg.join('-') + '|' + cc + '|' + h, type: 'APIS ' + NAME[cc] + ' H-' + h, cc: cc, country: NAME[cc], pair: leg, dep: depStr });
            });
        });

            // ----- header -----
        document.title = 'PNRGov ' + flight.replace(/^([A-Z]{2})/, '$1 ') + ' | US-Bangla Inventory';
        document.getElementById('pgPageTitle').textContent = 'PNRGov ' + flight.replace(/^([A-Z]{2})/, '$1 ') + ' ' + titleDate;
        document.getElementById('pgChips').innerHTML =
            '<span class="pg-chip"><i class="fa-solid fa-plane"></i><b>' + flight + '</b></span>' +
            '<span class="pg-chip"><i class="fa-solid fa-route"></i>' + stops.join(' → ') + '</span>' +
            '<span class="pg-chip"><i class="fa-regular fa-clock"></i>Departure <b>' + depStr + '</b> LT</span>';

        // country filter options (from the rows)
        const cf = document.getElementById('pgCountryFilter');
        Array.from(new Set(items.map(i => i.country))).forEach(c => { const o = document.createElement('option'); o.value = c; o.textContent = c; cf.appendChild(o); });

        const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        let visible = [];
        function render() {
            const text = document.getElementById('pgSearchBox').value.trim().toLowerCase(), cty = cf.value;
            visible = items.filter(i => (!cty || i.country === cty) && (!text || (i.type + ' ' + i.country + ' ' + i.pair.join(' ')).toLowerCase().includes(text)));
            document.getElementById('pgRows').innerHTML = visible.map(function (i, n) {
                return '<tr style="animation-delay:' + Math.min(n, 10) * 0.03 + 's">' +
                    '<td class="pg-type-cell"><span class="pg-apis"><span class="pg-dot"></span>' + esc(i.type) + '</span></td>' +
                    '<td><span class="pg-country">' + i.cc + '</span></td>' +
                    '<td class="pg-pair">' + i.pair[0] + ' <i class="fa-solid fa-arrow-right"></i> ' + i.pair[1] + '<span class="pg-leg">(Leg)</span></td>' +
                    '<td class="pg-dep">' + i.dep + '</td>' +
                    '<td class="pg-act"><button class="pg-btn pg-btn-send" data-id="' + esc(i.id) + '"><i class="fa-solid fa-paper-plane"></i> Send PNRGOV</button></td></tr>';
            }).join('');
            document.getElementById('pgEmpty').style.display = visible.length ? 'none' : 'block';
            document.getElementById('pgCountText').innerHTML = 'Showing <b>' + visible.length + '</b> of <b>' + items.length + '</b>';
        }

        const pad2 = pad;

        // ===== Send PNRGOV  ->  result page (error message + EDIFACT message) =====
        const listPage = document.getElementById('pgListPage'), resultPage = document.getElementById('pgResult');
        const ddmmyy = pad(day) + pad(mon + 1) + String(year).slice(-2);
        const yymmdd = String(year).slice(-2) + pad(mon + 1) + pad(day);
        const hm = (timeRaw.match(/(\d{1,2}):(\d{2})[^\d]+(\d{1,2}):(\d{2})/) || ['', '05', '00', '07', '10']);
        const DHM = pad(hm[1]) + hm[2], AHM = pad(hm[3]) + hm[4];
        const flightDigits = flight.replace(/\D/g, '');
        const flightLabel = flight.replace(/^([A-Z]{2})/, '$1 ');
        const departUS = new Date(year, mon, day, +hm[1], +hm[2], 0).toLocaleString('en-US');

        const ERROR_TEXT = "An unexpected error has occured during service creation. Note: There are 1 InnerExceptions in the IMultiException.Exceptions property. See them for more details. [ServiceDescriptor] Type = 'EDIFACT.BLL.ITypeAMessageSender', Key = 'idem', Scope = 'Module'. [TTI.Library.Services.Configuration.Runtime.RuntimeServiceConfiguration] ServiceKey=TTI.GDS.Messaging.TypeAMessaging.TypeAMessagingServer ServiceSinks= AbstractFactoryAssemblyName=TypeAMessaging AbstractFactoryClassName=TTI.GDS.Messaging.TypeAMessaging.TypeAMessagingServer IsDistributed=False RemotingMethod=None IsDistributedInContainer=True CompressionMode=GZip ModuleName=TypeAMessaging Url=(null) SharedType=(null) RootAbstractFactoryOnly=False Scope=Module Dependency=(null) TTIInjectionBehaviorType=(null) Aspects=";
        const ERROR_FACTS = [
            ['Service type', 'EDIFACT.BLL.ITypeAMessageSender'], ['Key', 'idem'], ['Scope', 'Module'],
            ['Service key', 'TTI.GDS.Messaging.TypeAMessaging.TypeAMessagingServer'], ['Factory class', 'TTI.GDS.Messaging.TypeAMessaging.TypeAMessagingServer'],
            ['Factory assembly', 'TypeAMessaging'], ['Module', 'TypeAMessaging'], ['Compression', 'GZip'], ['Distributed', 'No (in container)'], ['Inner exceptions', '1']
        ];

        // ---- EDIFACT PNRGOV message built from the Flight List row (flight, route, date/time, aircraft, capacity, booked pax) ----
        const acText = q.get('aircraft') || '', acCap = parseInt(q.get('capacity'), 10) || 0, acBooked = parseInt(q.get('booked'), 10) || 24;
        const acCode = /A330/i.test(acText) ? '333' : /MAX/i.test(acText) ? '7M8' : /737/.test(acText) ? '738' : /ATR/i.test(acText) ? 'AT7' : '738';
        const depMinusMin = (+hm[1]) * 60 + (+hm[2]) - 180, apdHM = pad(Math.floor(((depMinusMin % 1440) + 1440) % 1440 / 60)) + pad(((depMinusMin % 60) + 60) % 60);

        function seededRng(seed) { let a = 0; for (let i = 0; i < seed.length; i++) a = (a * 31 + seed.charCodeAt(i)) >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
        const NAMEPOOL = {
            CN: { sur: ['WANG','ZHANG','LI','LIU','CHEN','YANG','HUANG','ZHAO','WU','ZHOU','XU','SUN','MA','HU','GUO','HAN','ZENG','YUAN'], giv: ['JUNQIN','BOQI','CHUNWEI','XUEDONG','HEBO','HUANTONG','HUILIN','DIAN','MING','LEI','FANG','JING','TAO','NA'], doc: 'E', nat: 'CN' },
            IN: { sur: ['SHARMA','KUMAR','SINGH','PATEL','GUPTA','REDDY','NAIR','BABU','MEHTA','DAS','ROY'], giv: ['RAJESH','ANITA','SHANKAR','SUNIL','PRIYA','AMIT','KAVITA','VIKRAM','MEENA'], doc: 'Z', nat: 'IN' },
            BD: { sur: ['RAHMAN','HOSSAIN','AHMED','KHAN','ISLAM','UDDIN','CHOWDHURY','SIDDIQUE','MIA','BEGUM','AKTER'], giv: ['ABDUL','RAFIQ','FATEMA','NUSRAT','KARIM','SAJIB','TANVIR','SHARMIN','MOHAMMAD','RUMANA'], doc: 'A', nat: 'BD' }
        };
        const AGENCIES = [
            { org: '1B:SIN+32304101:SIN:11777591+SIN', phone: '006562929202', addr: 'NO 1 COMMONWEALTH LANE 06 28 ONE :SINGAPORE::SINGAPORE', name: 'SGTRAVELMEDIAPTELTD', mail: 'INFO@TRAVELMEDIA.COM.SG' },
            { org: '1B:SIN+20300394:SIN:11702170+SIN', phone: '0362866000', addr: 'NO1 BLOCK A MENARA KIP:KOTA KINABALU::MALAYSIA::JALAN SERI', name: 'MYHOLIDAYTOURSTRAVELSDNBHD', mail: 'SUPPLYCHAIN@HOLIDAYTOURS.COM.MY' },
            { org: 'BS:DAC+:DAC:10164486+DAC', phone: '008801329702744', addr: 'ALAM BHABAN 1ST FLOOR PLOT NO 51 :D::BANGLADESH', name: 'TAKEOFFTRAVELS', mail: 'SALES@TAKEOFFBD.COM' },
            { org: 'BS:CAN+:CAN:11166568+CAN', phone: '008618188806906', addr: 'GUANGZHOUDADAONAN 448 GUANGZHOU/GU:::CHINA', name: 'CNGZOUTUBUSINESSSERVICESLTD', mail: '593525709@QQ.COM' },
            { org: '1B:SIN+32308290:SIN:12129936+SIN', phone: '006565729544', addr: '133 NEW BRIDGE ROAD 22 03 CHINATOW:SIN::SINGAPORE', name: 'SGNEWSHANTRAVELSERVICEPTELTD', mail: 'ANDREW.GAN@NEWSHAN.COM' }
        ];
        const MONS = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];

        function buildMessage(item) {
            const rnd = seededRng(flight + ddmmyy + item.id), ri = n => Math.floor(rnd() * n), pick = a => a[ri(a.length)];
            const nums = n => { let s = ''; for (let i = 0; i < n; i++) s += ri(10); return s; };
            const alnum = n => { const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ', D = '23456789', c = L + D; let s = ''; for (let i = 0; i < n; i++) s += c[ri(c.length)]; if (n >= 2) { const a = s.split(''); if (!/\d/.test(s)) a[1 + ri(n - 1)] = D[ri(D.length)]; if (!/[A-Z]/.test(s)) a[0] = L[ri(L.length)]; s = a.join(''); } return s; };
            const money = v => v.toFixed(2);
            const dep = item.pair[0], arr = item.pair[1], cc = item.cc, domestic = (COUNTRY[dep] || 'BD') === 'BD' && (COUNTRY[arr] || 'BD') === 'BD';
            const ref = '0010711447442';
            const L = [];
            L.push("UNB+IATA:1+BS+" + cc + "ADAPIS+" + yymmdd + ":0711+" + ref + "B'", "UNG+PNRGOV+BS+" + cc + "ADAPIS+" + yymmdd + ":0711+" + ref + "G+IA+12:1'");
            const unhAt = L.length;
            L.push("UNH+" + ref + "H+PNRGOV:12:1:IA'", "MSG+:22'", "ORG+BS:" + dep + "'", "TVL+" + ddmmyy + ":" + DHM + ":" + ddmmyy + ":" + AHM + ":0+" + dep + "+" + arr + "+BS+" + flightDigits + "'", "EQN+" + (acCap || 75) + "'");
            const classes = ['K', 'Q', 'E', 'T', 'Y', 'M'];
            const foreign = NAMEPOOL[cc] ? cc : 'BD';
            let remaining = Math.max(1, Math.min(acBooked, 90)), rec = 0;
            while (remaining > 0) {
                rec++;
                const npax = (rec % 4 === 0 && remaining > 1) ? 2 : 1; remaining -= npax;
                const ag = pick(AGENCIES), cls = pick(classes);
                const created = new Date(year, mon, day - (3 + ri(200)), ri(24), ri(60));
                const cs = pad(created.getDate()) + pad(created.getMonth() + 1) + String(created.getFullYear()).slice(-2), ct = pad(created.getHours()) + pad(created.getMinutes());
                L.push("SRC'".slice(0, 3) + "'", "RCI+BS:" + alnum(6) + ":1:" + cs + ":" + ct + (rnd() < .7 ? "+1B:" + alnum(6) : "") + "'", "DAT+700:" + cs + ":" + ct + "+710:" + cs + ":" + ct + "'", "ORG+" + ag.org + "'", "ADD++5:::::::" + ag.phone.replace(/^00/, '') + "'", "ADD++700:" + ag.addr + "'");
                for (let p = 0; p < npax; p++) {
                    const pool = NAMEPOOL[rnd() < .75 ? foreign : 'BD'], sur = pick(pool.sur), giv = pick(pool.giv) + (rnd() < .5 ? 'MR' : 'MS'), male = /MR$/.test(giv);
                    const by = 60 + ri(46), dob = pad(1 + ri(28)) + MONS[ri(12)] + pad(by % 100), exp = pad(1 + ri(28)) + MONS[ri(12)] + String(27 + ri(10));
                    const base = domestic ? 2500 + rnd() * 4500 : 15000 + rnd() * 35000, total = base * 1.24, fees = base * .06;
                    L.push("TIF+" + sur + "+" + giv + ":A:" + (22900000 + ri(2400000)) + "'", "IFT+4:39+" + ag.name + "'", "IFT+4:61+" + ag.mail + "'", "IFT+4:3+" + ag.phone.replace(/^00/, '') + "'", "IFT+4:5+" + (pool.nat === 'CN' ? '86' : pool.nat === 'IN' ? '91' : '880') + nums(10) + "'",
                        "SSR+DOCS:HK:1:BS:::::/P/" + pool.nat + "/" + pool.doc + (pool.nat === 'CN' ? 'M' : '') + nums(7) + "/" + pool.nat + "/" + dob + "/" + (male ? 'M' : 'F') + "/" + exp + "/" + sur + "/" + giv + "'",
                        "TKT+779" + nums(10) + ":T'", "MON+B:" + money(base) + ":BDT+T:" + money(total) + ":BDT+F:" + money(fees) + ":BDT'", "DAT+710:" + cs + "'", "FOP+MS:3:" + money(total) + ":BS'");
                }
                L.push("TVL+" + ddmmyy + ":" + DHM + ":" + ddmmyy + ":" + AHM + ":0+" + dep + "+" + arr + "+BS+" + flightDigits + ":" + cls + "'", "RPI+" + npax + "+HK'", "APD+" + acCode + "'", "DAT+2:" + ddmmyy + ":" + apdHM + "'");
            }
            L.push("UNT+" + (L.length - unhAt + 1) + "+" + ref + "H'", "UNE+1+" + ref + "G'", "UNZ+1+" + ref + "B'");
            return L.join('\n');
        }

        // ---- EDIFACT -> structured records ----
        const segName = l => l.replace(/'$/, '').split('+')[0];
        const el = (l, n) => (l.replace(/'$/, '').split('+')[n] || '');
        function parseMessage(raw) {
            const lines = raw.split('\n');
            const out = { header: [], flight: [], records: [], trailer: [], segments: lines.length };
            let cur = null, pax = null, inRecords = false;
            lines.forEach(function (l) {
                const t = segName(l);
                if (t === 'SRC') { inRecords = true; cur = { raw: [l], pax: [], agency: {}, tail: {}, locator: '', gds: '', created: '' }; out.records.push(cur); pax = null; return; }
                if (t === 'UNT' || t === 'UNE' || t === 'UNZ') { out.trailer.push(l); inRecords = false; cur = null; return; }
                if (!inRecords) { (['UNB', 'UNG', 'UNH', 'MSG'].includes(t) ? out.header : out.flight).push(l); return; }
                cur.raw.push(l);
                if (t === 'RCI') { const a = el(l, 1).split(':'), g = el(l, 2).split(':'); cur.locator = a[1] || ''; cur.gds = (g[0] ? g[0] + ': ' : '') + (g[1] || ''); }
                else if (t === 'DAT' && !pax && !cur.created && /^700/.test(el(l, 1))) { const d = el(l, 1).split(':'); cur.created = d[1] + ' ' + (d[2] || ''); }
                else if (t === 'ORG' && !pax) { const p = el(l, 1).split(':'); cur.agency.office = p[0] + (p[1] ? ' ' + p[1] : ''); const id = el(l, 2).split(':'); cur.agency.ids = id.filter(Boolean).join(' / '); }
                else if (t === 'ADD' && !pax) { const e1 = el(l, 2); if (/^700/.test(e1)) cur.agency.address = e1.replace(/^700:?/, '').split(':').filter(Boolean).join(', '); else if (e1) (cur.agency.phones = cur.agency.phones || []).push(e1.replace(/^\d+:+/, '')); }
                else if (t === 'TIF') { const n = el(l, 2).split(':'); pax = { surname: el(l, 1), given: n[0], type: n[1] || '', id: n[2] || '', contacts: { email: [], phone: [], other: [] }, doc: {}, ticket: '', fare: {}, fop: '', agencyName: '' }; cur.pax.push(pax); }
                else if (pax && t === 'IFT') { const k = el(l, 1).split(':')[1], v = el(l, 2); if (k === '39') pax.agencyName = v; else if (k === '61') pax.contacts.email.push(v); else if (k === '3' || k === '5' || k === '4') pax.contacts.phone.push(v); else pax.contacts.other.push(v); }
                else if (pax && t === 'SSR' && /^DOCS/.test(el(l, 1))) { const f = el(l, 4 + 0).split('/'); const raw5 = l.split('+')[1].split(':').slice(5).join(':'); const x = raw5.split('/'); pax.doc = { issuing: x[2], number: x[3], nationality: x[4], dob: x[5], gender: x[6], expiry: x[7] }; }
                else if (pax && t === 'TKT') pax.ticket = el(l, 1).split(':')[0];
                else if (pax && t === 'MON') { l.replace(/'$/, '').split('+').slice(1).forEach(s => { const q = s.split(':'); pax.fare[q[0]] = q[1] + ' ' + q[2]; }); }
                else if (pax && t === 'FOP') pax.fop = el(l, 1).split(':').slice(0, 2).join(' ');
                else if (t === 'TVL') { const m = /\+BS\+\d+:(\w)/.exec(l); cur.tail.cls = m ? m[1] : ''; }
                else if (t === 'RPI') { cur.tail.party = el(l, 1); cur.tail.status = el(l, 2); }
                else if (t === 'APD') cur.tail.aircraft = el(l, 1);
            });
            return out;
        }

        const GEN = { M: 'Male', F: 'Female' };
        const fmtD = s => (s || '—');
        function recordCard(r, n) {
            const paxRows = r.pax.map(function (p) {
                const d = p.doc || {};
                return '<tr><td><b>' + esc(p.surname) + '</b> ' + esc(p.given) + (p.type ? ' <span class="pg-mini">' + p.type + '</span>' : '') + '</td>' +
                    '<td>' + esc(fmtD(d.number)) + '<span class="pg-sub">issued ' + esc(fmtD(d.issuing)) + ' · exp ' + esc(fmtD(d.expiry)) + '</span></td>' +
                    '<td>' + esc(fmtD(d.nationality)) + '</td><td>' + esc(fmtD(d.dob)) + '</td><td>' + (GEN[d.gender] || '—') + '</td>' +
                    '<td>' + esc(fmtD(p.ticket)) + '</td>' +
                    '<td class="pg-money">' + (p.fare.T ? esc(p.fare.T) + '<span class="pg-sub">base ' + esc(p.fare.B || '—') + ' · fees ' + esc(p.fare.F || '—') + '</span>' : '—') + '</td></tr>';
            }).join('');
            const p0 = r.pax[0] || { contacts: { email: [], phone: [] } };
            const emails = Array.from(new Set(r.pax.flatMap(p => p.contacts.email))), phones = Array.from(new Set(r.pax.flatMap(p => p.contacts.phone)));
            const ag = r.agency || {};
            return '<div class="pg-rec" data-search="' + esc((r.locator + ' ' + r.gds + ' ' + r.pax.map(p => p.surname + ' ' + p.given + ' ' + (p.doc && p.doc.number) + ' ' + p.ticket).join(' ')).toLowerCase()) + '">' +
                '<div class="pg-rec-head"><span class="pg-rec-no">' + n + '</span>' +
                    '<div class="pg-rec-id"><b>' + esc(r.locator || '—') + '</b><span>Record locator</span></div>' +
                    (r.gds ? '<div class="pg-rec-id"><b>' + esc(r.gds) + '</b><span>GDS locator</span></div>' : '') +
                    '<div class="pg-rec-tags">' +
                        (r.tail.cls ? '<span class="pg-tag">Class ' + r.tail.cls + '</span>' : '') +
                        (r.tail.status ? '<span class="pg-tag pg-tag-ok">' + esc(r.tail.status) + '</span>' : '') +
                        '<span class="pg-tag">' + r.pax.length + ' pax</span>' +
                        (r.created ? '<span class="pg-tag pg-tag-muted"><i class="fa-regular fa-calendar"></i> ' + esc(r.created) + '</span>' : '') +
                    '</div></div>' +
                '<div class="pg-rec-body">' +
                    '<div class="pg-scroll"><table class="pg-mini-table"><thead><tr><th>Passenger</th><th>Passport</th><th>Nationality</th><th>Date of birth</th><th>Gender</th><th>Ticket</th><th>Total fare</th></tr></thead><tbody>' + paxRows + '</tbody></table></div>' +
                    '<div class="pg-rec-info">' +
                        '<div><h5><i class="fa-solid fa-building"></i> Booked by</h5>' + esc(p0.agencyName || '—') + '<span class="pg-sub">' + esc(ag.office || '') + (ag.ids ? ' · ' + esc(ag.ids) : '') + '</span>' + (ag.address ? '<span class="pg-sub">' + esc(ag.address) + '</span>' : '') + '</div>' +
                        '<div><h5><i class="fa-solid fa-address-book"></i> Contact</h5>' + (phones.length ? '<span><i class="fa-solid fa-phone"></i> ' + esc(phones.join(', ')) + '</span>' : '') + (emails.length ? '<span><i class="fa-solid fa-envelope"></i> ' + esc(emails.join(', ')) + '</span>' : '') + (!phones.length && !emails.length ? '—' : '') + '</div>' +
                    '</div>' +
                    '<details class="pg-raw-seg"><summary>View raw segments (' + r.raw.length + ')</summary><pre>' + esc(r.raw.join('\n')) + '</pre></details>' +
                '</div></div>';
        }

        const stamp = () => { const d = new Date(); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); };

        function showResult(item) {
            const raw = buildMessage(item), parsed = parseMessage(raw);
            const paxCount = parsed.records.reduce((s, r) => s + r.pax.length, 0);
            const hdr = parsed.header.concat(parsed.trailer);
            resultPage.innerHTML =
                '<div class="pg-res-bar"><button class="pg-btn pg-btn-back" id="pgBackBtn"><i class="fa-solid fa-arrow-left"></i> Back</button><div class="pg-res-title">PNRGOV <span>' + esc(flightLabel) + ' · ' + esc(item.type) + '</span></div>' +
                    '<div class="pg-sum"><div class="pg-sum-item"><span><i class="fa-solid fa-plane"></i>Flight</span><b>' + esc(flightLabel) + '</b></div>' +
                        '<div class="pg-sum-item"><span><i class="fa-regular fa-clock"></i>Depart time</span><b>' + esc(departUS) + '</b></div>' +
                        '<div class="pg-sum-item"><span><i class="fa-solid fa-route"></i>City pair</span><b>' + esc(item.pair[0]) + ' → ' + esc(item.pair[1]) + '</b></div>' +
                        '<div class="pg-sum-item"><span><i class="fa-solid fa-envelope"></i>Message type</span><b>' + esc(item.type) + '</b></div>' +
                        '<div class="pg-sum-item"><span><i class="fa-solid fa-circle-info"></i>Status</span><b class="pg-bad">Not sent</b></div></div>' +
                '</div>' +
                '<div class="pg-error"><div class="pg-error-icon"><i class="fa-solid fa-triangle-exclamation"></i></div><div class="pg-error-main">' +
                    '<h2>PNRGOV - Error during sending</h2>' +
                    '<p>An unexpected error has occured during service creation. The message was generated but could not be handed to the <b>TypeAMessaging</b> service.</p>' +
                    '<div class="pg-error-actions"><button class="pg-link-btn" id="pgToggleErr"><i class="fa-solid fa-chevron-down"></i> Technical details</button></div>' +
                    '<div class="pg-error-details" id="pgErrDetails" style="display:none;">' +
                        '<dl class="pg-facts">' + ERROR_FACTS.map(f => '<div><dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd></div>').join('') + '</dl>' +
                        '<details class="pg-raw-seg"><summary>Full error text</summary><pre>' + esc(ERROR_TEXT) + '</pre></details>' +
                    '</div></div></div>' +
                '<div class="pg-msg-card"><div class="pg-msg-head"><div class="pg-msg-title"><i class="fa-solid fa-envelope-open-text"></i> EDIFACT MESSAGE' +
                    '<span class="pg-chip-s">' + parsed.segments + ' segments</span><span class="pg-chip-s">' + parsed.records.length + ' PNR records</span><span class="pg-chip-s">' + paxCount + ' passengers</span></div>' +
                    '<div class="pg-msg-tools"><div class="pg-tabs"><button class="pg-tab" data-tab="struct">Structured</button><button class="pg-tab pg-tab-on" data-tab="raw">Raw EDIFACT</button></div>' +
                    '<button class="pg-btn pg-btn-ghost" id="pgCopyBtn"><i class="fa-regular fa-copy"></i> Copy</button><button class="pg-btn pg-btn-ghost" id="pgDlBtn"><i class="fa-solid fa-download"></i> Download</button></div></div>' +
                    '<div id="pgTabStruct" style="display:none;">' +
                        '<div class="pg-env"><h4>Interchange &amp; flight</h4><div class="pg-env-grid">' +
                            '<div><span>Sender</span><b>' + esc(el(parsed.header[0], 2)) + '</b></div><div><span>Recipient</span><b>' + esc(el(parsed.header[0], 3)) + '</b></div>' +
                            '<div><span>Message</span><b>' + esc(el(parsed.header[2], 2)) + '</b></div><div><span>Prepared</span><b>' + esc(el(parsed.header[0], 4).replace(':', ' · ')) + '</b></div>' +
                            '<div><span>Origin office</span><b>' + esc(el(parsed.flight[0] || '', 1)) + '</b></div><div><span>Equipment</span><b>' + esc(el(parsed.flight[2] || '', 1)) + ' seats</b></div></div></div>' +
                        '<div class="pg-rec-tools"><div class="pg-field-s"><i class="fa-solid fa-magnifying-glass"></i><input type="text" id="pgRecSearch" placeholder="Search passenger, locator, passport or ticket..."></div><span class="pg-rec-count" id="pgRecCount"></span></div>' +
                        '<div id="pgRecs">' + parsed.records.map((r, i) => recordCard(r, i + 1)).join('') + '</div>' +
                    '</div>' +
                    '<div id="pgTabRaw"><pre class="pg-raw">' + raw.split('\n').map((l, i) => '<span class="pg-ln">' + (i + 1) + '</span>' + esc(l)).join('\n') + '</pre></div>' +
                    '<div class="pg-msg-foot"><span><i class="fa-solid fa-hashtag"></i> Interchange <b>0010711447442B</b></span><span><i class="fa-solid fa-list-ol"></i> <b>' + parsed.segments + '</b> lines</span><span><i class="fa-solid fa-weight-hanging"></i> <b>' + (raw.length / 1024).toFixed(1) + '</b> KB</span><span><i class="fa-regular fa-clock"></i> Generated <b>' + esc(stamp()) + '</b></span><span class="pg-foot-bad"><i class="fa-solid fa-circle-xmark"></i> Not transmitted</span></div>' +
                '</div>';
            listPage.style.display = 'none'; resultPage.style.display = 'flex'; document.getElementById('pnrgovView').scrollTop = 0;
            { const u = new URL(location.href); u.searchParams.set('result', item.id); history.replaceState(null, '', u); }   // a refresh stays on this page

            document.getElementById('pgBackBtn').onclick = function () { resultPage.style.display = 'none'; listPage.style.display = ''; document.getElementById('pnrgovView').scrollTop = 0; const u = new URL(location.href); u.searchParams.delete('result'); history.replaceState(null, '', u); };
            document.getElementById('pgToggleErr').onclick = function () { const d = document.getElementById('pgErrDetails'), open = d.style.display === 'none'; d.style.display = open ? 'block' : 'none'; this.classList.toggle('pg-open', open); };
            resultPage.querySelectorAll('.pg-tab').forEach(b => b.onclick = function () {
                resultPage.querySelectorAll('.pg-tab').forEach(x => x.classList.toggle('pg-tab-on', x === b));
                document.getElementById('pgTabStruct').style.display = b.dataset.tab === 'struct' ? 'block' : 'none';
                document.getElementById('pgTabRaw').style.display = b.dataset.tab === 'raw' ? 'flex' : 'none';
            });
            const recs = Array.from(resultPage.querySelectorAll('.pg-rec')), cnt = document.getElementById('pgRecCount');
            const filterRecs = () => { const s = document.getElementById('pgRecSearch').value.trim().toLowerCase(); let n = 0; recs.forEach(r => { const ok = !s || r.dataset.search.includes(s); r.style.display = ok ? '' : 'none'; if (ok) n++; }); cnt.textContent = n + ' of ' + recs.length + ' records'; };
            document.getElementById('pgRecSearch').oninput = filterRecs; filterRecs();
            document.getElementById('pgCopyBtn').onclick = function () { const b = this; (navigator.clipboard ? navigator.clipboard.writeText(raw) : Promise.reject()).then(() => { b.innerHTML = '<i class="fa-solid fa-check"></i> Copied'; setTimeout(() => b.innerHTML = '<i class="fa-regular fa-copy"></i> Copy', 1600); }).catch(() => toast('Copy is not available in this browser')); };
            document.getElementById('pgDlBtn').onclick = function () { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([raw], { type: 'text/plain' })); a.download = 'PNRGOV_' + flight + '_' + ddmmyy + '.txt'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(a.href); };
        }

        let toastTimer;
        function toast(msg) {
            const t = document.getElementById('pgToast'); document.getElementById('pgToastMsg').textContent = msg;
            t.classList.add('pg-show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('pg-show'), 2800);
        }

        // Send PNRGOV: short "sending" animation, then the result page
        document.getElementById('pgRows').addEventListener('click', function (e) {
            const b = e.target.closest('button[data-id]'); if (!b || b.disabled) return;
            const it = items.find(i => i.id === b.dataset.id);
            b.disabled = true; b.innerHTML = '<i class="fa-solid fa-circle-notch pg-spin"></i> Sending...';
            setTimeout(function () { render(); showResult(it); }, 900);
        });
        document.getElementById('pgSearchBox').addEventListener('input', render);
        cf.addEventListener('change', render);
        document.getElementById('pgCloseBtn').addEventListener('click', function () { window.close(); setTimeout(function () { location.href = 'flight-lists.html'; }, 150); });

        render();
        { const resId = q.get('result'); if (resId) { const it0 = items.find(i => i.id === resId); if (it0) showResult(it0); } }   // reopen the result page after a refresh
    })();
    ;

        (function () {
            const q = new URLSearchParams(location.search);
            if (q.get('history') !== 'true') return;      // only the History tab shows this view
            const $ = id => document.getElementById(id);
            const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            const pad = n => String(n).padStart(2, '0');
            $('historyView').style.display = 'block'; document.body.style.overflow = 'hidden';

            // ---------- the flight (always read from the Flight List data, so both pages agree) ----------
            let all = []; try { all = JSON.parse(localStorage.getItem('flightData') || '[]'); } catch (e) {}
            const fl = all.find(f => String(f.id) === q.get('id')) || all.find(f => f.flight === q.get('flight') && f.route === q.get('route') && f.day === q.get('date')) || all[0];
            if (!fl) { $('hsList').innerHTML = '<div class="hs-empty"><i class="fa-regular fa-folder-open"></i>Flight data not found. Open History from the Flight List.</div>'; return; }
            document.title = 'History ' + fl.flight + ' | US-Bangla Inventory';
            const MON = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
            const dm = /(\d{2})([A-Z]{3})(\d{2})/.exec((fl.day || '').toUpperCase()) || [0, '01', 'JAN', '26'];
            const tm = /(\d{1,2}):(\d{2})/.exec(fl.time || '') || [0, '08', '00'];
            const fDate = new Date(Date.UTC(2000 + +dm[3], Math.max(0, MON.indexOf(dm[2])), +dm[1], +tm[1], +tm[2], 0));   // flight departure (local time)
            const parts = fl.route.split('→').map(s => s.trim()), dep = parts[0], arr = parts[1] || '', cityPair = dep + arr;
            const digits = (fl.flight.match(/\d+/) || ['0'])[0], flightId = 18000 + (+digits || 0);
            const fmtD = d => pad(d.getUTCDate()) + '/' + pad(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear();
            const fmtT = d => pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds());
            const shortD = d => pad(d.getUTCDate()) + MON[d.getUTCMonth()] + String(d.getUTCFullYear()).slice(-2);
            const flightWhen = fmtD(fDate) + ' ' + pad(fDate.getUTCHours()) + ':' + pad(fDate.getUTCMinutes());

            // ---------- header: the flight, from the Flight List ----------
            const used = (fl.booked + fl.ticketed + fl.notTicketed) - fl.voided;
            $('hsFlight').innerHTML =
                '<div class="hs-fn"><b>' + esc(fl.flight) + '</b><small>' + esc(fl.day) + '</small></div>' +
                '<div class="hs-fitem"><label>Route</label><b>' + esc(fl.route) + '</b></div>' +
                '<div class="hs-fitem"><label>Departure</label><b>' + esc(fl.time) + '</b></div>' +
                '<div class="hs-fitem"><label>Aircraft</label><b>' + esc(fl.aircraftModel) + ' · ' + esc(fl.aircraftReg) + '</b></div>' +
                '<div class="hs-fitem"><label>Seats</label><b>' + fl.capacity + ' (' + used + ' used · ' + fl.available + ' free)</b></div>' +
                '<div class="hs-fitem"><label>Load factor</label><b>' + esc(fl.loadFactor) + '</b></div>' +
                '<span class="hs-tag ' + (fl.salesOpen ? '' : 'closed') + '"><i class="fa-solid ' + (fl.salesOpen ? 'fa-lock-open' : 'fa-lock') + '"></i> ' + (fl.salesOpen ? 'Open for sale' : 'Closed for sale') + '</span>';

            // ---------- events built from the flight's data ----------
            function seeded(seed) { let a = 0; for (let i = 0; i < seed.length; i++) a = (a * 31 + seed.charCodeAt(i)) >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
            const rnd = seeded('hist' + fl.flight + fl.day + fl.route), ri = n => Math.floor(rnd() * n), pick = a => a[ri(a.length)];
            const alnum = n => { const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ', D = '23456789', c = L + D; let s = ''; for (let i = 0; i < n; i++) s += c[ri(c.length)]; if (n >= 2) { const a = s.split(''); if (!/\d/.test(s)) a[1 + ri(n - 1)] = D[ri(D.length)]; if (!/[A-Z]/.test(s)) a[0] = L[ri(L.length)]; s = a.join(''); } return s; };
            const num = n => { let s = ''; for (let i = 0; i < n; i++) s += ri(10); return s; };
            const USERS = [
                { n: 'Kamal Md. Asif', id: 'asif24149', dept: 'Revenue Management' }, { n: 'Robin Robayet Ahmed', id: 'robin5914', dept: 'Revenue Management' },
                { n: 'Tanni Nishat Tasnim', id: 'tanni7196', dept: 'Revenue Management' }, { n: 'Rizu Rizuana Hasan', id: 'rizu7195', dept: 'Revenue Management' }
            ];
            const SYSTEM = 'System (/TTI)', AGENT = 'TravelSky 1E1E (TravelSky 1EBS1E/TravelSky 1E 1E)', DESK = 'Salauddin Hamza Ibne (hamza01)';
            const staff = () => { const u = pick(USERS); return u.n + ' (' + u.id + '/BO-3 ' + u.dept + ')'; };
            // moments are placed before the flight's departure; creation events are the oldest
            const when = (daysBefore) => new Date(fDate.getTime() - daysBefore * 86400000 - ri(86400) * 1000);
            const evts = [];
            const add = (type, kind, desc, by, daysBefore, extra) => evts.push(Object.assign({ type: type, kind: kind, desc: desc, by: by, at: when(daysBefore) }, extra || {}));

            const sStart = new Date(fDate.getTime() - 45 * 86400000), sEnd = new Date(fDate.getTime() + 75 * 86400000);
            add('Flight Schedule Creation', 'sched', 'New flight schedule: ' + fl.flight + ' ' + shortD(sStart) + '-' + shortD(sEnd) + ' 1234567 ' + dep + '-' + arr + ' (id: ' + flightId + ', split id: ' + (flightId - 3500) + ')', staff(), 95 + ri(20));
            add('Flight Creation', 'create', 'New flight: ' + fl.flight + ' ' + flightWhen + ' ' + dep + ' → ' + arr + ' (id: ' + (flightId + 41) + ')', SYSTEM, 94 + ri(5));
            add('Flight Schedule Modification', 'sched', 'Schedule validity extended: end date changed to ' + shortD(sEnd) + '. Operating days updated to 1234567', staff(), 60 + ri(10));
            add('Flight Schedule Modification', 'sched', 'Departure time of schedule ' + fl.flight + ' set to ' + pad(fDate.getUTCHours()) + ':' + pad(fDate.getUTCMinutes()) + ' LT', staff(), 52 + ri(6));
            const prevAc = pick(['ATR 72-600', 'Boeing 737-800', 'Boeing 737-8 MAX', 'Airbus A330-300'].filter(a => a !== fl.aircraftModel));
            add('Flight Modification', 'fmod', 'Aircraft changed: ' + prevAc + ' → ' + fl.aircraftModel + ' (' + fl.aircraftReg + '). Capacity ' + fl.capacity + ' seats', staff(), 30 + ri(8));
            add('Flight Modification', 'fmod', 'Offer modification : ' + pick(['K', 'Q', 'E', 'T']) + ' ' + cityPair + ' ' + Math.floor(fl.capacity * 0.2) + '->0 - Flight capacity adjustment on regular check.', staff(), 12 + ri(10));
            add('Flight Modification', 'fmod', 'Offer modification : ' + pick(['Y', 'M', 'B']) + ' ' + cityPair + ' 0->' + Math.floor(fl.capacity * 0.05) + ' - Overbooking limit updated.', staff(), 5 + ri(6));
            const prevStart = ((+tm[1] * 60 + +tm[2] - 30) + 1440) % 1440;
            add('Changing flight time', 'time', 'Flight time changed: ' + pad(Math.floor(prevStart / 60)) + ':' + pad(prevStart % 60) + ' → ' + fl.time.replace(/ LT$/, '') + ' LT (' + fl.flight + ' ' + fmtD(fDate) + ')', staff(), 18 + ri(6));
            const tpl = pick([['CAN-DAC ALL ECO', 345, 'CAN-DAC ALL ECONOMY', 474], ['CGP 2024', 238, 'CGP 2024', 238], ['JSR 2024', 239, 'JSR 2024 ALL ECO', 480]]);
            add('Nesting template modification', 'nest', "Offer template/Flight schedule link modified: '" + tpl[0] + "' (id:" + tpl[1] + ") => '" + tpl[2] + "' (id:" + tpl[3] + ') applied on ' + digits + ' (id:' + flightId + ') on City pair ' + cityPair + '\nThe manually edited offer has been overwritten', staff(), 9 + ri(5));
            add('Nesting template modification', 'nest', "Offer template/Flight schedule link modified: '" + tpl[2] + "' (id:" + tpl[3] + ") => '" + tpl[0] + "' (id:" + tpl[1] + ') applied on ' + digits + ' (id:' + flightId + ') on City pair ' + cityPair, staff(), 20 + ri(5));
            add('Nesting template application', 'nest', 'Apply nesting template on schedule ' + fl.flight + '(' + fmtD(sStart) + '-' + fmtD(sEnd) + ')', staff(), 21 + ri(3));
            if (fl.salesOpen) { add('Flight Closed', 'closed', 'Flight ' + fl.flight + ' closed for sales (' + fmtD(fDate) + ')', staff(), 8 + ri(3)); add('Flight opened', 'opened', 'Flight ' + fl.flight + ' opened for sales (' + fmtD(fDate) + ')', staff(), 1 + ri(3)); }
            else { add('Flight opened', 'opened', 'Flight ' + fl.flight + ' opened for sales (' + fmtD(fDate) + ')', staff(), 14 + ri(4)); add('Flight Closed', 'closed', 'Flight ' + fl.flight + ' closed for sales (' + fmtD(fDate) + ')', staff(), 1 + ri(3)); }

            // booking events: the same PNRs the Passenger Transfer page works with (when it has built them), otherwise built from the flight's booking figures
            const flightKey = [fl.flight, fl.route, fl.day].join('|');
            let store = null; try { store = JSON.parse(localStorage.getItem('tpState_' + flightKey) || 'null'); } catch (e) {}
            let pnrs = store && Array.isArray(store.pnrs) ? store.pnrs.filter(p => !p.cancelled) : [];
            if (!pnrs.length) {
                const sur = ['RAHMAN','HOSSAIN','AHMED','KHAN','ISLAM','UDDIN','CHOWDHURY','SIDDIQUE','AKTER','SARKAR'], giv = ['ABDUL','RAFIQ','KARIM','SAJIB','TANVIR','FATEMA','NUSRAT','SHARMIN','MOHAMMAD','LATIFA'];
                for (let i = 0; i < Math.min(14, used); i++) pnrs.push({ code: alnum(6), gds: alnum(6), pax: [{ name: pick(sur) + ' ' + pick(giv), ticket: '779' + num(10) }] });
            }
            pnrs.slice(0, 16).forEach(function (p) {
                const x = p.pax[0], who = pick([AGENT, DESK, SYSTEM, staff()]), tkt = x.ticket || ('779' + num(10)), cls = pick(['E', 'Q', 'K', 'T']);
                const meta = { pnr: p.code, pax: x.name.replace(/^(Mr\.|Ms\.|Mstr\.|Miss)\s+/, '') };
                add('File Modification', 'file', 'New ticket(s) added : flight ' + fl.flight + ' ' + fmtD(fDate) + ' ' + pad(fDate.getUTCHours()) + ':' + pad(fDate.getUTCMinutes()) + ':00 (' + dep + ' -> ' + arr + ')', who, 3 + ri(60), meta);
                const cancel = rnd() < .18, cpn = (40400000 + ri(99999));
                add('Ticket Modification', 'ticket', 'Coupon information: [' + cpn + '] ' + tkt + 'C1 ' + fl.flight.replace(/^BS/, 'BS ') + ' /' + cls + ' ' + dep + ' ' + arr + ' ' + fmtD(fDate) + '\nCoupon status :Option->' + (cancel ? 'Cancelled' : 'Issued') + (cancel ? '' : '\nIATA Coupon status :->I'), who, 1 + ri(58), meta);
            });
            // transfers made on the Passenger Transfer page
            ((store && store.log) || []).forEach(function (l) { add('File Modification', 'file', 'Passengers transferred: PNR ' + l.ids + ' → ' + l.flight + ' ' + l.route + ' (' + l.date + ')\n' + l.reason + (l.reasonText && l.reasonText !== l.reason ? ' — ' + l.reasonText : ''), 'Admin User (admin7001/BO-3 Inventory Management)', 0.2, { pnr: String(l.ids).split(',')[0].trim(), pax: '' }); });
            evts.sort((a, b) => b.at - a.at);
            const TYPES = ['File Modification', 'Ticket Modification', 'Changing flight time', 'Flight Schedule Creation', 'Flight Schedule Modification', 'Flight Creation', 'Flight Modification', 'Flight Closed', 'Nesting template modification', 'Nesting template application', 'Flight opened'];

            // ---------- filters, paging ----------
            const PAGE = 15; let page = 1, shown = [], chosen = new Set();
            if (window.flatpickr) ['hsFrom', 'hsTo'].forEach(id => flatpickr('#' + id, { dateFormat: 'Y-m-d', altInput: true, altFormat: 'd/m/Y', altInputClass: 'hs-input', allowInput: false }));
            $('hsMsList').innerHTML = TYPES.map(t => '<label><input type="checkbox" value="' + esc(t) + '"> ' + esc(t) + '</label>').join('');
            const boxes = () => Array.from($('hsMsList').querySelectorAll('input'));
            function msLabel() { const n = chosen.size; $('hsMsLabel').textContent = n === 0 ? 'Event type' : n === TYPES.length ? 'All event types' : n + ' selected'; }
            $('hsMsBtn').addEventListener('click', e => { e.stopPropagation(); $('hsMsPanel').classList.toggle('open'); });
            document.addEventListener('click', e => { if (!$('hsMs').contains(e.target)) $('hsMsPanel').classList.remove('open'); });
            $('hsMsList').addEventListener('change', () => { chosen = new Set(boxes().filter(b => b.checked).map(b => b.value)); msLabel(); });
            $('hsSelAll').addEventListener('click', () => { boxes().forEach(b => b.checked = true); chosen = new Set(TYPES); msLabel(); });
            $('hsDeselAll').addEventListener('click', () => { boxes().forEach(b => b.checked = false); chosen = new Set(); msLabel(); });

            function filtered() {
                const from = $('hsFrom').value, to = $('hsTo').value, hide = $('hsHideBooking').checked;
                return evts.filter(e => {
                    if (chosen.size && !chosen.has(e.type)) return false;
                    if (hide && e.pnr) return false;
                    const iso = e.at.getUTCFullYear() + '-' + pad(e.at.getUTCMonth() + 1) + '-' + pad(e.at.getUTCDate());
                    if (from && iso < from) return false;
                    if (to && iso > to) return false;
                    return true;
                });
            }
            function pagerHtml(total) {
                const pages = Math.max(1, Math.ceil(total / PAGE)); if (page > pages) page = pages;
                let h = '<button data-p="1" ' + (page === 1 ? 'disabled' : '') + '><i class="fa-solid fa-angles-left"></i></button><button data-p="' + (page - 1) + '" ' + (page === 1 ? 'disabled' : '') + '><i class="fa-solid fa-angle-left"></i></button>';
                for (let i = 1; i <= pages; i++) h += '<button data-p="' + i + '" class="' + (i === page ? 'on' : '') + '">' + i + '</button>';
                return h + '<button data-p="' + (page + 1) + '" ' + (page === pages ? 'disabled' : '') + '><i class="fa-solid fa-angle-right"></i></button><button data-p="' + pages + '" ' + (page === pages ? 'disabled' : '') + '><i class="fa-solid fa-angles-right"></i></button>';
            }
            function render() {
                shown = filtered();
                $('hsCount').textContent = shown.length;
                $('hsPager').innerHTML = $('hsPager2').innerHTML = pagerHtml(shown.length);
                const list = $('hsList');
                if (!shown.length) { list.innerHTML = '<div class="hs-empty"><i class="fa-regular fa-clock"></i>No history events match your search.</div>'; return; }
                list.innerHTML = shown.slice((page - 1) * PAGE, page * PAGE).map(function (e, n) {
                    const lt = e.at, gmt = new Date(e.at.getTime() - 6 * 3600000), dayDiff = gmt.getUTCDate() !== lt.getUTCDate();
                    const band = '<div class="hs-by"><label>Created by</label><b>' + esc(e.by) + '</b></div>' +
                        (e.pnr ? '<div class="hs-push"><label>Flight</label><b>' + esc(fl.flight.replace(/^BS/, 'BS ')) + '<br>' + esc(dep + ' ' + arr + ' ' + flightWhen) + '</b></div>' +
                            (e.pax ? '<div><label>Passenger</label><b>' + esc(e.pax) + '</b></div>' : '') : '');
                    return '<div class="hs-ev" style="animation-delay:' + Math.min(n, 8) * 0.03 + 's"><div class="hs-band">' + band + '</div><div class="hs-row">' +
                        '<div class="hs-date"><span class="hs-d">' + fmtD(lt) + '</span>' + fmtT(lt) + ' LT <span class="hs-tz">Your local time</span><br>' + fmtT(lt) + ' LT <span class="hs-tz">User local time</span><br>' + fmtT(gmt) + (dayDiff ? ' <span class="hs-dm1">d-1</span>' : '') + ' GMT</div>' +
                        '<div class="hs-desc"><div>' + esc(e.desc).replace(/\n/g, '<br>') + '</div></div>' +
                        '<div class="hs-type"><span class="hs-chip ' + e.kind + '">' + esc(e.type) + '</span></div></div></div>';
                }).join('');
            }
            document.addEventListener('click', function (e) { const b = e.target.closest('#hsPager button, #hsPager2 button'); if (!b || b.disabled) return; page = +b.dataset.p; render(); $('historyView').scrollTop = 0; });
            $('hsSearchBtn').addEventListener('click', () => { page = 1; render(); });
            $('hsHideBooking').addEventListener('change', () => { page = 1; render(); });
            $('hsResetBtn').addEventListener('click', function () {
                boxes().forEach(b => b.checked = false); chosen = new Set(); msLabel(); $('hsHideBooking').checked = false;
                ['hsFrom', 'hsTo'].forEach(id => { const el = $(id); if (el._flatpickr) el._flatpickr.clear(); else el.value = ''; });
                page = 1; render();
            });
            $('hsExcelBtn').addEventListener('click', function () {
                const qt = s => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"';
                const rows = [['Date', 'Time (LT)', 'Time (GMT)', 'Created by', 'PNR', 'Passenger', 'Description', 'Type']].concat(shown.map(e => [fmtD(e.at), fmtT(e.at), fmtT(new Date(e.at.getTime() - 6 * 3600000)), e.by, e.pnr || '', e.pax || '', e.desc.replace(/\n/g, ' | '), e.type]));
                const blob = new Blob(['﻿' + rows.map(r => r.map(qt).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' });
                const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'flight_history_' + fl.flight + '.csv'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(a.href);
            });
            $('hsCloseBtn').addEventListener('click', function () { window.close(); setTimeout(function () { location.href = 'flight-lists.html'; }, 150); });
            render();
        })();
    ;

        (function () {
            const q = new URLSearchParams(location.search);
            if (q.get('paxlist') !== 'true') return;      // only the Passenger List tab shows this view
            const $ = id => document.getElementById(id);
            const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            const pad = n => String(n).padStart(2, '0'), pad2 = pad;
            $('paxView').style.display = 'block'; document.body.style.overflow = 'hidden';

            // ---------- the flight, from the Flight List data ----------
            let all = []; try { all = JSON.parse(localStorage.getItem('flightData') || '[]'); } catch (e) {}
            // opened from a Passenger Transfer destination flight: build the flight from exactly the figures shown there
            let synth = false, fd = null; try { fd = JSON.parse(q.get('fd') || 'null'); } catch (e) {}
            const num = s => parseInt(s, 10) || 0;
            let fl;
            if (fd && fd.flight && fd.route) {
                const seats = /^(\d+)\/(\d+)/.exec(fd.rem || '') || [0, 0, 0], total = +seats[2], issuedN = num(fd.issued), optN = num(fd.options);
                const used = Math.max(0, total - +seats[1]);
                fl = { id: 'dest', flight: fd.flight, route: fd.route, day: fd.day + ' ' + fd.date, time: fd.time, aircraftModel: fd.ac, aircraftReg: fd.reg, capacity: total,
                    ticketed: Math.min(issuedN, used), voided: 0 };
                fl.notTicketed = Math.min(optN, Math.max(0, used - fl.ticketed)); fl.booked = Math.max(0, used - fl.ticketed - fl.notTicketed); synth = true;
            } else fl = all.find(f => String(f.id) === q.get('id')) || all.find(f => f.flight === q.get('flight') && (!q.get('route') || f.route === q.get('route')) && (!q.get('date') || f.day === q.get('date'))) || all.find(f => f.flight === q.get('flight')) || all[0];
            if (!fl) { $('plBody').innerHTML = '<tr><td colspan="14" class="pl-empty">Flight data not found. Open the passenger list from the Flight List.</td></tr>'; return; }
            const CITY = { DAC: 'Dhaka', CGP: 'Chattogram', CXB: "Cox's Bazar", JSR: 'Jashore', ZYL: 'Sylhet', BZL: 'Barishal', RJH: 'Rajshahi', SPD: 'Saidpur', IRD: 'Ishurdi', CLA: 'Comilla', CCU: 'Kolkata', MAA: 'Chennai', DEL: 'Delhi', KTM: 'Kathmandu', KUL: 'Kuala Lumpur', SIN: 'Singapore', BKK: 'Bangkok', DXB: 'Dubai', MCT: 'Muscat', JED: 'Jeddah', CAN: 'Guangzhou' };
            const BD_AIRPORTS = ['DAC', 'CGP', 'CXB', 'JSR', 'ZYL', 'BZL', 'RJH', 'SPD', 'IRD', 'CLA'];
            const MON = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
            const parts = fl.route.split('→').map(s => s.trim()), dep = parts[0], arr = parts[1] || '';
            const dm = /(\d{2})([A-Z]{3})(\d{2})/.exec((fl.day || '').toUpperCase()) || [0, '01', 'JAN', '26'], tm = /(\d{1,2}):(\d{2})/.exec(fl.time || '') || [0, '08', '00'];
            const dateStr = dm[1] + '/' + pad(MON.indexOf(dm[2]) + 1) + '/20' + dm[3], timeStr = pad(+tm[1]) + ':' + tm[2];
            const flightTitle = 'Flight : ' + fl.flight + ' ' + (CITY[dep] || dep) + ' - ' + (CITY[arr] || arr), whenTitle = 'The ' + dateStr + ' at ' + timeStr;
            document.title = 'Passenger list ' + fl.flight + ' | US-Bangla Inventory';
            $('plTitleL').textContent = flightTitle; $('plTitleR').textContent = whenTitle;
            $('plTblTitleL').textContent = flightTitle; $('plTblTitleR').textContent = whenTitle;

            // ---------- passengers: the same bookings the Passenger Transfer page uses (built the same way if it has not built them yet) ----------
            function seeded(seed) { let a = 0; for (let i = 0; i < seed.length; i++) a = (a * 31 + seed.charCodeAt(i)) >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
            const flightKey = [fl.flight, fl.route, fl.day].join('|');
            const ticketed = String(fl.ticketed), notTicketed = String(fl.notTicketed), booked = String(fl.booked), voided = String(fl.voided), route = fl.route, flightNumber = fl.flight;
            function buildPnrsFromFlight() {
                const rnd = seeded('pnr' + flightKey), ri = n => Math.floor(rnd() * n), pick = a => a[ri(a.length)];
                const alnum = n => { const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ', D = '23456789', c = L + D; let s = ''; for (let i = 0; i < n; i++) s += c[ri(c.length)]; if (n >= 2) { const a = s.split(''); if (!/\d/.test(s)) a[1 + ri(n - 1)] = D[ri(D.length)]; if (!/[A-Z]/.test(s)) a[0] = L[ri(L.length)]; s = a.join(''); } return s; };
                const digits = n => { let s = ''; for (let i = 0; i < n; i++) s += ri(10); return s; };
                const nT = +ticketed || 0, nN = +notTicketed || 0, nB = +booked || 0, nV = +voided || 0;
                const active = Math.max(0, nB + nT + nN - nV);
                const POOLS = {
                    BD: { sur: ['RAHMAN','HOSSAIN','AHMED','KHAN','ISLAM','UDDIN','CHOWDHURY','SIDDIQUE','MIA','AKTER','BEGUM','SARKAR','MOLLA','TALUKDER'], m: ['ABDUL','RAFIQ','KARIM','SAJIB','TANVIR','MOHAMMAD','SAIFUL','JAHID','SHAHIN'], f: ['FATEMA','NUSRAT','SHARMIN','RUMANA','LATIFA','NASRIN','MAHMUDA'] },
                    IN: { sur: ['SHARMA','KUMAR','SINGH','PATEL','GUPTA','REDDY','NAIR','DAS'], m: ['RAJESH','SUNIL','AMIT','VIKRAM'], f: ['ANITA','PRIYA','KAVITA','MEENA'] }
                };
                const intl = !(BD_AIRPORTS.includes(route.split('→')[0].trim()) && BD_AIRPORTS.includes((route.split('→')[1] || '').trim()));
                const agencies = ['Travel Agency', 'Online Agency', 'Corporate Desk', 'Travel Agent', 'Airport Office', 'Call Centre'];
                const dobOf = type => { const y = type === 'Infant' ? 2024 + ri(2) : type === 'Child' ? 2011 + ri(9) : 1952 + ri(50); return pad2(1 + ri(28)) + '/' + pad2(1 + ri(12)) + '/' + y; };
                const out = []; let left = active, issuedLeft = nT, optionLeft = nN, n = 0;
                const nextState = () => issuedLeft > 0 ? (issuedLeft--, 'Issued (HK)') : optionLeft > 0 ? (optionLeft--, 'Option (HK)') : 'Booked (HK)';
                const mkPax = (type, cancelled) => {
                    const pool = POOLS[intl && rnd() < .25 ? 'IN' : 'BD'], male = rnd() < .5, giv = pick(male ? pool.m : pool.f), sur = pick(pool.sur);
                    return { title: type === 'Adult' ? (male ? 'Mr.' : 'Ms.') : (male ? 'Mstr.' : 'Miss'), kind: type, name: sur + ' ' + giv, dob: dobOf(type), passport: pick(['AB', 'BC', 'CD', 'EF', 'GH', 'JK']) + digits(6), agency: pick(agencies), flight: 'Departure Flight',
                        ticket: '098' + digits(10), coupon: 1, state: cancelled ? 'Cancelled (XX)' : nextState(), type: type + ': ' + pick(['K', 'Q', 'E', 'T', 'Y', 'M']) + '-' + alnum(6), cabin: 'Y-Economy' };
                };
                while (left > 0) {
                    const size = Math.min(left, rnd() < .2 ? 2 + ri(3) : 1), pax = [];
                    for (let k = 0; k < size; k++) { const r = rnd(); pax.push(mkPax(k === 0 || r < .87 ? 'Adult' : r < .96 ? 'Child' : 'Infant', false)); }
                    out.push({ id: 'pnr' + (++n), code: alnum(6), gds: alnum(6), status: ri(4) === 0 ? 'Return Flight' : 'Departure Flight', cancelled: false, pax: pax });
                    left -= size;
                }
                for (let i = 0; i < nV; i++) out.push({ id: 'pnr' + (++n), code: alnum(6), gds: alnum(6), status: 'Departure Flight', cancelled: true, pax: [mkPax('Adult', true)] });
                return out;
            }
            let store = null; if (!synth) { try { store = JSON.parse(localStorage.getItem('tpState_' + flightKey) || 'null'); } catch (e) {} }
            if (!store || !Array.isArray(store.pnrs)) { store = { pnrs: buildPnrsFromFlight(), moved: [], log: [] }; if (!synth) { try { localStorage.setItem('tpState_' + flightKey, JSON.stringify(store)); } catch (e) {} } }
            const movedIds = store.moved || [];
            const AGENCY = ['TA: 20300394 MY HOLIDAY TOURS & TRAVEL SDN BHD', 'TA: 32304101 SG TRAVEL MEDIA PTE LTD', 'TA: 32308290 SG NEW SHAN TRAVEL SERVICE PTE. LTD', 'TA: Takeoff Travels', 'TA: 08335364 AutoGeneratedTA_08335364', 'TA: CN GZOUTU Business Services LTD'];
            const SSRS = { VGML: 'Vegetarian meal', WCHR: 'Wheelchair (ramp)', BSCT: 'Bassinet / carrycot', AVML: 'Asian vegetarian meal', XBAG: 'Excess baggage', PETC: 'Animal in cabin' };
            const FEMALE = ['FATEMA','NUSRAT','SHARMIN','RUMANA','LATIFA','NASRIN','MAHMUDA','ANITA','PRIYA','KAVITA','MEENA'];
            const rr = seeded('plist' + flightKey), ri = n => Math.floor(rr() * n);
            const rows = []; let nr = 0;
            store.pnrs.forEach(function (p) {
                p.pax.forEach(function (x) {
                    const female = x.title ? /^(Ms\.|Miss)$/.test(x.title) : x.name.split(/\s+/).some(w => FEMALE.includes(w));
                    const kind = x.kind || (/^Child/.test(x.type) ? 'Child' : /^Infant/.test(x.type) ? 'Infant' : 'Adult');
                    const title = x.title || (kind === 'Adult' ? (female ? 'Ms.' : 'Mr.') : (female ? 'Miss' : 'Mstr.'));
                    const m = /^(?:Adult|Child|Infant):\s*(.*)$/.exec(x.type || ''), fare = m ? m[1] : (x.type || '');   // "K-KCAN6M"
                    const fr = rr(), flag = p.cancelled ? '' : fr < .03 ? 'wl' : fr < .05 ? 'pnrmod' : fr < .07 ? 'gdsmod' : fr < .10 ? 'partner' : fr < .12 ? 'noshow' : '';
                    const pr = rr(), ptag = p.cancelled ? '' : kind === 'Adult' ? (pr < .04 ? 'staff' : pr < .06 ? 'twoseats' : pr < .07 ? 'stretcher' : pr < .08 ? 'hajj' : '') : kind === 'Child' ? (pr < .15 ? 'um' : pr < .35 ? 'child5' : '') : (pr < .3 ? 'infantseat' : '');
                    const status = p.cancelled ? 'Cancelled (XX)' : flag === 'wl' ? 'Waiting (HL)' : flag === 'noshow' ? 'No Show (NS)' : x.state;
                    const conn = !p.cancelled && kind === 'Adult' && rr() < .1;
                    const ssr = !p.cancelled && rr() < .12 ? Object.keys(SSRS)[ri(6)] : '';
                    rows.push({ nr: ++nr, pnr: p, title: title, name: x.name, kind: kind, code: { Adult: 'AD', Child: 'CH', Infant: 'IN' }[kind], gender: female ? 'F' : 'M',
                        dob: x.dob, passport: x.passport, weight: kind === 'Adult' ? (female ? 70 : 75) : kind === 'Child' ? 35 : 10,
                        cabin: 'Y', prbd: (fare.split('-')[0] || 'K'), cl: (fare.split('-')[1] || fare), web: rr() < .12 ? 'Eco Friendly' : '', ticket: x.ticket, bag: kind === 'Infant' ? '10Kg' : '30Kg',
                        status: status, flag: flag, ptag: ptag, agency: p.agencyText || AGENCY[ri(AGENCY.length)], dir: p.status === 'Return Flight' ? 'Inbound' : 'Outbound',
                        conn: conn ? 'To:BS' + (200 + ri(100)) + 'I01' + MON[(MON.indexOf(dm[2]) + 0) % 12] + 'DAC' + 'MAAD' + 'K1 ' + (10000000 + ri(89999999)) : '', invalidConn: conn && rr() < .5,
                        ssr: ssr, contact: '+880 1' + (3 + ri(7)) + ri(10) + ri(10) + ri(10) + ri(10) + ri(10) + ri(10) + ri(10) + ri(10) + ' · ' + x.name.split(' ')[0].toLowerCase() + '@mail.com', cancelled: !!p.cancelled, moved: movedIds.includes(p.id) });
                });
            });
            const onFlight = rows.filter(r => !r.moved);       // passengers moved to another flight are no longer on this one
            const movedOut = rows.filter(r => r.moved && !r.cancelled).length;
            let delta = {}; try { delta = JSON.parse(localStorage.getItem('tpDestDelta') || '{}'); } catch (e) {}
            const inbound = delta[fl.flight + '|' + fl.route + '|' + (dm[1] + dm[2] + dm[3])] || 0;

            // ---------- filters ----------
            const ssrCodes = Array.from(new Set(onFlight.map(r => r.ssr).filter(Boolean))).sort();
            const SSR_LIST = [['ADTK', 'Advise if ticketed'], ['AOXY', 'Airline Supplied Oxygen'], ['AUTK', 'Used to authorise another subscriber, not in control of the booking'], ['AVIH', 'Animal In Hold'], ['AVML', 'Asian Vegetarian Meal'], ['BBML', 'Infant/Baby Food'], ['BIKE', 'Bicycle'], ['BLML', 'Bland/Soft Meal'], ['BLND', 'Blind Passenger'], ['BSCT', 'Bassinet / Carrycot / Baby Basket'], ['BULK', 'Bulky Baggage'], ['CBBG', 'Extra seat for cabin baggage'], ['CHLD', 'Child SSR Code'], ['CHML', 'Child Meal'], ['CLID', 'Client identification'], ['COUR', 'Courier'], ['CRUZ', 'Cruise Passenger'], ['DBML', 'Diabetic meal'], ['DEAF', 'Deaf Passenger'], ['DOCS', 'Travel document information'], ['FPML', 'Fruit Platter Meal'], ['GFML', 'Gluten Free Meal'], ['HNML', 'Hindu Meal'], ['INFT', 'Infant'], ['KSML', 'Kosher Meal'], ['LFML', 'Low Fat Meal'], ['MOML', 'Moslem Meal'], ['PETC', 'Animal in Cabin'], ['SPML', 'Special Meal'], ['UMNR', 'Unaccompanied Minor'], ['VGML', 'Vegetarian Meal'], ['WCHC', 'Wheelchair - Cabin seat'], ['WCHR', 'Wheelchair (ramp)'], ['WCHS', 'Wheelchair - Steps'], ['XBAG', 'Excess baggage']];
            const COUPONS = [['all', 'All statuses'], ['issued', 'Coupon issued'], ['option', 'Option (Non issued)'], ['optissued', 'Option or issued coupon'], ['notissued', 'Not issued coupon'], ['default', 'Issued option and WL coupon'], ['cancelled', 'Cancelled coupon'], ['waiting', 'Waiting list bookings'], ['voided', 'Confirmed segment with voided coupon'], ['pnrmod', 'PNR in the process of modification'], ['gdsmod', 'GDS PNR in the process of modification'], ['partner', 'Partner control'], ['itin', 'Itinerary cancelled'], ['noshow', 'No Show']];
            const PTYPES = [['adult', 'Adult(s)'], ['staff', 'Airline Staff(s)'], ['child', 'Child(ren)'], ['child5', 'Child(ren) Below 5 years'], ['hajj', 'HAJJ Passenger'], ['infant', 'Infant(s)'], ['infantseat', 'Infant(s) with seat'], ['mvadult', 'Maldivian National - Adult(s)'], ['mvchild', 'Maldivian National - Child(ren)'], ['mvinfant', 'Maldivian National - Infant(s)'], ['twoseats', 'Passenger occupying two seats'], ['stretcher', 'Stretcher - Passenger'], ['um', 'Unaccompanied Minor']];
            $('plSsr').innerHTML = '<option value="">-- SSR code --</option><option disabled>-----------------</option><option value="__all">All SSR</option><option disabled>- SSR List</option>' + SSR_LIST.map(s => '<option value="' + s[0] + '">' + (s[0] === 'AOXY' ? 'AOXY-' : '-' + s[0] + '- ') + esc(s[1]) + '</option>').join('');
            $('plCoupon').innerHTML = COUPONS.map(c => '<option value="' + c[0] + '"' + (c[0] === 'default' ? ' selected' : '') + '>' + esc(c[1]) + '</option>').join('');
            $('plType').innerHTML = '<option value="">Passenger type</option><option disabled>-----------------</option>' + PTYPES.map(c => '<option value="' + c[0] + '">' + esc(c[1]) + '</option>').join('');
    // custom drop-downs that look like the reference: cyan highlight, optional search box; the hidden <select> keeps the value
            function enhance(sel, withSearch) {
                sel.style.display = 'none';
                const wrap = document.createElement('div'); wrap.className = 'pl-dd';
                wrap.innerHTML = '<button type="button" class="pl-ddbtn"><span></span><i class="fa-solid fa-caret-down"></i></button><div class="pl-ddpanel">' + (withSearch ? '<input class="pl-ddsearch" type="text" autocomplete="off">' : '') + '<div class="pl-ddlist"></div></div>';
                sel.after(wrap);
                const btn = wrap.querySelector('.pl-ddbtn'), label = btn.querySelector('span'), panel = wrap.querySelector('.pl-ddpanel'), list = wrap.querySelector('.pl-ddlist'), search = wrap.querySelector('.pl-ddsearch');
                const build = f => { list.innerHTML = Array.from(sel.options).filter(o => !f || o.textContent.toLowerCase().includes(f)).map(o => o.disabled && /^-+$/.test(o.textContent.trim()) ? '<div class="pl-ddline"></div>' : o.disabled ? '<div class="pl-dditem pl-ddsep">' + esc(o.textContent) + '</div>' : '<div class="pl-dditem' + (o.value === sel.value ? ' sel' : '') + '" data-v="' + esc(o.value) + '">' + esc(o.textContent) + '</div>').join(''); };
                const sync = () => { label.textContent = sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].textContent : ''; };
                sel.addEventListener('change', sync);
                btn.addEventListener('click', function (e) { e.stopPropagation(); document.querySelectorAll('.pl-ddpanel.open').forEach(x => { if (x !== panel) x.classList.remove('open'); }); const open = panel.classList.toggle('open'); if (open) { const r = btn.getBoundingClientRect(); panel.classList.toggle('up', innerHeight - r.bottom < 320 && r.top > innerHeight - r.bottom); build(''); if (search) { search.value = ''; search.focus(); } const s = list.querySelector('.sel'); if (s) s.scrollIntoView({ block: 'nearest' }); } });
                list.addEventListener('click', function (e) { const it = e.target.closest('[data-v]'); if (!it) return; sel.value = it.dataset.v; sync(); panel.classList.remove('open'); sel.dispatchEvent(new Event('change')); });
                if (search) search.addEventListener('input', () => build(search.value.trim().toLowerCase()));
                document.addEventListener('click', e => { if (!wrap.contains(e.target)) panel.classList.remove('open'); });
                sync();
            }
            enhance($('plSsr'), true); enhance($('plCoupon'), false); enhance($('plType'), false);
            $('plLeg').innerHTML = '<option value="">' + dep + ' - ' + arr + '</option>';
            let sortKey = 'nr', sortDir = 1, mode = 'leg';
            function visible() {
                const ssr = $('plSsr').value, cp = $('plCoupon').value, ty = $('plType').value, inv = $('plInvalid').checked, q = $('plQ').value.trim().toLowerCase();
                return onFlight.filter(r => {
                    if (q && !(r.title + ' ' + r.name + ' ' + r.pnr.code + ' ' + (r.pnr.gds || '') + ' ' + r.ticket + ' ' + r.passport + ' ' + r.agency + ' ' + r.status + ' ' + (r.ssr || '')).toLowerCase().includes(q)) return false;
                    const s = r.status, act = !r.cancelled;
                    const okCp = cp === 'all' ? true : cp === 'issued' ? act && /^Issued/.test(s) : cp === 'option' ? act && /^Option/.test(s) : cp === 'optissued' ? act && /^(Issued|Option)/.test(s)
                        : cp === 'notissued' ? act && /^(Option|Booked|Waiting)/.test(s) : cp === 'cancelled' || cp === 'voided' ? r.cancelled : cp === 'itin' ? false
                        : cp === 'waiting' ? act && r.flag === 'wl' : cp === 'pnrmod' || cp === 'gdsmod' || cp === 'partner' || cp === 'noshow' ? act && r.flag === cp : act;   // default: issued, option and waiting-list coupons
                    if (!okCp) return false;
                    if (ty) { if (ty === 'adult' || ty === 'child' || ty === 'infant') { if (r.kind.toLowerCase() !== ty) return false; } else if (r.ptag !== ty) return false; }
                    if (ssr) { if (ssr === '__all') { if (!r.ssr) return false; } else if (r.ssr !== ssr) return false; }
                    if (inv && !r.invalidConn) return false;
                    return true;
                });
            }
            const KEYS = { nr: r => r.nr, name: r => r.name, cabin: r => r.cabin, prbd: r => r.prbd, cl: r => r.cl, web: r => r.web, ticket: r => r.ticket, seat: r => '', bag: r => r.bag, pnr: r => r.pnr.code, leg: r => dep + arr, status: r => r.status, agency: r => r.agency, dir: r => r.dir };
            function render() {
                const info = $('plInfo').checked, list = visible().slice().sort((a, b) => {
                    const x = String(KEYS[sortKey](a) == null ? '' : KEYS[sortKey](a)), y = String(KEYS[sortKey](b) == null ? '' : KEYS[sortKey](b));
                    return (x.localeCompare(y, undefined, { numeric: true, sensitivity: 'base' }) * sortDir) || (a.nr - b.nr);   // natural order (2 before 10, 30Kg before 100Kg), ties keep the Nr. order
                });
                document.querySelectorAll('#plHead [data-k]').forEach(b => b.classList.toggle('on', b.dataset.k === sortKey && +b.dataset.d === sortDir));
                $('plBody').innerHTML = list.length ? list.map(function (r) {
                    return '<tr' + (r.cancelled ? ' class="pl-cancel"' : '') + '><td class="pl-nr">' + r.nr + '</td>' +
                        '<td class="pl-name"><div><i class="fa-regular fa-user"></i><b>' + esc(r.title) + '&nbsp; ' + esc(r.name) + ' ' + r.code + ' - ' + r.gender + '</b></div>' +
                        '<div><i class="fa-solid fa-cake-candles"></i>Born on: ' + esc(r.dob) + '</div><div><i class="fa-solid fa-passport"></i>Passport No.:' + esc(r.passport) + '</div>' +
                        (r.conn ? '<div><i class="fa-solid fa-plane-departure"></i>' + esc(r.conn) + '</div>' : '') + (r.ssr ? '<div><i class="fa-solid fa-bell-concierge"></i>SSR: ' + r.ssr + '</div>' : '') +
                        (info ? '<div class="pl-contact"><i class="fa-solid fa-phone"></i>' + esc(r.contact) + '</div>' : '') + '<div class="pl-w">' + r.weight + ' Kg</div></td>' +
                        '<td>' + r.cabin + '</td><td>' + esc(r.prbd) + '</td><td>' + esc(r.cl) + '</td><td>' + esc(r.web) + '</td><td class="pl-tkt">TKNE:<br>' + esc(r.ticket) + '</td><td></td><td>' + r.bag + '</td>' +
                        '<td><button type="button" class="pl-pnr" data-pnr="' + esc(r.pnr.code) + '" title="Open this PNR">' + esc(r.pnr.code) + '</button><div class="pl-gds">' + esc(r.pnr.gds || '') + '</div></td><td>' + dep + '<br>' + arr + '</td><td>' + esc(r.status).replace(' (', '<br>(') + '</td>' +
                        '<td class="pl-ag">' + esc(r.agency) + '</td><td>' + r.dir + '</td></tr>';
                }).join('') : '<tr><td colspan="14" class="pl-empty"><i class="fa-regular fa-folder-open"></i>No passengers match your search.</td></tr>';
                // totals
                const act = list.filter(r => !r.cancelled), men = act.filter(r => r.kind === 'Adult' && r.gender === 'M'), women = act.filter(r => r.kind === 'Adult' && r.gender === 'F');
                const kids = act.filter(r => r.kind === 'Child'), babies = act.filter(r => r.kind === 'Infant'), sum = a => a.reduce((s, r) => s + r.weight, 0);
                const wm = sum(men), wf = sum(women), wc = sum(kids) + sum(babies);
                $('plWeights').innerHTML = [['Weight male', '0.00 / ' + wm.toFixed(2)], ['Weight children', '0.00 / ' + wc.toFixed(2)], ['Weight female', '0.00 / ' + wf.toFixed(2)], ['Total weight pax', '0.00 / ' + (wm + wf + wc).toFixed(2)]].map(x => '<div class="pl-srow"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>').join('');
                $('plCounts').innerHTML = [['- Adults:', men.length + women.length], ['of which:', ''], ['- Men:', men.length], ['- Women:', women.length], ['- Children:', kids.length], ['- Babies:', babies.length], ['- Others:', 0], ['PNL', act.length], ['- Inbound transfer:', inbound], ['- Outbound transfer:', movedOut]]
                    .map(x => '<div class="pl-srow' + (x[0] === 'of which:' ? ' pl-sub' : '') + '"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>').join('');
                // SSR table
                const counts = {}; act.forEach(r => { if (r.ssr) counts[r.ssr] = (counts[r.ssr] || 0) + 1; });
                $('plSsrRows').innerHTML = Object.keys(counts).length ? Object.keys(counts).sort().map(c => '<tr><td>' + c + '</td><td>' + esc(SSRS[c]) + '</td><td>' + counts[c] + '</td></tr>').join('') : '<tr><td colspan="3" class="pl-none">No special service requests on this flight</td></tr>';
                $('plCount').textContent = list.length + (list.length === 1 ? ' passenger' : ' passengers');
                $('plPnl').textContent = buildPnl(act);
            }
            function buildPnl(act) {
                const L = ['PNL', fl.flight + '/' + dm[1] + dm[2] + '.' + dep + '-' + arr + '.PART1', '-' + arr + pad(act.length).padStart(3, '0') + 'Y'];
                act.forEach((r, i) => { const nm = r.name.split(' '); L.push((i + 1) + nm[0] + '/' + nm.slice(1).join(' ') + r.title.replace('.', '').toUpperCase(), '.L/' + (r.pnr.gds || '') + '/BS', '.R/TKNE HK1 ' + r.ticket); });
                L.push('ENDPNL'); return L.join('\n');
            }

            // ---------- wiring ----------
            document.querySelectorAll('#plHead [data-k]').forEach(b => {
                b.title = +b.dataset.d > 0 ? 'Sort ascending (A → Z, low → high)' : 'Sort descending (Z → A, high → low)';
                b.addEventListener('click', function () {
                    if (sortKey === this.dataset.k && sortDir === +this.dataset.d) { sortKey = 'nr'; sortDir = 1; }   // click the active arrow again to clear the sort
                    else { sortKey = this.dataset.k; sortDir = +this.dataset.d; }
                    render();
                });
            });
            render();
            ['plSsr', 'plCoupon', 'plType', 'plLeg'].forEach(id => $(id).addEventListener('change', render));
            ['plInfo', 'plInvalid'].forEach(id => $(id).addEventListener('change', render));
            $('plQ').addEventListener('input', function () { $('plQ').parentNode.classList.toggle('has', !!this.value); render(); });
            $('plQx').addEventListener('click', function () { $('plQ').value = ''; $('plQ').parentNode.classList.remove('has'); $('plQ').focus(); render(); });
            $('plQ').addEventListener('keydown', e => { if (e.key === 'Enter') render(); });
            $('plSearchBtn').addEventListener('click', render);
            $('plResetBtn').addEventListener('click', function () {
                $('plSsr').value = ''; $('plCoupon').value = 'default'; $('plType').value = ''; $('plInvalid').checked = false; $('plInfo').checked = false;
                $('plQ').value = ''; $('plQ').parentNode.classList.remove('has'); sortKey = 'nr'; sortDir = 1;
                ['plSsr', 'plCoupon', 'plType'].forEach(id => $(id).dispatchEvent(new Event('change')));   // also refreshes the custom drop-down labels
            });
            $('plPrintBtn').addEventListener('click', () => window.print());
            function setMode(m) { mode = m; $('plBtnLeg').classList.toggle('on', m === 'leg'); $('plBtnPnl').classList.toggle('on', m === 'pnl'); $('plTable').style.display = m === 'leg' ? '' : 'none'; $('plPnlBox').style.display = m === 'pnl' ? 'block' : 'none'; }
            $('plBtnLeg').addEventListener('click', () => setMode('leg')); $('plBtnPnl').addEventListener('click', () => setMode('pnl'));
            $('plCopyPnl').addEventListener('click', function () { const b = this; (navigator.clipboard ? navigator.clipboard.writeText($('plPnl').textContent) : Promise.reject()).then(() => { b.innerHTML = '<i class="fa-solid fa-check"></i> Copied'; setTimeout(() => b.innerHTML = '<i class="fa-regular fa-copy"></i> Copy', 1500); }).catch(() => {}); });
            $('plCloseBtn').addEventListener('click', function () { window.close(); setTimeout(function () { location.href = 'flight-lists.html'; }, 150); });
    // the PNR button opens the booking in the admin module's New PNR page (its own tab)
            $('plBody').addEventListener('click', function (e) {
                const b = e.target.closest('button[data-pnr]'); if (!b) return;
                const mine = rows.filter(r => r.pnr.code === b.dataset.pnr), first = mine[0]; if (!first) return;
                const agency = first.agency.replace(/^TA:\s*(\d+\s+)?/, '').trim();
                const states = mine.map(r => r.status);
                const status = first.pnr.cancelled ? 'Cancelled' : states.every(s => /^Issued/.test(s)) ? 'Issued' : 'Option';
                const flightAt = new Date(+('20' + dm[3]), Math.max(0, MON.indexOf(dm[2])), +dm[1], +tm[1], +tm[2], 0);
                const rec = { pnrCode: first.pnr.code, crs: first.pnr.gds || '', passengers: mine.map(r => r.name.toUpperCase()), ticketNumbers: mine.map(r => r.ticket), status: status,
                    flightCode: fl.flight.replace(/^BS/, 'BS '), flightDateTime: flightAt, originCode: dep, destCode: arr, prbd: first.prbd, customer: agency || 'Travel Agency',
                    creationDateGMT: new Date(flightAt.getTime() - 20 * 86400000), timeLimitGMT: new Date(flightAt.getTime() - 2 * 86400000) };
                window.open('../PSS Admin Module/users.html?page=new-pnr&openView=book&data=' + encodeURIComponent(JSON.stringify(rec)), '_blank');
            });
            setMode('leg'); render();
        })();
    ;

        window.addEventListener('load', function () {   // after the Flight List script has built and saved flightData
            const q = new URLSearchParams(location.search);
            if (q.get('seatmap') !== 'true') return;               // only the seat map tab shows this view
            const view = document.getElementById('smView');
            view.style.display = 'flex';
            document.body.style.overflow = 'hidden';

            let all = []; try { all = JSON.parse(localStorage.getItem('flightData') || '[]'); } catch (e) {}
            const fl = all.find(f => String(f.id) === q.get('id')) || all[0];
            if (!fl) { view.innerHTML = '<div style="margin:auto;color:#64748b;">Flight data not found. Open the seat map from the Flight List.</div>'; return; }
            const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

            // ----- cabin layout per aircraft -----
            const LAYOUTS = [
                { re: /ATR/i,   groups: ['AC', 'DF'],           exits: [9],      pref: 3 },
                { re: /A330/i,  groups: ['AB', 'CDEF', 'GH'],   exits: [14, 15], pref: 6,
                  blank: [6, 18, 27, 37],   // empty rows (no seats) left after these rows: class divider galley/lavs, mid-cabin lavs between the doors, and the aft galley area
                  skip: ['E10', 'D24', 'E38', 'D18', 'E30', 'D40', 'E20', 'D34'] },   // centre seats left out of different rows so the last row is full (only as many as needed, e.g. 436 seats = 55 full rows of 8 minus 4)
                { re: /.*/,     groups: ['ABC', 'DEF'],         exits: [12, 13], pref: 5,
                  blank: [5, 25],   // empty rows (no seats): front galley/lav divider after the preferred rows, and the aft galley area
                  skip: ['B1', 'E6', 'B26', 'E20', 'B10'] }   // seats left out of different rows so the last row is full (only as many as needed)
            ];
            const lay0 = LAYOUTS.find(l => l.re.test(fl.aircraftModel || ''));
            const cap = parseInt(fl.capacity, 10) || 150;
            const small = cap < 100 && lay0.groups.join('').length > 4;   // under 100 seats: never more than 4 seat columns, so add rows instead
            const lay = small ? Object.assign({}, lay0, { groups: ['AC', 'DF'], blank: null }) : lay0;
            const letters = lay.groups.join(''), perRow = letters.length;
            const total = Math.max(perRow, cap);
            const skipN = lay.skip && !small ? (perRow - total % perRow) % perRow : 0, skip = new Set((lay.skip || []).slice(0, skipN));   // e.g. 189 seats = 32 full rows of 6 minus 3 seats removed from 3 different rows
            const rows = Math.ceil((total + skip.size) / perRow);
            if (small) lay.exits = [Math.max(4, Math.round(rows * 0.4))];
            const edge = new Set([letters[0], letters[letters.length - 1]]);
            const aisleNext = new Set(); lay.groups.forEach((g, i) => { if (i > 0) aisleNext.add(g[0]); if (i < lay.groups.length - 1) aisleNext.add(g[g.length - 1]); });
            const seats = {}; let n = 0;
            for (let r = 1; r <= rows; r++) for (const c of letters) {
                if (skip.has(c + r)) continue;
                if (n >= total) break; n++;
                seats[c + r] = { id: c + r, row: r, col: c, kind: lay.exits.includes(r) ? 'xit' : (r <= lay.pref ? 'pref' : 'std'), pos: edge.has(c) ? 'Window' : (aisleNext.has(c) ? 'Aisle' : 'Middle') };
            }
            const ids = Object.keys(seats);
            const kindName = k => ({ std: 'Standard', pref: 'Preferred', xit: 'Exit row' }[k]);

            // ----- deterministic passenger manifest from the flight's booked / ticketed numbers -----
            const key = [fl.flight, fl.route, fl.day].join('|');
            let h = 2166136261; for (const ch of key + fl.id) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
            const rnd = () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
            const pick = a => a[Math.floor(rnd() * a.length)];
            const FIRST = ['HOMAYON', 'JASIM', 'RAHIM', 'KARIM', 'SABINA', 'NASRIN', 'FARHANA', 'TANVIR', 'MIZANUR', 'SHAHIN', 'RUMANA', 'IMRAN', 'ASHRAF', 'SULTANA', 'MONIR', 'DELWAR', 'AKTER', 'FATEMA', 'SOHEL', 'NURUL'];
            const LAST = ['MD', 'UDDIN', 'HOSSAIN', 'AHMED', 'KHAN', 'BEGUM', 'ISLAM', 'RAHMAN', 'CHOWDHURY', 'MIA', 'BEPARI', 'SIDDIQUE', 'AKTER'];
            const CLS = ['Q', 'Q', 'Y', 'M', 'K', 'L', 'B', 'H', 'V'];
            const alnum = (len, set) => Array.from({ length: len }, () => set[Math.floor(rnd() * set.length)]).join('');
            const pnr6 = () => { let s; do { s = alnum(6, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'); } while (!/\d/.test(s) || !/[A-Z]/.test(s)); return s; };   // PNR: 6 characters, always letters and digits mixed
            const usedN = Math.min(ids.length - 4, (+fl.booked || 0) + (+fl.ticketed || 0) + (+fl.notTicketed || 0));
            const order = ids.slice(); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
            const pax = [], seated = Math.round(usedN * 0.82);
            for (let i = 0; i < usedN; i++) {
                const f = pick(FIRST), l1 = pick(LAST), l2 = rnd() < .35 ? ' ' + pick(LAST) : '', r = rnd();
                pax.push({ id: 'P' + i, title: /SABINA|NASRIN|FARHANA|RUMANA|SULTANA|FATEMA/.test(f) ? (rnd() < .5 ? 'Mrs.' : 'Ms.') : 'Mr.', name: f + ' ' + l1 + l2, cls: pick(CLS),
                    coupon: '4090' + alnum(4, '0123456789'), pnr: pnr6(), type: r < .07 ? 'CHD' : 'ADT', assist: r > .95, seat: i < seated ? order[i] : null });
            }
            const blk0 = order.slice(usedN, usedN + 2);

            // ----- committed state (saved in this browser) + working copy (pending until Confirm) -----
            const STORE = 'seatAllocation';
            const loadAll = () => { try { return JSON.parse(localStorage.getItem(STORE) || '{}'); } catch (e) { return {}; } };
            const saved = loadAll()[key] || {};
            const committed = {
                assign: Object.assign(Object.fromEntries(pax.map(p => [p.id, p.seat])), saved.assign || {}),
                blocked: saved.blocked || blk0,
                reasons: saved.reasons || (saved.blocked ? {} : Object.fromEntries(blk0.map(id => [id, 'C']))),
                auto: Array.isArray(saved.auto) && saved.auto.length ? saved.auto : [{ id: 'R0', active: false, reason: '', zones: '', rows: '', letters: '', lfOn: false, lf: '', timeOn: false, tmode: 'hours', hours: '' }],   // one empty rule is always there, open
                rules: Object.assign({ minor: true, assist: true, chars: [] }, saved.rules || {})
            };
            const clone = c => JSON.parse(JSON.stringify(c));
            let work = clone(committed);
            const st = { hl: new Set(), mode: 'alloc', sel: null, pickSeat: '', swapA: '', swapB: '', search: '', zoom: 1, rl: { q: '', open: { chars: true, restr: false } }, ropen: {}, rdd: { id: null, q: '' }, blk: { action: 'block', type: 'seat', val: '', reason: '', open: false, q: '' } };
            work.auto.forEach(r => { st.ropen[r.id] = true; });   // rule forms start open
            const rank = p => !work.assign[p.id] ? 1 : (work.assign[p.id] !== committed.assign[p.id] ? 0 : 2);   // 0 pending (newest first), 1 no seat, 2 confirmed
            const seatSeq = {}; let seqN = 0;   // order of allocation in this session, newest listed first
            const paxById = Object.fromEntries(pax.map(p => [p.id, p]));
            const seatOwner = (w, id) => pax.find(p => w.assign[p.id] === id);

            const stateOf = id => work.blocked.includes(id) ? 'blk' : (seatOwner(work, id) ? 'occ' : 'free');
            const changed = id => (work.blocked.includes(id) !== committed.blocked.includes(id)) ||
                ((seatOwner(work, id) || {}).id !== (seatOwner(committed, id) || {}).id);
            const dirty = () => JSON.stringify(work) !== JSON.stringify(committed);
            const violates = (p, id) => {
                const s = seats[id]; if (!s || s.kind !== 'xit') return '';
                if (work.rules.minor && p.type !== 'ADT') return p.name + ' is a child - exit row seats are for adults only';
                if (work.rules.assist && p.assist) return p.name + ' needs assistance (WCHR) - not allowed in an exit row';
                return '';
            };

            const dot = (cls, extra) => '<i class="sm-seat ' + cls + '" style="width:16px;height:16px;border-radius:4px;cursor:default;' + (extra || '') + '"></i>';
            view.innerHTML =
                '<div class="sm-head"><div class="sm-ico"><i class="fa-solid fa-plane" style="transform:rotate(45deg)"></i></div>' +
                    '<div class="sm-title">Seat Map · ' + esc(fl.flight) + '/E<small>' + esc(fl.route) + ' · ' + esc(fl.day) + ' · ' + esc(fl.time) + ' · ' + esc(fl.aircraftModel) + ' (' + esc(fl.aircraftReg) + ')</small></div>' +
                    '<div class="sm-stats" id="smStats"></div>' +
                    '<button class="sm-close" id="smClose"><i class="fa-solid fa-xmark"></i> Close</button></div>' +
                '<div class="sm-body"><div class="sm-card sm-mapcard">' +
                    '<div class="sm-toolbar"><div class="sm-legend" style="margin-left:0"><span data-hl="avail">' + dot('') + 'Available</span><span data-hl="pref">' + dot('pref') + 'Preferred</span><span data-hl="xit">' + dot('xit') + 'Exit row</span><span data-hl="sel">' + dot('sel') + 'Selected</span><span data-hl="occ">' + dot('occ') + 'Allocated</span><span data-hl="blk">' + dot('blk') + 'Blocked</span><span data-hl="chg"><span style="color:#1558f6">&#9679;</span> Unconfirmed change</span></div><div class="sm-zoom"><button id="smZm" title="Zoom out"><i class="fa-solid fa-minus"></i></button><span id="smZv">100%</span><button id="smZp" title="Zoom in"><i class="fa-solid fa-plus"></i></button></div></div>' +
                    '<div class="sm-scroll"><div class="sm-plane" id="smPlane"></div></div><div class="sm-log" id="smLog"></div></div>' +
                '<div class="sm-card sm-side"><div class="sm-scrollside" id="smSide"></div>' +
                    '<div class="sm-chg" id="smChg" style="display:none"></div>' +
                    '<div class="sm-actions"><button class="sm-cancel" id="smCancel"><i class="fa-solid fa-xmark"></i> Cancel selection</button><button class="sm-confirm" id="smConfirm"><i class="fa-solid fa-check"></i> Confirm</button></div></div></div>' +
                '<div class="sm-modal" id="smModal"></div><div class="sm-toasts" id="smToasts"></div>';
            const $ = id => document.getElementById(id);
            // allocation activity panel: hidden until a seat is allocated / removed, stays open until closed
            const actLog = [];
            function drawLog() {
                const el = $('smLog'); if (!el) return;
                el.classList.toggle('show', actLog.length > 0);
                if (!actLog.length) { el.innerHTML = ''; return; }
                el.innerHTML = '<div class="lh"><i class="fa-solid fa-list-check" style="color:#1558f6"></i><b>Activity</b><span class="n">' + actLog.length + '</span><button id="smLogX" title="Close"><i class="fa-solid fa-xmark"></i></button></div><div class="lb">' +
                    actLog.map(a => '<div class="li ' + a.k + '"><span class="ic"><i class="fa-solid ' + ({ add: 'fa-chair', rem: 'fa-xmark', mov: 'fa-arrows-left-right', blk: 'fa-ban', rel: 'fa-lock-open', rule: 'fa-clock', cfg: 'fa-gear' }[a.k]) + '"></i></span><div class="tx"><b>' + esc(a.t) + '</b><span>' + esc(a.x) + '</span></div><time>' + a.at + '</time></div>').join('') + '</div>';
                $('smLogX').onclick = () => { actLog.length = 0; drawLog(); };
            }
            function logAct(k, t, x) {
                const d = new Date(), p2 = n => String(n).padStart(2, '0');
                actLog.unshift({ k, t, x, at: p2(d.getHours()) + ':' + p2(d.getMinutes()) });
                drawLog();
            }
            const paxTxt = p => p.title + ' ' + p.name + ' · PNR ' + p.pnr;
            // notification cards (top right): colour-coded, auto-dismiss with a progress bar, can be closed
            function toast(msg, bad, title) {
                if (!bad) return;   // confirmations / info messages are not shown; only "action not allowed" warnings
                const box = $('smToasts'), el = document.createElement('div');
                const kind = bad ? 'err' : 'ok', ico = bad ? 'fa-triangle-exclamation' : 'fa-circle-check';
                el.className = 'sm-t ' + kind;
                el.innerHTML = '<div class="ic"><i class="fa-solid ' + ico + '"></i></div><div class="tx"><b>' + esc(title || (bad ? 'Action not allowed' : 'Done')) + '</b><span>' + esc(msg) + '</span></div><button class="x" title="Close"><i class="fa-solid fa-xmark"></i></button><i class="bar"></i>';
                const kill = () => { el.classList.add('out'); setTimeout(() => el.remove(), 250); };
                el.querySelector('.x').onclick = kill;
                box.appendChild(el);
                while (box.children.length > 3) box.firstChild.remove();
                setTimeout(kill, bad ? 4200 : 3400);
            }

            const turbo = /ATR|Dash|DHC/i.test(fl.aircraftModel || '') ? ' tp' : '';   // turboprop aircraft get propeller engines instead of jet engines
            // top view of a turboprop: spinning propeller disc with blades and spinner, air intake, nacelle with exhaust stacks tapering aft
            const tpEngine = '<svg viewBox="0 0 60 150" width="60" height="150" aria-hidden="true"><defs>' +
                '<linearGradient id="smEn" x1="0" x2="1"><stop offset="0" stop-color="#8d9db6"/><stop offset=".35" stop-color="#f4f8fd"/><stop offset=".65" stop-color="#dfe7f2"/><stop offset="1" stop-color="#8190aa"/></linearGradient>' +
                '<linearGradient id="smSp" x1="0" x2="1"><stop offset="0" stop-color="#2b3a52"/><stop offset=".4" stop-color="#8fa0ba"/><stop offset="1" stop-color="#2b3a52"/></linearGradient>' +
                '<radialGradient id="smDs"><stop offset="0" stop-color="#94a3b8" stop-opacity=".45"/><stop offset=".7" stop-color="#94a3b8" stop-opacity=".18"/><stop offset="1" stop-color="#94a3b8" stop-opacity="0"/></radialGradient></defs>' +
                '<path d="M20 25 H40 C42.5 25 43.5 31 43.5 40 L43.5 92 C43.5 112 38.5 130 32.5 142 Q30 146 27.5 142 C21.5 130 16.5 112 16.5 92 L16.5 40 C16.5 31 17.5 25 20 25 Z" fill="url(#smEn)" stroke="#8a9ab3" stroke-width=".8"/>' +
                '<rect x="12.5" y="70" width="5" height="18" rx="2.2" fill="#5b6b84"/><rect x="42.5" y="70" width="5" height="18" rx="2.2" fill="#5b6b84"/>' +
                '<path d="M16.8 52 H43.2 M16.8 100 H43.2 M30 44 V132" stroke="#9fb0c8" stroke-width=".7" fill="none" opacity=".8"/>' +
                '<ellipse cx="30" cy="26" rx="11" ry="3.2" fill="#3a4a63"/><ellipse cx="30" cy="25.6" rx="8.4" ry="2" fill="#1f2b3f"/>' +
                '<ellipse cx="30" cy="14" rx="29" ry="9" fill="url(#smDs)"/>' +
                '<path d="M30 13 C21 11 9 11.5 1.5 14 C9 16.2 21 16 30 15 Z M30 13 C39 11 51 11.5 58.5 14 C51 16.2 39 16 30 15 Z" fill="#111c2e" opacity=".88"/>' +
                '<path d="M30 3 C34 8 36.5 15 36.5 24 L23.5 24 C23.5 15 26 8 30 3 Z" fill="url(#smSp)" stroke="#1f2b3f" stroke-width=".6"/></svg>';
            function drawMap() {
                const hdr = '<div class="sm-row sm-cols nowin">' + lay.groups.map((g, i) => (i ? '<div class="sm-aisle"></div>' : '') + '<div class="sm-group">' + [...g].map(c => '<div class="sm-c">' + c + '</div>').join('') + '</div>').join('') + '</div>';
                let html = '<div class="sm-wing l" id="smWingL"></div><div class="sm-wing r" id="smWingR"></div>' +
                    '<div class="sm-engine l' + turbo + '" id="smEngL">' + (turbo ? tpEngine : '') + '</div><div class="sm-engine r' + turbo + '" id="smEngR">' + (turbo ? tpEngine : '') + '</div>' +
                    (perRow >= 8 ? '<div class="sm-engine l e2" id="smEng2L"></div><div class="sm-engine r e2" id="smEng2R"></div>' : '') +
                    '<div class="sm-stab l" id="smStabL"></div><div class="sm-stab r" id="smStabR"></div>' +
                    '<div class="sm-fuse"><div class="sm-nose"><div class="sm-cockpit"><svg viewBox="0 0 140 48" width="140" height="48" aria-hidden="true"><defs><linearGradient id="smGf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16263d"/><stop offset="1" stop-color="#3b4c66"/></linearGradient><linearGradient id="smGg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f2748"/><stop offset=".55" stop-color="#2f5f9c"/><stop offset="1" stop-color="#8db8e8"/></linearGradient><linearGradient id="smGs" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><path d="M2 40 Q70 -31 138 40 L128 47 Q70 20 12 47 Z" fill="url(#smGf)" stroke="#0b1424" stroke-width="1.2" stroke-linejoin="round"/><polygon points="8.5,35.6 11.4,33.0 14.2,30.6 17.1,28.3 20.0,26.1 27.1,39.2 24.7,40.2 22.2,41.2 19.8,42.3 17.3,43.4" fill="url(#smGg)" stroke="#0b1424" stroke-width=".8" stroke-linejoin="round"/><polygon points="23.0,23.9 27.8,20.8 32.5,17.9 37.3,15.5 42.0,13.3 46.0,33.6 41.9,34.5 37.9,35.6 33.8,36.8 29.7,38.2" fill="url(#smGg)" stroke="#0b1424" stroke-width=".8" stroke-linejoin="round"/><polygon points="45.1,12.1 50.9,10.2 56.8,8.8 62.6,7.9 68.5,7.5 68.7,31.0 63.7,31.2 58.7,31.6 53.6,32.2 48.6,33.0" fill="url(#smGg)" stroke="#0b1424" stroke-width=".8" stroke-linejoin="round"/><polygon points="71.5,7.5 77.4,7.9 83.2,8.8 89.1,10.2 94.9,12.1 91.4,33.0 86.4,32.2 81.3,31.6 76.3,31.2 71.3,31.0" fill="url(#smGg)" stroke="#0b1424" stroke-width=".8" stroke-linejoin="round"/><polygon points="98.0,13.3 102.7,15.5 107.5,17.9 112.2,20.8 117.0,23.9 110.3,38.2 106.2,36.8 102.1,35.6 98.1,34.5 94.0,33.6" fill="url(#smGg)" stroke="#0b1424" stroke-width=".8" stroke-linejoin="round"/><polygon points="120.0,26.1 122.9,28.3 125.8,30.6 128.6,33.0 131.5,35.6 122.7,43.4 120.2,42.3 117.8,41.2 115.3,40.2 112.9,39.2" fill="url(#smGg)" stroke="#0b1424" stroke-width=".8" stroke-linejoin="round"/><polygon points="48.6,10.9 54.2,9.3 50.0,32.8 45.2,33.8" fill="url(#smGs)" opacity=".8"/><polygon points="77.6,7.9 83.2,8.8 74.9,31.1 70.0,31.0" fill="url(#smGs)" opacity=".8"/><polygon points="27.2,21.1 30.9,18.8 33.3,37.0 30.0,38.1" fill="url(#smGs)" opacity=".6"/><polygon points="105.3,16.8 109.1,18.8 100.2,35.1 97.0,34.2" fill="url(#smGs)" opacity=".6"/><path d="M12 35 Q70 -22 128 35" fill="none" stroke="#5b6b85" stroke-width=".8" opacity=".7"/></svg></div></div>' +
                    '<div class="sm-door l" style="top:176px"><b>L1</b></div><div class="sm-door r" style="top:176px"><b>R1</b></div>' +
                    '<div class="sm-zone"><i class="fa-solid fa-mug-hot"></i> Front galley</div>' + hdr;
                const selSeat = st.sel ? work.assign[st.sel] : null, pv = new Set(st.mode === 'block' ? blkEval().pv : []);
                for (let r = 1; r <= rows; r++) {
                    const isX = lay.exits.includes(r);
                    html += '<div class="sm-row' + (isX ? ' exit nowin' : '') + '">' + (isX ? '<span class="sm-exit-tag l">EXIT</span><span class="sm-exit-tag r">EXIT</span>' : '') +
                        lay.groups.map((g, i) => (i ? '<div class="sm-aisle' + (st.mode === 'block' ? ' rowbtn' : '') + '" data-row="' + r + '"' + (st.mode === 'block' ? ' title="Block / release row ' + r + '"' : '') + '>' + r + '</div>' : '') + '<div class="sm-group">' + [...g].map(c => {
                            const s = seats[c + r]; if (!s) return '<div style="width:32px"></div>';
                            const state = stateOf(s.id), o = seatOwner(work, s.id);
                            let cls = state === 'free' ? (s.kind === 'std' ? '' : s.kind) : state;
                            if (s.id === selSeat || s.id === st.pickSeat || (st.mode === 'swap' && (s.id === norm(st.swapA) || s.id === norm(st.swapB)))) cls = 'sel';
                            else if (state === 'occ' && changed(s.id)) cls = 'sel pend';   // allocated but not confirmed yet: stays in "selected" look until Confirm
                            let hlc = '', hk = '';
                            if (st.hl.size) {
                                hk = (st.hl.has('sel') && /^sel/.test(cls)) ? 'sel' : (st.hl.has('avail') && state === 'free' && s.kind === 'std') ? 'avail' : (st.hl.has('pref') && state === 'free' && s.kind === 'pref') ? 'pref' : (st.hl.has('xit') && state === 'free' && s.kind === 'xit') ? 'xit' :
                                    (st.hl.has('occ') && state === 'occ') ? 'occ' : (st.hl.has('blk') && state === 'blk') ? 'blk' : (st.hl.has('chg') && changed(s.id)) ? 'chg' : '';
                                hlc = hk ? ' hl' : ' dim';
                            }
                            const tip = lbl(s.id) + ' · ' + s.pos + ' · ' + kindName(s.kind) + (o ? ' · ' + o.title + ' ' + o.name + ' · Class ' + o.cls + ' · PNR ' + o.pnr : state === 'blk' ? ' · Blocked · ' + reasonText(work.reasons[s.id]) : ' · Available');
                            const sc = (state === 'free' || state === 'occ') && cls !== 'sel' ? seatColor(s.id) : null;
                            const sty = sc ? ' style="background:' + sc.c + ';border-color:' + sc.c + ';color:' + (sc.light ? '#1f2937' : '#fff') + (state === 'occ' ? ';opacity:.85;font-weight:800' : '') + '"' : '';
                            const ctip = work.rules.chars.length ? ' · ' + seatChars(s.id).filter(k => work.rules.chars.includes(k)).join('/') : '';
                            return '<button class="sm-seat ' + cls + hlc + (changed(s.id) ? ' chg' : '') + (pv.has(s.id) ? ' pv' : '') + '"' + sty + (hk ? ' data-hk="' + hk + '"' : '') + ' data-id="' + s.id + '" title="' + esc(tip + ctip) + '">' + s.row + s.col + '</button>';
                        }).join('') + '</div>').join('') + '</div>';
                    if (lay.blank && lay.blank.includes(r) && r < rows) html += '<div class="sm-row nowin" style="height:20px"></div>';
                }
                html += '<div class="sm-zone" style="margin-top:12px"><i class="fa-solid fa-restroom"></i> Rear lavatories</div>' +
                    '<div class="sm-door l" style="bottom:256px"><b>L2</b></div><div class="sm-door r" style="bottom:256px"><b>R2</b></div><div class="sm-tail">' +
                        // tailplanes: fixed pixel size (like the main wings) so they never stretch with the cabin width
                        ['l', 'r'].map(s => '<svg class="tp ' + s + '" viewBox="-200 40 270 170" aria-hidden="true"><defs><linearGradient id="smTp' + s + '" gradientUnits="userSpaceOnUse" x1="26" y1="127" x2="-67" y2="164"><stop offset="0" stop-color="#e4ecf6" stop-opacity="0"/><stop offset=".3" stop-color="#e4ecf6" stop-opacity=".95"/><stop offset=".6" stop-color="#e0e8f2"/><stop offset="1" stop-color="#c3d0e1"/></linearGradient></defs>' +
                            '<polygon points="0,62 -150,118 -130,160 52,192" fill="url(#smTp' + s + ')"/>' +
                            '<polyline points="0,62 -150,118 -130,160 52,192" fill="none" stroke="#a3b6cf" stroke-width="1" stroke-linejoin="round" opacity=".75"/>' +
                            '</svg>').join('') +
                        // fuselage tail cone: scales with the cabin width, tapers to a small rounded tip with fin and exhaust
                        '<svg class="cone" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs>' +
                            '<linearGradient id="smTb" x1="0" x2="1"><stop offset="0" stop-color="#dfe8f4"/><stop offset=".18" stop-color="#fff"/><stop offset=".82" stop-color="#fff"/><stop offset="1" stop-color="#dfe8f4"/></linearGradient>' +
                            '<linearGradient id="smTv" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#c9d6e8" stop-opacity=".75"/></linearGradient></defs>' +
                            '<path d="M0 0 H100 V6 C100 20 90 44 78 66 L59 93 Q50 101 41 93 L22 66 C10 44 0 20 0 6 Z" fill="url(#smTb)"/>' +
                            '<path d="M0 0 H100 V6 C100 20 90 44 78 66 L59 93 Q50 101 41 93 L22 66 C10 44 0 20 0 6 Z" fill="url(#smTv)"/>' +
                            '<path d="M100 6 C100 20 90 44 78 66 L59 93 Q50 101 41 93 L22 66 C10 44 0 20 0 6" fill="none" stroke="#b9c8dc" stroke-width="1.2" vector-effect="non-scaling-stroke"/>' +
                            '<path d="M25 24 L42 74 M75 24 L58 74" fill="none" stroke="#dbe5f1" stroke-width="1" vector-effect="non-scaling-stroke"/>' +
                            '<path d="M50 4 L46.4 8 L47.4 44 L48.8 82 L50 84 Z" fill="#bccbdf"/><path d="M50 4 L53.6 8 L52.6 44 L51.2 82 L50 84 Z" fill="#9db1cb"/><path d="M50 4 L46.4 8 L47.4 44 L48.8 82 L50 84 L51.2 82 L52.6 44 L53.6 8 Z" fill="none" stroke="#8399b6" stroke-width="1" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><path d="M50 9 V80" stroke="#e8eff8" stroke-width="1" vector-effect="non-scaling-stroke" opacity=".9"/>' +
                            '<path d="M50 80 V91" stroke="#b3c4da" stroke-width="1.5" vector-effect="non-scaling-stroke"/><ellipse cx="50" cy="94" rx="3.2" ry="1.8" fill="#6f8099"/></svg></div></div>';
                const keep = view.querySelector('.sm-scroll'), sc = keep ? keep.scrollTop : 0;
                $('smPlane').innerHTML = html;
                $('smPlane').classList.toggle('wide', perRow >= 8);
                $('smPlane').style.zoom = st.zoom;
                const ex = $('smPlane').querySelector('.sm-row.exit'), fuse = $('smPlane').querySelector('.sm-fuse');
                const top = ex ? ex.offsetTop - 30 : 200;
                $('smWingL').style.top = $('smWingR').style.top = top + 'px';
                $('smEngL').style.top = $('smEngR').style.top = (top + 84) + 'px';
                if ($('smEng2L')) $('smEng2L').style.top = $('smEng2R').style.top = (top + 118) + 'px';
                $('smStabL').style.top = $('smStabR').style.top = (fuse.offsetHeight - 150) + 'px';
                if (keep) keep.scrollTop = sc;
            }

            function drawStats() {
                const occ = pax.filter(p => work.assign[p.id]).length, blk = work.blocked.length, unseated = pax.length - occ;
                $('smStats').innerHTML = [['Total seats', ids.length], ['Allocated', occ], ['Available', ids.length - occ - blk], ['Blocked', blk], ['To allocate', unseated]].map(x => '<div class="sm-stat"><b>' + x[1] + '</b><span>' + x[0] + '</span></div>').join('');
                const c = $('smChg'), d = dirty(); c.style.display = d ? '' : 'none'; if (d) c.textContent = 'Unconfirmed changes - press Confirm to save';
                $('smCancel').disabled = !d && !st.sel && !st.pickSeat && !st.swapA && !st.swapB; $('smConfirm').disabled = !d;
            }

            let swapFocus = 'A';
            const lbl = id => seats[id] ? seats[id].row + seats[id].col : id;                       // A12 -> 12A
            const norm = v => { v = String(v || '').trim().toUpperCase(); let m = /^(\d{1,2})([A-Z])$/.exec(v); return m ? m[2] + m[1] : v; };   // 12A / A12 -> A12
            function swapCheck() {
                const a = norm(st.swapA), b = norm(st.swapB);
                if (!a) return { ok: false, msg: '' };
                if (!seats[a]) return { ok: false, msg: 'Seat ' + st.swapA.toUpperCase() + ' does not exist on this aircraft' };
                if (stateOf(a) === 'blk') return { ok: false, msg: 'Seat ' + lbl(a) + ' is blocked' };
                const pa = seatOwner(work, a); if (!pa) return { ok: false, msg: 'Source seat ' + lbl(a) + ' has no passenger' };
                if (!b) return { ok: false, msg: pa.title + ' ' + pa.name + ' is in ' + lbl(a) + ' - enter the destination seat' };
                if (!seats[b]) return { ok: false, msg: 'Seat ' + st.swapB.toUpperCase() + ' does not exist on this aircraft' };
                if (a === b) return { ok: false, msg: 'Source and destination are the same seat' };
                if (stateOf(b) === 'blk') return { ok: false, msg: 'Destination seat ' + lbl(b) + ' is blocked' };
                const pb = seatOwner(work, b), v = violates(pa, b) || (pb ? violates(pb, a) : '');
                if (v) return { ok: false, msg: v };
                return { ok: true, msg: pb ? 'Ready: swap ' + pa.name + ' (' + lbl(a) + ') with ' + pb.name + ' (' + lbl(b) + ')' : 'Ready: move ' + pa.name + ' from ' + lbl(a) + ' to free seat ' + lbl(b) };
            }
            const REASONS = [['C', 'Crew seat'], ['D', 'Seat blocked for deadload'], ['E', 'Extra seat'], ['G', 'Seat for group pre-allocation'], ['H', 'Courtesy reserved seat'], ['L', 'Seat for loyalty program member'],
                ['M', 'Medical seat'], ['N', 'Seat not in use'], ['P', 'Protected seat'], ['R', 'Seat blocked for operational requirements'], ['S', 'Seat protected for code sharing'], ['U', 'Undesirable seat'], ['X', 'Exit seat'], ['Z', 'Seat blocked for other reasons']];
            const reasonText = c => { const r = REASONS.find(x => x[0] === c); return r ? r[0] + ' - ' + r[1] : 'Blocked'; };
            const BTYPES = [['seat', 'Seat'], ['row', 'Row'], ['zone', 'Zone'], ['letter', 'Seat Letter']];
            const BHINT = { seat: 'e.g. 12A, 12B', row: 'e.g. 12 or 12-14', zone: 'PREFERRED, EXIT, STANDARD or ALL', letter: 'e.g. A or A, F' };
            // which seats does the typed target select?
            function blkTarget() {
                const b = st.blk, toks = b.val.split(/[,\s]+/).map(x => x.trim().toUpperCase()).filter(Boolean);
                if (!toks.length) return { ids: [], err: '' };
                const out = new Set(), bad = [];
                toks.forEach(t => {
                    if (b.type === 'seat') { const id = norm(t); if (seats[id]) out.add(id); else bad.push(t); }
                    else if (b.type === 'row') {
                        const m = /^(\d{1,2})(?:-(\d{1,2}))?$/.exec(t); if (!m) { bad.push(t); return; }
                        const a = +m[1], z = +(m[2] || m[1]); let hit = false;
                        ids.forEach(id => { if (seats[id].row >= Math.min(a, z) && seats[id].row <= Math.max(a, z)) { out.add(id); hit = true; } }); if (!hit) bad.push(t);
                    } else if (b.type === 'zone') {
                        const k = { PREF: 'pref', PREFERRED: 'pref', EXIT: 'xit', XIT: 'xit', STD: 'std', STANDARD: 'std', ALL: 'all' }[t]; if (!k) { bad.push(t); return; }
                        ids.forEach(id => { if (k === 'all' || seats[id].kind === k) out.add(id); });
                    } else { if (!letters.includes(t)) { bad.push(t); return; } ids.forEach(id => { if (seats[id].col === t) out.add(id); }); }
                });
                return { ids: [...out], err: bad.length ? 'Not valid: ' + bad.join(', ') : '' };
            }
            function blkEval() {
                const b = st.blk, t = blkTarget();
                if (t.err) return { ok: false, msg: t.err, pv: t.ids };
                if (!t.ids.length) return { ok: false, msg: 'Type a ' + BTYPES.find(x => x[0] === b.type)[1].toLowerCase() + ' or click it on the plane.', pv: [] };
                if (b.action === 'block') {
                    const free = t.ids.filter(id => stateOf(id) === 'free'), occ = t.ids.filter(id => stateOf(id) === 'occ').length, already = t.ids.filter(id => stateOf(id) === 'blk').length;
                    const note = (occ ? ' ' + occ + ' allocated seat(s) will be skipped.' : '') + (already ? ' ' + already + ' already blocked.' : '');
                    if (!free.length) return { ok: false, msg: 'No free seat to block in this selection.' + note, pv: t.ids };
                    if (!b.reason) return { ok: false, msg: free.length + ' seat(s) selected - choose a blocking reason.' + note, pv: t.ids };
                    return { ok: true, msg: 'Ready: block ' + free.length + ' seat(s) - ' + reasonText(b.reason) + '.' + note, pv: t.ids, free };
                }
                const blk = t.ids.filter(id => work.blocked.includes(id));
                if (!blk.length) return { ok: false, msg: 'None of the selected seats is blocked.', pv: t.ids };
                return { ok: true, msg: 'Ready: release ' + blk.length + ' blocked seat(s).', pv: t.ids, blk };
            }
            // ----- automatic releasing rules -----
            const depMs = (() => { const tm = /(\d{1,2}):(\d{2})/.exec(String(fl.time)) || [0, '8', '00'], d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), +tm[1], +tm[2]).getTime(); })();
            const ZONEK = { PREF: 'pref', PREFERRED: 'pref', EXIT: 'xit', XIT: 'xit', STD: 'std', STANDARD: 'std' };
            function parseList(str, kind) {
                const toks = String(str || '').split(/[,\s]+/).map(x => x.trim().toUpperCase()).filter(Boolean);
                if (!toks.length) return { set: null, err: '' };
                const out = new Set(); let err = false;
                toks.forEach(t => {
                    if (kind === 'zone') { if (ZONEK[t]) out.add(ZONEK[t]); else err = true; }
                    else if (kind === 'row') { const m = /^(\d{1,2})(?:-(\d{1,2}))?$/.exec(t); if (!m) { err = true; return; } const a = +m[1], b = +(m[2] || m[1]); for (let r = Math.min(a, b); r <= Math.max(a, b); r++) out.add(r); }
                    else { const m = /^([A-Z])(?:-([A-Z]))?$/.exec(t); if (!m) { err = true; return; } const a = m[1].charCodeAt(0), b = (m[2] || m[1]).charCodeAt(0); for (let c = Math.min(a, b); c <= Math.max(a, b); c++) out.add(String.fromCharCode(c)); }
                });
                return { set: out, err: err ? 'Invalid' : '' };
            }
            function ruleMatches(r) {
                const z = parseList(r.zones, 'zone'), rw = parseList(r.rows, 'row'), l = parseList(r.letters, 'letter');
                return work.blocked.filter(id => { const x = seats[id]; return (!r.reason || work.reasons[id] === r.reason) && (!z.set || z.set.has(x.kind)) && (!rw.set || rw.set.has(x.row)) && (!l.set || l.set.has(x.col)); });
            }
            function ruleCond(r) {
                const items = [], lfNow = Math.round(pax.filter(p => work.assign[p.id]).length / ids.length * 100);
                if (r.lfOn) { const need = +r.lf; items.push({ t: 'Load factor ' + lfNow + '% / ' + (need || '?') + '%', ok: need > 0 && lfNow >= need }); }
                if (r.timeOn) {
                    const h = r.tmode === 'checkin' ? 24 : +r.hours;
                    items.push({ t: r.tmode === 'checkin' ? 'Check-in opens 24 h before departure' : (h || '?') + ' h before departure', ok: h > 0 && Date.now() >= depMs - h * 3600e3 });
                }
                return { items, ok: items.length > 0 && items.every(i => i.ok) };
            }
            function ruleStatus(r) {
                const m = ruleMatches(r), c = ruleCond(r);
                const cond = c.items.length ? c.items.map(i => '<span class="' + (i.ok ? 'y' : 'n') + '"><i class="fa-solid ' + (i.ok ? 'fa-circle-check' : 'fa-clock') + '"></i> ' + esc(i.t) + '</span>').join('') : '<span class="n"><i class="fa-solid fa-circle-info"></i> No release condition selected</span>';
                return '<span class="m"><i class="fa-solid fa-unlock"></i> ' + m.length + ' blocked seat' + (m.length === 1 ? '' : 's') + ' match</span>' + cond;
            }
            function ruleCard(r, i) {
                const open = !!st.ropen[r.id], z = parseList(r.zones, 'zone'), rw = parseList(r.rows, 'row'), l = parseList(r.letters, 'letter');
                const rid = ' data-rid="' + r.id + '"', ck = (f, on, extra) => '<label class="sm-ck"><input type="checkbox" data-rf="' + f + '"' + rid + (on ? ' checked' : '') + (extra || '') + '><span></span></label>';
                const q = st.rdd.q.trim().toLowerCase(), opts = REASONS.filter(x => !q || (x[0] + ' ' + x[1]).toLowerCase().includes(q));
                const dd = '<div class="sm-rddw"><button type="button" class="sm-rddb"' + rid + '><span>' + (r.reason ? esc(reasonText(r.reason)) : 'Blocking reason') + '</span><i class="fa-solid fa-caret-down"></i></button>' +
                    (st.rdd.id === r.id ? '<div class="sm-rddp"><input id="smRddQ" autocomplete="off" value="' + esc(st.rdd.q) + '"><div class="lst"><div class="o hd' + (r.reason ? '' : ' on') + '"' + rid + ' data-r="">Blocking reason</div>' +
                        opts.map(x => '<div class="o' + (r.reason === x[0] ? ' on' : '') + '"' + rid + ' data-r="' + x[0] + '">' + x[0] + ' - ' + esc(x[1]) + '</div>').join('') + (opts.length ? '' : '<div class="o none">No match</div>') + '</div></div>' : '') + '</div>';
                const head = '<div class="sm-rh"' + rid + '><b class="n">[' + (i + 1) + ']</b><span class="t">New automatic releasing rule</span><span class="st' + (r.active ? ' on' : '') + '">' + (r.active ? 'Active' : 'Inactive') + '</span>' +
                    '<button class="sm-rdel"' + rid + ' title="Delete rule"><i class="fa-solid fa-trash-can"></i></button><button class="sm-rtg"' + rid + ' title="' + (open ? 'Collapse' : 'Expand') + '"><i class="fa-solid fa-chevron-' + (open ? 'up' : 'down') + '"></i></button></div>';
                if (!open) return '<div class="sm-rcard">' + head + '</div>';
                const tin = (f, ph, bad) => '<input data-rf="' + f + '"' + rid + ' class="' + (bad ? 'bad' : '') + '" autocomplete="off" placeholder="' + ph + '" value="' + esc(r[f]) + '">';
                const rd = (val, on) => '<label class="sm-rd2"><input type="radio" name="tm' + r.id + '" data-rf="tmode"' + rid + ' value="' + val + '"' + (on ? ' checked' : '') + (r.timeOn ? '' : ' disabled') + '><span></span></label>';
                return '<div class="sm-rcard">' + head + '<div class="sm-rb">' +
                    '<div class="r1"><div class="f"><label>Active</label>' + ck('active', r.active) + '</div><div class="f grow"><label>Seat blocking reason</label>' + dd + '</div></div>' +
                    '<div class="r2"><div class="f"><label>Zones</label>' + tin('zones', 'PREF, EXIT, STD', z.err) + '</div><div class="f"><label>Rows</label>' + tin('rows', '1-3,6,...', rw.err) + '</div><div class="f"><label>Seat letters</label>' + tin('letters', 'A,B-D,...', l.err) + '</div></div>' +
                    '<div class="cond"><b>Release condition:</b>' +
                        '<div class="line">' + ck('lfOn', r.lfOn) + '<span>At load factor:</span><input class="num" data-rf="lf"' + rid + ' value="' + esc(r.lf) + '"' + (r.lfOn ? '' : ' disabled') + '><em>%</em></div>' +
                        '<div class="line">' + ck('timeOn', r.timeOn) + '<span>Before flight departure:</span>' + rd('hours', r.tmode !== 'checkin') + '<input class="num" data-rf="hours"' + rid + ' value="' + esc(r.hours) + '"' + (r.timeOn && r.tmode !== 'checkin' ? '' : ' disabled') + '><em>hours</em>' + rd('checkin', r.tmode === 'checkin') + '<span>Start check-in time</span></div></div>' +
                    '<div class="sm-rs" id="smRS-' + r.id + '">' + ruleStatus(r) + '</div></div></div>';
            }
            function rulesPanel() {
                return '<div class="sm-rules">' + (work.auto.length ? work.auto.map(ruleCard).join('') : '<div class="sm-hint" style="text-align:center">No automatic releasing rule yet. Add one to release blocked seats automatically.</div>') +
                    '<div class="sm-rfoot"><button class="sm-newrule" id="smNewRule"><i class="fa-solid fa-plus"></i> New rule</button>' +
                    (work.auto.some(r => r.active) ? '<button class="sm-runrules" id="smRunRules"><i class="fa-solid fa-play"></i> Release matching seats now</button>' : '') + '</div></div>';
            }
            const ruleById = id => work.auto.find(r => r.id === id);
            function runRules() {
                let n = 0;
                work.auto.forEach((r, i) => { if (!r.active || !ruleCond(r).ok) return; const m = ruleMatches(r); if (m.length) logAct('rule', 'Rule [' + (i + 1) + '] released ' + m.length + ' seat' + (m.length > 1 ? 's' : ''), m.map(lbl).join(', ')); m.forEach(id => { work.blocked = work.blocked.filter(x => x !== id); delete work.reasons[id]; n++; }); });
                if (n) { refresh(); toast(n + ' blocked seat' + (n > 1 ? 's' : '') + ' released by the active rules. Press Confirm to save.', false, 'Rules applied'); }
                else toast('No active rule has its release condition met with matching blocked seats.', true, 'Nothing to release');
            }
            function handleRuleClick(e) {
                if (st.rdd.id && !e.target.closest('.sm-rddw')) { st.rdd = { id: null, q: '' }; drawSide(); }
                const del = e.target.closest('.sm-rdel');
                if (del) { logAct('rule', 'Automatic releasing rule deleted', 'Rule [' + (work.auto.findIndex(r => r.id === del.dataset.rid) + 1) + ']'); work.auto =work.auto.filter(r => r.id !== del.dataset.rid); drawSide(); drawStats(); toast('The rule was deleted. Press Confirm to save.', false, 'Rule deleted'); return true; }
                const tg = e.target.closest('.sm-rtg, .sm-rh');
                if (tg) { st.ropen[tg.dataset.rid] = !st.ropen[tg.dataset.rid]; drawSide(); return true; }
                if (e.target.closest('#smNewRule')) {
                    const id = 'R' + Date.now().toString(36) + Math.floor(Math.random() * 99);
                    work.auto.push({ id, active: false, reason: '', zones: '', rows: '', letters: '', lfOn: false, lf: '', timeOn: false, tmode: 'hours', hours: '' });
                    st.ropen[id] = true; logAct('rule', 'New automatic releasing rule added', 'Rule [' + work.auto.length + ']'); drawSide(); drawStats(); return true;
                }
                const ddb = e.target.closest('.sm-rddb');
                if (ddb) { const id = ddb.dataset.rid; st.rdd = st.rdd.id === id ? { id: null, q: '' } : { id, q: '' }; drawSide(); const q = $('smRddQ'); if (q) q.focus(); return true; }
                const opt = e.target.closest('.sm-rddp .o');
                if (opt) { if (opt.classList.contains('none')) return true; const r = ruleById(opt.dataset.rid); if (r) r.reason = opt.dataset.r; st.rdd = { id: null, q: '' }; drawSide(); drawStats(); return true; }
                if (e.target.closest('#smRunRules')) { runRules(); return true; }
                return false;
            }
            function handleRuleChange(e) {
                const f = e.target.dataset && e.target.dataset.rf, r = f && ruleById(e.target.dataset.rid); if (!r) return false;
                if (e.target.type === 'checkbox') {
                    r[f] = e.target.checked;
                    const nm = 'Rule [' + (work.auto.indexOf(r) + 1) + ']', fx = { active: ['', r.active ? 'activated' : 'deactivated'], lfOn: ['Load factor condition ', r[f] ? 'enabled' : 'disabled'], timeOn: ['Departure time condition ', r[f] ? 'enabled' : 'disabled'] }[f];
                    if (fx) logAct('rule', (fx[0] || 'Rule ') + fx[1], nm);
                } else if (e.target.type === 'radio') r[f] = e.target.value; else return false;
                drawSide(); drawStats(); return true;
            }
            function handleRuleInput(e) {
                if (e.target.id === 'smRddQ') { st.rdd.q = e.target.value; drawSide(); const q = $('smRddQ'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); return true; }
                const f = e.target.dataset && e.target.dataset.rf, r = f && ruleById(e.target.dataset.rid); if (!r || e.target.type === 'checkbox' || e.target.type === 'radio') return false;
                let v = e.target.value; if (f === 'lf' || f === 'hours') { v = v.replace(/\D/g, '').slice(0, 3); e.target.value = v; if (f === 'lf' && +v > 100) { v = '100'; e.target.value = v; } } else v = v.toUpperCase();
                r[f] = v; if (f !== 'lf' && f !== 'hours') e.target.value = v;
                const kind = { zones: 'zone', rows: 'row', letters: 'letter' }[f]; if (kind) e.target.classList.toggle('bad', !!parseList(v, kind).err);
                $('smRS-' + r.id).innerHTML = ruleStatus(r); drawStats(); return true;
            }
            // ----- seat characteristics (colour the seats) + restrictions -----
            const CHARS = [['A', 'Aisle seat', '#4b5543'], ['K', 'Bulkhead seat', '#f39c1f'], ['9', 'Center seat (not window, not aisle)', '#dd4f27'], ['E', 'Exit and emergency exit', '#6d7160'],
                ['N', 'No smoking seat', '#b8b9b0'], ['WA', 'Window and aisle together', '#e6b800'], ['W', 'Window seat', '#474a52']];
            const RESTR = [['minor', 'Exit rows: adults only'], ['assist', 'Exit rows: no assistance (WCHR) passengers']];
            const CPRIO = ['WA', 'K', 'E', '9', 'A', 'W', 'N'], LIGHT = new Set(['N', 'WA', 'K']), lastExit = Math.max(...lay.exits);
            function seatChars(id) {
                const x = seats[id], g = lay.groups.find(q => q.includes(x.col)), o = [];
                if (x.pos === 'Aisle') o.push('A'); if (x.pos === 'Window') o.push('W'); if (x.pos === 'Middle') o.push('9');
                if (g.length === 2) o.push('WA');
                if (x.kind === 'xit') o.push('E');
                if (x.row === 1 || x.row === lastExit + 1) o.push('K');
                o.push('N');
                return o;
            }
            function seatColor(id) {
                const on = work.rules.chars, c = CPRIO.find(k => on.includes(k) && seatChars(id).includes(k));
                return c ? { c: CHARS.find(x => x[0] === c)[2], light: LIGHT.has(c) } : null;
            }
            function rlPanel() {
                const q = st.rl.q.trim().toLowerCase(), on = work.rules.chars;
                const chars = CHARS.filter(x => !q || (x[0] + ' ' + x[1]).toLowerCase().includes(q)), restr = RESTR.filter(x => !q || x[1].toLowerCase().includes(q));
                const ck = (on_, part) => '<span class="sm-gc' + (on_ ? ' on' : part ? ' part' : '') + '"></span>';
                const group = (key, title, all, items, onCount, itemHtml) => '<div class="sm-grp"><div class="sm-gh2" data-g="' + key + '"><i class="fa-solid fa-chevron-' + (st.rl.open[key] ? 'down' : 'right') + ' cv"></i>' +
                    '<span class="gck" data-gck="' + key + '">' + ck(onCount === all && all > 0, onCount > 0) + '</span><span class="gt">' + title + '</span><span class="cnt' + (onCount ? '' : ' zero') + '" title="' + onCount + ' of ' + all + ' selected">' + onCount + '</span></div>' +
                    (st.rl.open[key] ? '<div class="sm-gb"><div class="sm-rlsearch"><i class="fa-solid fa-magnifying-glass"></i><input id="smRlQ" autocomplete="off" value="' + esc(st.rl.q) + '"><button id="smRlClear">Clear</button></div>' + (items.length ? items.map(itemHtml).join('') : '<div class="sm-hint">No match.</div>') + '</div>' : '') + '</div>';
                const cOn = CHARS.filter(x => on.includes(x[0])).length, rOn = RESTR.filter(x => work.rules[x[0]]).length;
                const allOn = cOn === CHARS.length && rOn === RESTR.length;
                return '<div class="sm-rl"><div class="allrow"><button class="sm-allbtn' + (allOn ? '' : ' fill') + '" id="smRlAll"><i class="fa-solid fa-check-double"></i> All</button><i class="fa-solid fa-circle-info sm-info" title="Tick a seat characteristic to colour the matching seats on the plane. Restrictions are enforced when you allocate or swap."></i></div>' +
                    group('chars', 'Seat Characteristics', CHARS.length, chars, cOn, x => '<div class="sm-ri" data-c="' + x[0] + '"><span class="sm-ck"><i class="b' + (on.includes(x[0]) ? ' on' : '') + '"></i></span><span class="sw" style="background:' + x[2] + '"></span><span class="lb">' + x[0] + ' - ' + esc(x[1]) + '</span></div>') +
                    group('restr', 'Seat Restrictions', RESTR.length, restr, rOn, x => '<div class="sm-ri" data-r="' + x[0] + '"><span class="sm-ck"><i class="b' + (work.rules[x[0]] ? ' on' : '') + '"></i></span><span class="sw none"></span><span class="lb">' + esc(x[1]) + '</span></div>') + '</div>';
            }
            function handleRlClick(e) {
                if (!e.target.closest('.sm-rl')) return false;
                if (e.target.closest('#smRlAll')) {
                    const all = work.rules.chars.length === CHARS.length && RESTR.every(x => work.rules[x[0]]);
                    work.rules.chars = all ? [] : CHARS.map(x => x[0]); RESTR.forEach(x => { work.rules[x[0]] = !all; });
                    logAct('cfg', all ? 'All characteristics and restrictions cleared' : 'All characteristics and restrictions enabled', 'Rules and restrictions'); refresh(); return true;
                }
                if (e.target.closest('#smRlClear')) { st.rl.q = ''; drawSide(); return true; }
                const gck = e.target.closest('[data-gck]');
                if (gck) {
                    if (gck.dataset.gck === 'chars') { const off = work.rules.chars.length === CHARS.length; work.rules.chars = off ? [] : CHARS.map(x => x[0]); logAct('cfg', 'Seat characteristics ' + (off ? 'cleared' : 'all shown'), 'Rules and restrictions'); }
                    else { const all = RESTR.every(x => work.rules[x[0]]); RESTR.forEach(x => { work.rules[x[0]] = !all; }); logAct('cfg', 'Seat restrictions ' + (all ? 'all disabled' : 'all enabled'), 'Rules and restrictions'); }
                    refresh(); return true;
                }
                const gh = e.target.closest('.sm-gh2'); if (gh) { st.rl.open[gh.dataset.g] = !st.rl.open[gh.dataset.g]; drawSide(); return true; }
                const ri = e.target.closest('.sm-ri');
                if (ri) {
                    if (ri.dataset.c) { const c = ri.dataset.c, a = work.rules.chars, was = a.includes(c); work.rules.chars = was ? a.filter(x => x !== c) : a.concat(c); logAct('cfg', 'Characteristic ' + (was ? 'hidden' : 'highlighted'), CHARS.find(x => x[0] === c)[1]); }
                    else { work.rules[ri.dataset.r] = !work.rules[ri.dataset.r]; logAct('cfg', 'Restriction ' + (work.rules[ri.dataset.r] ? 'enabled' : 'disabled'), RESTR.find(x => x[0] === ri.dataset.r)[1]); }
                    refresh(); return true;
                }
                return true;
            }
            function handleRlInput(e) {
                if (e.target.id !== 'smRlQ') return false;
                st.rl.q = e.target.value; drawSide(); const q = $('smRlQ'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } return true;
            }
            const MODES = [['alloc', 'fa-chair', 'Seat allocation'], ['swap', 'fa-arrows-left-right', 'Swapping seats'], ['block', 'fa-rotate', 'Blocking/Releasing seats/rows'], ['auto', 'fa-lock-open', 'Automatic Releasing Seats'], ['rules', 'fa-gear', 'Rules and restrictions']];
            function panelHtml(m) {
                if (m === 'alloc') {
                    const term = st.search.trim().toLowerCase();
                    const list = pax.filter(p => !term || (p.name + ' ' + p.pnr + ' ' + p.coupon + ' ' + (work.assign[p.id] ? lbl(work.assign[p.id]) : '')).toLowerCase().includes(term))
                        .sort((a, b) => rank(a) - rank(b) || (seatSeq[b.id] || 0) - (seatSeq[a.id] || 0));   // unconfirmed + no-seat on top, confirmed seats below
                    return '<div class="sm-search"><i class="fa-solid fa-magnifying-glass"></i><input type="text" id="smSearch" placeholder="Search name, PNR, coupon or seat" value="' + esc(st.search) + '"><button id="smClear">Clear</button></div>' +
                        '<div class="sm-paxlist">' + (list.length ? list.map(p => '<div class="sm-p' + (st.sel === p.id ? ' on' : '') + '" data-p="' + p.id + '"><div class="nm"><span class="av"><i class="fa-solid fa-user"></i></span><span class="pn">' + esc(p.title + ' ' + p.name) + '</span>' + (p.type !== 'ADT' ? '<span class="tg">CHD</span>' : '') + (p.assist ? '<span class="tg">WCHR</span>' : '') +
                            '<span class="st' + (work.assign[p.id] ? (work.assign[p.id] !== committed.assign[p.id] ? ' pend' : ' has') : ' free') + '" title="' + (work.assign[p.id] ? (work.assign[p.id] !== committed.assign[p.id] ? 'Seat selected - press Confirm to save' : 'Seat confirmed') : 'No seat allocated') + '">' + (work.assign[p.id] ? lbl(work.assign[p.id]) + ' <i class="fa-solid fa-xmark sm-unseat" data-un="' + p.id + '" title="Remove this seat"></i>' : 'No seat') + '</span></div><div class="mt"><div><small>Class</small><b>' + p.cls + '</b></div><div><small>Coupon</small><b>' + p.coupon + '</b></div><div><small>PNR</small><b>' + p.pnr + '</b></div></div></div>').join('') : '<div class="sm-hint">No passengers match.</div>') + '</div>' +
                        '<div class="sm-hint" style="padding-bottom:0">Select a passenger and a free seat (in any order), then press Confirm.</div>';
                }
                if (m === 'swap') {
                    const c = swapCheck();
                    return '<div class="sm-swap"><div class="sm-srow"><label for="smSrc">Source</label><input id="smSrc" maxlength="3" autocomplete="off" placeholder="e.g. 12A" value="' + esc(st.swapA) + '" class="' + (swapFocus === 'A' ? 'act' : '') + '"></div>' +
                        '<div class="sm-srow"><label for="smDst">Destination</label><input id="smDst" maxlength="3" autocomplete="off" placeholder="e.g. 12B" value="' + esc(st.swapB) + '" class="' + (swapFocus === 'B' ? 'act' : '') + '"></div>' +
                        '<div class="msg" id="smSwapMsg">' + (c.msg || 'Type the seats, or click them on the plane.') + '</div>' +
                        '<button class="sm-validate' + (c.ok ? ' ok' : '') + '" id="smValidate"' + (c.ok ? '' : ' disabled') + '>Validate</button></div>';
                }
                if (m === 'block') {
                    const b = st.blk, ev = blkEval(), rad = (nm, v, t, on) => '<label class="sm-rd"><input type="radio" name="' + nm + '" value="' + v + '"' + (on ? ' checked' : '') + '><span></span>' + t + '</label>';
                    const q = b.q.trim().toLowerCase(), opts = REASONS.filter(r => !q || (r[0] + ' ' + r[1]).toLowerCase().includes(q));
                    return '<div class="sm-blk"><div class="c1">' + rad('smBA', 'block', 'Block', b.action === 'block') + rad('smBA', 'release', 'Release', b.action === 'release') + '</div>' +
                        '<div class="c2">' + BTYPES.map(t => rad('smBT', t[0], t[1], b.type === t[0])).join('') + '</div>' +
                        '<div class="c3"><input id="smBVal" autocomplete="off" placeholder="' + BHINT[b.type] + '" value="' + esc(b.val) + '">' +
                        (b.action === 'block' ? '<div class="sm-dd"><button type="button" class="sm-ddb" id="smDdBtn"><span>' + (b.reason ? esc(reasonText(b.reason)) : 'Blocking reason') + '</span><i class="fa-solid fa-caret-down"></i></button>' +
                            (b.open ? '<div class="sm-ddp"><input id="smDdQ" autocomplete="off" value="' + esc(b.q) + '"><div class="lst"><div class="o hd' + (b.reason ? '' : ' on') + '" data-r="">Blocking reason</div>' + opts.map(r => '<div class="o' + (b.reason === r[0] ? ' on' : '') + '" data-r="' + r[0] + '">' + r[0] + ' - ' + esc(r[1]) + '</div>').join('') + (opts.length ? '' : '<div class="o none">No match</div>') + '</div></div>' : '') + '</div>' : '<div class="sm-ddnote">Releasing blocked seats - no reason needed.</div>') +
                        '<button class="sm-validate' + (ev.ok ? ' ok' : '') + '" id="smBGo"' + (ev.ok ? '' : ' disabled') + '>Validate</button></div></div>' +
                        '<div class="sm-bmsg" id="smBMsg">' + esc(ev.msg) + '</div>' +
                        '<div class="sm-bsum"><span class="sm-pill">Blocked: ' + work.blocked.length + '</span></div>';
                }
                if (m === 'auto') return rulesPanel();
                return rlPanel();
            }
            function drawSide(focusSearch) {
                $('smSide').innerHTML = MODES.map(m => '<div class="sm-mode' + (st.mode === m[0] ? ' on' : '') + '" data-m="' + m[0] + '"><span class="rd"></span><i class="fa-solid ' + m[1] + '"></i> ' + m[2] + '</div>' + (st.mode === m[0] ? '<div class="sm-panel">' + panelHtml(m[0]) + '</div>' : '')).join('');
                const s = $('smSearch'); if (s && focusSearch) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
            }
            const refresh = () => { drawMap(); drawStats(); drawSide(); };

            // ----- interactions -----
            function allocate(pid, id, keepSel) {
                const p = paxById[pid], v = violates(p, id); if (v) { toast(v, true); return; }
                const prev = work.assign[p.id];
                if (prev === id) return;
                if (prev) logAct('mov', 'Seat ' + lbl(prev) + ' → ' + lbl(id), paxTxt(p));
                else logAct('add', 'Seat ' + lbl(id) + ' allocated', paxTxt(p));
                work.assign[p.id] = id; seatSeq[p.id] = ++seqN; st.sel = keepSel ? p.id : null; st.pickSeat = ''; refresh();
            }
            $('smSide').addEventListener('click', e => {
                if (handleRuleClick(e)) return;
                if (handleRlClick(e)) return;
                if (e.target.closest('#smDdBtn')) { st.blk.open = !st.blk.open; st.blk.q = ''; drawSide(); const q = $('smDdQ'); if (q) q.focus(); return; }
                const opt = e.target.closest('.sm-ddp .o');
                if (opt) { if (opt.classList.contains('none')) return; st.blk.reason = opt.dataset.r; st.blk.open = false; refresh(); return; }
                if (e.target.closest('#smBGo')) {
                    const ev = blkEval(); if (!ev.ok) return;
                    const lst = a => a.map(lbl).join(', ');
                    if (st.blk.action === 'block') { logAct('blk', ev.free.length + ' seat' + (ev.free.length > 1 ? 's' : '') + ' blocked', lst(ev.free) + ' · ' + reasonText(st.blk.reason)); }
                    else logAct('rel', ev.blk.length + ' seat' + (ev.blk.length > 1 ? 's' : '') + ' released', lst(ev.blk));
                    if (st.blk.action === 'block') { ev.free.forEach(id => { work.blocked.push(id); work.reasons[id] = st.blk.reason; }); toast(ev.free.length + ' seat(s) blocked (press Confirm to save)'); }
                    else { work.blocked = work.blocked.filter(id => !ev.blk.includes(id)); ev.blk.forEach(id => delete work.reasons[id]); toast(ev.blk.length + ' seat(s) released (press Confirm to save)'); }
                    st.blk.val = ''; refresh(); return;
                }
                const un = e.target.closest('.sm-unseat');
                if (un) { const up = paxById[un.dataset.un]; logAct('rem', 'Seat ' + lbl(work.assign[up.id]) + ' removed', paxTxt(up)); if (st.sel === up.id) st.sel = null; work.assign[un.dataset.un] = null; refresh(); toast('Seat removed from ' + paxById[un.dataset.un].name + ' (press Confirm to save)'); return; }
                if (st.blk.open && !e.target.closest('.sm-dd')) { st.blk.open = false; drawSide(); }
                const m = e.target.closest('.sm-mode'), p = e.target.closest('.sm-p');
                if (m) { st.mode = m.dataset.m; st.pickSeat = ''; st.swapA = ''; st.swapB = ''; swapFocus = 'A'; refresh(); return; }
                if (p) { if (st.pickSeat) { allocate(p.dataset.p, st.pickSeat, true); return; } st.sel = st.sel === p.dataset.p ? null : p.dataset.p; refresh(); return; }
                if (e.target.closest('#smClear')) { st.search = ''; drawSide(true); return; }
                if (e.target.closest('#smValidate')) {
                    const c = swapCheck(); if (!c.ok) return;
                    const a = norm(st.swapA), b = norm(st.swapB), pa = seatOwner(work, a), pb = seatOwner(work, b);
                    logAct('mov', 'Seat ' + lbl(a) + ' → ' + lbl(b), paxTxt(pa)); if (pb) logAct('mov', 'Seat ' + lbl(b) + ' → ' + lbl(a), paxTxt(pb));
                    work.assign[pa.id] = b; if (pb) work.assign[pb.id] = a;
                    st.swapA = ''; st.swapB = ''; swapFocus = 'A'; refresh();
                    toast(pb ? 'Swapped ' + lbl(a) + ' ⇄ ' + lbl(b) + ' (press Confirm to save)' : pa.name + ' moved ' + lbl(a) + ' → ' + lbl(b) + ' (press Confirm to save)'); return;
                }
                if (e.target.closest('#smRelAll')) { logAct('rel', 'All blocked seats released', work.blocked.length + ' seat(s)'); work.blocked = []; refresh(); toast('All blocked seats released (press Confirm to save)'); }
            });
            $('smSide').addEventListener('input', e => {
                if (handleRuleInput(e)) return;
                if (handleRlInput(e)) return;
                if (e.target.id === 'smSearch') { st.search = e.target.value; drawSide(true); }
                if (e.target.id === 'smBVal') {
                    st.blk.val = e.target.value; const ev = blkEval();
                    $('smBMsg').textContent = ev.msg; const g = $('smBGo'); g.disabled = !ev.ok; g.classList.toggle('ok', ev.ok); drawMap();
                }
                if (e.target.id === 'smDdQ') { st.blk.q = e.target.value; drawSide(); const q = $('smDdQ'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
                if (e.target.id === 'smSrc' || e.target.id === 'smDst') {
                    const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3); e.target.value = v;
                    if (e.target.id === 'smSrc') st.swapA = v; else st.swapB = v;
                    const c = swapCheck(); $('smSwapMsg').textContent = c.msg || 'Type the seats, or click them on the plane.';
                    const btn = $('smValidate'); btn.disabled = !c.ok; btn.classList.toggle('ok', c.ok); drawMap();
                }
            });
            $('smSide').addEventListener('focusin', e => { if (e.target.id === 'smSrc') swapFocus = 'A'; if (e.target.id === 'smDst') swapFocus = 'B'; });
            $('smSide').addEventListener('change', e => {
                if (handleRuleChange(e)) return;
                if (e.target.name === 'smBA') { st.blk.action = e.target.value; st.blk.open = false; refresh(); return; }
                if (e.target.name === 'smBT') { st.blk.type = e.target.value; st.blk.val = ''; refresh(); return; }
                if (e.target.id === 'smAutoOn') work.auto.on = e.target.checked;
                if (e.target.id === 'smAutoH') work.auto.hours = +e.target.value;
                if (e.target.id === 'smRuleMinor') work.rules.minor = e.target.checked;
                if (e.target.id === 'smRuleAssist') work.rules.assist = e.target.checked;
                refresh();
            });
            view.querySelector('.sm-legend').addEventListener('click', e => {
                const l = e.target.closest('[data-hl]'); if (!l) return;
                const k = l.dataset.hl; st.hl.has(k) ? st.hl.delete(k) : st.hl.add(k);
                view.querySelectorAll('.sm-legend [data-hl]').forEach(x => x.classList.toggle('on', st.hl.has(x.dataset.hl)));
                drawMap();
            });
            $('smPlane').addEventListener('click', e => {
                const rowBtn = e.target.closest('.sm-aisle.rowbtn');
                if (rowBtn) { st.blk.type = 'row'; st.blk.val = rowBtn.dataset.row; refresh(); return; }
                const b = e.target.closest('.sm-seat'); if (!b || !b.dataset.id) return;
                const id = b.dataset.id, state = stateOf(id), owner = seatOwner(work, id);
                if (st.mode === 'alloc') {
                    if (owner && state === 'occ') { st.sel = owner.id; st.pickSeat = ''; refresh(); return; }
                    if (state === 'blk') { toast('Seat ' + lbl(id) + ' is blocked - release it first', true); return; }
                    if (st.sel) { allocate(st.sel, id, true); return; }
                    if (st.pickSeat === id) { st.pickSeat = ''; refresh(); return; }
                    // no passenger chosen: give the seat to the first passenger without a seat (as listed)
                    const term = st.search.trim().toLowerCase();
                    const waiting = pax.filter(p => !work.assign[p.id] && (!term || (p.name + ' ' + p.pnr + ' ' + p.coupon).toLowerCase().includes(term)));
                    const first = waiting.find(p => !violates(p, id));
                    if (first) { allocate(first.id, id); return; }
                    if (waiting.length) { toast(violates(waiting[0], id), true); return; }
                    st.pickSeat = id; refresh();
                    toast('Every passenger already has a seat - choose a passenger to move to this seat.', false, 'Seat ' + lbl(id) + ' selected');
                } else if (st.mode === 'swap') {
                    if (swapFocus === 'A' || (st.swapA && st.swapB)) { st.swapA = lbl(id); st.swapB = ''; swapFocus = 'B'; }
                    else { st.swapB = lbl(id); swapFocus = 'A'; }
                    refresh();
                } else if (st.mode === 'block') {
                    const sd = seats[id], bk = st.blk;
                    if (bk.type === 'seat') { const toks = bk.val.split(/[,\s]+/).filter(Boolean), l = lbl(id), i = toks.indexOf(l); if (i > -1) toks.splice(i, 1); else toks.push(l); bk.val = toks.join(', '); }
                    else if (bk.type === 'row') bk.val = String(sd.row);
                    else if (bk.type === 'zone') bk.val = { std: 'STANDARD', pref: 'PREFERRED', xit: 'EXIT' }[sd.kind];
                    else bk.val = sd.col;
                    refresh();
                }
            });
            $('smCancel').addEventListener('click', () => { actLog.length = 0; drawLog(); work = clone(committed); st.blk.val = ''; st.blk.open = false; st.sel = null; st.pickSeat = ''; st.swapA = ''; st.swapB = ''; swapFocus = 'A'; refresh(); toast('Selection cancelled'); });
            function diffs() {
                const out = [];
                pax.forEach(p => {
                    const f = committed.assign[p.id], t = work.assign[p.id]; if (f === t) return;
                    out.push({ ic: 'fa-chair', k: p.title + ' ' + p.name, v: (f ? lbl(f) : 'No seat') + ' → ' + (t ? lbl(t) : 'No seat'), x: 'PNR ' + p.pnr });
                });
                const bAdd = work.blocked.filter(x => !committed.blocked.includes(x)), bRem = committed.blocked.filter(x => !work.blocked.includes(x));
                if (bAdd.length) out.push({ ic: 'fa-ban', k: 'Seats blocked', v: bAdd.map(id => lbl(id) + ' (' + (work.reasons[id] || '-') + ')').join(', ') });
                if (bRem.length) out.push({ ic: 'fa-unlock', k: 'Seats released', v: bRem.map(lbl).join(', ') });
                if (JSON.stringify(work.auto) !== JSON.stringify(committed.auto)) out.push({ ic: 'fa-clock', k: 'Automatic releasing rules', v: work.auto.length + ' rule' + (work.auto.length === 1 ? '' : 's') + ' (' + work.auto.filter(r => r.active).length + ' active)' });
                if (JSON.stringify(work.rules) !== JSON.stringify(committed.rules)) out.push({ ic: 'fa-gear', k: 'Rules and restrictions', v: 'Updated' });
                return out;
            }
            function closeModal() { const m = $('smModal'); m.classList.remove('show'); m.style.display = 'none'; m.innerHTML = ''; }
            $('smConfirm').addEventListener('click', () => {
                if (!dirty()) return;
                const list = diffs();
                $('smModal').innerHTML = '<div class="box"><div class="hd"><i class="fa-solid fa-circle-question"></i> Confirm seat changes</div>' +
                    '<div class="info"><span><b>' + esc(fl.flight) + '/E</b></span><span>' + esc(fl.route) + '</span><span>' + esc(fl.day) + '</span><span>' + esc(fl.aircraftModel) + '</span></div>' +
                    '<div class="lst">' + list.map(c => '<div class="it"><i class="fa-solid ' + c.ic + '"></i><div><b>' + esc(c.k) + '</b>' + (c.x ? '<small>' + esc(c.x) + '</small>' : '') + '</div><span>' + esc(c.v) + '</span></div>').join('') + '</div>' +
                    '<div class="ask">' + list.length + ' change' + (list.length > 1 ? 's' : '') + ' will be saved for this flight. Do you want to continue?</div>' +
                    '<div class="ft"><button class="no" id="smMNo">Cancel</button><button class="yes" id="smMYes"><i class="fa-solid fa-check"></i> Confirm</button></div></div>';
                $('smModal').style.display = ''; $('smModal').classList.add('show');
                $('smMNo').onclick = closeModal;
                $('smMYes').onclick = e => {
                    e.stopPropagation(); closeModal();   // close first so the page can never stay covered by the overlay
                    try { const a = loadAll(); a[key] = clone(work); localStorage.setItem(STORE, JSON.stringify(a)); } catch (err) {}
                    Object.assign(committed, clone(work)); st.sel = null; st.pickSeat = ''; st.swapA = ''; st.swapB = '';
                    refresh(); toast(list.length + ' change' + (list.length > 1 ? 's' : '') + ' saved for ' + fl.flight + '/E', false, 'Seat allocation confirmed');
                };
            });
            $('smModal').addEventListener('click', e => { if (e.target.id === 'smModal') closeModal(); });
            document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
            const setZoom = z => { st.zoom = Math.min(1.3, Math.max(.5, Math.round(z * 10) / 10)); $('smPlane').style.zoom = st.zoom; $('smZv').textContent = Math.round(st.zoom * 100) + '%'; };
            $('smZm').addEventListener('click', () => setZoom(st.zoom - .1));
            $('smZp').addEventListener('click', () => setZoom(st.zoom + .1));
            $('smClose').addEventListener('click', () => { window.close(); setTimeout(() => { if (!window.closed) history.back(); }, 150); });
            document.title = 'Seat Map ' + fl.flight + ' | US-Bangla Inventory';
            setZoom(/Airbus|A330/i.test(fl.aircraftModel || '') ? .9 : /Boeing|737/i.test(fl.aircraftModel || '') ? .8 : /ATR/i.test(fl.aircraftModel || '') ? .8 : 1);   // big jets open zoomed out so more of the plane fits; zoom buttons still work
            refresh();
        });
    ;

        (function () {
            const q = new URLSearchParams(location.search);
            if (q.get('ssm') !== 'true') return;          // only the SSM tab shows this view
            const $ = id => document.getElementById(id);
            const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
            const pad = (n, l) => String(n).padStart(l || 2, '0');
            $('ssmView').style.display = 'block'; document.body.style.overflow = 'hidden';

            // ---------- the flight (always read from the Flight List data, so both pages agree) ----------
            let all = []; try { all = JSON.parse(localStorage.getItem('flightData') || '[]'); } catch (e) {}
            const fl = all.find(f => String(f.id) === q.get('id')) || all.find(f => f.flight === q.get('flight')) || all[0];
            if (!fl) { $('sqList').innerHTML = '<div class="sq-empty"><i class="fa-regular fa-folder-open"></i>Flight data not found. Open ' + (q.get('kind') === 'avs' ? 'AVS' : 'SSM') + ' from the Flight List.</div>'; return; }
            document.title = 'SSM ' + fl.flight + ' | US-Bangla Inventory';

            const MON = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'], DAY = 86400000;
            const NOW = Date.now(), ME = 'Milon Hossain';
            const nowD = new Date(NOW);
            const parseDay = s => { const m = /(\d{2})([A-Z]{3})(\d{2})/.exec((s || '').toUpperCase()); return m ? Date.UTC(2000 + +m[3], Math.max(0, MON.indexOf(m[2])), +m[1]) : Date.UTC(nowD.getUTCFullYear(), nowD.getUTCMonth(), nowD.getUTCDate()); };
            const fmtD = ms => { const d = new Date(ms); return pad(d.getUTCDate()) + '/' + pad(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear(); };
            const fmtT = ms => { const d = new Date(ms); return pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds()); };
            const ddmmm = ms => { const d = new Date(ms); return pad(d.getUTCDate()) + MON[d.getUTCMonth()]; };
            const ddmmmyy = ms => ddmmm(ms) + String(new Date(ms).getUTCFullYear()).slice(-2);
            const iso = ms => new Date(ms).toISOString().slice(0, 10);
            const hhmm = t => String(t).replace(':', '').padStart(4, '0');
            const addMin = (h, m) => { const v = ((+h.slice(0, 2) * 60 + +h.slice(2) + m) % 1440 + 1440) % 1440; return pad(Math.floor(v / 60)) + pad(v % 60); };
            const AC = m => /A330/i.test(m) ? '333' : /MAX/i.test(m) ? '7M8' : /737/.test(m) ? '738' : /ATR/i.test(m) ? 'AT7' : '738';
            const toFlt = f => { const rt = (f.route || '').split('→').map(s => s.trim()), tm = (f.time || '').match(/\d{1,2}:\d{2}/g) || ['08:00', '09:00'], fm = /^([A-Z0-9]{2})(\d+)$/.exec(f.flight || '') || [0, 'BS', '0'];
                return { flight: f.flight, al: fm[1], num: fm[2], dep: rt[0] || 'DAC', arr: rt[1] || '', dT: hhmm(tm[0]), aT: hhmm(tm[1] || tm[0]), ac: AC(f.aircraftModel || ''), reg: f.aircraftReg || '', day: parseDay(f.day) }; };
            const mine = toFlt(fl), fDay = mine.day;
            const seen = {}; const others = all.filter(f => f.flight && f.flight !== fl.flight && !seen[f.flight] && (seen[f.flight] = 1)).map(toFlt);

            // ---------- header: the flight, from the Flight List ----------
            const used = (fl.booked + fl.ticketed + fl.notTicketed) - fl.voided;
            $('sqFlight').innerHTML =
                '<div class="sq-fn"><b>' + esc(fl.flight) + '</b><small>' + esc(fl.day) + '</small></div>' +
                '<div class="sq-fitem"><label>Route</label><b>' + esc(fl.route) + '</b></div>' +
                '<div class="sq-fitem"><label>Departure</label><b>' + esc(fl.time) + '</b></div>' +
                '<div class="sq-fitem"><label>Aircraft</label><b>' + esc(fl.aircraftModel) + ' · ' + esc(fl.aircraftReg) + '</b></div>' +
                '<div class="sq-fitem"><label>Seats</label><b>' + fl.capacity + ' (' + used + ' used · ' + fl.available + ' free)</b></div>' +
                '<span class="sq-sync"><i class="fa-solid fa-link"></i> Synced with Flight List</span>';

            // ---------- the message queue, built from the flight's data (stable for a flight) ----------
            function seeded(seed) { let a = 0; for (let i = 0; i < seed.length; i++) a = (a * 31 + seed.charCodeAt(i)) >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
            const isAvs = q.get('kind') === 'avs';   // opened from "Availability messages (AVS)"
            const defType = isAvs ? 'AVS' : q.get('type') === 'ASM' ? 'ASM' : 'SSM';   // the ASM button opens this same page with ASM selected
            if (isAvs) {
                document.title = 'AVS ' + fl.flight + ' | US-Bangla Inventory';
                document.querySelector('#ssmView .sq-crumbs b:last-child').textContent = 'AVS';
                document.querySelector('#ssmView .sq-title span').innerHTML = 'AVS &ndash; Check of Messages to GDS Queue<small>Availability messages sent to partners for the selected flight</small>';
            }
            if (q.get('kind') === 'booking') {       // opened from "Booking messages (AirImp)"
                document.title = 'Messages ' + fl.flight + ' | US-Bangla Inventory';
                document.querySelector('#ssmView .sq-crumbs b:last-child').textContent = 'Booking messages';
                document.querySelector('#ssmView .sq-title span').innerHTML = 'Check of Messages to GDS Queue<small>Messages sent to partners for the selected flight</small>';
            }
            const rnd = seeded((isAvs ? 'avsq' : 'ssmq') + fl.flight + fl.day + fl.route), ri = n => Math.floor(rnd() * n), pick = a => a[ri(a.length)];
            const alnum = n => { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; const d = '23456789'; let s = ''; for (let i = 0; i < n; i++) s += (i === n - 2 ? d : c)[ri(i === n - 2 ? d.length : c.length)]; return s + pick(c.split('')); };
            const PARTNERS = [['XD', 'Cirium'], ['1E', 'TravelSky 1E'], ['CR', 'OAG CR'], ['1G', 'Galileo 1G'], ['1S', 'Sabre 1S']];
            const STAFF = ['Kamal Md. Asif', 'Robin Robayet Ahmed', 'Tanni Nishat Tasnim', 'Rizu Rizuana Hasan', 'Al Mamun', 'Haque Sabbir', 'Kader Ripon', 'Lakshmi', 'Nizu', 'Pranto', 'Hasan', 'Kabir'];
            const INV_MSG = ['Syntax error on line 5: unexpected token', 'Unknown action code in line 4', 'Period start date is after period end date', 'Flight designator not found in the partner schedule', 'Equipment line does not match aircraft configuration'];
            const SI = ['98/1', '99/3', '504/S', '505/ET'];
            const SSM_ACTS = ['NEW', 'RPL', 'RPL', 'TIM', 'TIM', 'CNL', 'EQT', 'CON', 'FLT', 'ADM', 'RRT', 'SKD'];   // SKD (schedule period change) exists only in SSM
            const ASM_ACTS = ['TIM', 'RPL', 'CNL', 'CNL', 'EQT', 'NEW', 'CON', 'FLT', 'ADM', 'RRT', 'RIN'];          // RIN (reinstate a cancelled date) exists only in ASM
            const DAYSPAT = ['1234567', '1234567', '135', '246', '12345', '67', '17'];
            const raw = [];
            for (let i = 0; i < 96; i++) {
                const own = rnd() < 0.8 || !others.length, f = own ? mine : pick(others);
                const type = isAvs ? (rnd() < 0.7 ? 'AVS' : 'AVS RECAP') : rnd() < 0.82 ? 'SSM' : 'ASM';
                // SSIM: SSM = planned change over a PERIOD + days-of-operation pattern (SKD exists only here);
                //       ASM = ad hoc change on ONE specific date, no period / frequency pattern (RIN exists only here)
                const action = isAvs ? type : type === 'SSM' ? pick(SSM_ACTS) : pick(ASM_ACTS);
                let pS, pE, days = '', createdAt;
                if (isAvs) { pS = pE = own ? f.day : f.day + (ri(8) - 2) * DAY; createdAt = NOW - Math.floor(rnd() * 150 * DAY); }
                else if (type === 'SSM') {
                    pS = f.day - ri(60) * DAY; pE = f.day + (20 + ri(100)) * DAY; if (!own) { pS = f.day - (10 + ri(40)) * DAY + ri(60) * DAY; pE = pS + (30 + ri(100)) * DAY; }
                    days = pick(DAYSPAT); createdAt = Math.min(NOW - 60000, pS - (20 + ri(100)) * DAY + ri(86400) * 1000);   // planned weeks / months ahead
                } else {
                    pS = pE = f.day + (own && rnd() < 0.6 ? 0 : ri(10) - 3) * DAY;
                    createdAt = Math.min(NOW - 60000, pS - ri(10) * DAY - ri(86400) * 1000);   // short notice: raised days or hours before the date
                }
                const cd = new Date(createdAt), dT = addMin(f.dT, pick([0, 0, -5, 10, 15, -10])), aT = addMin(f.aT, pick([0, 0, -5, 10, 15, -10]));
                const ref = pad(cd.getUTCDate()) + MON[cd.getUTCMonth()] + pad(cd.getUTCHours()) + pad(cd.getUTCMinutes()) + ri(10) + 'E001/000001-' + f.al + f.num.padStart(4, '0') + '/' + ddmmm(pS);
                const per = ddmmmyy(pS) + ' ' + ddmmmyy(pE) + ' ' + days, fdate = f.flight + '/' + ddmmmyy(pS), legs = f.dep + dT + ' ' + f.arr + aT, eq = 'J ' + f.ac + ' YBHMRUNVXTOIKQESGL', od = f.dep + f.arr;
                let lines, scope = '';
                if (isAvs) {
                    lines = [ref, f.flight + '/' + ddmmm(pS) + ' ' + od, 'YBHMRUNVXTOIKQESGL'.split('').slice(0, type === 'AVS RECAP' ? 12 : 5 + ri(5)).map(k => k + (rnd() < 0.2 ? 0 : 1 + ri(9))).join(' ')];
                } else {
                    // flight reference line: SSM = flight + period + days; ASM = flight/date only
                    const head = type === 'SSM' ? [f.flight, per] : [fdate], alt = pick(['CCU', 'CGP', 'CXB', 'DAC', 'ZYL']);
                    let det = [];
                    if (action === 'NEW' || action === 'RPL') det = [eq, legs].concat(type === 'SSM' ? SI.map(s => od + ' ' + s) : []);
                    else if (action === 'TIM') det = [legs];
                    else if (action === 'EQT') det = [eq];
                    else if (action === 'CON') det = ['J ' + f.ac + ' Y' + (own ? fl.capacity : 150)];
                    else if (action === 'FLT') det = [f.al + String(+f.num + 100)];
                    else if (action === 'ADM') det = ['SI ' + pick(['OPERATIONAL NOTICE', 'SCHEDULE CONFIRMED', 'CREW CHANGE ADVISED'])];
                    else if (action === 'RRT') det = [f.dep + dT + ' ' + (alt === f.arr ? 'DAC' : alt) + aT];
                    else if (action === 'SKD') head.push(ddmmmyy(pS + 7 * DAY) + ' ' + ddmmmyy(pE + 7 * DAY) + ' ' + days);   // SSM only: schedule period change
                    // CNL and RIN carry no further detail
                    lines = ['LT', ref, action].concat(head, det);
                    scope = type === 'SSM' ? 'Period ' + ddmmmyy(pS) + ' – ' + ddmmmyy(pE) + ' · ' + days : 'Date ' + ddmmmyy(pS);
                }
                const hdr = alnum(6), orig = '.' + f.dep + 'SCBS ' + pad(cd.getUTCDate()) + pad(cd.getUTCHours()) + pad(cd.getUTCMinutes());
                const pr = pick(PARTNERS), createdBy = rnd() < 0.68 ? 'System' : pick(STAFF);
                const roll = rnd(), recent = createdAt > NOW - 3 * DAY;
                const status = recent && rnd() < 0.4 ? 'Not Sent' : roll < 0.78 ? 'Sent' : roll < 0.86 ? 'Not Sent' : roll < 0.93 ? 'Invalid Address' : 'Invalid Message';
                const sentAt = status === 'Sent' ? createdAt + (8 + ri(80)) * 1000 : null;
                raw.push({ type: type, action: action, scope: scope, hdr: hdr, orig: orig, lines: lines, al: f.al, num: f.num, flight: f.flight, pS: pS, pE: pE, partner: pr[0], partnerName: pr[1], transport: rnd() < 0.55 ? 'Tcp' : 'MQ',
                    status: status, error: status === 'Sent' ? '' : status === 'Not Sent' ? 'Queued - waiting for the next transmission window' : status === 'Invalid Address' ? 'Address ' + hdr + ' rejected by the partner gateway (550 mailbox unknown)' : pick(INV_MSG),
                    createdBy: createdBy, createdAt: createdAt, sentAt: sentAt, modBy: status === 'Sent' ? 'System' : createdBy, modAt: sentAt || createdAt, assoc: 7000000 + ri(2999999) });
            }
            raw.sort((a, b) => a.createdAt - b.createdAt);
            const store = (isAvs ? 'avsQueue_' : 'ssmQueue_') + fl.id; let over = {}; try { over = JSON.parse(localStorage.getItem(store) || '{}'); } catch (e) {}
            const msgs = raw.map((m, i) => {
                m.id = 189300000 + i * 3300 + ((i * 7919) % 3000); m.prio = m.status === 'Sent' ? 'None' : m.status === 'Invalid Address' ? 'High' : m.status === 'Invalid Message' ? 'Medium' : 'Low';
                if (over[m.id]) Object.assign(m, over[m.id]); m.text = [m.hdr, m.orig, m.type].concat(m.lines).join('\n'); return m;
            });
            const byId = {}; msgs.forEach(m => byId[m.id] = m);
            const statusCls = { 'Sent': 'sent', 'Not Sent': 'ns', 'Invalid Address': 'ia', 'Invalid Message': 'im' };
            const statusIcon = { 'Sent': 'fa-circle-check', 'Not Sent': 'fa-hourglass-half', 'Invalid Address': 'fa-location-crosshairs', 'Invalid Message': 'fa-triangle-exclamation' };
            const canResend = m => m.status === 'Not Sent' || m.status === 'Invalid Address';
            const saveOver = m => { over[m.id] = { status: m.status, error: m.error, sentAt: m.sentAt, modBy: m.modBy, modAt: m.modAt, prio: m.prio }; try { localStorage.setItem(store, JSON.stringify(over)); } catch (e) {} };

            // ---------- combo (searchable single / multi select) ----------
            const combos = [];
            function Combo(host, o) {
                const multi = !!o.multi, sel = new Set(o.value == null || o.value === '' ? [] : [].concat(o.value)), self = { host: host };
                host.classList.add('sq-combo');
                host.innerHTML = '<button type="button" class="sq-cbtn"><span class="sq-clabel"></span><i class="fa-solid fa-caret-down"></i></button><div class="sq-cpanel">' + (o.search ? '<input class="sq-csearch" placeholder="Search...">' : '') + (multi ? '<div class="sq-cact"><button type="button" data-a="all">Select all</button><button type="button" data-a="none">Clear</button></div>' : '') + '<div class="sq-clist"></div></div>';
                const btn = host.querySelector('.sq-cbtn'), lab = host.querySelector('.sq-clabel'), list = host.querySelector('.sq-clist'), srch = host.querySelector('.sq-csearch');
                const opts = (o.blank ? [{ v: '', l: o.blank }] : []).concat(o.options);
                function label() {
                    const arr = [...sel]; let t = o.placeholder || 'Select';
                    if (arr.length === 1) t = (opts.find(x => x.v === arr[0]) || { l: arr[0] }).l; else if (arr.length > 1) t = arr.length + ' selected';
                    lab.textContent = t; lab.classList.toggle('ph', !arr.length);
                }
                function draw() {
                    const t = srch ? srch.value.trim().toLowerCase() : '', rows = opts.filter(x => !t || x.l.toLowerCase().includes(t));
                    list.innerHTML = rows.length ? rows.map(x => { const on = multi ? sel.has(x.v) : (sel.has(x.v) || (x.v === '' && !sel.size)); return '<div class="sq-copt' + (on ? ' on' : '') + '" data-v="' + esc(x.v) + '">' + (multi ? '<span class="bx">' + (on ? '<i class="fa-solid fa-check"></i>' : '') + '</span>' : '') + '<span>' + esc(x.l) + '</span></div>'; }).join('') : '<div class="sq-cempty">No match</div>';
                }
                const change = () => { label(); draw(); if (o.onChange) o.onChange(); };
                self.get = () => multi ? [...sel] : ([...sel][0] || '');
                self.set = v => { sel.clear(); (v == null || v === '' ? [] : [].concat(v)).forEach(x => sel.add(x)); label(); draw(); };
                self.text = () => lab.classList.contains('ph') ? '' : lab.textContent;
                self.close = () => host.classList.remove('open');
                btn.addEventListener('click', e => { e.stopPropagation(); const was = host.classList.contains('open'); combos.forEach(c => c.close()); if (!was) { host.classList.add('open'); if (srch) { srch.value = ''; draw(); srch.focus(); } } });
                host.querySelector('.sq-cpanel').addEventListener('click', e => {
                    e.stopPropagation();
                    const a = e.target.closest('[data-a]'); if (a) { sel.clear(); if (a.dataset.a === 'all') opts.forEach(x => x.v !== '' && sel.add(x.v)); change(); return; }
                    const op = e.target.closest('.sq-copt'); if (!op) return; const v = op.dataset.v;
                    if (multi) { sel.has(v) ? sel.delete(v) : sel.add(v); } else { sel.clear(); if (v !== '') sel.add(v); host.classList.remove('open'); }
                    change();
                });
                if (srch) srch.addEventListener('input', draw);
                label(); draw(); combos.push(self); return self;
            }
            document.addEventListener('click', () => combos.forEach(c => c.close()));
            document.addEventListener('keydown', e => { if (e.key === 'Escape') combos.forEach(c => c.close()); });
            const L = a => a.map(x => ({ v: x, l: x }));
            const people = ['System'].concat(STAFF.slice().sort((a, b) => a.localeCompare(b)), [ME]);
            const cType = Combo($('sqType'), { options: isAvs ? [{ v: 'AVS', l: 'AVS' }, { v: 'AVS RECAP', l: 'AVS RECAP' }] : [{ v: 'SSM', l: 'SSM' }, { v: 'ASM', l: 'ASM' }], blank: 'All types', value: defType, placeholder: 'All types' });
            const cStatus = Combo($('sqStatus'), { options: L(['Sent', 'Not Sent', 'Invalid Address', 'Invalid Message']), blank: 'All', value: '', placeholder: 'All' });
            const cPartner = Combo($('sqPartner'), { multi: true, search: true, options: PARTNERS.map(p => ({ v: p[0], l: p[0] + ' - ' + p[1] })), placeholder: 'Nothing selected' });
            const cCby = Combo($('sqCby'), { search: true, options: L(people), blank: 'Anyone', placeholder: 'Anyone' });
            const cMby = Combo($('sqMby'), { search: true, options: L(people), blank: 'Anyone', placeholder: 'Anyone' });
            const cPrio = Combo($('sqPrio'), { options: L(['High', 'Medium', 'Low', 'None']), blank: 'All', placeholder: 'All' });
            const cPer = Combo($('sqPer'), { options: L(['10', '20', '50', '100']), value: '20', placeholder: '20', onChange: () => { if (cPer.get() === '') cPer.set('20'); search(); } });

            // ---------- filters ----------
            const defaults = () => ({ cfD: iso(NOW - 180 * DAY), cfT: '00:00:01', ctD: iso(NOW), ctT: '23:59:59', type: defType, status: '', al: mine.al, fn: mine.num, fd: iso(fDay), partners: [], per: '20' });
            function setDefaults() {
                const d = defaults();
                ['sqCfD', 'sqCfT', 'sqCtD', 'sqCtT'].forEach((id, i) => $(id).value = [d.cfD, d.cfT, d.ctD, d.ctT][i]);
                ['sqSfD', 'sqSfT', 'sqStD', 'sqStT', 'sqMfD', 'sqMfT', 'sqMtD', 'sqMtT', 'sqHdr', 'sqContent', 'sqErr', 'sqAssoc', 'sqMid'].forEach(id => $(id).value = '');
                $('sqAl').value = d.al; $('sqFn').value = d.fn; $('sqFdate').value = d.fd;
                cType.set(d.type); cStatus.set(''); cPartner.set([]); cCby.set(''); cMby.set(''); cPrio.set(''); cPer.set(d.per);
            }
            const tms = (d, t, def) => { const dv = $(d).value; if (!dv) return null; let tv = $(t).value || def; if (tv.length === 5) tv += ':00'; const v = Date.parse(dv + 'T' + tv + 'Z'); return isNaN(v) ? null : v; };
            const like = s => { s = s.trim(); if (!s) return null; return new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*'), 'i'); };
            function readFilters() {
                const fd = $('sqFdate').value ? Date.parse($('sqFdate').value + 'T00:00:00Z') : null;
                return { cFrom: tms('sqCfD', 'sqCfT', '00:00:00'), cTo: tms('sqCtD', 'sqCtT', '23:59:59'), type: cType.get(), status: cStatus.get(), al: $('sqAl').value.trim().toUpperCase(), fn: $('sqFn').value.trim(), fd: fd,
                    partners: cPartner.get(), hdr: like($('sqHdr').value), content: like($('sqContent').value), err: like($('sqErr').value), assoc: $('sqAssoc').value.trim(), mid: $('sqMid').value.trim(),
                    sFrom: tms('sqSfD', 'sqSfT', '00:00:00'), sTo: tms('sqStD', 'sqStT', '23:59:59'), cBy: cCby.get(), mBy: cMby.get(), mFrom: tms('sqMfD', 'sqMfT', '00:00:00'), mTo: tms('sqMtD', 'sqMtT', '23:59:59'), prio: cPrio.get() };
            }
            function matches(m, f, skipStatus) {
                if (f.cFrom != null && m.createdAt < f.cFrom) return false; if (f.cTo != null && m.createdAt > f.cTo) return false;
                if (f.type && m.type !== f.type) return false;
                if (!skipStatus && f.status && m.status !== f.status) return false;
                if (f.al && m.al !== f.al) return false; if (f.fn && parseInt(m.num, 10) !== parseInt(f.fn, 10)) return false;
                if (f.fd != null && !(m.pS <= f.fd && f.fd <= m.pE)) return false;
                if (f.partners.length && !f.partners.includes(m.partner)) return false;
                if (f.hdr && !f.hdr.test(m.hdr)) return false; if (f.content && !f.content.test(m.text)) return false; if (f.err && !f.err.test(m.error || '')) return false;
                if (f.assoc && !String(m.assoc).includes(f.assoc)) return false; if (f.mid && !String(m.id).includes(f.mid)) return false;
                if (f.sFrom != null && (m.sentAt == null || m.sentAt < f.sFrom)) return false; if (f.sTo != null && (m.sentAt == null || m.sentAt > f.sTo)) return false;
                if (f.cBy && m.createdBy !== f.cBy) return false; if (f.mBy && m.modBy !== f.mBy) return false;
                if (f.mFrom != null && m.modAt < f.mFrom) return false; if (f.mTo != null && m.modAt > f.mTo) return false;
                if (f.prio && m.prio !== f.prio) return false;
                return true;
            }

            // ---------- state + rendering ----------
            let filtered = [], page = 1, sortKey = 'createdAt', sortDir = -1, flt = null; const selected = new Set();
            const per = () => +cPer.get() || 20;
            const STATUS_ORDER = { 'Not Sent': 0, 'Invalid Address': 1, 'Invalid Message': 2, 'Sent': 3 };
            function search(keepPage) {
                flt = readFilters();
                filtered = msgs.filter(m => matches(m, flt));
                filtered.sort((a, b) => { const x = sortKey === 'status' ? STATUS_ORDER[a.status] : (a[sortKey] == null ? -1 : a[sortKey]), y = sortKey === 'status' ? STATUS_ORDER[b.status] : (b[sortKey] == null ? -1 : b[sortKey]); return (x - y) * sortDir || (b.createdAt - a.createdAt); });
                if (!keepPage) { page = 1; selected.clear(); }
                const pages = Math.max(1, Math.ceil(filtered.length / per())); if (page > pages) page = pages;
                render();
            }
            function bodyHtml(m) {
                const ai = 3 + m.lines.indexOf(m.action);
                return [m.hdr, m.orig, m.type].concat(m.lines).map((l, i) => { const c = i === 0 ? 'h' : i === 1 ? 'o' : i === 2 ? 't' : i === ai ? 'a' : ''; return c ? '<span class="' + c + '">' + esc(l) + '</span>' : esc(l); }).join('\n');
            }
            function rowHtml(m) {
                const c = statusCls[m.status];
                const act = m.busy ? '<button type="button" class="sq-ib go" disabled><i class="fa-solid fa-circle-notch sq-spin"></i> Sending</button>'
                    : canResend(m) ? '<button type="button" class="sq-ib go" data-a="resend"><i class="fa-solid fa-paper-plane"></i> Resend</button>'
                    : m.status === 'Invalid Message' ? '<button type="button" class="sq-ib" disabled title="Correct the message before resending"><i class="fa-solid fa-ban"></i> Resend</button>' : '';
                return '<div class="sq-row st-' + c + (selected.has(m.id) ? ' sel' : '') + '" data-id="' + m.id + '">' +
                    '<div class="sq-c sq-chk"><input type="checkbox" class="sq-pick"' + (selected.has(m.id) ? ' checked' : '') + '></div>' +
                    '<div class="sq-c sq-meta"><span class="sq-mid">#' + m.id + '</span><span class="sq-pills"><span class="sq-pill tp-' + m.type.replace(' ', '') + '">' + m.type + '</span><span class="sq-pill act">' + m.action + '</span></span><span class="sq-trans"><i class="fa-solid fa-network-wired"></i>TypeB - ' + m.transport + '</span>' + (m.scope ? '<span class="sq-scope ' + m.type + '" title="' + (m.type === 'ASM' ? 'ASM: one specific date, no frequency pattern' : 'SSM: period of operation with days-of-operation pattern') + '"><i class="fa-regular ' + (m.type === 'ASM' ? 'fa-calendar' : 'fa-calendar-days') + '"></i>' + esc(m.scope) + '</span>' : '') + '</div>' +
                    '<div class="sq-c sq-msg"><pre>' + bodyHtml(m) + '</pre>' + (m.error ? '<div class="sq-err"><i class="fa-solid fa-circle-info"></i><span>' + esc(m.error) + '</span></div>' : '') + '</div>' +
                    '<div class="sq-c sq-partner"><b>' + m.partner + '</b><small>' + esc(m.partnerName) + '</small></div>' +
                    '<div class="sq-c sq-stat"><span class="sq-badge ' + c + '"><i class="fa-solid ' + statusIcon[m.status] + '"></i>' + m.status + '</span><small>GDS #' + m.assoc + ' · ' + m.prio + '</small></div>' +
                    '<div class="sq-c sq-created"><b>' + esc(m.createdBy) + '</b><small>' + fmtD(m.createdAt) + ' ' + fmtT(m.createdAt) + '</small></div>' +
                    '<div class="sq-c sq-sent">' + (m.sentAt ? '<b>' + fmtD(m.sentAt) + ' ' + fmtT(m.sentAt) + '</b><small>by ' + esc(m.modBy) + '</small>' : '<b class="none">Not sent</b><small>Modified ' + fmtD(m.modAt) + ' ' + fmtT(m.modAt) + '</small>') + '</div>' +
                    '<div class="sq-c sq-act"><button type="button" class="sq-ib" data-a="copy"><i class="fa-regular fa-copy"></i> Copy</button>' + act + '</div></div>';
            }
            function pagerHtml(pages) {
                let h = '<button type="button" data-p="' + (page - 1) + '"' + (page <= 1 ? ' disabled' : '') + '><i class="fa-solid fa-chevron-left"></i></button>';
                const set = new Set([1, pages, page - 1, page, page + 1]); let last = 0;
                [...set].filter(p => p >= 1 && p <= pages).sort((a, b) => a - b).forEach(p => { if (p - last > 1) h += '<button type="button" disabled>…</button>'; h += '<button type="button" data-p="' + p + '"' + (p === page ? ' class="on"' : '') + '>' + p + '</button>'; last = p; });
                return h + '<button type="button" data-p="' + (page + 1) + '"' + (page >= pages ? ' disabled' : '') + '><i class="fa-solid fa-chevron-right"></i></button>';
            }
            function render() {
                const n = filtered.length, pp = per(), pages = Math.max(1, Math.ceil(n / pp)), start = (page - 1) * pp, rows = filtered.slice(start, start + pp);
                $('sqCount').textContent = n; $('sqRange').textContent = n ? '(showing ' + (start + 1) + '–' + (start + rows.length) + ')' : '';
                $('sqList').innerHTML = rows.length ? rows.map(rowHtml).join('') : '<div class="sq-empty"><i class="fa-regular fa-envelope-open"></i>No messages match your search criteria.</div>';
                $('sqPager').innerHTML = $('sqPager2').innerHTML = n > pp ? pagerHtml(pages) : '';
                $('sqExtract').disabled = !n;
                // status chips: counts follow every filter except the status itself
                const base = msgs.filter(m => matches(m, flt, true)), cnt = s => base.filter(m => m.status === s).length;
                $('sqStats').innerHTML = [['', 'All', base.length, 'fa-layer-group', ''], ['Sent', 'Sent', cnt('Sent'), 'fa-circle-check', 'c-sent'], ['Not Sent', 'Not Sent', cnt('Not Sent'), 'fa-hourglass-half', 'c-ns'], ['Invalid Address', 'Invalid Address', cnt('Invalid Address'), 'fa-location-crosshairs', 'c-ia'], ['Invalid Message', 'Invalid Message', cnt('Invalid Message'), 'fa-triangle-exclamation', 'c-im']]
                    .map(c => '<button type="button" class="sq-chip ' + c[4] + (cStatus.get() === c[0] ? ' on' : '') + '" data-s="' + c[0] + '"><i class="fa-solid ' + c[3] + '"></i>' + c[1] + ' <b>' + c[2] + '</b></button>').join('');
                document.querySelectorAll('#ssmView .sq-th .srt').forEach(h => { const on = h.dataset.k === sortKey; h.classList.toggle('on', on); h.querySelector('i').className = 'fa-solid ' + (on ? (sortDir > 0 ? 'fa-sort-up' : 'fa-sort-down') : 'fa-sort'); });
                $('sqAll').checked = rows.length > 0 && rows.every(m => selected.has(m.id));
                $('sqSelN').textContent = selected.size; $('sqBulk').classList.toggle('show', selected.size > 0);
                renderCrit();
            }
            function renderCrit() {
                const f = [], v = id => $(id).value;   // only the criteria hidden inside the collapsed section
                if (cPartner.get().length) f.push('Partner: ' + cPartner.get().join(', '));
                [['sqHdr', 'Header'], ['sqContent', 'Content'], ['sqErr', 'Error'], ['sqAssoc', 'GDS msg'], ['sqMid', 'Id']].forEach(x => { if (v(x[0]).trim()) f.push(x[1] + ': ' + v(x[0]).trim()); });
                if (v('sqSfD') || v('sqStD')) f.push('Sent between'); if (cCby.get()) f.push('Created by: ' + cCby.get()); if (cMby.get()) f.push('Modified by: ' + cMby.get()); if (v('sqMfD') || v('sqMtD')) f.push('Modified between'); if (cPrio.get()) f.push('Priority: ' + cPrio.get());
                $('sqCrit').innerHTML = f.map(t => '<span>' + esc(t) + '</span>').join('');
            }

            // ---------- actions ----------
            let toastT; function toast(t, icon) { const el = $('sqToast'); el.innerHTML = '<i class="fa-solid ' + (icon || 'fa-circle-check') + '"></i>' + esc(t); el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2400); }
            function copyText(t, ok) {
                const done = () => toast(ok);
                if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, () => fallback()); else fallback();
                function fallback() { const a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('Copy failed', 'fa-triangle-exclamation'); } a.remove(); }
            }
            function resend(ids) {
                const list = ids.map(id => byId[id]).filter(m => m && canResend(m) && !m.busy);
                if (!list.length) { toast('Nothing to resend', 'fa-circle-info'); return; }
                list.forEach(m => m.busy = true); render();
                setTimeout(() => {
                    list.forEach(m => { m.busy = false; m.status = 'Sent'; m.error = ''; m.prio = 'None'; m.sentAt = Date.now(); m.modBy = ME; m.modAt = m.sentAt; saveOver(m); });
                    selected.clear(); search(true); toast(list.length + (list.length === 1 ? ' message' : ' messages') + ' resent to GDS queue');
                }, 900);
            }
            $('sqList').addEventListener('click', e => {
                const row = e.target.closest('.sq-row'); if (!row) return; const m = byId[row.dataset.id];
                const b = e.target.closest('[data-a]');
                if (b && b.dataset.a === 'copy') copyText(m.text, 'Message #' + m.id + ' copied');
                else if (b && b.dataset.a === 'resend') resend([m.id]);
                else if (e.target.classList.contains('sq-pick')) { e.target.checked ? selected.add(m.id) : selected.delete(m.id); row.classList.toggle('sel', e.target.checked); $('sqSelN').textContent = selected.size; $('sqBulk').classList.toggle('show', selected.size > 0); const rows = filtered.slice((page - 1) * per(), page * per()); $('sqAll').checked = rows.every(x => selected.has(x.id)); }
            });
            $('sqAll').addEventListener('change', function () { filtered.slice((page - 1) * per(), page * per()).forEach(m => this.checked ? selected.add(m.id) : selected.delete(m.id)); render(); });
            $('sqBulkClear').addEventListener('click', () => { selected.clear(); render(); });
            $('sqBulkResend').addEventListener('click', () => resend([...selected]));
            $('sqBulkCopy').addEventListener('click', () => copyText([...selected].map(id => byId[id]).sort((a, b) => b.createdAt - a.createdAt).map(m => m.text).join('\n\n'), selected.size + ' messages copied'));
            document.addEventListener('click', e => { const b = e.target.closest('#sqPager button, #sqPager2 button'); if (!b || b.disabled || !b.dataset.p) return; page = +b.dataset.p; render(); $('ssmView').scrollTop = Math.max(0, $('sqCard').offsetTop + $('sqCard').offsetHeight - 10); });
            $('sqStats').addEventListener('click', e => { const c = e.target.closest('.sq-chip'); if (!c) return; cStatus.set(c.dataset.s); search(); });
            document.querySelectorAll('#ssmView .sq-th .srt').forEach(h => h.addEventListener('click', () => { if (sortKey === h.dataset.k) sortDir = -sortDir; else { sortKey = h.dataset.k; sortDir = h.dataset.k === 'status' ? 1 : -1; } search(true); }));
            $('sqSearch').addEventListener('click', () => search());
            $('sqReset').addEventListener('click', () => { setDefaults(); search(); });
            $('sqCard').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && !e.target.classList.contains('sq-csearch')) search(); });
            $('sqToggle').addEventListener('click', () => { const c = $('sqCard').classList.toggle('collapsed'); $('sqToggle').firstElementChild.className = 'fa-solid ' + (c ? 'fa-eye' : 'fa-eye-slash'); });
            $('sqExtract').addEventListener('click', () => {
                if (!filtered.length) return;
                const txt = filtered.map(m => '==== MESSAGE #' + m.id + ' | ' + m.type + ' ' + m.action + ' | ' + m.status + ' | ' + m.partner + ' | created ' + fmtD(m.createdAt) + ' ' + fmtT(m.createdAt) + ' GMT by ' + m.createdBy + (m.error ? ' | ' + m.error : '') + ' ====\n' + m.text).join('\n\n') + '\n';
                const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' })); a.download = (isAvs ? 'avs_queue_' : 'ssm_queue_') + fl.flight + '.txt'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(a.href);
                toast(filtered.length + ' messages extracted', 'fa-download');
            });
            const closeTab = () => { window.close(); setTimeout(() => { if (!window.closed) location.href = 'flight-lists.html'; }, 150); };
            $('sqCloseTop').addEventListener('click', closeTab); $('sqBack').addEventListener('click', () => { location.href = 'flight-lists.html?msgmenu=true&id=' + encodeURIComponent(fl.id); });

            setDefaults(); search();
        })();
    ;

        (function () {
            const q = new URLSearchParams(location.search);
            if (q.get('msgmenu') !== 'true') return;
            const $ = id => document.getElementById(id);
            const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            $('mxView').style.display = 'block'; document.body.style.overflow = 'hidden'; document.title = 'Message exchange | US-Bangla Inventory';
            let all = []; try { all = JSON.parse(localStorage.getItem('flightData') || '[]'); } catch (e) {}
            const fl = all.find(f => String(f.id) === q.get('id'));
            if (fl) $('mxFlight').innerHTML = '<span class="mx-fn">' + esc(fl.flight) + '</span><div class="mx-fi"><label>Date</label><b>' + esc(fl.day) + '</b></div><div class="mx-fi"><label>Route</label><b>' + esc(fl.route) + '</b></div><div class="mx-fi"><label>Departure</label><b>' + esc(fl.time) + '</b></div><div class="mx-fi"><label>Aircraft</label><b>' + esc(fl.aircraftModel) + ' · ' + esc(fl.aircraftReg) + '</b></div>';
            let tt; const toast = t => { const el = $('mxToast'); el.innerHTML = '<i class="fa-solid fa-circle-info"></i>' + esc(t); el.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('show'), 2400); };
            $('mxView').addEventListener('click', e => {
                const t = e.target.closest('.mx-tile'); if (!t) return;
                if (t.dataset.go === 'markmsg') { location.href = 'flight-lists.html?markmsg=true&id=' + encodeURIComponent(q.get('id') || ''); return; }
                if (t.dataset.go === 'writemsg') { location.href = 'flight-lists.html?writemsg=true&id=' + encodeURIComponent(q.get('id') || ''); return; }
                if (t.dataset.go === 'oag') { location.href = 'flight-lists.html?oag=true&id=' + encodeURIComponent(q.get('id') || ''); return; }
                if (t.dataset.go === 'ssimimport') { location.href = 'flight-lists.html?ssimimport=true&id=' + encodeURIComponent(q.get('id') || ''); return; }
                if (t.dataset.go === 'avsimport') { location.href = 'flight-lists.html?avsimport=true&id=' + encodeURIComponent(q.get('id') || ''); return; }
                if (t.dataset.go === 'avsrecap') { location.href = 'flight-lists.html?avsrecap=true&id=' + encodeURIComponent(q.get('id') || ''); return; }
                if (t.dataset.go === 'ssim' || /messages (received|sent)$/i.test(t.dataset.t || '')) { location.href = 'flight-lists.html?ssm=true' + (/^AVS /.test(t.dataset.t || '') ? '&kind=avs' : /^Booking /.test(t.dataset.t || '') ? '&kind=booking' : '') + '&id=' + encodeURIComponent(q.get('id') || ''); return; }
                toast(t.dataset.t + ' is not available yet');
            });
            $('mxClose').addEventListener('click', () => { window.close(); setTimeout(() => { if (!window.closed) location.href = 'flight-lists.html'; }, 150); });
        })();
    ;

        (function () {
            const q = new URLSearchParams(location.search);
            if (q.get('avsrecap') !== 'true') return;
            const $ = id => document.getElementById(id);
            const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            $('avView').style.display = 'block'; document.body.style.overflow = 'hidden'; document.title = 'AVS Recap | US-Bangla Inventory';
            const id = q.get('id') || '';
            let all = []; try { all = JSON.parse(localStorage.getItem('flightData') || '[]'); } catch (e) {}
            const fl = all.find(f => String(f.id) === id);
            const MON = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
            const today = new Date().toISOString().slice(0, 10);
            let fDate = today; if (fl) { const m = /(\d{2})([A-Z]{3})(\d{2})/.exec((fl.day || '').toUpperCase()); if (m) fDate = new Date(Date.UTC(2000 + +m[3], Math.max(0, MON.indexOf(m[2])), +m[1])).toISOString().slice(0, 10); }

            // multi-select list: click rows to toggle; "All" is exclusive
            function List(host, opts, o) {
                o = o || {}; const sel = new Set(o.all ? ['All'] : []), selTxt = o.selId ? $(o.selId) : null;
                function draw() {
                    host.innerHTML = opts.map(x => x.sep ? '<div class="av-opt sep"></div>' : x.head ? '<div class="av-opt head">' + esc(x.l) + '</div>' : '<div class="av-opt' + (sel.has(x.v) ? ' on' : '') + '" data-v="' + esc(x.v) + '"><span class="bx">' + (sel.has(x.v) ? '<i class="fa-solid fa-check"></i>' : '') + '</span><span>' + esc(x.l) + '</span></div>').join('');
                    if (selTxt) selTxt.innerHTML = sel.size && !sel.has('All') ? '<b>' + sel.size + '</b> selected' : (o.all ? 'All selected' : 'None selected = all statuses');
                }
                host.addEventListener('click', e => {
                    const r = e.target.closest('.av-opt[data-v]'); if (!r) return; const v = r.dataset.v;
                    if (v === 'All') { sel.clear(); sel.add('All'); } else { sel.delete('All'); sel.has(v) ? sel.delete(v) : sel.add(v); if (o.all && !sel.size) sel.add('All'); }
                    draw();
                });
                draw(); return { get: () => [...sel], text: () => { const a = [...sel]; return !a.length ? 'All' : a.join(', '); } };
            }
            const lPartners = List($('avPartners'), [{ v: 'All', l: 'All' }, { v: '1U', l: '1U - Google (ITA Software)' }, { v: '1G', l: '1G - Galileo 1G' }, { v: '1S', l: '1S - Sabre 1S' }, { v: '1E', l: '1E - TravelSky 1E' }], { all: true, selId: 'avPartnersSel' });
            const lStatus = List($('avStatus'), [{ head: 1, l: 'Status' }, { sep: 1 }, { v: 'CR', l: 'CR-FC:Request Only' }, { v: 'AS', l: 'AS-Flight open' }, { v: 'CN', l: 'CN-Flight not operating' }, { v: 'CS', l: 'CS-Segment not operating' }, { v: 'CL', l: 'CL-FC:WL open' }, { v: 'CC', l: 'CC-FC:WL closed' }, { v: 'LR', l: 'LR-LC:Request Only' }, { v: 'LN', l: 'LN-Landing Cancel' }], { selId: 'avStatusSel' });
            const lOp = List($('avCsOp'), [{ v: 'All', l: 'All' }], { all: true }), lMk = List($('avCsMk'), [{ v: 'All', l: 'All' }], { all: true });

            // defaults synced with the flight
            $('avOpFrom').value = q.get('from') || fDate; $('avOpTo').value = q.get('to') || fDate;   // "Open flights" from the OAG page passes its period
            if (fl) { const m = /^[A-Z0-9]{2}(\d+)$/.exec(fl.flight || ''), r = (fl.route || '').split('→').map(s => s.trim()); $('avFn').value = m ? m[1] : ''; $('avDep').value = r[0] || ''; $('avArr').value = r[1] || ''; }
            let tt; const toast = (t, ic) => { const el = $('avToast'); el.innerHTML = '<i class="fa-solid ' + (ic || 'fa-circle-info') + '"></i>' + esc(t); el.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('show'), 2600); };
            const fmt = d => d ? d.split('-').reverse().join('/') : '—';

            function criteria() {
                const v = x => $(x).value.trim();
                return { open: $('avOpen').checked, above9: $('avAbove9').checked, partners: lPartners.get(), status: lStatus.get(), pubFrom: v('avPubFrom'), pubTo: v('avPubTo'), opFrom: v('avOpFrom'), opTo: v('avOpTo'), fn: v('avFn'), cls: v('avCls').toUpperCase(), dep: v('avDep').toUpperCase(), arr: v('avArr').toUpperCase() };
            }
            function estimate(c) {
                const partners = c.partners.includes('All') ? 4 : c.partners.length;
                const days = c.opFrom && c.opTo ? Math.max(1, Math.round((Date.parse(c.opTo) - Date.parse(c.opFrom)) / 864e5) + 1) : 1;
                const flights = c.fn ? 1 : 20, classes = c.cls ? 1 : 10, st = c.status.length || 8;
                return partners * days * flights * ((c.open ? 1 : 0) + (c.above9 ? Math.ceil(classes * 0.6) : classes)) * (c.status.length ? Math.max(1, Math.ceil(st / 4)) : 1);
            }
            let pending = null;
            $('avGo').addEventListener('click', () => {
                const c = criteria();
                if (!c.fn && !(c.opFrom && c.opTo) && !(c.pubFrom && c.pubTo)) { toast('Select a flight or a period before launching an AVS recap', 'fa-triangle-exclamation'); return; }
                if (c.opFrom && c.opTo && c.opFrom > c.opTo) { toast('"Flights operating between" start date is after its end date', 'fa-triangle-exclamation'); return; }
                if (c.pubFrom && c.pubTo && c.pubFrom > c.pubTo) { toast('"Schedules published between" start date is after its end date', 'fa-triangle-exclamation'); return; }
                pending = c; const n = estimate(c);
                const rows = [['Type', c.open ? 'Full AVS recap (flight opening + RBDs)' : 'AVS recap on RBD opening'], ['Per-class messages', c.above9 ? 'Only classes with availability above 9' : 'All classes'], ['Partners', c.partners.join(', ')], ['Flight status', c.status.length ? c.status.join(', ') : 'All'],
                    ['Operating', fmt(c.opFrom) + ' → ' + fmt(c.opTo)], ['Published', c.pubFrom || c.pubTo ? fmt(c.pubFrom) + ' → ' + fmt(c.pubTo) : 'Any'], ['Flight / class', (c.fn || 'All flights') + ' / ' + (c.cls || 'All classes')], ['Airports', (c.dep || 'Any') + ' → ' + (c.arr || 'Any')]];
                $('avSum').innerHTML = rows.map(r => '<dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd>').join(''); $('avEst').textContent = n.toLocaleString();
                $('avModal').classList.add('show');
            });
            $('avCancel').addEventListener('click', () => $('avModal').classList.remove('show'));
            $('avModal').addEventListener('click', e => { if (e.target === $('avModal')) $('avModal').classList.remove('show'); });
            $('avOk').addEventListener('click', () => {
                const c = pending, n = estimate(c), b = $('avOk'), t0 = performance.now(); b.disabled = true; b.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Launching...';
                setTimeout(() => {
                    b.disabled = false; b.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Launch'; $('avModal').classList.remove('show');
                    $('avPTime').textContent = ((performance.now() - t0) / 1000).toFixed(2);
                    $('avRes1').textContent = 'Message(s) saved successfully.' + (c.open ? '(Flights published)' : '(RBDs published)');
                    $('avRes2').textContent = n.toLocaleString() + ' Message(s) sent';
                    $('avResult').classList.add('show'); $('avView').scrollTop = 0;
                }, Math.min(3600, 700 + Math.round(n / 4)));
            });
            $('avResultLink').addEventListener('click', () => { location.href = 'flight-lists.html?ssm=true&id=' + encodeURIComponent(id); });
            $('avBack').addEventListener('click', () => { location.href = 'flight-lists.html?msgmenu=true&id=' + encodeURIComponent(id); });
        })();
    ;

        (function () {
            const q = new URLSearchParams(location.search);
            const isSsim = q.get('ssimimport') === 'true';
            if (q.get('avsimport') !== 'true' && !isSsim) return;
            const $ = id => document.getElementById(id);
            const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
            const pad = (n, l) => String(n).padStart(l || 2, '0');
            $('axView').style.display = 'block'; document.body.style.overflow = 'hidden'; document.title = 'Extract ' + (isSsim ? 'SSIM' : 'AVS') + ' import | US-Bangla Inventory';
            if (isSsim) { document.querySelector('#axView .ax-crumbs b').textContent = 'Extract SSIM import'; document.querySelector('#axView .ax-title span').innerHTML = 'Extract SSIM import report<small>Export the flight schedule messages imported from your partners</small>'; }
            const id = q.get('id') || '';
            let all = []; try { all = JSON.parse(localStorage.getItem('flightData') || '[]'); } catch (e) {}
            const fl = all.find(f => String(f.id) === id) || all[0];
            const MON = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'], DAY = 864e5, NOW = Date.now();
            const parseDay = s => { const m = /(\d{2})([A-Z]{3})(\d{2})/.exec((s || '').toUpperCase()); return m ? Date.UTC(2000 + +m[3], Math.max(0, MON.indexOf(m[2])), +m[1]) : Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()); };
            const fmtD = ms => { const d = new Date(ms); return pad(d.getUTCDate()) + '/' + pad(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear(); };
            const fmtT = ms => { const d = new Date(ms); return pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds()); };
            const iso = ms => new Date(ms).toISOString().slice(0, 10);
            const toFlt = f => { const rt = (f.route || '').split('→').map(s => s.trim()), fm = /^([A-Z0-9]{2})(\d+)$/.exec(f.flight || '') || [0, 'BS', '0']; return { flight: f.flight, al: fm[1], num: fm[2], dep: rt[0] || 'DAC', arr: rt[1] || '', day: parseDay(f.day) }; };
            if (!fl) { $('axRows').innerHTML = '<tr><td colspan="7"><div class="ax-empty"><i class="fa-regular fa-folder-open"></i>Flight data not found. Open this report from the Flight List.</div></td></tr>'; return; }
            const mine = toFlt(fl), fDay = mine.day, seen = {}, others = all.filter(f => f.flight && f.flight !== fl.flight && !seen[f.flight] && (seen[f.flight] = 1)).map(toFlt);
            $('axFlight').innerHTML = '<span class="ax-fn">' + esc(fl.flight) + '</span><div class="ax-fi"><label>Date</label><b>' + esc(fl.day) + '</b></div><div class="ax-fi"><label>Route</label><b>' + esc(fl.route) + '</b></div><div class="ax-fi"><label>Departure</label><b>' + esc(fl.time) + '</b></div><div class="ax-fi"><label>Aircraft</label><b>' + esc(fl.aircraftModel) + ' · ' + esc(fl.aircraftReg) + '</b></div><span class="ax-sync">Synced with Flight List</span>';

            // ---------- AVS import messages for this flight (stable per flight) ----------
            function seeded(seed) { let a = 0; for (let i = 0; i < seed.length; i++) a = (a * 31 + seed.charCodeAt(i)) >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
            const rnd = seeded((isSsim ? 'ssimimp' : 'avsimp') + fl.flight + fl.day), ri = n => Math.floor(rnd() * n), pick = a => a[ri(a.length)];
            const PARTNERS = [['1U', 'Google (ITA Software)'], ['1G', 'Galileo 1G'], ['1S', 'Sabre 1S'], ['1E', 'TravelSky 1E']];
            const STAFF = ['Kamal Md. Asif', 'Robin Robayet Ahmed', 'Tanni Nishat Tasnim', 'Rizu Rizuana Hasan', 'Al Mamun', 'Haque Sabbir', 'Kader Ripon', 'Lakshmi', 'Nizu', 'Pranto', 'Hasan', 'Kabir'];
            const ERR = ['Syntax error on line 3: unexpected token', 'Unknown booking class in availability line', 'Flight not found in the inventory', 'Availability value out of range (0-99)'];
            const CLS = 'YBHMRUNVXTOIKQESGL'.split('');
            const alnum = n => { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; let s = ''; for (let i = 0; i < n; i++) s += c[ri(c.length)]; return s; };
            const raw = [];
            for (let i = 0; i < 80; i++) {
                const own = rnd() < 0.8 || !others.length, f = own ? mine : pick(others), createdAt = NOW - Math.floor(rnd() * 150 * DAY), cd = new Date(createdAt), fday = own ? fDay : f.day + (ri(8) - 2) * DAY;
                const type = isSsim ? (rnd() < 0.82 ? 'SSM' : 'ASM') : rnd() < 0.7 ? 'AVS' : 'AVS RECAP', pr = pick(PARTNERS), roll = rnd(), recent = createdAt > NOW - 2 * DAY;
                const status = recent && rnd() < 0.3 ? 'Pending' : roll < 0.76 ? 'Imported' : roll < 0.84 ? 'Pending' : roll < 0.92 ? 'Invalid Message' : 'Invalid Address';
                const cls = CLS.slice(0, type === 'AVS RECAP' ? 12 : 5 + ri(5)).map(k => k + (type === 'AVS' && rnd() < 0.25 ? 0 : 1 + ri(9))).join(' ');
                const d = new Date(fday), act = pick(type === 'ASM' ? ['TIM', 'RPL', 'CNL', 'CNL', 'EQT', 'NEW', 'CON', 'FLT', 'ADM', 'RRT', 'RIN'] : ['NEW', 'RPL', 'RPL', 'TIM', 'TIM', 'CNL', 'EQT', 'CON', 'FLT', 'ADM', 'RRT', 'SKD']), dp = pick(['1234567', '1234567', '135', '246', '12345', '67', '17']), hh = pad(6 + ri(14)) + pad(5 * ri(12)), end = new Date(fday + 60 * DAY);
                const ref = pad(cd.getUTCDate()) + MON[cd.getUTCMonth()] + pad(cd.getUTCHours()) + pad(cd.getUTCMinutes()) + ri(10) + 'E001/000001-' + f.al + f.num.padStart(4, '0') + '/' + pad(d.getUTCDate()) + MON[d.getUTCMonth()];
                const per = pad(d.getUTCDate()) + MON[d.getUTCMonth()] + String(d.getUTCFullYear()).slice(-2) + ' ' + pad(end.getUTCDate()) + MON[end.getUTCMonth()] + String(end.getUTCFullYear()).slice(-2) + ' ' + dp, legs = f.dep + hh + ' ' + f.arr + pad((+hh.slice(0, 2) + 1) % 24) + hh.slice(2);
                const lines = isSsim ? [alnum(6) + (ri(8) + 2) + alnum(1), '.' + pr[0] + 'XXXXX ' + pad(cd.getUTCDate()) + pad(cd.getUTCHours()) + pad(cd.getUTCMinutes()), type, 'LT', ref, act].concat(
                    // SSM: flight + period + days of operation; ASM: flight/date only (one specific date, no pattern)
                    type === 'SSM' ? [f.flight, per] : [f.flight + '/' + pad(d.getUTCDate()) + MON[d.getUTCMonth()] + String(d.getUTCFullYear()).slice(-2)],
                    act === 'NEW' || act === 'RPL' || act === 'TIM' || act === 'RRT' ? [legs] : act === 'EQT' || act === 'CON' ? ['J 73H YBHMRUNVXTOIKQESGL'] : act === 'FLT' ? [f.al + String(+f.num + 100)] : act === 'ADM' ? ['SI OPERATIONAL NOTICE'] : act === 'SKD' ? [pad(end.getUTCDate()) + MON[end.getUTCMonth()] + String(end.getUTCFullYear()).slice(-2) + ' ' + pad(new Date(fday + 120 * DAY).getUTCDate()) + MON[new Date(fday + 120 * DAY).getUTCMonth()] + String(new Date(fday + 120 * DAY).getUTCFullYear()).slice(-2) + ' ' + dp] : []) : [alnum(6) + (ri(8) + 2) + alnum(1), '.' + pr[0] + 'XXXXX ' + pad(cd.getUTCDate()) + pad(cd.getUTCHours()) + pad(cd.getUTCMinutes()), 'AVS', f.al + f.num.padStart(4, '0') + '/' + pad(d.getUTCDate()) + MON[d.getUTCMonth()] + ' ' + f.dep + f.arr, cls];
                const createdBy = rnd() < 0.6 ? 'System' : pick(STAFF), recvAt = createdAt + (3 + ri(40)) * 1000;
                raw.push({ type: type, partner: pr[0], partnerName: pr[1], al: f.al, num: f.num, flight: f.flight, fday: fday, hdr: lines[0], text: lines.join('\n'), status: status,
                    error: status === 'Imported' ? '' : status === 'Pending' ? 'Waiting to be imported' : status === 'Invalid Address' ? 'Sender ' + pr[0] + ' is not an authorised partner address' : pick(ERR),
                    prio: status === 'Imported' ? 'None' : status === 'Invalid Address' ? 'High' : status === 'Invalid Message' ? 'Medium' : 'Low', createdBy: createdBy, createdAt: createdAt, recvAt: recvAt, modBy: status === 'Imported' ? 'System' : createdBy, modAt: recvAt });
            }
            raw.sort((a, b) => a.createdAt - b.createdAt); raw.forEach((m, i) => m.id = 189400000 + i * 2700 + ((i * 6151) % 2500));
            const msgs = raw, sCls = { 'Imported': 'ok', 'Pending': 'pe', 'Invalid Address': 'ia', 'Invalid Message': 'im' };

            // ---------- dropdowns ----------
            const combos = [];
            function Combo(host, o) {
                const multi = !!o.multi, sel = new Set(o.value == null || o.value === '' ? [] : [].concat(o.value));
                host.classList.add('ax-combo');
                host.innerHTML = '<button type="button" class="ax-cbtn"><span class="ax-clabel"></span><i class="fa-solid fa-caret-down"></i></button><div class="ax-cpanel">' + (o.search ? '<input class="ax-csearch" placeholder="Search...">' : '') + (multi ? '<div class="ax-cact"><button type="button" data-a="all">Select all</button><button type="button" data-a="none">Clear</button></div>' : '') + '<div class="ax-clist"></div></div>';
                const btn = host.querySelector('.ax-cbtn'), lab = host.querySelector('.ax-clabel'), list = host.querySelector('.ax-clist'), srch = host.querySelector('.ax-csearch'), opts = (o.blank ? [{ v: '', l: o.blank }] : []).concat(o.options), self = {};
                const label = () => { const a = [...sel]; let t = o.placeholder; if (a.length === 1) t = (opts.find(x => x.v === a[0]) || { l: a[0] }).l; else if (a.length > 1) t = a.length + ' selected'; lab.textContent = t; lab.classList.toggle('ph', !a.length); };
                const draw = () => { const t = srch ? srch.value.trim().toLowerCase() : '', rows = opts.filter(x => !t || x.l.toLowerCase().includes(t)); list.innerHTML = rows.length ? rows.map(x => { const on = multi ? sel.has(x.v) : (sel.has(x.v) || (x.v === '' && !sel.size)); return '<div class="ax-copt' + (on ? ' on' : '') + '" data-v="' + esc(x.v) + '">' + (multi ? '<span class="bx">' + (on ? '<i class="fa-solid fa-check"></i>' : '') + '</span>' : '') + '<span>' + esc(x.l) + '</span></div>'; }).join('') : '<div class="ax-cempty">No match</div>'; };
                const change = () => { label(); draw(); update(); };
                self.get = () => multi ? [...sel] : ([...sel][0] || ''); self.set = v => { sel.clear(); (v == null || v === '' ? [] : [].concat(v)).forEach(x => sel.add(x)); label(); draw(); }; self.close = () => host.classList.remove('open');
                btn.addEventListener('click', e => { e.stopPropagation(); const was = host.classList.contains('open'); combos.forEach(c => c.close()); if (!was) { host.classList.add('open'); if (srch) { srch.value = ''; draw(); srch.focus(); } } });
                host.querySelector('.ax-cpanel').addEventListener('click', e => {
                    e.stopPropagation(); const a = e.target.closest('[data-a]'); if (a) { sel.clear(); if (a.dataset.a === 'all') opts.forEach(x => x.v !== '' && sel.add(x.v)); change(); return; }
                    const op = e.target.closest('.ax-copt'); if (!op) return; const v = op.dataset.v;
                    if (multi) { sel.has(v) ? sel.delete(v) : sel.add(v); } else { sel.clear(); if (v !== '') sel.add(v); host.classList.remove('open'); } change();
                });
                if (srch) srch.addEventListener('input', draw); label(); draw(); combos.push(self); return self;
            }
            document.addEventListener('click', () => combos.forEach(c => c.close())); document.addEventListener('keydown', e => { if (e.key === 'Escape') combos.forEach(c => c.close()); });
            const L = a => a.map(x => ({ v: x, l: x })), people = ['System'].concat(STAFF.slice().sort((a, b) => a.localeCompare(b)), ['Milon Hossain']);
            const cType = Combo($('axType'), { multi: true, options: L(isSsim ? ['SSM', 'ASM'] : ['AVS', 'AVS RECAP']), placeholder: 'Nothing selected' });
            const cStatus = Combo($('axStatus'), { options: L(['Imported', 'Pending', 'Invalid Address', 'Invalid Message']), blank: '-- All --', placeholder: '-- All --' });
            const cPartner = Combo($('axPartner'), { multi: true, search: true, options: PARTNERS.map(p => ({ v: p[0], l: p[0] + ' - ' + p[1] })), placeholder: 'Nothing selected' });
            const cCby = Combo($('axCby'), { search: true, options: L(people), blank: 'Anyone', placeholder: 'Anyone' }), cMby = Combo($('axMby'), { search: true, options: L(people), blank: 'Anyone', placeholder: 'Anyone' });
            const cPrio = Combo($('axPrio'), { options: L(['High', 'Medium', 'Low', 'None']), blank: 'All', placeholder: 'All' });
            const cPer = Combo($('axPer'), { options: L(['10', '20', '50', '100']), value: '20', placeholder: '20' });

            // ---------- filters ----------
            function setDefaults() {
                ['axRfD', 'axRfT', 'axRtD', 'axRtT', 'axMfD', 'axMfT', 'axMtD', 'axMtT', 'axCtD', 'axCtT', 'axHdr', 'axContent', 'axErr', 'axMid'].forEach(x => $(x).value = '');
                $('axCfD').value = iso(NOW - 30 * DAY); $('axCfT').value = '00:00:00';
                $('axAl').value = mine.al; $('axFn').value = mine.num; $('axFdate').value = iso(fDay);
                cType.set([]); cStatus.set(''); cPartner.set([]); cCby.set(''); cMby.set(''); cPrio.set(''); cPer.set('20'); update();
            }
            const tms = (d, t, def) => { const dv = $(d).value; if (!dv) return null; let tv = $(t).value || def; if (tv.length === 5) tv += ':00'; const v = Date.parse(dv + 'T' + tv + 'Z'); return isNaN(v) ? null : v; };
            const like = s => { s = s.trim(); return s ? new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*'), 'i') : null; };
            function read() {
                const fd = $('axFdate').value ? Date.parse($('axFdate').value + 'T00:00:00Z') : null;
                return { cFrom: tms('axCfD', 'axCfT', '00:00:00'), cTo: tms('axCtD', 'axCtT', '23:59:59'), types: cType.get(), status: cStatus.get(), al: $('axAl').value.trim().toUpperCase(), fn: $('axFn').value.trim(), fd: fd, partners: cPartner.get(),
                    hdr: like($('axHdr').value), content: like($('axContent').value), err: like($('axErr').value), mid: $('axMid').value.trim(), rFrom: tms('axRfD', 'axRfT', '00:00:00'), rTo: tms('axRtD', 'axRtT', '23:59:59'),
                    cBy: cCby.get(), mBy: cMby.get(), mFrom: tms('axMfD', 'axMfT', '00:00:00'), mTo: tms('axMtD', 'axMtT', '23:59:59'), prio: cPrio.get() };
            }
            function ok(m, f) {
                if (f.cFrom != null && m.createdAt < f.cFrom) return false; if (f.cTo != null && m.createdAt > f.cTo) return false;
                if (f.types.length && !f.types.includes(m.type)) return false; if (f.status && m.status !== f.status) return false;
                if (f.al && m.al !== f.al) return false; if (f.fn && parseInt(m.num, 10) !== parseInt(f.fn, 10)) return false; if (f.fd != null && m.fday !== f.fd) return false;
                if (f.partners.length && !f.partners.includes(m.partner)) return false; if (f.hdr && !f.hdr.test(m.hdr)) return false; if (f.content && !f.content.test(m.text)) return false; if (f.err && !f.err.test(m.error || '')) return false;
                if (f.mid && !String(m.id).includes(f.mid)) return false; if (f.rFrom != null && m.recvAt < f.rFrom) return false; if (f.rTo != null && m.recvAt > f.rTo) return false;
                if (f.cBy && m.createdBy !== f.cBy) return false; if (f.mBy && m.modBy !== f.mBy) return false; if (f.mFrom != null && m.modAt < f.mFrom) return false; if (f.mTo != null && m.modAt > f.mTo) return false; if (f.prio && m.prio !== f.prio) return false;
                return true;
            }
            let matched = [];
            function update() {
                const f = read(); matched = msgs.filter(m => ok(m, f)).sort((a, b) => b.createdAt - a.createdAt);
                const per = +cPer.get() || 20, rows = matched.slice(0, per);
                $('axCount').textContent = matched.length; $('axRange').textContent = matched.length > per ? '(showing first ' + per + ')' : '';
                $('axRows').innerHTML = rows.length ? rows.map(m => '<tr><td><span class="ax-id">#' + m.id + '</span><div class="ax-mono">' + esc(m.hdr) + '</div></td><td><span class="ax-pill' + (m.type === 'AVS' || m.type === 'SSM' ? ' rc' : '') + '">' + m.type + '</span></td><td><b>' + esc(m.flight) + '</b><div class="ax-mono">' + fmtD(m.fday) + '</div></td><td><b>' + m.partner + '</b><div class="ax-mono">' + esc(m.partnerName) + '</div></td><td><span class="ax-badge ' + sCls[m.status] + '">' + m.status + '</span></td><td>' + fmtD(m.recvAt) + '<div class="ax-mono">' + fmtT(m.recvAt) + '</div></td><td>' + esc(m.createdBy) + '</td></tr>').join('')
                    : '<tr><td colspan="7"><div class="ax-empty"><i class="fa-regular fa-envelope-open"></i>No imported AVS messages match your search criteria.</div></td></tr>';
                $('axExtract').disabled = !matched.length;
                const c = [], v = x => $(x).value.trim();
                if (cPartner.get().length) c.push('Partner: ' + cPartner.get().join(', ')); [['axHdr', 'Header'], ['axContent', 'Content'], ['axErr', 'Error'], ['axMid', 'Id']].forEach(x => { if (v(x[0])) c.push(x[1] + ': ' + v(x[0])); });
                if (v('axRfD') || v('axRtD')) c.push('Received between'); if (cCby.get()) c.push('Created by: ' + cCby.get()); if (cMby.get()) c.push('Modified by: ' + cMby.get()); if (v('axMfD') || v('axMtD')) c.push('Modified between'); if (cPrio.get()) c.push('Priority: ' + cPrio.get());
                $('axCrit').innerHTML = c.map(t => '<span>' + esc(t) + '</span>').join('');
            }
            let tt; const toast = (t, ic) => { const el = $('axToast'); el.innerHTML = '<i class="fa-solid ' + (ic || 'fa-circle-check') + '"></i>' + esc(t); el.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('show'), 2600); };
            let deb; $('axCard').addEventListener('input', () => { clearTimeout(deb); deb = setTimeout(update, 200); }); $('axCard').addEventListener('change', update);
            $('axToggle').addEventListener('click', () => { const c = $('axCard').classList.toggle('collapsed'); $('axToggle').firstElementChild.className = 'fa-solid ' + (c ? 'fa-eye' : 'fa-eye-slash'); });
            $('axReset').addEventListener('click', setDefaults);
            $('axExtract').addEventListener('click', () => {
                update(); if (!matched.length) { toast('Nothing to extract for these criteria', 'fa-triangle-exclamation'); return; }
                const head = (isSsim ? 'SSIM' : 'AVS') + ' IMPORT REPORT - ' + fl.flight + ' - generated ' + fmtD(NOW) + ' ' + fmtT(NOW) + ' GMT - ' + matched.length + ' message(s)\n\n';
                const txt = head + matched.map(m => '==== MESSAGE #' + m.id + ' | ' + m.type + ' | ' + m.status + ' | ' + m.partner + ' | received ' + fmtD(m.recvAt) + ' ' + fmtT(m.recvAt) + ' GMT' + (m.error ? ' | ' + m.error : '') + ' ====\n' + m.text).join('\n\n') + '\n';
                const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' })); a.download = (isSsim ? 'ssim_import_' : 'avs_import_') + fl.flight + '.txt'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(a.href);
                toast(matched.length + ' message(s) extracted to text file', 'fa-download');
            });
            $('axBack').addEventListener('click', () => { location.href = 'flight-lists.html?msgmenu=true&id=' + encodeURIComponent(id); });
            setDefaults();
        })();
    ;

    /* OAG schedule request form template (SpreadsheetML), generated from PublishOAG.[2021Apr23].[2021Oct23].xls */
    window.OAG_TPL={"pre":"\u003c?xml version=\"1.0\"?\u003e\r\n\u003c?mso-application progid=\"Excel.Sheet\"?\u003e\r\n\u003cWorkbook xmlns=\"urn:schemas-microsoft-com:office:spreadsheet\"\r\n xmlns:o=\"urn:schemas-microsoft-com:office:office\"\r\n xmlns:x=\"urn:schemas-microsoft-com:office:excel\"\r\n xmlns:dt=\"uuid:C2F41010-65B3-11d1-A29F-00AA00C14882\"\r\n xmlns:ss=\"urn:schemas-microsoft-com:office:spreadsheet\"\r\n xmlns:html=\"http://www.w3.org/TR/REC-html40\"\u003e\r\n \u003cDocumentProperties xmlns=\"urn:schemas-microsoft-com:office:office\"\u003e\r\n  \u003cAuthor\u003ecpickering\u003c/Author\u003e\r\n  \u003cLastAuthor\u003emilonhossain\u003c/LastAuthor\u003e\r\n  \u003cLastPrinted\u003e2004-10-12T09:45:59Z\u003c/LastPrinted\u003e\r\n  \u003cCreated\u003e1996-10-14T23:33:28Z\u003c/Created\u003e\r\n  \u003cLastSaved\u003e2004-10-12T09:46:35Z\u003c/LastSaved\u003e\r\n  \u003cVersion\u003e16.00\u003c/Version\u003e\r\n \u003c/DocumentProperties\u003e\r\n \u003cCustomDocumentProperties xmlns=\"urn:schemas-microsoft-com:office:office\"\u003e\r\n  \u003c_AdHocReviewCycleID dt:dt=\"float\"\u003e1149289837\u003c/_AdHocReviewCycleID\u003e\r\n  \u003c_EmailSubject dt:dt=\"string\"\u003eData request form\u003c/_EmailSubject\u003e\r\n  \u003c_AuthorEmail dt:dt=\"string\"\u003eKWiseham@oag.com\u003c/_AuthorEmail\u003e\r\n  \u003c_AuthorEmailDisplayName dt:dt=\"string\"\u003eWiseham, Kim (OAG)\u003c/_AuthorEmailDisplayName\u003e\r\n  \u003c_PreviousAdHocReviewCycleID dt:dt=\"float\"\u003e1149289837\u003c/_PreviousAdHocReviewCycleID\u003e\r\n  \u003c_ReviewingToolsShownOnce dt:dt=\"string\"\u003e\u003c/_ReviewingToolsShownOnce\u003e\r\n \u003c/CustomDocumentProperties\u003e\r\n \u003cOfficeDocumentSettings xmlns=\"urn:schemas-microsoft-com:office:office\"\u003e\r\n  \u003cAllowPNG/\u003e\r\n \u003c/OfficeDocumentSettings\u003e\r\n \u003cExcelWorkbook xmlns=\"urn:schemas-microsoft-com:office:excel\"\u003e\r\n  \u003cWindowHeight\u003e9120\u003c/WindowHeight\u003e\r\n  \u003cWindowWidth\u003e12120\u003c/WindowWidth\u003e\r\n  \u003cWindowTopX\u003e120\u003c/WindowTopX\u003e\r\n  \u003cWindowTopY\u003e120\u003c/WindowTopY\u003e\r\n  \u003cTabRatio\u003e811\u003c/TabRatio\u003e\r\n  \u003cProtectStructure\u003eFalse\u003c/ProtectStructure\u003e\r\n  \u003cProtectWindows\u003eFalse\u003c/ProtectWindows\u003e\r\n \u003c/ExcelWorkbook\u003e\r\n \u003cStyles\u003e\r\n  \u003cStyle ss:ID=\"Default\" ss:Name=\"Normal\"\u003e\r\n   \u003cAlignment ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders/\u003e\r\n   \u003cFont ss:FontName=\"Arial\"/\u003e\r\n   \u003cInterior/\u003e\r\n   \u003cNumberFormat/\u003e\r\n   \u003cProtection/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421344984\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"11\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421345004\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"11\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421345024\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421345044\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421345064\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421345084\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"11\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421344384\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\" ss:Bold=\"1\"\r\n    ss:Underline=\"Single\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421344404\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"11\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421344424\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421344444\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"11\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421344524\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421344544\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\"/\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421344564\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421343444\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"11\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421343464\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"11\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421343484\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"11\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421343524\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"11\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421343544\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421343564\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421345184\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Left\" ss:Vertical=\"Center\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#C0C0C0\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421345204\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#C0C0C0\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421345224\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421343584\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421343604\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\" ss:Bold=\"1\"\r\n    ss:Underline=\"Single\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421345384\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Bold=\"1\" ss:Underline=\"Single\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421345404\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421345424\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Left\" ss:Vertical=\"Center\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#C0C0C0\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"m421345444\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\" ss:Bold=\"1\"\r\n    ss:Underline=\"Single\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s23\"\u003e\r\n   \u003cBorders/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s24\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s25\"\u003e\r\n   \u003cBorders/\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s26\"\u003e\r\n   \u003cBorders/\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s27\"\u003e\r\n   \u003cBorders/\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s28\"\u003e\r\n   \u003cBorders/\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s29\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s30\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s31\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s32\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s33\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s34\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s35\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s36\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s37\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s38\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s39\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s40\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Left\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\" ss:Bold=\"1\"\r\n    ss:Underline=\"Single\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s41\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Left\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\" ss:Bold=\"1\"\r\n    ss:Underline=\"Single\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s42\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s43\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s44\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s45\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s46\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s47\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s48\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s49\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s50\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#C0C0C0\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s51\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s52\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s53\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s54\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s55\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s56\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s57\"\u003e\r\n   \u003cBorders/\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s58\"\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s59\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Left\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders/\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s60\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Left\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders/\u003e\r\n   \u003cFont ss:FontName=\"Arial\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s61\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s62\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s63\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\" ss:Bold=\"1\" ss:Italic=\"1\"\r\n    ss:Underline=\"Single\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s64\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s65\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s66\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s67\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s68\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s69\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s70\"\u003e\r\n   \u003cAlignment ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s71\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s72\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s73\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s74\"\u003e\r\n   \u003cBorders/\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Bold=\"1\" ss:Italic=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s75\"\u003e\r\n   \u003cAlignment ss:Vertical=\"Center\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s76\"\u003e\r\n   \u003cAlignment ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s77\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Center\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s78\"\u003e\r\n   \u003cAlignment ss:Vertical=\"Center\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s79\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s80\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s81\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#C0C0C0\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s82\"\u003e\r\n   \u003cBorders/\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\"/\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s83\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Left\" ss:Vertical=\"Center\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"11\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s84\"\u003e\r\n   \u003cAlignment ss:Vertical=\"Center\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"11\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s85\"\u003e\r\n   \u003cBorders/\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"11\"/\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s86\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Left\" ss:Vertical=\"Center\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"11\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s87\"\u003e\r\n   \u003cAlignment ss:Vertical=\"Bottom\" ss:WrapText=\"1\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"11\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s88\"\u003e\r\n   \u003cAlignment ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"11\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s89\"\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s90\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders/\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s91\"\u003e\r\n   \u003cAlignment ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders/\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s92\"\u003e\r\n   \u003cAlignment ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s93\"\u003e\r\n   \u003cAlignment ss:Vertical=\"Bottom\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s94\"\u003e\r\n   \u003cAlignment ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s95\"\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s96\"\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Bold=\"1\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s97\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s98\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s99\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#C0C0C0\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s100\"\u003e\r\n   \u003cAlignment ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#C0C0C0\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s101\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#C0C0C0\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s102\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#C0C0C0\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s103\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#C0C0C0\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s104\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#C0C0C0\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s105\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#C0C0C0\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s106\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#C0C0C0\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s107\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#C0C0C0\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s108\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#C0C0C0\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s109\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#C0C0C0\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s110\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#C0C0C0\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s111\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s112\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders/\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s113\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s114\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s115\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s116\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s117\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s118\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s119\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#C0C0C0\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s120\"\u003e\r\n   \u003cAlignment ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#C0C0C0\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s121\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#C0C0C0\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s122\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#C0C0C0\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s123\"\u003e\r\n   \u003cAlignment ss:Vertical=\"Center\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\" ss:Bold=\"1\"\r\n    ss:Underline=\"Single\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s124\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"9\" ss:Color=\"#FF0000\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s125\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s126\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s127\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s128\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"11\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s129\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"11\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s130\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s131\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFF00\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s132\"\u003e\r\n   \u003cBorders/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s133\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s134\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s135\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s136\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s137\"\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s138\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Left\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Top\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\" ss:Bold=\"1\"\r\n    ss:Underline=\"Single\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s139\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s140\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s141\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n    \u003cBorder ss:Position=\"Left\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n    \u003cBorder ss:Position=\"Right\" ss:LineStyle=\"Continuous\" ss:Weight=\"2\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cInterior/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s180\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" x:Family=\"Swiss\" ss:Size=\"12\" ss:Bold=\"1\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n  \u003cStyle ss:ID=\"s181\"\u003e\r\n   \u003cAlignment ss:Horizontal=\"Center\" ss:Vertical=\"Bottom\"/\u003e\r\n   \u003cBorders\u003e\r\n    \u003cBorder ss:Position=\"Bottom\" ss:LineStyle=\"Continuous\" ss:Weight=\"1\"/\u003e\r\n   \u003c/Borders\u003e\r\n   \u003cFont ss:FontName=\"Arial\" ss:Size=\"12\"/\u003e\r\n   \u003cInterior ss:Color=\"#FFFFFF\" ss:Pattern=\"Solid\"/\u003e\r\n  \u003c/Style\u003e\r\n \u003c/Styles\u003e\r\n \u003cNames\u003e\r\n  \u003cNamedRange ss:Name=\"AirlineName\" ss:RefersTo=\"=\u0027Scheduling Data\u0027!R2C4\"/\u003e\r\n  \u003cNamedRange ss:Name=\"CurrentDate\" ss:RefersTo=\"=\u0027Scheduling Data\u0027!R8C4\"/\u003e\r\n  \u003cNamedRange ss:Name=\"Date\" ss:RefersTo=\"=\u0027Scheduling Data\u0027!#REF!\"/\u003e\r\n  \u003cNamedRange ss:Name=\"DateDuJour\" ss:RefersTo=\"=\u0027Scheduling Data\u0027!R8C4\"/\u003e\r\n  \u003cNamedRange ss:Name=\"IATADesignator\" ss:RefersTo=\"=\u0027Scheduling Data\u0027!R4C4\"/\u003e\r\n  \u003cNamedRange ss:Name=\"IsScheduleComplete\" ss:RefersTo=\"=\u0027Scheduling Data\u0027!R4C14\"/\u003e\r\n  \u003cNamedRange ss:Name=\"lola\" ss:RefersTo=\"=\u0027Scheduling Data\u0027!#REF!\"/\u003e\r\n  \u003cNamedRange ss:Name=\"NonSmokingFlight\" ss:RefersTo=\"=\u0027Scheduling Data\u0027!R6C14\"/\u003e\r\n  \u003cNamedRange ss:Name=\"SubmittedBy\" ss:RefersTo=\"=\u0027Scheduling Data\u0027!R6C4\"/\u003e\r\n  \u003cNamedRange ss:Name=\"TableOfFlightSchdl\"\r\n   ss:RefersTo=\"=\u0027Scheduling Data\u0027!R13C1:R53C18\"/\u003e\r\n  \u003cNamedRange ss:Name=\"Test\" ss:RefersTo=\"=\u0027Scheduling Data\u0027!#REF!\"/\u003e\r\n  \u003cNamedRange ss:Name=\"Testo\" ss:RefersTo=\"=\u0027Scheduling Data\u0027!#REF!\"/\u003e\r\n  \u003cNamedRange ss:Name=\"Testo1\" ss:RefersTo=\"=\u0027Scheduling Data\u0027!#REF!\"/\u003e\r\n  \u003cNamedRange ss:Name=\"UnTest\" ss:RefersTo=\"=\u0027Scheduling Data\u0027!R13C1:R13C3\"/\u003e\r\n  \u003cNamedRange ss:Name=\"UTC_Local\" ss:RefersTo=\"=\u0027Scheduling Data\u0027!R2C14\"/\u003e\r\n \u003c/Names\u003e\r\n \u003cWorksheet ss:Name=\"Scheduling Data\"\u003e\r\n  \u003cNames\u003e\r\n   \u003cNamedRange ss:Name=\"Print_Area\" ss:RefersTo=\"=\u0027Scheduling Data\u0027!R1C1:R253C18\"/\u003e\r\n  \u003c/Names\u003e\r\n  \u003cTable ss:ExpandedColumnCount=\"18\" ss:ExpandedRowCount=\"254\" x:FullColumns=\"1\"\r\n   x:FullRows=\"1\" ss:DefaultColumnWidth=\"50\" ss:DefaultRowHeight=\"12.5\"\u003e\r\n   \u003cColumn ss:AutoFitWidth=\"0\" ss:Width=\"43.5\"/\u003e\r\n   \u003cColumn ss:AutoFitWidth=\"0\" ss:Width=\"66.5\"/\u003e\r\n   \u003cColumn ss:AutoFitWidth=\"0\" ss:Width=\"61\"/\u003e\r\n   \u003cColumn ss:AutoFitWidth=\"0\" ss:Width=\"64\"/\u003e\r\n   \u003cColumn ss:AutoFitWidth=\"0\" ss:Width=\"44.5\"/\u003e\r\n   \u003cColumn ss:AutoFitWidth=\"0\" ss:Width=\"38\"/\u003e\r\n   \u003cColumn ss:AutoFitWidth=\"0\" ss:Width=\"39\"/\u003e\r\n   \u003cColumn ss:AutoFitWidth=\"0\" ss:Width=\"44.5\"/\u003e\r\n   \u003cColumn ss:AutoFitWidth=\"0\" ss:Width=\"33.5\"/\u003e\r\n   \u003cColumn ss:AutoFitWidth=\"0\" ss:Width=\"36.5\"/\u003e\r\n   \u003cColumn ss:AutoFitWidth=\"0\" ss:Width=\"32.5\"/\u003e\r\n   \u003cColumn ss:AutoFitWidth=\"0\" ss:Width=\"157\"/\u003e\r\n   \u003cColumn ss:AutoFitWidth=\"0\" ss:Width=\"52.5\"/\u003e\r\n   \u003cColumn ss:AutoFitWidth=\"0\" ss:Width=\"39\"/\u003e\r\n   \u003cColumn ss:AutoFitWidth=\"0\" ss:Width=\"46.5\"/\u003e\r\n   \u003cColumn ss:AutoFitWidth=\"0\" ss:Width=\"76.5\"/\u003e\r\n   \u003cColumn ss:AutoFitWidth=\"0\" ss:Width=\"46\"/\u003e\r\n   \u003cColumn ss:AutoFitWidth=\"0\" ss:Width=\"66.5\"/\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"48.75\"\u003e\r\n    \u003cCell ss:MergeAcross=\"17\" ss:StyleID=\"m421344384\"\u003e\u003cData ss:Type=\"String\"\u003eOAG SCHEDULES INFORMATION REQUEST FORM\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s61\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s62\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s62\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s62\"\u003e\u003cNamedCell ss:Name=\"AirlineName\"/\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s63\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s62\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s62\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s62\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s62\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s62\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s62\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s62\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s62\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s62\"\u003e\u003cNamedCell ss:Name=\"UTC_Local\"/\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s62\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s62\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s62\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s64\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s65\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eAirline Name:\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeAcross=\"4\" ss:StyleID=\"s181\"\u003e\u003cData ss:Type=\"String\"\u003eUSBangla\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s59\"\u003e\u003cData ss:Type=\"String\"\u003eUTC / Local:\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeAcross=\"1\" ss:StyleID=\"s180\"\u003e\u003cData ss:Type=\"String\"\u003eUTC\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s60\"\u003e\u003cData ss:Type=\"String\"\u003e   (delete as applicable)\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s66\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s65\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"IATADesignator\"/\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"IsScheduleComplete\"/\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s66\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s65\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eIATA Designator:\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeAcross=\"4\" ss:StyleID=\"s181\"\u003e\u003cData ss:Type=\"String\"\u003eYD\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eIs this schedule complete? \u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeAcross=\"1\" ss:StyleID=\"s180\"\u003e\u003cData ss:Type=\"String\"\u003eNO\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s60\"\u003e\u003cData ss:Type=\"String\"\u003e   (delete as applicable)\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s66\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s65\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"SubmittedBy\"/\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"NonSmokingFlight\"/\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s66\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s65\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eSubmitted By:\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeAcross=\"4\" ss:StyleID=\"s181\"\u003e\u003cData ss:Type=\"String\"\u003eTTI FEX CRT\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eAre all flights Non-Smoking?\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeAcross=\"1\" ss:StyleID=\"s180\"\u003e\u003cData ss:Type=\"String\"\u003eYES\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s60\"\u003e\u003cData ss:Type=\"String\"\u003e   (delete as applicable)\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s66\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s65\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"DateDuJour\"/\u003e\u003cNamedCell\r\n      ss:Name=\"CurrentDate\"/\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:Index=\"6\" ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s66\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s65\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eDate:\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeAcross=\"4\" ss:StyleID=\"s181\"\u003e\u003cData ss:Type=\"String\"\u003eFriday, April 23, 2021\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s74\"\u003e\u003cData ss:Type=\"String\"\u003e*If Yes all flights not resubmitted will be terminated/deleted\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s66\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"16\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s67\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s68\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s68\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s68\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s68\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s68\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s68\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s68\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s68\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s68\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s68\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s68\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s68\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s68\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s68\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s68\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s68\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s69\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"18\" ss:StyleID=\"s70\"\u003e\r\n    \u003cCell ss:MergeDown=\"1\" ss:StyleID=\"m421343444\"\u003e\u003cData ss:Type=\"String\"\u003eFlight No\u0027\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeDown=\"1\" ss:StyleID=\"m421345044\"\u003e\u003cData ss:Type=\"String\"\u003eEffective From\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeDown=\"1\" ss:StyleID=\"m421345064\"\u003e\u003cData ss:Type=\"String\"\u003eEffective To\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeDown=\"1\" ss:StyleID=\"m421343464\"\u003e\u003cData ss:Type=\"String\"\u003eDays of Operation\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeDown=\"1\" ss:StyleID=\"m421344404\"\u003e\u003cData ss:Type=\"String\"\u003eDep Apt\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeDown=\"1\" ss:StyleID=\"m421344424\"\u003e\u003cData ss:Type=\"String\"\u003eDep Tmnl\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeDown=\"1\" ss:StyleID=\"m421344444\"\u003e\u003cData ss:Type=\"String\"\u003eDep Time\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeDown=\"1\" ss:StyleID=\"m421345004\"\u003e\u003cData ss:Type=\"String\"\u003eArr Apt\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeDown=\"1\" ss:StyleID=\"m421345024\"\u003e\u003cData ss:Type=\"String\"\u003eArr Tmnl\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeDown=\"1\" ss:StyleID=\"m421345084\"\u003e\u003cData ss:Type=\"String\"\u003eArr Time\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeDown=\"1\" ss:StyleID=\"m421343484\"\u003e\u003cData ss:Type=\"String\"\u003eAcft\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeDown=\"1\" ss:StyleID=\"m421343524\"\u003e\u003cData ss:Type=\"String\"\u003ePassenger Classes\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeDown=\"1\" ss:StyleID=\"m421343544\"\u003e\u003cData ss:Type=\"String\"\u003eCargo Class\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeDown=\"1\" ss:StyleID=\"m421343564\"\u003e\u003cData ss:Type=\"String\"\u003eMeals\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeDown=\"1\" ss:StyleID=\"m421344984\"\u003e\u003cData ss:Type=\"String\"\u003eService Type\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeDown=\"1\" ss:StyleID=\"m421344564\"\u003e\u003cData ss:Type=\"String\"\u003eDEI\u0027s (comments)\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeDown=\"1\" ss:StyleID=\"m421344524\"\u003e\u003cData ss:Type=\"String\"\u003eRestns\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeDown=\"1\" ss:StyleID=\"m421344544\"\u003e\u003cData ss:Type=\"String\"\u003eCodeshare (Yes/No)\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"18\" ss:StyleID=\"s70\"/\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"8.25\" ss:StyleID=\"s25\"\u003e\r\n    \u003cCell ss:StyleID=\"s139\"\u003e\u003cNamedCell ss:Name=\"UnTest\"/\u003e\u003cNamedCell\r\n      ss:Name=\"TableOfFlightSchdl\"/\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s140\"\u003e\u003cNamedCell ss:Name=\"UnTest\"/\u003e\u003cNamedCell\r\n      ss:Name=\"TableOfFlightSchdl\"/\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s140\"\u003e\u003cNamedCell ss:Name=\"UnTest\"/\u003e\u003cNamedCell\r\n      ss:Name=\"TableOfFlightSchdl\"/\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s139\"\u003e\u003cNamedCell ss:Name=\"TableOfFlightSchdl\"/\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s140\"\u003e\u003cNamedCell ss:Name=\"TableOfFlightSchdl\"/\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s139\"\u003e\u003cNamedCell ss:Name=\"TableOfFlightSchdl\"/\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s140\"\u003e\u003cNamedCell ss:Name=\"TableOfFlightSchdl\"/\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s139\"\u003e\u003cNamedCell ss:Name=\"TableOfFlightSchdl\"/\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s140\"\u003e\u003cNamedCell ss:Name=\"TableOfFlightSchdl\"/\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s139\"\u003e\u003cNamedCell ss:Name=\"TableOfFlightSchdl\"/\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s140\"\u003e\u003cNamedCell ss:Name=\"TableOfFlightSchdl\"/\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s140\"\u003e\u003cNamedCell ss:Name=\"TableOfFlightSchdl\"/\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s139\"\u003e\u003cNamedCell ss:Name=\"TableOfFlightSchdl\"/\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s140\"\u003e\u003cNamedCell ss:Name=\"TableOfFlightSchdl\"/\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s139\"\u003e\u003cNamedCell ss:Name=\"TableOfFlightSchdl\"/\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s140\"\u003e\u003cNamedCell ss:Name=\"TableOfFlightSchdl\"/\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s139\"\u003e\u003cNamedCell ss:Name=\"TableOfFlightSchdl\"/\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s141\"\u003e\u003cNamedCell ss:Name=\"TableOfFlightSchdl\"/\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   ","post":"\u003c/Table\u003e\r\n  \u003cWorksheetOptions xmlns=\"urn:schemas-microsoft-com:office:excel\"\u003e\r\n   \u003cPageSetup\u003e\r\n    \u003cLayout x:CenterHorizontal=\"1\" x:CenterVertical=\"1\"/\u003e\r\n    \u003cHeader x:Margin=\"0.51181102362204722\"/\u003e\r\n    \u003cFooter x:Margin=\"0.22\"\r\n     x:Data=\"\u0026amp;L\u0026amp;8Copyright OAG Worldwide 2002, All Rights Reserved\u0026amp;R\u0026amp;A\"/\u003e\r\n    \u003cPageMargins x:Bottom=\"0.41\" x:Left=\"0.53\" x:Right=\"0.74803149606299213\"\r\n     x:Top=\"0.56999999999999995\"/\u003e\r\n   \u003c/PageSetup\u003e\r\n   \u003cPrint\u003e\r\n    \u003cValidPrinterInfo/\u003e\r\n    \u003cPaperSizeIndex\u003e9\u003c/PaperSizeIndex\u003e\r\n    \u003cScale\u003e50\u003c/Scale\u003e\r\n    \u003cHorizontalResolution\u003e300\u003c/HorizontalResolution\u003e\r\n    \u003cVerticalResolution\u003e300\u003c/VerticalResolution\u003e\r\n    \u003cGridlines/\u003e\r\n   \u003c/Print\u003e\r\n   \u003cShowPageBreakZoom/\u003e\r\n   \u003cZoom\u003e55\u003c/Zoom\u003e\r\n   \u003cSelected/\u003e\r\n   \r\n   \u003cPanes\u003e\r\n    \u003cPane\u003e\r\n     \u003cNumber\u003e3\u003c/Number\u003e\r\n     \u003cActiveRow\u003e13\u003c/ActiveRow\u003e\r\n     \u003cActiveCol\u003e2\u003c/ActiveCol\u003e\r\n    \u003c/Pane\u003e\r\n   \u003c/Panes\u003e\r\n   \u003cProtectObjects\u003eFalse\u003c/ProtectObjects\u003e\r\n   \u003cProtectScenarios\u003eFalse\u003c/ProtectScenarios\u003e\r\n  \u003c/WorksheetOptions\u003e\r\n \u003c/Worksheet\u003e\r\n \u003cWorksheet ss:Name=\"Scheduling Instructions\"\u003e\r\n  \u003cTable ss:ExpandedColumnCount=\"4\" ss:ExpandedRowCount=\"49\" x:FullColumns=\"1\"\r\n   x:FullRows=\"1\" ss:StyleID=\"s25\" ss:DefaultColumnWidth=\"50\"\r\n   ss:DefaultRowHeight=\"12.5\"\u003e\r\n   \u003cColumn ss:StyleID=\"s25\" ss:Width=\"167.5\"/\u003e\r\n   \u003cColumn ss:StyleID=\"s25\" ss:AutoFitWidth=\"0\" ss:Width=\"541\"/\u003e\r\n   \u003cColumn ss:StyleID=\"s25\" ss:AutoFitWidth=\"0\" ss:Width=\"84.5\"/\u003e\r\n   \u003cColumn ss:StyleID=\"s25\" ss:Width=\"206.5\"/\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15.75\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:MergeAcross=\"2\" ss:MergeDown=\"1\" ss:StyleID=\"m421345224\"\u003e\u003cData\r\n      ss:Type=\"String\"\u003e                                  OAG SCHEDULES INFORMATION REQUEST FORM - INSTRUCTIONS\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s123\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"47.25\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:Index=\"4\" ss:StyleID=\"s124\"\u003e\u003cData ss:Type=\"String\"\u003eMacro\u0027s MUST be enabled to use print options\u003c/Data\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s50\"\u003e\u003cData ss:Type=\"String\"\u003eColumn Heading\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s50\"\u003e\u003cData ss:Type=\"String\"\u003eDescription\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:MergeAcross=\"1\" ss:StyleID=\"m421345204\"\u003e\u003cData ss:Type=\"String\"\u003eM = Mandatory, C = Conditional, O = Optional\u003c/Data\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s130\"\u003e\u003cData ss:Type=\"String\"\u003eFlight No.\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s48\"\u003e\u003cData ss:Type=\"String\"\u003eFlight Number, lead zeros to be omitted or will be published\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s45\"\u003e\u003cData ss:Type=\"String\"\u003eM\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s44\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s37\"\u003e\u003cData ss:Type=\"String\"\u003eEffective From / To\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s37\"\u003e\u003cData ss:Type=\"String\"\u003eEffective/Discontinue Dates\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s36\"\u003e\u003cData ss:Type=\"String\"\u003eO\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s29\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s130\"\u003e\u003cData ss:Type=\"String\"\u003eDays of Operation\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s48\"\u003e\u003cData ss:Type=\"String\"\u003eFrequency of flight operation - 1234567 (Mon-Sun) or D-daily\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s45\"\u003e\u003cData ss:Type=\"String\"\u003eM\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s44\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s131\"\u003e\u003cData ss:Type=\"String\"\u003eDep Apt\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s49\"\u003e\u003cData ss:Type=\"String\"\u003eDeparture Airport\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s43\"\u003e\u003cData ss:Type=\"String\"\u003eM\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s42\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s51\"\u003e\u003cData ss:Type=\"String\"\u003eDept Tmnl\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s51\"\u003e\u003cData ss:Type=\"String\"\u003eDeparture Terminal\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s52\"\u003e\u003cData ss:Type=\"String\"\u003eC\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s53\"\u003e\u003cData ss:Type=\"String\"\u003eIf Departure Airport has terminals\u003c/Data\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s131\"\u003e\u003cData ss:Type=\"String\"\u003eDep Time\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s49\"\u003e\u003cData ss:Type=\"String\"\u003eDeparture Time, using 24 hour clock\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s43\"\u003e\u003cData ss:Type=\"String\"\u003eM\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s42\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s130\"\u003e\u003cData ss:Type=\"String\"\u003eArr Apt\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s48\"\u003e\u003cData ss:Type=\"String\"\u003eArrival Airport\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s45\"\u003e\u003cData ss:Type=\"String\"\u003eM\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s44\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s54\"\u003e\u003cData ss:Type=\"String\"\u003eArr Tmnl\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s54\"\u003e\u003cData ss:Type=\"String\"\u003eArrival Terminal\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s55\"\u003e\u003cData ss:Type=\"String\"\u003eC\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s56\"\u003e\u003cData ss:Type=\"String\"\u003eIf Arrival Airport has terminals\u003c/Data\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s130\"\u003e\u003cData ss:Type=\"String\"\u003eArr Time\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s48\"\u003e\u003cData ss:Type=\"String\"\u003eArrival Time, using 24 hour clock\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s45\"\u003e\u003cData ss:Type=\"String\"\u003eM\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s44\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s131\"\u003e\u003cData ss:Type=\"String\"\u003eAcft\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s49\"\u003e\u003cData ss:Type=\"String\"\u003eAircraft - 3 character equipment code, may be general or sub-type code\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s43\"\u003e\u003cData ss:Type=\"String\"\u003eM\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s42\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s130\"\u003e\u003cData ss:Type=\"String\"\u003ePassenger Classes\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s48\"\u003e\u003cData ss:Type=\"String\"\u003eUp to 26 classes per leg allowed\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s45\"\u003e\u003cData ss:Type=\"String\"\u003eM\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s44\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s51\"\u003e\u003cData ss:Type=\"String\"\u003eCargo Class\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s51\"\u003e\u003cData ss:Type=\"String\"\u003e2 character cargo class\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s52\"\u003e\u003cData ss:Type=\"String\"\u003eC\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s53\"\u003e\u003cData ss:Type=\"String\"\u003eIf Acft carries cargo\u003c/Data\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s38\"\u003e\u003cData ss:Type=\"String\"\u003eMeals\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s38\"\u003e\u003cData ss:Type=\"String\"\u003eSee Below\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s47\"\u003e\u003cData ss:Type=\"String\"\u003eO\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s46\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s130\"\u003e\u003cData ss:Type=\"String\"\u003eService Type \u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s48\"\u003e\u003cData ss:Type=\"String\"\u003eSee Below\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s45\"\u003e\u003cData ss:Type=\"String\"\u003eM\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s44\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s37\"\u003e\u003cData ss:Type=\"String\"\u003eDEI\u0027s (comments)\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s37\"\u003e\u003cData ss:Type=\"String\"\u003eData Element Identifiers, e.g. non-smoking or free text. Contact Schedules Supvr for details.\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s36\"\u003e\u003cData ss:Type=\"String\"\u003eO\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s29\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s51\"\u003e\u003cData ss:Type=\"String\"\u003eRestns\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s51\"\u003e\u003cData ss:Type=\"String\"\u003eCode of Traffic Restriction applicable to the leg\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s52\"\u003e\u003cData ss:Type=\"String\"\u003eC\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s53\"\u003e\u003cData ss:Type=\"String\"\u003eIf applicable\u003c/Data\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"30.75\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s75\"\u003e\u003cData ss:Type=\"String\"\u003eCodeshare (Yes/No)\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s76\"\u003e\u003cData ss:Type=\"String\"\u003eIndicate if the flight is operating in an agreement with another airline - for a more details see Codshare Instructions\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s77\"\u003e\u003cData ss:Type=\"String\"\u003eC\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s78\"\u003e\u003cData ss:Type=\"String\"\u003eIf applicable\u003c/Data\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15\"\u003e\r\n    \u003cCell ss:MergeAcross=\"3\" ss:MergeDown=\"1\" ss:StyleID=\"m421345184\"\u003e\u003cData\r\n      ss:Type=\"String\"\u003eN.B.  Highlighted fields are Mandatory (Conditional fields need to  be applied as applicable) \u003c/Data\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15.75\"/\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15.75\"\u003e\r\n    \u003cCell ss:StyleID=\"s39\"/\u003e\r\n    \u003cCell ss:StyleID=\"s40\"\u003e\u003cData ss:Type=\"String\"\u003eSERVICE TYPE\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s138\"\u003e\u003cData ss:Type=\"String\"\u003eMEALS\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s41\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15\"\u003e\r\n    \u003cCell ss:StyleID=\"s32\"/\u003e\r\n    \u003cCell ss:StyleID=\"s27\"\u003e\u003cData ss:Type=\"String\"\u003eF   Loose loaded cargo and/or preloaded devices\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s30\"\u003e\u003cData ss:Type=\"String\"\u003eM   Meal (no specific meal is intended)\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15\"\u003e\r\n    \u003cCell ss:StyleID=\"s30\"/\u003e\r\n    \u003cCell ss:StyleID=\"s27\"\u003e\u003cData ss:Type=\"String\"\u003eJ    Scheduled passenger normal service\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s30\"\u003e\u003cData ss:Type=\"String\"\u003eO   Cold meal\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15\"\u003e\r\n    \u003cCell ss:StyleID=\"s30\"/\u003e\r\n    \u003cCell ss:StyleID=\"s27\"\u003e\u003cData ss:Type=\"String\"\u003eM   Mail only   \u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s30\"\u003e\u003cData ss:Type=\"String\"\u003eH   Hot meal\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15\"\u003e\r\n    \u003cCell ss:StyleID=\"s30\"/\u003e\r\n    \u003cCell ss:StyleID=\"s27\"\u003e\u003cData ss:Type=\"String\"\u003eQ   Passenger/cargo in cabin\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s30\"\u003e\u003cData ss:Type=\"String\"\u003eB   Breakfast\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15\"\u003e\r\n    \u003cCell ss:StyleID=\"s30\"/\u003e\r\n    \u003cCell ss:StyleID=\"s27\"\u003e\u003cData ss:Type=\"String\"\u003eS   Scheduled passenger shuttle mode\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s30\"\u003e\u003cData ss:Type=\"String\"\u003eK   Continental breakfast\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15\"\u003e\r\n    \u003cCell ss:StyleID=\"s30\"/\u003e\r\n    \u003cCell ss:StyleID=\"s27\"\u003e\u003cData ss:Type=\"String\"\u003eU   Scheduled passenger service op by surface vehicle\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s30\"\u003e\u003cData ss:Type=\"String\"\u003eL    Lunch\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15\"\u003e\r\n    \u003cCell ss:StyleID=\"s30\"/\u003e\r\n    \u003cCell ss:StyleID=\"s27\"\u003e\u003cData ss:Type=\"String\"\u003eV   Cargo/mail service op by surface vehicle\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s30\"\u003e\u003cData ss:Type=\"String\"\u003eD   Dinner\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15\"\u003e\r\n    \u003cCell ss:StyleID=\"s30\"/\u003e\r\n    \u003cCell ss:StyleID=\"s27\"\u003e\u003cData ss:Type=\"String\"\u003eC   Charter passenger only\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s30\"\u003e\u003cData ss:Type=\"String\"\u003eS   Snack or brunch\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15\"\u003e\r\n    \u003cCell ss:StyleID=\"s30\"/\u003e\r\n    \u003cCell ss:StyleID=\"s27\"\u003e\u003cData ss:Type=\"String\"\u003eG   Additional flights passenger normal service\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s30\"\u003e\u003cData ss:Type=\"String\"\u003eF   Food for purchase\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15\"\u003e\r\n    \u003cCell ss:StyleID=\"s30\"/\u003e\r\n    \u003cCell ss:StyleID=\"s27\"\u003e\u003cData ss:Type=\"String\"\u003eA   Additional flights cargo/mail\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s30\"\u003e\u003cData ss:Type=\"String\"\u003eR   Refreshments\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15\"\u003e\r\n    \u003cCell ss:StyleID=\"s30\"/\u003e\r\n    \u003cCell ss:StyleID=\"s27\"\u003e\u003cData ss:Type=\"String\"\u003eB   Additional flights passenger shuttle mode\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s30\"\u003e\u003cData ss:Type=\"String\"\u003eP   Alcoholic beverages for purchase\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15\"\u003e\r\n    \u003cCell ss:StyleID=\"s33\"/\u003e\r\n    \u003cCell ss:StyleID=\"s34\"\u003e\u003cData ss:Type=\"String\"\u003eR   Additional flights passenger/cargo in cabin\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s33\"\u003e\u003cData ss:Type=\"String\"\u003eC   Alcoholic beverages - complimentary\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s35\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:StyleID=\"s39\"/\u003e\r\n    \u003cCell ss:StyleID=\"s40\"\u003e\u003cData ss:Type=\"String\"\u003ePRBD - PASSENGER BOOKING CLASSES\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s133\"/\u003e\r\n    \u003cCell ss:StyleID=\"s134\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:StyleID=\"s32\"/\u003e\r\n    \u003cCell ss:StyleID=\"s57\"/\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eS   Economy/Coach\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:StyleID=\"s135\"/\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eP   First Class Premium\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eY   Economy/Coach\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:StyleID=\"s32\"/\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eF   First Class \u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eB   Economy/Coach Discounted\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:StyleID=\"s32\"/\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eA   First Class Discounted \u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eH   Economy/Coach Discounted\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:StyleID=\"s32\"/\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eJ   Business Class Premium\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eK   Economy/Coach Discounted\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:StyleID=\"s32\"/\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eC  Business Class\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eL   Economy/Coach Discounted\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:StyleID=\"s32\"/\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eD  Business Class Discounted\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eM  Economy/Coach Discounted\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:StyleID=\"s32\"/\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eI   Business Class Discounted\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eN  Economy/Coach Discounted\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:StyleID=\"s32\"/\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eZ   Business Class Discounted\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eQ  Economy/Coach Discounted\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:StyleID=\"s32\"/\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eW  Economy/Coach Premium\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eT  Economy/Coach Discounted\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:StyleID=\"s32\"/\u003e\r\n    \u003cCell ss:StyleID=\"s132\"/\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eV  Economy/Coach Discounted\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:StyleID=\"s32\"/\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eU  Air Shuttle – no reservation needed, seat guaranteed\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s57\"\u003e\u003cData ss:Type=\"String\"\u003eX  Economy/Coach Discounted\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s31\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:StyleID=\"s136\"/\u003e\r\n    \u003cCell ss:StyleID=\"s137\"\u003e\u003cData ss:Type=\"String\"\u003eE  Air Shuttle – no reservation needed, seat to be confirmed at check-in\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s137\"\u003e\u003cData ss:Type=\"String\"\u003eG  Conditional Reservation\u003c/Data\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s35\"/\u003e\r\n   \u003c/Row\u003e\r\n  \u003c/Table\u003e\r\n  \u003cWorksheetOptions xmlns=\"urn:schemas-microsoft-com:office:excel\"\u003e\r\n   \u003cPageSetup\u003e\r\n    \u003cLayout x:Orientation=\"Landscape\" x:CenterHorizontal=\"1\" x:CenterVertical=\"1\"/\u003e\r\n    \u003cHeader x:Margin=\"0.51181102362204722\"/\u003e\r\n    \u003cFooter x:Margin=\"0.51181102362204722\"\r\n     x:Data=\"\u0026amp;L\u0026amp;8Copyright OAG Worldwide 2002, All Rights Reserved\u0026amp;R\u0026amp;A\"/\u003e\r\n    \u003cPageMargins x:Bottom=\"0\" x:Left=\"0.74803149606299213\"\r\n     x:Right=\"0.74803149606299213\" x:Top=\"0\"/\u003e\r\n   \u003c/PageSetup\u003e\r\n   \u003cPrint\u003e\r\n    \u003cValidPrinterInfo/\u003e\r\n    \u003cPaperSizeIndex\u003e9\u003c/PaperSizeIndex\u003e\r\n    \u003cScale\u003e60\u003c/Scale\u003e\r\n    \u003cHorizontalResolution\u003e300\u003c/HorizontalResolution\u003e\r\n    \u003cVerticalResolution\u003e300\u003c/VerticalResolution\u003e\r\n    \u003cGridlines/\u003e\r\n   \u003c/Print\u003e\r\n   \u003cZoom\u003e75\u003c/Zoom\u003e\r\n   \u003cPageBreakZoom\u003e60\u003c/PageBreakZoom\u003e\r\n   \u003cTopRowVisible\u003e14\u003c/TopRowVisible\u003e\r\n   \u003cPanes\u003e\r\n    \u003cPane\u003e\r\n     \u003cNumber\u003e3\u003c/Number\u003e\r\n     \u003cActiveRow\u003e36\u003c/ActiveRow\u003e\r\n     \u003cActiveCol\u003e1\u003c/ActiveCol\u003e\r\n    \u003c/Pane\u003e\r\n   \u003c/Panes\u003e\r\n   \u003cProtectObjects\u003eFalse\u003c/ProtectObjects\u003e\r\n   \u003cProtectScenarios\u003eFalse\u003c/ProtectScenarios\u003e\r\n  \u003c/WorksheetOptions\u003e\r\n \u003c/Worksheet\u003e\r\n \u003cWorksheet ss:Name=\"Codeshare Data\"\u003e\r\n  \u003cNames\u003e\r\n   \u003cNamedRange ss:Name=\"Print_Area\" ss:RefersTo=\"=\u0027Codeshare Data\u0027!R1C1:R36C8\"/\u003e\r\n  \u003c/Names\u003e\r\n  \u003cTable ss:ExpandedColumnCount=\"19\" ss:ExpandedRowCount=\"69\" x:FullColumns=\"1\"\r\n   x:FullRows=\"1\" ss:DefaultColumnWidth=\"50\" ss:DefaultRowHeight=\"12.5\"\u003e\r\n   \u003cColumn ss:AutoFitWidth=\"0\" ss:Width=\"171\"/\u003e\r\n   \u003cColumn ss:Width=\"165\"/\u003e\r\n   \u003cColumn ss:Width=\"91\"/\u003e\r\n   \u003cColumn ss:Width=\"85\"/\u003e\r\n   \u003cColumn ss:Width=\"79.5\"/\u003e\r\n   \u003cColumn ss:Width=\"85.5\"/\u003e\r\n   \u003cColumn ss:AutoFitWidth=\"0\" ss:Width=\"148\"/\u003e\r\n   \u003cColumn ss:AutoFitWidth=\"0\" ss:Width=\"244.5\"/\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"52.5\"\u003e\r\n    \u003cCell ss:MergeAcross=\"7\" ss:StyleID=\"m421343604\"\u003e\u003cData ss:Type=\"String\"\u003eOAG CODESHARE SCHEDULES INFORMATION REQUEST FORM\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"14.5\" ss:StyleID=\"s96\"\u003e\r\n    \u003cCell ss:StyleID=\"s128\"\u003e\u003cData ss:Type=\"String\"\u003eOperational Carrier Flight No\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s129\"\u003e\u003cData ss:Type=\"String\"\u003eMarketing Carrier Flight No\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s129\"\u003e\u003cData ss:Type=\"String\"\u003eAircraft Owner \u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s129\"\u003e\u003cData ss:Type=\"String\"\u003eCockpit Crew\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s129\"\u003e\u003cData ss:Type=\"String\"\u003eCabin Crew \u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s125\"\u003e\u003cData ss:Type=\"String\"\u003eSAD Indicator\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s126\"\u003e\u003cData ss:Type=\"String\"\u003eCarrier Name\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s127\"\u003e\u003cData ss:Type=\"String\"\u003eAny other comments\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s95\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"16\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s119\"\u003e\u003cData ss:Type=\"String\"\u003eEXAMPLE\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s99\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s99\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s100\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s99\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s100\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s100\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s120\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n    \u003cCell ss:Index=\"15\" ss:StyleID=\"s94\"/\u003e\r\n    \u003cCell ss:StyleID=\"s94\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s101\"\u003e\u003cData ss:Type=\"String\"\u003eAB 123\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s102\"\u003e\u003cData ss:Type=\"String\"\u003eBC 123\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s103\"\u003e\u003cData ss:Type=\"String\"\u003eAB\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s102\"\u003e\u003cData ss:Type=\"String\"\u003eAB\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s103\"\u003e\u003cData ss:Type=\"String\"\u003eAB\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s102\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s103\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s104\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n    \u003cCell ss:Index=\"15\" ss:StyleID=\"s94\"/\u003e\r\n    \u003cCell ss:StyleID=\"s94\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s121\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s106\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s105\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s106\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s105\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s106\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s105\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s122\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n    \u003cCell ss:Index=\"15\" ss:StyleID=\"s94\"/\u003e\r\n    \u003cCell ss:StyleID=\"s94\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"16\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s107\"\u003e\u003cData ss:Type=\"String\"\u003eDC 101\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s108\"\u003e\u003cData ss:Type=\"String\"\u003eAB 100\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s109\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s108\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s109\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s108\"\u003e\u003cData ss:Type=\"String\"\u003eX\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s109\"\u003e\u003cData ss:Type=\"String\"\u003eExample Airlines\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s110\"\u003e\u003cData ss:Type=\"String\"\u003eNew Codeshare\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n    \u003cCell ss:Index=\"15\" ss:StyleID=\"s94\"/\u003e\r\n    \u003cCell ss:StyleID=\"s94\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s114\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n    \u003cCell ss:Index=\"15\" ss:StyleID=\"s94\"/\u003e\r\n    \u003cCell ss:StyleID=\"s94\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s114\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n    \u003cCell ss:Index=\"15\" ss:StyleID=\"s94\"/\u003e\r\n    \u003cCell ss:StyleID=\"s94\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s114\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n    \u003cCell ss:Index=\"15\" ss:StyleID=\"s94\"/\u003e\r\n    \u003cCell ss:StyleID=\"s94\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s114\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n    \u003cCell ss:Index=\"15\" ss:StyleID=\"s94\"/\u003e\r\n    \u003cCell ss:StyleID=\"s94\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s114\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n    \u003cCell ss:Index=\"15\" ss:StyleID=\"s94\"/\u003e\r\n    \u003cCell ss:StyleID=\"s94\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s114\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n    \u003cCell ss:Index=\"15\" ss:StyleID=\"s94\"/\u003e\r\n    \u003cCell ss:StyleID=\"s94\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s114\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n    \u003cCell ss:Index=\"15\" ss:StyleID=\"s94\"/\u003e\r\n    \u003cCell ss:StyleID=\"s94\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s114\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n    \u003cCell ss:Index=\"15\" ss:StyleID=\"s94\"/\u003e\r\n    \u003cCell ss:StyleID=\"s94\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s114\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n    \u003cCell ss:Index=\"15\" ss:StyleID=\"s94\"/\u003e\r\n    \u003cCell ss:StyleID=\"s94\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s114\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n    \u003cCell ss:Index=\"15\" ss:StyleID=\"s94\"/\u003e\r\n    \u003cCell ss:StyleID=\"s94\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s114\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n    \u003cCell ss:Index=\"15\" ss:StyleID=\"s94\"/\u003e\r\n    \u003cCell ss:StyleID=\"s94\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s114\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n    \u003cCell ss:Index=\"15\" ss:StyleID=\"s94\"/\u003e\r\n    \u003cCell ss:StyleID=\"s94\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s114\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s114\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n    \u003cCell ss:Index=\"15\" ss:StyleID=\"s94\"/\u003e\r\n    \u003cCell ss:StyleID=\"s94\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s114\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s114\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n    \u003cCell ss:Index=\"15\" ss:StyleID=\"s94\"/\u003e\r\n    \u003cCell ss:StyleID=\"s94\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s58\"\u003e\r\n    \u003cCell ss:StyleID=\"s111\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s112\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s113\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s115\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s89\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s23\"\u003e\r\n    \u003cCell ss:StyleID=\"s116\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s90\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s117\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s90\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s117\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s90\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s117\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s118\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s91\"/\u003e\r\n    \u003cCell ss:StyleID=\"s92\"/\u003e\r\n    \u003cCell ss:StyleID=\"s92\"/\u003e\r\n    \u003cCell ss:StyleID=\"s92\"/\u003e\r\n    \u003cCell ss:StyleID=\"s92\"/\u003e\r\n    \u003cCell ss:StyleID=\"s92\"/\u003e\r\n    \u003cCell ss:StyleID=\"s92\"/\u003e\r\n    \u003cCell ss:StyleID=\"s92\"/\u003e\r\n    \u003cCell ss:StyleID=\"s92\"/\u003e\r\n    \u003cCell ss:StyleID=\"s92\"/\u003e\r\n    \u003cCell ss:StyleID=\"s92\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"13.5\"\u003e\r\n    \u003cCell ss:MergeAcross=\"7\" ss:StyleID=\"m421343584\"\u003e\u003cData ss:Type=\"String\"\u003eN.B. Highlighted fields are Mandatory\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Index=\"69\"\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n    \u003cCell ss:StyleID=\"s93\"/\u003e\r\n   \u003c/Row\u003e\r\n  \u003c/Table\u003e\r\n  \u003cWorksheetOptions xmlns=\"urn:schemas-microsoft-com:office:excel\"\u003e\r\n   \u003cPageSetup\u003e\r\n    \u003cLayout x:Orientation=\"Landscape\" x:CenterHorizontal=\"1\" x:CenterVertical=\"1\"/\u003e\r\n    \u003cHeader x:Margin=\"0.51181102362204722\"/\u003e\r\n    \u003cFooter x:Margin=\"0.22\"\r\n     x:Data=\"\u0026amp;L\u0026amp;8Copyright OAG Worldwide 2002, All Rights Reserved\u0026amp;R\u0026amp;A\"/\u003e\r\n    \u003cPageMargins x:Bottom=\"0.41\" x:Left=\"0.48\" x:Right=\"0.4\"\r\n     x:Top=\"0.56999999999999995\"/\u003e\r\n   \u003c/PageSetup\u003e\r\n   \u003cPrint\u003e\r\n    \u003cValidPrinterInfo/\u003e\r\n    \u003cPaperSizeIndex\u003e9\u003c/PaperSizeIndex\u003e\r\n    \u003cScale\u003e70\u003c/Scale\u003e\r\n    \u003cHorizontalResolution\u003e300\u003c/HorizontalResolution\u003e\r\n    \u003cVerticalResolution\u003e300\u003c/VerticalResolution\u003e\r\n    \u003cGridlines/\u003e\r\n   \u003c/Print\u003e\r\n   \u003cZoom\u003e72\u003c/Zoom\u003e\r\n   \u003cPageBreakZoom\u003e60\u003c/PageBreakZoom\u003e\r\n   \u003cPanes\u003e\r\n    \u003cPane\u003e\r\n     \u003cNumber\u003e3\u003c/Number\u003e\r\n     \u003cActiveRow\u003e6\u003c/ActiveRow\u003e\r\n    \u003c/Pane\u003e\r\n   \u003c/Panes\u003e\r\n   \u003cProtectObjects\u003eFalse\u003c/ProtectObjects\u003e\r\n   \u003cProtectScenarios\u003eFalse\u003c/ProtectScenarios\u003e\r\n  \u003c/WorksheetOptions\u003e\r\n \u003c/Worksheet\u003e\r\n \u003cWorksheet ss:Name=\"Codeshare Instructions\"\u003e\r\n  \u003cNames\u003e\r\n   \u003cNamedRange ss:Name=\"Print_Area\"\r\n    ss:RefersTo=\"=\u0027Codeshare Instructions\u0027!R1C1:R24C2\"/\u003e\r\n  \u003c/Names\u003e\r\n  \u003cTable ss:ExpandedColumnCount=\"2\" ss:ExpandedRowCount=\"37\" x:FullColumns=\"1\"\r\n   x:FullRows=\"1\" ss:StyleID=\"s25\" ss:DefaultColumnWidth=\"50\"\r\n   ss:DefaultRowHeight=\"12.5\"\u003e\r\n   \u003cColumn ss:StyleID=\"s25\" ss:AutoFitWidth=\"0\" ss:Width=\"619\"/\u003e\r\n   \u003cColumn ss:StyleID=\"s25\" ss:AutoFitWidth=\"0\" ss:Width=\"842\"/\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"57\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:MergeAcross=\"1\" ss:StyleID=\"m421345444\"\u003e\u003cData ss:Type=\"String\"\u003eOAG CODESHARE SCHEDULE INFORMATION - INSTRUCTIONS\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"76.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:MergeAcross=\"1\" ss:StyleID=\"m421345404\"\u003e\u003cData ss:Type=\"String\"\u003eIf you are in a codesharing agreement OAG needs to determine what type of codeshare agreement you are participating in.\u0026#10;\u0026#10;The IATA Standard has allocated \u0027code share indicators\u0027 (referred to as SAD Indicators - \u0027Shared Airlines Designation\u0027) to describe each type of codeshare.\u0026#10;These SAD Indicators need to be loaded on each code share flight in order to identify the type of codeshare agreement to the public.\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s81\"\u003e\u003cData ss:Type=\"String\"\u003eColumn Heading\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s81\"\u003e\u003cData ss:Type=\"String\"\u003eDescription\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s130\"\u003e\u003cData ss:Type=\"String\"\u003eOperational Carrier Flight No\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s97\"\u003e\u003cData ss:Type=\"String\"\u003eAirline responsible for operating and scheduling the flights  \u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s131\"\u003e\u003cData ss:Type=\"String\"\u003eMarketing Carrier Flight No\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s98\"\u003e\u003cData ss:Type=\"String\"\u003eAirline in agreement with another airline. The marketing carrier is not responsible for the scheduling of this flight.\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s130\"\u003e\u003cData ss:Type=\"String\"\u003eAircraft Owner \u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s97\"\u003e\u003cData ss:Type=\"String\"\u003eThe owner of the aircraft on a flight\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s131\"\u003e\u003cData ss:Type=\"String\"\u003eCockpit Crew\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s98\"\u003e\u003cData ss:Type=\"String\"\u003eThe airline who is responsible for the cockpit crew \u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s130\"\u003e\u003cData ss:Type=\"String\"\u003eCabin Crew \u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s97\"\u003e\u003cData ss:Type=\"String\"\u003eThe airline who is responsible for the cabin crew \u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s80\"\u003e\u003cData ss:Type=\"String\"\u003eSAD Indicator\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s80\"\u003e\u003cData ss:Type=\"String\"\u003eIndicators to be used S,X,L,Z - depending on agreement - see Codeshare descriptions below.\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:StyleID=\"s79\"\u003e\u003cData ss:Type=\"String\"\u003eAny other comments\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s79\"\u003e\u003cData ss:Type=\"String\"\u003eAny additional information relating to the agreement\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"\u003e\r\n    \u003cCell ss:MergeAcross=\"1\" ss:MergeDown=\"1\" ss:StyleID=\"m421345424\"\u003e\u003cData\r\n      ss:Type=\"String\"\u003eN.B. Highlighted fields are Mandatory\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\" ss:StyleID=\"s26\"/\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"30\" ss:StyleID=\"s82\"\u003e\r\n    \u003cCell ss:MergeAcross=\"1\" ss:StyleID=\"m421345384\"\u003e\u003cData ss:Type=\"String\"\u003eCODESHARE TYPES AND SAD INDICATORS\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"47.25\" ss:StyleID=\"s85\"\u003e\r\n    \u003cCell ss:StyleID=\"s83\"\u003e\u003cData ss:Type=\"String\"\u003eCodesharing - Commercial Duplicate \u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s84\"\u003e\u003cData ss:Type=\"String\"\u003eThis agreement is applied when the operational carrier allows seats/space to be sold by one or more different airline airlines designators. This is known as either a \u0027free sale\u0027 agreement or a leased block space. SAD Indicators to be used are L or Z.  (L is to be used if the codeshare partner wishes to be identified by IATA designator.  Z is to be used if the codeshare partner wishes to be identified by name only.)\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15\" ss:StyleID=\"s85\"\u003e\r\n    \u003cCell ss:StyleID=\"s86\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s87\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"47.25\" ss:StyleID=\"s85\"\u003e\r\n    \u003cCell ss:StyleID=\"s83\"\u003e\u003cData ss:Type=\"String\"\u003eCodesharing  - Airline Designation \u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s84\"\u003e\u003cData ss:Type=\"String\"\u003eThis agreement is applied when an airline operates a flight, under another carriers designator and flight number.  This flight only displays under the marketing carriers designator. SAD Indicators to be used are S or X. (S is to be used if the codeshare partner wishes to be identified by IATA designator.  X is to be used if the codeshare partner wishes to be identified by name only.)\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15\" ss:StyleID=\"s85\"\u003e\r\n    \u003cCell ss:StyleID=\"s86\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s87\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"47.25\" ss:StyleID=\"s85\"\u003e\r\n    \u003cCell ss:StyleID=\"s83\"\u003e\u003cData ss:Type=\"String\"\u003eJoint Operation\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s84\"\u003e\u003cData ss:Type=\"String\"\u003eThis agreement is between 2 airlines with the flight displayed under one airlines designator, displaying both airline designators in a Multiple Carrier Designator field. No SAD indicator is required.\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15\" ss:StyleID=\"s85\"\u003e\r\n    \u003cCell ss:StyleID=\"s86\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s88\"\u003e\u003cData ss:Type=\"String\"\u003e \u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"47.25\" ss:StyleID=\"s85\"\u003e\r\n    \u003cCell ss:StyleID=\"s83\"\u003e\u003cData ss:Type=\"String\"\u003eWet Lease\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s84\"\u003e\u003cData ss:Type=\"String\"\u003eThis is where you use another airlines aircraft/cockpit/cabin crew.  SAD Indicators used are be \u0027S\u0027 if the partner wishes to be identified by designator or \u0027X\u0027 if the partner wishes to be identified by name.\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15\" ss:StyleID=\"s85\"\u003e\r\n    \u003cCell ss:StyleID=\"s86\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s88\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"47.25\" ss:StyleID=\"s85\"\u003e\r\n    \u003cCell ss:StyleID=\"s83\"\u003e\u003cData ss:Type=\"String\"\u003eDamp Lease\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s84\"\u003e\u003cData ss:Type=\"String\"\u003eThis is where you use another airlines Aircraft/cockpit or cabin crew.  SAD Indicators used are \u0027S\u0027 if the partner wishes to be identified by designator or \u0027X\u0027 if the partner wishes to be identified by name.\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15\" ss:StyleID=\"s85\"\u003e\r\n    \u003cCell ss:StyleID=\"s86\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s88\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"47.25\" ss:StyleID=\"s85\"\u003e\r\n    \u003cCell ss:StyleID=\"s83\"\u003e\u003cData ss:Type=\"String\"\u003eDry Lease\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s84\"\u003e\u003cData ss:Type=\"String\"\u003eThis is where you use another airlines Aircraft. SAD Indicators used are \u0027S\u0027 if the partner wishes to be identified by designator or \u0027X\u0027 if the partner wishes to be identified by name.\u003c/Data\u003e\u003cNamedCell\r\n      ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15\"\u003e\r\n    \u003cCell ss:StyleID=\"s57\"/\u003e\r\n    \u003cCell ss:StyleID=\"s57\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"15\" ss:Span=\"2\"/\u003e\r\n   \u003cRow ss:Index=\"29\" ss:AutoFitHeight=\"0\" ss:Height=\"15\"\u003e\r\n    \u003cCell ss:StyleID=\"s28\"/\u003e\r\n    \u003cCell ss:StyleID=\"s26\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:Index=\"2\" ss:StyleID=\"s26\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:Index=\"2\" ss:StyleID=\"s26\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:Index=\"2\" ss:StyleID=\"s26\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:Index=\"2\" ss:StyleID=\"s26\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:Index=\"2\" ss:StyleID=\"s26\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:Index=\"2\" ss:StyleID=\"s26\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:Index=\"2\" ss:StyleID=\"s26\"/\u003e\r\n   \u003c/Row\u003e\r\n   \u003cRow ss:Height=\"15.5\"\u003e\r\n    \u003cCell ss:Index=\"2\" ss:StyleID=\"s26\"/\u003e\r\n   \u003c/Row\u003e\r\n  \u003c/Table\u003e\r\n  \u003cWorksheetOptions xmlns=\"urn:schemas-microsoft-com:office:excel\"\u003e\r\n   \u003cPageSetup\u003e\r\n    \u003cLayout x:Orientation=\"Landscape\" x:CenterHorizontal=\"1\" x:CenterVertical=\"1\"/\u003e\r\n    \u003cHeader x:Margin=\"0.51181102362204722\"/\u003e\r\n    \u003cFooter x:Margin=\"0.27\"\r\n     x:Data=\"\u0026amp;L\u0026amp;8Copyright OAG Worldwide 2002, All Rights Reserved\u0026amp;R\u0026amp;A\"/\u003e\r\n    \u003cPageMargins x:Bottom=\"0\" x:Left=\"0.42\" x:Right=\"0.21\" x:Top=\"0.22\"/\u003e\r\n   \u003c/PageSetup\u003e\r\n   \u003cFitToPage/\u003e\r\n   \u003cPrint\u003e\r\n    \u003cValidPrinterInfo/\u003e\r\n    \u003cPaperSizeIndex\u003e9\u003c/PaperSizeIndex\u003e\r\n    \u003cScale\u003e53\u003c/Scale\u003e\r\n    \u003cHorizontalResolution\u003e300\u003c/HorizontalResolution\u003e\r\n    \u003cVerticalResolution\u003e300\u003c/VerticalResolution\u003e\r\n    \u003cGridlines/\u003e\r\n   \u003c/Print\u003e\r\n   \u003cZoom\u003e70\u003c/Zoom\u003e\r\n   \u003cPageBreakZoom\u003e60\u003c/PageBreakZoom\u003e\r\n   \u003cPanes\u003e\r\n    \u003cPane\u003e\r\n     \u003cNumber\u003e3\u003c/Number\u003e\r\n     \u003cActiveRow\u003e2\u003c/ActiveRow\u003e\r\n    \u003c/Pane\u003e\r\n   \u003c/Panes\u003e\r\n   \u003cProtectObjects\u003eFalse\u003c/ProtectObjects\u003e\r\n   \u003cProtectScenarios\u003eFalse\u003c/ProtectScenarios\u003e\r\n  \u003c/WorksheetOptions\u003e\r\n \u003c/Worksheet\u003e\r\n\u003c/Workbook\u003e\r\n","blank":"\u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s23\"\u003e\r\n    \u003cCell ss:StyleID=\"s72\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s71\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s24\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s71\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s24\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s71\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s24\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s71\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s24\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s71\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s24\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s71\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s24\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s71\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s24\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s71\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s24\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n    \u003cCell ss:StyleID=\"s73\"\u003e\u003cNamedCell ss:Name=\"Print_Area\"/\u003e\u003c/Cell\u003e\r\n   \u003c/Row\u003e","rowOpen":"\u003cRow ss:AutoFitHeight=\"0\" ss:Height=\"19.5\" ss:StyleID=\"s23\"\u003e","styles":["s72","s71","s24","s71","s24","s71","s24","s71","s24","s71","s24","s71","s24","s71","s24","s71","s24","s73"]};
    ;

        (function () {
            const q = new URLSearchParams(location.search);
            if (q.get('oag') !== 'true') return;
            const $ = id => document.getElementById(id);
            const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
            const pad = n => String(n).padStart(2, '0');
            $('oaView').style.display = 'block'; document.body.style.overflow = 'hidden'; document.title = 'OAG schedule publication | US-Bangla Inventory';
            const id = q.get('id') || '', KEY = 'oagFiles', DAY = 864e5, MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
            const iso = ms => new Date(ms).toISOString().slice(0, 10), fmtD = ms => pad(new Date(ms).getUTCDate()) + '/' + pad(new Date(ms).getUTCMonth() + 1) + '/' + new Date(ms).getUTCFullYear();
            const fmtT = ms => pad(new Date(ms).getUTCHours()) + ':' + pad(new Date(ms).getUTCMinutes()) + ':' + pad(new Date(ms).getUTCSeconds());
            const nm = d => { const x = new Date(d + 'T00:00:00Z'); return x.getUTCFullYear() + MON[x.getUTCMonth()] + pad(x.getUTCDate()); };
            const dd = d => d.split('-').reverse().join('/');
            let files = null; try { files = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
            const save = () => { try { localStorage.setItem(KEY, JSON.stringify(files)); } catch (e) {} };
            if (!Array.isArray(files)) { files = [{ id: 1, name: 'PublishOAG.[2021Apr23].[2021Oct23].xls', created: Date.UTC(2021, 3, 23, 9, 28, 55), size: 156672, from: '2021-04-23', to: '2021-10-23', programs: false, classes: false }]; save(); }
            let sortKey = 'created', sortDir = -1, selected = new Set(), newId = null, term = '';
            const MAX_FILES = 2;   // once the table holds this many files, Create shows "No schedule to publish"
            $('oaAlertX').addEventListener('click', () => $('oaAlert').classList.remove('show'));

            // defaults: today -> +6 months, as in the legacy screen
            const today = Date.now(), end = new Date(today); end.setUTCMonth(end.getUTCMonth() + 6);
            $('oaStart').value = iso(today); $('oaEnd').value = iso(end.getTime());
            function summary() {
                const a = $('oaStart').value, b = $('oaEnd').value, bad = !a || !b || a > b;
                $('oaStart').classList.toggle('bad', !!(a && b && a > b)); $('oaEnd').classList.toggle('bad', !!(a && b && a > b));
                const days = bad ? 0 : Math.round((Date.parse(b) - Date.parse(a)) / DAY) + 1;
                $('oaSummary').innerHTML = bad ? 'Choose a valid period: the start date must be on or before the end date.' : 'Period <b>' + dd(a) + '</b> &rarr; <b>' + dd(b) + '</b> &middot; <b>' + days + '</b> day' + (days === 1 ? '' : 's') + ' &middot; ' + ($('oaPrograms').checked ? 'all publishable programs' : 'programs open for sale') + ' &middot; ' + ($('oaClasses').checked ? 'including classes not opened on a program' : 'opened classes only');
            }
            ['oaStart', 'oaEnd', 'oaPrograms', 'oaClasses'].forEach(x => $(x).addEventListener('change', summary)); summary();

            let tt; const toast = (t, err) => { const el = $('oaToast'); el.className = 'oa-toast show' + (err ? ' err' : ''); el.innerHTML = '<i class="fa-solid ' + (err ? 'fa-triangle-exclamation' : 'fa-circle-check') + '"></i>' + esc(t); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('show'), 2600); };

            // ---------- table ----------
            function view() {
                const t = term.trim().toLowerCase(), list = files.filter(f => !t || f.name.toLowerCase().includes(t));
                list.sort((a, b) => (a[sortKey] < b[sortKey] ? -1 : a[sortKey] > b[sortKey] ? 1 : 0) * sortDir); return list;
            }
            function render() {
                const list = view(); selected = new Set([...selected].filter(i => files.some(f => f.id === i)));
                $('oaCnt').textContent = files.length;
                $('oaRows').innerHTML = list.length ? list.map(f => '<tr class="' + (selected.has(f.id) ? 'sel ' : '') + (f.id === newId ? 'new' : '') + '" data-id="' + f.id + '">' +
                    '<td class="l"><div class="oa-fn"><i class="fa-regular fa-file-excel"></i><span>' + esc(f.name) + '<small>' + dd(f.from) + ' &rarr; ' + dd(f.to) + (f.programs ? ' &middot; all programs' : '') + (f.classes ? ' &middot; all classes' : '') + '</small></span></div></td>' +
                    '<td class="oa-mono">' + fmtD(f.created) + '<small>' + fmtT(f.created) + '</small></td><td class="oa-mono">' + f.size + '</td>' +
                    '<td><button type="button" class="oa-act dl" data-a="dl"><i class="fa-solid fa-download"></i> Download</button></td>' +
                    '<td><button type="button" class="oa-act op" data-a="op"><i class="fa-solid fa-eye"></i> Open flights</button></td>' +
                    '<td><input type="checkbox" class="oa-pick"' + (selected.has(f.id) ? ' checked' : '') + '></td></tr>').join('')
                    : '<tr><td colspan="6"><div class="oa-empty"><i class="fa-regular fa-folder-open"></i>' + (files.length ? 'No file matches your search.' : 'No file generated yet. Choose a period and click Create.') + '</div></td></tr>';
                $('oaAll').checked = list.length > 0 && list.every(f => selected.has(f.id)); $('oaAll').indeterminate = selected.size > 0 && !$('oaAll').checked;
                $('oaDel').disabled = !selected.size; $('oaDelN').textContent = selected.size; $('oaInfo').textContent = list.length + ' of ' + files.length + ' file(s)';
                document.querySelectorAll('#oaView .oa-sort button').forEach(b => b.classList.toggle('on', b.dataset.k === sortKey && +b.dataset.d === sortDir));
            }
            document.querySelectorAll('#oaView .oa-sort button').forEach(b => b.addEventListener('click', () => { sortKey = b.dataset.k; sortDir = +b.dataset.d; render(); }));
            $('oaSearch').addEventListener('input', e => { term = e.target.value; render(); });

            // ---------- OAG request form: the 4-sheet workbook (template + the Flight List data) ----------
            const UTC_OFF = { DAC: 6, CGP: 6, CXB: 6, JSR: 6, ZYL: 6, BZL: 6, RJH: 6, SPD: 6, IRD: 6, CLA: 6, CCU: 5.5, MAA: 5.5, DEL: 5.5, KTM: 5.75, KUL: 8, SIN: 8, BKK: 7, DXB: 4, MCT: 4, JED: 3, DOH: 3, CAN: 8 };
            const TMNL = { DAC: 'IN', CGP: 'IN', CXB: 'IN', JSR: 'IN', ZYL: 'IN', MCT: 'IN', CCU: 'T1', DOH: 'T1', MAA: '4', DEL: '3', SIN: '3', KUL: 'M', CAN: '1', DXB: '2' };
            const acftCode = m => /A330/i.test(m) ? '333' : /MAX/i.test(m) ? '7M8' : /737/.test(m) ? '73H' : /ATR/i.test(m) ? 'AT7' : '73H';
            const CLS_FULL = 'J C D Y B W H M R U N V X T O I K S', CLS_TURBO = 'Y B W H M R U N V X T O I K';
            const dmy = d => { const x = new Date(d + 'T00:00:00Z'); return pad(x.getUTCDate()) + '-' + MON[x.getUTCMonth()] + '-' + x.getUTCFullYear(); };
            function flightsFor(f) {
                let fd = []; try { fd = JSON.parse(localStorage.getItem('flightData') || '[]'); } catch (e) {}
                const seen = {};
                return fd.filter(x => x.flight && !seen[x.flight] && (seen[x.flight] = 1) && (f.programs || (x.salesOpen !== false && !x.locked && (x.invStatus || 'AS') === 'AS')));
            }
            function rowsFor(f) {
                return flightsFor(f).map(x => {
                    const rt = (x.route || '').split('→').map(s => s.trim()), dep = rt[0] || '', arr = rt[1] || '', tm = (x.time || '').match(/\d{1,2}:\d{2}/g) || ['00:00', '00:00'];
                    const mins = s => +s.split(':')[0] * 60 + +s.split(':')[1], block = ((mins(tm[1] || tm[0]) - mins(tm[0])) % 1440 + 1440) % 1440;
                    const du = ((mins(tm[0]) - Math.round((UTC_OFF[dep] || 0) * 60)) % 1440 + 1440) % 1440, au = (du + block) % 1440, hm = v => pad(Math.floor(v / 60)) + ':' + pad(v % 60);
                    const turbo = /ATR/i.test(x.aircraftModel || '');
                    return [String(x.flight).replace(/^([A-Z0-9]{2})(\d+)$/, '$1 $2'), dmy(f.from), dmy(f.to), '1234567', dep, TMNL[dep] || '', hm(du), arr, TMNL[arr] || '', hm(au), acftCode(x.aircraftModel || ''), f.classes ? CLS_FULL : (turbo ? CLS_TURBO : CLS_FULL), '', '', 'J', '', '', ''];
                });
            }
            const xmlEsc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            function loadTpl() {
                return window.OAG_TPL ? Promise.resolve() : Promise.reject(new Error('OAG template missing'));   // the template is inlined above in this page
            }
            function buildXml(f, rows) {
                const T = window.OAG_TPL, n = rows.length, total = Math.max(254, 13 + n), now = new Date();
                const longDate = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][now.getDay()] + ', ' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][now.getMonth()] + ' ' + now.getDate() + ', ' + now.getFullYear();
                const pre = T.pre.replace('ss:ExpandedRowCount="254"', 'ss:ExpandedRowCount="' + total + '"').replace('R1C1:R253C18', 'R1C1:R' + (total - 1) + 'C18').replace('R13C1:R53C18', 'R13C1:R' + (13 + n) + 'C18').replace('Friday, April 23, 2021', longDate);
                let body = '';
                rows.forEach(r => { body += T.rowOpen; for (let c = 0; c < 18; c++) { const v = r[c]; body += '<Cell ss:StyleID="' + T.styles[c] + '">' + (v !== '' && v != null ? '<Data ss:Type="String">' + xmlEsc(v) + '</Data>' : '') + '<NamedCell ss:Name="TableOfFlightSchdl"/><NamedCell ss:Name="Print_Area"/></Cell>'; } body += '</Row>\n'; });
                for (let i = 13 + n; i < total; i++) body += T.blank + '\n';
                return pre + body + T.post;
            }
            const xlsBlob = (f, rows) => new Blob([buildXml(f, rows)], { type: 'application/vnd.ms-excel' });

            // ---------- create ----------
            $('oaCreate').addEventListener('click', () => {
                const a = $('oaStart').value, b = $('oaEnd').value;
                if (!a || !b) { toast('Enter the period start and end dates', true); return; }
                if (a > b) { toast('The period start must be on or before the period end', true); return; }
                const programs = $('oaPrograms').checked, classes = $('oaClasses').checked, rows = rowsFor({ from: a, to: b, programs: programs, classes: classes });
                if (files.length >= MAX_FILES || !rows.length) { $('oaAlert').classList.add('show'); $('oaView').scrollTop = 0; return; }   // nothing left to publish
                $('oaAlert').classList.remove('show');
                const btn = $('oaCreate'); btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Creating...';
                const f = { id: Date.now(), name: 'PublishOAG.[' + nm(a) + '].[' + nm(b) + '].xls', created: Date.now(), size: 0, from: a, to: b, programs: programs, classes: classes };
                loadTpl().then(() => { f.size = xlsBlob(f, rows).size; }, () => { f.size = 0; }).then(() => setTimeout(() => {
                    files.push(f); save(); newId = f.id; selected.clear(); sortKey = 'created'; sortDir = -1; render(); btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-magnifying-glass"></i> Create';
                    toast('OAG file generated: ' + f.name);
                }, 700));
            });

            // ---------- download: the OAG request form (4 sheets) with the Flight List data filled in ----------
            function download(f) {
                loadTpl().then(() => {
                    const a = document.createElement('a'); a.href = URL.createObjectURL(xlsBlob(f, rowsFor(f))); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500);
                    toast('Downloading ' + f.name);
                }, () => toast('The OAG template could not be loaded', true));
            }
            $('oaRows').addEventListener('click', e => {
                const tr = e.target.closest('tr[data-id]'); if (!tr) return; const f = files.find(x => String(x.id) === tr.dataset.id); if (!f) return;
                const b = e.target.closest('[data-a]');
                if (b && b.dataset.a === 'dl') download(f);
                else if (b && b.dataset.a === 'op') location.href = 'flight-lists.html?avsrecap=true&id=' + encodeURIComponent(id) + '&from=' + f.from + '&to=' + f.to;
                else if (e.target.classList.contains('oa-pick')) { e.target.checked ? selected.add(f.id) : selected.delete(f.id); render(); }
            });
            $('oaAll').addEventListener('change', function () { view().forEach(f => this.checked ? selected.add(f.id) : selected.delete(f.id)); render(); });

            // ---------- delete ----------
            $('oaDel').addEventListener('click', () => { $('oaDlgTxt').textContent = 'Permanently delete ' + selected.size + ' selected file(s)? This cannot be undone.'; $('oaModal').classList.add('show'); });
            $('oaCancel').addEventListener('click', () => $('oaModal').classList.remove('show'));
            $('oaModal').addEventListener('click', e => { if (e.target === $('oaModal')) $('oaModal').classList.remove('show'); });
            $('oaOk').addEventListener('click', () => { const n = selected.size; files = files.filter(f => !selected.has(f.id)); selected.clear(); save(); $('oaModal').classList.remove('show'); render(); toast(n + ' file(s) deleted'); });
            $('oaBack').addEventListener('click', () => { location.href = 'flight-lists.html?msgmenu=true&id=' + encodeURIComponent(id); });
            render();
        })();
    ;

        (function () {
            const q = new URLSearchParams(location.search);
            const isMark = q.get('markmsg') === 'true';   // the "mark outbox as sent" page shares this outbox data
            if (q.get('writemsg') !== 'true' && !isMark) return;
            const $ = id => document.getElementById(id);
            const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
            const pad = (n, l) => String(n).padStart(l || 2, '0');
            $('wmView').style.display = isMark ? 'none' : 'block'; document.body.style.overflow = 'hidden'; document.title = 'Write a message | US-Bangla Inventory';
            const id = q.get('id') || '';
            let all = []; try { all = JSON.parse(localStorage.getItem('flightData') || '[]'); } catch (e) {}
            const fl = all.find(f => String(f.id) === id) || all[0];
            const MON = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'], DAY = 864e5, NOW = Date.now(), ME = 'Milon Hossain';
            const parseDay = s => { const m = /(\d{2})([A-Z]{3})(\d{2})/.exec((s || '').toUpperCase()); return m ? Date.UTC(2000 + +m[3], Math.max(0, MON.indexOf(m[2])), +m[1]) : Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()); };
            const fmtD = ms => pad(new Date(ms).getUTCDate()) + '/' + pad(new Date(ms).getUTCMonth() + 1) + '/' + new Date(ms).getUTCFullYear();
            const fmtT = ms => pad(new Date(ms).getUTCHours()) + ':' + pad(new Date(ms).getUTCMinutes()) + ':' + pad(new Date(ms).getUTCSeconds());
            const iso = ms => new Date(ms).toISOString().slice(0, 10), ddmmm = ms => pad(new Date(ms).getUTCDate()) + MON[new Date(ms).getUTCMonth()];
            const hhmm = t => String(t).replace(':', '').padStart(4, '0');
            const toFlt = f => { const rt = (f.route || '').split('\u2192').map(s => s.trim()), tm = (f.time || '').match(/\d{1,2}:\d{2}/g) || ['08:00', '09:00'], fm = /^([A-Z0-9]{2})(\d+)$/.exec(f.flight || '') || [0, 'BS', '0']; return { flight: f.flight, al: fm[1], num: fm[2], dep: rt[0] || 'DAC', arr: rt[1] || '', dT: hhmm(tm[0]), aT: hhmm(tm[1] || tm[0]), day: parseDay(f.day) }; };
            if (!fl) { $('wmRows').innerHTML = '<tr><td colspan="6"><div class="wm-empty"><i class="fa-regular fa-folder-open"></i>Flight data not found. Open this page from the Flight List.</div></td></tr>'; return; }
            const mine = toFlt(fl), fDay = mine.day, seen = {}, others = all.filter(f => f.flight && f.flight !== fl.flight && !seen[f.flight] && (seen[f.flight] = 1)).map(toFlt);
            $('wmFlight').innerHTML = '<span class="wm-fn">' + esc(fl.flight) + '</span><div class="wm-fi"><label>Date</label><b>' + esc(fl.day) + '</b></div><div class="wm-fi"><label>Route</label><b>' + esc(fl.route) + '</b></div><div class="wm-fi"><label>Departure</label><b>' + esc(fl.time) + '</b></div><div class="wm-fi"><label>Aircraft</label><b>' + esc(fl.aircraftModel) + ' \u00b7 ' + esc(fl.aircraftReg) + '</b></div><span class="wm-sync">Synced with Flight List</span>';

            // ---------- outbox messages for this flight (stable sample data + the user's own changes) ----------
            const TYPES = ['AKA', 'ASC', 'ASM', 'AVA', 'AVN', 'AVR', 'AVS', 'DVD', 'ETE', 'ETK', 'MAS', 'NAC', 'NAR', 'NCO', 'NRL', 'PDM', 'RAS', 'RLR', 'RQR', 'RVR', 'SSM', 'TRL'];
            function seeded(seed) { let a = 0; for (let i = 0; i < seed.length; i++) a = (a * 31 + seed.charCodeAt(i)) >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
            const rnd = seeded('wmsg' + fl.flight + fl.day), ri = n => Math.floor(rnd() * n), pick = a => a[ri(a.length)];
            const PARTNERS = [['XD', 'Cirium'], ['1E', 'TravelSky 1E'], ['CR', 'OAG CR'], ['1G', 'Galileo 1G'], ['1S', 'Sabre 1S']];
            const STAFF = ['Kamal Md. Asif', 'Robin Robayet Ahmed', 'Tanni Nishat Tasnim', 'Rizu Rizuana Hasan', 'Al Mamun', 'Haque Sabbir', 'Kader Ripon', 'Lakshmi', 'Nizu', 'Pranto', 'Hasan', 'Kabir'];
            const INV = ['Syntax error on line 3: unexpected token', 'Unknown message type in header', 'Flight not found in the schedule', 'Message too long for the partner queue'];
            const alnum = n => { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ', d = '23456789'; let s = ''; for (let i = 0; i < n - 2; i++) s += c[ri(c.length)]; return s + d[ri(d.length)] + c[ri(c.length)]; };
            function bodyFor(type, f, pS) {
                const fd = f.flight + '/' + ddmmm(pS), od = f.dep + f.arr, legs = f.dep + f.dT + ' ' + f.arr + f.aT;
                if (type === 'SSM') return 'SSM\nLT\n' + ddmmm(pS) + '1200' + ri(10) + 'E001/000001-' + f.al + f.num.padStart(4, '0') + '/' + ddmmm(pS) + '\nRPL\n' + f.flight + '\n' + ddmmm(pS) + String(new Date(pS).getUTCFullYear()).slice(-2) + ' ' + ddmmm(pS + 60 * DAY) + String(new Date(pS + 60 * DAY).getUTCFullYear()).slice(-2) + ' 1234567\n' + legs;
                if (type === 'ASM') {   // ad hoc: one specific date (DDMMMYY), no period or days-of-operation pattern; RIN only exists in ASM
                    const a = pick(['TIM', 'CNL', 'RIN', 'EQT', 'RPL']), fdy = f.flight + '/' + ddmmm(pS) + String(new Date(pS).getUTCFullYear()).slice(-2);
                    return 'ASM\nLT\n' + ddmmm(pS) + '1200' + ri(10) + 'E001\n' + a + '\n' + fdy + (a === 'TIM' || a === 'RPL' ? '\n' + legs : a === 'EQT' ? '\nJ 73H YBHMRUNVXTOIKQESGL' : '');
                }
                if (type === 'AVS') return ddmmm(pS) + '1200' + ri(10) + 'E001\n' + fd + ' ' + od + '\n' + 'YBHMRUNVXTOIKQESGL'.split('').slice(0, 8).map(k => k + (1 + ri(9))).join(' ');
                return type + '\n' + fd + ' ' + od + '\n' + pick(['Please acknowledge receipt', 'Manual update requested by Revenue Management', 'Re-send after schedule change', 'Operational notice']);
            }
            const raw = [];
            for (let i = 0; i < 3; i++) {   // a short outbox: three messages for this flight
                const own = true, f = mine, createdAt = NOW - Math.floor(rnd() * 120 * DAY), type = rnd() < 0.6 ? pick(['SSM', 'ASM', 'AVS']) : pick(TYPES);
                const pS = own ? f.day : f.day + (ri(8) - 2) * DAY, roll = rnd(), recent = createdAt > NOW - 2 * DAY, pr = pick(PARTNERS), createdBy = rnd() < 0.3 ? 'System' : pick(STAFF);
                const status = recent && rnd() < 0.4 ? 'Not Sent' : roll < 0.78 ? 'Sent' : roll < 0.87 ? 'Not Sent' : roll < 0.94 ? 'Invalid Address' : 'Invalid Message';
                const sendAt = status === 'Sent' ? createdAt + (8 + ri(80)) * 1000 : status === 'Not Sent' && rnd() < 0.5 ? NOW + (1 + ri(48)) * 3600000 : null;
                const hdr = alnum(7);
                raw.push({ type: type, hdr: hdr, content: bodyFor(type, f, pS), al: f.al, num: f.num, flight: f.flight, fday: pS, partner: pr[0], partnerName: pr[1], status: status,
                    error: status === 'Sent' ? '' : status === 'Not Sent' ? (sendAt ? 'Scheduled - will be sent at the chosen time' : 'Queued - waiting for the next transmission window') : status === 'Invalid Address' ? 'Address ' + hdr + ' rejected by the partner gateway' : pick(INV),
                    prio: status === 'Sent' ? 'None' : status === 'Invalid Address' ? 'High' : status === 'Invalid Message' ? 'Medium' : 'Low', createdBy: createdBy, createdAt: createdAt, sendAt: sendAt, modBy: status === 'Sent' ? 'System' : createdBy, modAt: sendAt && status === 'Sent' ? sendAt : createdAt, assoc: 7000000 + ri(2999999) });
            }
            raw.sort((a, b) => a.createdAt - b.createdAt); raw.forEach((m, i) => m.id = 189500000 + i * 2900 + ((i * 5113) % 2700));
            const store = 'wmMsgs_' + fl.id; let st = { added: [], over: {}, deleted: [] }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(store) || '{}')); } catch (e) {}
            const save = () => { try { localStorage.setItem(store, JSON.stringify(st)); } catch (e) {} };
            let msgs = [];
            function rebuild() { msgs = raw.concat(st.added).filter(m => st.deleted.indexOf(m.id) < 0).map(m => Object.assign({}, m, st.over[m.id] || {})); }
            rebuild();
            const sCls = { 'Sent': 'sent', 'Not Sent': 'ns', 'Invalid Address': 'ia', 'Invalid Message': 'im' };
            const textOf = m => m.hdr + '\n' + m.content;

            // ---------- dropdowns ----------
            const combos = [];
            function Combo(host, o) {
                const multi = !!o.multi, sel = new Set(o.value == null || o.value === '' ? [] : [].concat(o.value)), self = {};
                host.classList.add('wm-combo');
                host.innerHTML = '<button type="button" class="wm-cbtn"><span class="wm-clabel"></span><i class="fa-solid fa-caret-down"></i></button><div class="wm-cpanel">' + (o.search ? '<input class="wm-csearch" placeholder="Search...">' : '') + (multi ? '<div class="wm-cact"><button type="button" data-a="all">Select all</button><button type="button" data-a="none">Clear</button></div>' : '') + '<div class="wm-clist' + (o.cols ? ' cols' : '') + '"></div></div>';
                const btn = host.querySelector('.wm-cbtn'), lab = host.querySelector('.wm-clabel'), list = host.querySelector('.wm-clist'), srch = host.querySelector('.wm-csearch'), opts = (o.blank ? [{ v: '', l: o.blank }] : []).concat(o.options);
                const label = () => { const a = [...sel]; let t = o.placeholder; if (a.length === 1) t = (opts.find(x => x.v === a[0]) || { l: a[0] }).l; else if (a.length > 1) t = a.length + ' selected'; lab.textContent = t; lab.classList.toggle('ph', !a.length); };
                const draw = () => { const t = srch ? srch.value.trim().toLowerCase() : '', rows = opts.filter(x => !t || x.l.toLowerCase().includes(t)); list.innerHTML = rows.length ? rows.map(x => { const on = multi ? sel.has(x.v) : (sel.has(x.v) || (x.v === '' && !sel.size)); return '<div class="wm-copt' + (on ? ' on' : '') + '" data-v="' + esc(x.v) + '">' + (multi ? '<span class="bx">' + (on ? '<i class="fa-solid fa-check"></i>' : '') + '</span>' : '') + '<span>' + esc(x.l) + '</span></div>'; }).join('') : '<div class="wm-cempty">No match</div>'; };
                const change = () => { label(); draw(); if (o.onChange) o.onChange(); };
                self.get = () => multi ? [...sel] : ([...sel][0] || ''); self.set = v => { sel.clear(); (v == null || v === '' ? [] : [].concat(v)).forEach(x => sel.add(x)); label(); draw(); }; self.close = () => host.classList.remove('open');
                btn.addEventListener('click', e => { e.stopPropagation(); const was = host.classList.contains('open'); combos.forEach(c => c.close()); if (!was) { host.classList.add('open'); if (srch) { srch.value = ''; draw(); srch.focus(); } } });
                host.querySelector('.wm-cpanel').addEventListener('click', e => {
                    e.stopPropagation(); const a = e.target.closest('[data-a]'); if (a) { sel.clear(); if (a.dataset.a === 'all') opts.forEach(x => x.v !== '' && sel.add(x.v)); change(); return; }
                    const op = e.target.closest('.wm-copt'); if (!op) return; const v = op.dataset.v;
                    if (multi) { sel.has(v) ? sel.delete(v) : sel.add(v); } else { sel.clear(); if (v !== '') sel.add(v); host.classList.remove('open'); } change();
                });
                if (srch) srch.addEventListener('input', draw); label(); draw(); combos.push(self); return self;
            }
            document.addEventListener('click', () => combos.forEach(c => c.close())); document.addEventListener('keydown', e => { if (e.key === 'Escape') combos.forEach(c => c.close()); });
            const L = a => a.map(x => ({ v: x, l: x })), people = ['System'].concat(STAFF.slice().sort((a, b) => a.localeCompare(b)), [ME]);
            const cType = Combo($('wmType'), { multi: true, search: true, options: L(TYPES), placeholder: 'Nothing selected', onChange: () => update() });
            const cStatus = Combo($('wmStatus'), { options: L(['Sent', 'Not Sent', 'Invalid Address', 'Invalid Message']), blank: 'All', placeholder: 'All', onChange: () => update() });
            const cPartner = Combo($('wmPartner'), { multi: true, search: true, options: PARTNERS.map(p => ({ v: p[0], l: p[0] + ' - ' + p[1] })), placeholder: 'Nothing selected', onChange: () => update() });
            const cCby = Combo($('wmCby'), { search: true, options: L(people), blank: 'Anyone', placeholder: 'Anyone', onChange: () => update() }), cMby = Combo($('wmMby'), { search: true, options: L(people), blank: 'Anyone', placeholder: 'Anyone', onChange: () => update() });
            const cPrio = Combo($('wmPrio'), { options: L(['High', 'Medium', 'Low', 'None']), blank: 'All', placeholder: 'All', onChange: () => update() });
            const cPer = Combo($('wmPer'), { options: L(['10', '20', '50', '100']), value: '20', placeholder: '20', onChange: () => { page = 1; update(); } });
            const cEdType = Combo($('wmEdType'), { search: true, cols: true, options: L(TYPES), blank: '-- select a type --', placeholder: 'Nothing selected', onChange: () => { $('wmEdMsg').textContent = ''; } });

            // ---------- search ----------
            function setDefaults() {
                ['wmCtD', 'wmCtT', 'wmSfD', 'wmSfT', 'wmStD', 'wmStT', 'wmMfD', 'wmMfT', 'wmMtD', 'wmMtT', 'wmHdr', 'wmContent', 'wmErr', 'wmAssoc', 'wmMid'].forEach(x => $(x).value = '');
                $('wmCfD').value = iso(NOW - 120 * DAY); $('wmCfT').value = '00:00:00'; $('wmAl').value = mine.al; $('wmFn').value = mine.num; $('wmFdate').value = iso(fDay);
                cType.set([]); cStatus.set(''); cPartner.set([]); cCby.set(''); cMby.set(''); cPrio.set(''); cPer.set('20'); page = 1; update();
            }
            const tms = (d, t, def) => { const dv = $(d).value; if (!dv) return null; let tv = $(t).value || def; if (tv.length === 5) tv += ':00'; const v = Date.parse(dv + 'T' + tv + 'Z'); return isNaN(v) ? null : v; };
            const like = s => { s = s.trim(); return s ? new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*'), 'i') : null; };
            function read() {
                const fd = $('wmFdate').value ? Date.parse($('wmFdate').value + 'T00:00:00Z') : null;
                return { cFrom: tms('wmCfD', 'wmCfT', '00:00:00'), cTo: tms('wmCtD', 'wmCtT', '23:59:59'), types: cType.get(), status: cStatus.get(), al: $('wmAl').value.trim().toUpperCase(), fn: $('wmFn').value.trim(), fd: fd, partners: cPartner.get(),
                    hdr: like($('wmHdr').value), content: like($('wmContent').value), err: like($('wmErr').value), assoc: $('wmAssoc').value.trim(), mid: $('wmMid').value.trim(), sFrom: tms('wmSfD', 'wmSfT', '00:00:00'), sTo: tms('wmStD', 'wmStT', '23:59:59'),
                    cBy: cCby.get(), mBy: cMby.get(), mFrom: tms('wmMfD', 'wmMfT', '00:00:00'), mTo: tms('wmMtD', 'wmMtT', '23:59:59'), prio: cPrio.get() };
            }
            function ok(m, f) {
                if (f.cFrom != null && m.createdAt < f.cFrom) return false; if (f.cTo != null && m.createdAt > f.cTo) return false;
                if (f.types.length && !f.types.includes(m.type)) return false; if (f.status && m.status !== f.status) return false;
                if (f.al && m.al !== f.al) return false; if (f.fn && parseInt(m.num, 10) !== parseInt(f.fn, 10)) return false; if (f.fd != null && m.fday !== f.fd) return false;
                if (f.partners.length && !f.partners.includes(m.partner)) return false; if (f.hdr && !f.hdr.test(m.hdr)) return false; if (f.content && !f.content.test(m.content)) return false; if (f.err && !f.err.test(m.error || '')) return false;
                if (f.assoc && !String(m.assoc).includes(f.assoc)) return false; if (f.mid && !String(m.id).includes(f.mid)) return false;
                if (f.sFrom != null && (m.sendAt == null || m.sendAt < f.sFrom)) return false; if (f.sTo != null && (m.sendAt == null || m.sendAt > f.sTo)) return false;
                if (f.cBy && m.createdBy !== f.cBy) return false; if (f.mBy && m.modBy !== f.mBy) return false; if (f.mFrom != null && m.modAt < f.mFrom) return false; if (f.mTo != null && m.modAt > f.mTo) return false; if (f.prio && m.prio !== f.prio) return false;
                return true;
            }
            let matched = [], page = 1, selId = null, newId = null, delId = null;
            const per = () => +cPer.get() || 20;
            function pagerHtml(pages) {
                let h = '<button type="button" data-p="' + (page - 1) + '"' + (page <= 1 ? ' disabled' : '') + '><i class="fa-solid fa-chevron-left"></i></button>', last = 0;
                [...new Set([1, pages, page - 1, page, page + 1])].filter(p => p >= 1 && p <= pages).sort((a, b) => a - b).forEach(p => { if (p - last > 1) h += '<button type="button" disabled>\u2026</button>'; h += '<button type="button" data-p="' + p + '"' + (p === page ? ' class="on"' : '') + '>' + p + '</button>'; last = p; });
                return h + '<button type="button" data-p="' + (page + 1) + '"' + (page >= pages ? ' disabled' : '') + '><i class="fa-solid fa-chevron-right"></i></button>';
            }
            function update() {
                const f = read(); matched = msgs.filter(m => ok(m, f)).sort((a, b) => b.createdAt - a.createdAt);
                const pp = per(), pages = Math.max(1, Math.ceil(matched.length / pp)); if (page > pages) page = pages;
                const start = (page - 1) * pp, rows = matched.slice(start, start + pp);
                $('wmCount').textContent = matched.length; $('wmRange').textContent = matched.length ? '(showing ' + (start + 1) + '\u2013' + (start + rows.length) + ')' : '';
                $('wmPager').innerHTML = matched.length > pp ? pagerHtml(pages) : '';
                $('wmRows').innerHTML = rows.length ? rows.map(m => '<tr class="' + (m.id === selId ? 'sel ' : '') + (m.id === newId ? 'new' : '') + '" data-id="' + m.id + '"><td><span class="wm-id">#' + m.id + '</span></td><td><span class="wm-pill">' + m.type + '</span></td>' +
                    '<td class="l"><div class="wm-hdr">' + esc(m.hdr) + '</div><pre>' + esc(m.content) + '</pre>' + (m.error ? '<div class="wm-err"><i class="fa-solid fa-circle-info"></i><span>' + esc(m.error) + '</span></div>' : '') + '</td>' +
                    '<td class="wm-send">' + (m.sendAt ? fmtD(m.sendAt) + '<small>' + fmtT(m.sendAt) + '</small>' : '<span class="wm-imm">Immediately</span>') + '</td><td><span class="wm-badge ' + sCls[m.status] + '">' + m.status + '</span></td>' +
                    '<td><div class="wm-acts"><button type="button" class="wm-ib" data-a="edit" title="Edit this message"><i class="fa-solid fa-pen"></i></button><button type="button" class="wm-ib del" data-a="del" title="Delete"><i class="fa-regular fa-trash-can"></i></button></div></td></tr>').join('')
                    : '<tr><td colspan="6"><div class="wm-empty"><i class="fa-regular fa-envelope-open"></i>No messages match your search criteria.</div></td></tr>';
                $('wmExtract').disabled = !matched.length;
                const c = [], v = x => $(x).value.trim();
                if (cPartner.get().length) c.push('Partner: ' + cPartner.get().join(', ')); [['wmHdr', 'Header'], ['wmContent', 'Content'], ['wmErr', 'Error'], ['wmAssoc', 'GDS msg'], ['wmMid', 'Id']].forEach(x => { if (v(x[0])) c.push(x[1] + ': ' + v(x[0])); });
                if (v('wmSfD') || v('wmStD')) c.push('Sent between'); if (cCby.get()) c.push('Created by: ' + cCby.get()); if (cMby.get()) c.push('Modified by: ' + cMby.get()); if (v('wmMfD') || v('wmMtD')) c.push('Modified between'); if (cPrio.get()) c.push('Priority: ' + cPrio.get());
                $('wmCrit').innerHTML = c.map(t => '<span>' + esc(t) + '</span>').join('');
            }
            let tt; const toast = (t, err) => { const el = $('wmToast'); el.className = 'wm-toast show' + (err ? ' err' : ''); el.innerHTML = '<i class="fa-solid ' + (err ? 'fa-triangle-exclamation' : 'fa-circle-check') + '"></i>' + esc(t); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('show'), 2600); };
            let deb; $('wmCard').addEventListener('input', () => { clearTimeout(deb); deb = setTimeout(() => { page = 1; update(); }, 200); }); $('wmCard').addEventListener('change', () => { page = 1; update(); });
            $('wmToggle').addEventListener('click', () => { const c = $('wmCard').classList.toggle('collapsed'); $('wmToggle').firstElementChild.className = 'fa-solid ' + (c ? 'fa-eye' : 'fa-eye-slash'); });
            $('wmSearch').addEventListener('click', () => { page = 1; update(); }); $('wmReset').addEventListener('click', setDefaults);
            $('wmCard').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && !e.target.classList.contains('wm-csearch')) { page = 1; update(); } });
            document.addEventListener('click', e => { const b = e.target.closest('#wmPager button'); if (!b || b.disabled || !b.dataset.p) return; page = +b.dataset.p; update(); });
            $('wmExtract').addEventListener('click', () => {
                update(); if (!matched.length) { toast('Nothing to extract for these criteria', true); return; }
                const txt = 'MESSAGES - ' + fl.flight + ' - generated ' + fmtD(NOW) + ' ' + fmtT(NOW) + ' GMT - ' + matched.length + ' message(s)\n\n' + matched.map(m => '==== MESSAGE #' + m.id + ' | ' + m.type + ' | ' + m.status + ' | created ' + fmtD(m.createdAt) + ' ' + fmtT(m.createdAt) + ' GMT by ' + m.createdBy + (m.sendAt ? ' | send at ' + fmtD(m.sendAt) + ' ' + fmtT(m.sendAt) : '') + (m.error ? ' | ' + m.error : '') + ' ====\n' + textOf(m)).join('\n\n') + '\n';
                const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' })); a.download = 'messages_' + fl.flight + '.txt'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(a.href); toast(matched.length + ' message(s) extracted');
            });
            $('wmBack').addEventListener('click', () => { location.href = 'flight-lists.html?msgmenu=true&id=' + encodeURIComponent(id); });

            // ---------- editor: add / modify ----------
            function editorClear() {
                selId = null; $('wmId').value = ''; cEdType.set(''); $('wmEdHdr').value = ''; $('wmEdContent').value = ''; $('wmSendD').value = ''; $('wmSendT').value = ''; $('wmEdMsg').textContent = '';
                $('wmModify').disabled = true; $('wmEdTitle').textContent = 'New message'; $('wmEdMode').textContent = 'Add'; $('wmEdMode').className = 'wm-edmode'; cc(); update();
            }
            function editorLoad(m) {
                selId = m.id; $('wmId').value = m.id; cEdType.set(m.type); $('wmEdHdr').value = m.hdr; $('wmEdContent').value = m.content; $('wmEdMsg').textContent = '';
                $('wmSendD').value = m.sendAt ? iso(m.sendAt) : ''; $('wmSendT').value = m.sendAt ? fmtT(m.sendAt) : ''; $('wmModify').disabled = false;
                $('wmEdTitle').textContent = 'Modify message #' + m.id; $('wmEdMode').textContent = 'Modify'; $('wmEdMode').className = 'wm-edmode mod'; cc(); update();
                $('wmEditor').scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            function cc() { const n = $('wmEdContent').value.length; $('wmCc').textContent = n + ' character' + (n === 1 ? '' : 's'); }
            $('wmEdContent').addEventListener('input', cc);
            function collect() {
                const type = cEdType.get(), hdr = $('wmEdHdr').value.trim(), content = $('wmEdContent').value.replace(/\s+$/, '');
                const msg = !type ? 'Select a message type.' : !hdr ? 'The message header is required.' : !content ? 'The message content is required.' : '';
                let sendAt = null; if ($('wmSendD').value) { sendAt = tms('wmSendD', 'wmSendT', '00:00:00'); if (sendAt == null) return { err: 'The send date is not valid.' }; }
                return msg ? { err: msg } : { type: type, hdr: hdr, content: content, sendAt: sendAt };
            }
            function bad(m) { $('wmEdMsg').innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i>' + esc(m); $('wmEdMsg').classList.add('show'); toast(m, true); }
            $('wmEditor').addEventListener('input', () => $('wmEdMsg').classList.remove('show'));
            $('wmAdd').addEventListener('click', () => {
                const d = collect(); if (d.err) { bad(d.err); return; }
                const nid = Math.max.apply(null, msgs.map(m => m.id).concat(st.deleted, [189500000])) + 1 + ri(5), fm = /^([A-Z0-9]{2})(\d+)$/.exec(fl.flight) || [0, mine.al, mine.num];
                const m = { id: nid, type: d.type, hdr: d.hdr, content: d.content, al: mine.al, num: mine.num, flight: fl.flight, fday: fDay, partner: '1S', partnerName: 'Sabre 1S', status: 'Not Sent', error: d.sendAt && d.sendAt > NOW ? 'Scheduled - will be sent at the chosen time' : 'Queued - waiting for the next transmission window', prio: 'Low', createdBy: ME, createdAt: Date.now(), sendAt: d.sendAt, modBy: ME, modAt: Date.now(), assoc: 7000000 + ri(2999999) };
                st.added.push(m); save(); rebuild(); newId = nid; page = 1; editorClear(); setTimeout(() => { newId = null; }, 2500); toast('Message #' + nid + ' added to the outbox');
            });
            $('wmModify').addEventListener('click', () => {
                if (selId == null) return; const d = collect(); if (d.err) { bad(d.err); return; }
                const o = { type: d.type, hdr: d.hdr, content: d.content, sendAt: d.sendAt, modBy: ME, modAt: Date.now() }, ex = msgs.find(m => m.id === selId);
                if (ex && ex.status !== 'Sent') { o.status = 'Not Sent'; o.error = d.sendAt && d.sendAt > NOW ? 'Scheduled - will be sent at the chosen time' : 'Queued - waiting for the next transmission window'; o.prio = 'Low'; }
                const added = st.added.find(m => m.id === selId); if (added) Object.assign(added, o); else st.over[selId] = Object.assign(st.over[selId] || {}, o);
                save(); rebuild(); const id0 = selId; newId = id0; editorClear(); setTimeout(() => { newId = null; }, 2500); toast('Message #' + id0 + ' modified');
            });
            $('wmClear').addEventListener('click', editorClear);
            $('wmRows').addEventListener('click', e => {
                const tr = e.target.closest('tr[data-id]'); if (!tr) return; const m = msgs.find(x => String(x.id) === tr.dataset.id); if (!m) return;
                const b = e.target.closest('[data-a]');
                if (b && b.dataset.a === 'del') { delId = m.id; $('wmDlgTxt').textContent = 'Delete message #' + m.id + ' (' + m.type + ')? This cannot be undone.'; $('wmModal').classList.add('show'); } else editorLoad(m);
            });
            $('wmCancel').addEventListener('click', () => $('wmModal').classList.remove('show')); $('wmModal').addEventListener('click', e => { if (e.target === $('wmModal')) $('wmModal').classList.remove('show'); });
            $('wmOk').addEventListener('click', () => { st.added = st.added.filter(m => m.id !== delId); if (!raw.some(m => m.id === delId)) { /* user-created: removed above */ } else st.deleted.push(delId); save(); rebuild(); $('wmModal').classList.remove('show'); if (selId === delId) editorClear(); else update(); toast('Message #' + delId + ' deleted'); });
            // ---------- "Mark the messages in the outbox as sent to GDS" page ----------
            function initMark() {
                $('mkView').style.display = 'block'; document.title = 'Mark outbox as sent | US-Bangla Inventory';
                $('mkFlight').innerHTML = '<b class="fn">' + esc(fl.flight) + '</b><span><b>' + esc(fl.day) + '</b></span><span>Route <b>' + esc(fl.route) + '</b></span><span>Departure <b>' + esc(fl.time) + '</b></span>';
                const pend = () => msgs.filter(m => m.status === 'Not Sent');
                let tk; const mkToast = t => { const el = $('mkToast'); el.innerHTML = '<i class="fa-solid fa-circle-check"></i>' + esc(t); el.classList.add('show'); clearTimeout(tk); tk = setTimeout(() => el.classList.remove('show'), 2600); };
                function draw() {
                    const p = pend(), sch = p.filter(m => m.sendAt && m.sendAt > Date.now()).length;
                    $('mkCount').textContent = p.length; $('mkSched').textContent = sch;
                    $('mkList').innerHTML = p.length ? p.slice(0, 6).map(m => '<div class="mk-it"><span class="mk-pill">' + m.type + '</span><b>#' + m.id + '</b><span class="mk-h">' + esc(m.hdr) + '</span><small>' + (m.sendAt ? fmtD(m.sendAt) + ' ' + fmtT(m.sendAt) : 'Immediately') + '</small></div>').join('') + (p.length > 6 ? '<div class="mk-more">+ ' + (p.length - 6) + ' more waiting</div>' : '')
                        : '<div class="mk-none"><i class="fa-regular fa-circle-check"></i>The outbox is empty &mdash; nothing waiting to be sent</div>';
                    $('mkSend').disabled = !p.length;
                }
                $('mkTest').addEventListener('change', () => { const t = $('mkTest').checked; $('mkWarn').classList.toggle('show', !t); $('mkHint').textContent = t ? 'Messages go to the GDS test addresses only — no live partner receives them' : 'Messages go to the live GDS addresses'; });
                $('mkSend').addEventListener('click', () => {
                    const n = pend().length; if (!n) return;
                    $('mkDlgTxt').innerHTML = 'Mark <b>' + n + '</b> message' + (n === 1 ? '' : 's') + ' in the outbox as sent to the GDS, using the <b>' + ($('mkTest').checked ? 'test' : 'live') + ' addresses</b>?' + ($('mkTest').checked ? '' : '<br><span style="color:#b4411a;font-weight:700">Live addresses are selected.</span>');
                    $('mkModal').classList.add('show');
                });
                $('mkCancel').addEventListener('click', () => $('mkModal').classList.remove('show'));
                $('mkModal').addEventListener('click', e => { if (e.target === $('mkModal')) $('mkModal').classList.remove('show'); });
                $('mkOk').addEventListener('click', () => {
                    const b = $('mkOk'), list = pend(), test = $('mkTest').checked; b.disabled = true; b.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Sending...';
                    setTimeout(() => {
                        const now = Date.now();
                        list.forEach(m => { const o = { status: 'Sent', error: '', prio: 'None', sendAt: now, modBy: ME, modAt: now }, added = st.added.find(x => x.id === m.id); if (added) Object.assign(added, o); else st.over[m.id] = Object.assign(st.over[m.id] || {}, o); });
                        save(); rebuild(); draw(); b.disabled = false; b.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Send'; $('mkModal').classList.remove('show');
                        $('mkResTxt').textContent = list.length + ' message' + (list.length === 1 ? '' : 's') + ' marked as sent to the GDS (' + (test ? 'test' : 'live') + ' addresses).';
                        $('mkRes').classList.add('show'); $('mkView').scrollTop = 0; mkToast('Outbox cleared');
                    }, 1000);
                });
                $('mkResLink').addEventListener('click', () => { location.href = 'flight-lists.html?writemsg=true&id=' + encodeURIComponent(id); });
                $('mkBack').addEventListener('click', () => { location.href = 'flight-lists.html?msgmenu=true&id=' + encodeURIComponent(id); });
                draw();
            }
            setDefaults(); cc();
            if (isMark) initMark();
        })();
}

/* ===== view: edit-flight-list ===== */
if (window.__PAGE_VIEW === 'edit-flight-list') {
                        // Display comment on: start with a few random channels switched on (at least one, at most three)
                        (function () {
                            var boxes = Array.prototype.slice.call(document.querySelectorAll('#displayCommentChips input'));
                            if (!boxes.length || boxes.some(function (b) { return b.checked; })) return;
                            var n = 1 + Math.floor(Math.random() * 3);
                            boxes.sort(function () { return Math.random() - .5; }).slice(0, n).forEach(function (b) { b.checked = true; });
                        })();
    ;

                    (function () {
                        function upd(id) { var t = document.getElementById(id), c = document.querySelector('[data-gds-count="' + id + '"]'); if (!t || !c) return; c.textContent = t.value.length + ' / 250'; c.classList.toggle('near', t.value.length >= 225); }
                        ['gdsPublicationComment', 'gdsBookingComment'].forEach(function (id) {
                            var t = document.getElementById(id); if (!t) return;
                            t.addEventListener('input', function () { upd(id); });
                            upd(id); window.addEventListener('load', function () { upd(id); setTimeout(function () { upd(id); }, 600); });
                        });
                    })();
    ;

        (function () {
            // ----- page chrome: sidebar, submenu, admin -----
            const sidebar = document.getElementById('sidebar'), sidebarToggle = document.getElementById('sidebarToggle');
            sidebarToggle.addEventListener('click', function (e) {
                e.preventDefault(); sidebar.classList.toggle('collapsed');
                const icon = e.currentTarget.querySelector('i');
                icon.className = sidebar.classList.contains('collapsed') ? icon.className.replace('fa-chevron-left', 'fa-chevron-right') : icon.className.replace('fa-chevron-right', 'fa-chevron-left');
                localStorage.setItem('sidebarCollapsed', sidebar.classList.contains('collapsed'));
            });
            if (localStorage.getItem('sidebarCollapsed') === 'true') { sidebar.classList.add('collapsed'); sidebarToggle.querySelector('i').classList.replace('fa-chevron-left', 'fa-chevron-right'); }
            const trig = document.getElementById('ancillaryTrigger'), exp = document.getElementById('expandIconBtn'), items = document.getElementById('ancillarySubmenuItems');
            if (trig && exp && items) exp.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); const x = trig.getAttribute('aria-expanded') === 'true'; trig.setAttribute('aria-expanded', !x); items.classList.toggle('expanded', !x); });
            document.getElementById('adminButton')?.addEventListener('click', () => { location.href = '../PSS Admin Module/homepage.html'; });
            document.body.classList.add('add-view-open');

            // ----- the flight being edited (set by the Flight List's Edit button) -----
            const DAYCODE = { Mon: 'Mo', Tue: 'Tu', Wed: 'We', Thu: 'Th', Fri: 'Fr', Sat: 'Sa', Sun: 'Su' }, MON = { JAN: '01', FEB: '02', MAR: '03', APR: '04', MAY: '05', JUN: '06', JUL: '07', AUG: '08', SEP: '09', OCT: '10', NOV: '11', DEC: '12' };
            const INTL = ['CCU', 'MAA', 'DEL', 'KTM', 'KUL', 'SIN', 'BKK', 'DXB', 'MCT', 'JED'];
            // Weekly pattern per flight: domestic 4-5 days, international 2-3 days; always includes the flight's own weekday.
            // (Same helper lives in flight-lists.html so the Edit Offers page shows the same days.)
            function opDaysFor(flightNo, route, date) {
                const W = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'], d0 = Math.max(0, W.indexOf(DAYCODE[String((date || '').split(' ')[0]).trim().split(' ')[0]] || 'Mo'));
                let s = 2166136261; String(flightNo + '|' + route + '|' + date).split('').forEach(c => { s = Math.imul(s ^ c.charCodeAt(0), 16777619) >>> 0; });
                const rnd = () => { s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6D2B79F5) >>> 0; return ((s ^ (s >>> 14)) >>> 0) / 4294967296; };
                const intl = String(route || '').split('→').some(a => INTL.includes(a.trim()));
                const n = (intl ? 2 : 4) + Math.floor(rnd() * 2), others = [0, 1, 2, 3, 4, 5, 6].filter(i => i !== d0);
                for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [others[i], others[j]] = [others[j], others[i]]; }
                const picked = [d0, ...others.slice(0, n - 1)].sort((a, b) => a - b).map(i => W[i]);
                return picked;
            }
            let cur = {}, list = [];
            try { cur = JSON.parse(localStorage.getItem('currentEditFlight') || '{}'); } catch (e) {}
            try { list = JSON.parse(localStorage.getItem('flightData') || '[]'); } catch (e) {}
            if (!cur.flightNumber && list[0]) cur = { flightNumber: list[0].flight, route: list[0].route, time: list[0].time, date: list[0].day, aircraftModel: list[0].aircraftModel, aircraftReg: list[0].aircraftReg };
            const rec = list.find(f => f.flight === cur.flightNumber && f.route === cur.route && f.day === cur.date) || null;
            const dayStr = (cur.date || '').split(' ')[1] || '';
            const iso = dayStr ? dayStr.slice(0, 2) + '-' + (MON[dayStr.slice(2, 5).toUpperCase()] || '01') + '-20' + dayStr.slice(5, 7) : '';
            window.__flightLabel = (cur.flightNumber || '') + ' (' + (cur.date || '') + ' ' + ((cur.time || '').split('→')[0] || '').trim() + ')';
            sessionStorage.setItem('editFlightIndex', '0');
            sessionStorage.setItem('editFlightData', JSON.stringify({
                flightNumber: cur.flightNumber, route: cur.route, time: cur.time, aircraftName: cur.aircraftModel, aircraftReg: cur.aircraftReg,
                operatingDays: opDaysFor(cur.flightNumber, cur.route, cur.date || ''), startDate: iso, endDate: iso,
                flightStatus: 'active', salesStatus: rec ? (rec.salesOpen ? 'open' : 'close') : 'open', webCheckinStatus: 'on', displayCommentOn: []
            }));

            // ----- save: write the changes into this flight's Flight List record -----
            const fmtDur = m => (m >= 60 ? Math.floor(m / 60) + 'h' : '') + (m % 60 ? (m >= 60 ? ' ' : '') + (m % 60) + 'm' : '');
            window.__flightListSave = function (s) {
                let all = []; try { all = JSON.parse(localStorage.getItem('flightData') || '[]'); } catch (e) { return; }
                const r = all.find(f => f.flight === cur.flightNumber && f.route === cur.route && f.day === cur.date); if (!r) return;
                const sel = document.getElementById('aircraftType'), opt = sel && sel.options[sel.selectedIndex];
                const parts = String(s.route).split('→').map(x => x.trim());
                r.flight = s.flightNumber; r.route = s.route; r.time = s.time; r.departure = parts[0]; r.arrival = parts[1] || '';
                r.international = parts.some(a => INTL.includes(a));
                const t = (s.time.match(/(\d{1,2}):(\d{2})[^\d]+(\d{1,2}):(\d{2})/) || []);
                if (t.length) { let d = (+t[3] * 60 + +t[4]) - (+t[1] * 60 + +t[2]); if (d < 0) d += 1440; r.duration = fmtDur(d); }
                r.aircraftModel = s.aircraftName; r.aircraftReg = s.aircraftReg;
                if (opt && opt.dataset.seats) r.capacity = parseInt(opt.dataset.seats, 10);
                r.salesOpen = s.salesStatus === 'open';
                const used = (r.booked + r.ticketed + r.notTicketed) - r.voided;
                r.available = Math.max(0, r.capacity - used); r.loadFactorValue = Math.min(100, Math.round(used / r.capacity * 100)); r.loadFactor = r.loadFactorValue + '%';
                localStorage.setItem('flightData', JSON.stringify(all));   // the open Flight List tab picks this up
            };
            window.closeAddScheduleView = function () { window.close(); setTimeout(function () { location.href = 'flight-lists.html'; }, 150); };
        })();
    ;

    window.__mountAddSchedule = function(__addSearch) {
                // ---------- Existing Setup (Sidebar, Status, etc.) ----------
                const backBtn = document.getElementById('backBtn');
                const prevStepBtn = document.getElementById('prevStep');
                const nextStepBtn = document.getElementById('nextStep');
                const steps = document.querySelectorAll('.form-step');
                const stepCircles = document.querySelectorAll('.step-circle');
                const stepLabels = document.querySelectorAll('.step-label');
                const progressSteps = document.querySelectorAll('.progress-step');
                let currentStep = 1;
                const totalSteps = 5;
                const selectAllDaysBtn = document.getElementById('selectAllDays');
                const deselectAllDaysBtn = document.getElementById('deselectAllDays');
                const dayButtons = document.querySelectorAll('.day-btn:not(#selectAllDays):not(#deselectAllDays)');
                let selectedDays = [];

                const flightStatusCheckboxes = document.querySelectorAll('input[name="flightStatus"]');
                const salesStatusCheckboxes = document.querySelectorAll('input[name="salesStatus"]');
                const webCheckinStatusCheckboxes = document.querySelectorAll('input[name="webCheckinStatus"]');

                // Constants for storage
                const FLIGHT_DATA_STORAGE_KEY = 'flight_schedules_data';

                // Check if we're in edit mode
                const urlParams = new URLSearchParams(__addSearch);
                const isEditMode = urlParams.get('edit') === 'true';
                let editIndex = null;
                let editData = null;

                if (isEditMode) {
                    editIndex = sessionStorage.getItem('editFlightIndex');
                    editData = JSON.parse(sessionStorage.getItem('editFlightData') || 'null');
                    document.getElementById('formTitleText').textContent = 'Edit Flight: ' + (window.__flightLabel || '');
                } else {
                    document.getElementById('formTitleText').textContent = 'Configure Flight Schedule';
                }

                // BACK BUTTON: closes the tab and returns to the previous page (Flight Schedules)
                backBtn.addEventListener('click', function() {
                    // Navigate back to the Flight Schedules page - this effectively closes current tab/returns to previous page
                    window.closeAddScheduleView();
                });

                // Navigation
                nextStepBtn.addEventListener('click', function() {
                    if (currentStep < totalSteps) { 
                        currentStep++; 
                        updateStepDisplay(); 
                    } else {
                        // On step 5, save the schedule
                        saveFlightSchedule();
                    }
                });
                prevStepBtn.addEventListener('click', function() { if (currentStep > 1) { currentStep--; updateStepDisplay(); } });

                // Day buttons logic with Select All / Deselect All
                function updateSelectAllButton() {
                    if (selectedDays.length === dayButtons.length) {
                        selectAllDaysBtn.style.display = 'none';
                        deselectAllDaysBtn.style.display = 'inline-block';
                    } else {
                        selectAllDaysBtn.style.display = 'inline-block';
                        deselectAllDaysBtn.style.display = 'none';
                    }
                    document.getElementById('operatingDays').value = JSON.stringify(selectedDays);
                }

                dayButtons.forEach(button => {
                    button.addEventListener('click', function() {
                        const day = this.getAttribute('data-day');
                        if (this.classList.contains('active')) {
                            this.classList.remove('active');
                            selectedDays = selectedDays.filter(d => d !== day);
                        } else {
                            this.classList.add('active');
                            selectedDays.push(day);
                        }
                        updateSelectAllButton();
                    });
                });

                selectAllDaysBtn.addEventListener('click', function() {
                    dayButtons.forEach(btn => { btn.classList.add('active'); const day = btn.getAttribute('data-day'); if (!selectedDays.includes(day)) selectedDays.push(day); });
                    updateSelectAllButton();
                });

                deselectAllDaysBtn.addEventListener('click', function() {
                    dayButtons.forEach(btn => btn.classList.remove('active'));
                    selectedDays = [];
                    updateSelectAllButton();
                });

                // Status checkbox setup
                function setupStatusCheckboxes() {
                    flightStatusCheckboxes.forEach(cb => cb.addEventListener('change', function() {
                        if (this.checked) flightStatusCheckboxes.forEach(c => { if (c !== this) c.checked = false; });
                        else if (!Array.from(flightStatusCheckboxes).some(c => c.checked)) this.checked = true;
                    }));
                    salesStatusCheckboxes.forEach(cb => cb.addEventListener('change', function() {
                        if (this.checked) salesStatusCheckboxes.forEach(c => { if (c !== this) c.checked = false; });
                        else if (!Array.from(salesStatusCheckboxes).some(c => c.checked)) this.checked = true;
                    }));
                    webCheckinStatusCheckboxes.forEach(cb => cb.addEventListener('change', function() {
                        if (this.checked) webCheckinStatusCheckboxes.forEach(c => { if (c !== this) c.checked = false; });
                        else if (!Array.from(webCheckinStatusCheckboxes).some(c => c.checked)) this.checked = true;
                    }));
                }
                setupStatusCheckboxes();

                // Step circle click
                progressSteps.forEach(step => step.addEventListener('click', function() {
                    const stepNum = parseInt(this.getAttribute('data-step'));
                    if (stepNum !== currentStep) { currentStep = stepNum; updateStepDisplay(); }
                }));

                function updateStepDisplay() {
                    steps.forEach(step => step.classList.remove('active'));
                    document.getElementById(`step${currentStep}`).classList.add('active');
                    stepCircles.forEach((circle, index) => {
                        circle.classList.remove('active', 'completed');
                        if (index + 1 === currentStep) { circle.classList.add('active'); stepLabels[index].classList.add('active'); }
                        else if (index + 1 < currentStep) circle.classList.add('completed');
                    });
                    prevStepBtn.disabled = currentStep === 1;
                    if (currentStep === totalSteps) {
                        nextStepBtn.innerHTML = 'Save Changes <i class="fa-solid fa-check"></i>';
                    } else {
                        nextStepBtn.innerHTML = 'Next <i class="fa-solid fa-arrow-right"></i>';
                    }
                }

                function initForm() {
                    // Show From/To dates as dd/mm/yyyy (the underlying value stays yyyy-mm-dd)
                    if (window.flatpickr) {
                        ['startDate', 'endDate'].forEach(id => flatpickr('#' + id, { dateFormat: 'Y-m-d', altInput: true, altFormat: 'd/m/Y', altInputClass: 'form-control', allowInput: false, static: true }));
                    }
                    const setDateField = (id, iso) => { const el = document.getElementById(id); if (el._flatpickr) el._flatpickr.setDate(iso, true); else el.value = iso; };
                    const today = new Date(); 
                    const nextMonth = new Date(); 
                    nextMonth.setMonth(nextMonth.getMonth() + 1);
                
                    const formatDate = (date) => {
                        const year = date.getFullYear();
                        const month = String(date.getMonth() + 1).padStart(2, '0');
                        const day = String(date.getDate()).padStart(2, '0');
                        return `${year}-${month}-${day}`;
                    };

                    if (isEditMode && editData) {
                        const airlineCode = editData.flightNumber.substring(0, 2);
                        const flightNum = editData.flightNumber.substring(2);
                        document.getElementById('airlineCode').value = airlineCode;
                        document.getElementById('flightNumber').value = flightNum;
                    
                        const aircraftSelect = document.getElementById('aircraftType');
                        const normAc = s => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '').replace('dhc8', 'dash8');
                        let acIdx = -1;
                        for (let i = 1; i < aircraftSelect.options.length && acIdx < 0; i++) { if (editData.aircraftReg && aircraftSelect.options[i].text.includes(editData.aircraftReg)) acIdx = i; }
                        for (let i = 1; i < aircraftSelect.options.length && acIdx < 0; i++) { if (normAc(aircraftSelect.options[i].text).includes(normAc(editData.aircraftName))) acIdx = i; }
                        if (acIdx > 0) aircraftSelect.selectedIndex = acIdx;
                    
                        const parseDate = (dateStr) => {
                            if (!dateStr) return '';
                            const parts = dateStr.split('-');
                            if (parts.length === 3) {
                                return `${parts[2]}-${parts[1]}-${parts[0]}`;
                            }
                            return '';
                        };
                    
                        setDateField('startDate', parseDate(editData.startDate));
                        setDateField('endDate', parseDate(editData.endDate));
                    
                        selectedDays = [...editData.operatingDays];
                        dayButtons.forEach(btn => {
                            const day = btn.getAttribute('data-day');
                            if (selectedDays.includes(day)) {
                                btn.classList.add('active');
                            } else {
                                btn.classList.remove('active');
                            }
                        });
                        updateSelectAllButton();
                    
                        document.querySelector('#flightActive').checked = editData.flightStatus === 'active';
                        document.querySelector('#flightInactive').checked = editData.flightStatus === 'inactive';
                        document.querySelector('#salesOpen').checked = editData.salesStatus === 'open';
                        document.querySelector('#salesClose').checked = editData.salesStatus === 'close';
                        document.querySelector('#webCheckinOn').checked = editData.webCheckinStatus === 'on';
                        document.querySelector('#webCheckinOff').checked = editData.webCheckinStatus === 'off';
                        document.getElementById('gdsNotice').style.display = editData.publishStatus === 'published' ? 'inline-flex' : 'none';
                        (editData.displayCommentOn || []).forEach(v => { const c = document.querySelector('#displayCommentChips input[value="' + v + '"]'); if (c) c.checked = true; });
                    }   // Add form: dates start empty
                
                    document.getElementById('airlineCode').addEventListener('input', function() { this.value = this.value.toUpperCase().slice(0,2); });
                    document.getElementById('flightNumber').addEventListener('input', function() { this.value = this.value.replace(/[^0-9]/g, '').slice(0,4); });
                
                    if (!isEditMode) {
                        dayButtons.forEach(btn => btn.classList.remove('active'));
                        selectedDays = [];
                        updateSelectAllButton();
                    }
                }
                initForm();

                function saveFlightSchedule() {
                    const airlineCode = document.getElementById('airlineCode').value;
                    const flightNum = document.getElementById('flightNumber').value;
                    if (!airlineCode || !flightNum) {
                        showError('Flight number is required');
                        return;
                    }
                
                    const flightNumber = airlineCode + flightNum;
                
                    const aircraftSelect = document.getElementById('aircraftType');
                    if (!aircraftSelect.value) {
                        showError('Aircraft type is required');
                        return;
                    }
                
                    const startDate = document.getElementById('startDate').value;
                    const endDate = document.getElementById('endDate').value;
                    if (!startDate || !endDate) {
                        showError('Validity period dates are required');
                        return;
                    }
                
                    if (selectedDays.length === 0) {
                        showError('At least one operating day must be selected');
                        return;
                    }
                
                    let route = 'DAC → CXB';
                    const firstLegDep = document.querySelector('.dep-select');
                    const firstLegArr = document.querySelector('.arr-select');
                    if (firstLegDep && firstLegDep.value && firstLegArr && firstLegArr.value) {
                        route = `${firstLegDep.value} → ${firstLegArr.value}`;
                    }
                
                    let time = '07:00 → 07:55 LT';
                    const depTime = document.querySelector('.dep-time');
                    const arrTime = document.querySelector('.arr-time');
                    if (depTime && depTime.value && arrTime && arrTime.value) {
                        time = `${depTime.value} → ${arrTime.value} LT`;
                    }
                
                    const aircraftFull = aircraftSelect.value;
                    const aircraftParts = aircraftFull.split(' ');
                    const aircraftName = aircraftParts.slice(0, -1).join(' ');
                    const aircraftReg = aircraftParts[aircraftParts.length - 1] || 'S2-XXX';
                
                    let flightStatus = 'inactive';
                    flightStatusCheckboxes.forEach(cb => { if (cb.checked) flightStatus = cb.value; });
                
                    let salesStatus = 'close';
                    salesStatusCheckboxes.forEach(cb => { if (cb.checked) salesStatus = cb.value; });
                
                    let webCheckinStatus = 'off';
                    webCheckinStatusCheckboxes.forEach(cb => { if (cb.checked) webCheckinStatus = cb.value; });
                
                    const formatDateForStorage = (dateStr) => {
                        if (!dateStr) return '';
                        const parts = dateStr.split('-');
                        return `${parts[2]}-${parts[1]}-${parts[0]}`;
                    };
                
                    const newSchedule = {
                        flightNumber: flightNumber,
                        route: route,
                        time: time,
                        aircraftName: aircraftName,
                        aircraftReg: aircraftReg,
                        operatingDays: selectedDays,
                        startDate: formatDateForStorage(startDate),
                        endDate: formatDateForStorage(endDate),
                        flightStatus: flightStatus,
                        salesStatus: salesStatus,
                        webCheckinStatus: webCheckinStatus,
                        displayCommentOn: Array.from(document.querySelectorAll('#displayCommentChips input:checked')).map(el => el.value)
                    };
                
                    window.__flightListSave(newSchedule);
                
                    document.getElementById('successAlert').style.display = 'flex';
                    setTimeout(() => {
                        document.getElementById('successAlert').style.display = 'none';
                        sessionStorage.removeItem('editFlightIndex');
                        sessionStorage.removeItem('editFlightData');
                        window.closeAddScheduleView(true);
                    }, 1500);
                }

                function showError(message) {
                    document.getElementById('errorMessage').textContent = message;
                    document.getElementById('errorAlert').style.display = 'flex';
                    setTimeout(() => {
                        document.getElementById('errorAlert').style.display = 'none';
                    }, 3000);
                }

                // Airport dropdown options - airports served by USS-Bangla Airlines
                const airportList = [
                    "BKK - Bangkok", "BZL - Barishal", "CGP - Chattogram", "MAA - Chennai", "CXB - Cox's Bazar",
                    "DEL - Delhi, Indira Gandhi Intl", "DAC - Dhaka", "DXB - Dubai Intl", "JSR - Jashore",
                    "JED - Jeddah, King Abdulaziz Intl", "KTM - Kathmandu", "CCU - Kolkata", "KUL - Kuala Lumpur",
                    "MCT - Muscat", "RJH - Rajshahi", "SPD - Saidpur", "SIN - Singapore", "ZYL - Sylhet"
                ];

                // ============================================================
                // CITY PAIR LEGS — persistent, dynamic, with departure/arrival saving
                // ============================================================
                const container = document.getElementById('cityPairLegsContainer');
                const addBtn = document.getElementById('addCityPairBtn');

                // legData stores { legNumber, dep, arr, depTime, arrTime, depTerm, arrTerm, checkinMin, boardingMin, checkinComment }
                let legData = [];

                function getAirportOptions(selectedCode) {
                    let html = '<option value="">Select Airport</option>';
                    airportList.forEach(airport => {
                        const code = airport.split(' - ')[0];
                        html += `<option value="${code}" ${code === selectedCode ? 'selected' : ''}>${airport}</option>`;
                    });
                    return html;
                }

                function createLegElement(legObj, isFirst) {
                    const legDiv = document.createElement('div');
                    legDiv.className = 'leg-item';
                    legDiv.setAttribute('data-leg', legObj.legNumber);

                    const deleteBtn = isFirst ? '' : `<button type="button" class="delete-leg-btn action-icon-btn delete" title="Remove this leg"><i class="fa-solid fa-trash"></i></button>`;

                    legDiv.innerHTML = `
                        <div class="leg-header">
                            <h3 class="step-subtitle">
                                City Pair Information &mdash; Leg ${legObj.legNumber}
                                ${legObj.dep && legObj.arr ? `<span class="leg-saved-badge"><i class="fa-solid fa-circle-check"></i> ${legObj.dep} → ${legObj.arr}</span>` : ''}
                            </h3>
                            <div class="leg-actions">
                                <button type="button" class="edit-leg-btn action-icon-btn edit" title="Edit"><i class="fa-solid fa-pen"></i></button>
                                <button type="button" class="save-leg-btn action-icon-btn save" title="Save" style="display:none;"><i class="fa-solid fa-check"></i></button>
                                ${deleteBtn}
                            </div>
                        </div>
                        <table class="config-table leg-table">
                            <thead>
                                <tr>
                                    <th>Departure *</th><th>Arrival *</th>
                                    <th>Dep. Time *</th><th>Arr. Time *</th>
                                    <th>Dep. Term.</th><th>Arr. Term.</th>
                                    <th>Check-in (Mins)</th><th>Boarding (Mins)</th><th>Check-in Comment</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td><select class="form-control dep-select" disabled>${getAirportOptions(legObj.dep || '')}</select></td>
                                    <td><select class="form-control arr-select" disabled>${getAirportOptions(legObj.arr || '')}</select></td>
                                    <td><input type="time" class="form-control dep-time" value="${legObj.depTime || ''}" disabled></td>
                                    <td><input type="time" class="form-control arr-time" value="${legObj.arrTime || ''}" disabled></td>
                                    <td><input type="text" class="form-control dep-term" value="${legObj.depTerm || ''}" disabled></td>
                                    <td><input type="text" class="form-control arr-term" value="${legObj.arrTerm || ''}" disabled></td>
                                    <td><input type="text" class="form-control checkin-min" placeholder="Start - End" value="${legObj.checkinMin || ''}" disabled></td>
                                    <td><input type="text" class="form-control boarding-min" placeholder="Start - End" value="${legObj.boardingMin || ''}" disabled></td>
                                    <td><input type="text" class="form-control checkin-comment" placeholder="Comment" value="${legObj.checkinComment || ''}" disabled></td>
                                </tr>
                            </tbody>
                        </table>
                    `;

                    container.appendChild(legDiv);
                    wireLegEvents(legDiv, isFirst);
                }

                function wireLegEvents(legDiv, isFirst) {
                    const editBtn = legDiv.querySelector('.edit-leg-btn');
                    const saveBtn = legDiv.querySelector('.save-leg-btn');
                    const deleteBtn = legDiv.querySelector('.delete-leg-btn');

                    editBtn.addEventListener('click', () => {
                        legDiv.querySelectorAll('select, input').forEach(el => el.disabled = false);
                        editBtn.style.display = 'none';
                        saveBtn.style.display = 'inline-block';
                    });

                    saveBtn.addEventListener('click', () => {
                        legDiv.querySelectorAll('select, input').forEach(el => el.disabled = true);
                        saveBtn.style.display = 'none';
                        editBtn.style.display = 'inline-block';

                        const legNum = parseInt(legDiv.getAttribute('data-leg'));
                        const dep = legDiv.querySelector('.dep-select').value;
                        const arr = legDiv.querySelector('.arr-select').value;

                        // Update legData
                        const idx = legData.findIndex(l => l.legNumber === legNum);
                        const updated = {
                            legNumber: legNum,
                            dep: dep,
                            arr: arr,
                            depTime: legDiv.querySelector('.dep-time').value,
                            arrTime: legDiv.querySelector('.arr-time').value,
                            depTerm: legDiv.querySelector('.dep-term').value,
                            arrTerm: legDiv.querySelector('.arr-term').value,
                            checkinMin: legDiv.querySelector('.checkin-min').value,
                            boardingMin: legDiv.querySelector('.boarding-min').value,
                            checkinComment: legDiv.querySelector('.checkin-comment').value,
                        };
                        if (idx !== -1) legData[idx] = updated;
                        else legData.push(updated);

                        saveLegsToStorage();

                        // Update saved badge in header
                        const header = legDiv.querySelector('.step-subtitle');
                        const existingBadge = header.querySelector('.leg-saved-badge');
                        if (dep && arr) {
                            const badgeHtml = `<span class="leg-saved-badge"><i class="fa-solid fa-circle-check"></i> ${dep} → ${arr}</span>`;
                            if (existingBadge) existingBadge.outerHTML = badgeHtml;
                            else header.insertAdjacentHTML('beforeend', badgeHtml);
                        } else if (existingBadge) {
                            existingBadge.remove();
                        }

                        // Refresh offer setup on step 5
                        renderOfferSetup();
                    });

                    if (!isFirst && deleteBtn) {
                        deleteBtn.addEventListener('click', () => {
                            const legNum = parseInt(legDiv.getAttribute('data-leg'));
                            legData = legData.filter(l => l.legNumber !== legNum);
                            legDiv.remove();
                            saveLegsToStorage();
                            renderOfferSetup();
                        });
                    }
                }

                function saveLegsToStorage() {
                    localStorage.setItem('cityPairLegsData', JSON.stringify(legData));
                }

                function loadLegs() {
                    const saved = localStorage.getItem('cityPairLegsData');
                    if (!isEditMode) { localStorage.removeItem('cityPairLegsData'); }   // Add form always starts blank
                    if (isEditMode && editData && editData.route) {
                        // Edit: city pair comes from the selected schedule (e.g. "DAC → CXB", "07:00 → 08:45 LT")
                        const codes = editData.route.split('→').map(s => s.trim()).filter(Boolean);
                        const times = (editData.time || '').replace('LT', '').split('→').map(s => s.trim());
                        legData = [];
                        for (let i = 0; i + 1 < codes.length; i++) {
                            legData.push({ legNumber: i + 1, dep: codes[i], arr: codes[i + 1],
                                depTime: codes.length === 2 ? (times[0] || '') : '', arrTime: codes.length === 2 ? (times[1] || '') : '',
                                depTerm: '', arrTerm: '', checkinMin: '', boardingMin: '', checkinComment: '' });
                        }
                    } else if (saved && isEditMode) {
                        try { legData = JSON.parse(saved); } catch(e) { legData = []; }
                    }
                    container.innerHTML = '';
                    if (legData.length === 0) {
                        legData = [{ legNumber: 1, dep: '', arr: '', depTime: '', arrTime: '', depTerm: '', arrTerm: '', checkinMin: '', boardingMin: '', checkinComment: '' }];
                    }
                    legData.forEach((leg, i) => createLegElement(leg, i === 0));
                }

                addBtn.addEventListener('click', function() {
                    const nextNum = legData.length > 0 ? Math.max(...legData.map(l => l.legNumber)) + 1 : 2;
                    const newLeg = { legNumber: nextNum, dep: '', arr: '', depTime: '', arrTime: '', depTerm: '', arrTerm: '', checkinMin: '', boardingMin: '', checkinComment: '' };
                    legData.push(newLeg);
                    createLegElement(newLeg, false);
                    saveLegsToStorage();
                });

                loadLegs();

                // ============================================================
                // OFFER SETUP — renders one template per leg, based on saved dep/arr
                // ============================================================
                // Load offer templates from localStorage (populated by offer-template.html)
                let offerTemplatesData = [];
                let offerTemplates = [];

                function loadOfferTemplatesFromStorage() {
                    try {
                        const saved = localStorage.getItem('offerTemplatesData');
                        if (saved) {
                            offerTemplatesData = JSON.parse(saved);
                            // Extract just the names for the dropdown
                            offerTemplates = offerTemplatesData.map(t => ({ id: t.id, name: t.name, category: t.category, status: t.status }));
                        } else {
                            // Fallback to hardcoded templates if no data in localStorage
                            offerTemplates = [
                                { id: 201, name: 'BS321 INT DAC-CGP-MCT', category: 'International', status: 'active' },
                                { id: 202, name: 'CGP-Domestic BOEING', category: 'Domestic', status: 'active' },
                                { id: 203, name: 'BS217 / 218 S2 AJD', category: 'Domestic', status: 'active' },
                                { id: 204, name: 'BS307 DAC-SIN', category: 'International', status: 'active' },
                                { id: 205, name: 'BS308 SIN-DAC', category: 'International', status: 'active' },
                                { id: 206, name: 'BS201 INTL DAC CCU', category: 'International', status: 'active' },
                                { id: 207, name: 'CGP 2024', category: 'Domestic', status: 'active' },
                                { id: 208, name: 'JSR 2024', category: 'Domestic', status: 'active' },
                                { id: 209, name: 'BS334 DOH-CGP/DAC', category: 'International', status: 'active' },
                                { id: 210, name: 'MLE BS337', category: 'International', status: 'active' },
                                { id: 211, name: 'MLE-DAC BS338', category: 'International', status: 'active' },
                                { id: 212, name: 'BS-333 Domestic CGP', category: 'Domestic', status: 'active' },
                                { id: 213, name: 'S2AJE AJF BS321 INTL DAC-CGP-MCT', category: 'International', status: 'active' },
                                { id: 214, name: 'S2-AJE/AJF BS346', category: 'International', status: 'active' },
                                { id: 215, name: 'S2-AJE/AJF BS201 Dhaka-Kolkata', category: 'International', status: 'active' }
                            ];
                        }
                    } catch(e) {
                        console.warn('Error loading offer templates:', e);
                        // Fallback templates
                        offerTemplates = [
                            { id: 201, name: 'BS321 INT DAC-CGP-MCT', category: 'International', status: 'active' },
                            { id: 202, name: 'CGP-Domestic BOEING', category: 'Domestic', status: 'active' },
                            { id: 203, name: 'BS217 / 218 S2 AJD', category: 'Domestic', status: 'active' },
                            { id: 204, name: 'BS307 DAC-SIN', category: 'International', status: 'active' },
                            { id: 205, name: 'BS308 SIN-DAC', category: 'International', status: 'active' },
                            { id: 206, name: 'BS201 INTL DAC CCU', category: 'International', status: 'active' },
                            { id: 207, name: 'CGP 2024', category: 'Domestic', status: 'active' },
                            { id: 208, name: 'JSR 2024', category: 'Domestic', status: 'active' },
                            { id: 209, name: 'BS334 DOH-CGP/DAC', category: 'International', status: 'active' },
                            { id: 210, name: 'MLE BS337', category: 'International', status: 'active' },
                            { id: 211, name: 'MLE-DAC BS338', category: 'International', status: 'active' },
                            { id: 212, name: 'BS-333 Domestic CGP', category: 'Domestic', status: 'active' },
                            { id: 213, name: 'S2AJE AJF BS321 INTL DAC-CGP-MCT', category: 'International', status: 'active' },
                            { id: 214, name: 'S2-AJE/AJF BS346', category: 'International', status: 'active' },
                            { id: 215, name: 'S2-AJE/AJF BS201 Dhaka-Kolkata', category: 'International', status: 'active' }
                        ];
                    }
                }

                loadOfferTemplatesFromStorage();

                // Stored offer selections: { legNumber: templateValue }
                let offerSelections = {};
                try { offerSelections = JSON.parse(localStorage.getItem('offerSelections') || '{}'); } catch(e) {}

                function renderOfferSetup() {
                    const offerContainer = document.getElementById('offerSetupContainer');
                    if (!offerContainer) return;

                    const savedLegs = legData.filter(l => l.dep && l.arr);

                    if (savedLegs.length === 0) {
                        offerContainer.innerHTML = `
                            <div class="offer-empty-msg">
                                <i class="fa-solid fa-route"></i>
                                No city pair legs saved yet. Go to Step 2, configure your city pairs and save each leg to see offer templates here.
                            </div>`;
                        return;
                    }

                    offerContainer.innerHTML = '';
                    savedLegs.forEach(leg => {
                        const pairKey = `${leg.dep}-${leg.arr}-leg${leg.legNumber}`;
                        const savedVal = offerSelections[pairKey] || '';

                        const optionsHtml = offerTemplates.map(t => `<option value="${t.name}" data-id="${t.id}" data-category="${t.category}" data-status="${t.status}" ${t.name === savedVal ? 'selected' : ''}>${t.name}</option>`).join('');

                        const rowDiv = document.createElement('div');
                        rowDiv.className = 'offer-row';
                        rowDiv.innerHTML = `
                            <div class="city-pair-section">
                                <div class="city-pair-label">City Pair :</div>
                                <div class="city-pair-value">
                                    ${leg.dep} <span class="arrow">→</span> ${leg.arr}
                                    <span class="offer-type" style="font-size:11px;color:#888;margin-left:4px;">● Leg ${leg.legNumber}</span>
                                </div>
                                <div class="offer-type" style="margin-top:4px;">
                                    <i class="fa-solid fa-clock" style="font-size:11px;"></i>
                                    ${leg.depTime} → ${leg.arrTime}
                                </div>
                            </div>
                            <div class="offer-template-section">
                                <div class="template-select-container">
                                    <div class="offer-template-label">Offer Template</div>
                                    <select class="form-control offer-template-select" data-pair="${pairKey}" data-leg="${leg.legNumber}">
                                        <option value="">— Choose Offer Template —</option>
                                        ${optionsHtml}
                                    </select>
                                </div>
                                <button class="preview-btn preview-offer-btn" data-pair="${pairKey}" data-leg="${leg.legNumber}" data-dep="${leg.dep}" data-arr="${leg.arr}" data-deptime="${leg.depTime}" data-arrtime="${leg.arrTime}">
                                    <i class="fa-solid fa-eye"></i> Preview
                                </button>
                            </div>
                        `;

                        // Save selection on change
                        const sel = rowDiv.querySelector('.offer-template-select');
                        sel.addEventListener('change', function() {
                            offerSelections[this.getAttribute('data-pair')] = this.value;
                            localStorage.setItem('offerSelections', JSON.stringify(offerSelections));
                        
                            // Update button data attributes with selected template info
                            const selectedOption = this.options[this.selectedIndex];
                            const prevBtn = rowDiv.querySelector('.preview-offer-btn');
                            if (selectedOption.value) {
                                prevBtn.setAttribute('data-template-id', selectedOption.getAttribute('data-id'));
                                prevBtn.setAttribute('data-template-category', selectedOption.getAttribute('data-category'));
                                prevBtn.setAttribute('data-template-status', selectedOption.getAttribute('data-status'));
                            }
                        });

                        // Preview button - opens offer-template.html?view=settings for the selected offer template
                        const prevBtn = rowDiv.querySelector('.preview-offer-btn');
                        prevBtn.addEventListener('click', function() {
                            const selectedOption = sel.options[sel.selectedIndex];
                            if (!selectedOption.value) {
                                alert('Please select an offer template first');
                                return;
                            }
                        
                            const templateId = selectedOption.getAttribute('data-id');
                            const templateName = selectedOption.value;
                            const templateCategory = selectedOption.getAttribute('data-category');
                            const templateStatus = selectedOption.getAttribute('data-status');
                        
                            // Collect flight schedule info to pass to offer-template.html?view=settings
                            const airlineCode = document.getElementById('airlineCode').value || 'BS';
                            const flightNum = document.getElementById('flightNumber').value || '';
                            const fullFlightNumber = airlineCode + flightNum;
                        
                            const depCode = this.getAttribute('data-dep') || '';
                            const arrCode = this.getAttribute('data-arr') || '';
                            const route = depCode && arrCode ? `${depCode} → ${arrCode}` : '';
                        
                            const startDateRaw = document.getElementById('startDate').value;
                            const endDateRaw   = document.getElementById('endDate').value;
                            const fmtDate = d => {
                                if (!d) return '';
                                const p = d.split('-');
                                return `${p[2]}-${p[1]}-${p[0]}`;
                            };
                            const dateRange = (startDateRaw && endDateRaw) ? `${fmtDate(startDateRaw)} to ${fmtDate(endDateRaw)}` : '';
                        
                            // Get operating days
                            const activeDays = Array.from(document.querySelectorAll('.day-btn.active:not(#selectAllDays):not(#deselectAllDays)')).map(b => b.getAttribute('data-day'));
                            const operatingDays = activeDays.length > 0 ? activeDays.join(', ') : '';
                        
                            // Open offer-template.html?view=settings in a new tab with template parameters + flight schedule info
                            const settingsUrl = `offer-template.html?view=settings&id=${encodeURIComponent(templateId)}&name=${encodeURIComponent(templateName)}&category=${encodeURIComponent(templateCategory)}&status=${encodeURIComponent(templateStatus)}&fromPreview=true&source=editFlightList&flightNumber=${encodeURIComponent(fullFlightNumber)}&route=${encodeURIComponent(route)}&dateRange=${encodeURIComponent(dateRange)}&operatingDays=${encodeURIComponent(operatingDays)}`;
                            window.open(settingsUrl, '_blank');
                        });

                        offerContainer.appendChild(rowDiv);
                    });
                }

                // ============================================================
                // PREVIEW MODAL — beautiful, rich info
                // ============================================================
                const previewModal = document.getElementById('offerPreviewModal');
                const closePreviewModalBtn = document.getElementById('closePreviewModalBtn');
                const closePreviewBtn = document.getElementById('closePreviewBtn');

                function closePreviewModal() { previewModal.style.display = 'none'; }
                closePreviewModalBtn.addEventListener('click', closePreviewModal);
                closePreviewBtn.addEventListener('click', closePreviewModal);
                previewModal.addEventListener('click', e => { if (e.target === previewModal) closePreviewModal(); });

                function openPreviewModal(btn) {
                    const pairKey = btn.getAttribute('data-pair');
                    const legNum  = btn.getAttribute('data-leg');
                    const dep     = btn.getAttribute('data-dep');
                    const arr     = btn.getAttribute('data-arr');
                    const depTime = btn.getAttribute('data-deptime');
                    const arrTime = btn.getAttribute('data-arrtime');

                    const selectEl = document.querySelector(`.offer-template-select[data-pair="${pairKey}"]`);
                    const template = selectEl ? selectEl.value : '';

                    const flightNum = (document.getElementById('airlineCode').value + document.getElementById('flightNumber').value) || 'BS---';
                    const aircraftSel = document.getElementById('aircraftType');
                    const aircraftFull = aircraftSel.options[aircraftSel.selectedIndex]?.text || 'Not selected';

                    // Validity
                    const startDateRaw = document.getElementById('startDate').value;
                    const endDateRaw   = document.getElementById('endDate').value;
                    const fmtDate = d => { if (!d) return '—'; const p = d.split('-'); return `${p[2]}-${p[1]}-${p[0]}`; };

                    // Operating days
                    const allDayNames = { Mo:'Mon', Tu:'Tue', We:'Wed', Th:'Thu', Fr:'Fri', Sa:'Sat', Su:'Sun' };
                    const activeDays = Array.from(document.querySelectorAll('.day-btn.active:not(#selectAllDays):not(#deselectAllDays)')).map(b => b.getAttribute('data-day'));

                    // Statuses
                    const flightStatus   = Array.from(document.querySelectorAll('input[name="flightStatus"]')).find(c => c.checked)?.value || 'inactive';
                    const salesStatus    = Array.from(document.querySelectorAll('input[name="salesStatus"]')).find(c => c.checked)?.value || 'close';
                    const webStatus      = Array.from(document.querySelectorAll('input[name="webCheckinStatus"]')).find(c => c.checked)?.value || 'off';

                    // Template-specific rules
                    const templateMeta = {
                        'Basic Economy':     { type:'Domestic', passType:'Zonal Air Pass', baggageEco:'1 × 20 kg', baggageBiz:'—', minStay:'1 night', refund:'Non-refundable', changeFee:'Not allowed', noShow:'100% forfeited', gds:'Amadeus · Sabre', ndc:'Level 2', ticketing:'T–1 day', horizon:'180 days', currency:'BDT' },
                        'Flexible Economy':  { type:'Regional', passType:'Flexible Pass',  baggageEco:'1 × 23 kg', baggageBiz:'—', minStay:'No min', refund:'Fully refundable', changeFee:'Free', noShow:'50% forfeited', gds:'Amadeus · Sabre · Galileo', ndc:'Level 3', ticketing:'T–3 days', horizon:'270 days', currency:'BDT · USD' },
                        'Premium Economy':   { type:'Regional', passType:'Comfort Pass',   baggageEco:'1 × 30 kg', baggageBiz:'—', minStay:'1 night', refund:'Partly refundable', changeFee:'BDT 1,500', noShow:'75% forfeited', gds:'Amadeus · Sabre', ndc:'Level 3', ticketing:'T–3 days', horizon:'270 days', currency:'BDT · USD' },
                        'Business Saver':    { type:'International', passType:'Business Pass', baggageEco:'—', baggageBiz:'2 × 32 kg', minStay:'2 nights', refund:'50% refundable', changeFee:'USD 75', noShow:'100% forfeited', gds:'Amadeus · Sabre · Galileo', ndc:'Level 4', ticketing:'T–3 days', horizon:'330 days', currency:'BDT · USD · AED' },
                        'Flexible Business': { type:'International', passType:'Executive Pass', baggageEco:'—', baggageBiz:'2 × 32 kg', minStay:'No min', refund:'Fully refundable', changeFee:'Free', noShow:'50% forfeited', gds:'Amadeus · Sabre · Galileo · Worldspan', ndc:'Level 4', ticketing:'T–7 days', horizon:'330 days', currency:'BDT · USD · GBP' },
                        'First Class':       { type:'International', passType:'Elite Pass',    baggageEco:'—', baggageBiz:'3 × 40 kg', minStay:'No min', refund:'Fully refundable', changeFee:'Free', noShow:'25% forfeited', gds:'Amadeus · Sabre · Galileo · Worldspan', ndc:'Level 4', ticketing:'T–7 days', horizon:'330 days', currency:'BDT · USD · GBP · EUR' },
                        'Group Fare':        { type:'Charter', passType:'Group Pass',       baggageEco:'1 × 20 kg', baggageBiz:'—', minStay:'2 nights', refund:'Non-refundable', changeFee:'Group fee applies', noShow:'100% forfeited', gds:'Amadeus', ndc:'Level 2', ticketing:'T–7 days', horizon:'180 days', currency:'BDT' },
                        'Corporate Fare':    { type:'International', passType:'Corporate Pass', baggageEco:'—', baggageBiz:'2 × 32 kg', minStay:'No min', refund:'Contract terms', changeFee:'Contract terms', noShow:'Contract terms', gds:'Amadeus · Sabre', ndc:'Level 3', ticketing:'T–3 days', horizon:'330 days', currency:'BDT · USD' },
                    };
                    const meta = template ? (templateMeta[template] || null) : null;

                    // Compute block time
                    function calcBlockTime(d, a) {
                        if (!d || !a) return '—';
                        const [dh, dm] = d.split(':').map(Number);
                        const [ah, am] = a.split(':').map(Number);
                        let mins = (ah * 60 + am) - (dh * 60 + dm);
                        if (mins < 0) mins += 1440;
                        return `${Math.floor(mins / 60)}h ${mins % 60}m`;
                    }
                    const blockTime = calcBlockTime(depTime, arrTime);

                    // Airport lookup
                    const airportNames = { DAC:'Hazrat Shahjalal Intl', CXB:"Cox's Bazar", CGP:'Shah Amanat Intl', JSR:'Jessore', ZYL:'Osmani Intl', BZL:'Barisal', RJH:'Shah Makhdum', SPD:'Saidpur', DXB:'Dubai International', DOH:'Hamad International', AUH:'Zayed International', JED:'King Abdulaziz Intl', RUH:'King Khalid Intl', LHR:'London Heathrow', SIN:'Changi', BKK:'Suvarnabhumi', KUL:'KLIA', DEL:'Indira Gandhi Intl', CCU:'Netaji Subhas Chandra Bose', KTM:'Tribhuvan', CMB:'Bandaranaike', MLE:'Velana Intl', MCT:'Muscat Intl' };
                    const depName = airportNames[dep] || dep;
                    const arrName = airportNames[arr] || arr;

                    // Days HTML
                    const daysHtml = Object.entries(allDayNames).map(([code, label]) =>
                        `<span class="pv-day-pill ${activeDays.includes(code) ? 'pv-day-active' : 'pv-day-inactive'}">${label}</span>`
                    ).join('');

                    // Status pills
                    const flPill  = flightStatus === 'active'   ? '<span class="pv-pill pv-pill-green"><i class="fa-solid fa-circle-check"></i> Active</span>'   : '<span class="pv-pill pv-pill-amber">Inactive</span>';
                    const salePill = salesStatus === 'open'     ? '<span class="pv-pill pv-pill-blue"><i class="fa-solid fa-tag"></i> Open for Sales</span>'     : '<span class="pv-pill pv-pill-amber">Closed</span>';
                    const webPill  = webStatus === 'on'         ? '<span class="pv-pill pv-pill-green"><i class="fa-solid fa-globe"></i> Web Check-in ON</span>' : '<span class="pv-pill pv-pill-amber">Web Check-in OFF</span>';

                    // Template badge
                    const tplBadgeHtml = template
                        ? `<span class="pv-template-badge has-template"><i class="fa-solid fa-file-contract"></i> ${template}</span>`
                        : `<span class="pv-template-badge no-template"><i class="fa-solid fa-triangle-exclamation"></i> No template selected</span>`;

                    // Flight type badge
                    const ftypeColor = { 'Domestic':'pv-pill-green', 'Regional':'pv-pill-blue', 'International':'pv-pill-purple', 'Charter':'pv-pill-amber' };
                    const ftypePill = meta ? `<span class="pv-pill ${ftypeColor[meta.type] || 'pv-pill-blue'}">${meta.type}</span>` : '';

                    document.getElementById('previewModalSubtitle').textContent = `Leg ${legNum}: ${dep} → ${arr}  ·  ${flightNum}`;

                    document.getElementById('offerPreviewContent').innerHTML = `

                        <!-- ROUTE HERO BAND -->
                        <div class="pv-route-band">
                            <div class="pv-route-airports">
                                <div class="pv-airport-block">
                                    <div class="pv-iata">${dep || '---'}</div>
                                    <div class="pv-airport-name">${depName}</div>
                                </div>
                                <div class="pv-route-arrow">
                                    <div class="pv-route-line"></div>
                                    <div class="pv-block-time">${blockTime}</div>
                                </div>
                                <div class="pv-airport-block">
                                    <div class="pv-iata">${arr || '---'}</div>
                                    <div class="pv-airport-name">${arrName}</div>
                                </div>
                            </div>
                            <div class="pv-route-meta">
                                <div class="pv-flight-badge"><i class="fa-solid fa-plane-up"></i> ${flightNum}</div><br>
                                ${tplBadgeHtml}
                                ${ftypePill ? `<br><span style="display:inline-block;margin-top:4px;">${ftypePill}</span>` : ''}
                            </div>
                        </div>

                        <div class="preview-modal-body">

                            <!-- FLIGHT SCHEDULE DETAILS -->
                            <div class="pv-section">
                                <div class="pv-section-title"><i class="fa-solid fa-calendar-week"></i> Flight schedule details</div>
                                <div class="pv-grid pv-grid-4">
                                    <div class="pv-field">
                                        <div class="pv-field-label">Departure</div>
                                        <div class="pv-field-value"><i class="fa-solid fa-clock" style="color:#00275e;font-size:11px;"></i> ${depTime || '—'} LT</div>
                                    </div>
                                    <div class="pv-field">
                                        <div class="pv-field-label">Arrival</div>
                                        <div class="pv-field-value"><i class="fa-solid fa-clock" style="color:#1A3C7A;font-size:11px;"></i> ${arrTime || '—'} LT</div>
                                    </div>
                                    <div class="pv-field">
                                        <div class="pv-field-label">Block time</div>
                                        <div class="pv-field-value">${blockTime}</div>
                                    </div>
                                    <div class="pv-field">
                                        <div class="pv-field-label">Aircraft</div>
                                        <div class="pv-field-value" style="font-size:11px;word-break:break-all;">${aircraftFull !== 'Not selected' ? aircraftFull : '<span style="color:#aaa;">Not selected</span>'}</div>
                                    </div>
                                </div>
                                <div class="pv-grid pv-grid-4">
                                    <div class="pv-field">
                                        <div class="pv-field-label">Leg no.</div>
                                        <div class="pv-field-value mono">Leg ${legNum}</div>
                                    </div>
                                    <div class="pv-field">
                                        <div class="pv-field-label">From date</div>
                                        <div class="pv-field-value">${fmtDate(startDateRaw)}</div>
                                    </div>
                                    <div class="pv-field">
                                        <div class="pv-field-label">To date</div>
                                        <div class="pv-field-value">${fmtDate(endDateRaw)}</div>
                                    </div>
                                    <div class="pv-field">
                                        <div class="pv-field-label">Season</div>
                                        <div class="pv-field-value mono">IATA S26</div>
                                    </div>
                                </div>
                                <!-- Operating Days -->
                                <div style="padding:8px 14px 4px;border-bottom:1px solid #e2e8f0;">
                                    <div class="pv-field-label" style="margin-bottom:6px;"><i class="fa-solid fa-calendar-days"></i> Operating days</div>
                                </div>
                                <div class="pv-days-row">${daysHtml}</div>
                            </div>

                            <!-- FLIGHT STATUS -->
                            <div class="pv-section">
                                <div class="pv-section-title"><i class="fa-solid fa-signal"></i> Flight status &amp; controls</div>
                                <div class="pv-status-row">
                                    ${flPill}
                                    ${salePill}
                                    ${webPill}
                                </div>
                            </div>

                            <!-- PASS SYSTEM & ANCILLARY RULES (only shown if template selected) -->
                            ${meta ? `
                            <div class="pv-section">
                                <div class="pv-section-title"><i class="fa-solid fa-id-card"></i> Pass system &amp; ancillary rules</div>
                                <div class="pv-grid pv-grid-3">
                                    <div class="pv-field">
                                        <div class="pv-field-label">Pass type</div>
                                        <div class="pv-field-value">${meta.passType}</div>
                                    </div>
                                    <div class="pv-field">
                                        <div class="pv-field-label">Baggage (Economy)</div>
                                        <div class="pv-field-value">${meta.baggageEco}</div>
                                    </div>
                                    <div class="pv-field">
                                        <div class="pv-field-label">Baggage (Business)</div>
                                        <div class="pv-field-value">${meta.baggageBiz}</div>
                                    </div>
                                </div>
                                <div class="pv-grid pv-grid-3">
                                    <div class="pv-field">
                                        <div class="pv-field-label">Min. stay</div>
                                        <div class="pv-field-value">${meta.minStay}</div>
                                    </div>
                                    <div class="pv-field">
                                        <div class="pv-field-label">Refund policy</div>
                                        <div class="pv-field-value">${meta.refund}</div>
                                    </div>
                                    <div class="pv-field">
                                        <div class="pv-field-label">Change fee</div>
                                        <div class="pv-field-value">${meta.changeFee}</div>
                                    </div>
                                </div>
                                <div class="pv-grid pv-grid-2">
                                    <div class="pv-field" style="border-bottom:none;">
                                        <div class="pv-field-label">No-show penalty</div>
                                        <div class="pv-field-value">${meta.noShow}</div>
                                    </div>
                                    <div class="pv-field" style="border-bottom:none;">
                                        <div class="pv-field-label">Currency</div>
                                        <div class="pv-field-value">${meta.currency}</div>
                                    </div>
                                </div>
                            </div>

                            <!-- OFFER CONTROL & DISTRIBUTION -->
                            <div class="pv-section">
                                <div class="pv-section-title"><i class="fa-solid fa-network-wired"></i> Offer control &amp; distribution</div>
                                <div class="pv-grid pv-grid-4">
                                    <div class="pv-field">
                                        <div class="pv-field-label">GDS availability</div>
                                        <div class="pv-field-value" style="font-size:11px;">${meta.gds}</div>
                                    </div>
                                    <div class="pv-field">
                                        <div class="pv-field-label">NDC tier</div>
                                        <div class="pv-field-value">${meta.ndc}</div>
                                    </div>
                                    <div class="pv-field">
                                        <div class="pv-field-label">Ticketing deadline</div>
                                        <div class="pv-field-value">${meta.ticketing}</div>
                                    </div>
                                    <div class="pv-field">
                                        <div class="pv-field-label">Booking horizon</div>
                                        <div class="pv-field-value">${meta.horizon}</div>
                                    </div>
                                </div>
                            </div>
                            ` : `
                            <div class="pv-note">
                                <i class="fa-solid fa-circle-info"></i>
                                <span>Select an offer template above to see pass system rules, ancillary details, and distribution settings for this city pair leg.</span>
                            </div>
                            `}

                            <div class="pv-note">
                                <i class="fa-solid fa-circle-info"></i>
                                <span>This preview reflects the offer template configuration that will be applied to <strong>Leg ${legNum}: ${dep} → ${arr}</strong> when the schedule is saved. Actual inventory capacity is governed by the aircraft configuration.</span>
                            </div>

                        </div><!-- /preview-modal-body -->
                    `;

                    previewModal.style.display = 'flex';
                }

                // ============================================================
                // APPLY OFFER TEMPLATE — confirmation modal → open background job list
                // ============================================================
                const offerConfirmModal = document.getElementById('offerConfirmModal');
                const offerConfirmCancelBtn = document.getElementById('offerConfirmCancelBtn');
                const offerConfirmOkBtn = document.getElementById('offerConfirmOkBtn');
                const applyOfferTemplateBtn = document.getElementById('applyOfferTemplateBtn');

                if (applyOfferTemplateBtn) {
                    applyOfferTemplateBtn.addEventListener('click', function(e) {
                        e.preventDefault();
                        e.stopPropagation();
                        console.log('Apply offer template button clicked');
                    
                        // Build schedule label from flight number + date range
                        const airlineCode = document.getElementById('airlineCode').value || 'BS';
                        const flightNum = document.getElementById('flightNumber').value || '184';
                        const startRaw = document.getElementById('startDate').value;
                        const endRaw = document.getElementById('endDate').value;
                        const fmtD = d => { if (!d) return '—'; const p = d.split('-'); return `${p[2]}/${p[1]}/${p[0]}`; };
                        const label = `${airlineCode}${flightNum}(${fmtD(startRaw)}-${fmtD(endRaw)})`;
                        document.getElementById('offerConfirmScheduleLabel').textContent = label;

                        // Store for background job list
                        sessionStorage.setItem('bgJobFlightNumber', airlineCode + flightNum);
                        sessionStorage.setItem('bgJobStartDate', fmtD(startRaw));
                        sessionStorage.setItem('bgJobEndDate', fmtD(endRaw));

                        // Show modal using class
                        offerConfirmModal.classList.add('show');
                        console.log('Modal displayed');
                    });
                } else {
                    console.error('Apply offer template button not found');
                }

                if (offerConfirmCancelBtn) {
                    offerConfirmCancelBtn.addEventListener('click', function() {
                        offerConfirmModal.classList.remove('show');
                    });
                }

                if (offerConfirmOkBtn) {
                    offerConfirmOkBtn.addEventListener('click', function() {
                        offerConfirmModal.classList.remove('show');
                        setTimeout(() => {
                            window.open('flight-schedules.html?bgjobs=true', '_blank');
                        }, 300);
                    });
                }

                if (offerConfirmModal) {
                    offerConfirmModal.addEventListener('click', function(e) {
                        if (e.target === offerConfirmModal) {
                            offerConfirmModal.classList.remove('show');
                        }
                    });
                }

                // Any city-pair leg still open for editing (departure + arrival chosen) is saved when you reach Offer Setup
                function commitPendingLegs() {
                    document.querySelectorAll('#cityPairLegsContainer .leg-item').forEach(leg => {
                        const saveBtn = leg.querySelector('.save-leg-btn');
                        const open = saveBtn && saveBtn.style.display !== 'none';
                        if (open && leg.querySelector('.dep-select').value && leg.querySelector('.arr-select').value) saveBtn.click();
                    });
                }

                // Render offer setup when navigating to step 5
                const origUpdateStepDisplay = updateStepDisplay;
                // Extend step display to refresh offer when reaching step 5
                document.getElementById('nextStep').addEventListener('click', function() {
                    if (currentStep === 4) {
                        // Will transition to step 5 after click — use setTimeout to render after step change
                        setTimeout(function () { commitPendingLegs(); renderOfferSetup(); }, 50);
                    }
                });
                document.querySelectorAll('.progress-step').forEach(step => {
                    step.addEventListener('click', function() {
                        const num = parseInt(this.getAttribute('data-step'));
                        if (num === 5) setTimeout(function () { commitPendingLegs(); renderOfferSetup(); }, 50);
                    });
                });

                // Initial render if starting on step 5
                if (currentStep === 5) renderOfferSetup();
                const passengerConfigBody = document.getElementById('passengerConfigBody');
                const ssrBody = document.getElementById('ssrBody');

                const cabinOptions = ['First Class', 'Business Class', 'Economy', 'Premium Economy'];
                const passengerTypeOptions = ['Infant', 'Child', 'Adult'];

                const ssrOptions = [
                    'SEMN - Ship\'s crew - Seamen', 'XBAG - Excess baggage', 'UMNIR - Unaccompanied minor', 'CHLD - Child',
                    'INFT - Infant', 'SMSB - Smoking Bulkhead Seat', 'TKNE - Ticket Number for Electronic Tickets',
                    'ADTK - Advise if ticketed', 'TKNX - AIRIMP back-up code for EDIFACT cancel e',
                    'AOXY - Airline Supplied Oxygen', 'PETC - Animal in Cabin', 'AVIH - Animal In Hold',
                    'AVML - Asian Vegetarian Meal', 'TKNC - Automatically generated paper TCNs',
                    'BSCT - Bassinet / Carrycot / Baby Basket', 'Food (BBML,VGML)', 'Wheelchair', 'Extra Baggage'
                ];

                function attachPassengerRowEvents(row) {
                    const editBtn = row.querySelector('.edit');
                    const deleteBtn = row.querySelector('.delete');
                    if (editBtn) {
                        editBtn.addEventListener('click', function() {
                            row.querySelectorAll('select, input').forEach(el => el.disabled = false);
                            editBtn.style.display = 'none';
                            let saveBtn = row.querySelector('.save');
                            if (!saveBtn) {
                                saveBtn = document.createElement('button');
                                saveBtn.className = 'action-icon-btn save';
                                saveBtn.innerHTML = '<i class="fa-solid fa-check"></i>';
                                saveBtn.title = 'Save';
                                row.querySelector('td:last-child').appendChild(saveBtn);
                            } else {
                                saveBtn.style.display = 'inline-block';
                            }
                            saveBtn.addEventListener('click', function() {
                                row.querySelectorAll('select, input').forEach(el => el.disabled = true);
                                editBtn.style.display = 'inline-block';
                                saveBtn.style.display = 'none';
                            }, { once: true });
                        });
                    }
                    if (deleteBtn) {
                        deleteBtn.addEventListener('click', function() {
                            if (row.classList.contains('last-row')) return;
                            row.remove();
                        });
                    }
                }

                function renderPassengerConfig() {
                    let html = '';
                    // Add form: no pre-filled rows (two blank rows are created below). Edit keeps the existing rows.
                    // Edit: starting split follows the selected aircraft's capacity (never above it)
                    const acSel = document.getElementById('aircraftType');
                    const capNow = parseInt(acSel.options[acSel.selectedIndex]?.dataset.seats || '0', 10);
                    const childSeats = Math.floor(capNow * 0.10), infantSeats = Math.floor(capNow * 0.05);
                    const rows = (isEditMode && capNow) ? [
                        { type: 'Adult', cabin: 'Economy', seats: capNow - childSeats - infantSeats },
                        { type: 'Child', cabin: 'Economy', seats: childSeats },
                        { type: 'Infant', cabin: 'Economy', seats: infantSeats }
                    ] : [];
                    rows.forEach((r) => {
                        html += `<tr>
                            <td><select class="form-control" disabled>${passengerTypeOptions.map(opt => `<option value="${opt}" ${opt===r.type?'selected':''}>${opt}</option>`).join('')}</select></td>
                            <td><select class="form-control cabin-wide" disabled>${cabinOptions.map(opt => `<option value="${opt}" ${opt===r.cabin?'selected':''}>${opt}</option>`).join('')}</select></td>
                            <td><input type="number" class="form-control" value="${r.seats}" disabled></td>
                            <td><button class="action-icon-btn edit" title="Edit"><i class="fa-solid fa-pen"></i></button><button class="action-icon-btn delete" title="Delete"><i class="fa-solid fa-trash"></i></button></td>
                        </tr>`;
                    });
                    html += `<tr class="last-row">
                        <td><select class="form-control"><option value="">Select passenger type</option>${passengerTypeOptions.map(opt => `<option value="${opt}">${opt}</option>`).join('')}</select></td>
                        <td><select class="form-control cabin-wide"><option value="">Select cabin</option>${cabinOptions.map(opt => `<option value="${opt}">${opt}</option>`).join('')}</select></td>
                        <td><input type="number" class="form-control" value="0"></td>
                        <td><button class="action-icon-btn add" id="addPassengerRowBtn" title="Add new row"><i class="fa-solid fa-plus"></i></button></td>
                    </tr>`;
                    passengerConfigBody.innerHTML = html;
                    passengerConfigBody.querySelectorAll('tr:not(.last-row)').forEach(row => attachPassengerRowEvents(row));
                    const buildPassengerRow = (type, cabin, seats, locked) => {
                        const row = document.createElement('tr');
                        const dis = locked ? ' disabled' : '';
                        row.innerHTML = `
                            <td><select class="form-control"${dis}><option value="">Select passenger type</option>${passengerTypeOptions.map(opt => `<option value="${opt}" ${opt === type ? 'selected' : ''}>${opt}</option>`).join('')}</select></td>
                            <td><select class="form-control cabin-wide"${dis}><option value="">Select cabin</option>${cabinOptions.map(opt => `<option value="${opt}" ${opt === cabin ? 'selected' : ''}>${opt}</option>`).join('')}</select></td>
                            <td><input type="number" class="form-control" value="${seats}"${dis}></td>
                            <td><button class="action-icon-btn edit" title="Edit"><i class="fa-solid fa-pen"></i></button><button class="action-icon-btn delete" title="Delete"><i class="fa-solid fa-trash"></i></button></td>
                        `;
                        return row;
                    };
                    // "+" takes what is typed in the entry row, adds it as a saved row BELOW the previous rows, and clears the entry row
                    document.getElementById('addPassengerRowBtn')?.addEventListener('click', function() {
                        const lastRow = passengerConfigBody.querySelector('.last-row');
                        const [typeSel, cabinSel] = lastRow.querySelectorAll('select');
                        const seatsInput = lastRow.querySelector('input[type="number"]');
                        [typeSel, cabinSel].forEach(s => { s.style.borderColor = s.value ? '' : '#dc3545'; });
                        if (!typeSel.value || !cabinSel.value) return;
                        const newRow = buildPassengerRow(typeSel.value, cabinSel.value, seatsInput.value || 0, true);
                        passengerConfigBody.insertBefore(newRow, lastRow);
                        attachPassengerRowEvents(newRow);
                        typeSel.value = ''; cabinSel.value = ''; seatsInput.value = 0;
                    });
                    if (!isEditMode) {
                        // Two rows by default: one blank row already open for editing + the entry row
                        const firstRow = buildPassengerRow('', '', 0, false);
                        passengerConfigBody.insertBefore(firstRow, passengerConfigBody.querySelector('.last-row'));
                        attachPassengerRowEvents(firstRow);
                        firstRow.querySelector('.edit').click();
                    }            }

                function attachSSRRowEvents(row) {
                    const editBtn = row.querySelector('.edit');
                    const deleteBtn = row.querySelector('.delete');
                    if (editBtn) {
                        editBtn.addEventListener('click', function() {
                            row.querySelectorAll('select, input').forEach(el => el.disabled = false);
                            editBtn.style.display = 'none';
                            let saveBtn = row.querySelector('.save');
                            if (!saveBtn) {
                                saveBtn = document.createElement('button');
                                saveBtn.className = 'action-icon-btn save';
                                saveBtn.innerHTML = '<i class="fa-solid fa-check"></i>';
                                saveBtn.title = 'Save';
                                row.querySelector('td:last-child').appendChild(saveBtn);
                            } else {
                                saveBtn.style.display = 'inline-block';
                            }
                            saveBtn.addEventListener('click', function() {
                                row.querySelectorAll('select, input').forEach(el => el.disabled = true);
                                editBtn.style.display = 'inline-block';
                                saveBtn.style.display = 'none';
                            }, { once: true });
                        });
                    }
                    if (deleteBtn) {
                        deleteBtn.addEventListener('click', function() {
                            if (row.classList.contains('ssr-last-row')) return;
                            row.remove();
                        });
                    }
                }

                function renderSSR() {
                    let html = '';
                    // Add form: no pre-filled row (two blank rows are created below). Edit keeps the existing row.
                    const ssrRows = isEditMode ? [
                        { service: 'Food (BBML,VGML)', cabin: 'Economy', maxQty: 0, avail: 0, fare: '200 BDT' }
                    ] : [];
                    ssrRows.forEach((r) => {
                        html += `<tr>
                            <td><select class="form-control" disabled>${ssrOptions.map(opt => `<option value="${opt}" ${opt===r.service?'selected':''}>${opt}</option>`).join('')}</select></td>
                            <td><select class="form-control cabin-wide" disabled>${cabinOptions.map(opt => `<option value="${opt}" ${opt===r.cabin?'selected':''}>${opt}</option>`).join('')}</select></td>
                            <td><input type="number" class="form-control" value="${r.maxQty}" disabled></td>
                            <td><input type="number" class="form-control" value="${r.avail}" disabled></td>
                            <td class="fare-info-col"><div class="fare-input-group"><select class="form-control" disabled><option value="BDT">BDT</option><option value="USD">USD</option></select><input type="number" class="form-control" value="200" disabled></div></td>
                            <td><button class="action-icon-btn edit" title="Edit"><i class="fa-solid fa-pen"></i></button><button class="action-icon-btn delete" title="Delete"><i class="fa-solid fa-trash"></i></button></td>
                        </tr>`;
                    });
                    html += `<tr class="ssr-last-row">
                        <td><select class="form-control"><option value="">Select special service</option>${ssrOptions.map(opt => `<option value="${opt}">${opt}</option>`).join('')}</select></td>
                        <td><select class="form-control cabin-wide"><option value="">Select cabin</option>${cabinOptions.map(opt => `<option value="${opt}">${opt}</option>`).join('')}</select></td>
                        <td><input type="number" class="form-control" placeholder="0"></td>
                        <td><input type="number" class="form-control" placeholder="0"></td>
                        <td class="fare-info-col"><div class="fare-input-group"><select class="form-control"><option value="BDT">BDT</option><option value="USD">USD</option></select><input type="number" class="form-control" value="0"></div></td>
                        <td><button class="action-icon-btn add" id="addSSRRowBtn" title="Add new row"><i class="fa-solid fa-plus"></i></button></td>
                    </tr>`;
                    ssrBody.innerHTML = html;
                    ssrBody.querySelectorAll('tr:not(.ssr-last-row)').forEach(row => attachSSRRowEvents(row));
                    const buildSSRRow = (svc, cabin, maxQty, avail, cur, fare, locked) => {
                        const row = document.createElement('tr');
                        const dis = locked ? ' disabled' : '';
                        row.innerHTML = `
                            <td><select class="form-control"${dis}><option value="">Select special service</option>${ssrOptions.map(opt => `<option value="${opt}" ${opt === svc ? 'selected' : ''}>${opt}</option>`).join('')}</select></td>
                            <td><select class="form-control cabin-wide"${dis}><option value="">Select cabin</option>${cabinOptions.map(opt => `<option value="${opt}" ${opt === cabin ? 'selected' : ''}>${opt}</option>`).join('')}</select></td>
                            <td><input type="number" class="form-control" value="${maxQty}"${dis}></td>
                            <td><input type="number" class="form-control" value="${avail}"${dis}></td>
                            <td class="fare-info-col"><div class="fare-input-group"><select class="form-control"${dis}><option value="BDT" ${cur === 'BDT' ? 'selected' : ''}>BDT</option><option value="USD" ${cur === 'USD' ? 'selected' : ''}>USD</option></select><input type="number" class="form-control" value="${fare}"${dis}></div></td>
                            <td><button class="action-icon-btn edit" title="Edit"><i class="fa-solid fa-pen"></i></button><button class="action-icon-btn delete" title="Delete"><i class="fa-solid fa-trash"></i></button></td>
                        `;
                        return row;
                    };
                    // "+" takes what is typed in the entry row, adds it as a saved row BELOW the previous rows, and clears the entry row
                    document.getElementById('addSSRRowBtn')?.addEventListener('click', function() {
                        const lastRow = ssrBody.querySelector('.ssr-last-row');
                        const [svcSel, cabinSel, curSel] = lastRow.querySelectorAll('select');
                        const [maxIn, availIn, fareIn] = lastRow.querySelectorAll('input[type="number"]');
                        [svcSel, cabinSel].forEach(s => { s.style.borderColor = s.value ? '' : '#dc3545'; });
                        if (!svcSel.value || !cabinSel.value) return;
                        const newRow = buildSSRRow(svcSel.value, cabinSel.value, maxIn.value || 0, availIn.value || 0, curSel.value, fareIn.value || 0, true);
                        ssrBody.insertBefore(newRow, lastRow);
                        attachSSRRowEvents(newRow);
                        svcSel.value = ''; cabinSel.value = ''; curSel.value = 'BDT'; maxIn.value = ''; availIn.value = ''; fareIn.value = 0;
                    });
                    if (!isEditMode) {
                        // Two rows by default: one blank row already open for editing + the entry row
                        const firstRow = buildSSRRow('', '', 0, 0, 'BDT', 0, false);
                        ssrBody.insertBefore(firstRow, ssrBody.querySelector('.ssr-last-row'));
                        attachSSRRowEvents(firstRow);
                        firstRow.querySelector('.edit').click();
                    }            }

                renderPassengerConfig();

                // ---- Seat allocation is limited by the selected aircraft's capacity (from the dashboard fleet) ----
                const aircraftSelectEl = document.getElementById('aircraftType');
                const seatInfo = document.createElement('div');
                seatInfo.id = 'seatCapacityInfo';
                seatInfo.style.cssText = 'display:flex;flex-wrap:wrap;gap:18px;align-items:center;padding:6px 14px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;font-size:13px;';
                // Place the capacity bar on the right of the 'Passenger Configuration' sub title
                const pcTitle = document.getElementById('passengerConfigTable').previousElementSibling;
                const pcHeader = document.createElement('div');
                pcHeader.style.cssText = 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px;';
                pcTitle.before(pcHeader);
                pcTitle.style.marginBottom = '0';
                pcTitle.style.display = 'inline-flex'; pcTitle.style.alignItems = 'center'; pcTitle.style.gap = '8px';
                pcTitle.insertAdjacentHTML('beforeend', '<button type="button" class="info-tip-btn" data-tip="nesting" aria-label="Offer and availability by aircraft size"><i class="fa-solid fa-circle-info"></i></button>');
                pcHeader.appendChild(pcTitle);
                pcHeader.appendChild(seatInfo);
                const seatInputs = () => Array.from(passengerConfigBody.querySelectorAll('input[type="number"]'));
                const aircraftCapacity = () => parseInt(aircraftSelectEl.options[aircraftSelectEl.selectedIndex]?.dataset.seats || '0', 10);
                function updateSeatCapacity() {
                    const cap = aircraftCapacity();
                    const used = seatInputs().reduce((s, el) => s + (parseInt(el.value, 10) || 0), 0);
                    if (!cap) {
                        seatInfo.innerHTML = '<span style="color:#6c757d;"><i class="fa-solid fa-circle-info"></i> Select an aircraft in step 1 to allocate seats by its capacity.</span>';
                        return;
                    }
                    const left = cap - used, over = left < 0;
                    seatInfo.innerHTML =
                        '<span><i class="fa-solid fa-plane" style="color:#00275e;"></i> <strong>' + aircraftSelectEl.options[aircraftSelectEl.selectedIndex].text + '</strong></span>' +
                        '<span>Capacity: <strong>' + cap + '</strong> seats</span>' +
                        '<span>Allocated: <strong>' + used + '</strong></span>' +
                        '<span style="color:' + (over ? '#dc3545' : '#28a745') + ';">' + (over ? 'Over capacity by <strong>' + (-left) + '</strong>' : 'Remaining: <strong>' + left + '</strong>') + '</span>';
                }
                passengerConfigBody.addEventListener('input', function (e) {
                    const el = e.target;
                    if (el.type !== 'number') return;
                    const cap = aircraftCapacity();
                    if (cap) {
                        const others = seatInputs().filter(x => x !== el).reduce((s, x) => s + (parseInt(x.value, 10) || 0), 0);
                        const max = Math.max(0, cap - others);
                        if ((parseInt(el.value, 10) || 0) > max) el.value = max;
                    }
                    if (parseInt(el.value, 10) < 0) el.value = 0;
                    updateSeatCapacity();
                });
                passengerConfigBody.addEventListener('click', function () { setTimeout(updateSeatCapacity, 0); });
                aircraftSelectEl.addEventListener('change', function () {
                    // Smaller aircraft: scale every seat box down so the total never exceeds the new capacity
                    const cap = aircraftCapacity();
                    const inputs = seatInputs();
                    const used = inputs.reduce((s, el) => s + (parseInt(el.value, 10) || 0), 0);
                    if (cap && used > cap) inputs.forEach(el => { el.value = Math.floor((parseInt(el.value, 10) || 0) * cap / used); });
                    updateSeatCapacity();
                });
                updateSeatCapacity();
                renderSSR();

                updateStepDisplay();

                // If returning from the offer template Preview page, land directly on the Offer Setup step
                if (new URLSearchParams(__addSearch).get('step') === '5') {
                    currentStep = 5;
                    updateStepDisplay();
                    renderOfferSetup();
                }

            // Ancillary category toggle
            window.toggleAncillaryCategory = function(header) {
                const category = header.closest('.ancillary-category');
                category.classList.toggle('open');
            };

            // Toggle all product switches in a category
            window.toggleAllProducts = function(masterCb) {
                const panel = masterCb.closest('.ancillary-category').querySelector('.ancillary-products-panel');
                panel.querySelectorAll('.anc-switch input[type="checkbox"]').forEach(cb => {
                    cb.checked = masterCb.checked;
                });
            };
            };
    ;

    // ---- Info tooltips (Weight per Aircraft): live leg list, flips above/below and stays inside the viewport ----
        (function () {
            let tip = null, activeBtn = null;
            const messages = {
                pieces: 'Weight concept: number of ancillaries additional baggage. Piece concept : additional baggage piece allowance.',
                coupon: 'Maximum weight beyond bag allowance per coupon, including excess bag and ancillaries.'
            };
            const nestingBlock = function (title, rows) {
                return '<div class="ws-nest-sec"><div class="ws-nest-title">' + title + '</div>' +
                    rows.map(function (r) { return '<div class="ws-nest-row"><span class="ws-rbd">' + r[0] + '</span><span class="ws-nest-val">' + r[1] + '</span><span class="ws-nest-val ws-nest-avail">' + r[2] + '</span></div>'; }).join('') + '</div>';
            };
            const nestingContent = function () {
                const std = [['Y', 10, 100], ['Q', 20, 90], ['B', 30, 70], ['Z', 40, 40]];
                return '<div class="ws-tip-head"><i class="fa-solid fa-circle-info"></i><div><strong>Offer &amp; availability by aircraft size</strong></div></div>' +
                    '<div class="ws-nest-wrap">' +
                    nestingBlock('As defined in the nesting template', std) +
                    nestingBlock('For a 100 seats aircraft', std) +
                    nestingBlock('For a 40 seats aircraft', [['Y', 10, 40], ['Q', 20, 30], ['B', 10, 10]]) +
                    '</div>';
            };        const content = function (btn) {
                if (btn.dataset.tip === 'nesting') return nestingContent();
                if (messages[btn.dataset.tip]) return '<div class="ws-tip-head"><i class="fa-solid fa-circle-info"></i><div>' + messages[btn.dataset.tip] + '</div></div>';
                const legs = Array.from(document.querySelectorAll('#cityPairLegsContainer .leg-item')).map(function (l) {
                    const d = l.querySelector('.dep-select'), a = l.querySelector('.arr-select');
                    return d && a && d.value && a.value ? d.value + ' \u2192 ' + a.value : '';
                }).filter(Boolean);
                return '<div class="ws-tip-head"><i class="fa-solid fa-circle-info"></i><div>Maximum weight beyond bag allowance, including excess bag and ancillaries.</div></div>' +
                    '<div class="ws-tip-sub">Current weight on leg(s)</div>' +
                    (legs.length ? '<ul class="ws-tip-list">' + legs.map(function (x) { return '<li><span>' + x + '</span><b>0 Kg</b></li>'; }).join('') + '</ul>'
                                 : '<div class="ws-tip-empty">No city pair selected yet \u2014 add legs in the City Pairs step.</div>');
            };
            const place = function () {
                if (!tip || !activeBtn) return;
                const r = activeBtn.getBoundingClientRect(), m = 12, gap = 12;
                tip.style.left = '0px'; tip.style.top = '0px';
                const w = tip.offsetWidth, h = tip.offsetHeight;
                const above = r.top - h - gap >= m;
                let left = r.left + r.width / 2 - w / 2;
                left = Math.max(m, Math.min(left, window.innerWidth - w - m));
                tip.style.left = left + 'px';
                tip.style.top = (above ? r.top - h - gap : Math.min(r.bottom + gap, window.innerHeight - h - m)) + 'px';
                tip.classList.toggle('above', above); tip.classList.toggle('below', !above);
                tip.style.setProperty('--arrow-x', Math.max(16, Math.min(w - 16, r.left + r.width / 2 - left)) + 'px');
            };
            const show = function (btn) {
                if (!tip) { tip = document.createElement('div'); tip.className = 'ws-tip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip); }
                activeBtn = btn; btn.classList.add('open');
                tip.innerHTML = content(btn); tip.classList.toggle('wide', btn.dataset.tip === 'nesting'); place();
                requestAnimationFrame(function () { place(); tip.classList.add('show'); });
            };
            const hide = function () { if (tip) tip.classList.remove('show'); if (activeBtn) activeBtn.classList.remove('open'); activeBtn = null; };
            document.addEventListener('mouseover', function (e) { const b = e.target.closest && e.target.closest('.info-tip-btn'); if (b) show(b); });
            document.addEventListener('mouseout', function (e) { const b = e.target.closest && e.target.closest('.info-tip-btn'); if (b && !b.contains(e.relatedTarget)) hide(); });
            document.addEventListener('focusin', function (e) { const b = e.target.closest && e.target.closest('.info-tip-btn'); if (b) show(b); });
            document.addEventListener('focusout', function (e) { if (e.target.closest && e.target.closest('.info-tip-btn')) hide(); });
            document.addEventListener('click', function (e) { const b = e.target.closest && e.target.closest('.info-tip-btn'); if (b) { (activeBtn === b && tip && tip.classList.contains('show')) ? hide() : show(b); } else hide(); });
            window.addEventListener('resize', place);
            window.addEventListener('scroll', hide, true);
        })();
    ;

        // open the form on this flight (a "?step=5" return from the offer preview lands on Offer Setup)
        window.__mountAddSchedule('?edit=true' + (/[?&]step=5/.test(location.search) ? '&step=5' : ''));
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
}

/* ===== view: booking-in-progress ===== */
if (window.__PAGE_VIEW === 'booking-in-progress') {
            // Module button click handlers
            document.addEventListener('DOMContentLoaded', function() {
                const moduleButtons = document.querySelectorAll('.module-btn');
                const adminButton = document.getElementById('adminButton');
                const sidebar = document.getElementById('sidebar');
                const sidebarToggle = document.getElementById('sidebarToggle');
            
                // Handle sidebar toggle
                sidebarToggle.addEventListener('click', function(e) {
                    e.preventDefault();
                    e.stopPropagation();
                
                    sidebar.classList.toggle('collapsed');
                
                    // Update toggle icon
                    const icon = this.querySelector('i');
                    if (sidebar.classList.contains('collapsed')) {
                        icon.classList.remove('fa-chevron-left');
                        icon.classList.add('fa-chevron-right');
                    } else {
                        icon.classList.remove('fa-chevron-right');
                        icon.classList.add('fa-chevron-left');
                    }
                
                    // Save state to localStorage
                    const isCollapsed = sidebar.classList.contains('collapsed');
                    localStorage.setItem('sidebarCollapsed', isCollapsed);
                });
            
                // Check for saved sidebar state
                const savedState = localStorage.getItem('sidebarCollapsed');
                if (savedState === 'true') {
                    sidebar.classList.add('collapsed');
                    const icon = sidebarToggle.querySelector('i');
                    icon.classList.remove('fa-chevron-left');
                    icon.classList.add('fa-chevron-right');
                }
            
                // Handle Ancillary submenu expand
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

                // Handle Administration button separately
                adminButton.addEventListener('click', function() {
                    // Navigate to PSS Admin Module -> Combine -> Combine.html
                    window.location.href = '../PSS Admin Module/homepage.html';
                });
            
                // Handle other module buttons
                moduleButtons.forEach(button => {
                    if (button === adminButton) return; // Skip admin button
                
                    button.addEventListener('click', function() {
                        // Remove active class from all buttons
                        moduleButtons.forEach(btn => btn.classList.remove('active'));
                        // Add active class to clicked button
                        this.classList.add('active');
                    
                        // Show alert for demo purposes
                        const moduleName = this.textContent.trim();
                        console.log(`Switching to ${moduleName} module`);
                    });
                });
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
}

/* ===== view: transfer-pax ===== */
if (window.__PAGE_VIEW === 'transfer-pax') {
        (function () {
            const $ = id => document.getElementById(id);
            const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

            // ---------- URL parameters (flight context from the Flight List) ----------
            function getUrlParameter(name) {
                name = name.replace(/[\[]/, '\\[').replace(/[\]]/, '\\]');
                const results = new RegExp('[\\?&]' + name + '=([^&#]*)').exec(location.search);
                return results === null ? '' : decodeURIComponent(results[1].replace(/\+/g, ' '));
            }
            const flightNumber = getUrlParameter('flight') || 'BS101', route = (getUrlParameter('route') || 'DAC → CGP').replace(/\s*(?:->|-)\s*/, ' → '), time = getUrlParameter('time') || '09:00 → 09:45 LT', date = getUrlParameter('date');
            let aircraft = getUrlParameter('aircraft'), capacity = getUrlParameter('capacity'), booked = getUrlParameter('booked');
            let ticketed = getUrlParameter('ticketed'), notTicketed = getUrlParameter('notTicketed'), voided = getUrlParameter('voided');
            let loadFactor = getUrlParameter('loadFactor'), cabinName = getUrlParameter('cabinName');
            // Context passed when opened from a specific PNR (e.g. New PNR's "Transfer" button)
            const originPnr = getUrlParameter('pnr'), originAgency = getUrlParameter('agency'), originPaxName = getUrlParameter('paxName');
            const originPaxType = getUrlParameter('paxType') || 'AD', originFareBasis = getUrlParameter('fareBasis');
            const originAdults = getUrlParameter('adults'), originChildren = getUrlParameter('children'), originInfants = getUrlParameter('infants');

            // ---------- synchronisation with the Flight List ----------
            // The Flight List keeps its flights in localStorage ('flightData'). This page reads the original flight's current figures from there,
            // builds the booking list from those figures, and writes the effect of every confirmed transfer back to it.
            const flightKey = [flightNumber, route, date].join('|');
            let flightListData = [];
            try { flightListData = JSON.parse(localStorage.getItem('flightData') || '[]'); } catch (e) {}
            function findOriginalRecord(list) { return list.find(f => f.flight === flightNumber && f.route === route && f.day === date) || null; }
            function adoptOriginalNumbers(rec) {
                if (!rec) return;
                capacity = String(rec.capacity); booked = String(rec.booked); ticketed = String(rec.ticketed); notTicketed = String(rec.notTicketed);
                voided = String(rec.voided); loadFactor = rec.loadFactor; aircraft = rec.aircraftModel; cabinName = rec.cabinName || cabinName;
            }
            adoptOriginalNumbers(findOriginalRecord(flightListData));
            const tpStore = {
                read() { try { return JSON.parse(localStorage.getItem('tpState_' + flightKey) || 'null'); } catch (e) { return null; } },
                write(s) { try { localStorage.setItem('tpState_' + flightKey, JSON.stringify(s)); } catch (e) {} }
            };
            let tpState = null;   // { pnrs, moved, log } for a flight opened from the Flight List
            const readDelta = () => { try { return JSON.parse(localStorage.getItem('tpDestDelta') || '{}'); } catch (e) { return {}; } };
            const destKey = f => f.flight + '|' + f.route + '|' + f.date;
            function recalcFlight(f) { const used = (f.booked + f.ticketed + f.notTicketed) - f.voided; f.available = f.capacity - used; f.loadFactorValue = Math.round(used / f.capacity * 100); f.loadFactor = f.loadFactorValue + '%'; }

            // bookings for the original flight, sized from its Flight List figures (active passengers = booked + ticketed + not ticketed - voided)
            function buildPnrsFromFlight() {
                const rnd = seeded('pnr' + flightKey), ri = n => Math.floor(rnd() * n), pick = a => a[ri(a.length)];
                const alnum = n => { const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ', D = '23456789', c = L + D; let s = ''; for (let i = 0; i < n; i++) s += c[ri(c.length)]; if (n >= 2) { const a = s.split(''); if (!/\d/.test(s)) a[1 + ri(n - 1)] = D[ri(D.length)]; if (!/[A-Z]/.test(s)) a[0] = L[ri(L.length)]; s = a.join(''); } return s; };
                const digits = n => { let s = ''; for (let i = 0; i < n; i++) s += ri(10); return s; };
                const nT = +ticketed || 0, nN = +notTicketed || 0, nB = +booked || 0, nV = +voided || 0;
                const active = Math.max(0, nB + nT + nN - nV);
                const POOLS = {
                    BD: { sur: ['RAHMAN','HOSSAIN','AHMED','KHAN','ISLAM','UDDIN','CHOWDHURY','SIDDIQUE','MIA','AKTER','BEGUM','SARKAR','MOLLA','TALUKDER'], m: ['ABDUL','RAFIQ','KARIM','SAJIB','TANVIR','MOHAMMAD','SAIFUL','JAHID','SHAHIN'], f: ['FATEMA','NUSRAT','SHARMIN','RUMANA','LATIFA','NASRIN','MAHMUDA'] },
                    IN: { sur: ['SHARMA','KUMAR','SINGH','PATEL','GUPTA','REDDY','NAIR','DAS'], m: ['RAJESH','SUNIL','AMIT','VIKRAM'], f: ['ANITA','PRIYA','KAVITA','MEENA'] }
                };
                const intl = !(BD_AIRPORTS.includes(route.split('→')[0].trim()) && BD_AIRPORTS.includes((route.split('→')[1] || '').trim()));
                const agencies = ['Travel Agency', 'Online Agency', 'Corporate Desk', 'Travel Agent', 'Airport Office', 'Call Centre'];
                const dobOf = type => { const y = type === 'Infant' ? 2024 + ri(2) : type === 'Child' ? 2011 + ri(9) : 1952 + ri(50); return pad2(1 + ri(28)) + '/' + pad2(1 + ri(12)) + '/' + y; };
                const out = []; let left = active, issuedLeft = nT, optionLeft = nN, n = 0;
                const nextState = () => issuedLeft > 0 ? (issuedLeft--, 'Issued (HK)') : optionLeft > 0 ? (optionLeft--, 'Option (HK)') : 'Booked (HK)';
                const mkPax = (type, cancelled) => {
                    const pool = POOLS[intl && rnd() < .25 ? 'IN' : 'BD'], male = rnd() < .5, giv = pick(male ? pool.m : pool.f), sur = pick(pool.sur);
                    return { title: type === 'Adult' ? (male ? 'Mr.' : 'Ms.') : (male ? 'Mstr.' : 'Miss'), kind: type, name: sur + ' ' + giv, dob: dobOf(type), passport: pick(['AB', 'BC', 'CD', 'EF', 'GH', 'JK']) + digits(6), agency: pick(agencies), flight: 'Departure Flight',
                        ticket: '098' + digits(10), coupon: 1, state: cancelled ? 'Cancelled (XX)' : nextState(), type: type + ': ' + pick(['K', 'Q', 'E', 'T', 'Y', 'M']) + '-' + alnum(6), cabin: 'Y-Economy' };
                };
                while (left > 0) {
                    const size = Math.min(left, rnd() < .2 ? 2 + ri(3) : 1), pax = [];
                    for (let k = 0; k < size; k++) { const r = rnd(); pax.push(mkPax(k === 0 || r < .87 ? 'Adult' : r < .96 ? 'Child' : 'Infant', false)); }
                    out.push({ id: 'pnr' + (++n), code: alnum(6), gds: alnum(6), status: ri(4) === 0 ? 'Return Flight' : 'Departure Flight', cancelled: false, pax: pax });
                    left -= size;
                }
                for (let i = 0; i < nV; i++) out.push({ id: 'pnr' + (++n), code: alnum(6), gds: alnum(6), status: 'Departure Flight', cancelled: true, pax: [mkPax('Adult', true)] });
                return out;
            }
            function updateSummary() {
                const moved = tpState ? tpState.moved : [];
                let a = 0, c = 0, i = 0;
                pnrData.filter(p => !p.cancelled && !moved.includes(p.id)).forEach(p => p.pax.forEach(x => { if (/^Child/.test(x.type)) c++; else if (/^Infant/.test(x.type)) i++; else a++; }));
                const total = a + c + i;
                $('transferSummary').innerHTML = '<span class="tp-sum tp-sum-total"><i class="fa-solid fa-users"></i> Total: <b>' + total + '</b></span><span class="tp-sum">Adults: <b>' + a + '</b></span><span class="tp-sum">Children: <b>' + c + '</b></span><span class="tp-sum">Infants: <b>' + i + '</b></span>';
            }
            function loadFlightPnrs() {
                if (originPnr || !(+capacity > 0)) return;      // a PNR context, or no flight figures: the sample bookings stay
                let st = tpStore.read();
                if (!st || !Array.isArray(st.pnrs)) { st = { pnrs: buildPnrsFromFlight(), moved: [], log: [] }; tpStore.write(st); }
                st.pnrs.forEach(p => { if (!p.gds) { const r = seeded('gds' + p.code); p.gds = Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(r() * 32)]).join(''); } if (p.ref === flightNumber) delete p.ref; });
                tpState = st;
                pnrData = st.pnrs.filter(p => !st.moved.includes(p.id));
                updateSummary();
                (st.log || []).forEach(renderLogEntry);
            }
            // seats already given away to a destination flight in earlier transfers
            function applyDestDelta(list) {
                const d = readDelta();
                list.forEach(f => {
                    const n = d[destKey(f)]; if (!n) return;
                    const s = seatsOf(f.rem), left = Math.max(0, s.left - n), k = f.confirmed.indexOf('(');
                    f.rem = left + '/' + s.total + ' ' + Math.round((s.total - left) / s.total * 100) + '%';
                    f.confirmed = (parseInt(f.confirmed, 10) + n) + (k >= 0 ? f.confirmed.slice(k) : '');
                });
            }
            // write a confirmed transfer back: Flight List figures for the original (and the destination if it is a listed flight), moved bookings, seat counts
            function syncAfterTransfer(dest, movedPnrs, pending) {
                const n = movedPnrs.reduce((s, p) => s + p.pax.length, 0);
                if (tpState) { tpState.moved = tpState.moved.concat(pending); tpStore.write(tpState); }
                const d = readDelta(); d[destKey(dest)] = (d[destKey(dest)] || 0) + n;
                try { localStorage.setItem('tpDestDelta', JSON.stringify(d)); } catch (e) {}
                let list = []; try { list = JSON.parse(localStorage.getItem('flightData') || '[]'); } catch (e) {}
                const orig = findOriginalRecord(list);
                if (orig) {
                    movedPnrs.forEach(p => p.pax.forEach(x => {
                        if (/^Issued/.test(x.state)) orig.ticketed = Math.max(0, orig.ticketed - 1);
                        else if (/^Option/.test(x.state)) orig.notTicketed = Math.max(0, orig.notTicketed - 1);
                        else orig.booked = Math.max(0, orig.booked - 1);
                    }));
                    recalcFlight(orig);
                }
                const target = list.find(f => f.flight === dest.flight && f.route === dest.route && f.day === dest.day + ' ' + dest.date);
                if (target) { target.booked += n; recalcFlight(target); }
                try { localStorage.setItem('flightData', JSON.stringify(list)); } catch (e) {}
                if (orig) { adoptOriginalNumbers(orig); populateOriginalFlightDetails(); }
                // the destination row and its detail panel show the new seat count straight away
                const s = seatsOf(dest.rem), left = Math.max(0, s.left - n), k = dest.confirmed.indexOf('(');
                dest.rem = left + '/' + s.total + ' ' + Math.round((s.total - left) / s.total * 100) + '%';
                dest.confirmed = (parseInt(dest.confirmed, 10) + n) + (k >= 0 ? dest.confirmed.slice(k) : '');
                renderDestinations(); selectDestination(selectedDestIndex);
                updateSummary();
            }
            function renderLogEntry(e) {
                const log = $('transferLog'), empty = $('logEmpty'); if (empty) empty.remove();
                const item = document.createElement('div'); item.className = 'tp-log-item';
                item.innerHTML = '<i class="fa-solid fa-circle-check"></i><div><b>' + esc(e.ids) + '</b> transferred to <b>' + esc(e.flight) + '</b> ' + esc(e.route) + ' (' + esc(e.date) + ')' +
                    '<small>' + esc(e.reason) + (e.reasonText && e.reasonText !== e.reason ? ' — ' + esc(e.reasonText) : '') + (e.email ? ' · passengers informed by email' : '') + (e.overbook ? ' · overbooking allowed' : '') + ' · ' + esc(e.at) + '</small></div>';
                log.prepend(item);
            }

            // ---------- data ----------
            let pnrData = [
                { id: 'pnr1', code: '08FVIX', gds: 'WVCNIT', status: 'Departure Flight', cancelled: false, pax: [
                    { name: 'RAHMAN KHAN', dob: '12/05/1990', passport: 'AB123456', agency: 'Travel Agency', flight: 'Departure Flight', ticket: '0981111222333', state: 'Issued (HK)', type: 'Adult: I-KUL6M', cabin: 'Y-Economy' }] },
                { id: 'pnr2', code: '25HYGU', gds: 'WVCNIT', status: 'Return Flight', cancelled: false, pax: [
                    { name: 'FATEMA BEGUM', dob: '23/08/1982', passport: 'CD789012', agency: 'Online Agency', flight: 'Return Flight', ticket: '0982222333444', state: 'Issued (HK)', type: 'Adult: I-KUL7N', cabin: 'Y-Economy' },
                    { name: 'MOHAMMAD ALI', dob: '05/11/1979', passport: 'EF345678', agency: 'Corporate Desk', flight: 'Return Flight', ticket: '0983333444555', state: 'Issued (HK)', type: 'Adult: I-KUL8P', cabin: 'Y-Economy' },
                    { name: 'LATIFA AKTER', dob: '30/01/1995', passport: 'GH456789', agency: 'Travel Agent', flight: 'Return Flight', ticket: '0984444555666', state: 'Issued (HK)', type: 'Adult: I-KUL9Q', cabin: 'Y-Economy' }] },
                { id: 'pnr3', code: '7QXKD2', gds: 'WVCNIT', status: 'Departure Flight', cancelled: true, pax: [
                    { name: 'SAJIB HOSSAIN', dob: '14/03/1988', passport: 'JK667788', agency: 'Online Agency', flight: 'Departure Flight', ticket: '0985555666777', state: 'Cancelled (XX)', type: 'Adult: I-KUL1A', cabin: 'Y-Economy' }] }
            ];
            const legacyFlights = [
                { flight: 'BS350', route: 'DAC → CXB', time: '07:00 → 07:55 LT', day: 'Mon', date: '09DEC25', ac: 'ATR 72-600', reg: 'S2-AKJ', cabin: 'Y', issued: '0(0)', issuedWl: '0(0)', confirmed: '0(0)', options: '0(0)', wl: '0(0)', rem: '72/72 0%' },
                { flight: 'BS106', route: 'CGP → DAC', time: '11:15 → 12:30 LT', day: 'Mon', date: '09DEC25', ac: 'ATR 72-600', reg: 'S2-AKJ', cabin: 'Y', issued: '0(0)', issuedWl: '0(0)', confirmed: '0(0)', options: '0(0)', wl: '0(0)', rem: '68/72 6%' },
                { flight: 'BS108', route: 'CGP → DAC', time: '13:35 → 14:50 LT', day: 'Mon', date: '09DEC25', ac: 'ATR 72-600', reg: 'S2-AKM', cabin: 'Y', issued: '0(0)', issuedWl: '0(0)', confirmed: '0(0)', options: '0(0)', wl: '0(0)', rem: '70/72 3%' },
                { flight: 'BS344', route: 'DXB → CGP', time: '12:55 → 20:35 LT', day: 'Mon', date: '09DEC25', ac: 'Boeing 737-800', reg: 'S2-AJF', cabin: 'Y', issued: '0(0)', issuedWl: '0(0)', confirmed: '0(0)', options: '0(0)', wl: '0(0)', rem: '145/152 5%' },
                { flight: 'BS344', route: 'CGP → DAC', time: '20:35 → 21:50 LT', day: 'Mon', date: '09DEC25', ac: 'Boeing 737-800', reg: 'S2-AJF', cabin: 'Y', issued: '0(0)', issuedWl: '0(0)', confirmed: '0(0)', options: '0(0)', wl: '0(0)', rem: '180/189 5%' },
                { flight: 'BS412', route: 'DAC → JSR', time: '16:20 → 17:10 LT', day: 'Tue', date: '10DEC25', ac: 'ATR 72-600', reg: 'S2-AKC', cabin: 'Y', issued: '12(2)', issuedWl: '3(1)', confirmed: '45(5)', options: '8(2)', wl: '2(0)', rem: '22/76 29%' },
                { flight: 'BS507', route: 'CGP → ZYL', time: '09:40 → 10:55 LT', day: 'Wed', date: '11DEC25', ac: 'ATR 72-600', reg: 'S2-AKX', cabin: 'Y', issued: '8(1)', issuedWl: '1(0)', confirmed: '32(2)', options: '5(1)', wl: '2(1)', rem: '32/72 44%' },
                { flight: 'BS507', route: 'CGP → ZYL', time: '09:40 → 10:55 LT', day: 'Wed', date: '11DEC25', ac: 'ATR 72-600', reg: 'S2-AKX', cabin: 'Y', issued: '8(1)', issuedWl: '1(0)', confirmed: '32(2)', options: '5(1)', wl: '2(1)', rem: '32/72 44%' }
            ];
            const AIRPORTS = [['CGP','Chattogram'],['DAC','Dhaka'],['CXB',"Cox's Bazar"],['JSR','Jashore'],['ZYL','Sylhet'],['BZL','Barishal'],['RJH','Rajshahi'],['SPD','Saidpur'],['CCU','Kolkata'],['DEL','Delhi, Indira Gandhi Intl'],['DXB','Dubai Intl'],['BKK','Bangkok'],['CAN','Guangzhou'],['JED','Jeddah, King Abdulaziz Intl'],['CMB','Colombo Katunayake'],['DOH','Doha'],['HKG','Hong Kong Intl'],['CDG','Paris CDG'],['IRD','Ishurdi'],['CLA','Comilla'],['MAA','Chennai'],['KTM','Kathmandu'],['KUL','Kuala Lumpur'],['SIN','Singapore'],['MCT','Muscat']];

            // ---------- state (business rules unchanged) ----------
            let draggedElements = [];
            let pnrTransferred = false;          // PNR(s) have been dropped on the destination and not yet confirmed
            let selectedDestIndex = null;        // currently selected destination flight (index in destFlights)
            let destFlights = [], destView = [];  // flights currently found / displayed
            const droppedIds = [];               // ids of PNRs sitting in the drop zone
            const transferredIds = new Set();    // ids of PNRs whose transfer has already been confirmed

            // ---------- toast ----------
            let toastTimer;
            function toast(msg, kind) {
                const t = $('tpToast'); $('tpToastMsg').textContent = msg;
                t.className = 'tp-toast show' + (kind === 'warn' ? ' warn' : '');
                t.querySelector('i').className = kind === 'warn' ? 'fa-solid fa-triangle-exclamation' : 'fa-solid fa-circle-check';
                clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
            }

            // ---------- PNR cards ----------
            const FEMALE_GIVEN = ['FATEMA','NUSRAT','SHARMIN','RUMANA','LATIFA','NASRIN','MAHMUDA','ANITA','PRIYA','KAVITA','MEENA','BEGUM','AKTER'];
            function flightLabel() { const d = date ? date.split(' ')[1] : ''; return flightNumber + (d ? ' ' + d : '') + ' ' + route.replace(/\s*→\s*/, '-'); }
            function paxKind(x) { return x.kind || (/^Child/.test(x.type) ? 'Child' : /^Infant/.test(x.type) ? 'Infant' : 'Adult'); }
            function paxTitle(x) {   // Mr. / Ms. for adults, Mstr. / Miss for children and infants
                if (x.title) return x.title;
                const female = (x.name || '').split(/\s+/).some(w => FEMALE_GIVEN.includes(w));
                return paxKind(x) === 'Adult' ? (female ? 'Ms.' : 'Mr.') : (female ? 'Miss' : 'Mstr.');
            }
            function paxTypeLine(x) {   // "AD : K-KCAN6M (Y - Economy)"
                const code = { Adult: 'AD', Child: 'CH', Infant: 'IN' }[paxKind(x)], cabinTxt = (x.cabin || 'Y-Economy').replace(/\s*-\s*/, ' - ');
                const m = /^(Adult|Child|Infant):\s*(.*)$/.exec(x.type || '');
                return (m ? code + ' : ' + m[2] : (x.type || code)) + ' (' + cabinTxt + ')';
            }
            function flightMeta(p) {   // flight, date and route of the booking, shown at the top of the dropdown
                const d = date ? date.split(' ')[1] : '';
                return '<div class="tp-pnr-meta"><span><i class="fa-solid fa-plane"></i> ' + esc(p.ref ? p.ref : flightNumber) + '</span>' + (d && !p.ref ? '<span><i class="fa-regular fa-calendar"></i> ' + esc(d) + '</span>' : '') +
                    (!p.ref ? '<span><i class="fa-solid fa-route"></i> ' + esc(route.replace(/\s*→\s*/, '-')) + '</span>' : '') + '</div>';
            }
            function pnrHeaderText(p) { const n = p.count || p.pax.length; return 'PNR: ' + p.code + (p.gds ? ' (' + p.gds + ')' : '') + ' • ' + n + ' Passenger' + (n === 1 ? '' : 's') + ' • ' + (p.ref || flightLabel()); }
            function pnrCard(p, mode) {   // mode: 'source' (draggable, checkbox) | 'dropped'
                const badgeCls = p.cancelled ? 'can' : (p.status === 'Return Flight' ? 'ret' : '');
                const paxHtml = p.pax.map(x =>
                    '<div class="tp-pax-row">' +
                        '<div><span>' + esc(paxTitle(x)) + ' ' + esc(x.name) + '</span>' + (x.dob ? '<span>DOB: ' + esc(x.dob) + '</span>' : '') + (x.passport ? '<span>Passport: ' + esc(x.passport) + '</span>' : '') + '</div>' +
                        '<div><span><i class="fa-solid fa-user"></i>' + esc(x.agency) + '</span><span><i class="fa-solid fa-plane-departure"></i>' + esc(x.flight) + '</span>' + (x.ticket ? '<span><i class="fa-solid fa-ticket"></i>TKT: ' + esc(x.ticket) + '/' + esc(x.coupon || 1) + '</span>' : '') + '</div>' +
                        '<div><span>' + esc(x.state) + '</span><span>' + esc(paxTypeLine(x)) + '</span></div>' +
                    '</div>').join('');
                const el = document.createElement('div');
                el.className = 'tp-pnr' + (p.cancelled ? ' tp-cancelled' : '');
                el.dataset.pnrId = p.id;
                el.innerHTML =
                    '<div class="tp-pnr-head"><span class="tp-pnr-left">' +
                        (mode === 'source' ? '<input type="checkbox" class="pnr-header-checkbox">' : mode === 'ondest' ? '<i class="fa-solid fa-user-group" style="color:#64748b;"></i>' : '<i class="fa-solid fa-circle-check" style="color:#1f9d55;"></i>') +
                        '<span class="tp-pnrcode"><b>PNR: ' + esc(p.code) + '</b>' + (p.gds ? ' <em>(' + esc(p.gds) + ')</em>' : '') + '</span><span class="tp-paxcount"><i class="fa-solid fa-user-group"></i> ' + (p.count || p.pax.length) + ' Passenger' + ((p.count || p.pax.length) === 1 ? '' : 's') + '</span><span class="tp-badge ' + badgeCls + '">' + esc(p.cancelled ? 'Cancelled' : p.status) + '</span>' +
                        (mode === 'dropped' ? '<span class="tp-badge done" data-state style="display:none;">Transferred</span>' : '') +
                    '</span><span class="tp-pnr-tools">' +
                        (mode === 'dropped' ? '<button class="tp-icon-btn" data-undo title="Move back to the original flight"><i class="fa-solid fa-rotate-left"></i></button>' : '') +
                        '<span class="tp-icon-btn pnr-toggle-icon" title="Show / hide passengers"><i class="fa-solid fa-chevron-down"></i></span>' +
                    '</span></div>' +
                    '<div class="tp-pax pnr-passengers-container">' + flightMeta(p) + paxHtml + '</div>';
                return el;
            }
            function renderPnrList() {
                const list = $('originalPassengerList'), showCancelled = $('displayCancelled').checked, q = $('pnrSearch').value.trim().toLowerCase();
                list.innerHTML = '';
                const MAX_PNR = 10;   // never more than 10 PNRs in the list
                const matching = pnrData.filter(p => !droppedIds.includes(p.id) && (showCancelled || !p.cancelled) &&
                    (!q || (p.code + ' ' + p.pax.map(x => x.name + ' ' + x.passport + ' ' + x.ticket).join(' ')).toLowerCase().includes(q)));
                const visible = matching.slice(0, MAX_PNR);
                visible.forEach(p => {
                    const card = pnrCard(p, 'source');
                    card.setAttribute('draggable', 'true');
                    card.addEventListener('dragstart', dragStartHandler);
                    card.addEventListener('dragend', () => document.querySelectorAll('.tp-dragging').forEach(x => x.classList.remove('tp-dragging')));
                    card.querySelector('.pnr-header-checkbox').addEventListener('change', function () { card.classList.toggle('tp-selected', this.checked); updateSelectAll(); updateFlow(); });
                    card.querySelector('.pnr-toggle-icon').addEventListener('click', function () { togglePassengers(this); });
                    if (visible.length > 8) { card.querySelector('.pnr-passengers-container').classList.add('hidden'); card.querySelector('.pnr-toggle-icon i').className = 'fa-solid fa-chevron-right'; }
                    list.appendChild(card);
                });
                if (!visible.length) list.innerHTML = '<div class="tp-empty"><i class="fa-regular fa-folder-open"></i>' + (pnrData.length && droppedIds.length === pnrData.length ? 'All PNRs have been moved to the destination flight' : 'No PNRs to show') + '</div>';
                if (matching.length > visible.length) list.insertAdjacentHTML('beforeend', '<div class="tp-more"><i class="fa-solid fa-circle-info"></i> Showing the first ' + visible.length + ' of ' + matching.length + ' PNRs. Use the search box to find others.</div>');
                $('pnrCount').textContent = matching.length > visible.length ? visible.length + ' of ' + matching.length : visible.length;
                $('selectAllPnr').checked = false;
                updateSelectAll(); updateFlow();
            }

            // ---------- drag & drop ----------
            function dragStartHandler(ev) {
                const pnrBlock = ev.target.closest('.tp-pnr'); if (!pnrBlock) return;
                // multiple ticked PNRs are dragged together; otherwise just the clicked one
                const selectedBlocks = Array.from(document.querySelectorAll('#originalPassengerList .tp-pnr')).filter(b => b.querySelector('.pnr-header-checkbox').checked);
                if (selectedBlocks.length > 0) draggedElements = selectedBlocks;
                else { const cb = pnrBlock.querySelector('.pnr-header-checkbox'); if (cb) cb.checked = true; pnrBlock.classList.add('tp-selected'); draggedElements = [pnrBlock]; }
                draggedElements.forEach(b => b.classList.add('tp-dragging'));
                ev.dataTransfer.setData('text/plain', draggedElements.map(el => el.dataset.pnrId).join(','));
                ev.dataTransfer.effectAllowed = 'move';
            }
            function handleDragOver(ev) { ev.preventDefault(); $('destinationDropZone').classList.add('tp-over'); $('destinationFlightSection').classList.add('tp-drop-over'); }
            function clearDragOver() { $('destinationDropZone').classList.remove('tp-over'); $('destinationFlightSection').classList.remove('tp-drop-over'); }
            function handleDropOnZone(ev) {
                ev.preventDefault(); clearDragOver();
                if (!draggedElements || draggedElements.length === 0) return;
                const dropZone = $('destinationDropZone');
                const ph = $('dropZonePlaceholder'); if (ph && dropZone.contains(ph)) ph.remove();
                draggedElements.forEach(original => {
                    const p = pnrData.find(x => x.id === original.dataset.pnrId); if (!p) return;
                    const clone = pnrCard(p, 'dropped');
                    clone.querySelector('.pnr-toggle-icon').addEventListener('click', function () { togglePassengers(this); });
                    clone.querySelector('[data-undo]').addEventListener('click', () => undoDrop(p.id));
                    dropZone.appendChild(clone);
                    droppedIds.push(p.id);
                    original.remove();
                });
                draggedElements = [];
                pnrTransferred = true;
                $('selectAllPnr').checked = false;
                renderPnrList();   // the next PNRs move up so the list stays full
                updateFlow();
            }
            function undoDrop(id) {
                const i = droppedIds.indexOf(id); if (i < 0) return;
                droppedIds.splice(i, 1);
                const card = document.querySelector('#destinationDropZone [data-pnr-id="' + id + '"]'); if (card) card.remove();
                if (!droppedIds.length) $('destinationDropZone').innerHTML = '<div class="tp-drop-ph" id="dropZonePlaceholder"><i class="fa-solid fa-hand-pointer"></i>Drag PNR here to transfer</div>';
                pnrTransferred = droppedIds.some(x => !transferredIds.has(x));
                renderPnrList();
            }

            // ---------- toggles ----------
            function togglePassengers(iconElement) {
                const container = iconElement.closest('.tp-pnr').querySelector('.pnr-passengers-container'), icon = iconElement.querySelector('i');
                container.classList.toggle('hidden');
                icon.className = container.classList.contains('hidden') ? 'fa-solid fa-chevron-right' : 'fa-solid fa-chevron-down';
            }
            function toggleFlightDetails() {
                const box = $('flightDetailsCollapsible'), icon = $('toggleDetailsIcon');
                const open = box.style.display === 'none';
                box.style.display = open ? 'grid' : 'none';
                box.classList.toggle('hidden', !open);
                icon.className = open ? 'fa-solid fa-circle-chevron-down' : 'fa-solid fa-circle-chevron-right';
            }
            function toggleSearchBox() {
                const box = $('destinationSearchBox'), btn = $('toggleSearchBtn');
                const hide = !box.classList.contains('hidden');
                box.classList.toggle('hidden', hide);
                btn.innerHTML = hide ? '<i class="fa-solid fa-eye"></i> Show Search' : '<i class="fa-solid fa-eye-slash"></i> Hide Search';
            }
            function toggleSelectAll(cb) {
                document.querySelectorAll('#originalPassengerList .pnr-header-checkbox').forEach(c => { c.checked = cb.checked; c.closest('.tp-pnr').classList.toggle('tp-selected', cb.checked); });
                updateSelectAll();   // refreshes the "N selected" counter as well as the Select All box
                updateFlow();
            }
            function updateSelectAll() {
                const all = document.querySelectorAll('#originalPassengerList .pnr-header-checkbox'), chk = $('selectAllPnr');
                chk.checked = all.length > 0 && Array.from(all).every(c => c.checked);
                $('selectedCount').textContent = Array.from(all).filter(c => c.checked).length + ' selected';
            }

            // ---------- passengers already booked on the selected destination flight ----------
            const destCancelCount = f => Math.floor(seeded('dc' + destKey(f))() * 4);   // bookings with a cancelled segment (0-3)
            function genDestPnrs(f) {
                const rnd = seeded('dest' + destKey(f)), ri = n => Math.floor(rnd() * n), pick = a => a[ri(a.length)];
                const alnum = n => { const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ', D = '23456789', c = L + D; let s = ''; for (let i = 0; i < n; i++) s += c[ri(c.length)]; if (n >= 2) { const a = s.split(''); if (!/\d/.test(s)) a[1 + ri(n - 1)] = D[ri(D.length)]; if (!/[A-Z]/.test(s)) a[0] = L[ri(L.length)]; s = a.join(''); } return s; };
                const digits = n => { let s = ''; for (let i = 0; i < n; i++) s += ri(10); return s; };
                const sur = ['RAHMAN','HOSSAIN','AHMED','KHAN','ISLAM','UDDIN','CHOWDHURY','SIDDIQUE','MIA','AKTER','SARKAR','MOLLA','TALUKDER'], m = ['ABDUL','RAFIQ','KARIM','SAJIB','TANVIR','MOHAMMAD','SAIFUL','JAHID','SHAHIN'], fm = ['FATEMA','NUSRAT','SHARMIN','RUMANA','LATIFA','NASRIN','MAHMUDA'];
                const agencies = ['Travel Agency', 'Online Agency', 'Corporate Desk', 'Travel Agent', 'Airport Office', 'Call Centre'];
                const label = f.flight + ' ' + f.date + ' ' + f.route.replace(/\s*→\s*/, '-');
                const mk = (kind, cancelled) => {
                    const male = rnd() < .5, giv = pick(male ? m : fm), y = kind === 'Infant' ? 2024 + ri(2) : kind === 'Child' ? 2011 + ri(9) : 1952 + ri(50);
                    return { title: kind === 'Adult' ? (male ? 'Mr.' : 'Ms.') : (male ? 'Mstr.' : 'Miss'), kind: kind, name: pick(sur) + ' ' + giv, dob: pad2(1 + ri(28)) + '/' + pad2(1 + ri(12)) + '/' + y,
                        passport: pick(['AB', 'BC', 'CD', 'EF', 'GH', 'JK']) + digits(6), agency: pick(agencies), flight: 'Departure Flight', ticket: '098' + digits(10), coupon: 1,
                        state: cancelled ? 'Cancelled (XX)' : (rnd() < .85 ? 'Issued (HK)' : 'Option (HK)'), type: kind + ': ' + pick(['K', 'Q', 'E', 'T', 'Y']) + '-' + alnum(6), cabin: 'Y-Economy' };
                };
                const out = []; let left = Math.min(num(f.confirmed), 60), n = 0;
                while (left > 0) {
                    const size = Math.min(left, rnd() < .2 ? 2 + ri(2) : 1), pax = [];
                    for (let k = 0; k < size; k++) { const r = rnd(); pax.push(mk(k === 0 || r < .88 ? 'Adult' : r < .96 ? 'Child' : 'Infant', false)); }
                    out.push({ id: 'dst' + (++n), code: alnum(6), gds: alnum(6), ref: label, status: 'Departure Flight', cancelled: false, pax: pax }); left -= size;
                }
                for (let i = 0, c = destCancelCount(f); i < c; i++) out.push({ id: 'dst' + (++n), code: alnum(6), gds: alnum(6), ref: label, status: 'Departure Flight', cancelled: true, pax: [mk('Adult', true)] });
                return out;
            }
            function renderDestPax(f) {
                const sec = $('destPaxSection'), list = $('destPaxList'); if (!f) return;
                const showCancelled = $('destShowCancelled').checked, q = $('detailPaxSearch').value.trim().toLowerCase();
                const all = genDestPnrs(f).filter(p => showCancelled || !p.cancelled);
                const hit = all.filter(p => !q || (p.code + ' ' + p.pax.map(x => x.name + ' ' + x.passport + ' ' + x.ticket).join(' ')).toLowerCase().includes(q));
                const shown = hit.slice(0, 10);
                list.innerHTML = '';
                shown.forEach(p => {
                    const card = pnrCard(p, 'ondest');
                    card.querySelector('.pnr-toggle-icon').addEventListener('click', function () { togglePassengers(this); });
                    if (shown.length > 3) { card.querySelector('.pnr-passengers-container').classList.add('hidden'); card.querySelector('.pnr-toggle-icon i').className = 'fa-solid fa-chevron-right'; }
                    list.appendChild(card);
                });
                if (!shown.length) list.innerHTML = '<div class="tp-empty"><i class="fa-regular fa-folder-open"></i>No passengers booked on this flight' + (q ? ' match your search' : '') + '</div>';
                else if (hit.length > shown.length) list.insertAdjacentHTML('beforeend', '<div class="tp-more"><i class="fa-solid fa-circle-info"></i> Showing the first ' + shown.length + ' of ' + hit.length + ' PNRs. Use the search box to find others.</div>');
                $('destPaxTitle').textContent = 'Passengers already on ' + f.flight;
                $('destPaxCount').textContent = hit.length > shown.length ? shown.length + ' of ' + hit.length : shown.length;
                sec.style.display = $('destHidePax').checked ? 'none' : '';
            }

            // ---------- destination flights ----------
                    function seatsOf(rem) { const m = /(\d+)\/(\d+)/.exec(rem || ''); return m ? { left: +m[1], total: +m[2] } : { left: 0, total: 0 }; }
            function remClass(rem) { const s = seatsOf(rem); if (!s.total) return ''; const r = s.left / s.total; return r <= 0 ? 'low' : r < 0.2 ? 'low' : r < 0.45 ? 'mid' : ''; }
            function pendingPaxCount() { return droppedIds.filter(id => !transferredIds.has(id)).reduce((n, id) => n + ((pnrData.find(p => p.id === id) || { pax: [] }).count || (pnrData.find(p => p.id === id) || { pax: [] }).pax.length), 0); }
            function renderDestinations() {
                const tb = $('destinationRows'), onlySeats = $('onlySeats').checked;
                const MAX_DEST = 10;   // never more than 10 flights in the list
                const matching = destView.filter(f => !onlySeats || seatsOf(f.rem).left > 0), rows = matching.slice(0, MAX_DEST);
                tb.innerHTML = rows.map(f => {
                    const i = destFlights.indexOf(f), s = seatsOf(f.rem), full = s.left <= 0, sel = i === selectedDestIndex;
                    const pct = s.total ? Math.round(s.left / s.total * 100) : 0, cls = remClass(f.rem);
                    return '<tr data-i="' + i + '"' + (sel ? ' class="tp-sel"' : '') + '>' +
                        '<td><button class="tp-select-btn' + (sel ? ' selected' : '') + (full ? ' full' : '') + '" data-select="' + i + '"' + (full ? ' disabled title="No seats available"' : '') + '>' + (full ? 'Full' : sel ? 'Selected' : 'Select') + '</button></td>' +
                        '<td><div class="tp-flightcell"><b>' + esc(f.flight) + '</b><span><button type="button" class="tp-routetxt" data-paxlist="' + i + '" title="Open the flight passenger list">' + esc(f.route) + '</button><small>' + esc(f.time) + '</small></span></div></td>' +
                        '<td class="tp-datecell"><b>' + f.day + '</b>' + f.date + '</td><td>' + esc(f.ac) + '<br><small style="color:#94a3b8;">' + esc(f.reg) + '</small></td>' +
                        '<td><span class="tp-cabin">' + f.cabin + '</span></td><td>' + f.issued + '</td><td>' + f.issuedWl + '</td><td>' + f.confirmed + '</td><td>' + f.options + '</td><td>' + f.wl + '</td>' +
                        '<td class="tp-remcell"><div class="tp-rem ' + cls + '"><b>' + s.left + '</b> / ' + s.total + ' seats</div><div class="tp-meter"><i class="' + cls + '" style="width:' + pct + '%"></i></div><small>' + pct + '% free</small></td></tr>';
                }).join('');
                // same as the Flight List route button: the flight's passenger list in a new tab
                tb.querySelectorAll('[data-paxlist]').forEach(b => b.addEventListener('click', function (ev) {
                    ev.stopPropagation();
                    const f = destFlights[+this.dataset.paxlist]; if (!f) return;
                    window.open('flight-lists.html?paxlist=true&flight=' + encodeURIComponent(f.flight) + '&route=' + encodeURIComponent(f.route) + '&date=' + encodeURIComponent(f.day + ' ' + f.date) + '&fd=' + encodeURIComponent(JSON.stringify({ flight: f.flight, route: f.route, day: f.day, date: f.date, time: f.time, ac: f.ac, reg: f.reg, issued: f.issued, confirmed: f.confirmed, options: f.options, wl: f.wl, rem: f.rem })), '_blank');
                }));
                const empty = rows.length === 0;
                $('destinationEmpty').style.display = empty ? 'block' : 'none';
                $('flightResultsTable').querySelector('table').style.display = empty ? 'none' : '';
                const withSeats = rows.filter(f => seatsOf(f.rem).left > 0).length;
                const scope = route ? 'Same route as original: ' + route : ($('departureAirport').value && $('arrivalAirport').value ? $('departureAirport').value + ' → ' + $('arrivalAirport').value : 'All routes');
                const routeCount = new Set(rows.map(f => f.route)).size;
                $('destSummary').innerHTML = '<span class="tp-rb-chip"><i class="fa-solid fa-route"></i> ' + esc(scope) + '</span>' +
                    '<span class="tp-rb-ok"><i class="fa-solid fa-chair"></i> <b>' + withSeats + '</b> with seats available</span>' +
                    (pendingPaxCount() ? '<span class="tp-rb-pax"><i class="fa-solid fa-users"></i> ' + pendingPaxCount() + ' passenger' + (pendingPaxCount() === 1 ? '' : 's') + ' to place</span>' : '');
            }
            const num = s => parseInt(String(s).split('(')[0], 10) || 0;
            function selectDestination(i) {
                selectedDestIndex = i;
                const f = destFlights[i];
                const seatsMatch = f.rem.match(/(\d+)\/(\d+)/), seatsTotal = seatsMatch ? seatsMatch[2] : '72';
                const dep = f.time.split('→')[0].trim(), [hh, mm] = dep.split(':').map(Number);
                const gmtMin = ((hh * 60 + mm - 360) % 1440 + 1440) % 1440;     // LT is GMT+6
                $('detailAircraft').innerText = f.ac;
                $('detailDeparture').innerText = f.flight;
                $('detailLeg').innerText = f.route.replace('→', '-');
                $('detailLT').innerText = f.date + ' ' + dep;
                $('detailGMT').innerText = String(Math.floor(gmtMin / 60)).padStart(2, '0') + ':' + String(gmtMin % 60).padStart(2, '0');
                $('detailConfirmed').innerText = num(f.confirmed);
                $('detailCancelled').innerText = destCancelCount(f);
                $('detailSeats').innerText = seatsTotal;
                $('detailOccupancy').innerText = seatsOf(f.rem).total ? ((seatsOf(f.rem).total - seatsOf(f.rem).left) / seatsOf(f.rem).total * 100).toFixed(2) : '0';
                $('detailSegmentOnlyNum').innerText = num(f.confirmed);
                $('detailSegmentOnlyOf').innerText = num(f.issuedWl) + ' WL';
                $('detailOptionsNum').innerText = num(f.options);
                $('detailOptionsWl').innerText = num(f.wl) + ' WL';
                renderDestPax(f);
                const dropdown = $('detailLegDropdown'), routeKey = f.route.replace('→', '-').replace(/\s/g, '');
                dropdown.value = Array.from(dropdown.options).some(o => o.value === routeKey) ? routeKey : 'CGP-DAC';

                $('flightResultsTable').style.display = 'none';
                $('destinationSearchBox').style.display = 'none';
                $('flightDetailPanel').classList.add('active');
                $('destBackBtn').style.display = 'inline-flex';
                $('toggleSearchBtn').innerHTML = '<i class="fa-solid fa-eye"></i> Show Search';
                $('destinationSearchBox').classList.add('hidden');
                updateFlow();
            }
            function backToList() {
                $('flightResultsTable').style.display = 'block';
                $('destinationSearchBox').style.display = 'block';
                $('flightDetailPanel').classList.remove('active');
                $('destBackBtn').style.display = 'none';
                $('toggleSearchBtn').innerHTML = '<i class="fa-solid fa-eye-slash"></i> Hide Search';
                $('destinationSearchBox').classList.remove('hidden');
                selectedDestIndex = null;
                renderDestinations(); updateFlow();
            }
                    // ----- flights for any city pair, generated from the fleet (same pair, selected date range) -----
            const MON3 = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'], DAY3 = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
            const BD_AIRPORTS = ['DAC','CGP','CXB','JSR','ZYL','BZL','RJH','SPD','IRD','CLA'];
            const BLOCK_MIN = { CGP: 45, CXB: 55, JSR: 40, ZYL: 50, BZL: 40, RJH: 45, SPD: 50, CCU: 60, KTM: 105, DEL: 165, MAA: 180, SIN: 270, KUL: 240, MCT: 285, BKK: 150, DXB: 330, JED: 420, CAN: 270, DOH: 330 };
            const AC_POOL = {
                ATR:  { ac: 'ATR 72-600', seats: 70,  regs: ['S2-AKA', 'S2-AKB', 'S2-AKC', 'S2-AKD', 'S2-AKE', 'S2-AKF'] },
                B738: { ac: 'Boeing 737-800', seats: 189, regs: ['S2-AHA', 'S2-AHB', 'S2-AHC', 'S2-AHD', 'S2-AHE', 'S2-AHG', 'S2-AHH'] },
                MAX:  { ac: 'Boeing 737-8 MAX', seats: 189, regs: ['S2-AMA', 'S2-AMB'] },
                A330: { ac: 'Airbus A330-300', seats: 436, regs: ['S2-AGA', 'S2-AGB'] },
            };
            function seeded(seed) { let a = 0; for (let i = 0; i < seed.length; i++) a = (a * 31 + seed.charCodeAt(i)) >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
            const pad2 = n => String(n).padStart(2, '0');
            function genFlights(dep, arr, fromD, toD, perDay) {
                const out = [], rnd = seeded(dep + arr), pick = a => a[Math.floor(rnd() * a.length)];
                const foreign = [dep, arr].find(a => !BD_AIRPORTS.includes(a)), other = dep === 'DAC' ? arr : dep;
                const block = BLOCK_MIN[foreign || other] || BLOCK_MIN[arr] || BLOCK_MIN[dep] || 60;
                const domestic = !foreign;
                const kinds = domestic ? ['ATR'] : block > 200 ? ['A330', 'A330', 'B738'] : ['B738', 'B738', 'A330'];   // US-Bangla: ATR on domestic, A330 / 737 on international
                const ALL = ['06:30', '08:00', '09:30', '11:30', '14:00', '16:30', '19:00', '21:30'];
                let slots = ALL.filter(() => rnd() < .75);
                if (slots.length < 4) slots = ALL.slice(0, 5);
                const base = 100 + Math.floor(rnd() * 700), days = Math.min(7, Math.max(1, Math.round((toD - fromD) / 86400000) + 1));
                for (let d = 0; d < days; d++) {
                    const day = new Date(fromD.getFullYear(), fromD.getMonth(), fromD.getDate() + d);
                    slots.slice(0, perDay || 6).forEach(function (hhmm, k) {
                        const kind = AC_POOL[pick(kinds)], r2 = seeded(dep + arr + d + k), total = kind.seats;
                        const [h, m] = hhmm.split(':').map(Number), end = h * 60 + m + block;
                        const left = Math.floor(total * 0.2 * r2()), opt = Math.floor(r2() * 7), confirmed = Math.max(0, total - left - opt);   // at most 20% of the seats are still available
                        const issued = Math.floor(confirmed * (0.6 + r2() * 0.3)), wl = left === 0 ? 1 + Math.floor(r2() * 4) : Math.floor(r2() * 2);
                        out.push({ flight: 'BS' + (base + k * 2 + (dep > arr ? 1 : 0)), route: dep + ' → ' + arr, time: hhmm + ' → ' + pad2(Math.floor(end / 60) % 24) + ':' + pad2(end % 60) + ' LT',
                            day: DAY3[day.getDay()], date: pad2(day.getDate()) + MON3[day.getMonth()] + String(day.getFullYear()).slice(-2), dateObj: day,
                            ac: kind.ac, reg: pick(kind.regs), cabin: 'Y',
                            issued: issued + '(' + Math.floor(r2() * 3) + ')', issuedWl: Math.floor(r2() * 4) + '(' + Math.floor(r2() * 2) + ')', confirmed: confirmed + '(' + Math.floor(r2() * 5) + ')',
                            options: opt + '(' + Math.floor(r2() * 3) + ')', wl: wl + '(' + Math.floor(r2() * 2) + ')',
                            rem: left + '/' + total + ' ' + Math.round((total - left) / total * 100) + '%' });
                    });
                }
                return out;
            }
            function parseCardDate(d) { return new Date(2000 + +d.slice(5, 7), MON3.indexOf(d.slice(2, 5)), +d.slice(0, 2)); }
                    // ----- US-Bangla network: which airports are linked (used to offer related routes next to the original one) -----
            const LINKS = [['DAC','CGP'],['DAC','CXB'],['DAC','JSR'],['DAC','ZYL'],['DAC','BZL'],['DAC','RJH'],['DAC','SPD'],['CGP','CXB'],['CGP','ZYL'],
                ['DAC','CCU'],['DAC','MAA'],['DAC','DEL'],['DAC','KTM'],['DAC','KUL'],['DAC','SIN'],['DAC','BKK'],['DAC','DXB'],['DAC','MCT'],['DAC','JED'],['CGP','DXB'],['CGP','KUL'],['CGP','MCT']];
            const isDomestic = (a, b) => BD_AIRPORTS.includes(a) && BD_AIRPORTS.includes(b);
            const neighbours = a => Array.from(new Set(LINKS.filter(l => l.includes(a)).map(l => l[0] === a ? l[1] : l[0])));
            function routePairs(dep, arr, scopeAll) {
                const pairs = [];
                const add = (d, a, primary) => { if (d && a && d !== a && !pairs.some(p => p.d === d && p.a === a)) pairs.push({ d: d, a: a, primary: primary }); };
                if (dep && arr) {
                    add(dep, arr, true);
                    if (scopeAll) {
                        const dom = isDomestic(dep, arr);
                        add(arr, dep, false);                                                             // return sector
                        neighbours(dep).forEach(x => { if (x !== arr && isDomestic(dep, x) === dom) add(dep, x, false); });   // other routes from the same departure
                        neighbours(arr).forEach(y => { if (y !== dep && isDomestic(y, arr) === dom) add(y, arr, false); });   // other routes into the same arrival
                    }
                } else if (dep) neighbours(dep).forEach(x => add(dep, x, false));
                else if (arr) neighbours(arr).forEach(y => add(y, arr, false));
                return pairs;
            }
            function lockedPair() { const p = route ? route.split('→').map(s => s.trim()) : []; return p.length === 2 && p[0] && p[1] ? p : null; }
            function computeDestinations() {
                const fn = $('destinationFlightNumber').value.trim().toUpperCase(), dep = $('departureAirport').value, arr = $('arrivalAirport').value;
                const from = $('departureDateFrom').value, to = $('departureDateTo').value;
                const fromD = from ? new Date(from + 'T00:00:00') : new Date(), toD = to ? new Date(to + 'T23:59:59') : new Date(fromD.getFullYear(), fromD.getMonth(), fromD.getDate() + 2);
                const lock = lockedPair();   // opened from a flight: only that flight's route is offered
                const pairs = lock ? [{ d: lock[0], a: lock[1], primary: true }] : routePairs(dep, arr, false);
                let list = [];
                pairs.forEach(p => genFlights(p.d, p.a, fromD, toD, 6).forEach(f => { f.same = p.primary; list.push(f); }));
                const pairSet = new Set(pairs.map(p => p.d + '-' + p.a));
                const legacy = legacyFlights.map(function (f) {
                    // sample flights follow US-Bangla's fleet rule (ATR domestic; A330 / 737 international) with consistent figures:
                    // confirmed + options + seats left = total seats (max 20% left)
                    const p = f.route.split('→').map(x => x.trim()), dom = BD_AIRPORTS.includes(p[0]) && BD_AIRPORTS.includes(p[1]);
                    const r = seeded(f.flight + f.date + f.route), kind = dom ? AC_POOL.ATR : AC_POOL[r() < .5 ? 'B738' : 'A330'];
                    const total = kind.seats, left = Math.floor(total * 0.2 * r()), opt = Math.floor(r() * 7), confirmed = Math.max(0, total - left - opt), issued = Math.floor(confirmed * (0.62 + r() * 0.28));
                    return Object.assign({ dateObj: parseCardDate(f.date) }, f, {
                        ac: kind.ac, reg: kind.regs[Math.floor(r() * kind.regs.length)],
                        issued: issued + '(' + Math.floor(r() * 3) + ')', issuedWl: Math.floor(r() * 4) + '(' + Math.floor(r() * 2) + ')',
                        confirmed: confirmed + '(' + Math.floor(r() * 5) + ')', options: opt + '(' + Math.floor(r() * 3) + ')',
                        wl: (left === 0 ? 1 + Math.floor(r() * 4) : Math.floor(r() * 2)) + '(' + Math.floor(r() * 2) + ')',
                        rem: left + '/' + total + ' ' + Math.round((total - left) / total * 100) + '%' });
                }).filter(f => {
                    const p = f.route.split('→').map(s => s.trim());
                    if (pairSet.size ? !pairSet.has(p[0] + '-' + p[1]) : ((dep && p[0] !== dep) || (arr && p[1] !== arr))) return false;
                    if ((from && f.dateObj < new Date(from + 'T00:00:00')) || (to && f.dateObj > new Date(to + 'T23:59:59'))) return false;
                    return true;
                });
                legacy.forEach(l => { const p = l.route.split('→').map(s => s.trim()); l.same = !!(dep && arr && p[0] === dep && p[1] === arr); });
                list = list.concat(legacy.filter(l => !list.some(g => g.flight === l.flight && g.date === l.date && g.route === l.route)));
                if (fn) list = list.filter(f => f.flight.includes(fn));
                // the flight being transferred from is not a destination for itself
                const origDate = date ? date.split(' ')[1] : '';
                list = list.filter(f => !(flightNumber && f.flight === flightNumber && f.date === origDate && f.route === route));
                // the original sector first, then the related routes; by date and departure time within each group
                list.sort((a, b) => (b.same ? 1 : 0) - (a.same ? 1 : 0) || a.dateObj - b.dateObj || a.time.localeCompare(b.time));
                applyDestDelta(list);
                return list;
            }
            function searchDestinations() {
                destFlights = computeDestinations(); destView = destFlights.slice(); selectedDestIndex = null;
                renderDestinations(); updateFlow();
            }
            // pre-fill the search with the original flight's own city pair and date, so its sector's flights appear straight away
            function initDestinationSearch() {
                const parts = route ? route.split('→').map(s => s.trim()) : [];
                if (parts.length === 2) {
                    [['departureAirport', parts[0]], ['arrivalAirport', parts[1]]].forEach(function (x) {
                        const sel = $(x[0]); if (!Array.from(sel.options).some(o => o.value === x[1])) { const o = document.createElement('option'); o.value = x[1]; o.textContent = x[1]; sel.appendChild(o); }
                        sel.value = x[1]; sel.disabled = true; sel.title = 'Fixed to the original flight route';
                    });
                    const ds = date ? date.split(' ')[1] : '', base = ds ? parseCardDate(ds) : new Date(), end = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 2);
                    const iso = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
                    $('departureDateFrom').value = iso(base); $('departureDateTo').value = iso(end);
                }
                searchDestinations();
            }

            // ---------- keep the page exactly as it is across a browser refresh ----------
            // (selected destination flight, search filters, PNRs dropped but not yet transferred)
            const viewKey = 'tpView_' + flightKey + (originPnr ? '|' + originPnr : '');
            let restoring = true;   // stays true during start-up so the saved state is not overwritten before it is restored
            function saveView() {
                if (restoring) return;
                const f = selectedDestIndex !== null ? destFlights[selectedDestIndex] : null;
                const st = { dest: f ? destKey(f) : null, dropped: droppedIds.filter(id => !transferredIds.has(id)),
                    fn: $('destinationFlightNumber').value, from: $('departureDateFrom').value, to: $('departureDateTo').value,
                    onlySeats: $('onlySeats').checked, hidePax: $('destHidePax').checked, showCancelled: $('destShowCancelled').checked,
                    pnrQ: $('pnrSearch').value, pnrCancelled: $('displayCancelled').checked, paxQ: $('detailPaxSearch').value };
                try { localStorage.setItem(viewKey, JSON.stringify(st)); } catch (e) {}
            }
            function addDropped(p) {   // put a PNR in the drop zone (used when the page is restored)
                const dz = $('destinationDropZone'), ph = $('dropZonePlaceholder'); if (ph && dz.contains(ph)) ph.remove();
                const clone = pnrCard(p, 'dropped');
                clone.querySelector('.pnr-toggle-icon').addEventListener('click', function () { togglePassengers(this); });
                clone.querySelector('[data-undo]').addEventListener('click', () => undoDrop(p.id));
                dz.appendChild(clone); droppedIds.push(p.id);
            }
            function restoreView() {
                let st = null; try { st = JSON.parse(localStorage.getItem(viewKey) || 'null'); } catch (e) {}
                if (!st) { restoring = false; saveView(); return; }
                restoring = true;
                if (st.fn !== undefined) $('destinationFlightNumber').value = st.fn;
                if (st.from) $('departureDateFrom').value = st.from;
                if (st.to) $('departureDateTo').value = st.to;
                $('onlySeats').checked = $('onlySeatsDetail').checked = !!st.onlySeats;
                $('destHidePax').checked = !!st.hidePax; $('destShowCancelled').checked = !!st.showCancelled;
                $('pnrSearch').value = st.pnrQ || ''; $('displayCancelled').checked = !!st.pnrCancelled; $('detailPaxSearch').value = st.paxQ || '';
                searchDestinations();
                (st.dropped || []).forEach(id => { const p = pnrData.find(x => x.id === id); if (p && !droppedIds.includes(id)) addDropped(p); });
                if (droppedIds.length) pnrTransferred = true;
                renderPnrList();
                if (st.dest) { const i = destFlights.findIndex(f => destKey(f) === st.dest); if (i >= 0) selectDestination(i); }
                restoring = false;
                updateFlow();
            }

            // ---------- progress, action bar ----------
            function updateFlow() {
                const ticked = document.querySelectorAll('#originalPassengerList .pnr-header-checkbox:checked').length;
                const s1 = ticked > 0 || droppedIds.length > 0, s2 = selectedDestIndex !== null, s3ready = s1 && s2 && transferredIds.size > 0 && !pnrTransferred;   // step 3 turns green once the transfer is confirmed
                const steps = document.querySelectorAll('#tpSteps .tp-step');
                [s1, s2, s3ready].forEach((done, i) => { steps[i].classList.toggle('done', done); steps[i].classList.remove('active'); });
                const firstOpen = [s1, s2, s3ready].findIndex(x => !x); if (firstOpen >= 0) steps[firstOpen].classList.add('active');
                const f = selectedDestIndex !== null ? destFlights[selectedDestIndex] : null;
                const paxMoving = droppedIds.reduce((n, id) => n + (pnrData.find(p => p.id === id) || { pax: [] }).pax.length, 0);
                $('tpActionInfo').innerHTML = (droppedIds.length
                    ? '<b>' + droppedIds.length + ' PNR' + (droppedIds.length === 1 ? '' : 's') + '</b> · <b>' + paxMoving + '</b> passenger' + (paxMoving === 1 ? '' : 's')
                    : 'No PNR dropped yet') +
                    ' <i class="fa-solid fa-arrow-right tp-arrow"></i> ' + (f ? '<b>' + esc(f.flight) + '</b> ' + esc(f.route) + ' · ' + esc(f.date) : 'No destination flight selected');
                $('transferBtn').classList.toggle('active', pnrTransferred);
                saveView();
            }

            // ---------- transfer modal (rules unchanged) ----------
            function openTransferModal() {
                if (selectedDestIndex === null) { toast('Please select a destination flight first.', 'warn'); return; }
                if (!pnrTransferred) { toast('Please drag PNR(s) to destination before transfer.', 'warn'); return; }
                const f = destFlights[selectedDestIndex], pending = droppedIds.filter(id => !transferredIds.has(id));
                $('modalRecap').innerHTML = '<span><i class="fa-solid fa-ticket"></i> ' + pending.length + ' PNR' + (pending.length === 1 ? '' : 's') + '</span><span><i class="fa-solid fa-plane"></i> ' + esc(f.flight) + ' · ' + esc(f.route) + '</span><span><i class="fa-regular fa-calendar"></i> ' + esc(f.date) + '</span>';
                $('transferModal').style.display = 'flex';
            }
            function closeTransferModal() { $('transferModal').style.display = 'none'; }
            function confirmTransfer() {
                const sendEmail = $('sendEmailCheckbox').checked, reasonText = $('transferReasonInput').value;
                const reasonDropdown = $('transferReasonDropdown').value, allowOverbooking = $('allowOverbookingCheckbox').checked;
                const f = destFlights[selectedDestIndex];
                const seatsLeft = seatsOf(f.rem).left, paxMoving = pendingPaxCount();
                if (!allowOverbooking && paxMoving > seatsLeft) { toast('Only ' + seatsLeft + ' seat' + (seatsLeft === 1 ? '' : 's') + ' left on ' + f.flight + ' for ' + paxMoving + ' passenger' + (paxMoving === 1 ? '' : 's') + '. Tick overbooking or pick another flight.', 'warn'); return; }
                const pending = droppedIds.filter(id => !transferredIds.has(id));
                const movedPnrs = pending.map(id => pnrData.find(p => p.id === id)).filter(Boolean);
                addLog(f, pending, reasonDropdown, reasonText, sendEmail, allowOverbooking);
                pending.forEach(id => {
                    transferredIds.add(id);
                    const card = document.querySelector('#destinationDropZone [data-pnr-id="' + id + '"]');
                    if (card) { const b = card.querySelector('[data-state]'); if (b) b.style.display = ''; const u = card.querySelector('[data-undo]'); if (u) u.remove(); }
                });
                pnrTransferred = false;
                closeTransferModal();
                syncAfterTransfer(f, movedPnrs, pending);   // Flight List figures, seat counts and moved bookings are updated
                updateFlow();
                toast('Transfer confirmed to ' + f.flight + ' (' + f.route + ').');
            }
            function addLog(f, pendingIds, reason, reasonText, email, overbook) {
                const entry = { ids: pendingIds.map(id => pnrData.find(p => p.id === id).code).join(', '), flight: f.flight, route: f.route, date: f.date, reason: reason, reasonText: reasonText, email: email, overbook: overbook, at: new Date().toLocaleString() };
                if (tpState) { tpState.log = (tpState.log || []).concat([entry]); tpStore.write(tpState); }
                renderLogEntry(entry);
            }

    // ---------- page population ----------
            function populateOriginalFlightDetails() {
                if (flightNumber) $('flightNumberDisplay').textContent = flightNumber;
                if (route) { $('originalFlightRoute').textContent = route; const o = $('currentLegOption'); if (o) { o.textContent = route.replace(/\s*→\s*/, ' - '); $('legSelect').value = o.textContent; } }
                if (time) $('originalFlightTime').textContent = time;
                if (date) {
                    let formatted = date;
                    if (!date.includes(',')) { const p = date.split(' '); if (p.length >= 2) formatted = p[0] + ', ' + p[1].substring(0, 2) + ' ' + p[1].substring(2, 5) + ' 20' + p[1].substring(5, 7); }
                    $('originalFlightDate').textContent = formatted;
                }
                if (aircraft) $('originalFlightAircraft').textContent = aircraft;
                if (capacity) $('totalSeats').textContent = capacity;
                if (loadFactor) $('occupancyPercentage').textContent = loadFactor;
                if (booked) $('confirmedPassengers').textContent = booked;
                if (ticketed) $('onSegment').textContent = ticketed || '0';
                if (notTicketed) $('optionsCount').textContent = notTicketed || '0';
                if (voided) { $('cancelledPassengers').textContent = voided || '0'; $('cancelledSegments').textContent = voided || '0'; }
                // departure in local time (GMT+6) and in GMT
                const dm = /(\d{2})([A-Za-z]{3})(\d{2})/.exec(date || ''), tm = /(\d{1,2}):(\d{2})/.exec(time || ''), MM = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
                if (dm && tm && MM.indexOf(dm[2].toUpperCase()) >= 0) {
                    const p2 = n => String(n).padStart(2, '0'), mins = (+tm[1]) * 60 + (+tm[2]), g = ((mins - 360) % 1440 + 1440) % 1440;
                    $('originalFlightLT').textContent = dm[1] + '/' + p2(MM.indexOf(dm[2].toUpperCase()) + 1) + '/20' + dm[3] + ' ' + p2(+tm[1]) + ':' + tm[2];
                    $('originalFlightGMT').textContent = p2(Math.floor(g / 60)) + ':' + p2(g % 60);
                }
            }
            function applyPnrContext() {
                if (!originPnr) return;
                const backBtn = $('backToListBtn'); if (backBtn) backBtn.innerHTML = '<i class="fa-solid fa-arrow-left"></i> Back to PNR';
                const total = (parseInt(originAdults, 10) || 0) + (parseInt(originChildren, 10) || 0) + (parseInt(originInfants, 10) || 0);
                if (total > 0) $('transferSummary').innerHTML = '<span class="tp-sum tp-sum-total"><i class="fa-solid fa-users"></i> Total: <b>' + total + '</b></span><span class="tp-sum">Adults: <b>' + (originAdults || 0) + '</b></span><span class="tp-sum">Children: <b>' + (originChildren || 0) + '</b></span><span class="tp-sum">Infants: <b>' + (originInfants || 0) + '</b></span>';
                if (originPaxName) {
                    pnrData = [{ id: originPnr, code: originPnr, gds: '', status: 'Departure Flight', cancelled: false, pax: [
                        { name: originPaxName, dob: '', passport: '', agency: originAgency || 'Travel Agency', flight: 'Departure Flight', ticket: '', state: 'Option (HK)', type: originPaxType + ' : ' + (originFareBasis || ''), cabin: cabinName || 'Y - Economy' }] }];
                    if (total > 0) pnrData[0].count = total;   // header shows the party size passed in
                }
            }
            function goBackToFlightList() {
                window.close();   // try closing the tab; fall back to navigating
                setTimeout(function () { location.href = originPnr ? ('../PSS Admin Module/users.html?page=new-pnr&agency=' + encodeURIComponent(originAgency || '')) : 'flight-lists.html'; }, 100);
            }

            // ---------- wiring ----------
            const sidebar = $('sidebar'), sidebarToggle = $('sidebarToggle');
            sidebarToggle.addEventListener('click', function (e) {
                e.preventDefault(); sidebar.classList.toggle('collapsed');
                const icon = e.currentTarget.querySelector('i');
                icon.className = sidebar.classList.contains('collapsed') ? icon.className.replace('fa-chevron-left', 'fa-chevron-right') : icon.className.replace('fa-chevron-right', 'fa-chevron-left');
                localStorage.setItem('sidebarCollapsed', sidebar.classList.contains('collapsed'));
            });
            if (localStorage.getItem('sidebarCollapsed') === 'true') { sidebar.classList.add('collapsed'); sidebarToggle.querySelector('i').classList.replace('fa-chevron-left', 'fa-chevron-right'); }
            const ancillaryTrigger = $('ancillaryTrigger'), expandIconBtn = $('expandIconBtn'), ancillarySubmenuItems = $('ancillarySubmenuItems');
            if (ancillaryTrigger && expandIconBtn && ancillarySubmenuItems) {
                expandIconBtn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); const x = ancillaryTrigger.getAttribute('aria-expanded') === 'true'; ancillaryTrigger.setAttribute('aria-expanded', !x); ancillarySubmenuItems.classList.toggle('expanded', !x); });
            }
            $('adminButton').addEventListener('click', () => { location.href = '../PSS Admin Module/homepage.html'; });

            AIRPORTS.forEach(a => { ['departureAirport', 'arrivalAirport'].forEach(id => { const o = document.createElement('option'); o.value = a[0]; o.textContent = a[1] + ' - ' + a[0]; $(id).appendChild(o); }); });
            $('backToListBtn').addEventListener('click', goBackToFlightList);
            $('toggleFlightDetailsBtn').addEventListener('click', toggleFlightDetails);
            $('toggleSearchBtn').addEventListener('click', toggleSearchBox);
            $('destBackBtn').addEventListener('click', backToList);
            $('selectAllPnr').addEventListener('change', function () { toggleSelectAll(this); });
            $('displayCancelled').addEventListener('change', renderPnrList);
            // the two 'Only flights with seats' boxes (list bar and selected-flight panel) always agree
            ['onlySeats', 'onlySeatsDetail'].forEach(id => $(id).addEventListener('change', function () { ['onlySeats', 'onlySeatsDetail'].forEach(o => { $(o).checked = this.checked; }); renderDestinations(); }));
            $('pnrSearch').addEventListener('input', renderPnrList);
            $('searchDestinationBtn').addEventListener('click', searchDestinations);
            $('resetDestinationBtn').addEventListener('click', function () {
                $('destinationFlightNumber').value = '';
                if (lockedPair()) initDestinationSearch();   // route stays the original one; dates return to the original date window
                else { ['departureAirport', 'arrivalAirport', 'departureDateFrom', 'departureDateTo'].forEach(id => $(id).value = ''); searchDestinations(); }
            });
            $('destinationFlightNumber').addEventListener('keydown', e => { if (e.key === 'Enter') searchDestinations(); });
            $('destinationRows').addEventListener('click', function (e) { const b = e.target.closest('[data-select]'); if (b) selectDestination(+b.dataset.select); });
            $('detailClearBtn').addEventListener('click', function () { $('detailPaxSearch').value = ''; filterDropped(); });
            $('detailPaxSearch').addEventListener('input', filterDropped);
            $('destShowCancelled').addEventListener('change', () => { if (selectedDestIndex !== null) renderDestPax(destFlights[selectedDestIndex]); });
            $('destHidePax').addEventListener('change', () => { $('destPaxSection').style.display = $('destHidePax').checked ? 'none' : ''; });
            function filterDropped() { if (selectedDestIndex !== null) renderDestPax(destFlights[selectedDestIndex]); const q = $('detailPaxSearch').value.trim().toLowerCase(); document.querySelectorAll('#destinationDropZone .tp-pnr').forEach(c => { c.style.display = !q || c.textContent.toLowerCase().includes(q) ? '' : 'none'; }); }
            ['destinationFlightSection', 'destinationDropZone'].forEach(id => { const el = $(id); el.addEventListener('dragover', handleDragOver); el.addEventListener('dragleave', e => { if (!el.contains(e.relatedTarget)) clearDragOver(); }); el.addEventListener('drop', e => { if (id === 'destinationDropZone') e.stopPropagation(); handleDropOnZone(e); }); });
            $('transferBtn').addEventListener('click', openTransferModal);
            ['destinationFlightNumber', 'departureDateFrom', 'departureDateTo', 'pnrSearch', 'displayCancelled', 'destHidePax', 'destShowCancelled', 'onlySeats', 'onlySeatsDetail', 'detailPaxSearch'].forEach(id => ['input', 'change'].forEach(ev => $(id).addEventListener(ev, saveView)));
            $('cancelTransferBtn').addEventListener('click', closeTransferModal);
            $('confirmTransferBtn').addEventListener('click', confirmTransfer);
            $('transferModal').addEventListener('click', e => { if (e.target === $('transferModal')) closeTransferModal(); });

            document.addEventListener('DOMContentLoaded', function () {
                populateOriginalFlightDetails();
                applyPnrContext();
                loadFlightPnrs();   // bookings follow the Flight List figures of this flight
                renderPnrList();
                initDestinationSearch();
                restoreView();   // after a refresh: same flight selected, same filters, same dropped PNRs
                updateFlow();
            });
        })();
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
}
