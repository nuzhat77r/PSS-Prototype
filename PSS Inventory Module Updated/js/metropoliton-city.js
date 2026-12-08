document.addEventListener('DOMContentLoaded', function() {
            // ---------- SIDEBAR, TOPBAR etc ----------
            const sidebar = document.getElementById('sidebar');
            const sidebarToggle = document.getElementById('sidebarToggle');
            const adminButton = document.getElementById('adminButton');
            
            // ── Ancillary text click → navigate ──
            document.getElementById('ancillaryTextLink').addEventListener('click', function(e) {
                e.stopPropagation();
                document.querySelectorAll('.feature-link, .submenu-item').forEach(el => el.classList.remove('active'));
                this.closest('.submenu-trigger').classList.add('active');
            });

            // ── Toggle icon → expand / collapse submenu ──
            document.getElementById('expandIconBtn').addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                const trigger = document.getElementById('ancillaryTrigger');
                const items   = document.getElementById('ancillarySubmenuItems');
                const expanded = trigger.getAttribute('aria-expanded') === 'true';
                trigger.setAttribute('aria-expanded', !expanded);
                items.classList.toggle('expanded', !expanded);
            });

            // ── Submenu item navigation ──
            document.getElementById('ancillarySubmenuItems').addEventListener('click', function(e) {
                const item = e.target.closest('.submenu-item');
                if (!item) return;
                e.preventDefault();
                e.stopPropagation();
                document.querySelectorAll('.feature-link, .submenu-item').forEach(el => el.classList.remove('active'));
                item.classList.add('active');
                window.location.href = item.getAttribute('href');
            });

            // ── Sidebar collapse ──
            sidebarToggle.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                const collapsed = sidebar.classList.toggle('collapsed');
                const icon = this.querySelector('i');
                icon.classList.toggle('fa-chevron-left', !collapsed);
                icon.classList.toggle('fa-chevron-right', collapsed);
                localStorage.setItem('sidebarCollapsed', collapsed);
            });

            // Restore saved state
            if (localStorage.getItem('sidebarCollapsed') === 'true') {
                sidebar.classList.add('collapsed');
                sidebarToggle.querySelector('i').classList.replace('fa-chevron-left', 'fa-chevron-right');
            }

            // ── Admin navigation ──
            adminButton.addEventListener('click', function() {
                window.location.href = '../PSS Admin Module/homepage.html';
            });

            // ── Module button active state ──
            document.querySelector('.module-buttons').addEventListener('click', function(e) {
                const btn = e.target.closest('.module-btn');
                if (!btn) return;
                document.querySelectorAll('.module-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });

            // ---------- FULL METRO DATABASE (all continents) ----------
            const metroDatabase = [
                { code: 'LON', name: 'London', region: 'United Kingdom', continent: 'Europe', airports: ['LHR', 'LGW', 'STN', 'LTN', 'LCY', 'SEN'] },
                { code: 'NYC', name: 'New York', region: 'USA', continent: 'Americas', airports: ['JFK', 'LGA', 'EWR', 'SWF'] },
                { code: 'PAR', name: 'Paris', region: 'France', continent: 'Europe', airports: ['CDG', 'ORY', 'BVA'] },
                { code: 'TYO', name: 'Tokyo', region: 'Japan', continent: 'Asia', airports: ['NRT', 'HND', 'OKO'] },
                { code: 'ROM', name: 'Rome', region: 'Italy', continent: 'Europe', airports: ['FCO', 'CIA'] },
                { code: 'CHI', name: 'Chicago', region: 'USA', continent: 'Americas', airports: ['ORD', 'MDW', 'RFD'] },
                { code: 'MIL', name: 'Milan', region: 'Italy', continent: 'Europe', airports: ['MXP', 'LIN', 'BGY'] },
                { code: 'WAS', name: 'Washington D.C.', region: 'USA', continent: 'Americas', airports: ['IAD', 'DCA', 'BWI'] },
                { code: 'BER', name: 'Berlin', region: 'Germany', continent: 'Europe', airports: ['BER', 'SXF'] },
                { code: 'MOW', name: 'Moscow', region: 'Russia', continent: 'Europe', airports: ['SVO', 'DME', 'VKO'] },
                { code: 'MAD', name: 'Madrid', region: 'Spain', continent: 'Europe', airports: ['MAD'] },
                { code: 'BCN', name: 'Barcelona', region: 'Spain', continent: 'Europe', airports: ['BCN'] },
                { code: 'FRA', name: 'Frankfurt', region: 'Germany', continent: 'Europe', airports: ['FRA', 'HHN'] },
                { code: 'AMS', name: 'Amsterdam', region: 'Netherlands', continent: 'Europe', airports: ['AMS'] },
                { code: 'DXB', name: 'Dubai', region: 'UAE', continent: 'Asia', airports: ['DXB', 'DWC'] },
                { code: 'SYD', name: 'Sydney', region: 'Australia', continent: 'Oceania', airports: ['SYD'] },
                { code: 'MEX', name: 'Mexico City', region: 'Mexico', continent: 'Americas', airports: ['MEX'] },
                { code: 'BOM', name: 'Mumbai', region: 'India', continent: 'Asia', airports: ['BOM'] },
                { code: 'PEK', name: 'Beijing', region: 'China', continent: 'Asia', airports: ['PEK', 'PKX'] },
                { code: 'SAO', name: 'Sao Paulo', region: 'Brazil', continent: 'Americas', airports: ['GRU', 'CGH'] },
                { code: 'JNB', name: 'Johannesburg', region: 'South Africa', continent: 'Africa', airports: ['JNB'] },
                { code: 'IST', name: 'Istanbul', region: 'Turkey', continent: 'Asia', airports: ['IST', 'SAW'] },
                { code: 'CAI', name: 'Cairo', region: 'Egypt', continent: 'Africa', airports: ['CAI'] },
                { code: 'CPT', name: 'Cape Town', region: 'South Africa', continent: 'Africa', airports: ['CPT'] },
                { code: 'MEL', name: 'Melbourne', region: 'Australia', continent: 'Oceania', airports: ['MEL'] }
            ];

            // Master data (all cities)
            let masterCities = metroDatabase.map(c => ({ ...c }));

            // Filtered data (based on search & continent)
            let filteredCities = [...masterCities];

            // Pagination variables
            let currentPage = 1;
            let rowsPerPage = 15;

            // Active continent filter
            let activeContinent = 'All';

            // Populate dropdown
            const metroSelect = document.getElementById('metroCodeSelect');
            metroDatabase.forEach(city => {
                const option = document.createElement('option');
                option.value = city.code;
                option.textContent = `${city.code} - ${city.name}`;
                metroSelect.appendChild(option);
            });

            const airportContainer = document.getElementById('airportCheckboxGroup');

            function updateModalFromCode(selectedCode) {
                const city = metroDatabase.find(c => c.code === selectedCode);
                if (city) {
                    document.getElementById('metroName').value = city.name;
                    document.getElementById('metroRegion').value = city.region;
                    document.getElementById('metroContinent').value = city.continent;
                    let checkboxesHtml = '';
                    city.airports.forEach(ap => {
                        checkboxesHtml += `<div class="form-check airport-check-item">
                            <input class="form-check-input" type="checkbox" value="${ap}" id="airport_${ap}" checked>
                            <label class="form-check-label" for="airport_${ap}">${ap}</label>
                        </div>`;
                    });
                    airportContainer.innerHTML = checkboxesHtml;
                } else {
                    document.getElementById('metroName').value = '';
                    document.getElementById('metroRegion').value = '';
                    document.getElementById('metroContinent').value = '';
                    airportContainer.innerHTML = '<div class="text-muted">Select a metro code to see available airports</div>';
                }
            }

            metroSelect.addEventListener('change', function() {
                updateModalFromCode(this.value);
            });

            document.getElementById('newMetroModal').addEventListener('show.bs.modal', function() {
                if (document.getElementById('editIndex').value === '-1') {
                    metroSelect.value = '';
                    document.getElementById('metroName').value = '';
                    document.getElementById('metroRegion').value = '';
                    document.getElementById('metroContinent').value = '';
                    airportContainer.innerHTML = '<div class="text-muted">Select a metro code to see available airports</div>';
                }
            });

            // ---------- Search and Filter Functions ----------
            function applyFilters() {
                const searchTerm = document.getElementById('metroSearchInput').value.toLowerCase().trim();
                
                // Start with master list
                let results = masterCities;
                
                // Apply continent filter
                if (activeContinent !== 'All') {
                    results = results.filter(c => c.continent === activeContinent);
                }
                
                // Apply search filter (Metro Code, City Name, Country/Region)
                if (searchTerm !== '') {
                    results = results.filter(c => 
                        c.code.toLowerCase().includes(searchTerm) ||
                        c.name.toLowerCase().includes(searchTerm) ||
                        c.region.toLowerCase().includes(searchTerm)
                    );
                }
                
                filteredCities = results;
                currentPage = 1; // Reset to first page
                renderTable();
            }

            // Continent filter click handlers
            const filterBadges = document.querySelectorAll('.filter-badge');
            filterBadges.forEach(badge => {
                badge.addEventListener('click', function() {
                    filterBadges.forEach(b => b.classList.remove('active'));
                    this.classList.add('active');
                    activeContinent = this.getAttribute('data-continent');
                    applyFilters();
                });
            });

            // Search input handler
            document.getElementById('metroSearchInput').addEventListener('input', function() {
                applyFilters();
            });

            // ---------- Table Rendering ----------
            function renderTable() {
                const start = (currentPage - 1) * rowsPerPage;
                const end = start + rowsPerPage;
                const paginatedItems = filteredCities.slice(start, end);

                let html = '';
                paginatedItems.forEach((city, idx) => {
                    const airportTags = city.airports.map(ap => 
                        `<span class="airport-tag">${ap} <i class="fa-regular fa-circle-xmark" title="remove"></i></span>`
                    ).join(' ') + ` <a href="#" class="add-airport-link"><i class="fa-solid fa-plus"></i> add</a>`;
                    
                    // Global index in filteredCities (used for edit/delete/duplicate)
                    const globalIndex = masterCities.findIndex(c => c.code === city.code && c.name === city.name && c.region === city.region);
                    
                    html += `<tr data-index="${globalIndex}" data-city-code="${city.code}">
                        <td>${city.name}</td>
                        <td>${city.region}</td>
                        <td><span class="metro-code-badge">${city.code}</span></td>
                        <td>${airportTags}</td>
                        <td class="action-icons">
                            <span class="action-icon-btn edit" title="edit"><i class="fa-regular fa-pen-to-square"></i></span>
                            <span class="action-icon-btn delete" title="delete"><i class="fa-regular fa-trash-can"></i></span>
                            <span class="action-icon-btn duplicate" title="duplicate"><i class="fa-regular fa-copy"></i></span>
                        </td>
                    </tr>`;
                });
                document.getElementById('metroTableBody').innerHTML = html;
                
                attachRowEvents();
                renderPaginationWithNumbers();
            }

            function attachRowEvents() {
                document.querySelectorAll('.action-icon-btn.edit').forEach(btn => {
                    btn.addEventListener('click', function(e) {
                        const row = this.closest('tr');
                        const index = row.getAttribute('data-index');
                        if (index !== null) editMetro(parseInt(index));
                    });
                });

                document.querySelectorAll('.action-icon-btn.delete').forEach(btn => {
                    btn.addEventListener('click', function(e) {
                        const row = this.closest('tr');
                        const index = row.getAttribute('data-index');
                        if (index !== null) deleteMetro(parseInt(index));
                    });
                });

                document.querySelectorAll('.action-icon-btn.duplicate').forEach(btn => {
                    btn.addEventListener('click', function(e) {
                        const row = this.closest('tr');
                        const index = row.getAttribute('data-index');
                        if (index !== null) duplicateMetro(parseInt(index));
                    });
                });

                document.querySelectorAll('.airport-tag i.fa-circle-xmark').forEach(icon => {
                    icon.addEventListener('click', function(e) {
                        e.stopPropagation();
                        const tag = this.closest('.airport-tag');
                        if (tag) tag.remove();
                    });
                });
                document.querySelectorAll('.add-airport-link').forEach(link => {
                    link.addEventListener('click', function(e) {
                        e.preventDefault();
                        alert('Demo: opens airport selection');
                    });
                });
            }

            window.editMetro = function(index) {
                const city = masterCities[index];
                if (!city) return;
                
                document.getElementById('editIndex').value = index;
                metroSelect.value = city.code;
                updateModalFromCode(city.code);
                document.getElementById('modalTitle').innerHTML = '<i class="fa-regular fa-pen-to-square me-2"></i> Edit Metropolitan City';
                const modal = new bootstrap.Modal(document.getElementById('newMetroModal'));
                modal.show();
            };

            window.deleteMetro = function(index) {
                Swal.fire({
                    title: 'Are you sure?',
                    text: "You won't be able to revert this!",
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: '#d33',
                    cancelButtonColor: '#3085d6',
                    confirmButtonText: 'Yes, delete it!'
                }).then((result) => {
                    if (result.isConfirmed) {
                        masterCities.splice(index, 1);
                        // Re-apply filters to update filteredCities
                        applyFilters();
                        Swal.fire('Deleted!', 'Metro city has been deleted.', 'success');
                    }
                });
            };

            window.duplicateMetro = function(index) {
                Swal.fire({
                    title: 'Duplicate City?',
                    text: "Create a copy of this metropolitan city?",
                    icon: 'question',
                    showCancelButton: true,
                    confirmButtonColor: '#2d7a4b',
                    cancelButtonColor: '#3085d6',
                    confirmButtonText: 'Yes, duplicate it!'
                }).then((result) => {
                    if (result.isConfirmed) {
                        const original = masterCities[index];
                        const duplicate = { 
                            ...original, 
                            code: original.code + ' copy',
                            name: original.name + ' (Copy)'
                        };
                        masterCities.splice(index + 1, 0, duplicate);
                        // Re-apply filters to update filteredCities
                        applyFilters();
                        Swal.fire('Duplicated!', 'A copy has been created.', 'success');
                    }
                });
            };

            document.getElementById('saveMetroBtn').addEventListener('click', function() {
                const selectedCode = metroSelect.value;
                const editIndex = parseInt(document.getElementById('editIndex').value);
                
                if (!selectedCode) {
                    alert('Please select a Metro Code.');
                    return;
                }
                
                const cityData = metroDatabase.find(c => c.code === selectedCode);
                if (!cityData) return;
                
                const checkedAirports = [];
                document.querySelectorAll('#airportCheckboxGroup input[type=checkbox]:checked').forEach(cb => {
                    checkedAirports.push(cb.value);
                });
                
                if (checkedAirports.length === 0) {
                    alert('Select at least one airport.');
                    return;
                }
                
                const newCity = {
                    code: selectedCode,
                    name: cityData.name,
                    region: cityData.region,
                    continent: cityData.continent,
                    airports: checkedAirports
                };
                
                if (editIndex >= 0 && editIndex < masterCities.length) {
                    masterCities[editIndex] = newCity;
                } else {
                    masterCities.push(newCity);
                }
                
                // Re-apply filters to update filteredCities
                applyFilters();
                
                metroSelect.value = '';
                document.getElementById('metroName').value = '';
                document.getElementById('metroRegion').value = '';
                document.getElementById('metroContinent').value = '';
                airportContainer.innerHTML = '<div class="text-muted">Select a metro code to see available airports</div>';
                document.getElementById('editIndex').value = '-1';
                document.getElementById('modalTitle').innerHTML = '<i class="fa-solid fa-city me-2"></i> Create Metropolitan City';
                
                const modal = bootstrap.Modal.getInstance(document.getElementById('newMetroModal'));
                modal.hide();
            });

            function renderPaginationWithNumbers() {
                const totalPages = Math.ceil(filteredCities.length / rowsPerPage);
                const startItem = (currentPage - 1) * rowsPerPage + 1;
                const endItem = Math.min(currentPage * rowsPerPage, filteredCities.length);
                const infoEl = document.getElementById('paginationInfo');
                infoEl.textContent = filteredCities.length > 0 ? `Showing ${startItem}–${endItem} of ${filteredCities.length}` : 'No entries';

                let paginationHtml = '';
                // First
                paginationHtml += `<div class="page-item"><span class="page-link" data-page="first" title="First"><i class="fa-solid fa-angles-left"></i></span></div>`;
                // Prev
                paginationHtml += `<div class="page-item"><span class="page-link" data-page="prev" title="Previous"><i class="fa-solid fa-chevron-left"></i></span></div>`;
                
                // Page numbers (show up to 5 around current)
                if (totalPages > 0) {
                    let startPage = Math.max(1, currentPage - 2);
                    let endPage = Math.min(totalPages, currentPage + 2);
                    if (currentPage <= 3) endPage = Math.min(5, totalPages);
                    if (currentPage > totalPages - 3) startPage = Math.max(1, totalPages - 4);
                    
                    for (let i = startPage; i <= endPage; i++) {
                        paginationHtml += `<div class="page-item"><span class="page-link ${i === currentPage ? 'active' : ''}" data-page="${i}">${i}</span></div>`;
                    }
                }
                
                // Next
                paginationHtml += `<div class="page-item"><span class="page-link" data-page="next" title="Next"><i class="fa-solid fa-chevron-right"></i></span></div>`;
                // Last
                paginationHtml += `<div class="page-item"><span class="page-link" data-page="last" title="Last"><i class="fa-solid fa-angles-right"></i></span></div>`;
                
                document.getElementById('paginationControls').innerHTML = paginationHtml;
                
                document.querySelectorAll('.pagination-metro .page-link').forEach(link => {
                    link.addEventListener('click', function(e) {
                        const page = this.getAttribute('data-page');
                        if (page === 'first') currentPage = 1;
                        else if (page === 'last') currentPage = totalPages;
                        else if (page === 'prev') currentPage = Math.max(1, currentPage - 1);
                        else if (page === 'next') currentPage = Math.min(totalPages, currentPage + 1);
                        else currentPage = parseInt(page);
                        
                        renderTable();
                    });
                });
            }

            // ---------- ACTIVITY LOG MODAL (al-* timeline design) ----------
            const activityLogBtn = document.getElementById('activityLogBtn');

            // Stored logs + filter/search state
            let metroActivityLogs = [];
            let metroAlActiveFilter = 'all';
            let metroAlSearchQuery = '';
            let metroAlControlsWired = false;

            function generateActivityLogs() {
                const actions = ['created', 'updated', 'deleted', 'duplicated'];
                const users = ['john.doe@example.com', 'admin@usbangla.com', 'ops.manager', 'system'];
                const cities = masterCities.slice(0, 15).map(c => c.name);
                const logs = [];
                for (let i = 0; i < 20; i++) {
                    const randomCity = cities[Math.floor(Math.random() * cities.length)] || 'London';
                    const randomAction = actions[Math.floor(Math.random() * actions.length)];
                    const randomUser = users[Math.floor(Math.random() * users.length)];
                    const date = new Date(Date.now() - Math.floor(Math.random() * 30) * 86400000);
                    const timeStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
                    const icon = randomAction === 'created' ? 'fa-plus-circle' : (randomAction === 'updated' ? 'fa-pen-to-square' : (randomAction === 'deleted' ? 'fa-trash-can' : 'fa-copy'));
                    logs.push({ action: randomAction, city: randomCity, user: randomUser, time: timeStr, icon });
                }
                return logs.sort((a,b) => new Date(b.time) - new Date(a.time));
            }

            // Map Metropolitan City action -> visual category
            function metroAlGetCategory(action) {
                switch ((action || '').toLowerCase()) {
                    case 'created':    return 'added';
                    case 'duplicated': return 'added';
                    case 'updated':    return 'edited';
                    case 'deleted':    return 'deleted';
                    default:           return 'edited';
                }
            }
            const metroAlIcons  = { added:'fa-plus-circle', edited:'fa-pen', deleted:'fa-trash', export:'fa-download' };

            function metroAlUpdateStats() {
                const counts = { added:0, edited:0, deleted:0, export:0 };
                metroActivityLogs.forEach(log => { const c = metroAlGetCategory(log.action); if (counts[c] !== undefined) counts[c]++; });
                const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
                setTxt('metroAlStatAdded',   counts.added);
                setTxt('metroAlStatEdited',  counts.edited);
                setTxt('metroAlStatDeleted', counts.deleted);
                setTxt('metroAlStatExport',  counts.export); // no export action -> stays 0
            }

            function metroAlRenderTimeline() {
                const timeline  = document.getElementById('metroAlTimeline');
                const countText = document.getElementById('metroAlCount');
                if (!timeline) return;

                const q = metroAlSearchQuery.toLowerCase();
                const filtered = metroActivityLogs.filter(log => {
                    const cat = metroAlGetCategory(log.action);
                    const matchFilter = metroAlActiveFilter === 'all' || cat === metroAlActiveFilter;
                    const matchSearch = !q
                        || (log.city   && log.city.toLowerCase().includes(q))
                        || (log.user   && log.user.toLowerCase().includes(q))
                        || (log.action && log.action.toLowerCase().includes(q))
                        || (log.time   && log.time.toLowerCase().includes(q));
                    return matchFilter && matchSearch;
                }).slice(0, 10); // show only the 10 most recent matching logs (>= 8)

                if (countText) countText.textContent = `${filtered.length} entr${filtered.length === 1 ? 'y' : 'ies'}`;

                if (filtered.length === 0) {
                    timeline.innerHTML = `<div class="al-empty"><i class="fas fa-inbox"></i><p>No log entries found</p></div>`;
                    return;
                }

                timeline.innerHTML = filtered.map((log, i) => {
                    const cat   = metroAlGetCategory(log.action);
                    const icon  = metroAlIcons[cat] || 'fa-circle';
                    const label = (log.action || '').toUpperCase() || cat.toUpperCase();
                    return `
                    <div class="al-entry" style="animation-delay:${i * 0.04}s">
                        <div class="al-entry-icon ${cat}"><i class="fas ${icon}"></i></div>
                        <div class="al-entry-body">
                            <div class="al-entry-top">
                                <span class="al-badge ${cat}">${label}</span>
                                <span style="font-size:13px;font-weight:600;color:#1e293b;">${log.city || ''}</span>
                            </div>
                            <div class="al-entry-detail">${log.city || ''} was ${log.action || ''} by <strong>${log.user || ''}</strong></div>
                            <div class="al-entry-meta">
                                <span class="al-meta-item"><i class="fas fa-user"></i>${log.user || ''}</span>
                                <span class="al-meta-item"><i class="fas fa-clock"></i>${log.time || ''}</span>
                            </div>
                        </div>
                    </div>`;
                }).join('');
            }

            function metroAlExportCsv() {
                const esc = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
                let csv = 'Time,Action,City,User\n';
                metroActivityLogs.forEach(log => {
                    csv += [esc(log.time), esc(log.action), esc(log.city), esc(log.user)].join(',') + '\n';
                });
                const blob = new Blob([csv], { type: 'text/csv' });
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.setAttribute('hidden', '');
                a.setAttribute('href', url);
                a.setAttribute('download', 'metropolitan-city-activity-logs.csv');
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                window.URL.revokeObjectURL(url);
            }

            // Generate fresh logs, wire controls once, reset state, then render
            function renderActivityLogs() {
                metroActivityLogs = generateActivityLogs();
                metroAlActiveFilter = 'all';
                metroAlSearchQuery  = '';

                const modal = document.getElementById('activityLogModal');
                if (!modal) return;

                // Reset filter tabs visual state
                modal.querySelectorAll('.al-filter-tab').forEach(b => {
                    b.className = 'al-filter-tab';
                    if (b.dataset.filter === 'all') b.classList.add('f-all');
                });

                const search = document.getElementById('metroAlSearch');
                if (search) search.value = '';

                if (!metroAlControlsWired) {
                    if (search) {
                        search.oninput = () => { metroAlSearchQuery = search.value; metroAlRenderTimeline(); };
                    }
                    modal.querySelectorAll('.al-filter-tab').forEach(btn => {
                        btn.onclick = () => {
                            metroAlActiveFilter = btn.dataset.filter;
                            modal.querySelectorAll('.al-filter-tab').forEach(b => b.className = 'al-filter-tab');
                            const cls = metroAlActiveFilter === 'all'     ? 'f-all'
                                      : metroAlActiveFilter === 'added'    ? 'f-added'
                                      : metroAlActiveFilter === 'edited'   ? 'f-edited'
                                      : metroAlActiveFilter === 'deleted'  ? 'f-deleted' : 'f-all';
                            btn.classList.add(cls);
                            metroAlRenderTimeline();
                        };
                    });
                    const expBtn = document.getElementById('metroAlExport');
                    if (expBtn) expBtn.onclick = metroAlExportCsv;
                    metroAlControlsWired = true;
                }

                metroAlUpdateStats();
                metroAlRenderTimeline();
            }

            activityLogBtn.addEventListener('click', function() {
                renderActivityLogs();
                const activityModal = new bootstrap.Modal(document.getElementById('activityLogModal'));
                activityModal.show();
            });

            // Initial render
            applyFilters(); // This will render the table with all data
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
