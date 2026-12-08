/* ===== View router: offer-template.html?view=<name> ===== */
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
            (function() {
                // ----- UPDATED DATA ARRAYS -----
                // 1. Expanded City Pairs (US-Bangla operates these)
                const cityPairsData = [
                    "All", "DAC - CGP", "DAC - JSR", "DAC - CXB", "DAC - SPD", "DAC - RJH",
                    "DAC - ZYL", "DAC - BZL", "CGP - JSR", "DAC - BKK", "DAC - KTM",
                    "DAC - MCT", "DAC - AUH", "DAC - SHJ", "DAC - DXB", "DAC - DOH",
                    "DAC - KWI", "DAC - RUH", "DAC - JED", "DAC - SIN", "DAC - KUL",
                    "DAC - HKG", "DAC - CAN", "DAC - CCU", "DAC - DEL", "DAC - BOM"
                ];
                // 2. Expanded Aircraft Types
                const aircraftTypesData = [
                    "All", "Airbus A330-300", "Boeing 737-800", "Boeing 737 MAX 8", "Boeing 737-900ER",
                    "ATR 72-600", "ATR 42-600", "Bombardier Q400", "Airbus A320-200",
                    "Airbus A321-200", "Boeing 787-8", "Boeing 787-9", "Embraer E190"
                ];
                // 3. Updated Code Share Types
                const codeShareTypesData = [
                    "All",
                    "Code share marketing block seat",
                    "Code share marketing free flow",
                    "Code share operating block seat",
                    "Code share operating free flow",
                    "Wet Lease"
                ];

                const historyUsers = ["devadmin", "admin", "super admin", "Afrin MS", "John Doe"];

                // Core data
                let offerTemplatesData = [];
                let activityLogData = [];
                let currentPage = 1;
                const rowsPerPage = 15;
                let filteredData = [];
                let currentEditId = null;
                let currentDeleteId = null;
                let currentDuplicateId = null;

                // ----- Helper functions -----
                function generateActivityLogData(count) {
                    let arr = [];
                    const actions = ['Creation', 'Modification', 'Deletion', 'Status Change'];
                    const users = ['devadmin', 'admin', 'super admin', 'Afrin MS', 'John Doe', 'shahin.ahmed', 'nasrin.sultana', 'rakib.hasan', 'farzana.khan', 'sohel.rahman'];
                    const now = new Date();
                
                    for (let i = 0; i < count; i++) {
                        let d = new Date(now);
                        d.setDate(d.getDate() - Math.floor(Math.random() * 90));
                        d.setHours(Math.floor(Math.random() * 24));
                        d.setMinutes(Math.floor(Math.random() * 60));
                    
                        let act = actions[Math.floor(Math.random() * actions.length)];
                        let user = users[Math.floor(Math.random() * users.length)];
                        let t = offerTemplatesData.length ? offerTemplatesData[Math.floor(Math.random() * offerTemplatesData.length)] : { name: 'Sample Template', id: 101, category: 'B737' };
                    
                        let details = '';
                        switch(act) {
                            case 'Creation':
                                details = `Created new template "${t.name}" with ID ${t.id}`;
                                break;
                            case 'Modification':
                                details = `Modified template "${t.name}" - Updated ${Math.random() > 0.5 ? 'category' : 'status'}`;
                                break;
                            case 'Deletion':
                                details = `Deleted template "${t.name}"`;
                                break;
                            case 'Status Change':
                                details = `Changed status of "${t.name}" to ${t.status}`;
                                break;
                        }
                    
                        arr.push({
                            id: i + 1,
                            date: d,
                            formattedDate: d.toLocaleDateString('en-GB', {
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                            }).replace(',', ''),
                            user: user,
                            action: act,
                            template: t.name,
                            templateId: t.id,
                            templateCategory: t.category || '-',
                            details: details
                        });
                    }
                    return arr.sort((a, b) => b.date - a.date);
                }

                function initializeSampleData() {
                    if (offerTemplatesData.length === 0) {
                        offerTemplatesData = [
                            { id: 101, name: 'BS321 INT DAC-CGP-MCT', category: 'Boeing 737-800', aircraft: 'Boeing 737-800', status: 'active' },
                            { id: 102, name: 'CGP-Domestic BOEING', category: 'Boeing 737-800', aircraft: 'Boeing 737-800', status: 'active' },
                            { id: 103, name: 'BS217 / 218 S2 AJD', category: 'Eid Flight', aircraft: 'Boeing 737-800', status: 'deactivated' },
                            { id: 104, name: 'BS307 DAC-SIN', category: 'DHC-8 Q400', aircraft: 'DHC-8 Q400', status: 'active' },
                            { id: 105, name: 'BS308 SIN-DAC', category: 'BOEING-738', aircraft: 'Boeing 737-800', status: 'deactivated' },
                            { id: 106, name: 'BS201 INTL DAC CCU', category: 'Boeing 737-800', aircraft: 'Boeing 737-800', status: 'active' },
                            { id: 107, name: 'CGP 2024', category: 'Seasonal', aircraft: 'ATR72-600', status: 'active' },
                            { id: 108, name: 'JSR 2024', category: 'ATR72-600', aircraft: 'ATR72-600', status: 'deactivated' },
                            { id: 109, name: 'BS334 DOH-CGP/DAC', category: 'DOH-DAC/CGP', status: 'active' },
                            { id: 110, name: 'MLE BS337', category: 'Summer Holiday', aircraft: 'Boeing 737-800', status: 'active' },
                            { id: 111, name: 'MLE-DAC BS338', category: '', aircraft: 'Boeing 737-800', status: 'deactivated' },
                            { id: 112, name: 'BS-333 Domestic CGP', category: 'BOEING-737', aircraft: 'Boeing 737-800', status: 'active' },
                            { id: 113, name: 'S2AJE AJF BS321 INTL DAC-CGP-MCT', category: 'Eid Flight', aircraft: 'Boeing 737-800', status: 'active' },
                            { id: 114, name: 'S2-AJE/AJF BS346', category: 'SHJ-DAC', status: 'deactivated' },
                            { id: 115, name: 'S2-AJE/AJF BS201 Dhaka-Kolkata', category: 'DAC-CCU', status: 'active' },
                            { id: 116, name: 'DAC-CAN ALL ECO', category: 'Boeing 737-800', aircraft: 'Boeing 737-800', status: 'active' },
                            { id: 117, name: '307 E & F DAC-SIN 2023', category: 'Seasonal', aircraft: 'Boeing 737-800', status: 'deactivated' },
                            { id: 118, name: 'DAC-DXB/SHJ/AUH A330', category: 'UAE', aircraft: 'Airbus A330-300', status: 'active' },
                            { id: 119, name: 'MLE BS337 S2-AJE/AJF-ADDITIONAL', category: '', aircraft: 'Boeing 737-800', status: 'deactivated' },
                            { id: 120, name: 'AUH DAC/CGP-ALL ECO', category: 'Eid Flight', aircraft: 'Boeing 737-800', status: 'active' }
                        ];
                    }
                    activityLogData = generateActivityLogData(30);
                }

                // One-time update: sample templates get a mix of category names (event/season, aircraft, route, region, or blank),
                // like the reference system. The old aircraft value stays in ircraft for the Aircraft Types filter.
                function migrateTemplateCategories() {
                    if (localStorage.getItem('offerTemplatesCategoryV3')) return;
                    const NEW = { 'BS217 / 218 S2 AJD': 'Eid Flight', 'MLE-DAC BS338': '', 'S2-AJE/AJF BS201 Dhaka-Kolkata': 'DAC-CCU', 'CGP-Domestic BOEING': 'Boeing 737-800', 'S2-AJE/AJF BS346': 'SHJ-DAC', 'BS-333 Domestic CGP': 'BOEING-737', 'BS308 SIN-DAC': 'BOEING-738', 'MLE BS337': 'Summer Holiday', 'CGP 2024': 'Seasonal', '307 E & F DAC-SIN 2023': 'Seasonal', 'BS307 DAC-SIN': 'DHC-8 Q400', 'AUH DAC/CGP-ALL ECO': 'Eid Flight', 'S2AJE AJF BS321 INTL DAC-CGP-MCT': 'Eid Flight', 'DAC-CAN ALL ECO': 'Boeing 737-800', 'BS334 DOH-CGP/DAC': 'DOH-DAC/CGP', 'BS201 INTL DAC CCU': 'Boeing 737-800', 'DAC-DXB/SHJ/AUH A330': 'UAE', 'JSR 2024': 'ATR72-600', 'BS321 INT DAC-CGP-MCT': 'Boeing 737-800', 'MLE BS337 S2-AJE/AJF-ADDITIONAL': '' };
                    const OLD_AIRCRAFT = ['Boeing 737-800', 'ATR72-600', 'B 738 ALL ECONOMY', 'DHC-8 Q400'];
                    offerTemplatesData.forEach(o => {
                        if (NEW[o.name] === undefined) return;
                        if (!o.aircraft && OLD_AIRCRAFT.includes(o.category)) o.aircraft = o.category === 'B 738 ALL ECONOMY' ? 'Boeing 737-800' : o.category;
                        if (!o.aircraft && o.name.indexOf('A330') > -1) o.aircraft = 'Airbus A330-300';
                        if (!o.aircraft && o.name === 'BS307 DAC-SIN') o.aircraft = 'DHC-8 Q400';
                        o.category = NEW[o.name];
                    });
                    localStorage.setItem('offerTemplatesData', JSON.stringify(offerTemplatesData));
                    localStorage.setItem('offerTemplatesCategoryV3', '1');
                }

                const DATA_VERSION = 'v3_inactive_status';
                function loadDataFromStorage() {
                    let savedVersion = localStorage.getItem('offerTemplatesDataVersion');
                    let saved = localStorage.getItem('offerTemplatesData');
                    if (saved && savedVersion === DATA_VERSION) {
                        offerTemplatesData = JSON.parse(saved);
                        migrateTemplateCategories();
                    } else {
                        // Clear old data and reinitialize with new 20-offer dataset
                        localStorage.removeItem('offerTemplatesData');
                        localStorage.removeItem('activityLogData');
                        initializeSampleData();
                        localStorage.setItem('offerTemplatesDataVersion', DATA_VERSION);
                        localStorage.setItem('offerTemplatesCategoryV3', '1');
                    }
                
                    // Load or initialize activity log
                    let savedLog = localStorage.getItem('activityLogData');
                    if (savedLog) {
                        // Cap to 30 most-recent entries (handles older 150-entry caches)
                        activityLogData = JSON.parse(savedLog).slice(0, 30);
                        // Convert date strings back to Date objects
                        activityLogData.forEach(item => {
                            item.date = new Date(item.date);
                        });
                    } else {
                        activityLogData = generateActivityLogData(30);
                        saveActivityLogToStorage();
                    }
                }

                function saveDataToStorage() {
                    localStorage.setItem('offerTemplatesData', JSON.stringify(offerTemplatesData));
                    localStorage.setItem('offerTemplatesDataVersion', DATA_VERSION);
                    // Regenerate activity log with updated template names
                    activityLogData = generateActivityLogData(30);
                    saveActivityLogToStorage();
                }

                function saveActivityLogToStorage() {
                    localStorage.setItem('activityLogData', JSON.stringify(activityLogData));
                }

                // ----- Keep each template's Settings / Restrictions data attached to the template itself -----
                // Those pages store their data under "offerTemplate_<id>_*". Ids are renumbered after every add / delete / duplicate,
                // so the stored keys must move with the template (otherwise data silently jumps to a different template).
                function templateStorageKeys(id) {
                    const prefix = `offerTemplate_${id}_`, keys = [];
                    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(prefix)) keys.push(k); }
                    return keys;
                }
                function removeTemplateKeys(id) { templateStorageKeys(id).forEach(k => localStorage.removeItem(k)); }
                function copyTemplateKeys(fromId, toId) {
                    removeTemplateKeys(toId);
                    templateStorageKeys(fromId).forEach(k => localStorage.setItem(`offerTemplate_${toId}_` + k.slice(`offerTemplate_${fromId}_`.length), localStorage.getItem(k)));
                }
                function migrateTemplateKeys(moves) {   // moves: [[oldId, newId], ...]
                    if (!moves.length) return;
                    const carried = [];
                    moves.forEach(([from, to]) => templateStorageKeys(from).forEach(k => carried.push({ to, suffix: k.slice(`offerTemplate_${from}_`.length), value: localStorage.getItem(k) })));
                    moves.forEach(([from]) => removeTemplateKeys(from));
                    carried.forEach(c => localStorage.setItem(`offerTemplate_${c.to}_${c.suffix}`, c.value));
                }

                function renumberIds() {
                    offerTemplatesData.sort((a, b) => a.id - b.id);
                    const moves = [];
                    offerTemplatesData.forEach((t, idx) => { const newId = 101 + idx; if (t.id !== newId) moves.push([t.id, newId]); t.id = newId; });
                    try { migrateTemplateKeys(moves); } catch (e) {}
                    saveDataToStorage();
                }

                function getNextId() {
                    return offerTemplatesData.length ? Math.max(...offerTemplatesData.map(t => t.id)) + 1 : 101;
                }

                // ----- NEW Dropdown system -----
                const sfbDropdownState = {
                    cityPairs:   { selected: new Set(), data: cityPairsData },
                    aircraft:    { selected: new Set(), data: aircraftTypesData },
                    codeShare:   { selected: new Set(), data: codeShareTypesData }
                };

                function buildSfbDropdown(key, listId, searchId, triggerLabelId, triggerId) {
                    const state = sfbDropdownState[key];
                    const listEl = document.getElementById(listId);
                    const searchEl = searchId ? document.getElementById(searchId) : null;

                    function renderOptions(filter) {
                        listEl.innerHTML = '';
                        const q = (filter || '').toLowerCase();
                        state.data.forEach(item => {
                            if (item === 'All') return;
                            if (q && !item.toLowerCase().includes(q)) return;
                            const opt = document.createElement('div');
                            opt.className = 'sfb-dd-option' + (state.selected.has(item) ? ' selected' : '');
                            opt.dataset.value = item;
                            opt.innerHTML = `<span>${item}</span><div class="sfb-dd-check"><i class="fa-solid fa-check"></i></div>`;
                            opt.onclick = (e) => {
                                e.stopPropagation();
                                state.selected.has(item) ? state.selected.delete(item) : state.selected.add(item);
                                opt.classList.toggle('selected', state.selected.has(item));
                                updateSfbTrigger(key, triggerLabelId);
                                // For code share: close on select
                                if (key === 'codeShare') closeSfbDropdown(key);
                            };
                            listEl.appendChild(opt);
                        });
                    }

                    renderOptions('');
                    if (searchEl) {
                        searchEl.addEventListener('input', (e) => { e.stopPropagation(); renderOptions(e.target.value); });
                        searchEl.addEventListener('click', (e) => e.stopPropagation());
                    }

                    // Select All / Clear buttons
                    const selAllId  = key === 'cityPairs' ? 'sfbCityPairsSelAll'  : key === 'aircraft' ? 'sfbAircraftSelAll'  : null;
                    const deselAllId = key === 'cityPairs' ? 'sfbCityPairsDeselAll' : key === 'aircraft' ? 'sfbAircraftDeselAll' : null;
                    if (selAllId) {
                        document.getElementById(selAllId).onclick = (e) => {
                            e.stopPropagation();
                            state.data.forEach(item => { if (item !== 'All') state.selected.add(item); });
                            renderOptions(searchEl ? searchEl.value : '');
                            updateSfbTrigger(key, triggerLabelId);
                        };
                        document.getElementById(deselAllId).onclick = (e) => {
                            e.stopPropagation();
                            state.selected.clear();
                            renderOptions(searchEl ? searchEl.value : '');
                            updateSfbTrigger(key, triggerLabelId);
                        };
                    }

                    // Toggle trigger
                    const trigger = document.getElementById(triggerId);
                    trigger.onclick = (e) => {
                        e.stopPropagation();
                        const isOpen = trigger.classList.contains('active');
                        closeAllSfbDropdowns();
                        if (!isOpen) openSfbDropdown(key, trigger);
                    };
                }

                const sfbDropdownKeys = {
                    cityPairs: { triggerId: 'sfbCityPairsTrigger', menuId: 'sfbCityPairsMenu' },
                    aircraft:  { triggerId: 'sfbAircraftTrigger',  menuId: 'sfbAircraftMenu' },
                    codeShare: { triggerId: 'sfbCodeShareTrigger',  menuId: 'sfbCodeShareMenu' }
                };

                function openSfbDropdown(key, trigger) {
                    const { menuId } = sfbDropdownKeys[key];
                    trigger.classList.add('active');
                    document.getElementById(menuId).classList.add('open');
                }

                function closeSfbDropdown(key) {
                    const { triggerId, menuId } = sfbDropdownKeys[key];
                    document.getElementById(triggerId).classList.remove('active');
                    document.getElementById(menuId).classList.remove('open');
                }

                function closeAllSfbDropdowns() {
                    Object.keys(sfbDropdownKeys).forEach(k => closeSfbDropdown(k));
                }

                function updateSfbTrigger(key, labelId) {
                    const state = sfbDropdownState[key];
                    const label = document.getElementById(labelId);
                    const sz = state.selected.size;
                    if (sz === 0) {
                        label.className = 'dd-label';
                        label.textContent = 'Nothing selected';
                    } else if (sz === 1) {
                        label.className = 'dd-label has-value';
                        label.textContent = Array.from(state.selected)[0];
                    } else {
                        label.className = 'dd-label has-value';
                        label.innerHTML = `${sz} selected <span class="sfb-dd-badge">${sz}</span>`;
                    }
                    if (typeof scheduleFilter === 'function') scheduleFilter();
                }

                function initDropdowns() {
                    buildSfbDropdown('cityPairs', 'sfbCityPairsList', 'sfbCityPairsSearch', 'sfbCityPairsLabel', 'sfbCityPairsTrigger');
                    buildSfbDropdown('aircraft',  'sfbAircraftList',  'sfbAircraftSearch',  'sfbAircraftLabel',  'sfbAircraftTrigger');
                    buildSfbDropdown('codeShare', 'sfbCodeShareList', null,                 'sfbCodeShareLabel', 'sfbCodeShareTrigger');

                    // Close dropdowns when clicking outside
                    document.addEventListener('click', closeAllSfbDropdowns);
                }

                // legacy stub so old references don't crash
                function updateDropdownDisplay() {}

                // ----- Filtering -----
                const lc = v => String(v == null ? '' : v).toLowerCase();
                const splitTokens = v => String(v || '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean);
                const $el = id => document.getElementById(id);

                // Sample data has no usage / load-factor info yet, so give every template defaults (kept once set).
                function normalizeTemplates() {
                    offerTemplatesData.forEach(o => {
                        if (o.loadFactorFrom == null || o.loadFactorTo == null) {
                            const from = (o.id * 7) % 40;
                            o.loadFactorFrom = from;
                            o.loadFactorTo = Math.min(100, from + 40 + (o.id % 4) * 10);
                        }
                        if (o.used === undefined) o.used = (o.id % 3 !== 0);
                    });
                }

                // What offer-template.html?view=restrictions saved for a template (aircraft, city pairs, flights, partners, code share)
                function readRestrictions(id) {
                    const get = k => { try { return JSON.parse(localStorage.getItem(`offerTemplate_${id}_${k}`)); } catch (e) { return null; } };
                    const r = { aircraft: get('aircraft'), cityPairs: get('cityPairs'), flightNumbers: get('flightNumbers'), partners: get('partners'), codeShare: get('codeShare') };
                    r.any = Object.keys(r).some(k => Array.isArray(r[k]) && r[k].length);
                    return r;
                }
                const namesOf = arr => (Array.isArray(arr) ? arr : []).map(x => lc(x && x.name));

                function isUsedTemplate(o, rc) { return !!o.used || rc.any; }

                function applyFilters() {
                    normalizeTemplates();
                    const cache = {};
                    const rcOf = o => cache[o.id] || (cache[o.id] = readRestrictions(o.id));
                    let list = [...offerTemplatesData];

                    const statusVal = $el('statusFilter').value;
                    if (statusVal) list = list.filter(o => o.status === statusVal);

                    const categoryVal = $el('categoryFilter').value;
                    if (categoryVal) list = list.filter(o => (o.category || '') === categoryVal);

                    const q = lc($el('searchFilter').value.trim());
                    if (q) list = list.filter(o => String(o.id).includes(q) || lc(o.name).includes(q) || lc(o.category).includes(q));

                    const idTokens = splitTokens($el('idFilter').value.replace(/\s+/g, ','));
                    if (idTokens.length) list = list.filter(o => idTokens.some(tok => {
                        const m = tok.match(/^(\d+)\s*-\s*(\d+)$/);
                        return m ? (o.id >= +m[1] && o.id <= +m[2]) : String(o.id).includes(tok);
                    }));

                    const nameVal = lc($el('nameFilter').value.trim());
                    if (nameVal) list = list.filter(o => lc(o.name).includes(nameVal));

                    const flights = splitTokens($el('flightListFilter').value).map(lc);
                    if (flights.length) list = list.filter(o => {
                        const rc = rcOf(o), hay = [lc(o.name), ...namesOf(rc.flightNumbers), ...(Array.isArray(rc.flightNumbers) ? rc.flightNumbers.map(f => lc(f.flightNumber)) : [])];
                        return flights.some(f => hay.some(h => h.includes(f)));
                    });

                    const code = lc($el('airlineCode').value.trim()), nums = splitTokens($el('flightNumbers').value).map(lc);
                    if (code || nums.length) list = list.filter(o => {
                        const rc = rcOf(o), hay = [lc(o.name), ...namesOf(rc.partners), ...namesOf(rc.flightNumbers), ...(Array.isArray(rc.flightNumbers) ? rc.flightNumbers.map(f => lc(f.flightNumber)) : [])].join(' | ');
                        return (!code || hay.includes(code)) && (!nums.length || nums.some(n => hay.includes(n)));
                    });

                    const lfFrom = parseFloat($el('loadFactorFrom').value), lfTo = parseFloat($el('loadFactorTo').value);
                    if (!isNaN(lfFrom) || !isNaN(lfTo)) list = list.filter(o => (isNaN(lfFrom) || o.loadFactorTo >= lfFrom) && (isNaN(lfTo) || o.loadFactorFrom <= lfTo));

                    const selAircraft = Array.from(sfbDropdownState.aircraft.selected).map(lc);
                    if (selAircraft.length) list = list.filter(o => {
                        const rc = rcOf(o), saved = namesOf(rc.aircraft);
                        if (saved.length) return selAircraft.some(a => saved.some(s => s.includes(a) || a.includes(s)));
                        const cat = lc(o.aircraft || o.category);
                        return selAircraft.some(a => cat && (cat.includes(a) || a.includes(cat)));
                    });

                    const selCityPairs = Array.from(sfbDropdownState.cityPairs.selected);
                    if (selCityPairs.length) list = list.filter(o => {
                        const rc = rcOf(o), saved = namesOf(rc.cityPairs);
                        if (saved.length) return selCityPairs.some(cp => saved.some(s => s.includes(lc(cp).replace(/\s/g, '')) || lc(cp).replace(/\s/g, '').includes(s.replace(/\s/g, ''))));
                        const name = lc(o.name);
                        return selCityPairs.some(cp => cp.replace(/\s/g, '').split('-').some(pt => name.includes(pt.toLowerCase())));
                    });

                    const selCS = Array.from(sfbDropdownState.codeShare.selected).map(lc);
                    if (selCS.length) list = list.filter(o => {
                        const rc = rcOf(o), saved = namesOf(rc.codeShare);
                        if (saved.length) return selCS.some(c => saved.some(s => s.includes(c) || c.includes(s)));
                        const hay = lc(o.name + ' ' + (o.category || ''));
                        return selCS.some(c => hay.includes(c.split(' ')[0]));
                    });

                    if ($el('notUsedFilter').checked) list = list.filter(o => !isUsedTemplate(o, rcOf(o)));

                    filteredData = list;
                }

                // Rebuild the category dropdown from the data (keeps the current selection)
                function populateCategoryFilter() {
                    const sel = $el('categoryFilter'), cur = sel.value;
                    const cats = [...new Set(offerTemplatesData.map(o => o.category).filter(Boolean))].sort((a, b) => a.localeCompare(b));
                    if (Array.from(sel.options).slice(1).map(o => o.value).join('|') === cats.join('|')) return;
                    sel.innerHTML = '<option value="">All Categories</option>' + cats.map(c => `<option value="${c.replace(/"/g, '&quot;')}">${c}</option>`).join('');
                    sel.value = cats.includes(cur) ? cur : '';
                }

                // Active-filter badge, result summary, field highlighting, Clear All state
                function updateFilterSummary() {
                    const textIds = ['searchFilter', 'idFilter', 'nameFilter', 'flightListFilter', 'airlineCode', 'flightNumbers'];
                    let n = 0;
                    textIds.forEach(id => { const el = $el(id), on = el.value.trim() !== ''; el.classList.toggle('has-value', on); if (on) n++; });
                    ['statusFilter', 'categoryFilter'].forEach(id => { const el = $el(id), on = el.value !== ''; el.classList.toggle('has-value', on); if (on) n++; });
                    const lf = $el('loadFactorFrom').value.trim() !== '' || $el('loadFactorTo').value.trim() !== '';
                    $el('loadFactorFrom').classList.toggle('has-value', $el('loadFactorFrom').value.trim() !== '');
                    $el('loadFactorTo').classList.toggle('has-value', $el('loadFactorTo').value.trim() !== '');
                    if (lf) n++;
                    Object.keys(sfbDropdownState).forEach(k => { if (sfbDropdownState[k].selected.size) n++; });
                    if ($el('notUsedFilter').checked) n++;
                    $el('clearFiltersBtn').disabled = n === 0;
                }

                let filterTimer = null;
                function scheduleFilter() { clearTimeout(filterTimer); filterTimer = setTimeout(() => { currentPage = 1; renderTable(); }, 180); }
                // ----- Restrictions summary on the list (read from what offer-template.html?view=restrictions saved) -----
                function restrictionStats(o) {
                    const rc = readRestrictions(o.id);
                    const list = a => Array.isArray(a) ? a : [];
                    const auth = a => list(a).filter(x => x.status === 'authorized').length;
                    return { custom: rc.any, aircraft: [auth(rc.aircraft), list(rc.aircraft).length], city: [auth(rc.cityPairs), list(rc.cityPairs).length],
                             flights: list(rc.flightNumbers).length, partners: [auth(rc.partners), list(rc.partners).length], codeshare: [auth(rc.codeShare), list(rc.codeShare).length] };
                }
                function restrictionTitle(o) {
                    const s = restrictionStats(o);
                    if (!s.custom) return 'Restrictions: default (not customised yet) - click to configure';
                    return `Restrictions - Aircraft ${s.aircraft[0]}/${s.aircraft[1]} authorized, City pairs ${s.city[0]}/${s.city[1]}, Flight numbers ${s.flights}, Partners ${s.partners[0]}/${s.partners[1]}, CodeShare ${s.codeshare[0]}/${s.codeshare[1]}`;
                }
                // Refresh when the Restrictions page (another tab) saves, and when this tab regains focus
                window.addEventListener('storage', e => { if (e.key && e.key.startsWith('offerTemplate_')) renderTable(); });
                window.addEventListener('focus', () => renderTable());

                // ----- Period - Time / Days (uses o.period / o.days when set, otherwise sample values by template id) -----
                const SAMPLE_PERIODS = [
                    { period: '01NOV26 00:00 – 31OCT27 23:59', days: '1234567' },
                    { period: '10OCT26 00:00 – 09APR27 23:59', days: '1357' },
                    { period: '30OCT26 00:00 – 29JUL27 23:59', days: '1234567' },
                    { period: '15DEC26 00:00 – 14JUN27 23:59', days: '1234567' },
                    { period: '15NOV26 06:00 – 14AUG27 22:00', days: '246' },
                    { period: '01DEC26 00:00 – 30NOV27 23:59', days: '12345' }
                ];
                function samplePeriodOf(o) { return SAMPLE_PERIODS[(((parseInt(o.id, 10) || 0) - 101) % 6 + 6) % 6]; }
                function periodTimeOf(o) { return o.period || samplePeriodOf(o).period; }
                // "01NOV26" -> big day + small "NOV 2026"
                function dateHtml(d) { return `${d.slice(0, 2)} ${d.slice(2, 5)} 20${d.slice(5)}`; }
                function periodCellHtml(period) {
                    const parts = (period || '').split(/\s[–-]\s/);
                    const f = parsePeriodDate(parts[0]), t = parsePeriodDate(parts[1]);
                    if (!f || !t) return period || '';
                    const dt = (s) => { const [d, tm] = s.split('T'); return { date: parts[s === f ? 0 : 1].trim().split(' ')[0], time: tm }; };
                    const a = dt(f), b = dt(t);
                    const days = Math.max(1, Math.round((new Date(t) - new Date(f)) / 86400000));
                    const dur = days >= 60 ? `${Math.round(days / 30)} months` : `${days} days`;
                    return `<div class="period-cell">
                        <div class="period-dates">${dateHtml(a.date)}<span class="sep">to</span>${dateHtml(b.date)}</div>
                        <div class="period-sub">${a.time} – ${b.time}<span class="dot">•</span><span class="dur">${dur}</span></div>
                    </div>`;
                }
                function daysOf(o) { return o.days || samplePeriodOf(o).days; }

                // ----- Table rendering -----
                function renderTable() {
                    populateCategoryFilter();
                    applyFilters();
                    let start = (currentPage - 1) * rowsPerPage;
                    let end = start + rowsPerPage;
                    let pageData = filteredData.slice(start, end);
                    let tbody = document.getElementById('tableBody');
                    tbody.innerHTML = '';

                    pageData.forEach(o => {
                        let tr = document.createElement('tr');
                        tr.innerHTML = `
                            <td>${o.id}</td>
                            <td>${o.name}</td>
                            <td>${o.category || ''}</td>
                            <td style="white-space:nowrap;text-align:center">${periodCellHtml(periodTimeOf(o))}</td>
                            <td><button class="status-toggle ${o.status === 'active' ? 'status-active' : 'status-inactive'}" data-id="${o.id}" data-status="${o.status}">${o.status === 'active' ? 'Active' : 'Deactivated'}</button></td>
                            <td class="icon-cell"><a href="offer-template.html?view=settings&id=${o.id}&name=${encodeURIComponent(o.name)}&category=${encodeURIComponent(o.category || '')}&status=${o.status}" target="_blank" class="icon-btn settings-btn" data-id="${o.id}"><i class="fa-solid fa-gear"></i></a></td>
                            <td class="icon-cell"><a href="offer-template.html?view=restrictions&id=${o.id}&name=${encodeURIComponent(o.name)}" target="_blank" class="icon-btn restrictions-btn" data-id="${o.id}" title="${restrictionTitle(o)}"><i class="fa-solid fa-ban"></i></a></td>
                            <td class="action-cell"><button class="action-btn-small edit-btn" data-id="${o.id}"><i class="fa-solid fa-pencil"></i></button><button class="action-btn-small delete-btn" data-id="${o.id}"><i class="fa-solid fa-trash"></i></button><button class="action-btn-small duplicate-btn" data-id="${o.id}"><i class="fa-solid fa-copy"></i></button></td>
                            <td class="icon-cell"><button class="icon-btn history-btn" data-id="${o.id}"><i class="fa-solid fa-eye"></i></button></td>
                        `;
                        tbody.appendChild(tr);
                    });

                    document.getElementById('entriesCount').innerText = filteredData.length;
                    updatePagination();
                    attachRowEvents();
                    updateFilterSummary();
                }

                function updatePagination() {
                    let total = filteredData.length;
                    let pages = Math.ceil(total / rowsPerPage);
                    let start = total > 0 ? (currentPage - 1) * rowsPerPage + 1 : 0;
                    let end = Math.min(currentPage * rowsPerPage, total);
                    document.getElementById('pageInfo').innerText = `Showing ${start} to ${end} of ${total} entries`;
                    document.getElementById('firstPage').disabled = currentPage === 1;
                    document.getElementById('prevPage').disabled = currentPage === 1;
                    document.getElementById('nextPage').disabled = currentPage === pages || pages === 0;
                    document.getElementById('lastPage').disabled = currentPage === pages || pages === 0;
                    document.getElementById('pageInput').value = currentPage;
                    document.getElementById('pageInput').max = pages;
                    let pnums = document.getElementById('pageNumbers');
                    pnums.innerHTML = '';
                    if (pages > 1) {
                        let addPage = (p) => {
                            let sp = document.createElement('span');
                            sp.className = 'page-number' + (p === currentPage ? ' active' : '');
                            sp.textContent = p;
                            sp.onclick = () => { currentPage = p; renderTable(); };
                            pnums.appendChild(sp);
                        };
                        addPage(1);
                        if (pages > 2) {
                            let s = Math.max(2, currentPage - 1);
                            let e = Math.min(pages - 1, currentPage + 1);
                            if (s > 2) pnums.innerHTML += '<span class="page-number">...</span>';
                            for (let i = s; i <= e; i++) addPage(i);
                            if (e < pages - 1) pnums.innerHTML += '<span class="page-number">...</span>';
                        }
                        if (pages > 1) addPage(pages);
                    }
                }

                function attachRowEvents() {
                    document.querySelectorAll('.status-toggle').forEach(btn => {
                        btn.onclick = (e) => {
                            let id = +btn.dataset.id;
                            let currentStatus = btn.dataset.status;
                            showStatusConfirmModal(id, currentStatus);
                        };
                    });
                    document.querySelectorAll('.edit-btn').forEach(btn => {
                        btn.onclick = () => {
                            let id = +btn.dataset.id;
                            let t = offerTemplatesData.find(o => o.id === id);
                            if (t) showEditModal(t);
                        };
                    });
                    document.querySelectorAll('.delete-btn').forEach(btn => {
                        btn.onclick = () => { currentDeleteId = +btn.dataset.id; showDeleteModal(); };
                    });
                    document.querySelectorAll('.duplicate-btn').forEach(btn => {
                        btn.onclick = () => { currentDuplicateId = +btn.dataset.id; showDuplicateModal(); };
                    });
                    document.querySelectorAll('.history-btn').forEach(btn => {
                        btn.onclick = () => { let id = +btn.dataset.id; showHistoryModal(id); };
                    });
                }

                // ----- Modal functions -----
                // Period string "01NOV26 00:00 – 28MAR27 23:59" <-> datetime-local inputs
                const MONTHS = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
                function fmtPeriodDate(v) {
                    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/.exec(v);
                    return m ? `${m[3]}${MONTHS[+m[2] - 1]}${m[1].slice(2)} ${m[4]}` : '';
                }
                function parsePeriodDate(s) {
                    const m = /(\d{2})([A-Z]{3})(\d{2}) (\d{2}:\d{2})/.exec(s || '');
                    return m ? `20${m[3]}-${String(MONTHS.indexOf(m[2]) + 1).padStart(2, '0')}-${m[1]}T${m[4]}` : '';
                }
                // Visible date + time inputs feed the hidden datetime-local values used on save
                const ppEl = id => document.getElementById(id);
                function syncPeriod() {
                    const fd = ppEl('ppFromDate').value, td = ppEl('ppToDate').value;
                    ppEl('templatePeriodFrom').value = fd ? `${fd}T${ppEl('ppFromTime').value || '00:00'}` : '';
                    ppEl('templatePeriodTo').value = td ? `${td}T${ppEl('ppToTime').value || '23:59'}` : '';
                    const box = ppEl('periodSummary'), f = ppEl('templatePeriodFrom').value, t = ppEl('templatePeriodTo').value;
                    const badge = ppEl('periodBadge');
                    box.classList.remove('bad'); badge.textContent = '— months';
                    if (!f || !t) { box.textContent = ''; return; }
                    const days = Math.round((new Date(t) - new Date(f)) / 86400000);
                    if (days < 0) { box.classList.add('bad'); box.textContent = '"To" must be after "From"'; return; }
                    const months = Math.round(days / 30.4);
                    badge.textContent = `${months} month${months === 1 ? '' : 's'}`;
                    box.textContent = `${fmtPeriodDate(f)} → ${fmtPeriodDate(t)} · ${days} days (≈ ${months} month${months === 1 ? '' : 's'})`;
                }
                function setPeriodInputs(f, t) {
                    const [fd, ft] = (f || '').split('T'), [td, tt] = (t || '').split('T');
                    ppEl('ppFromDate').value = fd || ''; ppEl('ppFromTime').value = ft || '00:00';
                    ppEl('ppToDate').value = td || ''; ppEl('ppToTime').value = tt || '23:59';
                    syncPeriod();
                }
                ['ppFromDate', 'ppFromTime', 'ppToDate', 'ppToTime'].forEach(id => ppEl(id).addEventListener('input', syncPeriod));
                document.querySelectorAll('.period-chip').forEach(b => b.addEventListener('click', () => {
                    if (!ppEl('ppFromDate').value) { ppEl('ppFromDate').focus(); return; }
                    const d = new Date(ppEl('ppFromDate').value + 'T00:00');
                    d.setMonth(d.getMonth() + (+b.dataset.months)); d.setDate(d.getDate() - 1);
                    ppEl('ppToDate').value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                    ppEl('ppToTime').value = '23:59';
                    syncPeriod();
                }));
                function setPeriodForm(period) {
                    const parts = (period || '').split(/\s[–-]\s/);
                    setPeriodInputs(parsePeriodDate(parts[0]), parsePeriodDate(parts[1]));
                }

                function showEditModal(t) {
                    document.getElementById('modalTitle').innerText = 'Edit Offer Template';
                    document.getElementById('modalSubmit').innerText = 'Update';
                    document.getElementById('templateId').value = t.id;
                    document.getElementById('templateName').value = t.name;
                    document.getElementById('templateCategory').value = t.category || '';
                    document.getElementById('templateStatus').value = t.status;
                    setPeriodForm(periodTimeOf(t));
                    currentEditId = t.id;
                    document.getElementById('offerModal').style.display = 'flex';
                }

                function showModal() {
                    currentEditId = null;
                    document.getElementById('modalTitle').innerText = 'Add New Offer Template';
                    document.getElementById('modalSubmit').innerText = 'Create';
                    document.getElementById('templateId').value = getNextId();
                    document.getElementById('templateName').value = '';
                    document.getElementById('templateCategory').value = '';
                    document.getElementById('templateStatus').value = 'active';
                    setPeriodInputs('', '');
                    document.getElementById('offerModal').style.display = 'flex';
                }

                function hideModal() {
                    document.getElementById('offerModal').style.display = 'none';
                    document.getElementById('offerForm').reset();
                    currentEditId = null;
                }

                function showHistoryModal(id) {
                    let t = offerTemplatesData.find(o => o.id === id);
                    if (!t) return;
                
                    document.getElementById('historyModalTitle').innerText = `History - ${t.name}`;
                    let hc = document.getElementById('historyContent');
                    hc.innerHTML = '';
                
                    // Single history entry with random user from historyUsers array
                    let randomUser = historyUsers[Math.floor(Math.random() * historyUsers.length)];
                    let historyDate = new Date();
                    historyDate.setDate(historyDate.getDate() - Math.floor(Math.random() * 30));
                
                    let formattedDate = historyDate.toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit'
                    }).replace(',', '');
                
                    hc.innerHTML = `
                        <div class="history-item">
                            <div class="history-header">
                                <div class="history-user"><span class="hist-avatar">${randomUser.charAt(0).toUpperCase()}</span> ${randomUser}</div>
                                <div class="history-date"><i class="fa-solid fa-clock"></i> ${formattedDate}</div>
                            </div>
                            <div class="history-action">
                                <div class="history-action-text">
                                    <span class="action-badge action-created">Created</span>
                                </div>
                                <div class="history-details">
                                    <div class="history-detail-item">
                                        <span class="history-detail-label">Template ID:</span>
                                        <span class="history-detail-value">${t.id}</span>
                                    </div>
                                    <div class="history-detail-item">
                                        <span class="history-detail-label">Name:</span>
                                        <span class="history-detail-value">${t.name}</span>
                                    </div>
                                    <div class="history-detail-item">
                                        <span class="history-detail-label">Category:</span>
                                        <span class="history-detail-value">${t.category || '-'}</span>
                                    </div>
                                    <div class="history-detail-item">
                                        <span class="history-detail-label">Status:</span>
                                        <span class="history-detail-value">${t.status}</span>
                                    </div>
                                </div>
                                <a href="offer-template.html?restrictionsLog=1&id=${t.id}&name=${encodeURIComponent(t.name)}" target="_blank" class="history-restrictions-btn" data-template-id="${t.id}" data-template-name="${t.name}">
                                    <i class="fa-solid fa-list"></i> Show Restrictions Log
                                </a>
                            </div>
                        </div>
                    `;
                
                    document.getElementById('historyModal').style.display = 'flex';
                }

                function hideHistoryModal() { document.getElementById('historyModal').style.display = 'none'; }

                // ----- Status Confirmation Modal -----
                let currentStatusId = null;
                let currentStatusTarget = null;

                function showStatusConfirmModal(id, currentStatus) {
                    let t = offerTemplatesData.find(o => o.id === id);
                    if (!t) return;
                    currentStatusId = id;
                    currentStatusTarget = currentStatus === 'active' ? 'deactivated' : 'active';

                    let toInactive = currentStatusTarget === 'deactivated';
                    let icon = document.getElementById('statusConfirmIcon');
                    let iconInner = document.getElementById('statusConfirmIconInner');
                    let title = document.getElementById('statusConfirmTitle');
                    let msg = document.getElementById('statusConfirmMessage');
                    let note = document.getElementById('statusModalNote');
                    let btn = document.getElementById('statusConfirmBtn');
                    let btnIcon = document.getElementById('statusConfirmBtnIcon');
                    let btnText = document.getElementById('statusConfirmBtnText');
                    let heading = document.getElementById('statusModalHeading');
                    let modalIcon = document.getElementById('statusModalIcon');

                    if (toInactive) {
                        icon.style.background = '#fef2f2';
                        icon.style.color = '#ef4444';
                        iconInner.className = 'fa-solid fa-circle-xmark';
                        title.textContent = 'Deactivate Offer Template?';
                        msg.textContent = `You are about to set "${t.name}" to Inactive.`;
                        note.textContent = 'Deactivating this template will make it unavailable for new offers until reactivated.';
                        btn.style.background = '#ef4444';
                        btnIcon.className = 'fa-solid fa-circle-xmark';
                        btnText.textContent = 'Deactivate';
                        heading.textContent = 'Deactivate Template';
                        modalIcon.className = 'fa-solid fa-toggle-off';
                    } else {
                        icon.style.background = '#f0fdf4';
                        icon.style.color = '#22c55e';
                        iconInner.className = 'fa-solid fa-circle-check';
                        title.textContent = 'Activate Offer Template?';
                        msg.textContent = `You are about to set "${t.name}" to Active.`;
                        note.textContent = 'Activating this template will make it available for use immediately.';
                        btn.style.background = '#22c55e';
                        btnIcon.className = 'fa-solid fa-circle-check';
                        btnText.textContent = 'Activate';
                        heading.textContent = 'Activate Template';
                        modalIcon.className = 'fa-solid fa-toggle-on';
                    }

                    document.getElementById('statusTemplateDetails').innerHTML = `
                        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:11px 14px;text-align:left;">
                            <div style="display:flex;gap:8px;margin-bottom:6px;font-size:12.5px;"><span style="color:#64748b;min-width:80px;">ID:</span><strong>${t.id}</strong></div>
                            <div style="display:flex;gap:8px;margin-bottom:6px;font-size:12.5px;"><span style="color:#64748b;min-width:80px;">Name:</span><strong>${t.name}</strong></div>
                            <div style="display:flex;gap:8px;font-size:12.5px;"><span style="color:#64748b;min-width:80px;">Category:</span><strong>${t.category || '-'}</strong></div>
                        </div>`;

                    document.getElementById('statusConfirmationModal').style.display = 'flex';
                }

                function hideStatusModal() {
                    document.getElementById('statusConfirmationModal').style.display = 'none';
                    currentStatusId = null;
                    currentStatusTarget = null;
                }

                function confirmStatusChange() {
                    if (!currentStatusId || !currentStatusTarget) return;
                    let idx = offerTemplatesData.findIndex(t => t.id === currentStatusId);
                    if (idx >= 0) {
                        offerTemplatesData[idx].status = currentStatusTarget;
                        saveDataToStorage();
                        renderTable();
                    }
                    hideStatusModal();
                }

                function showDeleteModal() {
                    let t = offerTemplatesData.find(o => o.id === currentDeleteId);
                    if (!t) return;
                    document.getElementById('deleteConfirmationMessage').innerText = `Delete "${t.name}"?`;
                    document.getElementById('deleteTemplateDetails').innerHTML = `<div class="detail-row"><span class="detail-label">ID:</span><span class="detail-value">${t.id}</span></div><div class="detail-row"><span class="detail-label">Name:</span><span class="detail-value">${t.name}</span></div><div class="detail-row"><span class="detail-label">Status:</span><span class="detail-value">${t.status}</span></div>`;
                    document.getElementById('deleteConfirmationModal').style.display = 'flex';
                }

                function hideDeleteModal() {
                    document.getElementById('deleteConfirmationModal').style.display = 'none';
                    currentDeleteId = null;
                }

                function deleteTemplate(id) {
                    let idx = offerTemplatesData.findIndex(o => o.id === id);
                    if (idx >= 0) {
                        try { removeTemplateKeys(id); } catch (e) {}
                        offerTemplatesData.splice(idx, 1);
                        renumberIds(); 
                        renderTable(); 
                    }
                    hideDeleteModal();
                }

                function showDuplicateModal() {
                    let t = offerTemplatesData.find(o => o.id === currentDuplicateId);
                    if (!t) return;
                    document.getElementById('duplicateConfirmationMessage').innerText = `Duplicate "${t.name}"?`;
                    document.getElementById('duplicateTemplateDetails').innerHTML = `<div class="detail-row"><span class="detail-label">Original ID:</span><span class="detail-value">${t.id}</span></div><div class="detail-row"><span class="detail-label">New ID:</span><span class="detail-value">${getNextId()}</span></div><div class="detail-row"><span class="detail-label">Original Name:</span><span class="detail-value">${t.name}</span></div><div class="detail-row"><span class="detail-label">New Name:</span><span class="detail-value">${t.name}-Copy</span></div>`;
                    document.getElementById('duplicateConfirmationModal').style.display = 'flex';
                }

                function hideDuplicateModal() {
                    document.getElementById('duplicateConfirmationModal').style.display = 'none';
                    currentDuplicateId = null;
                }

                function duplicateTemplate(id) {
                    let orig = offerTemplatesData.find(o => o.id === id);
                    if (orig) {
                        let copy = { ...orig, id: getNextId(), name: orig.name + '-Copy' };
                        try { copyTemplateKeys(orig.id, copy.id); } catch (e) {}   // the copy starts with the same Settings / Restrictions
                        offerTemplatesData.unshift(copy);
                        renumberIds();
                        currentPage = 1;
                        renderTable();
                    }
                    hideDuplicateModal();
                }

                // ----- Activity Log Functions (al-* timeline design) -----
                const OT_CATS = {
                    'Creation':      { key:'added',   label:'CREATION',     icon:'fa-plus-circle' },
                    'Modification':  { key:'edited',  label:'MODIFICATION', icon:'fa-pen' },
                    'Status Change': { key:'export',  label:'STATUS',       icon:'fa-right-left' },
                    'Deletion':      { key:'deleted', label:'DELETION',     icon:'fa-trash' }
                };
                let alActiveFilter = 'all';
                function alCatOf(action){ return (OT_CATS[action] || OT_CATS['Modification']).key; }

                function initActivityLog() {
                    alActiveFilter = 'all';
                    document.querySelectorAll('#alFilterTabs .al-filter-tab').forEach(b => {
                        b.className = 'al-filter-tab';
                        if (b.dataset.filter === 'all') b.classList.add('f-all');
                        b.onclick = () => {
                            alActiveFilter = b.dataset.filter;
                            document.querySelectorAll('#alFilterTabs .al-filter-tab').forEach(x => x.className = 'al-filter-tab');
                            const cls = alActiveFilter === 'all' ? 'f-all'
                                      : alActiveFilter === 'added'   ? 'f-added'
                                      : alActiveFilter === 'edited'  ? 'f-edited'
                                      : alActiveFilter === 'deleted' ? 'f-deleted' : 'f-export';
                            b.classList.add(cls);
                            filterActivityLog();
                        };
                    });
                    const si = document.getElementById('activitySearch');
                    if (si) { si.value = ''; si.oninput = filterActivityLog; }
                    filterActivityLog();
                }

                function getFilteredActivityLog() {
                    const searchText = (document.getElementById('activitySearch')?.value || '').toLowerCase();
                    return activityLogData.filter(item => {
                        if (alActiveFilter !== 'all' && alCatOf(item.action) !== alActiveFilter) return false;
                        if (searchText) {
                            const s = `${item.template} ${item.details} ${item.user} ${item.action}`.toLowerCase();
                            if (!s.includes(searchText)) return false;
                        }
                        return true;
                    });
                }

                function updateAlStats() {
                    const counts = { added:0, edited:0, export:0, deleted:0 };
                    activityLogData.forEach(i => { const k = alCatOf(i.action); if (counts[k] !== undefined) counts[k]++; });
                    document.getElementById('alStatAdded').textContent   = counts.added;
                    document.getElementById('alStatEdited').textContent  = counts.edited;
                    document.getElementById('alStatStatus').textContent  = counts.export;
                    document.getElementById('alStatDeleted').textContent = counts.deleted;
                }

                function filterActivityLog() {
                    updateAlStats();
                    const filtered = getFilteredActivityLog();
                    const timeline = document.getElementById('alTimeline');
                    const countText = document.getElementById('alCountText');
                    if (countText) countText.textContent = `${filtered.length} entr${filtered.length === 1 ? 'y' : 'ies'}`;
                    if (!timeline) return;

                    if (filtered.length === 0) {
                        timeline.innerHTML = `<div class="al-empty"><i class="fas fa-inbox"></i><p>No log entries found</p></div>`;
                        return;
                    }

                    const shown = filtered.slice(0, 30);
                    timeline.innerHTML = shown.map((item, i) => {
                        const meta = OT_CATS[item.action] || OT_CATS['Modification'];
                        const d = new Date(item.date);
                        const dateStr = d.toLocaleDateString('en-GB', { day:'2-digit', month:'2-digit', year:'numeric' });
                        const timeStr = d.toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit' });
                        return `
                            <div class="al-entry" style="animation-delay:${i * 0.03}s">
                                <div class="al-entry-icon ${meta.key}"><i class="fas ${meta.icon}"></i></div>
                                <div class="al-entry-body">
                                    <div class="al-entry-top">
                                        <span class="al-badge ${meta.key}">${meta.label}</span>
                                        <span style="font-size:13px;font-weight:600;color:#1e293b;">${item.template}</span>
                                    </div>
                                    <div class="al-entry-detail">${item.details}</div>
                                    <div class="al-entry-meta">
                                        <span class="al-meta-item"><i class="fas fa-user"></i>${item.user}</span>
                                        <span class="al-meta-item"><i class="fas fa-clock"></i>${dateStr} ${timeStr}</span>
                                        <span class="al-meta-item"><i class="fas fa-hashtag"></i>ID ${item.templateId} · ${item.templateCategory}</span>
                                    </div>
                                </div>
                            </div>`;
                    }).join('');

                    if (filtered.length > 30) {
                        timeline.innerHTML += `<div style="text-align:center;color:#94a3b8;font-size:12px;padding:8px 0 2px;">Showing first 30 of ${filtered.length} entries — refine your search to see more.</div>`;
                    }
                }

                function exportActivityLog() {
                    // Export the currently filtered (tab + search) entries
                    const filtered = getFilteredActivityLog();

                    // Generate CSV
                    let csv = 'Date,Time,User,Action,Template ID,Template Name,Category,Details\n';
                
                    filtered.forEach(item => {
                        const date = new Date(item.date);
                        const formattedDate = date.toLocaleDateString('en-GB');
                        const formattedTime = date.toLocaleTimeString('en-GB');
                    
                        csv += `"${formattedDate}","${formattedTime}","${item.user}","${item.action}",${item.templateId},"${item.template}","${item.templateCategory}","${item.details}"\n`;
                    });
                
                    // Download CSV
                    const blob = new Blob([csv], { type: 'text/csv' });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = `activity_log_${new Date().toISOString().split('T')[0]}.csv`;
                    link.click();
                    URL.revokeObjectURL(url);
                }

                // ----- Event Listeners -----
                document.addEventListener('DOMContentLoaded', function() {
                    loadDataFromStorage();
                    initDropdowns();
                    renderTable();

                    document.getElementById('sidebarToggle').onclick = (e) => {
                        e.preventDefault();
                        const collapsed = document.getElementById('sidebar').classList.toggle('collapsed');
                        let icon = document.querySelector('#sidebarToggle i');
                        if (collapsed) {
                            icon.classList.remove('fa-chevron-left');
                            icon.classList.add('fa-chevron-right');
                        } else {
                            icon.classList.remove('fa-chevron-right');
                            icon.classList.add('fa-chevron-left');
                        }
                        localStorage.setItem('sidebarCollapsed', collapsed);
                    };
                    if (localStorage.getItem('sidebarCollapsed') === 'true') {
                        document.getElementById('sidebar').classList.add('collapsed');
                        document.querySelector('#sidebarToggle i').classList.replace('fa-chevron-left', 'fa-chevron-right');
                    }

                    // Active sidebar link is set via the hardcoded `active` class in the markup.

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

                    document.getElementById('toggleFiltersBtn').onclick = () => {
                        document.getElementById('searchFilterBar').classList.toggle('visible');
                    };

                    document.getElementById('applyFiltersBtn').onclick = () => { currentPage = 1; renderTable(); };
                    document.getElementById('clearFiltersBtn').onclick = () => {
                        document.querySelectorAll('#searchFilter, #idFilter, #nameFilter, #categoryFilter, #statusFilter, #flightListFilter, #airlineCode, #flightNumbers, #loadFactorFrom, #loadFactorTo').forEach(e => e.value = '');
                        document.getElementById('notUsedFilter').checked = false;
                        // Reset new dropdown state
                        Object.keys(sfbDropdownState).forEach(k => {
                            sfbDropdownState[k].selected.clear();
                            // Re-render options (deselect all visually)
                            const listMap = { cityPairs: 'sfbCityPairsList', aircraft: 'sfbAircraftList', codeShare: 'sfbCodeShareList' };
                            const labelMap = { cityPairs: 'sfbCityPairsLabel', aircraft: 'sfbAircraftLabel', codeShare: 'sfbCodeShareLabel' };
                            document.querySelectorAll('#' + listMap[k] + ' .sfb-dd-option').forEach(opt => opt.classList.remove('selected'));
                            updateSfbTrigger(k, labelMap[k]);
                        });
                        closeAllSfbDropdowns();
                        currentPage = 1;
                        renderTable();
                    };

                    ['searchFilter', 'idFilter', 'nameFilter', 'flightListFilter', 'airlineCode', 'flightNumbers', 'loadFactorFrom', 'loadFactorTo'].forEach(id => document.getElementById(id).addEventListener('input', scheduleFilter));
                    ['statusFilter', 'categoryFilter', 'notUsedFilter'].forEach(id => document.getElementById(id).addEventListener('change', () => { currentPage = 1; renderTable(); }));
                    document.querySelectorAll('#searchFilterBar input[type=text]').forEach(el => el.addEventListener('keydown', e => { if (e.key === 'Enter') { currentPage = 1; renderTable(); } }));

                    document.getElementById('addOfferTemplateBtn').onclick = showModal;

                    document.getElementById('activityLogBtn').onclick = () => {
                        initActivityLog();
                        document.getElementById('activityLogModal').style.display = 'flex';
                    };
                
                    document.getElementById('activityLogModalClose').onclick = () => document.getElementById('activityLogModal').style.display = 'none';

                    document.getElementById('activityLogExportBtn').onclick = exportActivityLog;

                    document.getElementById('offerForm').onsubmit = (e) => {
                        e.preventDefault();
                        let id = +document.getElementById('templateId').value;
                        let name = document.getElementById('templateName').value.trim();
                        let cat = document.getElementById('templateCategory').value.trim();
                        let st = document.getElementById('templateStatus').value;
                        let pFrom = document.getElementById('templatePeriodFrom').value, pTo = document.getElementById('templatePeriodTo').value;
                        if (pFrom && pTo && pTo < pFrom) { alert('Period "To" must be after "From"'); return; }
                        let period = fmtPeriodDate(pFrom) + ' – ' + fmtPeriodDate(pTo);

                        if (currentEditId) {
                            let idx = offerTemplatesData.findIndex(t => t.id === currentEditId);
                            if (idx >= 0) offerTemplatesData[idx] = { ...offerTemplatesData[idx], id, name, category: cat, status: st, period };
                        } else {
                            if (offerTemplatesData.some(t => t.id === id)) { alert('ID already exists'); return; }
                            offerTemplatesData.unshift({ id, name, category: cat, status: st, period });
                        }
                        renumberIds();
                        hideModal();
                        currentPage = 1;
                        renderTable();
                    };

                    document.getElementById('modalClose').onclick = hideModal;
                    document.getElementById('modalCancel').onclick = hideModal;
                    document.getElementById('historyModalClose').onclick = hideHistoryModal;
                    document.getElementById('historyModalCloseBtn').onclick = hideHistoryModal;
                    document.getElementById('deleteModalClose').onclick = hideDeleteModal;
                    document.getElementById('deleteCancelBtn').onclick = hideDeleteModal;
                    document.getElementById('deleteConfirmBtn').onclick = () => { if (currentDeleteId) deleteTemplate(currentDeleteId); };
                    document.getElementById('duplicateModalClose').onclick = hideDuplicateModal;
                    document.getElementById('duplicateCancelBtn').onclick = hideDuplicateModal;
                    document.getElementById('duplicateConfirmBtn').onclick = () => { if (currentDuplicateId) duplicateTemplate(currentDuplicateId); };
                    document.getElementById('statusModalClose').onclick = hideStatusModal;
                    document.getElementById('statusCancelBtn').onclick = hideStatusModal;
                    document.getElementById('statusConfirmBtn').onclick = confirmStatusChange;


                    document.getElementById('firstPage').onclick = () => { if (currentPage > 1) { currentPage = 1; renderTable(); } };
                    document.getElementById('prevPage').onclick = () => { if (currentPage > 1) { currentPage--; renderTable(); } };
                    document.getElementById('nextPage').onclick = () => { let pages = Math.ceil(filteredData.length / rowsPerPage); if (currentPage < pages) { currentPage++; renderTable(); } };
                    document.getElementById('lastPage').onclick = () => { let pages = Math.ceil(filteredData.length / rowsPerPage); if (currentPage < pages) { currentPage = pages; renderTable(); } };
                    document.getElementById('pageInput').onchange = function() {
                        let p = +this.value;
                        let pages = Math.ceil(filteredData.length / rowsPerPage);
                        if (!isNaN(p) && p >= 1 && p <= pages) { currentPage = p; renderTable(); }
                    };

                    document.querySelectorAll('.modal-overlay').forEach(m => {
                        m.addEventListener('click', function(e) {
                            if (e.target === this) {
                                if (this.id === 'offerModal') hideModal();
                                else if (this.id === 'historyModal') hideHistoryModal();
                                else if (this.id === 'deleteConfirmationModal') hideDeleteModal();
                                else if (this.id === 'duplicateConfirmationModal') hideDuplicateModal();
                                else if (this.id === 'statusConfirmationModal') hideStatusModal();
                                else if (this.id === 'activityLogModal') this.style.display = 'none';
                            }
                        });
                    });

                    document.getElementById('adminButton').onclick = () => {
                        window.location.href = '../PSS Admin Module/homepage.html';
                    };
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
    ;

        (function() {
            const mainEl = document.querySelector('main.main-content');
            const tableBody = document.getElementById('rlTableBody');
            const noResultsMessage = document.getElementById('rlNoResults');
            const actionFilter = document.getElementById('rlActionFilter');
            const dateFrom = document.getElementById('rlDateFrom');
            const dateTo = document.getElementById('rlDateTo');
            const searchText = document.getElementById('rlSearchText');
            let restrictionLogs = [];

                // Generate restriction log data based on template ID
                function generateRestrictionLogs(templateId, templateName) {
                    const templateIdNum = parseInt(templateId) || 0;
                
                    // Different logs for different templates
                    const logsByTemplate = {
                        // For JSR 2024-Copy (ID 105)
                        105: [
                            { action: 'CREATED', description: `Nesting template "${templateName}" created for Jessore operations`, date: '2025-01-15 10:24', user: 'shahin.ahmed', pos: 'JSR-1 Jessore Airport' },
                            { action: 'MODIFIED', description: 'Validity extended to 2025-12-31 for JSR sector', date: '2025-01-18 14:17', user: 'nasrin.sultana', pos: 'JSR-2 City Office' },
                            { action: 'ACTIVATED', description: 'Published for JSR–DAC sector', date: '2025-01-20 11:02', user: 'rakib.hasan', pos: 'JSR-3 Main Branch' },
                            { action: 'RESTRICTION', description: 'SSR CHLD limit max 2 per booking for JSR flights', date: '2025-01-22 16:30', user: 'farzana.khan', pos: 'JSR-4 Airport Counter' },
                            { action: 'RESTRICTION', description: 'Added SSR INFT restriction for JSR routes', date: '2025-01-25 09:15', user: 'tamim.iqbal', pos: 'JSR-5 Travel Agency' },
                            { action: 'MODIFIED', description: 'Minimum stay condition updated for JSR', date: '2025-01-28 13:30', user: 'sumaiya.islam', pos: 'JSR-6 Online Booking' },
                            { action: 'RESTRICTION', description: 'Added blackout dates for JSR during peak season', date: '2025-01-30 11:45', user: 'mushfiq.r', pos: 'JSR-7 Operations' },
                            { action: 'DEACTIVATED', description: 'Temporarily deactivated for JSR due to schedule change', date: '2025-02-01 08:45', user: 'sohel.rahman', pos: 'JSR-7 Operations' },
                            { action: 'ACTIVATED', description: 'Reactivated for JSR–DAC flights with updated restrictions', date: '2025-02-05 09:05', user: 'mushfiq.r', pos: 'JSR-8 Airport' },
                            { action: 'RESTRICTION', description: 'SSR INFT limit max 1 per booking for JSR', date: '2025-02-08 14:22', user: 'nazma.akter', pos: 'JSR-9 City Center' },
                            { action: 'MODIFIED', description: 'Advanced purchase requirement removed for JSR', date: '2025-02-10 11:30', user: 'shams.reza', pos: 'JSR-10 Main Office' },
                            { action: 'RESTRICTION', description: 'Added weekend surcharge for JSR flights', date: '2025-02-12 09:20', user: 'farzana.khan', pos: 'JSR-4 Airport Counter' }
                        ],
                    
                        // For Template 101 (B737)
                        101: [
                            { action: 'CREATED', description: `Template "${templateName}" created for B737 domestic routes`, date: '2025-01-10 09:30', user: 'admin.user', pos: 'DAC-01 Dhaka Airport' },
                            { action: 'ACTIVATED', description: 'Activated for DAC-CGP sector', date: '2025-01-12 11:15', user: 'system.admin', pos: 'DAC-02 Head Office' },
                            { action: 'RESTRICTION', description: 'SSR CHLD limit max 3 per booking', date: '2025-01-15 14:20', user: 'operator.one', pos: 'CGP-1 Chittagong' },
                            { action: 'MODIFIED', description: 'Updated fare rules for B737 aircraft', date: '2025-01-18 10:30', user: 'nasrin.sultana', pos: 'DAC-03 Banani' },
                            { action: 'RESTRICTION', description: 'Added SSR INFT restriction for B737 flights', date: '2025-01-20 13:45', user: 'rakib.hasan', pos: 'DAC-04 Gulshan' }
                        ],
                    
                        // For Template 102 (ATR)
                        102: [
                            { action: 'CREATED', description: `Template "${templateName}" created for ATR regional routes`, date: '2025-01-05 08:15', user: 'shahin.ahmed', pos: 'DAC-01 Dhaka Airport' },
                            { action: 'ACTIVATED', description: 'Activated for DAC-JSR sector', date: '2025-01-07 10:30', user: 'nasrin.sultana', pos: 'JSR-1 Jessore' },
                            { action: 'RESTRICTION', description: 'SSR CHLD limit max 2 per booking for ATR flights', date: '2025-01-09 14:20', user: 'rakib.hasan', pos: 'CXB-1 Cox\'s Bazar' },
                            { action: 'MODIFIED', description: 'Updated baggage allowance for ATR', date: '2025-01-12 11:15', user: 'farzana.khan', pos: 'DAC-05 Dhanmondi' },
                            { action: 'DEACTIVATED', description: 'Temporarily deactivated for maintenance', date: '2025-01-15 09:45', user: 'sohel.rahman', pos: 'DAC-06 Motijheel' }
                        ],
                    
                        // For Template 104 (A330)
                        104: [
                            { action: 'CREATED', description: `Template "${templateName}" created for A330 international routes`, date: '2025-01-20 11:30', user: 'super.admin', pos: 'DAC-01 Dhaka Airport' },
                            { action: 'ACTIVATED', description: 'Activated for DAC-BKK sector', date: '2025-01-22 14:15', user: 'admin.user', pos: 'BKK-1 Bangkok' },
                            { action: 'RESTRICTION', description: 'SSR CHLD limit max 4 per booking for international', date: '2025-01-25 10:20', user: 'rakib.hasan', pos: 'DAC-03 Banani' },
                            { action: 'RESTRICTION', description: 'SSR INFT limit max 2 per booking', date: '2025-01-28 16:30', user: 'farzana.khan', pos: 'DAC-04 Gulshan' },
                            { action: 'MODIFIED', description: 'Updated meal preferences for A330', date: '2025-02-01 09:45', user: 'nasrin.sultana', pos: 'DAC-02 Head Office' },
                            { action: 'ACTIVATED', description: 'Activated for DAC-KUL sector', date: '2025-02-05 11:20', user: 'shahin.ahmed', pos: 'KUL-1 Kuala Lumpur' }
                        ],
                    
                        // Default logs for any other template
                        default: [
                            { action: 'CREATED', description: `Template "${templateName}" created`, date: '2025-02-10 09:24', user: 'shahin.ahmed', pos: 'DAC-1 Airport (Dhaka)' },
                            { action: 'MODIFIED', description: 'Validity extended to 2025-12-31', date: '2025-02-12 14:17', user: 'nasrin.sultana', pos: 'DAC-2 Banani' },
                            { action: 'ACTIVATED', description: 'Published for MCT–DAC sector', date: '2025-02-15 11:02', user: 'rakib.hasan', pos: 'CXB-1 Cox’s Bazar' },
                            { action: 'RESTRICTION', description: 'SSR CHLD limit max 2 per booking', date: '2025-02-18 16:30', user: 'farzana.khan', pos: 'DAC-03 Banani' },
                            { action: 'RESTRICTION', description: 'SSR INFT limit max 1 per booking', date: '2025-02-19 10:15', user: 'tamim.iqbal', pos: 'DAC-04 Gulshan' },
                            { action: 'DEACTIVATED', description: 'Deactivated due to schedule change', date: '2025-02-20 08:45', user: 'sohel.rahman', pos: 'DAC-05 Dhanmondi' },
                            { action: 'CREATED', description: 'Nested rule "MAX 9 pax" added', date: '2025-02-22 10:12', user: 'tamim.iqbal', pos: 'DAC-10 Gulshan2' },
                            { action: 'MODIFIED', description: 'Minimum stay condition removed', date: '2025-02-23 13:30', user: 'sumaiya.islam', pos: 'DAC-14 Mirpur' },
                            { action: 'ACTIVATED', description: 'Activated for CGP–DAC flights', date: '2025-02-24 09:05', user: 'mushfiq.r', pos: 'CXB 2 Airport (Cox’s Bazar)' },
                            { action: 'RESTRICTION', description: 'SSR INFT limit max 1 per booking', date: '2025-02-25 14:22', user: 'nazma.akter', pos: 'CGP-5 EPZ' },
                            { action: 'DEACTIVATED', description: 'Deactivated for winter schedule', date: '2025-02-26 07:35', user: 'shams.reza', pos: 'DAC-01 Airport (Dhaka)' },
                            { action: 'MODIFIED', description: 'Updated fare rules for domestic routes', date: '2025-02-27 11:40', user: 'farzana.khan', pos: 'DAC-03 Banani' },
                            { action: 'ACTIVATED', description: 'Reactivated for summer schedule', date: '2025-02-28 10:15', user: 'rakib.hasan', pos: 'DAC-02 Head Office' }
                        ]
                    };

                    // Return logs based on template ID
                    return logsByTemplate[templateIdNum] || logsByTemplate.default;
                }

                function renderLogs(logs) {
                    tableBody.innerHTML = '';
                
                    if (logs.length === 0) {
                        noResultsMessage.style.display = 'block';
                        return;
                    }
                
                    noResultsMessage.style.display = 'none';
                
                    logs.forEach(log => {
                        const row = document.createElement('tr');
                    
                        // Determine badge class based on action
                        let badgeClass = '';
                        switch(log.action) {
                            case 'CREATED': badgeClass = 'rl-badge-created'; break;
                            case 'MODIFIED': badgeClass = 'rl-badge-modified'; break;
                            case 'ACTIVATED': badgeClass = 'rl-badge-activated'; break;
                            case 'RESTRICTION': badgeClass = 'rl-badge-restriction'; break;
                            case 'DEACTIVATED': badgeClass = 'rl-badge-deactivated'; break;
                            default: badgeClass = 'rl-badge-modified';
                        }
                    
                        row.innerHTML = `
                            <td><span class="rl-action-badge ${badgeClass}">${log.action}</span></td>
                            <td>${log.description}</td>
                            <td>${log.date}</td>
                            <td><i class="fa-regular fa-user me-1"></i> ${log.user}</td>
                            <td>${log.pos}</td>
                        `;
                        tableBody.appendChild(row);
                    });
                }

                function filterTable() {
                    const actionVal = actionFilter.value.toLowerCase();
                    const fromDate = dateFrom.value ? new Date(dateFrom.value) : null;
                    const toDate = dateTo.value ? new Date(dateTo.value) : null;
                    const search = searchText.value.toLowerCase();

                    const filteredLogs = restrictionLogs.filter(log => {
                        // Action filter
                        if (actionVal && log.action.toLowerCase() !== actionVal) return false;
                    
                        // Date range filter
                        if (fromDate || toDate) {
                            const logDateStr = log.date.split(' ')[0]; // YYYY-MM-DD
                            const logDate = new Date(logDateStr);
                        
                            if (fromDate && logDate < fromDate) return false;
                            if (toDate && logDate > toDate) return false;
                        }
                    
                        // Search text
                        if (search) {
                            const searchable = `${log.description} ${log.user} ${log.pos}`.toLowerCase();
                            if (!searchable.includes(search)) return false;
                        }
                    
                        return true;
                    });
                
                    renderLogs(filteredLogs);
                }
            actionFilter.addEventListener('change', filterTable);
            dateFrom.addEventListener('change', filterTable);
            dateTo.addEventListener('change', filterTable);
            searchText.addEventListener('input', filterTable);

            // Open the log for a template (replaces the old Restrictions_log.html?id=&name= page)
            function openRestrictionsLog(templateId, templateName) {
                templateName = templateName || 'Unknown Template';
                document.getElementById('rlTemplateName').innerHTML = `<i class="fa-solid fa-tag"></i> ${templateId || '?'} - ${templateName}`;
                const today = new Date();
                document.getElementById('rlLastUpdated').textContent = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
                actionFilter.value = ''; dateFrom.value = ''; dateTo.value = ''; searchText.value = '';
                restrictionLogs = generateRestrictionLogs(templateId, templateName);
                // plus the real changes recorded on the template's Restrictions page
                try {
                    const real = JSON.parse(localStorage.getItem('offerTemplate_' + templateId + '_restrictionLog') || '[]');
                    if (Array.isArray(real)) restrictionLogs = restrictionLogs.concat(real);
                } catch (e) {}
                renderLogs(restrictionLogs);
                mainEl.classList.add('rl-open');
            }
            function closeRestrictionsLog() { mainEl.classList.remove('rl-open'); }

            // Back: close this tab (the list stays open in the previous tab); if it can't be closed, show the list here
            document.getElementById('rlBackBtn').addEventListener('click', function() {
                window.close();
                setTimeout(function() {
                    closeRestrictionsLog();
                    try { history.replaceState(null, '', location.pathname); } catch (e) {}
                }, 150);
            });

            // "Show Restrictions Log" in the History popup opens this page in a new tab with ?restrictionsLog=1&id=&name=
            const params = new URLSearchParams(window.location.search);
            if (params.get('restrictionsLog') === '1') {
                openRestrictionsLog(params.get('id'), params.get('name'));
            }    })();
}

/* ===== view: restrictions ===== */
if (window.__PAGE_VIEW === 'restrictions') {
            // Variables to track context
            let currentContext = {
                type: null, // 'add' or 'edit' or 'delete'
                itemType: null, // 'aircraft', 'city', 'partner', 'codeshare', 'flight'
                itemId: null,
                itemName: null,
                containerId: null,
                editingItem: null // Reference to item being edited
            };

            // Template data
            let currentTemplateId = null;
            let currentTemplateName = null;

            // US-Bangla operating airports
            const airports = [
                { code: "DAC", name: "Hazrat Shahjalal International Airport" },
                { code: "CGP", name: "Shah Amanat International Airport" },
                { code: "ZYL", name: "Osmani International Airport" },
                { code: "JSR", name: "Jessore Airport" },
                { code: "BZL", name: "Barisal Airport" },
                { code: "CXB", name: "Cox's Bazar Airport" },
                { code: "RJH", name: "Shah Makhdum Airport" },
                { code: "SPD", name: "Saidpur Airport" },
                { code: "DXB", name: "Dubai International Airport" },
                { code: "MCT", name: "Muscat International Airport" },
                { code: "KUL", name: "Kuala Lumpur International Airport" },
                { code: "SIN", name: "Singapore Changi Airport" },
                { code: "BKK", name: "Suvarnabhumi Airport" },
                { code: "KTM", name: "Tribhuvan International Airport" },
                { code: "CCU", name: "Netaji Subhas Chandra Bose International Airport" }
            ];

            // Available aircraft types for dropdown
            const aircraftTypes = [
                "Airbus A300-600 Freighter",
                "Airbus A310-200 Passenger",
                "Airbus A330-300",
                "Airbus A380-800 Passenger",
                "ATR 72-600",
                "Cessna 172/207",
                "DHC8-Q400",
                "Boeing 737-800",
                "Boeing 737 MAX 8",
                "Boeing 777-300ER",
                "Boeing 787-9 Dreamliner",
                "Airbus A320neo",
                "Airbus A350-900"
            ];

            // Default data for new templates
            const defaultData = {
                aircraft: [
                    { id: 1, name: "Airbus A300-600 Freighter", status: "unauthorized" },
                    { id: 2, name: "Airbus A310-200 Passenger", status: "authorized" },
                    { id: 3, name: "Airbus A330-300", status: "authorized" },
                    { id: 4, name: "Airbus A380-800 Passenger", status: "authorized" },
                    { id: 5, name: "ATR 72-600", status: "authorized" },
                    { id: 6, name: "Cessna 172/207", status: "unauthorized" },
                    { id: 7, name: "DHC8-Q400", status: "authorized" },
                    { id: 8, name: "Boeing 737-800", status: "authorized" },
                    { id: 9, name: "Boeing 777-300ER", status: "authorized" },
                    { id: 10, name: "Boeing 787-9 Dreamliner", status: "authorized" },
                    { id: 11, name: "Boeing 737 MAX 8", status: "authorized" }
                ],
                cityPairs: [
                    { id: 1, name: "DAC → CGP", status: "authorized" },
                    { id: 2, name: "DAC → MCT", status: "authorized" },
                    { id: 3, name: "CGP → MCT", status: "authorized" },
                    { id: 4, name: "DAC → DXB", status: "authorized" },
                    { id: 5, name: "DAC → JFK", status: "unauthorized" },
                    { id: 6, name: "CGP → DXB", status: "authorized" },
                    { id: 7, name: "DAC → KUL", status: "authorized" },
                    { id: 8, name: "DAC → SIN", status: "authorized" },
                    { id: 9, name: "DAC → BKK", status: "authorized" },
                    { id: 10, name: "CGP → KUL", status: "unauthorized" }
                ],
                flightNumbers: [
                    { id: 1, name: "BS321 - DAC-CGP-MCT", flightNumber: "BS321", departure: "DAC", connecting: "CGP", arrival: "MCT" },
                    { id: 2, name: "BS322 - MCT-CGP-DAC", flightNumber: "BS322", departure: "MCT", connecting: "CGP", arrival: "DAC" },
                    { id: 3, name: "BS501 - DAC-DXB", flightNumber: "BS501", departure: "DAC", connecting: "", arrival: "DXB" },
                    { id: 4, name: "BS502 - DXB-DAC", flightNumber: "BS502", departure: "DXB", connecting: "", arrival: "DAC" },
                    { id: 5, name: "BS601 - DAC-KUL", flightNumber: "BS601", departure: "DAC", connecting: "", arrival: "KUL" },
                    { id: 6, name: "BS602 - KUL-DAC", flightNumber: "BS602", departure: "KUL", connecting: "", arrival: "DAC" }
                ],
                partners: [
                    { id: 1, name: "QR - Qatar Airways", status: "authorized" },
                    { id: 2, name: "EK - Emirates", status: "authorized" },
                    { id: 3, name: "GF - Gulf Air", status: "unauthorized" },
                    { id: 4, name: "SV - Saudia", status: "authorized" },
                    { id: 5, name: "TK - Turkish Airlines", status: "authorized" },
                    { id: 6, name: "AA - American Airlines", status: "authorized" },
                    { id: 7, name: "SQ - Singapore Airlines", status: "authorized" },
                    { id: 8, name: "MH - Malaysia Airlines", status: "authorized" },
                    { id: 9, name: "WY - Oman Air", status: "authorized" },
                    { id: 10, name: "KU - Kuwait Airways", status: "unauthorized" }
                ],
                codeshare: [
                    { id: 1, name: "Code share marketing block seat", status: "authorized" },
                    { id: 2, name: "Code share marketing free flow", status: "authorized" },
                    { id: 3, name: "Code share operating block seat", status: "authorized" },
                    { id: 4, name: "Code share operating free flow", status: "authorized" },
                    { id: 5, name: "Wet Lease", status: "unauthorized" }
                ]
            };

            // Defaults changed to ~80% authorized. Saved lists that are still exactly the OLD defaults (never edited) pick up the new ones.
            const OLD_DEFAULT_SIGNATURES = {
                aircraft: 'Airbus A300-600 Freighter:unauthorized|Airbus A310-200 Passenger:unauthorized|Airbus A330-300:unauthorized|Airbus A380-800 Passenger:unauthorized|ATR 72-600:authorized|Cessna 172/207:unauthorized|DHC8-Q400:unauthorized',
                cityPairs: 'DAC → CGP:authorized|DAC → MCT:authorized|CGP → MCT:authorized|DAC → DXB:authorized|DAC → JFK:unauthorized|CGP → DXB:authorized',
                partners: 'QR - Qatar Airways:authorized|EK - Emirates:authorized|GF - Gulf Air:unauthorized|SV - Saudia:unauthorized|TK - Turkish Airlines:authorized|AA - American Airlines:authorized'
            };
            function isUntouchedOldDefault(section, saved) {
                const sig = OLD_DEFAULT_SIGNATURES[section];
                return !!sig && saved.map(i => i.name + ':' + i.status).join('|') === sig;
            }
        
            function loadSavedData() {
                const key = name => localStorage.getItem(`offerTemplate_${storageId()}_${name}`);
                const sections = [
                    ['aircraft',      loadAircraftData, loadDefaultAircraftData],
                    ['cityPairs',     loadCityData,     loadDefaultCityData],
                    ['flightNumbers', loadFlightData,   loadDefaultFlightData],
                    ['partners',      loadPartnerData,  loadDefaultPartnerData],
                    ['codeShare',     loadCodeShareData, loadDefaultCodeShareData]
                ];
                // Saved data for this template if present (and readable), otherwise the defaults
                sections.forEach(([name, loadSaved, loadDefault]) => {
                    const saved = safeParse(key(name));
                    if (saved && !isUntouchedOldDefault(name, saved)) loadSaved(saved); else loadDefault();
                });
            }
                    function loadDefaultData() {
                loadDefaultAircraftData();
                loadDefaultCityData();
                loadDefaultFlightData();
                loadDefaultPartnerData();
                loadDefaultCodeShareData();
            }
        
            function loadDefaultAircraftData() {
                const container = document.getElementById('aircraftTypesContainer');
                container.innerHTML = '';
            
                defaultData.aircraft.forEach(item => {
                    const itemCard = createAircraftCard(item);
                    container.appendChild(itemCard);
                });
            }
        
            function loadDefaultCityData() {
                const container = document.getElementById('cityPairsContainer');
                container.innerHTML = '';
            
                defaultData.cityPairs.forEach(item => {
                    const itemCard = createCityCard(item);
                    container.appendChild(itemCard);
                });
            }
        
            function loadDefaultFlightData() {
                const container = document.getElementById('flightNumbersContainer');
                container.innerHTML = '';
            
                defaultData.flightNumbers.forEach(item => {
                    const itemCard = createFlightCard(item);
                    container.appendChild(itemCard);
                });
            }
        
            function loadDefaultPartnerData() {
                const container = document.getElementById('partnersContainer');
                container.innerHTML = '';
            
                defaultData.partners.forEach(item => {
                    const itemCard = createPartnerCard(item);
                    container.appendChild(itemCard);
                });
            }
        
            function loadDefaultCodeShareData() {
                const container = document.getElementById('codeShareContainer');
                container.innerHTML = '';
            
                defaultData.codeshare.forEach(item => {
                    const itemCard = createCodeShareCard(item);
                    container.appendChild(itemCard);
                });
            }
        
            function loadAircraftData(data) {
                const container = document.getElementById('aircraftTypesContainer');
                container.innerHTML = '';
            
                data.forEach(item => {
                    const itemCard = createAircraftCard(item);
                    container.appendChild(itemCard);
                });
            }
        
            function loadCityData(data) {
                const container = document.getElementById('cityPairsContainer');
                container.innerHTML = '';
            
                data.forEach(item => {
                    const itemCard = createCityCard(item);
                    container.appendChild(itemCard);
                });
            }
        
            function loadFlightData(data) {
                const container = document.getElementById('flightNumbersContainer');
                container.innerHTML = '';
            
                data.forEach(item => {
                    const itemCard = createFlightCard(item);
                    container.appendChild(itemCard);
                });
            }
        
            function loadPartnerData(data) {
                const container = document.getElementById('partnersContainer');
                container.innerHTML = '';
            
                data.forEach(item => {
                    const itemCard = createPartnerCard(item);
                    container.appendChild(itemCard);
                });
            }
        
            function loadCodeShareData(data) {
                const container = document.getElementById('codeShareContainer');
                container.innerHTML = '';
            
                data.forEach(item => {
                    const itemCard = createCodeShareCard(item);
                    container.appendChild(itemCard);
                });
            }
        
            function saveAllData() {
            
            
                // Save aircraft data
                const aircraftItems = document.querySelectorAll('#aircraftTypesContainer .item-card');
                const aircraftData = [];
                aircraftItems.forEach(item => {
                    aircraftData.push({
                        id: item.getAttribute('data-id'),
                        name: item.getAttribute('data-name'),
                        status: item.getAttribute('data-status'),
                        type: item.getAttribute('data-type')
                    });
                });
                localStorage.setItem(`offerTemplate_${storageId()}_aircraft`, JSON.stringify(aircraftData));
            
                // Save city pairs data
                const cityItems = document.querySelectorAll('#cityPairsContainer .item-card');
                const cityData = [];
                cityItems.forEach(item => {
                    cityData.push({
                        id: item.getAttribute('data-id'),
                        name: item.getAttribute('data-name'),
                        status: item.getAttribute('data-status'),
                        type: item.getAttribute('data-type')
                    });
                });
                localStorage.setItem(`offerTemplate_${storageId()}_cityPairs`, JSON.stringify(cityData));
            
                // Save flight numbers data
                const flightItems = document.querySelectorAll('#flightNumbersContainer .item-card');
                const flightData = [];
                flightItems.forEach(item => {
                    flightData.push({
                        id: item.getAttribute('data-id'),
                        name: item.getAttribute('data-name'),
                        flightNumber: item.getAttribute('data-flight-number'),
                        departure: item.getAttribute('data-departure'),
                        connecting: item.getAttribute('data-connecting'),
                        arrival: item.getAttribute('data-arrival')
                    });
                });
                localStorage.setItem(`offerTemplate_${storageId()}_flightNumbers`, JSON.stringify(flightData));
            
                // Save partners data
                const partnerItems = document.querySelectorAll('#partnersContainer .item-card');
                const partnerData = [];
                partnerItems.forEach(item => {
                    partnerData.push({
                        id: item.getAttribute('data-id'),
                        name: item.getAttribute('data-name'),
                        status: item.getAttribute('data-status'),
                        type: item.getAttribute('data-type')
                    });
                });
                localStorage.setItem(`offerTemplate_${storageId()}_partners`, JSON.stringify(partnerData));
            
                // Save codeshare data
                const codeshareItems = document.querySelectorAll('#codeShareContainer .item-card');
                const codeshareData = [];
                codeshareItems.forEach(item => {
                    codeshareData.push({
                        id: item.getAttribute('data-id'),
                        name: item.getAttribute('data-name'),
                        status: item.getAttribute('data-status'),
                        type: item.getAttribute('data-type')
                    });
                });
                localStorage.setItem(`offerTemplate_${storageId()}_codeShare`, JSON.stringify(codeshareData));
            
                // Update stats
                updateStats();
                markSaved();
            }
        
            function resetPage() {
                if (confirm('Are you sure you want to reset the page? This will reload the default data and all unsaved changes will be lost.')) {
                    // Clear localStorage for this template
                    {
                        localStorage.removeItem(`offerTemplate_${storageId()}_aircraft`);
                        localStorage.removeItem(`offerTemplate_${storageId()}_cityPairs`);
                        localStorage.removeItem(`offerTemplate_${storageId()}_flightNumbers`);
                        localStorage.removeItem(`offerTemplate_${storageId()}_partners`);
                        localStorage.removeItem(`offerTemplate_${storageId()}_codeShare`);
                    }
                
                    // Reload the page
                    location.reload();
                }
            }
        
        
        
        
            // Each section's search box / status filter (their ids don't follow one naming pattern)
            const SECTION_CONTROLS = {
                aircraftTypesContainer:  { search: 'aircraftSearch', status: 'aircraftStatusFilter' },
                cityPairsContainer:      { search: 'citySearch',     status: 'cityStatusFilter' },
                flightNumbersContainer:  { search: 'flightSearch',   status: null },
                partnersContainer:       { search: 'partnerSearch',   status: 'partnerStatusFilter' },
                codeShareContainer:      { search: 'codeShareSearch', status: 'codeShareStatusFilter' }
            };
            function searchBoxFor(containerId) { const c = SECTION_CONTROLS[containerId]; return c && c.search ? document.getElementById(c.search) : null; }
            function statusFilterFor(containerId) { const c = SECTION_CONTROLS[containerId]; return c && c.status ? document.getElementById(c.status) : null; }
            function escapeHtml(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
            function safeParse(raw) { try { const v = JSON.parse(raw); return Array.isArray(v) ? v : null; } catch (e) { return null; } }
            // Without a template id in the URL the page still works and saves under a shared "default" key
            function storageId() { return currentTemplateId || 'default'; }
        
        
        
        
            function setupAddButtons() {
                // Aircraft add button
                document.getElementById('addAircraftBtn').addEventListener('click', function() {
                    currentContext.type = 'add';
                    currentContext.itemType = 'aircraft';
                
                    showAddModal('Add New Aircraft Type', 'aircraft');
                });
            
                // City Pair add button
                document.getElementById('addCityPairBtn').addEventListener('click', function() {
                    currentContext.type = 'add';
                    currentContext.itemType = 'city';
                
                    showAddModal('Add New City Pair', 'city');
                });
            
                // Flight Number add button
                document.getElementById('addFlightNumberBtn').addEventListener('click', function() {
                    currentContext.type = 'add';
                    currentContext.itemType = 'flight';
                
                    showAddModal('Add New Flight Number', 'flight');
                });
            
                // Partner add button
                document.getElementById('addPartnerBtn').addEventListener('click', function() {
                    currentContext.type = 'add';
                    currentContext.itemType = 'partner';
                
                    showAddModal('Add New Partner', 'partner');
                });
            
                // CodeShare add button
                document.getElementById('addCodeShareBtn').addEventListener('click', function() {
                    currentContext.type = 'add';
                    currentContext.itemType = 'codeshare';
                
                    showAddModal('Add New CodeShare Type', 'codeshare');
                });
            }
        
            function setupEditButtons() {
                // Add click event to all edit icons in item actions
                document.addEventListener('click', function(e) {
                    if (e.target.closest('.item-edit')) {
                        e.stopPropagation();
                    
                        const itemCard = e.target.closest('.item-card');
                        if (!itemCard) return;
                    
                        currentContext.type = 'edit';
                        currentContext.itemType = itemCard.getAttribute('data-type');
                        currentContext.itemId = itemCard.getAttribute('data-id');
                        currentContext.itemName = itemCard.getAttribute('data-name') || itemCard.querySelector('.item-name').textContent;
                        currentContext.editingItem = itemCard;
                    
                        // Determine container ID
                        if (itemCard.closest('#aircraftTypesContainer')) {
                            currentContext.containerId = 'aircraftTypesContainer';
                        } else if (itemCard.closest('#cityPairsContainer')) {
                            currentContext.containerId = 'cityPairsContainer';
                        } else if (itemCard.closest('#flightNumbersContainer')) {
                            currentContext.containerId = 'flightNumbersContainer';
                        } else if (itemCard.closest('#partnersContainer')) {
                            currentContext.containerId = 'partnersContainer';
                        } else if (itemCard.closest('#codeShareContainer')) {
                            currentContext.containerId = 'codeShareContainer';
                        }
                    
                        // Show edit modal with current data
                        showEditModal();
                    }
                });
            }
        
            function setupDeleteButtons() {
                // Clear all buttons already set up in previous code
                // Individual delete buttons are now edit buttons
            }
        
            function setupClearAllButtons() {
                // Aircraft clear all
                document.getElementById('clearAircraftBtn').addEventListener('click', function() {
                    currentContext.type = 'delete';
                    currentContext.itemType = 'aircraft';
                    currentContext.containerId = 'aircraftTypesContainer';
                
                    const itemCount = document.querySelectorAll('#aircraftTypesContainer .item-card').length;
                    showDeleteModal(
                        'Clear All Aircraft Types', 
                        `Are you sure you want to delete all <strong>${itemCount} aircraft types</strong>? This will remove all aircraft from this template and cannot be undone.`
                    );
                });
            
                // City Pairs clear all
                document.getElementById('clearCityPairsBtn').addEventListener('click', function() {
                    currentContext.type = 'delete';
                    currentContext.itemType = 'city';
                    currentContext.containerId = 'cityPairsContainer';
                
                    const itemCount = document.querySelectorAll('#cityPairsContainer .item-card').length;
                    showDeleteModal(
                        'Clear All City Pairs', 
                        `Are you sure you want to delete all <strong>${itemCount} city pairs</strong>? This will remove all city pairs from this template and cannot be undone.`
                    );
                });
            
                // Flight Numbers clear all
                document.getElementById('clearFlightNumbersBtn').addEventListener('click', function() {
                    currentContext.type = 'delete';
                    currentContext.itemType = 'flight';
                    currentContext.containerId = 'flightNumbersContainer';
                
                    const itemCount = document.querySelectorAll('#flightNumbersContainer .item-card').length;
                    showDeleteModal(
                        'Clear All Flight Numbers', 
                        `Are you sure you want to delete all <strong>${itemCount} flight numbers</strong>? This will remove all flight numbers from this template and cannot be undone.`
                    );
                });
            
                // Partners clear all
                document.getElementById('clearPartnersBtn').addEventListener('click', function() {
                    currentContext.type = 'delete';
                    currentContext.itemType = 'partner';
                    currentContext.containerId = 'partnersContainer';
                
                    const itemCount = document.querySelectorAll('#partnersContainer .item-card').length;
                    showDeleteModal(
                        'Clear All Partners', 
                        `Are you sure you want to delete all <strong>${itemCount} partners</strong>? This will remove all partners from this template and cannot be undone.`
                    );
                });
            
                // CodeShare clear all
                document.getElementById('clearCodeShareBtn').addEventListener('click', function() {
                    currentContext.type = 'delete';
                    currentContext.itemType = 'codeshare';
                    currentContext.containerId = 'codeShareContainer';
                
                    const itemCount = document.querySelectorAll('#codeShareContainer .item-card').length;
                    showDeleteModal(
                        'Clear All CodeShare Types', 
                        `Are you sure you want to delete all <strong>${itemCount} codeshare types</strong>? This will remove all codeshare types from this template and cannot be undone.`
                    );
                });
            }
        
            function setupModalEvents() {
                // Add modal events
                const addModal = document.getElementById('addModal');
                const cancelAddBtn = document.getElementById('cancelAdd');
                const submitAddBtn = document.getElementById('submitAdd');
                const addItemForm = document.getElementById('addItemForm');
            
                cancelAddBtn.addEventListener('click', function() {
                    addModal.classList.remove('active');
                    resetAddForm();
                });
            
                submitAddBtn.addEventListener('click', function() {
                    if (validateAddForm()) {
                        addNewItem();
                        addModal.classList.remove('active');
                        resetAddForm();
                    }
                });
            
                // Edit modal events
                const editModal = document.getElementById('editModal');
                const cancelEditBtn = document.getElementById('cancelEdit');
                const submitEditBtn = document.getElementById('submitEdit');
            
                cancelEditBtn.addEventListener('click', function() {
                    editModal.classList.remove('active');
                    resetEditForm();
                });
            
                submitEditBtn.addEventListener('click', function() {
                    if (validateEditForm()) {
                        updateItem();
                        editModal.classList.remove('active');
                        resetEditForm();
                    }
                });
            
                // Delete modal events
                const deleteModal = document.getElementById('deleteModal');
                const cancelDeleteBtn = document.getElementById('cancelDelete');
                const confirmDeleteBtn = document.getElementById('confirmDelete');
            
                cancelDeleteBtn.addEventListener('click', function() {
                    deleteModal.classList.remove('active');
                });
            
                confirmDeleteBtn.addEventListener('click', function() {
                    deleteAllItems();
                    deleteModal.classList.remove('active');
                });
            
                // Typing / choosing something clears the inline error
                [addModal, editModal].forEach(m => ['input', 'change'].forEach(ev => m.addEventListener(ev, clearFormError)));

                // Close modals when clicking outside
                [addModal, editModal, deleteModal].forEach(modal => {
                    modal.addEventListener('click', function(e) {
                        if (e.target === modal) {
                            modal.classList.remove('active');
                            if (modal === addModal) resetAddForm();
                            if (modal === editModal) resetEditForm();
                        }
                    });
                });
            }
        
            function showAddModal(title, itemType) {
                document.getElementById('modalTitle').textContent = title;
            
                // Reset form and show appropriate input based on item type
                resetAddForm();
            
                // Show/hide appropriate input field
                const nameInput = document.getElementById('itemName');
                const aircraftDropdown = document.getElementById('aircraftDropdown');
                const codeInput = document.getElementById('itemCode');
                const nameLabel = document.getElementById('itemNameLabel');
                const descriptionField = document.getElementById('descriptionField');
                const statusField = document.getElementById('statusField');
                const cityPairFields = document.getElementById('cityPairFields');
                const flightNumberFields = document.getElementById('flightNumberFields');
            
                // Hide all inputs first
                nameInput.style.display = 'none';
                aircraftDropdown.style.display = 'none';
                codeInput.style.display = 'none';
                descriptionField.style.display = 'none';
                cityPairFields.style.display = 'none';
                flightNumberFields.style.display = 'none';
                statusField.style.display = 'block';
            
                if (itemType === 'aircraft') {
                    nameLabel.textContent = 'Aircraft Type';
                    aircraftDropdown.style.display = 'block';
                    aircraftDropdown.required = true;
                
                    // Remove already added aircraft from dropdown
                    const container = document.getElementById('aircraftTypesContainer');
                    const existingItems = container.querySelectorAll('.item-card');
                    const existingNames = Array.from(existingItems).map(item => item.getAttribute('data-name'));
                
                    // Filter dropdown options
                    const options = aircraftDropdown.querySelectorAll('option');
                    options.forEach(option => {
                        if (option.value && existingNames.includes(option.value)) {
                            option.style.display = 'none';
                            option.disabled = true;
                        } else {
                            option.style.display = 'block';
                            option.disabled = false;
                        }
                    });
                } else if (itemType === 'city') {
                    nameLabel.textContent = 'City Pair';
                    cityPairFields.style.display = 'block';
                
                    // Set default status to authorized
                    document.getElementById('statusAuthorized').checked = true;
                } else if (itemType === 'flight') {
                    nameLabel.textContent = 'Flight Number Details';
                    flightNumberFields.style.display = 'block';
                    statusField.style.display = 'none'; // No status field for flight numbers
                } else if (itemType === 'partner') {
                    nameLabel.textContent = 'Partner Name';
                    nameInput.placeholder = 'Enter partner name (e.g., QR - Qatar Airways)';
                    nameInput.style.display = 'block';
                    nameInput.required = true;
                    descriptionField.style.display = 'block';
                } else if (itemType === 'codeshare') {
                    nameLabel.textContent = 'CodeShare Type';
                    nameInput.placeholder = 'Enter codeshare type name';
                    nameInput.style.display = 'block';
                    nameInput.required = true;
                    descriptionField.style.display = 'block';
                }
            
                // Set default status to authorized
                document.getElementById('statusAuthorized').checked = true;
            
                document.getElementById('addModal').classList.add('active');
            
                // Focus on first visible input
                if (itemType === 'aircraft') {
                    aircraftDropdown.focus();
                } else if (itemType === 'city') {
                    document.getElementById('departureAirport').focus();
                } else if (itemType === 'flight') {
                    document.getElementById('flightNumberInput').focus();
                } else {
                    nameInput.focus();
                }
            }
        
            function showEditModal() {
                const item = currentContext.editingItem;
                const itemName = item.getAttribute('data-name') || item.querySelector('.item-name').textContent;
                const itemStatus = item.getAttribute('data-status') || 'authorized';
            
                document.getElementById('editModalTitle').textContent = 'Edit ' + ({ aircraft: 'Aircraft Type', city: 'City Pair', flight: 'Flight Number', partner: 'Partner', codeshare: 'CodeShare Type' }[currentContext.itemType] || 'Item');
            
                // Reset form and show appropriate input based on item type
                resetEditForm();
            
                // Show/hide appropriate input field
                const nameInput = document.getElementById('editItemName');
                const aircraftDropdown = document.getElementById('editAircraftDropdown');
                const codeInput = document.getElementById('editItemCode');
                const nameLabel = document.getElementById('editItemNameLabel');
                const descriptionField = document.getElementById('editDescriptionField');
                const statusField = document.getElementById('editStatusField');
                const cityPairFields = document.getElementById('editCityPairFields');
                const flightNumberFields = document.getElementById('editFlightNumberFields');
            
                // Hide all inputs first
                nameInput.style.display = 'none';
                aircraftDropdown.style.display = 'none';
                codeInput.style.display = 'none';
                descriptionField.style.display = 'none';
                cityPairFields.style.display = 'none';
                flightNumberFields.style.display = 'none';
                statusField.style.display = 'block';
            
                if (currentContext.itemType === 'aircraft') {
                    nameLabel.textContent = 'Aircraft Type';
                    aircraftDropdown.style.display = 'block';
                    aircraftDropdown.value = itemName;
                    aircraftDropdown.required = true;
                
                    // Remove already added aircraft from dropdown (except current one)
                    const container = document.getElementById('aircraftTypesContainer');
                    const existingItems = container.querySelectorAll('.item-card');
                    const existingNames = Array.from(existingItems)
                        .map(item => item.getAttribute('data-name'))
                        .filter(name => name !== itemName); // Exclude current item
                
                    // Filter dropdown options
                    const options = aircraftDropdown.querySelectorAll('option');
                    options.forEach(option => {
                        if (option.value && existingNames.includes(option.value)) {
                            option.style.display = 'none';
                            option.disabled = true;
                        } else {
                            option.style.display = 'block';
                            option.disabled = false;
                        }
                    });
                } else if (currentContext.itemType === 'city') {
                    nameLabel.textContent = 'City Pair';
                    cityPairFields.style.display = 'block';
                
                    // Parse current city pair
                    const currentName = item.getAttribute('data-name');
                    if (currentName && currentName.includes('→')) {
                        const parts = currentName.split('→').map(part => part.trim());
                        if (parts.length === 2) {
                            document.getElementById('editDepartureAirport').value = parts[0];
                            document.getElementById('editArrivalAirport').value = parts[1];
                        }
                    }
                } else if (currentContext.itemType === 'flight') {
                    nameLabel.textContent = 'Flight Number Details';
                    flightNumberFields.style.display = 'block';
                    statusField.style.display = 'none'; // No status field for flight numbers
                
                    // Populate flight number fields
                    document.getElementById('editFlightNumberInput').value = item.getAttribute('data-flight-number') || '';
                    document.getElementById('editFlightDepartureAirport').value = item.getAttribute('data-departure') || '';
                    document.getElementById('editFlightConnectingAirport').value = item.getAttribute('data-connecting') || '';
                    document.getElementById('editFlightArrivalAirport').value = item.getAttribute('data-arrival') || '';
                } else {
                    nameLabel.textContent = 'Name';
                    nameInput.value = itemName;
                    nameInput.style.display = 'block';
                    nameInput.required = true;
                
                    if (currentContext.itemType === 'partner' || currentContext.itemType === 'codeshare') {
                        descriptionField.style.display = 'block';
                    }
                }
            
                // Set status
                if (itemStatus === 'authorized') {
                    document.getElementById('editStatusAuthorized').checked = true;
                } else {
                    document.getElementById('editStatusUnauthorized').checked = true;
                }
            
                document.getElementById('editModal').classList.add('active');
            
                // Focus on first visible input
                if (currentContext.itemType === 'aircraft') {
                    aircraftDropdown.focus();
                } else if (currentContext.itemType === 'city') {
                    document.getElementById('editDepartureAirport').focus();
                } else if (currentContext.itemType === 'flight') {
                    document.getElementById('editFlightNumberInput').focus();
                } else {
                    nameInput.focus();
                }
            }
        
            // Validation messages are shown inside the open Add/Edit popup (no browser "This page says" box)
            function formAlert(message) {
                const modal = document.getElementById('editModal').classList.contains('active') ? document.getElementById('editModal') : document.getElementById('addModal');
                const body = modal.querySelector('.modal-body');
                let box = body.querySelector('.form-error');
                if (!box) {
                    box = document.createElement('div');
                    box.className = 'form-error';
                    body.appendChild(box);
                }
                box.innerHTML = '<i class="fa-solid fa-circle-exclamation"></i><span></span>';
                box.querySelector('span').textContent = message;
                box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
                box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            }
            function clearFormError() { document.querySelectorAll('.form-error').forEach(el => el.remove()); }
            function resetAddForm() {
                clearFormError();
                const form = document.getElementById('addItemForm');
                form.reset();
            
                // Reset all fields to default state
                document.getElementById('itemName').style.display = 'none';
                document.getElementById('aircraftDropdown').style.display = 'none';
                document.getElementById('itemCode').style.display = 'none';
                document.getElementById('descriptionField').style.display = 'none';
                document.getElementById('cityPairFields').style.display = 'none';
                document.getElementById('flightNumberFields').style.display = 'none';
                document.getElementById('statusField').style.display = 'block';
            
                // Reset dropdown options
                const aircraftOptions = document.querySelectorAll('#aircraftDropdown option');
                aircraftOptions.forEach(option => {
                    option.style.display = 'block';
                    option.disabled = false;
                });
            }
        
            function resetEditForm() {
                clearFormError();
                const form = document.getElementById('editItemForm');
                form.reset();
            
                // Reset all fields to default state
                document.getElementById('editItemName').style.display = 'none';
                document.getElementById('editAircraftDropdown').style.display = 'none';
                document.getElementById('editItemCode').style.display = 'none';
                document.getElementById('editDescriptionField').style.display = 'none';
                document.getElementById('editCityPairFields').style.display = 'none';
                document.getElementById('editFlightNumberFields').style.display = 'none';
                document.getElementById('editStatusField').style.display = 'block';
            
                // Reset dropdown options
                const aircraftOptions = document.querySelectorAll('#editAircraftDropdown option');
                aircraftOptions.forEach(option => {
                    option.style.display = 'block';
                    option.disabled = false;
                });
            }
        
            function validateAddFormBase() {
                if (currentContext.itemType === 'aircraft') {
                    const aircraftDropdown = document.getElementById('aircraftDropdown');
                    if (!aircraftDropdown.value) {
                        formAlert('Please select an aircraft type');
                        aircraftDropdown.focus();
                        return false;
                    }
                } else if (currentContext.itemType === 'city') {
                    const departureAirport = document.getElementById('departureAirport');
                    const arrivalAirport = document.getElementById('arrivalAirport');
                
                    if (!departureAirport.value) {
                        formAlert('Please select departure airport');
                        departureAirport.focus();
                        return false;
                    }
                
                    if (!arrivalAirport.value) {
                        formAlert('Please select arrival airport');
                        arrivalAirport.focus();
                        return false;
                    }
                
                    if (departureAirport.value === arrivalAirport.value) {
                        formAlert('Departure and arrival airports cannot be the same');
                        departureAirport.focus();
                        return false;
                    }
                } else if (currentContext.itemType === 'flight') {
                    const flightNumber = document.getElementById('flightNumberInput');
                    const departureAirport = document.getElementById('flightDepartureAirport');
                    const arrivalAirport = document.getElementById('flightArrivalAirport');
                
                    if (!flightNumber.value.trim()) {
                        formAlert('Please enter flight number');
                        flightNumber.focus();
                        return false;
                    }
                
                    if (!departureAirport.value) {
                        formAlert('Please select departure airport');
                        departureAirport.focus();
                        return false;
                    }
                
                    if (!arrivalAirport.value) {
                        formAlert('Please select arrival airport');
                        arrivalAirport.focus();
                        return false;
                    }
                
                    if (departureAirport.value === arrivalAirport.value) {
                        formAlert('Departure and arrival airports cannot be the same');
                        departureAirport.focus();
                        return false;
                    }
                
                    const connectingAirport = document.getElementById('flightConnectingAirport').value;
                    if (connectingAirport && (connectingAirport === departureAirport.value || connectingAirport === arrivalAirport.value)) {
                        formAlert('Connecting airport must be different from departure and arrival airports');
                        return false;
                    }
                } else {
                    const nameInput = document.getElementById('itemName');
                    if (!nameInput.value.trim()) {
                        formAlert('Please enter a name');
                        nameInput.focus();
                        return false;
                    }
                }
                return true;
            }
        
            function validateEditFormBase() {
                if (currentContext.itemType === 'aircraft') {
                    const aircraftDropdown = document.getElementById('editAircraftDropdown');
                    if (!aircraftDropdown.value) {
                        formAlert('Please select an aircraft type');
                        aircraftDropdown.focus();
                        return false;
                    }
                } else if (currentContext.itemType === 'city') {
                    const departureAirport = document.getElementById('editDepartureAirport');
                    const arrivalAirport = document.getElementById('editArrivalAirport');
                
                    if (!departureAirport.value) {
                        formAlert('Please select departure airport');
                        departureAirport.focus();
                        return false;
                    }
                
                    if (!arrivalAirport.value) {
                        formAlert('Please select arrival airport');
                        arrivalAirport.focus();
                        return false;
                    }
                
                    if (departureAirport.value === arrivalAirport.value) {
                        formAlert('Departure and arrival airports cannot be the same');
                        departureAirport.focus();
                        return false;
                    }
                } else if (currentContext.itemType === 'flight') {
                    const flightNumber = document.getElementById('editFlightNumberInput');
                    const departureAirport = document.getElementById('editFlightDepartureAirport');
                    const arrivalAirport = document.getElementById('editFlightArrivalAirport');
                
                    if (!flightNumber.value.trim()) {
                        formAlert('Please enter flight number');
                        flightNumber.focus();
                        return false;
                    }
                
                    if (!departureAirport.value) {
                        formAlert('Please select departure airport');
                        departureAirport.focus();
                        return false;
                    }
                
                    if (!arrivalAirport.value) {
                        formAlert('Please select arrival airport');
                        arrivalAirport.focus();
                        return false;
                    }
                
                    if (departureAirport.value === arrivalAirport.value) {
                        formAlert('Departure and arrival airports cannot be the same');
                        departureAirport.focus();
                        return false;
                    }
                
                    const connectingAirport = document.getElementById('editFlightConnectingAirport').value;
                    if (connectingAirport && (connectingAirport === departureAirport.value || connectingAirport === arrivalAirport.value)) {
                        formAlert('Connecting airport must be different from departure and arrival airports');
                        return false;
                    }
                } else {
                    const nameInput = document.getElementById('editItemName');
                    if (!nameInput.value.trim()) {
                        formAlert('Please enter a name');
                        nameInput.focus();
                        return false;
                    }
                }
                return true;
            }
        
            const CONTAINER_BY_TYPE = { aircraft: 'aircraftTypesContainer', city: 'cityPairsContainer', flight: 'flightNumbersContainer', partner: 'partnersContainer', codeshare: 'codeShareContainer' };
            // The display name the form would create, e.g. "DAC → CGP" or "BS321 - DAC-CGP-MCT"
            function pendingItemName(isEdit) {
                const g = id => document.getElementById(isEdit ? 'edit' + id.charAt(0).toUpperCase() + id.slice(1) : id).value;
                switch (currentContext.itemType) {
                    case 'aircraft': return g('aircraftDropdown');
                    case 'city': return `${g('departureAirport')} → ${g('arrivalAirport')}`;
                    case 'flight': {
                        const fn = g('flightNumberInput').trim(), d = g('flightDepartureAirport'), c = g('flightConnectingAirport'), a = g('flightArrivalAirport');
                        return c ? `${fn} - ${d}-${c}-${a}` : `${fn} - ${d}-${a}`;
                    }
                    default: return g('itemName').trim();
                }
            }
            function isDuplicateItem(isEdit) {
                const name = pendingItemName(isEdit).toLowerCase();
                const container = document.getElementById(CONTAINER_BY_TYPE[currentContext.itemType]);
                if (!container) return false;
                const self = isEdit ? currentContext.editingItem : null;
                return Array.from(container.querySelectorAll('.item-card')).some(el => el !== self && (el.getAttribute('data-name') || '').toLowerCase() === name);
            }
            function validateAddForm() {
                if (!validateAddFormBase()) return false;
                if (isDuplicateItem(false)) { formAlert('This item already exists in the list'); return false; }
                return true;
            }
            function validateEditForm() {
                if (!validateEditFormBase()) return false;
                if (isDuplicateItem(true)) { formAlert('This item already exists in the list'); return false; }
                return true;
            }
            function showDeleteModal(title, message) {
                document.getElementById('deleteModalTitle').textContent = title;
                document.getElementById('deleteModalMessage').innerHTML = message;
                document.getElementById('deleteModal').classList.add('active');
            }
        
            function addNewItem() {
                let itemName, itemStatus;
            
                if (currentContext.itemType === 'aircraft') {
                    itemName = document.getElementById('aircraftDropdown').value;
                    itemStatus = document.querySelector('input[name="itemStatus"]:checked').value;
                } else if (currentContext.itemType === 'city') {
                    const departure = document.getElementById('departureAirport').value;
                    const arrival = document.getElementById('arrivalAirport').value;
                    itemName = `${departure} → ${arrival}`;
                    itemStatus = document.querySelector('input[name="itemStatus"]:checked').value;
                } else if (currentContext.itemType === 'flight') {
                    const flightNumber = document.getElementById('flightNumberInput').value.trim();
                    const departure = document.getElementById('flightDepartureAirport').value;
                    const connecting = document.getElementById('flightConnectingAirport').value;
                    const arrival = document.getElementById('flightArrivalAirport').value;
                
                    // Build display name
                    if (connecting) {
                        itemName = `${flightNumber} - ${departure}-${connecting}-${arrival}`;
                    } else {
                        itemName = `${flightNumber} - ${departure}-${arrival}`;
                    }
                    itemStatus = null; // No status for flight numbers
                } else {
                    itemName = document.getElementById('itemName').value.trim();
                    itemStatus = document.querySelector('input[name="itemStatus"]:checked').value;
                }
            
                // Generate unique ID
                const itemId = Date.now();
            
                // Determine container based on item type
                let containerId;
                switch(currentContext.itemType) {
                    case 'aircraft':
                        containerId = 'aircraftTypesContainer';
                        break;
                    case 'city':
                        containerId = 'cityPairsContainer';
                        break;
                    case 'flight':
                        containerId = 'flightNumbersContainer';
                        break;
                    case 'partner':
                        containerId = 'partnersContainer';
                        break;
                    case 'codeshare':
                        containerId = 'codeShareContainer';
                        break;
                    default:
                        return;
                }
            
                const container = document.getElementById(containerId);
            
                // Create new item card
                let itemCard;
                if (currentContext.itemType === 'flight') {
                    const flightNumber = document.getElementById('flightNumberInput').value.trim();
                    const departure = document.getElementById('flightDepartureAirport').value;
                    const connecting = document.getElementById('flightConnectingAirport').value;
                    const arrival = document.getElementById('flightArrivalAirport').value;
                
                    itemCard = createFlightCard({
                        id: itemId, 
                        name: itemName,
                        flightNumber: flightNumber,
                        departure: departure,
                        connecting: connecting,
                        arrival: arrival
                    });
                } else if (currentContext.itemType === 'aircraft') {
                    itemCard = createAircraftCard({id: itemId, name: itemName, status: itemStatus});
                } else if (currentContext.itemType === 'city') {
                    const departure = document.getElementById('departureAirport').value;
                    const arrival = document.getElementById('arrivalAirport').value;
                
                    itemCard = createCityCard({
                        id: itemId, 
                        name: itemName, 
                        status: itemStatus,
                        departure: departure,
                        arrival: arrival
                    });
                } else if (currentContext.itemType === 'partner') {
                    itemCard = createPartnerCard({id: itemId, name: itemName, status: itemStatus});
                } else if (currentContext.itemType === 'codeshare') {
                    itemCard = createCodeShareCard({id: itemId, name: itemName, status: itemStatus});
                }
            
                // Add animation
                itemCard.style.opacity = '0';
                itemCard.style.transform = 'translateY(-10px)';
            
                // Add to container
                container.appendChild(itemCard);
            
                // Animate in
                setTimeout(() => {
                    itemCard.style.transition = 'all 0.3s ease';
                    itemCard.style.opacity = '1';
                    itemCard.style.transform = 'translateY(0)';
                }, 10);
            
                // Apply current filters
                const searchBox = searchBoxFor(containerId);
                const statusFilter = statusFilterFor(containerId);
            
                if (searchBox && searchBox.value) {
                    filterItems(containerId, searchBox.value);
                }
                if (statusFilter) {
                    filterByStatus(containerId, statusFilter.value);
                }
            
                // Update stats
                updateStats();
            
                // Save data
                saveAllData();
            
                // Show notification
                logRestrictionEvent('RESTRICTION', `Added ${currentContext.itemType} restriction "${itemName}"`);
                showNotification(`"${itemName}" has been added successfully!`);
            }
        
            function updateItem() {
                const item = currentContext.editingItem;
                let newName;
            
                if (currentContext.itemType === 'aircraft') {
                    newName = document.getElementById('editAircraftDropdown').value;
                } else if (currentContext.itemType === 'city') {
                    const departure = document.getElementById('editDepartureAirport').value;
                    const arrival = document.getElementById('editArrivalAirport').value;
                    newName = `${departure} → ${arrival}`;
                } else if (currentContext.itemType === 'flight') {
                    const flightNumber = document.getElementById('editFlightNumberInput').value.trim();
                    const departure = document.getElementById('editFlightDepartureAirport').value;
                    const connecting = document.getElementById('editFlightConnectingAirport').value;
                    const arrival = document.getElementById('editFlightArrivalAirport').value;
                
                    // Build display name
                    if (connecting) {
                        newName = `${flightNumber} - ${departure}-${connecting}-${arrival}`;
                    } else {
                        newName = `${flightNumber} - ${departure}-${arrival}`;
                    }
                } else {
                    newName = document.getElementById('editItemName').value.trim();
                }
            
                const newStatus = document.querySelector('input[name="editItemStatus"]:checked')?.value;
            
                // Update data attributes
                item.setAttribute('data-name', newName);
                if (newStatus) {
                    item.setAttribute('data-status', newStatus);
                }
            
                // Update flight specific attributes
                if (currentContext.itemType === 'flight') {
                    const flightNumber = document.getElementById('editFlightNumberInput').value.trim();
                    const departure = document.getElementById('editFlightDepartureAirport').value;
                    const connecting = document.getElementById('editFlightConnectingAirport').value;
                    const arrival = document.getElementById('editFlightArrivalAirport').value;
                
                    item.setAttribute('data-flight-number', flightNumber);
                    item.setAttribute('data-departure', departure);
                    item.setAttribute('data-connecting', connecting || '');
                    item.setAttribute('data-arrival', arrival);
                }
            
                // Update display
                const itemNameElement = item.querySelector('.item-name');
                itemNameElement.textContent = newName;
            
                // (card content is rebuilt from the data attributes)
                refreshCard(item);
                /*
                const statusBadge = item.querySelector('.item-status');
                if (statusBadge && newStatus) {
                    if (newStatus === 'authorized') {
                        statusBadge.textContent = 'Authorized';
                        statusBadge.classList.remove('status-unauthorized');
                        statusBadge.classList.add('status-authorized');
                        item.classList.remove('unauthorized');
                        item.style.borderLeftColor = 'var(--success-green)';
                    } else {
                        statusBadge.textContent = 'Unauthorized';
                        statusBadge.classList.remove('status-authorized');
                        statusBadge.classList.add('status-unauthorized');
                        item.classList.add('unauthorized');
                        item.style.borderLeftColor = 'var(--danger-red)';
                    }
                }
            
                */
                // Apply current filters
                const containerId = currentContext.containerId;
                const searchBox = searchBoxFor(containerId);
                const statusFilter = statusFilterFor(containerId);
            
                if (searchBox && searchBox.value) {
                    filterItems(containerId, searchBox.value);
                }
                if (statusFilter) {
                    filterByStatus(containerId, statusFilter.value);
                }
            
                // Save data
                saveAllData();
            
                // Show notification
                logRestrictionEvent('MODIFIED', `Updated ${currentContext.itemType} restriction to "${newName}"`);
                showNotification(`"${newName}" has been updated successfully!`);
            }
        
            function deleteAllItems() {
                if (!currentContext.containerId) return;
            
                const container = document.getElementById(currentContext.containerId);
                const items = container.querySelectorAll('.item-card');
                const itemType = currentContext.itemType;
            
                if (items.length === 0) {
                    showNotification(`No ${itemType} items to delete.`);
                    return;
                }
            
                // Add animation effect to each item
                items.forEach((item, index) => {
                    item.style.transition = 'all 0.3s ease';
                    item.style.opacity = '0';
                    item.style.transform = 'translateX(-20px)';
                    item.style.transitionDelay = `${index * 50}ms`;
                });
            
                // Remove all after animation
                setTimeout(() => {
                    items.forEach(item => item.remove());
                    updateStats();
                    saveAllData();
                    logRestrictionEvent('RESTRICTION', `Cleared all ${itemType} restrictions`);
                    showNotification(`All ${itemType} items have been deleted.`);
                }, 300 + (items.length * 50));
            }
        
        
        
        
        
        
        
            // Real changes made on this page are written to the template's Restrictions Log (shown from Offer Templates > History)
            function logRestrictionEvent(action, description) {
                try {
                    const key = `offerTemplate_${storageId()}_restrictionLog`;
                    const list = safeParse(localStorage.getItem(key)) || [];
                    const d = new Date(), pad = n => String(n).padStart(2, '0');
                    list.push({ action: action, description: description, date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`, user: 'Admin User', pos: 'DAC-01 Head Office' });
                    localStorage.setItem(key, JSON.stringify(list.slice(-200)));
                } catch (e) { /* logging must never break the page */ }
            }

    
            /* =====================================================================
               REDESIGNED UI LAYER (cards, tabs, filters, stats, toasts)
               The data / modal / validation logic above is unchanged from the draft page.
               ===================================================================== */
            const TYPE_META = {
                aircraft:  { icon: 'fa-plane',       label: 'Aircraft Type',  hasStatus: true  },
                city:      { icon: 'fa-route',       label: 'City Pair',      hasStatus: true  },
                flight:    { icon: 'fa-hashtag',     label: 'Flight Number',  hasStatus: false },
                partner:   { icon: 'fa-handshake',   label: 'Partner',        hasStatus: true  },
                codeshare: { icon: 'fa-code-branch', label: 'CodeShare Type', hasStatus: true  }
            };
            const TAB_BY_TYPE = { aircraft: 'aircraft', city: 'city', flight: 'flight', partner: 'partner', codeshare: 'codeshare' };

            function shortAirport(code) {
                const a = airports.find(x => x.code === code);
                return a ? a.name.replace(/ International Airport$/, ' Intl').replace(/ Airport$/, '') : code;
            }
            function routePills(codes) {
                return codes.filter(Boolean).map(c => `<span class="route-pill" title="${escapeHtml(shortAirport(c))}">${escapeHtml(c)}</span>`).join('<i class="fa-solid fa-arrow-right route-arrow"></i>');
            }

            // Builds / refreshes the inside of a card from its data-* attributes (single source of truth)
            function refreshCard(card) {
                const type = card.getAttribute('data-type'), name = card.getAttribute('data-name') || '', status = card.getAttribute('data-status');
                const meta = TYPE_META[type] || TYPE_META.aircraft;
                let icon = `<i class="fa-solid ${meta.icon}"></i>`, title = escapeHtml(name), sub = '';

                if (type === 'aircraft') {
                    const fam = /airbus/i.test(name) ? 'Airbus' : /boeing/i.test(name) ? 'Boeing' : /atr|dhc/i.test(name) ? 'Turboprop' : /cessna/i.test(name) ? 'Light aircraft' : 'Aircraft';
                    sub = `<span>${fam}</span>`;
                } else if (type === 'city') {
                    const [dep, arr] = name.split('→').map(s => s.trim());
                    sub = `<span>${escapeHtml(shortAirport(dep))}</span><i class="fa-solid fa-arrow-right route-arrow"></i><span>${escapeHtml(shortAirport(arr))}</span>`;
                } else if (type === 'flight') {
                    const fn = card.getAttribute('data-flight-number') || name;
                    title = escapeHtml(fn);
                    sub = routePills([card.getAttribute('data-departure'), card.getAttribute('data-connecting'), card.getAttribute('data-arrival')]);
                } else if (type === 'partner') {
                    const m = name.match(/^\s*([A-Za-z0-9]{2,3})\s*-\s*(.+)$/);
                    if (m) { icon = escapeHtml(m[1].toUpperCase()); title = escapeHtml(m[2]); sub = `<span>Code ${escapeHtml(m[1].toUpperCase())}</span>`; }
                    else sub = '<span>Partner airline</span>';
                } else if (type === 'codeshare') {
                    const role = /marketing/i.test(name) ? 'Marketing carrier' : /operating/i.test(name) ? 'Operating carrier' : /wet/i.test(name) ? 'Wet lease' : 'Code share';
                    const mode = /block/i.test(name) ? 'Block seat' : /free/i.test(name) ? 'Free flow' : '';
                    sub = `<span>${role}</span>${mode ? `<span>· ${mode}</span>` : ''}`;
                }

                const statusHtml = meta.hasStatus
                    ? `<div class="item-status ${status === 'authorized' ? 'status-authorized' : 'status-unauthorized'}">${status === 'authorized' ? 'Authorized' : 'Unauthorized'}</div>` : '';
                const wasHidden = card.classList.contains('item-hidden');
                card.className = `item-card type-${type}${type === 'flight' ? ' flight-number' : ''}${meta.hasStatus && status === 'unauthorized' ? ' unauthorized' : ''}${wasHidden ? ' item-hidden' : ''}`;
                card.innerHTML = `
                    <div class="item-icon">${icon}</div>
                    <div class="item-main">
                        <div class="item-name">${title}</div>
                        <div class="item-sub">${sub}</div>
                    </div>
                    <div class="item-actions">
                        ${statusHtml}
                        <button type="button" class="item-edit" title="Edit ${meta.label}" aria-label="Edit ${meta.label}"><i class="fa-solid fa-pen"></i></button>
                    </div>`;
            }

            function buildCard(type, data) {
                const card = document.createElement('div');
                card.setAttribute('data-id', data.id);
                card.setAttribute('data-type', type);
                card.setAttribute('data-name', data.name);
                if (TYPE_META[type].hasStatus) card.setAttribute('data-status', data.status === 'authorized' ? 'authorized' : 'unauthorized');
                if (type === 'flight') {
                    card.setAttribute('data-flight-number', data.flightNumber || '');
                    card.setAttribute('data-departure', data.departure || '');
                    card.setAttribute('data-connecting', data.connecting || '');
                    card.setAttribute('data-arrival', data.arrival || '');
                }
                refreshCard(card);
                if (TYPE_META[type].hasStatus) {
                    card.addEventListener('click', function(e) {
                        if (e.target.closest('.item-edit')) return;
                        toggleItemStatus(this);
                    });
                }
                return card;
            }
            function createAircraftCard(data) { return buildCard('aircraft', data); }
            function createCityCard(data) { return buildCard('city', data); }
            function createFlightCard(data) { return buildCard('flight', data); }
            function createPartnerCard(data) { return buildCard('partner', data); }
            function createCodeShareCard(data) { return buildCard('codeshare', data); }

            function setCardStatus(card, status) {
                card.setAttribute('data-status', status);
                refreshCard(card);
            }

            function toggleItemStatus(item) {
                const newStatus = item.getAttribute('data-status') === 'authorized' ? 'unauthorized' : 'authorized';
                const itemName = item.getAttribute('data-name');
                setCardStatus(item, newStatus);
                const containerId = item.closest('.items-container').id;
                refreshSection(containerId);
                updateStats();
                saveAllData();
                logRestrictionEvent('RESTRICTION', `"${itemName}" set to ${newStatus === 'authorized' ? 'Authorized' : 'Unauthorized'}`);
                showNotification(`"${itemName}" status updated to ${newStatus === 'authorized' ? 'Authorized' : 'Unauthorized'}`);
            }

            // Authorize / unauthorize everything currently shown in a section (respects search + status filter)
            function bulkSetStatus(containerId, status) {
                const container = document.getElementById(containerId);
                const cards = Array.from(container.querySelectorAll('.item-card:not(.item-hidden)')).filter(c => c.getAttribute('data-status') && c.getAttribute('data-status') !== status);
                if (!cards.length) { showNotification(`Nothing to change - all shown items are already ${status}.`); return; }
                // Keep them listed (don't let the status filter hide them mid-change)
                cards.forEach(c => setCardStatus(c, status));
                refreshSection(containerId);
                updateStats();
                saveAllData();
                logRestrictionEvent('RESTRICTION', `${cards.length} ${currentSectionLabel(containerId)} set to ${status === 'authorized' ? 'Authorized' : 'Unauthorized'}`);
                showNotification(`${cards.length} item${cards.length === 1 ? '' : 's'} set to ${status === 'authorized' ? 'Authorized' : 'Unauthorized'}`);
            }
            function currentSectionLabel(containerId) {
                const type = Object.keys(CONTAINER_BY_TYPE).find(k => CONTAINER_BY_TYPE[k] === containerId);
                return type ? TYPE_META[type].label.toLowerCase() + ' items' : 'items';
            }

            /* ---- Filtering (search text + status), empty states and segment counts ---- */
            function refreshSection(containerId) {
                const container = document.getElementById(containerId);
                if (!container) return;
                const box = searchBoxFor(containerId), sel = statusFilterFor(containerId);
                const term = box ? box.value.trim().toLowerCase() : '';
                const status = sel ? sel.value : 'all';
                const cards = Array.from(container.querySelectorAll('.item-card'));
                let shown = 0, auth = 0, unauth = 0;
                cards.forEach(card => {
                    const st = card.getAttribute('data-status');
                    if (st === 'authorized') auth++; else if (st === 'unauthorized') unauth++;
                    const name = (card.getAttribute('data-name') || '').toLowerCase();
                    const ok = (!term || name.includes(term)) && (status === 'all' || !st || st === status);
                    card.classList.toggle('item-hidden', !ok);
                    if (ok) shown++;
                });
                // segmented control: active button + counts
                const seg = document.querySelector(`.rs-seg[data-for="${sel ? sel.id : ''}"]`);
                if (seg) {
                    seg.querySelectorAll('.rs-seg-btn').forEach(b => {
                        b.classList.toggle('active', b.dataset.value === status);
                        const cnt = b.querySelector('.cnt');
                        if (cnt) cnt.textContent = b.dataset.value === 'authorized' ? auth : b.dataset.value === 'unauthorized' ? unauth : cards.length;
                    });
                }
                const empty = document.querySelector(`.rs-empty[data-for="${containerId}"]`);
                if (empty) {
                    empty.classList.toggle('show', shown === 0);
                    const p = empty.querySelector('p');
                    if (p) p.textContent = cards.length === 0 ? 'Nothing here yet. Use "Add" to create the first item.' : (term ? 'No items match your search.' : `No ${status} items.`);
                }
            }
            // kept under their original names (used by add / edit code)
            function filterItems(containerId) { refreshSection(containerId); }
            function filterByStatus(containerId) { refreshSection(containerId); }
            function refreshAllSections() { Object.values(CONTAINER_BY_TYPE).forEach(refreshSection); }

            function setupSearchBoxes() {
                Object.keys(SECTION_CONTROLS).forEach(containerId => {
                    const box = searchBoxFor(containerId);
                    if (box) box.addEventListener('input', () => refreshSection(containerId));
                });
            }
            function setupStatusFilters() {
                document.querySelectorAll('.rs-seg').forEach(seg => {
                    const sel = document.getElementById(seg.dataset.for);
                    const containerId = seg.dataset.container;
                    seg.addEventListener('click', e => {
                        const btn = e.target.closest('.rs-seg-btn');
                        if (!btn) return;
                        sel.value = btn.dataset.value;
                        refreshSection(containerId);
                    });
                    sel.addEventListener('change', () => refreshSection(containerId));
                });
            }
            function applyStatusFilters() { refreshAllSections(); }
            function setupItemClickHandlers() { /* each card wires its own click in buildCard() */ }

            /* ---- Bulk buttons (open a confirmation first) ---- */
            const BULK_SECTION_TITLES = { aircraftTypesContainer: 'Aircraft Types', cityPairsContainer: 'City Pairs', partnersContainer: 'Partners', codeShareContainer: 'CodeShare Types' };
            let pendingBulk = null;
            function openBulkModal(containerId, status) {
                const container = document.getElementById(containerId);
                const all = Array.from(container.querySelectorAll('.item-card'));
                const shown = all.filter(c => !c.classList.contains('item-hidden'));
                const targets = shown.filter(c => c.getAttribute('data-status') && c.getAttribute('data-status') !== status);
                if (!targets.length) { showNotification(`Nothing to change - all shown items are already ${status}.`); return; }

                const good = status === 'authorized', word = good ? 'Authorized' : 'Unauthorized', section = BULK_SECTION_TITLES[containerId] || 'items';
                const box = searchBoxFor(containerId), sel = statusFilterFor(containerId);
                const term = box ? box.value.trim() : '', filt = sel ? sel.value : 'all';
                const filterText = [filt !== 'all' ? `Status: ${filt === 'authorized' ? 'Authorized' : 'Unauthorized'}` : '', term ? `Search: "${term}"` : ''].filter(Boolean).join(' · ') || 'None (all items)';
                const tpl = currentTemplateId ? `${currentTemplateName ? decodeURIComponent(currentTemplateName) : 'Template'} (#${currentTemplateId})` : 'Default template';
                const authNow = all.filter(c => c.getAttribute('data-status') === 'authorized').length;

                pendingBulk = { containerId, status };
                document.getElementById('bulkHead').className = 'bulk-head ' + (good ? 'good' : 'bad');
                document.getElementById('bulkIcon').className = 'fa-solid ' + (good ? 'fa-check-double' : 'fa-ban');
                document.getElementById('bulkTitle').textContent = good ? 'Authorize all shown items?' : 'Unauthorize all shown items?';
                document.getElementById('bulkSubtitle').textContent = `${section} · ${tpl}`;
                document.getElementById('bulkCount').textContent = targets.length;
                document.getElementById('bulkCountText').textContent = `item${targets.length === 1 ? '' : 's'} will be set to ${word}`;
                const row = (k, v) => `<div><dt>${k}</dt><dd>${escapeHtml(v)}</dd></div>`;
                document.getElementById('bulkInfo').innerHTML =
                    row('Section', section) + row('Template', tpl) + row('Active filters', filterText) +
                    row('Items shown', `${shown.length} of ${all.length}`) + row('Authorized now', `${authNow} of ${all.length}`) +
                    row('Will become', `${good ? authNow + targets.length : authNow - targets.length} authorized`);
                const MAX = 8;
                document.getElementById('bulkPreview').innerHTML = targets.slice(0, MAX).map(c => `<span class="bulk-chip">${escapeHtml(c.getAttribute('data-name'))}</span>`).join('') +
                    (targets.length > MAX ? `<span class="bulk-chip more">+ ${targets.length - MAX} more</span>` : '');
                const confirm = document.getElementById('bulkConfirm');
                confirm.className = 'bulk-btn ' + (good ? 'confirm-good' : 'confirm-bad');
                confirm.querySelector('i').className = 'fa-solid ' + (good ? 'fa-check' : 'fa-ban');
                document.getElementById('bulkConfirmText').textContent = good ? 'Yes, authorize' : 'Yes, unauthorize';
                document.getElementById('bulkModal').classList.add('active');
                document.getElementById('bulkCancel').focus();
            }
            function closeBulkModal() { document.getElementById('bulkModal').classList.remove('active'); pendingBulk = null; }
            function setupBulkButtons() {
                document.querySelectorAll('[data-bulk]').forEach(btn => {
                    btn.addEventListener('click', () => openBulkModal(btn.dataset.container, btn.dataset.bulk));
                });
                document.getElementById('bulkCancel').addEventListener('click', closeBulkModal);
                document.getElementById('bulkModal').addEventListener('click', e => { if (e.target.id === 'bulkModal') closeBulkModal(); });
                document.getElementById('bulkConfirm').addEventListener('click', () => {
                    if (!pendingBulk) return;
                    const { containerId, status } = pendingBulk;
                    closeBulkModal();
                    bulkSetStatus(containerId, status);
                });
            }

            /* ---- Tabs ---- */
            function showTab(name) {
                document.querySelectorAll('.rs-tab').forEach(t => { const on = t.dataset.tab === name; t.classList.toggle('active', on); t.setAttribute('aria-selected', on); });
                document.querySelectorAll('.rs-panel').forEach(p => p.classList.toggle('active', p.dataset.panel === name));
                document.querySelectorAll('.rs-stat').forEach(s => s.classList.toggle('active', s.dataset.tab === name));
                try { localStorage.setItem('restrictionsActiveTab', name); } catch (e) {}
            }
            function setupTabs() {
                document.querySelectorAll('.rs-tab, .rs-stat').forEach(el => el.addEventListener('click', () => {
                    showTab(el.dataset.tab);
                    if (el.classList.contains('rs-stat')) document.querySelector('.rs-workspace').scrollIntoView({ behavior: 'smooth', block: 'start' });
                }));
                let saved = null;
                try { saved = localStorage.getItem('restrictionsActiveTab'); } catch (e) {}
                showTab(Object.values(TAB_BY_TYPE).includes(saved) ? saved : 'aircraft');
            }

            /* ---- Overview numbers ---- */
            function updateStats() {
                const sections = [
                    { id: 'aircraftTypesContainer', val: 'statAircraft',   auth: 'statAircraftAuth',   bar: 'barAircraft',   tab: 'tabCountAircraft' },
                    { id: 'cityPairsContainer',     val: 'statCityPairs',  auth: 'statCityPairsAuth',  bar: 'barCityPairs',  tab: 'tabCountCityPairs' },
                    { id: 'flightNumbersContainer', val: 'statFlightNumbers', auth: 'statFlightNumbersAuth', bar: null,       tab: 'tabCountFlightNumbers' },
                    { id: 'partnersContainer',      val: 'statPartners',   auth: 'statPartnersAuth',   bar: 'barPartners',   tab: 'tabCountPartners' },
                    { id: 'codeShareContainer',     val: 'statCodeShare',  auth: 'statCodeShareAuth',  bar: 'barCodeShare',  tab: 'tabCountCodeShare' }
                ];
                sections.forEach(s => {
                    const cards = Array.from(document.querySelectorAll(`#${s.id} .item-card`));
                    const total = cards.length, auth = cards.filter(c => c.getAttribute('data-status') === 'authorized').length;
                    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
                    set(s.val, total); set(s.tab, total);
                    const card = document.getElementById(s.val).closest('.rs-stat');
                    if (card) card.title = s.bar ? (auth + ' authorized, ' + (total - auth) + ' unauthorized') : (total + ' allowed flight' + (total === 1 ? '' : 's'));
                    if (s.bar) { const bar = document.getElementById(s.bar); if (bar) bar.firstElementChild.style.width = total ? Math.round(auth / total * 100) + '%' : '0%'; }
                });
                refreshAllSections();
            }

            /* ---- Save indicator + toast ---- */
            function markSaved() {
                const el = document.getElementById('rsSaveState');
                if (!el) return;
                const d = new Date(), pad = n => String(n).padStart(2, '0');
                el.innerHTML = `<i class="fa-solid fa-circle-check"></i> All changes saved · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
            }
            function showNotification(message) {
                const notification = document.createElement('div');
                notification.className = 'notification';
                notification.innerHTML = `<i class="fa-solid fa-circle-check"></i>${escapeHtml(message)}`;
                document.body.appendChild(notification);
                setTimeout(() => { if (notification.parentNode) notification.remove(); }, 3000);
            }


            /* US-Bangla's Boeing 737 fleet (737-800 in service, 737 MAX 8 on order) is always offered as Authorized.
               Runs once per template, so a later manual change is respected. */
            function ensureFleetAircraft() {
                const flagKey = `offerTemplate_${storageId()}_fleetBoeing737`;
                try { if (localStorage.getItem(flagKey)) return; } catch (e) { return; }
                const container = document.getElementById('aircraftTypesContainer');
                let changed = false, nextId = Date.now();
                ['Boeing 737-800', 'Boeing 737 MAX 8'].forEach(name => {
                    const card = Array.from(container.querySelectorAll('.item-card')).find(c => (c.getAttribute('data-name') || '').toLowerCase() === name.toLowerCase());
                    if (!card) { container.appendChild(createAircraftCard({ id: nextId++, name: name, status: 'authorized' })); changed = true; }
                    else if (card.getAttribute('data-status') !== 'authorized') { setCardStatus(card, 'authorized'); changed = true; }
                });
                if (changed) {   // save the aircraft list only
                    const data = Array.from(container.querySelectorAll('.item-card')).map(i => ({ id: i.getAttribute('data-id'), name: i.getAttribute('data-name'), status: i.getAttribute('data-status'), type: i.getAttribute('data-type') }));
                    try { localStorage.setItem(`offerTemplate_${storageId()}_aircraft`, JSON.stringify(data)); } catch (e) {}
                }
                try { localStorage.setItem(flagKey, '1'); } catch (e) {}
            }
            /* ---- Page start-up ---- */
            document.addEventListener('DOMContentLoaded', function() {
                const urlParams = new URLSearchParams(window.location.search);
                currentTemplateId = urlParams.get('id');
                currentTemplateName = urlParams.get('name');

                const titleText = currentTemplateName ? decodeURIComponent(currentTemplateName) + ' Restrictions' : 'Offer Template Restrictions';
                document.getElementById('offerTitle').textContent = titleText;
                document.title = titleText + ' | US-Bangla Inventory';
                document.getElementById('rsTemplateChip').innerHTML = currentTemplateId ? `<i class="fa-solid fa-hashtag"></i> Template ${escapeHtml(currentTemplateId)}` : '<i class="fa-solid fa-layer-group"></i> Default template';

                // Sidebar toggle
                const sidebarToggle = document.getElementById('sidebarToggle');
                if (sidebarToggle) {
                    sidebarToggle.addEventListener('click', function(e) {
                        e.preventDefault(); e.stopPropagation();
                        const sidebar = document.getElementById('sidebar');
                        sidebar.classList.toggle('collapsed');
                        const icon = this.querySelector('i');
                        icon.classList.toggle('fa-chevron-left', !sidebar.classList.contains('collapsed'));
                        icon.classList.toggle('fa-chevron-right', sidebar.classList.contains('collapsed'));
                    });
                }
                document.getElementById('adminButton')?.addEventListener('click', () => window.location.href = '../PSS Admin Module/homepage.html');

                // Ancillary submenu
                const ancillaryTrigger = document.getElementById('ancillaryTrigger');
                const expandIconBtn = document.getElementById('expandIconBtn');
                const ancillarySubmenuItems = document.getElementById('ancillarySubmenuItems');
                if (ancillaryTrigger && expandIconBtn && ancillarySubmenuItems) {
                    expandIconBtn.addEventListener('click', (e) => {
                        e.preventDefault(); e.stopPropagation();
                        const isExpanded = ancillaryTrigger.getAttribute('aria-expanded') === 'true';
                        ancillaryTrigger.setAttribute('aria-expanded', !isExpanded);
                        ancillarySubmenuItems.classList.toggle('expanded', !isExpanded);
                    });
                }

                loadSavedData();
                ensureFleetAircraft();
                setupTabs();
                setupSearchBoxes();
                setupStatusFilters();
                setupBulkButtons();
                setupAddButtons();
                setupEditButtons();
                setupClearAllButtons();
                setupModalEvents();
                updateStats();

                document.getElementById('saveAllChanges').addEventListener('click', function() {
                    saveAllData();
                    logRestrictionEvent('MODIFIED', 'Restrictions saved');
                    showNotification('All changes have been saved successfully!');
                });
                document.getElementById('resetPageBtn').addEventListener('click', resetPage);
                document.getElementById('backToTemplateBtn').addEventListener('click', function() {
                    // Close this tab and return to the previous (Offer Template) tab; fall back to navigation.
                    window.close();
                    setTimeout(function() { window.location.href = 'offer-template.html'; }, 150);
                });

                // Keyboard: Esc closes the open popup, Enter in a text box submits it; forms never submit/reload the page
                ['addItemForm', 'editItemForm'].forEach(id => document.getElementById(id).addEventListener('submit', e => e.preventDefault()));
                document.addEventListener('keydown', function(e) {
                    const addOpen = document.getElementById('addModal').classList.contains('active');
                    const editOpen = document.getElementById('editModal').classList.contains('active');
                    const delOpen = document.getElementById('deleteModal').classList.contains('active');
                    if (e.key === 'Escape') {
                        if (addOpen) document.getElementById('cancelAdd').click();
                        else if (editOpen) document.getElementById('cancelEdit').click();
                        else if (delOpen) document.getElementById('cancelDelete').click();
                        else if (document.getElementById('bulkModal').classList.contains('active')) closeBulkModal();
                    } else if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT' && e.target.type === 'text') {
                        if (addOpen) { e.preventDefault(); document.getElementById('submitAdd').click(); }
                        else if (editOpen) { e.preventDefault(); document.getElementById('submitEdit').click(); }
                    }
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

/* ===== view: settings ===== */
if (window.__PAGE_VIEW === 'settings') {
    document.addEventListener('DOMContentLoaded', () => {
        const sidebar = document.getElementById('sidebar');
        const toggleIcon = document.querySelector('#sidebarToggle i');
        const setCollapsed = c => { sidebar.classList.toggle('collapsed', c); toggleIcon.className = 'fa-solid ' + (c ? 'fa-chevron-right' : 'fa-chevron-left'); };
        let saved = false; try { saved = localStorage.getItem('sidebarCollapsed') === 'true'; } catch (e) {}
        setCollapsed(saved);
        document.getElementById('sidebarToggle').addEventListener('click', e => {
            e.preventDefault(); e.stopPropagation();
            setCollapsed(!sidebar.classList.contains('collapsed'));
            try { localStorage.setItem('sidebarCollapsed', sidebar.classList.contains('collapsed')); } catch (e2) {}
        });
        const trigger = document.getElementById('ancillaryTrigger');
        document.getElementById('expandIconBtn').addEventListener('click', e => {
            e.preventDefault(); e.stopPropagation();
            const open = trigger.getAttribute('aria-expanded') !== 'true';
            trigger.setAttribute('aria-expanded', open);
            document.getElementById('ancillarySubmenuItems').classList.toggle('expanded', open);
        });
        const buttons = document.querySelectorAll('.module-btn');
        buttons.forEach(btn => btn.addEventListener('click', () => {
            if (btn.id === 'adminButton') { window.location.href = '../PSS Admin Module/homepage.html'; return; }
            buttons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        }));
    });
    ;

    (() => {
    'use strict';

    /* ---------- helpers ---------- */
    const $ = id => document.getElementById(id);
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const int = v => parseInt(v, 10) || 0;
    const pctOf = (n, d) => d > 0 ? ((n / d) * 100).toFixed(2) + '%' : '0.00%';
    const clone = o => JSON.parse(JSON.stringify(o));
    const today = () => new Date().toISOString().slice(0, 10);

    /* ---------- URL context ---------- */
    const q = new URLSearchParams(location.search);   // values are already decoded
    const P = {
        id: q.get('id'), name: q.get('name'), category: q.get('category'), status: q.get('status'),
        fromPreview: q.get('fromPreview') === 'true', source: q.get('source') || '',
        flight: q.get('flightNumber') || '', route: q.get('route') || '', dateRange: q.get('dateRange') || '', opDays: q.get('operatingDays') || ''
    };
    const SID = P.id || 'default';
    const key = t => `offerTemplate_${SID}_${t}`;
    const readJSON = (k, fb) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? fb; } catch (e) { return fb; } };
    const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { toast('Browser storage is full or blocked – changes were not saved.', 'error'); return false; } };

    /* ---------- constants ---------- */
    const CABINS = ['F - First Class', 'J - Business Class', 'W - Premium Economy', 'Y - Economy'];
    const ECON = 'Y - Economy';
    const NESTING = ['No Nesting', 'Classical Nesting', 'Mixed Nesting', 'Top-Down', 'Bottom - Up'];
    const MODES = ['%', '#'];
    const RBD_CODES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

    /* ---------- RBD column registry (single source of truth for header, row, validation, defaults) ---------- */
    const col = (k, l, t, sec, def, extra = {}) => ({ k, l, t, sec, def, ...extra });
    const RBD_COLS = [
        col('action', 'Action', 'action', 'core'),
        col('cabin', 'Cabin', 'cabin', 'core', ''),
        col('group', 'Group', 'group', 'core', ''),
        col('nestingLevel', 'Nesting Level', 'text', 'core', '', { w: 64 }),
        col('rbd', 'RBD', 'rbd', 'core', 'A'),
        col('limitLeg', 'Limit to Leg Availability', 'bool', 'core', false),
        col('forceClosing', 'Force Closing', 'bool', 'core', false),
        col('mode', 'Mode', 'mode', 'core', '#'),
        col('offerPercent', 'Offer Input in %', 'offerPct', 'pct', '0.00%'),
        col('offerInput', 'Offer Input in #', 'offerNum', 'num', '0'),
        col('backOfficeOffer', 'Back Office Offer', 'int', 'core', '0', { w: 70 }),
        col('ibeAgencyOffer', 'IBE & Agency Offer', 'int', 'core', '0', { w: 70 }),
        col('authSeatsCol', 'Authorized Seats', 'int', 'core', '0', { w: 70, cls: 'b' }),
        col('bookedSeatsCol', 'Booked Seats', 'int', 'core', '0', { w: 70 }),
        col('availNoNestingCol', 'Availability - No Nesting', 'int', 'core', '0', { w: 80, cls: 'sim' }),
        // GDS / code share / AVS
        col('availStatusCode', 'Availability Status Code', 'text', 'gds', 'LA', { w: 64, cls: 'b' }),
        col('publishToGds', 'Publish To GDS', 'text', 'gds', '', { w: 76 }),
        col('statusCodeForPartners', 'Status Code For Partners', 'text', 'gds', '1G:LA 1S:LA 1U:LA 1E:LA', { w: 130, fmt: 'partners' }),
        col('partnersLastPublication', 'Partners Last Publication', 'text', 'gds', '24/07/2025 12:11:00', { w: 130, fmt: 'stamp' }),
        col('operatingPartner', 'Operating Partner', 'text', 'gds', '', { w: 96 }),
        col('opPartnerAvailThreshold', 'Operating Partner Availability Threshold', 'int', 'gds', '0', { w: 76 }),
        col('opPartnerSellingClass', 'Operating Partner Selling Class', 'text', 'gds', '', { w: 96 }),
        col('operatingLegStatus', 'Operating Leg Status', 'text', 'gds', '', { w: 96 }),
        col('operatingSegmentStatus', 'Operating Segment status', 'text', 'gds', '', { w: 96 }),
        col('operatingFlightDesignator', 'Operating Flight Designator', 'text', 'gds', '', { w: 96 }),
        col('marketingFlightDesignator', 'Marketing Flight Designator', 'text', 'gds', '', { w: 96 }),
        // overbooking
        col('overbookPercent', 'Overbook %', 'pct', 'ob', '0.00%', { w: 76 }),
        col('overbookOffer', 'Overbook Offer', 'obOffer', 'ob', '0'),
        // waiting list
        col('authorizedSeats', 'WL Authorized Seats', 'int', 'wl', '0', { w: 76, cls: 'b' }),
        col('wlPercent', 'WL Input in %', 'pct', 'wl', '0.00%', { w: 76 }),
        col('wlNumber', 'WL Input in #', 'int', 'wl', '0', { w: 70 }),
        col('wlMode', 'Mode', 'mode', 'wl', '%'),
        col('wlOffer', 'WL Offer', 'int', 'wl', '0', { w: 70, cls: 'sim' }),
        // offer constraints
        col('openMin', 'Open X Min. Before Departure', 'int', 'con', '0', { w: 90 }),
        col('closeMin', 'Close X Min. Before Departure', 'int', 'con', '0', { w: 90 }),
        col('minPercent', 'Min. Input in %', 'pct', 'con', '0.00%', { w: 76 }),
        col('minNumber', 'Min. Input in #', 'int', 'con', '0', { w: 70 }),
        col('minMode', 'Mode', 'mode', 'con', '%'),
        col('minSeats', 'Min. Seats', 'int', 'con', '0', { w: 70 }),
        col('minValidFrom', 'Min. Valid From X Min. Before Flight', 'int', 'con', '0', { w: 100 }),
        col('minValidUntil', 'Min. Valid Until X Min. Before Flight', 'int', 'con', '0', { w: 100 }),
        col('maxPercent', 'Max. Input in %', 'pct', 'con', '0.00%', { w: 76 }),
        col('maxNumber', 'Max. Input in #', 'int', 'con', '0', { w: 70 }),
        col('maxMode', 'Mode', 'mode', 'con', '%'),
        col('maxSeats', 'Max. Seats', 'int', 'con', '0', { w: 70 }),
        col('maxValidFrom', 'Max. Valid From X Min. Before Flight', 'int', 'con', '0', { w: 100 }),
        col('maxValidUntil', 'Max. Valid Until X Min. Before Flight', 'int', 'con', '0', { w: 100 }),
        // availability simulation
        col('bookedSeats', 'Booked Seats for Simulation', 'int', 'sim', '0', { w: 80 }),
        col('availabilityClassical', 'Availability - Classical Nesting', 'int', 'sim', '0', { w: 80, cls: 'sim' }),
        col('availabilityTopDown', 'Availability - Top-Down', 'int', 'sim', '0', { w: 80, cls: 'sim' }),
        col('availabilityBottomUp', 'Availability - Bottom-Up Nesting', 'int', 'sim', '0', { w: 80, cls: 'sim' }),
        col('availabilityMixed', 'Availability - Mixed Nesting', 'int', 'sim', '0', { w: 80, cls: 'sim' })
    ];
    const OPTION_CHIPS = [
        { k: 'num', l: 'Offer in #' }, { k: 'pct', l: 'Offer in %' }, { k: 'ob', l: 'Overbooking Parameters' }, { k: 'wl', l: 'WL Parameters' },
        { k: 'con', l: 'Offer Constraints' }, { k: 'sim', l: 'Availability Simulation' }, { k: 'gds', l: 'GDS / Code Share / AVS Data' }
    ];

    /* header text wrapping (3 lines max) */
    const HEADER_MAP = {
        'Open X Min. Before Departure': 'Open X Min.<br>Before<br>Departure', 'Close X Min. Before Departure': 'Close X Min.<br>Before<br>Departure',
        'Min. Valid From X Min. Before Flight': 'Min. Valid From<br>X Min. Before<br>Flight', 'Min. Valid Until X Min. Before Flight': 'Min. Valid Until<br>X Min. Before<br>Flight',
        'Max. Valid From X Min. Before Flight': 'Max. Valid From<br>X Min. Before<br>Flight', 'Max. Valid Until X Min. Before Flight': 'Max. Valid Until<br>X Min. Before<br>Flight',
        'Availability - Classical Nesting': 'Availability -<br>Classical<br>Nesting', 'Availability - Bottom-Up Nesting': 'Availability -<br>Bottom-Up<br>Nesting',
        'Availability - Mixed Nesting': 'Availability -<br>Mixed<br>Nesting', 'Availability - Top-Down': 'Availability -<br>Top-Down', 'Availability - No Nesting': 'Availability -<br>No Nesting',
        'Min. Input in %': 'Min. Input<br>in %', 'Min. Input in #': 'Min. Input<br>in #', 'Max. Input in %': 'Max. Input<br>in %', 'Max. Input in #': 'Max. Input<br>in #',
        'Min. Seats': 'Min.<br>Seats', 'Max. Seats': 'Max.<br>Seats', 'Offer Input in #': 'Offer Input<br>in #', 'Offer Input in %': 'Offer Input<br>in %',
        'WL Input in %': 'WL Input<br>in %', 'WL Input in #': 'WL Input<br>in #', 'WL Offer': 'WL<br>Offer', 'WL Authorized Seats': 'WL Authorized<br>Seats',
        'Limit to Leg Availability': 'Limit to Leg<br>Availability', 'Force Closing': 'Force<br>Closing', 'Authorized Seats': 'Authorized<br>Seats', 'Nesting Level': 'Nesting<br>Level',
        'Overbook %': 'Overbook<br>%', 'Overbook Offer': 'Overbook<br>Offer', 'Back Office Offer': 'Back Office<br>Offer', 'IBE & Agency Offer': 'IBE &<br>Agency Offer',
        'Booked Seats for Simulation': 'Booked Seats<br>for Simulation', 'Booked Seats': 'Booked<br>Seats', 'Availability Status Code': 'Availability<br>Status Code', 'Publish To GDS': 'Publish To<br>GDS',
        'Status Code For Partners': 'Status Code<br>For Partners', 'Partners Last Publication': 'Partners<br>Last<br>Publication', 'Operating Partner': 'Operating<br>Partner',
        'Operating Partner Availability Threshold': 'Operating<br>Partner Availability<br>Threshold', 'Operating Partner Selling Class': 'Operating<br>Partner<br>Selling Class',
        'Operating Leg Status': 'Operating<br>Leg Status', 'Operating Segment status': 'Operating<br>Segment<br>status', 'Operating Flight Designator': 'Operating<br>Flight<br>Designator',
        'Marketing Flight Designator': 'Marketing<br>Flight<br>Designator'
    };
    function formatHeader(text) {
        if (HEADER_MAP[text]) return HEADER_MAP[text];
        if (text.length <= 12 && !text.includes(' ')) return text;
        const w = text.split(' ');
        if (w.length === 2 && text.length <= 18) return w[0] + '<br>' + w[1];
        if (w.length === 3) return w.join('<br>');
        if (w.length >= 4) { const s1 = Math.ceil(w.length / 3), s2 = Math.ceil((w.length - s1) / 2); return w.slice(0, s1).join(' ') + '<br>' + w.slice(s1, s1 + s2).join(' ') + '<br>' + w.slice(s1 + s2).join(' '); }
        return text;
    }
    const ACTION_COL_W = '145px';      /* same Action column width in the Cabins, Groups and RBD tables */
    const headerWidth = fmt => Math.min(200, Math.max(72, Math.max(...fmt.split('<br>').map(l => l.replace(/<[^>]*>/g, '').length)) * 7 + 24)) + 'px';

    /* ---------- state ---------- */
    let cabins = [], groups = [], rbds = [];
    let editing = null;                 // { kind: 'cabin'|'group'|'rbd', index, isNew }
    let selCabin = '', selGroup = null, selRBD = null;
    let eco = null;                     // { start, end, declaredAt, snapshot }
    let ui = Object.assign({ num: true, pct: false, ob: false, wl: false, con: false, sim: false, gds: false, editMode: '#' }, readJSON(key('ui'), {}));
    let meta = { name: '', category: '', status: 'active' }, metaSaved = null;

    /* ---------- data load / normalise ---------- */
    function normRBD(r) {
        const o = Object.assign({}, r);
        if (o.authSeatsCol === undefined && o.authSeatsCol == null) o.authSeatsCol = '0';
        if ((o.availNoNestingCol === undefined || o.availNoNestingCol === '0') && o.availabilityNoNesting !== undefined) o.availNoNestingCol = o.availabilityNoNesting;
        delete o.availabilityNoNesting; delete o.availabilityNoNestingDup; delete o.isEditing; delete o.originalData;
        RBD_COLS.forEach(c => { if (c.t !== 'action' && o[c.k] === undefined) o[c.k] = c.def; });
        return o;
    }
    const readList = k => { const v = readJSON(k, []); return Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []; };
    function loadAll() {
        cabins = readList(key('cabins')).map(c => ({ cabin: c.cabin, capacity: String(c.capacity ?? '0'), ignoreLeg: !!c.ignoreLeg, overbook: String(c.overbook ?? '0'), waitingList: String(c.waitingList ?? '0'), bookedSeats: String(c.bookedSeats ?? '0') }));
        groups = readList(key('groups')).map(g => { const o = Object.assign({}, g); delete o.isEditing; delete o.originalData; return o; });
        rbds = readList(key('rbd')).map(normRBD);
        eco = readJSON(key('allEconomy'), null);
        if (!eco || typeof eco !== 'object' || !eco.end) eco = null;
    }
    function persist() {
        const ok = writeJSON(key('cabins'), cabins) && writeJSON(key('groups'), groups) && writeJSON(key('rbd'), rbds);
        if (eco) writeJSON(key('allEconomy'), eco); else { try { localStorage.removeItem(key('allEconomy')); } catch (e) {} }
        return ok;
    }
    const persistUI = () => writeJSON(key('ui'), ui);

    /* ---------- selectors / business rules ---------- */
    const cabinOf = n => cabins.find(c => c.cabin === n);
    const capOf = n => int(cabinOf(n)?.capacity);
    const groupsOf = n => groups.filter(g => g.cabinRef === n);
    const groupNo = g => groupsOf(g.cabinRef).indexOf(g) + 1;
    const isFirstGroup = g => groupsOf(g.cabinRef)[0] === g;
    const groupFor = r => r.group === '' ? null : groups.find(g => g.cabinRef === r.cabin && g.group === r.group) || null;
    const ecoActive = () => !!eco;
    const isLocked = c => ecoActive() && c.cabin !== ECON;
    const obPool = n => int(cabinOf(n)?.overbook);
    const obRemaining = (except, n) => Math.max(0, obPool(n) - rbds.reduce((s, r) => s + (r !== except && r.cabin === n ? int(r.overbookOffer) : 0), 0));
    /* most an RBD of (cabin, group) may offer: group offer + cabin overbook pool - what the other RBDs of that group use */
    function maxOffer(cabin, group, except) {
        const g = groupFor({ cabin, group });
        if (!g) return Infinity;
        const used = rbds.reduce((s, x) => s + (x !== except && x.cabin === cabin && x.group === group ? int(x.offerInput) : 0), 0);
        return Math.max(0, int(g.offerNumber) + obPool(cabin) - used);
    }
    /* Group 1 of every cabin always holds whatever the other groups do not use */
    function recalcFirstGroup(cabinName) {
        const list = groupsOf(cabinName);
        if (!list.length) return;
        const cap = capOf(cabinName);
        const others = list.slice(1).reduce((s, g) => s + int(g.offerNumber), 0);
        const first = Math.max(0, cap - others);
        Object.assign(list[0], { offerNumber: String(first), offer: String(first) });
        list.forEach(g => { g.offerPercent = pctOf(int(g.offerNumber), cap); });      // capacity may have changed
    }
    function resequenceGroups() {
        const remap = new Map();
        new Set(groups.map(g => g.cabinRef)).forEach(cab => {
            groupsOf(cab).forEach((g, i) => remap.set(cab + '|' + g.group, String(i + 1)));
        });
        rbds.forEach(r => { const k = r.cabin + '|' + r.group; r._ng = (r.group !== '' && remap.has(k)) ? remap.get(k) : undefined; });
        rbds.forEach(r => { if (r._ng !== undefined) r.group = r._ng; delete r._ng; });
        new Set(groups.map(g => g.cabinRef)).forEach(cab => groupsOf(cab).forEach((g, i) => { g.group = String(i + 1); }));
    }
    function visibleRBDs() {
        if (selGroup) return rbds.filter(r => r.cabin === selGroup.cabinRef && r.group === selGroup.group);
        if (selCabin) return rbds.filter(r => r.cabin === selCabin);
        return [];
    }
    const visibleGroups = () => selCabin ? groupsOf(selCabin) : groups.slice();
    const busy = (msg) => { if (editing) { toast(msg || 'Finish editing the current row first.', 'warn'); return true; } return false; };

    /* ---------- toasts / dialogs ---------- */
    function toast(msg, type = 'info') {
        const icons = { success: 'fa-circle-check', error: 'fa-circle-xmark', warn: 'fa-triangle-exclamation', info: 'fa-circle-info' };
        const el = document.createElement('div');
        el.className = 'toast ' + type;
        el.innerHTML = `<i class="fa-solid ${icons[type] || icons.info}"></i><div>${esc(msg).replace(/\n/g, '<br>')}</div>`;
        $('toasts').appendChild(el);
        setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, type === 'error' ? 6000 : 3800);
    }
    const openModal = id => $(id).classList.add('open');
    const closeModal = id => $(id).classList.remove('open');
    let cfResolve = null;
    function confirmDialog({ title, body, ok = 'Confirm', tone = 'primary', icon = 'fa-circle-question' }) {
        $('cfTitle').textContent = title; $('cfBody').innerHTML = body;
        $('cfIcon').className = 'fa-solid ' + icon;
        $('cfHead').className = 'dlg-h' + (tone === 'danger' ? ' danger' : tone === 'warn' ? ' warn' : '');
        const okBtn = $('cfOk'); okBtn.textContent = ok; okBtn.className = 'btn ' + (tone === 'danger' ? 'btn-danger' : 'btn-primary');
        openModal('confirmModal');
        return new Promise(res => { cfResolve = res; });
    }
    function settleConfirm(v) { closeModal('confirmModal'); if (cfResolve) { const r = cfResolve; cfResolve = null; r(v); } }

    /* ---------- activity log (shared with the Offer Templates page) ---------- */
    function logActivity(action, details) {
        const list = readList('activityLogData');
        const now = new Date();
        const entry = {
            id: list.reduce((m, x) => Math.max(m, int(x.id)), 0) + 1, date: now.toISOString(),
            formattedDate: now.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', ''),
            user: 'admin', action, details, templateId: P.id ? int(P.id) : null, templateCategory: meta.category || '-'
        };
        list.unshift(entry);
        writeJSON('activityLogData', list.slice(0, 300));
    }

    /* ================= RENDER ================= */
    function renderAll() { renderMeta(); renderKPIs(); renderEco(); renderCabins(); renderGroups(); renderRBD(); renderButtons(); renderDock(); }

    function renderMeta() {
        $('statusSeg').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === meta.status));
        $('crumbName').textContent = meta.name || 'Settings';
        document.title = `${meta.name || 'Offer Template'} – Settings | US-Bangla Inventory`;
    }

    function renderKPIs() {
        const totalCap = cabins.reduce((s, c) => s + int(c.capacity), 0);
        const alloc = groups.reduce((s, g) => s + int(g.offerNumber), 0);
        const ap = totalCap ? Math.round(alloc / totalCap * 100) : 0;
        const obTotal = cabins.reduce((s, c) => s + int(c.overbook), 0);
        const obUsed = rbds.reduce((s, r) => s + int(r.overbookOffer), 0);
        const tile = (c, ico, val, lbl, sub, bar) => `<div class="kpi" style="--c:${c}"><div class="ico"><i class="fa-solid ${ico}"></i></div><div style="flex:1;min-width:0"><div class="top"><span class="val">${val}</span><span class="lbl">${lbl}</span></div><div class="sub">${sub}</div></div>${bar || ''}</div>`;
        $('kpis').innerHTML =
            tile('var(--primary)', 'fa-couch', cabins.length, 'Cabins', cabins.length ? cabins.map(c => esc(c.cabin.split(' - ')[0])).join(' · ') : 'None added yet') +
            tile('#0ea5e9', 'fa-people-group', totalCap.toLocaleString(), 'Total capacity', 'seats across all cabins') +
            tile('#8b5cf6', 'fa-layer-group', groups.length, 'Offer groups', cabins.length ? `${(groups.length / cabins.length).toFixed(1)} per cabin` : '—') +
            tile('#0d9488', 'fa-ticket', rbds.length, 'RBDs', `${new Set(rbds.map(r => r.rbd)).size} distinct classes`) +
            tile('var(--success)', 'fa-chart-pie', ap + '%', 'Offer allocation', `${alloc.toLocaleString()} of ${totalCap.toLocaleString()} seats · overbook ${obUsed}/${obTotal}`);
    }

    function renderEco() {
        const b = $('ecoBanner');
        $('addCabinBtn').title = ecoActive() ? 'Disabled while All Economy is active' : '';
        if (!eco) { b.hidden = true; return; }
        b.hidden = false;
        b.innerHTML = `<i class="fa-solid fa-plane-circle-check big"></i><div><b>All Economy is active</b><p>${esc(eco.start)} → ${esc(eco.end)} · all other cabins are locked and merged into ${ECON}. The previous setup returns automatically after the end date.</p></div><button class="btn btn-accent btn-sm" id="ecoRevoke"><i class="fa-solid fa-rotate-left"></i> Revoke</button>`;
    }

    function cabinAllocation(c) {
        const cap = int(c.capacity), al = groupsOf(c.cabin).reduce((s, g) => s + int(g.offerNumber), 0);
        const p = cap ? Math.round(al / cap * 100) : 0;
        return cap ? `<b style="font-weight:700;${p > 100 ? 'color:var(--danger)' : ''}">${p}%</b>` : '—';
    }
    function renderCabins() {
        const body = $('cabinsBody');
        if (!cabins.length) {
            body.innerHTML = `<tr><td colspan="8" style="padding:0"><div class="empty"><div class="ei"><i class="fa-solid fa-couch"></i></div><b>No cabins yet</b><p>Add your first cabin to start building this offer template.</p></div></td></tr>`;
            return;
        }
        body.innerHTML = cabins.map((c, i) => {
            const ed = editing && editing.kind === 'cabin' && editing.index === i, lock = isLocked(c);
            const cls = [ed ? 'edit' : '', !ed && selCabin === c.cabin ? 'sel' : '', lock ? 'locked' : ''].join(' ');
            if (ed) {
                const used = cabins.filter((x, k) => k !== i).map(x => x.cabin);
                const opts = CABINS.map(o => `<option value="${esc(o)}" ${o === c.cabin ? 'selected' : ''} ${used.includes(o) ? 'disabled' : ''}>${esc(o)}</option>`).join('');
                return `<tr class="${cls}" data-kind="cabin" data-i="${i}">
                    <td><div class="rowbtns"><button class="ib save" data-act="save" title="Save (Enter)"><i class="fa-solid fa-check"></i></button><button class="ib cancel" data-act="cancel" title="Cancel (Esc)"><i class="fa-solid fa-xmark"></i></button><button class="ib del" data-act="delete" title="Delete"><i class="fa-solid fa-trash"></i></button></div></td>
                    <td class="l"><select class="sel" data-f="cabin" ${lock ? 'disabled' : ''}>${opts}</select></td>
                    <td><input class="in" data-f="capacity" data-t="int" data-l="Capacity" inputmode="numeric" value="${esc(c.capacity)}" style="width:90px" ${lock ? 'disabled' : ''}></td>
                    <td><input type="checkbox" data-f="ignoreLeg" ${c.ignoreLeg ? 'checked' : ''} ${lock ? 'disabled' : ''}></td>
                    <td><input class="in" data-f="overbook" data-t="int" data-l="Overbook offer" inputmode="numeric" value="${esc(c.overbook)}" style="width:90px" ${lock ? 'disabled' : ''}></td>
                    <td>${esc(c.waitingList)}</td><td>${esc(c.bookedSeats)}</td><td>${cabinAllocation(c)}</td></tr>`;
            }
            const dis = (editing || lock) ? 'disabled' : '';
            return `<tr class="${cls}" data-kind="cabin" data-i="${i}">
                <td><div class="rowbtns"><button class="ib edit" data-act="edit" title="Edit" ${dis}><i class="fa-solid fa-pen"></i></button><button class="ib del" data-act="delete" title="Delete" ${dis}><i class="fa-solid fa-trash"></i></button></div></td>
                <td class="l"><b>${esc(c.cabin)}</b>${lock ? ' <i class="fa-solid fa-lock" style="color:var(--faint);font-size:11px" title="Locked by All Economy"></i>' : ''}</td>
                <td class="mono">${int(c.capacity).toLocaleString()}</td>
                <td><input type="checkbox" ${c.ignoreLeg ? 'checked' : ''} disabled></td>
                <td>${int(c.overbook)}</td><td>${int(c.waitingList)}</td><td>${int(c.bookedSeats)}</td><td>${cabinAllocation(c)}</td></tr>`;
        }).join('');
    }

    function renderGroups() {
        const list = visibleGroups(), body = $('groupsBody');
        const ctx = $('groupsCtx'); ctx.hidden = !selCabin; ctx.innerHTML = selCabin ? `<i class="fa-solid fa-couch"></i> ${esc(selCabin)}` : '';

        if (!cabins.length) { body.innerHTML = `<tr><td colspan="11" style="padding:0"><div class="empty"><div class="ei"><i class="fa-solid fa-layer-group"></i></div><b>Add a cabin first</b><p>Groups are created inside a cabin.</p></div></td></tr>`; return; }
        if (!list.length) { body.innerHTML = `<tr><td colspan="11" style="padding:0"><div class="empty"><div class="ei"><i class="fa-solid fa-layer-group"></i></div><b>No groups in this cabin</b><p>Click “Add Group” to split the capacity into offer groups.</p></div></td></tr>`; return; }

        body.innerHTML = list.map(g => {
            const i = groups.indexOf(g), ed = editing && editing.kind === 'group' && editing.index === i;
            const cap = capOf(g.cabinRef), first = isFirstGroup(g), no = groupNo(g);
            const cls = [ed ? 'edit' : '', g === selGroup ? 'sel' : ''].join(' ');
            if (ed) {
                const ro = (ui.editMode === '#' ? 'offerPercent' : 'offerNumber');   // the derived field
                const lockBoth = first;
                const hint = first ? '<span class="hintline">balances automatically</span>' : '';
                return `<tr class="${cls}" data-kind="group" data-i="${i}">
                    <td><div class="rowbtns"><button class="ib save" data-act="save" title="Save (Enter)"><i class="fa-solid fa-check"></i></button><button class="ib cancel" data-act="cancel" title="Cancel (Esc)"><i class="fa-solid fa-xmark"></i></button><button class="ib del" data-act="delete" title="Delete"><i class="fa-solid fa-trash"></i></button></div></td>
                    <td><span class="grpnum">${no}</span></td>
                    <td class="l"><input class="in" data-f="name" value="${esc(g.name)}" style="width:150px" maxlength="60"></td>
                    <td><input class="in" data-f="offerPercent" data-t="pct" value="${esc(g.offerPercent)}" style="width:84px" inputmode="decimal" ${(lockBoth || ro === 'offerPercent') ? 'readonly' : ''}>${hint}</td>
                    <td><input class="in" data-f="offerNumber" data-t="int" data-l="Group offer" value="${esc(g.offerNumber)}" style="width:84px" inputmode="numeric" ${(lockBoth || ro === 'offerNumber') ? 'readonly' : ''}></td>
                    <td><select class="sel" data-f="mode" style="width:60px">${MODES.map(o => `<option ${o === g.mode ? 'selected' : ''}>${o}</option>`).join('')}</select></td>
                    <td><input class="in" data-f="offer" value="${esc(g.offer)}" readonly style="width:70px"></td>
                    <td><select class="sel" data-f="nestingType" style="width:140px">${NESTING.map(o => `<option ${o === g.nestingType ? 'selected' : ''}>${o}</option>`).join('')}</select></td>
                    <td><input class="in" data-f="transferSeats" data-t="int" data-l="Transfer seats" value="${esc(g.transferSeats)}" style="width:70px" inputmode="numeric"></td>
                    <td><input class="in" data-f="transferMinutes" data-t="int" data-l="Transfer minutes" value="${esc(g.transferMinutes)}" style="width:70px" inputmode="numeric"></td>
                    <td><input type="checkbox" data-f="transferAvailable" ${g.transferAvailable ? 'checked' : ''}></td></tr>`;
            }
            const dis = editing ? 'disabled' : '';
            return `<tr class="${cls}" data-kind="group" data-i="${i}">
                <td><div class="rowbtns"><button class="ib edit" data-act="edit" title="Edit" ${dis}><i class="fa-solid fa-pen"></i></button><button class="ib del" data-act="delete" title="Delete" ${dis}><i class="fa-solid fa-trash"></i></button></div></td>
                <td><span class="grpnum">${no}</span></td><td class="l"><b>${esc(g.name)}</b></td>
                <td>${esc(g.offerPercent || '0.00%')}</td><td class="mono">${int(g.offerNumber)}</td><td><span class="bdg">${esc(g.mode || '%')}</span></td><td>${int(g.offer)}</td>
                <td>${esc(g.nestingType || 'No Nesting')}</td><td>${int(g.transferSeats)}</td><td>${int(g.transferMinutes)}</td>
                <td><input type="checkbox" ${g.transferAvailable ? 'checked' : ''} disabled aria-label="Transfer Available Seats"></td></tr>`;
        }).join('');
    }

    /* ----- RBD ----- */
    function activeCols() {
        return RBD_COLS.filter(c => c.sec === 'core' || ui[c.sec]);
    }
    function renderOptions() {
        const gdsAllowed = P.source === 'flightList';
        $('opts').innerHTML = OPTION_CHIPS.filter(o => o.k !== 'gds' || gdsAllowed).map(o =>
            `<span class="opt ${ui[o.k] ? 'on' : ''}" role="checkbox" aria-checked="${!!ui[o.k]}" tabindex="0" data-opt="${o.k}"><span class="tick"><i class="fa-solid fa-check"></i></span>${esc(o.l)}</span>`).join('') +
            `<span class="opt fixed" title="Always enabled"><span class="tick" style="background:var(--faint);border-color:var(--faint);color:#fff"><i class="fa-solid fa-lock"></i></span>Allow Offer to Exceed Capacity</span>`;
    }
    function renderRBD() {
        renderOptions();
        const cols = activeCols();
        $('rbdHead').innerHTML = cols.map(c => { const f = formatHeader(c.l); const w = c.t === 'action' ? ACTION_COL_W : c.t === 'cabin' ? '167px' : headerWidth(f); return `<th class="${c.t === 'cabin' ? 'l' : ''}" title="${esc(c.l)}" style="${c.t === 'action' ? `width:${w};max-width:${w};` : ''}min-width:${w}">${f}</th>`; }).join('');
        const ctx = $('rbdCtx');
        ctx.hidden = !selCabin;
        ctx.innerHTML = selCabin ? `<i class="fa-solid fa-couch"></i> ${esc(selCabin.split(' - ')[0])}${selGroup ? ' · Group ' + esc(selGroup.group) : ' · all groups'}` : '';
        const body = $('rbdBody'), list = visibleRBDs();
        if (!selCabin) { body.innerHTML = `<tr><td colspan="${cols.length}" style="padding:0"><div class="empty"><div class="ei"><i class="fa-solid fa-hand-pointer"></i></div><b>Select a cabin</b><p>Pick a cabin above to view its RBDs.</p></div></td></tr>`; return; }
        if (!list.length) {
            body.innerHTML = `<tr><td colspan="${cols.length}" style="padding:0"><div class="empty"><div class="ei"><i class="fa-solid fa-ticket"></i></div><b>${selGroup ? 'No RBDs in Group ' + esc(selGroup.group) : 'No RBDs in this cabin yet'}</b><p>${selGroup ? 'Click “Add RBD” to create one.' : 'Select a group, or click “Add RBD” to add one to the cabin.'}</p></div></td></tr>`; return;
        }
        body.innerHTML = list.map(r => {
            const i = rbds.indexOf(r), ed = editing && editing.kind === 'rbd' && editing.index === i;
            return `<tr class="${ed ? 'edit' : ''} ${r === selRBD ? 'sel' : ''}" data-kind="rbd" data-i="${i}">${cols.map(c => `<td${c.t === 'cabin' ? ' class="l"' : ''}>${rbdCell(c, r, i, ed)}</td>`).join('')}</tr>`;
        }).join('');
    }

    function modeSelect(f, val, w = 58) { return `<select class="sel" data-f="${f}" style="width:${w}px">${MODES.map(o => `<option ${o === val ? 'selected' : ''}>${o}</option>`).join('')}</select>`; }
    function rbdCell(c, r, i, ed) {
        const v = r[c.k], w = c.w || 70;
        switch (c.t) {
            case 'action':
                return ed
                    ? `<div class="rowbtns"><button class="ib save" data-act="save" title="Save (Enter)"><i class="fa-solid fa-check"></i></button><button class="ib cancel" data-act="cancel" title="Cancel (Esc)"><i class="fa-solid fa-xmark"></i></button><button class="ib del" data-act="delete" title="Delete"><i class="fa-solid fa-trash"></i></button></div>`
                    : `<div class="rowbtns"><button class="ib edit" data-act="edit" title="Edit" ${editing ? 'disabled' : ''}><i class="fa-solid fa-pen"></i></button><button class="ib del" data-act="delete" title="Delete" ${editing ? 'disabled' : ''}><i class="fa-solid fa-trash"></i></button></div>`;
            case 'cabin':
                if (!ed) return esc(v);
                return `<select class="sel" data-f="cabin" style="width:150px">${(ecoActive() ? [ECON] : CABINS).map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
            case 'group':
                if (!ed) return esc(v) || '<span class="no">—</span>';
                return `<select class="sel" data-f="group" style="width:64px">${groupSelectOptions(r.cabin, v)}</select>`;
            case 'rbd':
                return ed ? `<select class="sel" data-f="rbd" style="width:58px">${RBD_CODES.map(o => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select>` : `<span class="bdg">${esc(v)}</span>`;
            case 'bool':
                return `<input type="checkbox" ${ed ? `data-f="${c.k}"` : 'disabled'} ${v ? 'checked' : ''} aria-label="${esc(c.l)}">`;
            case 'mode':
                return ed ? modeSelect(c.k, v || '%') : `<span class="bdg">${esc(v || '%')}</span>`;
            case 'offerPct': {
                const g = groupFor(r), p = pctOf(int(r.offerInput), g ? int(g.offerNumber) : 0);
                const ro = ui.editMode === '#' || !g;           // typed as # (or no group to take a % of) -> derived
                return ed ? `<input class="in" data-f="offerPercent" data-t="pct" data-l="Offer input %" value="${esc(p)}" style="width:76px" inputmode="decimal" ${ro ? 'readonly title="Calculated from Offer Input # / group offer"' : ''}>` : esc(p);
            }
            case 'offerNum': {
                if (!ed) return `<span class="mono">${esc(v)}</span>`;
                const max = maxOffer(r.cabin, r.group, r), ro = ui.editMode === '%' && !!groupFor(r);
                return `<input class="in" data-f="offerInput" data-t="int" data-l="Offer input" value="${esc(v)}" style="width:70px" inputmode="numeric" ${ro ? 'readonly title="Calculated from Offer Input %"' : ''} ${max === Infinity ? '' : `data-max="${max}"`}>${max === Infinity ? '' : `<span class="hintline">max ${max}</span>`}`;
            }
            case 'obOffer': {
                const rem = obRemaining(r, r.cabin), tot = obPool(r.cabin);
                if (!ed) return int(v) > 0 ? `<span class="pill-ob">${int(v)}</span>` : '0';
                return `<input class="in" data-f="overbookOffer" data-t="int" data-l="Overbook offer" value="${esc(v)}" style="width:70px" inputmode="numeric" data-max="${rem}"><span class="hintline">pool ${rem}/${tot}</span>`;
            }
            case 'pct':
                return ed ? `<input class="in" data-f="${c.k}" data-t="pct" data-l="${esc(c.l)}" value="${esc(v)}" style="width:${w}px" inputmode="decimal">` : esc(v);
            case 'int':
                return ed ? `<input class="in" data-f="${c.k}" data-t="int" data-l="${esc(c.l)}" value="${esc(v)}" style="width:${w}px" inputmode="numeric">` : (c.cls ? `<span class="${c.cls}">${esc(v === '' ? '0' : v)}</span>` : esc(v === '' ? '0' : v));
            default: { // text
                if (ed) return `<input class="in" data-f="${c.k}" value="${esc(v)}" style="width:${w}px">`;
                if (c.fmt === 'partners') return esc(v).replace(/ 1U:/, '<br>1U:');
                if (c.fmt === 'stamp') return esc(v).replace(' ', '<br>');
                return c.cls ? `<span class="${c.cls}">${esc(v)}</span>` : esc(v);
            }
        }
    }
    function groupSelectOptions(cabinName, current) {
        const gl = groupsOf(cabinName);
        const opts = gl.length ? gl.map(g => g.group) : [''];
        if (!opts.includes(current)) opts.push(current);
        return opts.map(o => `<option value="${esc(o)}" ${o === current ? 'selected' : ''}>${esc(o) || '—'}</option>`).join('');
    }

    function renderButtons() {
        $('addGroupBtn').disabled = !cabins.length;
        $('addRBDBtn').disabled = !(selGroup || selCabin);
        const used = cabins.length >= CABINS.length;
        $('addCabinBtn').disabled = ecoActive() || used;
        if (!ecoActive()) $('addCabinBtn').title = used ? 'All four cabin types are already added' : '';
        const vis = visibleRBDs(), idx = vis.indexOf(selRBD);
        $('upBtn').disabled = !vis.length || (idx !== -1 && idx === 0) || !!editing;
        $('downBtn').disabled = !vis.length || (idx !== -1 && idx === vis.length - 1) || !!editing;
        $('modeSeg').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === ui.editMode));
        $('modeSeg').querySelectorAll('button').forEach(b => b.disabled = !!editing);
        $('allEconomyBtn').disabled = ecoActive();
        $('allEconomyBtn').title = ecoActive() ? 'All Economy is already active' : '';
    }

    function metaDirty() { return !!metaSaved && (meta.name !== metaSaved.name || meta.category !== metaSaved.category || meta.status !== metaSaved.status); }
    function renderDock() {
        $('metaBox').classList.toggle('dirty', metaDirty());
        const st = $('dockState'); st.className = 'state';
        if (editing) { st.classList.add('editing'); $('dockText').textContent = 'Editing a row — press Enter to save or Esc to cancel'; }
        else if (metaDirty()) { st.classList.add('dirty'); $('dockText').textContent = 'Template details have unsaved changes'; }
        else $('dockText').textContent = 'All changes saved';
    }

    /* ================= SELECTION ================= */
    function selectCabin(name) {
        if (busy('Finish editing before switching cabins.')) return;
        selCabin = name; selGroup = null; selRBD = null; renderAll();
    }
    function selectGroup(g) {
        if (busy('Finish editing before selecting another group.')) return;
        selGroup = (selGroup === g) ? null : g;      // click again to clear
        selRBD = null; renderAll();
    }
    function selectRBD(r) { if (busy('Finish editing before selecting another RBD.')) return; selRBD = r; renderRBD(); renderButtons(); }

    /* ================= EDIT HELPERS ================= */
    function rowEl(kind, i) { return document.querySelector(`tr[data-kind="${kind}"][data-i="${i}"]`); }
    function field(tr, f) { return tr.querySelector(`[data-f="${f}"]`); }
    function validateRow(tr) {
        let ok = true; const bad = [];
        tr.querySelectorAll('[data-t]').forEach(el => {
            el.classList.remove('is-invalid');
            const v = el.value.trim(), t = el.dataset.t, label = el.dataset.l || el.dataset.f;
            if (t === 'int' && v !== '' && !/^\d+$/.test(v)) { el.classList.add('is-invalid'); bad.push(`${label} must be a whole number`); ok = false; }
            if (t === 'pct' && v !== '' && !/^\d+(\.\d+)?%?$/.test(v)) { el.classList.add('is-invalid'); bad.push(`${label} must be a percentage`); ok = false; }
        });
        if (!ok) toast([...new Set(bad)].join('\n'), 'error');
        return ok;
    }
    const normPct = v => { const n = parseFloat(String(v).replace('%', '')); return isNaN(n) ? '0.00%' : n.toFixed(2) + '%'; };

    /* ----- cabin ----- */
    function startCabin(i, isNew = false) {
        editing = { kind: 'cabin', index: i, isNew, original: isNew ? null : clone(cabins[i]) };
        renderAll(); const tr = rowEl('cabin', i); tr && field(tr, 'capacity')?.focus();
    }
    function saveCabin(i) {
        const tr = rowEl('cabin', i); if (!tr || !validateRow(tr)) return;
        const c = cabins[i], old = c.cabin;
        const name = field(tr, 'cabin').value;
        if (cabins.some((x, k) => k !== i && x.cabin === name)) { toast(`${name} already exists in this template.`, 'error'); return; }
        const wasNew = editing.isNew;
        Object.assign(c, { cabin: name, capacity: String(int(field(tr, 'capacity').value)), ignoreLeg: field(tr, 'ignoreLeg').checked, overbook: String(int(field(tr, 'overbook').value)) });
        if (old !== name) {                                    // cascade a rename to groups / RBDs / selection
            groups.forEach(g => { if (g.cabinRef === old) g.cabinRef = name; });
            rbds.forEach(r => { if (r.cabin === old) r.cabin = name; });
            if (selCabin === old) selCabin = name;
        }
        recalcFirstGroup(name);
        editing = null;
        if (!selCabin) selCabin = name;
        if (wasNew) selCabin = name;
        persist(); renderAll();
        logActivity(wasNew ? 'Creation' : 'Modification', `Settings: ${wasNew ? 'added' : 'updated'} cabin "${name}" (capacity ${c.capacity}, overbook ${c.overbook})`);
        toast(`Cabin ${wasNew ? 'added' : 'updated'}.`, 'success');
    }
    function cancelCabin(i) { if (editing.isNew) cabins.splice(i, 1); editing = null; renderAll(); }
    async function deleteCabin(i) {
        const c = cabins[i], gs = groupsOf(c.cabin).length, rs = rbds.filter(r => r.cabin === c.cabin).length;
        if (gs || rs) { toast(`Cannot delete "${c.cabin}".\nDelete its ${gs ? gs + ' group(s)' : ''}${gs && rs ? ' and ' : ''}${rs ? rs + ' RBD(s)' : ''} first.`, 'error'); return; }
        if (!(await confirmDialog({ title: 'Delete cabin', body: `Delete cabin <b>${esc(c.cabin)}</b>? This cannot be undone.`, ok: 'Delete', tone: 'danger', icon: 'fa-trash' }))) return;
        editing = null;
        cabins.splice(i, 1);
        if (selCabin === c.cabin) { selCabin = cabins[0]?.cabin || ''; selGroup = null; selRBD = null; }
        persist(); renderAll();
        logActivity('Deletion', `Settings: deleted cabin "${c.cabin}"`);
        toast('Cabin deleted.', 'success');
    }

    /* ----- group ----- */
    function startGroup(i, isNew = false) {
        editing = { kind: 'group', index: i, isNew, original: isNew ? null : clone(groups[i]) };
        selGroup = groups[i]; renderAll(); const tr = rowEl('group', i); tr && field(tr, 'name')?.select();
    }
    function saveGroup(i) {
        const tr = rowEl('group', i); if (!tr || !validateRow(tr)) return;
        const g = groups[i], cab = g.cabinRef, cap = capOf(cab), first = isFirstGroup(g), wasNew = editing.isNew;
        let n = int(field(tr, 'offerNumber').value);
        if (!first) {
            if (ui.editMode === '%') n = Math.round(cap * (parseFloat(field(tr, 'offerPercent').value) || 0) / 100);
            const others = groupsOf(cab).filter(x => x !== g && !isFirstGroup(x)).reduce((s, x) => s + int(x.offerNumber), 0);
            if (cap > 0 && others + n > cap) { toast(`Group offers cannot exceed the cabin capacity.\nYou can allocate at most ${Math.max(0, cap - others)} seats to this group.`, 'error'); field(tr, 'offerNumber').classList.add('is-invalid'); return; }
        }
        Object.assign(g, {
            name: field(tr, 'name').value.trim() || `Group ${groupNo(g)}`, mode: field(tr, 'mode').value, nestingType: field(tr, 'nestingType').value,
            transferSeats: String(int(field(tr, 'transferSeats').value)), transferMinutes: String(int(field(tr, 'transferMinutes').value)), transferAvailable: field(tr, 'transferAvailable').checked,
            offerNumber: String(n), offer: String(n), offerPercent: pctOf(n, cap)
        });
        recalcFirstGroup(cab);
        editing = null; persist(); renderAll();
        logActivity(wasNew ? 'Creation' : 'Modification', `Settings: ${wasNew ? 'added' : 'updated'} group ${groupNo(g)} "${g.name}" in ${cab} (offer ${g.offerNumber})`);
        toast(`Group ${wasNew ? 'added' : 'updated'}.`, 'success');
    }
    function cancelGroup(i) {
        if (editing.isNew) { const g = groups[i]; if (selGroup === g) selGroup = null; groups.splice(i, 1); resequenceGroups(); }
        else Object.assign(groups[i], editing.original);
        editing = null; renderAll();
    }
    async function deleteGroup(i) {
        const g = groups[i], n = groupNo(g), rs = rbds.filter(r => r.cabin === g.cabinRef && r.group === g.group).length;
        if (rs) { toast(`Cannot delete Group ${n}.\nDelete its ${rs} RBD(s) first.`, 'error'); return; }
        if (!(await confirmDialog({ title: 'Delete group', body: `Delete <b>Group ${n} – ${esc(g.name)}</b>? Remaining groups are renumbered.`, ok: 'Delete', tone: 'danger', icon: 'fa-trash' }))) return;
        editing = null;
        const cab = g.cabinRef; if (selGroup === g) selGroup = null;
        groups.splice(groups.indexOf(g), 1);
        resequenceGroups(); recalcFirstGroup(cab);
        persist(); renderAll();
        logActivity('Deletion', `Settings: deleted group ${n} "${g.name}" from ${cab}`);
        toast('Group deleted.', 'success');
    }

    /* ----- RBD ----- */
    function startRBD(i, isNew = false) {
        editing = { kind: 'rbd', index: i, isNew, original: isNew ? null : clone(rbds[i]) };
        selRBD = rbds[i]; renderAll(); const tr = rowEl('rbd', i); tr && (field(tr, 'rbd') || tr).focus();
    }
    function saveRBD(i) {
        const tr = rowEl('rbd', i); if (!tr || !validateRow(tr)) return;
        const r = rbds[i], wasNew = editing.isNew;
        const draft = Object.assign({}, r);
        tr.querySelectorAll('[data-f]').forEach(el => { draft[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value; });
        const g = groupFor(draft), grpOffer = g ? int(g.offerNumber) : 0;
        // offer: typed as # or as % depending on the edit mode (a cabin-only RBD has no group, so it is always typed as #)
        let offer = int(draft.offerInput);
        if (ui.editMode === '%' && g && field(tr, 'offerPercent')) offer = Math.round(grpOffer * (parseFloat(field(tr, 'offerPercent').value) || 0) / 100);
        const maxAllowed = maxOffer(draft.cabin, draft.group, r);
        if (offer > maxAllowed) { toast(`RBD offer cannot exceed ${maxAllowed}.\n(group offer + cabin overbook pool, minus the other RBDs)`, 'error'); field(tr, 'offerInput')?.classList.add('is-invalid'); return; }
        const ob = int(draft.overbookOffer), obMax = obRemaining(r, draft.cabin);
        if (ob > obMax) { toast(`Overbook offer cannot exceed ${obMax} (remaining cabin overbook pool).`, 'error'); field(tr, 'overbookOffer')?.classList.add('is-invalid'); return; }
        // keep the same RBD letter unique inside a group
        if (rbds.some((x, k) => k !== i && x.cabin === draft.cabin && x.group === draft.group && x.rbd === draft.rbd)) { toast(`RBD ${draft.rbd} already exists in this group.`, 'error'); field(tr, 'rbd')?.classList.add('is-invalid'); return; }
        draft.offerInput = String(offer); draft.offerPercent = pctOf(offer, grpOffer);
        ['overbookPercent', 'wlPercent', 'minPercent', 'maxPercent'].forEach(k => { draft[k] = normPct(draft[k]); });
        Object.keys(draft).forEach(k => { if (typeof draft[k] === 'string' && !['partnersLastPublication', 'statusCodeForPartners'].includes(k)) draft[k] = draft[k].trim(); });
        Object.assign(r, draft);
        editing = null; selCabin = r.cabin; selGroup = groupFor(r) || (selGroup && selGroup.cabinRef === r.cabin ? selGroup : null);
        persist(); renderAll();
        logActivity(wasNew ? 'Creation' : 'Modification', `Settings: ${wasNew ? 'added' : 'updated'} RBD ${r.rbd} in ${r.cabin}${r.group ? ' / Group ' + r.group : ''} (offer ${r.offerInput})`);
        toast(`RBD ${wasNew ? 'added' : 'updated'}.`, 'success');
    }
    function cancelRBD(i) {
        if (editing.isNew) { if (selRBD === rbds[i]) selRBD = null; rbds.splice(i, 1); }
        else Object.assign(rbds[i], editing.original);
        editing = null; renderAll();
    }
    async function deleteRBD(i) {
        const r = rbds[i];
        if (!(await confirmDialog({ title: 'Delete RBD', body: `Delete RBD <b>${esc(r.rbd)}</b> from ${esc(r.cabin)}${r.group ? ' / Group ' + esc(r.group) : ''}?`, ok: 'Delete', tone: 'danger', icon: 'fa-trash' }))) return;
        editing = null; if (selRBD === r) selRBD = null;
        rbds.splice(rbds.indexOf(r), 1);
        persist(); renderAll();
        logActivity('Deletion', `Settings: deleted RBD ${r.rbd} from ${r.cabin}${r.group ? ' / Group ' + r.group : ''}`);
        toast('RBD deleted.', 'success');
    }

    /* ================= EVENTS ================= */
    const ACTIONS = {
        cabin: { edit: i => startCabin(i), save: saveCabin, cancel: cancelCabin, delete: deleteCabin },
        group: { edit: i => startGroup(i), save: saveGroup, cancel: cancelGroup, delete: deleteGroup },
        rbd: { edit: i => startRBD(i), save: saveRBD, cancel: cancelRBD, delete: deleteRBD }
    };
    $('main').addEventListener('click', e => {
        const opt = e.target.closest('[data-opt]');
        if (opt) { toggleOption(opt.dataset.opt); return; }
        if (e.target.closest('#ecoRevoke')) { revokeEconomy(); return; }
        const btn = e.target.closest('[data-act]');
        const tr = e.target.closest('tr[data-kind]');
        if (btn && tr) {
            e.stopPropagation();
            const kind = tr.dataset.kind, i = int(tr.dataset.i), act = btn.dataset.act;
            if (act === 'edit' && editing) { toast('Finish editing the current row first.', 'warn'); return; }
            ACTIONS[kind][act](i); return;
        }
        if (tr && !e.target.closest('input,select,button,label,a') && !tr.classList.contains('edit')) {
            const kind = tr.dataset.kind, i = int(tr.dataset.i);
            if (kind === 'cabin') selectCabin(cabins[i].cabin);
            else if (kind === 'group') selectGroup(groups[i]);
            else selectRBD(rbds[i]);
        }
    });
    $('main').addEventListener('keydown', e => {
        const opt = e.target.closest && e.target.closest('[data-opt]');
        if (opt && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); toggleOption(opt.dataset.opt); return; }
        const tr = e.target.closest && e.target.closest('tr.edit');
        if (!tr) return;
        if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); ACTIONS[tr.dataset.kind].save(int(tr.dataset.i)); }
        else if (e.key === 'Escape') { e.preventDefault(); ACTIONS[tr.dataset.kind].cancel(int(tr.dataset.i)); }
    });
    /* live linking: # <-> %, cabin -> group list */
    $('main').addEventListener('input', e => {
        const el = e.target, f = el.dataset && el.dataset.f; if (!f) return;
        const tr = el.closest('tr.edit'); if (!tr) return;
        el.classList.remove('is-invalid');
        if (el.dataset.max !== undefined && int(el.value) > int(el.dataset.max)) el.classList.add('is-invalid');
        if (tr.dataset.kind === 'group') {
            const g = groups[int(tr.dataset.i)], cap = capOf(g.cabinRef);
            if (f === 'offerNumber') { const n = int(el.value); field(tr, 'offerPercent').value = pctOf(n, cap); field(tr, 'offer').value = String(n); }
            if (f === 'offerPercent' && ui.editMode === '%') { const n = Math.round(cap * (parseFloat(el.value) || 0) / 100); field(tr, 'offerNumber').value = String(n); field(tr, 'offer').value = String(n); }
        } else if (tr.dataset.kind === 'rbd') {
            const r = rbds[int(tr.dataset.i)], gSel = field(tr, 'group'), cSel = field(tr, 'cabin');
            const g = groupFor({ cabin: cSel ? cSel.value : r.cabin, group: gSel ? gSel.value : r.group }), go = g ? int(g.offerNumber) : 0;
            if (f === 'offerInput' && field(tr, 'offerPercent')) field(tr, 'offerPercent').value = pctOf(int(el.value), go);
            if (f === 'offerPercent' && ui.editMode === '%' && field(tr, 'offerInput')) field(tr, 'offerInput').value = String(Math.round(go * (parseFloat(el.value) || 0) / 100));
        }
    });
    $('main').addEventListener('change', e => {
        const el = e.target;
        if (el.dataset && el.dataset.f === 'cabin' && el.closest('tr.edit')?.dataset.kind === 'rbd') {   // cabin changed -> refresh its group list
            const tr = el.closest('tr'), gs = field(tr, 'group');
            if (gs) gs.innerHTML = groupSelectOptions(el.value, '');
        }
    });

    function toggleOption(k) {
        if (busy('Finish editing before changing the visible columns.')) return;
        const primary = ui.editMode === '#' ? 'num' : 'pct';
        if ((k === 'num' || k === 'pct') && ui[k] && k === primary) { toast(`“${k === 'num' ? 'Offer in #' : 'Offer in %'}” is required while the edit mode is ${ui.editMode}.`, 'warn'); return; }
        ui[k] = !ui[k]; persistUI(); renderRBD();
    }
    $('modeSeg').addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b || b.disabled) return;
        ui.editMode = b.dataset.v;
        if (ui.editMode === '#') ui.num = true; else ui.pct = true;    // the column being typed into must be visible
        persistUI(); renderAll();
        toast(ui.editMode === '#' ? 'Edit mode #: type seat counts — percentages are calculated.' : 'Edit mode %: type percentages — seat counts are calculated.', 'info');
    });

    $('addCabinBtn').addEventListener('click', () => {
        if (busy()) return;
        const free = CABINS.find(c => !cabins.some(x => x.cabin === c));
        if (!free) { toast('All four cabin types are already added.', 'warn'); return; }
        cabins.push({ cabin: free, capacity: '0', ignoreLeg: false, overbook: '0', waitingList: '0', bookedSeats: '0' });
        startCabin(cabins.length - 1, true);
    });
    $('addGroupBtn').addEventListener('click', () => {
        if (busy()) return;
        const cab = selCabin || cabins[0]?.cabin; if (!cab) { toast('Please add a cabin first.', 'warn'); return; }
        selCabin = cab;
        const g = { group: String(groupsOf(cab).length + 1), name: 'New Group', offerPercent: '0.00%', offerNumber: '0', mode: '%', offer: '0', nestingType: 'No Nesting', transferSeats: '0', transferMinutes: '0', transferAvailable: false, cabinRef: cab };
        groups.push(g);
        if (isFirstGroup(g)) recalcFirstGroup(cab);
        startGroup(groups.length - 1, true);
    });
    $('addRBDBtn').addEventListener('click', () => {
        if (busy()) return;
        let cab, grp;
        if (selGroup) { cab = selGroup.cabinRef; grp = selGroup.group; } else if (selCabin) { cab = selCabin; grp = ''; } else { toast('Select a cabin (or a group) first.', 'warn'); return; }
        const used = new Set(rbds.filter(r => r.cabin === cab && r.group === grp).map(r => r.rbd));
        const r = normRBD({ cabin: cab, group: grp, nestingLevel: String(rbds.filter(x => x.cabin === cab && x.group === grp).length + 1), rbd: RBD_CODES.find(c => !used.has(c)) || 'A' });
        rbds.push(r);
        startRBD(rbds.length - 1, true);
    });
    function moveRBD(dir) {
        if (editing) return;
        const vis = visibleRBDs(); if (!vis.length) return;
        if (!selRBD || !vis.includes(selRBD)) { selRBD = vis[0]; renderRBD(); renderButtons(); return; }
        const k = vis.indexOf(selRBD), other = vis[k + dir]; if (!other) return;
        const a = rbds.indexOf(selRBD), b = rbds.indexOf(other);
        [rbds[a], rbds[b]] = [rbds[b], rbds[a]];
        persist(); renderRBD(); renderButtons();
    }
    $('upBtn').addEventListener('click', () => moveRBD(-1));
    $('downBtn').addEventListener('click', () => moveRBD(1));

    /* template details */
    $('templateName').addEventListener('input', e => { meta.name = e.target.value; renderMeta(); renderDock(); });
    $('templateCategory').addEventListener('input', e => { meta.category = e.target.value; renderDock(); });
    $('statusSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; meta.status = b.dataset.v; renderMeta(); renderDock(); });

    function saveMeta() {
        if (!metaDirty() || !P.id) return false;
        const list = readJSON('offerTemplatesData', null);
        if (Array.isArray(list)) {
            const t = list.find(x => String(x.id) === String(P.id));
            if (t) { t.name = meta.name.trim() || t.name; t.category = meta.category.trim(); t.status = meta.status === 'active' ? 'active' : 'deactivated'; writeJSON('offerTemplatesData', list); }
        }
        const parts = []; if (meta.name !== metaSaved.name) parts.push('name'); if (meta.category !== metaSaved.category) parts.push('category'); if (meta.status !== metaSaved.status) parts.push('status');
        logActivity(meta.status !== metaSaved.status && parts.length === 1 ? 'Status Change' : 'Modification', `Settings: updated template ${parts.join(', ')}${meta.status !== metaSaved.status ? ` (status → ${meta.status === 'active' ? 'Active' : 'Not Active'})` : ''}`);
        metaSaved = Object.assign({}, meta);
        return true;
    }

    /* save / reset */
    $('saveBtn').addEventListener('click', async () => {
        if (editing) { toast('Finish editing before saving.', 'warn'); return; }
        if (!meta.name.trim()) { toast('Template name cannot be empty.', 'error'); $('templateName').focus(); return; }
        const body = `Save all changes to this template?<div class="note"><i class="fa-solid fa-circle-info"></i><span>${cabins.length} cabin(s), ${groups.length} group(s) and ${rbds.length} RBD(s)${metaDirty() ? ', plus updated template details' : ''} will be saved.</span></div>`;
        if (!(await confirmDialog({ title: 'Save changes', body, ok: 'Save', icon: 'fa-cloud-arrow-up' }))) return;
        if (persist()) {
            const m = saveMeta();
            logActivity('Modification', `Settings: saved ${cabins.length} cabin(s), ${groups.length} group(s), ${rbds.length} RBD(s)`);
            renderMeta(); renderDock(); toast(m ? 'Settings and template details saved.' : 'Settings saved.', 'success');
        }
    });
    $('resetBtn').addEventListener('click', async () => {
        if (!(await confirmDialog({ title: 'Reset changes', body: 'Reset this template? <b>All cabins, groups and RBDs will be removed.</b> This cannot be undone.', ok: 'Reset', tone: 'danger', icon: 'fa-rotate-left' }))) return;
        ['cabins', 'groups', 'rbd', 'allEconomy'].forEach(k => { try { localStorage.removeItem(key(k)); } catch (e) {} });
        logActivity('Deletion', 'Settings: reset – all cabins, groups and RBDs removed');
        cabins = []; groups = []; rbds = []; eco = null; editing = null; selCabin = ''; selGroup = null; selRBD = null;
        renderAll(); toast('Template settings were reset.', 'success');
    });

    /* ================= ALL ECONOMY ================= */
    $('allEconomyBtn').addEventListener('click', () => {
        if (busy()) return;
        if (!cabins.length) { toast('Please add at least one cabin before declaring All Economy.', 'warn'); return; }
        if (!cabinOf(ECON)) { toast(`${ECON} cabin not found. Please add it first.`, 'warn'); return; }
        $('ecoStart').value = today(); $('ecoEnd').value = ''; $('ecoStart').min = today(); $('ecoEnd').min = today(); $('ecoErr').textContent = '';
        openModal('ecoModal');
    });
    $('ecoOk').addEventListener('click', () => {
        const s = $('ecoStart').value, e = $('ecoEnd').value, err = $('ecoErr');
        if (!s || !e) { err.textContent = 'Start and end dates are required.'; return; }
        if (e < s) { err.textContent = 'The end date cannot be before the start date.'; return; }
        if (e < today()) { err.textContent = 'The end date cannot be in the past.'; return; }
        const snapshot = { cabins: clone(cabins), groups: clone(groups), rbds: clone(rbds) };
        const y = cabinOf(ECON);
        y.capacity = String(cabins.reduce((sum, c) => sum + int(c.capacity), 0));
        cabins.forEach(c => { if (c.cabin !== ECON) c.capacity = '0'; });
        // merge every group into Y - Economy and renumber, keeping each RBD attached to its group
        const order = [...groups.filter(g => g.cabinRef === ECON), ...groups.filter(g => g.cabinRef !== ECON)];
        const map = new Map(order.map((g, k) => [g.cabinRef + '|' + g.group, String(k + 1)]));
        rbds.forEach(r => { const k = r.cabin + '|' + r.group; r._ng = (r.group !== '' && map.has(k)) ? map.get(k) : undefined; });
        rbds.forEach(r => { if (r._ng !== undefined) r.group = r._ng; delete r._ng; r.cabin = ECON; });
        order.forEach((g, k) => { g.group = String(k + 1); g.cabinRef = ECON; });
        groups = order; recalcFirstGroup(ECON);
        eco = { start: s, end: e, declaredAt: new Date().toISOString(), snapshot };
        selCabin = ECON; selGroup = null; selRBD = null;
        persist(); closeModal('ecoModal'); renderAll();
        logActivity('Modification', `Settings: declared All Economy ${s} → ${e}`);
        toast('All Economy declared. Other cabins are locked and merged into Y - Economy.', 'success');
    });
    async function revokeEconomy(silent = false, reason = '') {
        if (!eco) return;
        if (!silent && !(await confirmDialog({ title: 'Revoke All Economy', body: 'Restore the cabins, groups and RBDs that existed before All Economy was declared?<div class="note"><i class="fa-solid fa-triangle-exclamation"></i><span>Changes made to Y - Economy during the period are replaced by the earlier setup.</span></div>', ok: 'Revoke', tone: 'warn', icon: 'fa-rotate-left' }))) return;
        const s = eco.snapshot; cabins = s.cabins; groups = s.groups; rbds = s.rbds.map(normRBD); eco = null;
        selCabin = cabins[0]?.cabin || ''; selGroup = null; selRBD = null;
        persist(); renderAll();
        logActivity('Modification', `Settings: All Economy ${silent ? 'ended' : 'revoked'}${reason} – previous configuration restored`);
        toast(silent ? 'All Economy period ended – previous configuration restored.' : 'All Economy revoked – previous configuration restored.', silent ? 'info' : 'success');
    }

    /* ================= ACTIVITY LOGS ================= */
    const catOf = a => { a = (a || '').toLowerCase(); return /creat|add|new/.test(a) ? 'add' : /delet|remov|reset/.test(a) ? 'del' : 'edit'; };
    const TAGS = { add: ['add', 'fa-plus-circle'], edit: ['edit', 'fa-pen-to-square'], del: ['del', 'fa-trash-can'] };
    let logs = [], logFilter = 'all', logScope = 'this';
    const ago = d => { const m = Math.floor((Date.now() - d.getTime()) / 60000); if (m < 1) return 'Just now'; if (m < 60) return m + 'm ago'; const h = Math.floor(m / 60); return h < 24 ? h + 'h ago' : Math.floor(h / 24) + 'd ago'; };
    function renderLogs() {
        const term = $('logSearch').value.trim().toLowerCase();
        let rows = logs.filter(l => (logScope === 'all' || !P.id || String(l.templateId) === String(P.id)) && (logFilter === 'all' || catOf(l.action) === logFilter));
        if (term) rows = rows.filter(l => `${l.action} ${l.details} ${l.user}`.toLowerCase().includes(term));
        $('logBody').innerHTML = rows.slice(0, 200).map((l, i) => {
            const d = new Date(l.date), t = TAGS[catOf(l.action)], adm = /admin/i.test(l.user || 'admin');
            return `<tr><td><span class="when" style="display:flex;gap:10px;align-items:center"><span class="bdg" style="background:#eef2fa;color:#7a8faf;border-radius:4px;padding:2px 6px;font-size:11px;font-weight:700">${i + 1}</span><span><b>${esc(d.toLocaleString('en-US', { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }))}</b><small><i class="fa-regular fa-clock"></i> ${ago(d)}</small></span></span></td>
                <td><span class="tag ${t[0]}"><i class="fa-solid ${t[1]}"></i> ${esc(l.action || '—')}</span></td>
                <td><span class="tag user ${adm ? 'adm' : ''}"><i class="fa-solid ${adm ? 'fa-user-shield' : 'fa-user'}"></i> ${esc(l.user || 'admin')}</span></td>
                <td>${l.details ? esc(l.details) : '<span style="color:#ccc">—</span>'}</td></tr>`;
        }).join('');
        $('logTable').hidden = !rows.length; $('logEmpty').hidden = !!rows.length;
        const last = rows[0];
        $('logStats').innerHTML = `<span>Showing <b>${Math.min(rows.length, 200)}</b> of <b>${rows.length}</b> events</span><span>Last activity: <b>${last ? esc(new Date(last.date).toLocaleString('en-US', { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: true })) : '—'}</b></span><span>Most recent action: <b>${last ? esc(last.action) : '—'}</b></span>`;
    }
    $('activityLogsBtn').addEventListener('click', () => {
        logs = readList('activityLogData').sort((a, b) => new Date(b.date) - new Date(a.date));
        logFilter = 'all'; logScope = P.id ? 'this' : 'all'; $('logSearch').value = '';
        $('logFilter').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === 'all'));
        $('logScope').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === logScope));
        renderLogs(); openModal('logModal');
    });
    $('logFilter').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; logFilter = b.dataset.v; $('logFilter').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); renderLogs(); });
    $('logScope').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; logScope = b.dataset.v; $('logScope').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); renderLogs(); });
    $('logSearch').addEventListener('input', renderLogs);

    /* ================= MODAL WIRING / NAVIGATION ================= */
    document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => closeModal(b.dataset.close)));
    document.querySelectorAll('.modal').forEach(m => m.addEventListener('mousedown', e => { if (e.target === m) { if (m.id === 'confirmModal') settleConfirm(false); else closeModal(m.id); } }));
    $('cfOk').addEventListener('click', () => settleConfirm(true));
    $('cfCancel').addEventListener('click', () => settleConfirm(false));
    document.addEventListener('keydown', e => {
        if (e.key !== 'Escape') return;
        const open = document.querySelector('.modal.open'); if (!open) return;
        if (open.id === 'confirmModal') settleConfirm(false); else closeModal(open.id);
    });

    $('backToTemplateBtn').addEventListener('click', async () => {
        if (editing || metaDirty()) { if (!(await confirmDialog({ title: 'Discard unsaved changes?', body: 'You have unsaved changes on this page. Leave anyway?', ok: 'Leave page', tone: 'warn', icon: 'fa-triangle-exclamation' }))) return; }
        let fallback = 'offer-template.html';
        if (P.source === 'flightSchedule') fallback = 'flight-schedules.html?add=true&step=5';
        else if (P.source === 'editFlightList') fallback = 'flight-lists.html?view=edit-flight-list&step=5';
        else if (P.source === 'flightList') fallback = 'flight-lists.html';
        editing = null; metaSaved = Object.assign({}, meta);   // do not trigger the beforeunload prompt twice
        window.close();                                         // works when this tab was opened by a script
        setTimeout(() => { window.location.href = fallback; }, 150);
    });
    window.addEventListener('beforeunload', e => { if (editing || metaDirty()) { e.preventDefault(); e.returnValue = ''; } });

    /* ================= SAMPLE DATA ================= */
    /* A template that has never been configured gets a realistic starting set, sized from its aircraft in the Offer Templates list.
       Every figure follows the page rules: group 1 = whole cabin capacity, RBD offers add up to the group offer. */
    const SAMPLE_LAYOUTS = {
        'Boeing 737-800': [['J - Business Class', 12], ['Y - Economy', 150]],
        'ATR72-600': [['Y - Economy', 72]],
        'DHC-8 Q400': [['Y - Economy', 78]],
        'Airbus A330-300': [['J - Business Class', 28], ['Y - Economy', 252]]
    };
    function guessAircraft(tpl) {
        if (tpl && SAMPLE_LAYOUTS[tpl.aircraft]) return tpl.aircraft;
        const nm = String((tpl && tpl.name) || P.name || '');
        return /A330/i.test(nm) ? 'Airbus A330-300' : /ATR/i.test(nm) ? 'ATR72-600' : /Q400|DHC/i.test(nm) ? 'DHC-8 Q400' : 'Boeing 737-800';
    }
    function sampleData(aircraft) {
        const c = [], g = [], r = [];
        SAMPLE_LAYOUTS[aircraft].forEach(([cabin, cap]) => {
            const econ = cabin === ECON;
            c.push({ cabin, capacity: String(cap), ignoreLeg: false, overbook: String(econ ? Math.round(cap * 0.04) : 0), waitingList: '0', bookedSeats: '0' });
            g.push({ group: '1', name: econ ? 'Economy' : 'Business', offerPercent: '100.00%', offerNumber: String(cap), mode: '%', offer: String(cap), nestingType: 'No Nesting', transferSeats: '0', transferMinutes: '0', transferAvailable: true, cabinRef: cabin });
            // RBDs in nesting order; the top class takes whatever the others leave, so the total equals the group offer
            let plan;
            if (econ) {
                const b = Math.round(cap * 0.0667), rr = Math.round(cap * 0.0333);
                plan = { B: b, H: b, Y: cap - (3 * b + rr), M: b, R: rr };
                'UNVXTOIKES'.split('').forEach(l => { plan[l] = 0; });
            } else {
                const j = Math.ceil(cap / 2), cc = Math.floor(cap / 3);
                plan = { J: j, C: cc, D: cap - j - cc };
            }
            Object.keys(plan).forEach((letter, i) => {
                const o = plan[letter], bo = Math.floor(o * 0.1);
                r.push(normRBD({ cabin, group: '1', nestingLevel: String(i + 1), rbd: letter, mode: '#', offerInput: String(o), offerPercent: pctOf(o, cap),
                    backOfficeOffer: String(bo), ibeAgencyOffer: String(o - bo), authSeatsCol: String(o), availNoNestingCol: String(o) }));
            });
        });
        return { c, g, r };
    }

    /* ================= INIT ================= */
    function init() {
        let tplRec = null;
        // template details
        meta = { name: P.name || 'New Template', category: P.category || '', status: P.status === 'active' || !P.status ? 'active' : 'inactive' };
        // prefer the stored template record (it is the source of truth for name / category / status)
        if (P.id) {
            const t = tplRec = readList('offerTemplatesData').find(x => String(x.id) === String(P.id)) || null;
            if (t) meta = { name: t.name || meta.name, category: t.category || '', status: t.status === 'active' ? 'active' : 'inactive' };
        }
        metaSaved = P.id ? Object.assign({}, meta) : null;
        $('templateName').value = meta.name; $('templateCategory').value = meta.category;
        $('templateIdField').value = P.id || '—';
        if (!P.id) { ['templateName', 'templateCategory'].forEach(id => $(id).disabled = true); $('statusSeg').querySelectorAll('button').forEach(b => b.disabled = true); }

        // opened from a flight preview
        if (P.fromPreview) {
            $('pageTitle').textContent = 'Edit Offers';
            if (P.source !== 'flightSchedule') $('allEconomyBtn').hidden = false;
            const hl = id => { $('sidebarOfferTemplateLink').classList.remove('active'); $(id).classList.add('active'); };
            if (P.source === 'flightSchedule') hl('sidebarFlightSchedulesLink');
            if (P.source === 'editFlightList' || P.source === 'flightList') hl('sidebarFlightListsLink');
            $('flightInfoBar').hidden = false;
            $('fiFlight').textContent = P.flight || '—'; $('fiRoute').textContent = P.route || '—'; $('fiDates').textContent = P.dateRange || '—'; $('fiDays').textContent = P.opDays || '—';
        }
        if (P.source !== 'flightList') ui.gds = false;

        loadAll();
        // never configured before -> start from the sample set (kept once, so a later Reset really empties the template)
        if (P.id && ['cabins', 'groups', 'rbd', 'seeded'].every(k => localStorage.getItem(key(k)) === null)) {
            const d = sampleData(guessAircraft(tplRec));
            cabins = d.c; groups = d.g; rbds = d.r;
            if (persist()) { try { localStorage.setItem(key('seeded'), '1'); } catch (e) {} }
        }
        // an All Economy period that has already ended is rolled back automatically
        if (eco && !eco.snapshot) eco = null;
        const expired = eco && eco.end < today();
        selCabin = cabins[0]?.cabin || '';
        if (expired) { revokeEconomy(true, ` (ended ${eco.end})`); } else renderAll();
    }
    init();
    })();
    ;

    (function () {
        const PREFS_KEY = 'colorPreferences', POS_KEY = 'colorCustomizerTogglePos', DOCK_PX = 40;
        const $ = id => document.getElementById(id);
        const PRESETS = {
            navy:    ['Navy Blue (Default)', '#00275e', '#1A3C7A', '#00275e', '#1A3C7A', '#d32f2f', '#00275e'],
            teal:    ['Teal',         '#0d4d4d', '#0d6e6e', '#0d6e6e', '#0d9488', '#f59e0b', '#0d4d4d'],
            slate:   ['Dark Slate',   '#0f172a', '#1e293b', '#1e293b', '#334155', '#3b82f6', '#0f172a'],
            emerald: ['Emerald',      '#052e16', '#065f46', '#065f46', '#047857', '#f59e0b', '#052e16'],
            crimson: ['Crimson',      '#450a0a', '#7f1d1d', '#7f1d1d', '#991b1b', '#f59e0b', '#450a0a'],
            purple:  ['Purple',       '#2e1065', '#4c1d95', '#4c1d95', '#5b21b6', '#f59e0b', '#2e1065'],
            indigo:  ['Indigo',       '#1e1b4b', '#312e81', '#312e81', '#3730a3', '#f59e0b', '#1e1b4b'],
            orange:  ['Burnt Orange', '#431407', '#7c2d12', '#7c2d12', '#9a3412', '#3b82f6', '#431407'],
            rose:    ['Rose',         '#4c0519', '#9f1239', '#9f1239', '#be123c', '#f59e0b', '#4c0519']
        };
        const themeOf = ([, sidebar, headerHL, primary, primaryLight, hoverBorder, tableHeader]) => ({ sidebar, headerHL, primary, primaryLight, hoverBorder, tableHeader, daySelected: primary });
        const DEFAULTS = { ...themeOf(PRESETS.navy), daySelected: '#00275e', success: '#10b981', warning: '#f59e0b', danger: '#ef4444', bgBody: '#f4f7fa', thCabins: '#e2eaf5', thGroups: '#e0eeeb', thRbd: '#e8e5f2' };
        const SECTIONS = {
            'Sidebar':        [['sidebar', 'Sidebar Background', '--sidebar-bg'], ['headerHL', 'Header Highlight', '--header-highlight-bg'], ['hoverBorder', 'Hover Border', '--hover-border']],
            'Primary Brand':  [['primary', 'Primary Color', '--primary'], ['primaryLight', 'Primary Light', '--primary-light'], ['tableHeader', 'Table Header Text', '--table-head-color']],
            'Status Colors':  [['success', 'Success', '--success'], ['warning', 'Warning', '--warning'], ['danger', 'Danger', '--danger']],
            'Page & Content': [['bgBody', 'Page Background', '--bg-body'], ['daySelected', 'Day Box Selected', '--day-box-selected']],
            'Table Headers':  [['thCabins', 'Cabins Table', '--th-cabins'], ['thGroups', 'Groups Table', '--th-groups'], ['thRbd', 'RBD Table', '--th-rbd']]
        };
        const FIELDS = Object.values(SECTIONS).flat();
        $('customizerBody').innerHTML =
            `<div class="customizer-section"><div class="customizer-section-title">Theme Presets</div><div class="preset-swatches">` +
            Object.entries(PRESETS).map(([k, p]) => `<div class="preset-swatch${k === 'navy' ? ' active' : ''}" data-preset="${k}" style="background:${p[1]}" title="${p[0]}"></div>`).join('') + `</div></div>` +
            Object.entries(SECTIONS).map(([title, rows]) => `<div class="customizer-section"><div class="customizer-section-title">${title.replace('&', '&amp;')}</div>` +
                rows.map(([key, label]) => `<div class="color-row"><label>${label}</label><input type="color" id="cc-${key}" value="${DEFAULTS[key]}"></div>`).join('') + `</div>`).join('');
        function applyPrefs(p) {
            const root = document.documentElement.style;
            FIELDS.forEach(([key, , cssVar]) => { if (p[key] && cssVar) root.setProperty(cssVar, p[key]); });
        }
        const syncInputs = p => FIELDS.forEach(([key]) => { if (p[key]) $('cc-' + key).value = p[key]; });
        const readInputs = () => Object.fromEntries(FIELDS.map(([key]) => [key, $('cc-' + key).value]));
        const setActiveSwatch = name => document.querySelectorAll('.preset-swatch').forEach(s => s.classList.toggle('active', s.dataset.preset === name));
        try { const saved = JSON.parse(localStorage.getItem(PREFS_KEY)); if (saved) { applyPrefs(saved); syncInputs(saved); } } catch (e) {}
        const panel = $('customizerPanel');
        $('customizerToggleBtn').addEventListener('click', () => panel.classList.toggle('open'));
        $('customizerClose').addEventListener('click', () => panel.classList.remove('open'));
        document.querySelectorAll('.preset-swatch').forEach(sw => sw.addEventListener('click', () => { setActiveSwatch(sw.dataset.preset); const t = themeOf(PRESETS[sw.dataset.preset]); applyPrefs(t); syncInputs(t); }));
        document.querySelectorAll('.customizer-body input[type="color"]').forEach(inp => inp.addEventListener('input', () => applyPrefs(readInputs())));
        $('customizerApply').addEventListener('click', () => { const prefs = readInputs(); applyPrefs(prefs); localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); panel.classList.remove('open'); });
        $('customizerReset').addEventListener('click', () => { localStorage.removeItem(PREFS_KEY); applyPrefs(DEFAULTS); syncInputs(DEFAULTS); setActiveSwatch('navy'); });

        const btn = $('customizerToggleBtn');
        let dragging = false, moved = false, startX, startY, startLeft, startTop;
        const clamp = (v, max) => Math.max(0, Math.min(Number.isFinite(v) ? v : 0, Math.max(0, max)));
        const modeFor = (left, width) => left <= DOCK_PX ? 'left' : (innerWidth - (left + width) <= DOCK_PX ? 'right' : 'floating');
        const showMode = mode => { btn.classList.toggle('docked-left', mode === 'left'); btn.classList.toggle('floating', mode === 'floating'); };
        function applyPosition(pos) {
            showMode(pos.mode); btn.style.transform = 'none';
            btn.style.top = clamp(pos.top, innerHeight - btn.offsetHeight) + 'px';
            btn.style.left = pos.mode === 'left' ? '0px' : pos.mode === 'right' ? 'auto' : clamp(pos.left, innerWidth - btn.offsetWidth) + 'px';
            btn.style.right = pos.mode === 'right' ? '0px' : 'auto';
        }
        try {
            const pos = JSON.parse(localStorage.getItem(POS_KEY));
            if (pos) { const valid = ['left', 'right', 'floating'].includes(pos.mode) && Number.isFinite(pos.top) && (pos.mode !== 'floating' || Number.isFinite(pos.left)); valid ? applyPosition(pos) : localStorage.removeItem(POS_KEY); }
        } catch (e) { try { localStorage.removeItem(POS_KEY); } catch (e2) {} }
        btn.addEventListener('mousedown', e => {
            const r = btn.getBoundingClientRect(); dragging = true; moved = false; startX = e.clientX; startY = e.clientY; startLeft = r.left; startTop = r.top;
            Object.assign(btn.style, { left: r.left + 'px', right: 'auto', top: r.top + 'px', transform: 'none', transition: 'none', cursor: 'grabbing' });
            document.body.style.userSelect = 'none'; e.preventDefault();
        });
        document.addEventListener('mousemove', e => {
            if (!dragging) return;
            const dx = e.clientX - startX, dy = e.clientY - startY; if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
            const left = clamp(startLeft + dx, innerWidth - btn.offsetWidth);
            btn.style.left = left + 'px'; btn.style.top = clamp(startTop + dy, innerHeight - btn.offsetHeight) + 'px'; showMode(modeFor(left, btn.offsetWidth));
        });
        document.addEventListener('mouseup', () => {
            if (!dragging) return; dragging = false; Object.assign(btn.style, { transition: '', cursor: 'grab' }); document.body.style.userSelect = '';
            if (!moved) return;
            const r = btn.getBoundingClientRect(), mode = modeFor(r.left, r.width), pos = mode === 'floating' ? { mode, top: r.top, left: r.left } : { mode, top: r.top };
            applyPosition(pos); try { localStorage.setItem(POS_KEY, JSON.stringify(pos)); } catch (e) {}
        });
        btn.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopImmediatePropagation(); moved = false; } }, true);
    })();
}
