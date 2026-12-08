(function() {
            // ----- PERSISTENT DATA STORAGE -----
            const STORAGE_KEY = 'aircraftConfigData';
            const LOGS_KEY = 'aircraftActivityLogs';
            const DATA_VERSION = 'v9'; // bump this whenever defaultAircraftData changes
            const VERSION_KEY = 'aircraftConfigVersion';

            // Default aircraft data
            const defaultAircraftData = [
                { id: 1, type: "ATR 72-600", code: "AT7", registration: "S2-AGE", airline: "BS", seats: 70, jumpSeats: 1, status: "available" },
                { id: 2, type: "Boeing 737-800", code: "738", registration: "S2-AGF", airline: "BS", seats: 189, jumpSeats: 2, status: "available" },
                { id: 3, type: "Boeing 737 MAX 8", code: "7M8", registration: "S2-AGG", airline: "BS", seats: 200, jumpSeats: 3, status: "available" },
                { id: 4, type: "DHC8-Q400", code: "DH4", registration: "S2-AGH", airline: "BS", seats: 78, jumpSeats: 1, status: "unavailable" },
                { id: 5, type: "Airbus A330-300", code: "333", registration: "S2-AGI", airline: "BS", seats: 436, jumpSeats: 4, status: "available" },
                { id: 6, type: "Airbus A310-200 Passenger", code: "310", registration: "S2-AGJ", airline: "BS", seats: 240, jumpSeats: 3, status: "outoforder" },
                { id: 7, type: "Boeing 777-300ER", code: "773", registration: "S2-AGK", airline: "BS", seats: 396, jumpSeats: 5, status: "unavailable" },
                { id: 8, type: "ATR 72-600", code: "AT7", registration: "S2-AGL", airline: "BS", seats: 70, jumpSeats: 1, status: "available" },
                { id: 9, type: "Boeing 787-9 Dreamliner", code: "789", registration: "S2-AGM", airline: "BS", seats: 296, jumpSeats: 6, status: "outoforder" },
                { id: 10, type: "Boeing 737-800", code: "738", registration: "S2-AGN", airline: "BS", seats: 189, jumpSeats: 2, status: "available" },
                { id: 11, type: "ATR 72-600", code: "AT7", registration: "S2-AGO", airline: "BS", seats: 70, jumpSeats: 1, status: "available" },
                { id: 12, type: "Boeing 737 MAX 8", code: "7M8", registration: "S2-AGP", airline: "BS", seats: 200, jumpSeats: 3, status: "available" },
                { id: 13, type: "ATR 72-600", code: "AT7", registration: "S2-AGQ", airline: "BS", seats: 70, jumpSeats: 1, status: "available" },
                { id: 14, type: "DHC8-Q400", code: "DH4", registration: "S2-AGR", airline: "BS", seats: 78, jumpSeats: 1, status: "unavailable" },
                { id: 15, type: "Airbus A330-300", code: "333", registration: "S2-AGS", airline: "BS", seats: 436, jumpSeats: 4, status: "available" },
                { id: 16, type: "Boeing 737-800", code: "738", registration: "S2-AGT", airline: "BS", seats: 189, jumpSeats: 2, status: "available" },
                { id: 17, type: "Airbus A310-200 Passenger", code: "310", registration: "S2-AGU", airline: "BS", seats: 240, jumpSeats: 3, status: "unavailable" },
                { id: 18, type: "Boeing 777-300ER", code: "773", registration: "S2-AGV", airline: "BS", seats: 396, jumpSeats: 5, status: "outoforder" },
                { id: 19, type: "Airbus A330-300", code: "333", registration: "S2-AGW", airline: "BS", seats: 436, jumpSeats: 4, status: "available" },
                { id: 20, type: "Boeing 737 MAX 8", code: "7M8", registration: "S2-AGX", airline: "BS", seats: 200, jumpSeats: 3, status: "available" }
            ];

            // Default activity logs
            const defaultLogs = [
                { timestamp: "2026-06-15 10:12:05", action: "create", aircraft: "ATR 72-600",                registration: "S2-AGE", user: "Admin User", details: "Added new turboprop aircraft to fleet" },
                { timestamp: "2026-06-15 10:15:30", action: "create", aircraft: "Boeing 737-800",            registration: "S2-AGF", user: "Admin User", details: "Added new narrow-body aircraft" },
                { timestamp: "2026-06-14 09:40:18", action: "create", aircraft: "Boeing 737 MAX 8",          registration: "S2-AGG", user: "Admin User", details: "Added fuel-efficient MAX variant" },
                { timestamp: "2026-06-14 09:55:44", action: "create", aircraft: "DHC8-Q400",                 registration: "S2-AGH", user: "Admin User", details: "Added regional turboprop aircraft" },
                { timestamp: "2026-06-13 11:22:09", action: "create", aircraft: "Airbus A330-300",           registration: "S2-AGI", user: "Admin User", details: "Added wide-body long-haul aircraft" },
                { timestamp: "2026-06-13 11:38:55", action: "create", aircraft: "Airbus A310-200 Passenger", registration: "S2-AGJ", user: "Admin User", details: "Added medium-haul wide-body aircraft" },
                { timestamp: "2026-06-12 14:05:22", action: "update", aircraft: "Boeing 777-300ER",          registration: "S2-AGK", user: "Admin User", details: "Updated total seat configuration" },
                { timestamp: "2026-06-12 14:30:47", action: "update", aircraft: "Airbus A320-200",           registration: "S2-AGL", user: "Admin User", details: "Status changed to Not available" },
                { timestamp: "2026-06-11 08:50:13", action: "create", aircraft: "Boeing 787-9 Dreamliner",   registration: "S2-AGM", user: "Admin User", details: "Added Dreamliner to long-haul fleet" },
                { timestamp: "2026-06-11 09:10:36", action: "update", aircraft: "Airbus A350-900",           registration: "S2-AGN", user: "Admin User", details: "Updated jump seat count" },
                { timestamp: "2026-06-10 15:45:02", action: "update", aircraft: "ATR 72-600",                registration: "S2-AGO", user: "Admin User", details: "Status changed to Not available" },
                { timestamp: "2026-06-10 16:00:19", action: "create", aircraft: "Airbus A321neo",            registration: "S2-AGP", user: "Admin User", details: "Added new-engine option variant" },
                { timestamp: "2026-06-09 13:25:58", action: "delete", aircraft: "Boeing 747-8i",             registration: "S2-AGQ", user: "Admin User", details: "Retired jumbo jet from service" },
                { timestamp: "2026-06-09 13:50:41", action: "create", aircraft: "DHC8-Q400",                 registration: "S2-AGR", user: "Admin User", details: "Added second Q400 to regional fleet" },
                { timestamp: "2026-06-08 10:05:33", action: "create", aircraft: "Airbus A380-800 Passenger", registration: "S2-AGS", user: "Admin User", details: "Added superjumbo to long-haul fleet" }
            ];

            // Load or initialize aircraft data
            let aircraftData = [];
            let activityLogs = [];

            function loadData() {
                // Reset stored data if version has changed
                if (localStorage.getItem(VERSION_KEY) !== DATA_VERSION) {
                    localStorage.removeItem(STORAGE_KEY);
                    localStorage.removeItem(LOGS_KEY);
                    localStorage.setItem(VERSION_KEY, DATA_VERSION);
                }

                const stored = localStorage.getItem(STORAGE_KEY);
                if (stored) {
                    try {
                        aircraftData = JSON.parse(stored);
                    } catch (e) {
                        aircraftData = [...defaultAircraftData];
                    }
                } else {
                    aircraftData = [...defaultAircraftData];
                }

                const storedLogs = localStorage.getItem(LOGS_KEY);
                if (storedLogs) {
                    try {
                        activityLogs = JSON.parse(storedLogs);
                    } catch (e) {
                        activityLogs = [...defaultLogs];
                    }
                } else {
                    activityLogs = [...defaultLogs];
                }
            }

            function saveData() {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(aircraftData));
                localStorage.setItem(LOGS_KEY, JSON.stringify(activityLogs));
            }

            loadData(); // initial load

            // DOM elements
            const fullTableContainer = document.getElementById('fullTableContainer');
            const splitContainer = document.getElementById('splitContainer');
            const tableBody = document.getElementById('tableBody');
            const splitTableBody = document.getElementById('splitTableBody');
            const searchInput = document.getElementById('searchInput');
            const splitSearchInput = document.getElementById('splitSearchInput');
            const statusFilter = document.getElementById('statusFilter');
            const splitStatusFilter = document.getElementById('splitStatusFilter');
            const pageInfo = document.getElementById('pageInfo');
            const splitPageInfo = document.getElementById('splitPageInfo');
            const pageNumbers = document.getElementById('pageNumbers');
            const splitPageNumbers = document.getElementById('splitPageNumbers');
            const firstPageBtn = document.getElementById('firstPage');
            const splitFirstPageBtn = document.getElementById('splitFirstPage');
            const prevPageBtn = document.getElementById('prevPage');
            const splitPrevPageBtn = document.getElementById('splitPrevPage');
            const nextPageBtn = document.getElementById('nextPage');
            const splitNextPageBtn = document.getElementById('splitNextPage');
            const lastPageBtn = document.getElementById('lastPage');
            const splitLastPageBtn = document.getElementById('splitLastPage');
            const pageInput = document.getElementById('pageInput');
            const splitPageInput = document.getElementById('splitPageInput');
            const deleteModal = document.getElementById('deleteModal');
            const cancelDeleteBtn = document.getElementById('cancelDelete');
            const confirmDeleteBtn = document.getElementById('confirmDelete');
            const closeDeleteModal = document.getElementById('closeDeleteModal');
            const modalMessage = document.getElementById('modalMessage');
            const activityLogModal = document.getElementById('activityLogModal');
            const activityLogBtn = document.getElementById('activityLogBtn');
            const closeLogModal = document.getElementById('closeLogModal');
            const addAircraftBtn = document.getElementById('addAircraftBtn');
            const splitAddAircraftBtn = document.getElementById('splitAddAircraftBtn');
            const splitActivityLogBtn = document.getElementById('splitActivityLogBtn');
            const formTitle = document.getElementById('formTitle');
            const formSubtitle = document.getElementById('formSubtitle');
            const closeFormBtn = document.getElementById('closeFormBtn');
            const cancelFormBtn = document.getElementById('cancelFormBtn');
            const saveFormBtn = document.getElementById('saveFormBtn');
            const cabinConfiguration = document.getElementById('cabinConfiguration');
            const addCabinBtn = document.getElementById('addCabinBtn');
            const aircraftTypeSelect = document.getElementById('aircraftTypeSelect');
            const aircraftCodeInput = document.getElementById('aircraftCodeInput');
            const registrationNumber = document.getElementById('registrationNumber');
            const airlineCode = document.getElementById('airlineCode');
            const modifiableByExternal = document.getElementById('modifiableByExternal');
            const aircraftStatus = document.getElementById('aircraftStatus');
            const totalSeats = document.getElementById('totalSeats');
            const jumpSeats = document.getElementById('jumpSeats');
            const totalAllowed = document.getElementById('totalAllowed');
            const maxWeight = document.getElementById('maxWeight');
            const alertThreshold = document.getElementById('alertThreshold');
            
            // Labels for required removal in edit mode
            const aircraftTypeLabel = document.getElementById('aircraftTypeLabel');
            const aircraftCodeLabel = document.getElementById('aircraftCodeLabel');
            const registrationLabel = document.getElementById('registrationLabel');
            const airlineLabel = document.getElementById('airlineLabel');

            // Pagination state
            let currentPage = 1;
            let splitCurrentPage = 1;
            const rowsPerPage = 15;
            let filteredData = [...aircraftData];
            let splitFilteredData = [...aircraftData];
            let aircraftToDelete = null;
            let isEditMode = false;
            let currentEditId = null;

            // Column sorting (click a header: ascending -> descending -> original order)
            let sortKey = null, sortDir = 'asc';
            function sortRows(rows) {
                if (!sortKey) return rows;
                const dir = sortDir === 'asc' ? 1 : -1;
                const num = sortKey === 'seats' || sortKey === 'jumpSeats';
                return [...rows].sort((a, b) => (num ? (a[sortKey] - b[sortKey]) : String(a[sortKey]).localeCompare(String(b[sortKey]), undefined, { numeric: true, sensitivity: 'base' })) * dir);
            }
            function updateSortIcons() {
                document.querySelectorAll('th.sortable').forEach(th => {
                    const on = th.dataset.sort === sortKey;
                    th.classList.toggle('sorted', on);
                    th.querySelector('.sort-ico').className = 'fas sort-ico ' + (on ? (sortDir === 'asc' ? 'fa-sort-up' : 'fa-sort-down') : 'fa-sort');
                    th.setAttribute('aria-sort', on ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none');
                });
            }
            document.addEventListener('click', e => {
                const th = e.target.closest && e.target.closest('th.sortable');
                if (!th) return;
                const key = th.dataset.sort;
                if (sortKey !== key) { sortKey = key; sortDir = 'asc'; }
                else if (sortDir === 'asc') sortDir = 'desc';
                else sortKey = null;
                currentPage = 1; splitCurrentPage = 1;
                updateSortIcons();
                renderFullTable();
                renderSplitTable();
            });

            // Helper: update filtered data
            function filterData() {
                const searchTerm = searchInput.value.toLowerCase();
                const statusValue = statusFilter.value;
                filteredData = aircraftData.filter(a => 
                    (searchTerm === '' || a.type.toLowerCase().includes(searchTerm) || a.code.toLowerCase().includes(searchTerm) || a.registration.toLowerCase().includes(searchTerm) || a.airline.toLowerCase().includes(searchTerm)) &&
                    (statusValue === 'all' || a.status === statusValue)
                );
                filteredData = sortRows(filteredData);
                return filteredData;
            }

            function filterSplitData() {
                const searchTerm = splitSearchInput.value.toLowerCase();
                const statusValue = splitStatusFilter.value;
                splitFilteredData = aircraftData.filter(a => 
                    (searchTerm === '' || a.type.toLowerCase().includes(searchTerm) || a.code.toLowerCase().includes(searchTerm) || a.registration.toLowerCase().includes(searchTerm) || a.airline.toLowerCase().includes(searchTerm)) &&
                    (statusValue === 'all' || a.status === statusValue)
                );
                splitFilteredData = sortRows(splitFilteredData);
                return splitFilteredData;
            }

            const STATUS_LABELS = { available: 'Available', maintenance: 'Maintenance', unavailable: 'Not available', outoforder: 'Out of order' };
            function statusSelectHTML(aircraft) {
                return `<span class="status-wrap st-${aircraft.status}"><select class="row-status-select" data-id="${aircraft.id}" aria-label="Aircraft status">` +
                    Object.keys(STATUS_LABELS).map(k => `<option value="${k}" ${aircraft.status === k ? 'selected' : ''}>${STATUS_LABELS[k]}</option>`).join('') +
                    `</select></span>`;
            }
            function onRowStatusChange(e) {
                const sel = e.target.closest('.row-status-select'); if (!sel) return;
                const ac = aircraftData.find(a => a.id === parseInt(sel.dataset.id)); if (!ac) return;
                const from = STATUS_LABELS[ac.status] || ac.status;
                ac.status = sel.value;
                activityLogs.unshift({ timestamp: new Date().toISOString().replace('T',' ').substr(0,19), action: "update", aircraft: ac.type, registration: ac.registration, user: "Admin User", details: `Status changed from ${from} to ${STATUS_LABELS[ac.status]}` });
                saveData();
                renderFullTable();
                renderSplitTable();
            }
            tableBody.addEventListener('change', onRowStatusChange);
            splitTableBody.addEventListener('change', onRowStatusChange);

            // Render functions
            function renderFullTable() {
                filterData();
                const start = (currentPage - 1) * rowsPerPage;
                const end = start + rowsPerPage;
                const pageData = filteredData.slice(start, end);
                tableBody.innerHTML = '';
                pageData.forEach(aircraft => {
                    const row = document.createElement('tr');
                    row.innerHTML = `
                        <td>${aircraft.type}</td>
                        <td>${aircraft.code}</td>
                        <td>${aircraft.registration}</td>
                        <td>${aircraft.airline}</td>
                        <td>${aircraft.seats}</td>
                        <td>${aircraft.jumpSeats}</td>
                        <td>${statusSelectHTML(aircraft)}</td>
                        <td><div class="action-buttons"><button class="table-btn edit" data-id="${aircraft.id}" title="Edit aircraft" aria-label="Edit aircraft"><i class="fas fa-edit"></i></button><button class="table-btn duplicate" data-id="${aircraft.id}" title="Duplicate aircraft" aria-label="Duplicate aircraft"><i class="fas fa-copy"></i></button><button class="table-btn delete" data-id="${aircraft.id}" title="Delete aircraft" aria-label="Delete aircraft"><i class="fas fa-trash"></i></button></div></td>
                    `;
                    row.querySelector('.table-btn.delete').addEventListener('click', e => {
                        const id = parseInt(e.currentTarget.getAttribute('data-id'));
                        const ac = aircraftData.find(a => a.id === id);
                        if (ac) { aircraftToDelete = ac; modalMessage.textContent = `Are you sure you want to delete aircraft ${ac.type} (${ac.registration})? This action cannot be undone.`; deleteModal.classList.add('active'); }
                    });
                    row.querySelector('.table-btn.duplicate').addEventListener('click', () => askDuplicate(aircraft.id));
                    row.querySelector('.table-btn.edit').addEventListener('click', e => {
                        const id = parseInt(e.currentTarget.getAttribute('data-id'));
                        const ac = aircraftData.find(a => a.id === id);
                        if (ac) openForm('edit', ac);
                    });
                    tableBody.appendChild(row);
                });
                updateFullPagination();
            }

            function renderSplitTable() {
                filterSplitData();
                const start = (splitCurrentPage - 1) * rowsPerPage;
                const end = start + rowsPerPage;
                const pageData = splitFilteredData.slice(start, end);
                splitTableBody.innerHTML = '';
                pageData.forEach(aircraft => {
                    const row = document.createElement('tr');
                    row.innerHTML = `
                        <td>${aircraft.type}</td>
                        <td>${aircraft.code}</td>
                        <td>${aircraft.registration}</td>
                        <td>${aircraft.airline}</td>
                        <td>${aircraft.seats}</td>
                        <td>${aircraft.jumpSeats}</td>
                        <td>${statusSelectHTML(aircraft)}</td>
                        <td><div class="action-buttons"><button class="table-btn edit" data-id="${aircraft.id}" title="Edit aircraft" aria-label="Edit aircraft"><i class="fas fa-edit"></i></button><button class="table-btn duplicate" data-id="${aircraft.id}" title="Duplicate aircraft" aria-label="Duplicate aircraft"><i class="fas fa-copy"></i></button><button class="table-btn delete" data-id="${aircraft.id}" title="Delete aircraft" aria-label="Delete aircraft"><i class="fas fa-trash"></i></button></div></td>
                    `;
                    row.querySelector('.table-btn.delete').addEventListener('click', e => {
                        const id = parseInt(e.currentTarget.getAttribute('data-id'));
                        const ac = aircraftData.find(a => a.id === id);
                        if (ac) { aircraftToDelete = ac; modalMessage.textContent = `Are you sure you want to delete aircraft ${ac.type} (${ac.registration})? This action cannot be undone.`; deleteModal.classList.add('active'); }
                    });
                    row.querySelector('.table-btn.duplicate').addEventListener('click', () => askDuplicate(aircraft.id));
                    row.querySelector('.table-btn.edit').addEventListener('click', e => {
                        const id = parseInt(e.currentTarget.getAttribute('data-id'));
                        const ac = aircraftData.find(a => a.id === id);
                        if (ac) openForm('edit', ac);
                    });
                    splitTableBody.appendChild(row);
                });
                updateSplitPagination();
            }

            // Pagination helpers
            function updateFullPagination() {
                const total = filteredData.length;
                const totalPages = Math.ceil(total / rowsPerPage);
                const start = total ? (currentPage-1)*rowsPerPage+1 : 0;
                const end = Math.min(currentPage*rowsPerPage, total);
                pageInfo.textContent = `Showing ${start} to ${end} of ${total} entries`;
                firstPageBtn.disabled = currentPage === 1;
                prevPageBtn.disabled = currentPage === 1;
                nextPageBtn.disabled = currentPage === totalPages || totalPages === 0;
                lastPageBtn.disabled = currentPage === totalPages || totalPages === 0;
                pageInput.value = currentPage;
                pageInput.max = totalPages;
                renderPageNumbers(pageNumbers, currentPage, totalPages, (p) => { currentPage = p; renderFullTable(); });
            }

            function updateSplitPagination() {
                const total = splitFilteredData.length;
                const totalPages = Math.ceil(total / rowsPerPage);
                const start = total ? (splitCurrentPage-1)*rowsPerPage+1 : 0;
                const end = Math.min(splitCurrentPage*rowsPerPage, total);
                splitPageInfo.textContent = `Showing ${start} to ${end} of ${total} entries`;
                splitFirstPageBtn.disabled = splitCurrentPage === 1;
                splitPrevPageBtn.disabled = splitCurrentPage === 1;
                splitNextPageBtn.disabled = splitCurrentPage === totalPages || totalPages === 0;
                splitLastPageBtn.disabled = splitCurrentPage === totalPages || totalPages === 0;
                splitPageInput.value = splitCurrentPage;
                splitPageInput.max = totalPages;
                renderPageNumbers(splitPageNumbers, splitCurrentPage, totalPages, (p) => { splitCurrentPage = p; renderSplitTable(); });
            }

            function renderPageNumbers(container, current, total, onClick) {
                container.innerHTML = '';
                if (total <= 1) return;
                const addPage = (p) => {
                    const span = document.createElement('span');
                    span.className = `page-number ${p === current ? 'active' : ''}`;
                    span.textContent = p;
                    span.addEventListener('click', () => onClick(p));
                    container.appendChild(span);
                };
                addPage(1);
                if (current > 3) container.innerHTML += '<span class="page-number">...</span>';
                for (let i = Math.max(2, current-1); i <= Math.min(total-1, current+1); i++) {
                    if (i === 1 || i === total) continue;
                    addPage(i);
                }
                if (current < total-2) container.innerHTML += '<span class="page-number">...</span>';
                if (total > 1) addPage(total);
            }

            // Form functions
            function resetForm() {
                aircraftTypeSelect.value = '';
                aircraftCodeInput.value = '';
                registrationNumber.value = '';
                airlineCode.value = '';
                modifiableByExternal.checked = false;
                aircraftStatus.value = '';
                totalSeats.value = '';
                jumpSeats.value = '';
                totalAllowed.value = '';
                maxWeight.value = '';
                alertThreshold.value = '';
                initializeCabinConfiguration();
                loadRestrictions();
                loadSSR();
                loadSchedule(null);
                // Enable fields and remove required class
                aircraftTypeSelect.disabled = false;
                aircraftCodeInput.disabled = false;
                registrationNumber.disabled = false;
                airlineCode.disabled = false;
                aircraftTypeLabel.classList.remove('required');
                aircraftCodeLabel.classList.remove('required');
                registrationLabel.classList.remove('required');
                airlineLabel.classList.remove('required');
            }

            function populateForm(ac) {
                const typeMap = { 'Boeing 737-800':'737-800','Airbus A380-800 Passenger':'A380','Airbus A320-200':'A320','Boeing 777-300ER':'777-300ER','Boeing 787-9 Dreamliner':'787-9','Airbus A350-900':'A350','Boeing 737 MAX 8':'737-MAX8','Airbus A321neo':'A321neo','Boeing 747-8i':'747-8i','Airbus A330-300':'A330','ATR 72-600':'ATR72-600','DHC8-Q400':'DHC8-Q400','Airbus A310-200 Passenger':'A310' };
                aircraftTypeSelect.value = typeMap[ac.type] || '';
                aircraftCodeInput.value = ac.code;
                registrationNumber.value = ac.registration;
                airlineCode.value = ac.airline;
                aircraftStatus.value = ac.status;
                totalSeats.value = ac.seats;
                jumpSeats.value = ac.jumpSeats;
                totalAllowed.value = '10000';
                maxWeight.value = '20000';
                alertThreshold.value = '80';
                initializeCabinConfiguration(getCabinsFor(ac));
                loadRestrictions(ac.restrictions);
                loadSSR(ac.ssr, ac.ssrReplace);
                loadSchedule(ac);
            }

            function openForm(mode, ac = null) {
                isEditMode = mode === 'edit';
                currentEditId = ac ? ac.id : null;
                fullTableContainer.style.display = 'none';
                splitContainer.classList.add('active');
                
                if (isEditMode && ac) {
                    formTitle.textContent = 'Edit Aircraft';
                    formSubtitle.textContent = `Edit ${ac.type} configuration`;
                    populateForm(ac);
                    // Identity fields stay editable in edit mode
                    aircraftTypeSelect.disabled = false;
                    aircraftCodeInput.disabled = false;
                    registrationNumber.disabled = false;
                    airlineCode.disabled = false;
                    aircraftTypeLabel.classList.add('required');
                    aircraftCodeLabel.classList.add('required');
                    registrationLabel.classList.add('required');
                    airlineLabel.classList.add('required');
                } else {
                    formTitle.textContent = 'Add New Aircraft';
                    formSubtitle.textContent = 'Configure a new aircraft type with weight specifications.';
                    resetForm();
                    // Enable fields for add mode
                    aircraftTypeSelect.disabled = false;
                    aircraftCodeInput.disabled = false;
                    registrationNumber.disabled = false;
                    airlineCode.disabled = false;
                    aircraftTypeLabel.classList.add('required');
                    aircraftCodeLabel.classList.add('required');
                    registrationLabel.classList.add('required');
                    airlineLabel.classList.add('required');
                }
                splitSearchInput.value = searchInput.value;
                splitStatusFilter.value = statusFilter.value;
                renderSplitTable();
            }

            function closeForm() {
                splitContainer.classList.remove('active');
                fullTableContainer.style.display = 'flex';
                resetForm();
                isEditMode = false;
                currentEditId = null;
            }

            // Cabin management
            // Saved cabin split for an aircraft; falls back to a sensible default split of its total seats
            function getCabinsFor(ac) {
                if (ac.cabins && ac.cabins.length) return ac.cabins.map(c => ({ ...c }));
                if (ac.seats <= 80) return [{ cabin: 'economy', seats: ac.seats }];
                const business = Math.round(ac.seats * 0.08);
                return [{ cabin: 'business', seats: business }, { cabin: 'economy', seats: ac.seats - business }];
            }

            let cabinState = [];
            let editingCabinId = null; // id of the cabin row being edited, or 'new'

            function initializeCabinConfiguration(cabins) {
                cabinState = (cabins || []).map((c, i) => ({ id: i + 1, cabin: c.cabin, seats: c.seats, created: c.created || '2026-10-05', by: c.by || 'Admin User' }));
                editingCabinId = null;
                renderCabins();
            }

            function getAllocatedSeats() {
                return cabinState.reduce((sum, c) => sum + (parseInt(c.seats) || 0), 0);
            }

            function updateSeatAllocation() {
                let box = document.getElementById('seatAllocation');
                if (!box) {
                    box = document.createElement('div');
                    box.id = 'seatAllocation';
                    box.className = 'seat-allocation';
                    document.getElementById('cabinFooterRow').insertAdjacentElement('afterend', box);
                }
                const total = parseInt(totalSeats.value) || 0;
                const used = getAllocatedSeats();
                const over = used > total;
                box.classList.toggle('over', over);
                // Only warn when the cabins exceed the aircraft capacity
                box.style.display = over ? 'flex' : 'none';
                box.innerHTML = over ? `<i class="fas fa-exclamation-circle"></i> Allocated ${used} of ${total} seats. Exceeds aircraft capacity by ${used - total}.` : '';
            }

            function renderCabins() {
                cabinConfiguration.innerHTML = '';
                const created = document.getElementById('cabinCreated');
                const latest = cabinState.reduce((a, c) => (!a || c.created >= a.created ? c : a), null);
                created.style.display = latest ? 'flex' : 'none';
                created.innerHTML = latest ? `<i class="fas fa-circle-plus"></i>Created <b>${fmtDate(latest.created)}</b> by <span class="by">${latest.by}</span>` : '';
                if (!cabinState.length && editingCabinId !== 'new') {
                    cabinConfiguration.innerHTML = '<div class="restriction-empty">No cabins defined for this aircraft.</div>';
                }
                const items = cabinState.map(c => ({ ...c }));
                if (editingCabinId === 'new') items.push({ id: 'new', cabin: '', seats: '', isNew: true });
                items.forEach(c => {
                    const card = document.createElement('div');
                    const editing = editingCabinId === c.id;
                    card.className = 'restriction-card' + (editing ? ' editing' : '');
                    const summary = c.isNew ? '' : `<div class="cabin-summary">
                        <span class="restriction-tag"><span class="dot"></span>${CABIN_LABELS[c.cabin]}</span>
                        <span class="restriction-count"><small>Seats</small> ${c.seats}</span>
                        <button type="button" class="restriction-edit-btn" data-act="edit" data-id="${c.id}" title="Edit"><i class="fas fa-pen"></i></button>
                    </div>`;
                    const editor = editing ? `<div class="cabin-editor">
                        <select class="form-select c-cabin"><option value="" disabled ${c.cabin ? '' : 'selected'}>Cabin</option>${optionsHTML(CABIN_LABELS, c.cabin)}</select>
                        <input type="number" min="1" class="form-input c-seats" placeholder="Number of seats" value="${c.seats}">
                        <div class="restriction-actions">
                            <button type="button" class="r-save" data-act="save" data-id="${c.id}"><i class="fas fa-floppy-disk"></i>Save</button>
                            ${c.isNew ? '' : `<button type="button" class="r-del" data-act="del" data-id="${c.id}"><i class="fas fa-trash"></i>Delete</button>`}
                            <button type="button" class="r-cancel" data-act="cancel" data-id="${c.id}"><i class="fas fa-xmark"></i>Cancel</button>
                        </div></div>` : '';
                    card.innerHTML = summary + editor;
                    cabinConfiguration.appendChild(card);
                });
                updateSeatAllocation();
            }

            cabinConfiguration.addEventListener('click', e => {
                const btn = e.target.closest('button[data-act]'); if (!btn) return;
                const id = btn.dataset.id === 'new' ? 'new' : parseInt(btn.dataset.id);
                const act = btn.dataset.act;
                if (act === 'edit') { editingCabinId = id; }
                else if (act === 'cancel') { editingCabinId = null; }
                else if (act === 'del') { cabinState = cabinState.filter(c => c.id !== id); editingCabinId = null; }
                else if (act === 'save') {
                    const card = btn.closest('.restriction-card');
                    const cabin = card.querySelector('.c-cabin').value, seatsStr = card.querySelector('.c-seats').value, seats = parseInt(seatsStr);
                    const cap = parseInt(totalSeats.value) || 0;
                    if (!cabin) return showNotification('Please select a cabin', 'error');
                    if (seatsStr === '' || isNaN(seats) || seats < 1) return showNotification('Please enter a valid number of seats', 'error');
                    if (cabinState.some(c => c.id !== id && c.cabin === cabin)) return showNotification('This cabin is already defined for the aircraft', 'error');
                    const others = cabinState.filter(c => c.id !== id).reduce((s, c) => s + c.seats, 0);
                    if (cap && others + seats > cap) return showNotification(`Total cabin seats (${others + seats}) cannot exceed the aircraft capacity (${cap})`, 'error');
                    if (id === 'new') {
                        const nid = cabinState.length ? Math.max(...cabinState.map(c => c.id)) + 1 : 1;
                        cabinState.push({ id: nid, cabin, seats, created: new Date().toISOString().substr(0, 10), by: 'Admin User' });
                    } else {
                        Object.assign(cabinState.find(c => c.id === id), { cabin, seats });
                    }
                    editingCabinId = null;
                }
                renderCabins();
            });

            // Passenger type constraints
            const CABIN_LABELS = { economy: 'Economy', business: 'Business Class', first: 'First Class', premium_economy: 'Premium Economy' };
            const PAX_LABELS = {
                adult: 'Adult(s)', staff: 'Airline Staff(s)', child: 'Child(ren)', child5: 'Child(ren) Below 5 years', hajj: 'HAJJ Passenger',
                infant: 'Infant(s)', infant_seat: 'Infant(s) with seat', mv_adult: 'Maldivian National - Adult(s)', mv_child: 'Maldivian National - Child(ren)',
                mv_infant: 'Maldivian National - Infant(s)', two_seats: 'Passenger occupying two seats', stretcher: 'Stretcher - Passenger', minor: 'Unaccompanied Minor'
            };
            const PAX_PLACEHOLDER = '<option value="" disabled>Passenger type</option><option disabled>-----------------</option>';
            const restrictionList = document.getElementById('restrictionList');
            let restrictions = [];
            let editingRestrictionId = null; // id of the row being edited, or 'new'

            function fmtDate(iso) { const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}`; }
            function optionsHTML(map, selected) { return Object.keys(map).map(k => `<option value="${k}" ${k === selected ? 'selected' : ''}>${map[k]}</option>`).join(''); }

            function loadRestrictions(list) {
                // Aircraft that never had constraints saved start with one default row
                if (!list) list = [{ id: 1, cabin: 'economy', pax: 'infant', max: 13, created: '2026-10-05', by: 'Admin User' }];
                restrictions = list.map(r => ({ ...r }));
                editingRestrictionId = null;
                renderRestrictions();
            }

            function renderRestrictions() {
                restrictionList.innerHTML = '';
                // Creation info of the most recently created restriction, shown beside the Add button
                const created = document.getElementById('restrictionCreated');
                const latest = restrictions.reduce((a, r) => (!a || r.created >= a.created ? r : a), null);
                created.style.display = latest ? 'flex' : 'none';
                created.innerHTML = latest ? `<i class="fas fa-circle-plus"></i>Created <b>${fmtDate(latest.created)}</b> by <span class="by">${latest.by}</span>` : '';
                if (!restrictions.length && editingRestrictionId !== 'new') {
                    restrictionList.innerHTML = '<div class="restriction-empty">No passenger type constraints defined for this aircraft.</div>';
                }
                const items = restrictions.map(r => ({ ...r }));
                if (editingRestrictionId === 'new') items.push({ id: 'new', cabin: 'economy', pax: '', max: '', isNew: true });
                items.forEach(r => {
                    const card = document.createElement('div');
                    card.className = 'restriction-card' + (editingRestrictionId === r.id ? ' editing' : '');
                    const meta = '';
                    const summary = r.isNew ? '' : `<div class="restriction-summary">
                        <span class="restriction-tag"><span class="dot"></span>${CABIN_LABELS[r.cabin]}</span>
                        <span class="restriction-tag pax"><span class="dot"></span>${PAX_LABELS[r.pax]}</span>
                        <span class="restriction-count"><small>Max</small> ${r.max}</span>
                        <button type="button" class="restriction-edit-btn" data-act="edit" data-id="${r.id}" title="Edit"><i class="fas fa-pen"></i></button>
                    </div>`;
                    const editor = editingRestrictionId === r.id ? `<div class="restriction-editor">
                        <select class="form-select r-cabin">${optionsHTML(CABIN_LABELS, r.cabin)}</select>
                        <select class="form-select r-pax">${PAX_PLACEHOLDER.replace('<option value="" disabled>', '<option value="" disabled' + (r.pax ? '' : ' selected') + '>')}${optionsHTML(PAX_LABELS, r.pax)}</select>
                        <input type="number" min="0" class="form-input r-max" placeholder="Max" value="${r.max}">
                        <div class="restriction-actions">
                            <button type="button" class="r-save" data-act="save" data-id="${r.id}"><i class="fas fa-floppy-disk"></i>Save</button>
                            ${r.isNew ? '' : `<button type="button" class="r-del" data-act="del" data-id="${r.id}"><i class="fas fa-trash"></i>Delete</button>`}
                            <button type="button" class="r-cancel" data-act="cancel" data-id="${r.id}"><i class="fas fa-xmark"></i>Cancel</button>
                        </div></div>` : '';
                    card.innerHTML = summary + meta + editor;
                    restrictionList.appendChild(card);
                });
            }

            restrictionList.addEventListener('click', e => {
                const btn = e.target.closest('button[data-act]'); if (!btn) return;
                const id = btn.dataset.id === 'new' ? 'new' : parseInt(btn.dataset.id);
                const act = btn.dataset.act;
                if (act === 'edit') { editingRestrictionId = id; }
                else if (act === 'cancel') { editingRestrictionId = null; }
                else if (act === 'del') { restrictions = restrictions.filter(r => r.id !== id); editingRestrictionId = null; }
                else if (act === 'save') {
                    const card = btn.closest('.restriction-card');
                    const cabin = card.querySelector('.r-cabin').value, pax = card.querySelector('.r-pax').value, maxStr = card.querySelector('.r-max').value;
                    const max = parseInt(maxStr), cap = parseInt(totalSeats.value) || 0;
                    if (!pax) return showNotification('Please select a passenger type', 'error');
                    if (maxStr === '' || isNaN(max) || max < 0) return showNotification('Please enter a valid maximum number', 'error');
                    if (cap && max > cap) return showNotification(`Maximum (${max}) cannot exceed the aircraft capacity (${cap})`, 'error');
                    if (restrictions.some(r => r.id !== id && r.cabin === cabin && r.pax === pax)) return showNotification('A restriction for this cabin and passenger type already exists', 'error');
                    if (id === 'new') {
                        const nid = restrictions.length ? Math.max(...restrictions.map(r => r.id)) + 1 : 1;
                        restrictions.push({ id: nid, cabin, pax, max, created: new Date().toISOString().substr(0, 10), by: 'Admin User' });
                    } else {
                        Object.assign(restrictions.find(r => r.id === id), { cabin, pax, max });
                    }
                    editingRestrictionId = null;
                }
                renderRestrictions();
            });
            document.getElementById('addRestrictionBtn').addEventListener('click', () => { editingRestrictionId = 'new'; renderRestrictions(); });

            // SSR stock management
            // SSR group (a code that bundles several SSRs) and individual SSR codes
            const SSR_GROUPS = { ABCD: '(OTHS,WCHR,SEMN,XBAG) - Boring' };
            const SSR_SERVICES = {
                ...SSR_GROUPS,
                ADTK: 'Advise if ticketed', AOXY: 'Airline Supplied Oxygen', AUTK: 'Used to authorise another subscriber, not in control of the PNR, to issue a ticket.',
                AVIH: 'Animal In Hold', AVML: 'Asian Vegetarian Meal', BBML: 'Infant/Baby Food', BIKE: 'Bicycle', BLML: 'Bland/Soft Meal', BLND: 'Blind Passenger',
                BSCT: 'Bassinet / Carrycot / Baby Basket', BULK: 'Bulky Baggage', CBBG: 'Extra seat for cabin baggage', CHLD: 'Child', CHML: 'Child Meal',
                CKIN: 'Provides information for airport personnel for passenger handling at departure time', CLID: 'Client identification', COUR: 'Courier',
                LSML: 'Low sodium Meal, no salt added Meal', MAAS: 'Meet and Assist', MEDA: 'Medical Case', MEQT: 'Medical Equipment', MOML: 'Muslim Meal',
                NAME: 'Name change caused segments status change', NLML: 'Non lactose meal', NOML: 'No meal', NSSA: 'No Smoking Aisle Seat', NSSB: 'No Smoking Bulkhead Seat',
                NSSR: 'No Smoking Rear-Facing Seat', NSST: 'No Smoking Seat', NSSW: 'No Smoking Window Seat', PCTC: 'Provided contact for passenger', PETC: 'Animal in Cabin',
                POXY: 'Passenger with own oxygen', PPOC: 'Personal Portable Oxygen Concentrator', RLOC: 'Record locator', RQST: 'Seat Request'
            };
            const SSR_CABINS = { all: 'All cabins', ...CABIN_LABELS };
            const ssrCards = document.getElementById('ssrCards');
            const ssrReplace = document.getElementById('ssrReplace');
            let ssrState = [];
            const ssrOpenHistory = new Set();

            const stamp = () => new Date().toISOString().replace('T', ' ').substr(0, 16);

            document.getElementById('ssrCabin').innerHTML = optionsHTML(SSR_CABINS, 'all');

            // Multi-select dropdown for special services
            const ssrSelected = new Set();
            const ssrMulti = document.getElementById('ssrMulti');
            const ssrTrigger = document.getElementById('ssrTrigger');
            const ssrOptions = document.getElementById('ssrOptions');
            const ssrSearch = document.getElementById('ssrSearch');

            function renderSSROptions() {
                const q = ssrSearch.value.trim().toLowerCase();
                const row = k => `<label class="ms-opt"><input type="checkbox" value="${k}" ${ssrSelected.has(k) ? 'checked' : ''}><span><b>${k}</b> ${SSR_SERVICES[k]}</span></label>`;
                const match = k => !q || (k + ' ' + SSR_SERVICES[k]).toLowerCase().includes(q);
                const groups = Object.keys(SSR_GROUPS).filter(match), singles = Object.keys(SSR_SERVICES).filter(k => !SSR_GROUPS[k] && match(k));
                ssrOptions.innerHTML = (groups.length ? `<div class="ms-head">SSR Group</div>${groups.map(row).join('')}` : '')
                    + singles.map(row).join('') || '<div class="ms-none">No matching service</div>';
            }
            function updateSSRTrigger() {
                const sel = Array.from(ssrSelected);
                ssrTrigger.classList.toggle('placeholder', !sel.length);
                ssrTrigger.textContent = !sel.length ? 'Select service(s)' : (sel.length <= 3 ? sel.join(', ') : `${sel.slice(0, 3).join(', ')} +${sel.length - 3}`);
            }
            function closeSSRPanel() { ssrMulti.classList.remove('open'); }
            ssrTrigger.addEventListener('click', () => { ssrMulti.classList.toggle('open'); if (ssrMulti.classList.contains('open')) { ssrSearch.value = ''; renderSSROptions(); ssrSearch.focus(); } });
            ssrSearch.addEventListener('input', renderSSROptions);
            ssrOptions.addEventListener('change', e => { if (e.target.type === 'checkbox') { e.target.checked ? ssrSelected.add(e.target.value) : ssrSelected.delete(e.target.value); updateSSRTrigger(); } });
            document.getElementById('ssrClearSel').addEventListener('click', () => { ssrSelected.clear(); renderSSROptions(); updateSSRTrigger(); });
            document.getElementById('ssrDoneSel').addEventListener('click', closeSSRPanel);
            document.addEventListener('click', e => { if (!ssrMulti.contains(e.target)) closeSSRPanel(); });
            updateSSRTrigger();

            function loadSSR(list, replaceFlag) {
                // Aircraft that never had SSR stock saved start with one default row
                if (!list) list = [{ id: 1, services: ['ABCD'], cabin: 'all', max: 4, minutes: 120, history: [{ at: '2026-10-05 09:00', by: 'Admin User', text: 'Created with max quantity 4, available until 120 min before flight' }] }];
                ssrState = list.map(s => ({ ...s, services: s.services || [s.service], history: (s.history || []).map(h => ({ ...h })) }));
                ssrReplace.checked = !!replaceFlag;
                ssrOpenHistory.clear();
                closeSSREditor();
                renderSSR();
            }

            function renderSSR() {
                // Creation info of the most recently added SSR stock, shown beside the Add button
                const created = document.getElementById('ssrCreated');
                const latest = ssrState.reduce((a, s) => (!a || s.history[0].at >= a.history[0].at ? s : a), null);
                created.style.display = latest ? 'flex' : 'none';
                created.innerHTML = latest ? `<i class="fas fa-circle-plus"></i>Created <b>${fmtDate(latest.history[0].at.substr(0, 10))}</b> by <span class="by">${latest.history[0].by}</span>` : '';
                if (!ssrState.length) { ssrCards.innerHTML = '<div class="restriction-empty">No SSR stock configured for this aircraft.</div>'; return; }
                ssrCards.innerHTML = ssrState.map(s => {
                    const open = ssrOpenHistory.has(s.id);
                    const hist = open ? `<ul class="ssr-hist">${s.history.slice().reverse().map(h => `<li><i class="fas fa-circle"></i><b>${h.at}</b> by ${h.by} &middot; ${h.text}</li>`).join('')}</ul>` : '';
                    return `<div class="restriction-card" data-id="${s.id}">
                        <div class="ssr-summary">
                            <div class="ssr-codes">${s.services.map(c => `<span class="ssr-code-chip" title="${SSR_SERVICES[c] || ''}">${c}</span>`).join('')}</div>
                            <span class="restriction-tag"><span class="dot"></span>${SSR_CABINS[s.cabin]}</span>
                            <span class="restriction-count"><small>Max</small> ${s.max}</span>
                            <span class="restriction-count"><small>Until</small> ${s.minutes} <small>mins</small></span>
                            <button type="button" class="restriction-edit-btn" data-act="edit" title="Edit"><i class="fas fa-pen"></i></button>
                            <button type="button" class="restriction-edit-btn" data-act="history" title="History"><i class="fas fa-eye"></i></button>
                        </div>${hist}
                    </div>`;
                }).join('');
            }

            let ssrEditingId = null;
            function openSSREditor(entry) {
                ssrEditingId = entry ? entry.id : null;
                ssrSelected.clear();
                if (entry) {
                    entry.services.forEach(c => ssrSelected.add(c));
                    document.getElementById('ssrCabin').value = entry.cabin;
                    document.getElementById('ssrMax').value = entry.max;
                    document.getElementById('ssrMinutes').value = entry.minutes;
                } else {
                    document.getElementById('ssrCabin').value = 'all';
                    document.getElementById('ssrMax').value = '';
                    document.getElementById('ssrMinutes').value = '';
                }
                updateSSRTrigger();
                                document.getElementById('ssrEditor').style.display = 'block';
            }
            function closeSSREditor() {
                ssrEditingId = null;
                document.getElementById('ssrEditor').style.display = 'none';
                ssrSelected.clear(); updateSSRTrigger();
                document.getElementById('ssrMax').value = '';
                document.getElementById('ssrMinutes').value = '';
                closeSSRPanel();
            }
            document.getElementById('addSsrBtn').addEventListener('click', () => openSSREditor());
            document.getElementById('ssrCancelBtn').addEventListener('click', closeSSREditor);
            document.getElementById('ssrDeleteBtn').addEventListener('click', () => {
                // For a new (unsaved) entry there is nothing stored yet, so Delete simply discards it
                if (ssrEditingId !== null) {
                    ssrState = ssrState.filter(s => s.id !== ssrEditingId);
                    ssrOpenHistory.delete(ssrEditingId);
                }
                closeSSREditor();
                renderSSR();
            });

            document.getElementById('ssrAddBtn').addEventListener('click', () => {
                const services = Array.from(ssrSelected), cabin = document.getElementById('ssrCabin').value;
                const max = parseInt(document.getElementById('ssrMax').value), minutes = parseInt(document.getElementById('ssrMinutes').value);
                if (!services.length) return showNotification('Please select at least one special service', 'error');
                if (isNaN(max) || max < 1) return showNotification('Please enter a valid maximum quantity', 'error');
                if (isNaN(minutes) || minutes < 0) return showNotification('Please enter the minutes before flight', 'error');
                const dup = services.find(c => ssrState.some(s => s.id !== ssrEditingId && s.cabin === cabin && s.services.includes(c)));
                if (dup) return showNotification(`${dup} is already configured for that cabin`, 'error');
                if (ssrEditingId !== null) {
                    const s = ssrState.find(x => x.id === ssrEditingId);
                    Object.assign(s, { services, cabin, max, minutes });
                    s.history.push({ at: stamp(), by: 'Admin User', text: `Updated: max quantity ${max}, available until ${minutes} min before flight` });
                } else {
                    const id = ssrState.length ? Math.max(...ssrState.map(s => s.id)) + 1 : 1;
                    ssrState.push({ id, services, cabin, max, minutes, history: [{ at: stamp(), by: 'Admin User', text: `Created with max quantity ${max}, available until ${minutes} min before flight` }] });
                }
                closeSSREditor();
                renderSSR();
            });

            ssrCards.addEventListener('click', e => {
                const btn = e.target.closest('button[data-act]'); if (!btn) return;
                const id = parseInt(btn.closest('.restriction-card').dataset.id);
                if (btn.dataset.act === 'edit') { openSSREditor(ssrState.find(s => s.id === id)); return; }
                if (btn.dataset.act === 'delete') { ssrState = ssrState.filter(s => s.id !== id); ssrOpenHistory.delete(id); }
                else if (ssrOpenHistory.has(id)) ssrOpenHistory.delete(id); else ssrOpenHistory.add(id);
                renderSSR();
            });

            // Aircraft status schedule (all times are GMT)
            const schedBody = document.getElementById('schedBody');
            const procBody = document.getElementById('procBody');
            let schedState = [], procState = [];
            const toMs = s => Date.parse(s.replace(' ', 'T') + ':00Z');
            const nowGmt = () => new Date().toISOString().replace('T', ' ').substr(0, 16);
            const schedBadge = st => `<span class="sched-badge ${st}">${STATUS_LABELS[st]}</span>`;

            function loadSchedule(ac) {
                schedState = ((ac && ac.statusSchedule) || []).map(s => ({ ...s }));
                procState = ac && ac.statusProcessed ? ac.statusProcessed.map(p => ({ ...p })) : (ac ? [{ status: 'maintenance', start: '2026-09-20 06:00', processed: '2026-09-20 06:00' }] : []);
                // Schedules whose start time has passed are processed and the status is applied
                if (ac) {
                    const due = schedState.filter(s => toMs(s.start) <= Date.now()).sort((a, b) => toMs(a.start) - toMs(b.start));
                    if (due.length) {
                        due.forEach(s => procState.unshift({ status: s.status, start: s.start, processed: nowGmt() }));
                        schedState = schedState.filter(s => toMs(s.start) > Date.now());
                        aircraftStatus.value = due[due.length - 1].status;
                    }
                }
                document.getElementById('schedStatus').value = '';
                document.getElementById('schedStart').value = ''; syncSchedPicker();
                renderSchedule();
            }

            function renderSchedule() {
                const sorted = schedState.slice().sort((a, b) => toMs(a.start) - toMs(b.start));
                schedBody.innerHTML = sorted.length ? sorted.map(s => `<tr data-id="${s.id}"><td>${schedBadge(s.status)}</td><td>${s.start}</td><td class="c"><button type="button" class="restriction-edit-btn danger" title="Remove schedule"><i class="fas fa-trash"></i></button></td></tr>`).join('')
                    : '<tr><td colspan="3" class="sched-empty">No status changes scheduled.</td></tr>';
                procBody.innerHTML = procState.length ? procState.map(p => `<tr><td>${schedBadge(p.status)}</td><td>${p.start}</td><td>${p.processed}</td></tr>`).join('')
                    : '<tr><td colspan="3" class="sched-empty">Nothing processed yet.</td></tr>';
                document.getElementById('procCount').textContent = procState.length;
            }

            document.getElementById('schedAddBtn').addEventListener('click', () => {
                const status = document.getElementById('schedStatus').value, raw = document.getElementById('schedStart').value;
                if (!status) return showNotification('Please select the scheduled aircraft status', 'error');
                if (!raw) return showNotification('Please enter the schedule start (GMT)', 'error');
                const start = raw.replace('T', ' ');
                if (toMs(start) <= Date.now()) return showNotification('The schedule start must be in the future', 'error');
                if (schedState.some(s => s.start === start)) return showNotification('A status change is already scheduled for that time', 'error');
                const id = schedState.length ? Math.max(...schedState.map(s => s.id)) + 1 : 1;
                schedState.push({ id, status, start });
                document.getElementById('schedStatus').value = '';
                document.getElementById('schedStart').value = ''; syncSchedPicker();
                renderSchedule();
            });
            schedBody.addEventListener('click', e => {
                const btn = e.target.closest('button'); if (!btn) return;
                const id = parseInt(btn.closest('tr').dataset.id);
                schedState = schedState.filter(s => s.id !== id);
                renderSchedule();
            });

            // Custom GMT date & time picker for the status schedule
            const schedInput = document.getElementById('schedStart');
            const schedTrigger = document.getElementById('schedTrigger');
            const schedPop = document.getElementById('schedPop');
            const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
            const pad2 = n => String(n).padStart(2, '0');
            const dtp = { vy: 0, vm: 0, date: null, h: 0, mi: 0 };
            // Render the popup on <body> so no transformed/clipped ancestor can cut it off
            document.body.appendChild(schedPop);

            function fmtPicked(v) { // 'YYYY-MM-DDTHH:mm' -> '07 Oct 2026, 08:00 GMT'
                const [d, t] = v.split('T'), [y, m, dd] = d.split('-');
                return `${dd} ${MONTHS[+m - 1].substr(0, 3)} ${y}, ${t} GMT`;
            }
            function syncSchedPicker() {
                const has = !!schedInput.value;
                schedTrigger.classList.toggle('placeholder', !has);
                schedTrigger.querySelector('span').textContent = has ? fmtPicked(schedInput.value) : 'Select date & time';
            }
            function todayGmt() { return new Date().toISOString().substr(0, 10); }

            function renderPicker() {
                const first = new Date(Date.UTC(dtp.vy, dtp.vm, 1)).getUTCDay();
                const dim = new Date(Date.UTC(dtp.vy, dtp.vm + 1, 0)).getUTCDate();
                const prevDim = new Date(Date.UTC(dtp.vy, dtp.vm, 0)).getUTCDate();
                const today = todayGmt();
                let cells = '';
                for (let i = 0; i < 42; i++) {
                    let day = i - first + 1, y = dtp.vy, m = dtp.vm, out = false;
                    if (day < 1) { out = true; day = prevDim + day; m--; if (m < 0) { m = 11; y--; } }
                    else if (day > dim) { out = true; day -= dim; m++; if (m > 11) { m = 0; y++; } }
                    const iso = `${y}-${pad2(m + 1)}-${pad2(day)}`;
                    const cls = ['dtp-day', out ? 'out' : '', iso === today ? 'today' : '', iso === dtp.date ? 'sel' : ''].join(' ');
                    cells += `<button type="button" class="${cls}" data-day="${iso}" ${iso < today ? 'disabled' : ''}>${day}</button>`;
                }
                const hours = Array.from({ length: 24 }, (_, i) => `<option value="${i}" ${i === dtp.h ? 'selected' : ''}>${pad2(i)}</option>`).join('');
                const mins = Array.from({ length: 12 }, (_, i) => `<option value="${i * 5}" ${i * 5 === dtp.mi ? 'selected' : ''}>${pad2(i * 5)}</option>`).join('');
                const summary = dtp.date ? fmtPicked(`${dtp.date}T${pad2(dtp.h)}:${pad2(dtp.mi)}`) : 'No date selected';
                schedPop.innerHTML = `
                    <div class="dtp-head">
                        <button type="button" class="dtp-nav" data-nav="-1" aria-label="Previous month"><i class="fas fa-chevron-left"></i></button>
                        <div class="dtp-month">${MONTHS[dtp.vm]} ${dtp.vy}</div>
                        <button type="button" class="dtp-nav" data-nav="1" aria-label="Next month"><i class="fas fa-chevron-right"></i></button>
                    </div>
                    <div class="dtp-grid dtp-wd">${['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => `<span>${d}</span>`).join('')}</div>
                    <div class="dtp-grid">${cells}</div>
                    <div class="dtp-time"><i class="fas fa-clock"></i><span>Time (GMT)</span>
                        <select data-t="h">${hours}</select><b>:</b><select data-t="mi">${mins}</select>
                    </div>
                    <div class="dtp-presets">
                        <button type="button" data-preset="hour">In 1 hour</button>
                        <button type="button" data-preset="tomorrow">Tomorrow 00:00</button>
                        <button type="button" data-preset="monday">Next Monday</button>
                    </div>
                    <div class="dtp-foot"><button type="button" data-act="clear">Clear</button><span class="dtp-sum">${summary}</span><button type="button" class="primary" data-act="apply">Apply</button></div>`;
            }

            function placePicker() {
                const w = Math.min(304, window.innerWidth - 16);
                schedPop.style.width = w + 'px';
                const r = schedTrigger.getBoundingClientRect(), h = schedPop.offsetHeight || 420;
                let left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
                let top = r.bottom + 6;
                if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6);
                schedPop.style.left = left + 'px';
                schedPop.style.top = top + 'px';
            }
            function openPicker() {
                const v = schedInput.value, base = v ? new Date(v + ':00Z') : new Date();
                dtp.vy = base.getUTCFullYear(); dtp.vm = base.getUTCMonth();
                dtp.date = v ? v.split('T')[0] : null;
                dtp.h = v ? base.getUTCHours() : 0; dtp.mi = v ? base.getUTCMinutes() : 0;
                renderPicker();
                schedPop.classList.add('open');
                placePicker();
            }
            function closePicker() { schedPop.classList.remove('open'); }
            function setFromDate(d) {
                const m = d.getUTCMinutes(), up = (Math.ceil(m / 5) * 5) % 60, hAdj = Math.ceil(m / 5) * 5 >= 60 ? 1 : 0;
                const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours() + hAdj, up));
                dtp.date = x.toISOString().substr(0, 10); dtp.h = x.getUTCHours(); dtp.mi = x.getUTCMinutes();
                dtp.vy = x.getUTCFullYear(); dtp.vm = x.getUTCMonth();
            }

            schedTrigger.addEventListener('click', () => schedPop.classList.contains('open') ? closePicker() : openPicker());
            schedPop.addEventListener('click', e => {
                // The popup re-renders itself, which detaches the clicked button; stop the click here so the
                // document-level "click outside" handler doesn't mistake it for an outside click and close the popup.
                e.stopPropagation();
                const b = e.target.closest('button'); if (!b || b.disabled) return;
                if (b.dataset.nav) { dtp.vm += +b.dataset.nav; if (dtp.vm < 0) { dtp.vm = 11; dtp.vy--; } if (dtp.vm > 11) { dtp.vm = 0; dtp.vy++; } }
                else if (b.dataset.day) { dtp.date = b.dataset.day; const [y, m] = dtp.date.split('-'); dtp.vy = +y; dtp.vm = +m - 1; }
                else if (b.dataset.preset) {
                    const n = new Date();
                    if (b.dataset.preset === 'hour') setFromDate(new Date(n.getTime() + 3600000));
                    else if (b.dataset.preset === 'tomorrow') setFromDate(new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1)));
                    else setFromDate(new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + ((8 - n.getUTCDay()) % 7 || 7))));
                }
                else if (b.dataset.act === 'clear') { schedInput.value = ''; syncSchedPicker(); closePicker(); return; }
                else if (b.dataset.act === 'apply') {
                    if (!dtp.date) return showNotification('Please pick a date', 'error');
                    schedInput.value = `${dtp.date}T${pad2(dtp.h)}:${pad2(dtp.mi)}`;
                    syncSchedPicker(); closePicker(); return;
                }
                renderPicker();
            });
            schedPop.addEventListener('change', e => { const t = e.target.dataset.t; if (t) { dtp[t] = parseInt(e.target.value); renderPicker(); } });
            document.addEventListener('click', e => { if (!schedPop.contains(e.target) && !schedTrigger.contains(e.target)) closePicker(); });
            window.addEventListener('resize', closePicker);
            document.addEventListener('scroll', closePicker, true);

            // Duplicate aircraft: copies the configuration under a unique registration ("-COPY", "-COPY2", ...)
            let aircraftToDuplicate = null;
            function nextCopyReg(src) {
                const base = src.registration.replace(/-COPY\d*$/, '');
                let reg = base + '-COPY', n = 2;
                while (aircraftData.some(a => a.registration === reg)) reg = base + '-COPY' + (n++);
                return reg;
            }
            function askDuplicate(id) {
                const src = aircraftData.find(a => a.id === id);
                if (!src) return;
                aircraftToDuplicate = src;
                document.getElementById('duplicateMessage').textContent = `Create a copy of ${src.type} (${src.registration})? The copy keeps the same configuration and gets a new registration number.`;
                document.getElementById('duplicatePreview').innerHTML = `<div class="dp-col"><div class="dp-label">Original</div><div class="dp-reg">${src.registration}</div><div>${src.type} · ${src.seats} seats</div></div><i class="fas fa-arrow-right"></i><div class="dp-col dp-new"><div class="dp-label">New copy</div><div class="dp-reg">${nextCopyReg(src)}</div><div>${src.type} · ${src.seats} seats</div></div>`;
                document.getElementById('duplicateModal').classList.add('active');
            }
            function closeDuplicate() { document.getElementById('duplicateModal').classList.remove('active'); aircraftToDuplicate = null; }
            document.getElementById('confirmDuplicate').addEventListener('click', () => { if (aircraftToDuplicate) duplicateAircraft(aircraftToDuplicate.id); closeDuplicate(); });
            document.getElementById('cancelDuplicate').addEventListener('click', closeDuplicate);
            document.getElementById('closeDuplicateModal').addEventListener('click', closeDuplicate);
            document.getElementById('duplicateModal').addEventListener('click', e => { if (e.target.id === 'duplicateModal') closeDuplicate(); });
            function duplicateAircraft(id) {
                const src = aircraftData.find(a => a.id === id);
                if (!src) return;
                const reg = nextCopyReg(src);
                const newId = Math.max(...aircraftData.map(a => a.id)) + 1;
                aircraftData.unshift({ ...src, id: newId, registration: reg, cabins: getCabinsFor(src), restrictions: (src.restrictions || []).map(r => ({ ...r })), ssr: JSON.parse(JSON.stringify(src.ssr || [])), ssrReplace: !!src.ssrReplace, statusSchedule: (src.statusSchedule || []).map(s => ({ ...s })), statusProcessed: [] });
                activityLogs.unshift({ timestamp: new Date().toISOString().replace('T',' ').substr(0,19), action: "create", aircraft: src.type, registration: reg, user: "Admin User", details: "Duplicated from " + src.registration });
                saveData();
                currentPage = 1;
                renderFullTable();
                renderSplitTable();
                showNotification('Aircraft duplicated as ' + reg + '. Open Edit to adjust it.', 'success');
            }

            // Save aircraft
            function saveAircraft() {
                {
                    if (!aircraftTypeSelect.value) return showNotification('Please select an aircraft type', 'error');
                    if (!aircraftCodeInput.value) return showNotification('Please enter aircraft code', 'error');
                    if (!registrationNumber.value) return showNotification('Please enter registration number', 'error');
                    if (!airlineCode.value) return showNotification('Please enter airline code', 'error');
                    if (aircraftData.some(a => a.registration === registrationNumber.value.trim() && a.id !== currentEditId)) return showNotification('This registration number already exists', 'error');
                }
                if (!aircraftStatus.value) return showNotification('Please select aircraft status', 'error');
                if (!totalSeats.value) return showNotification('Please enter total seats', 'error');

                if (!cabinState.length) return showNotification('Please add at least one cabin', 'error');
                if (editingCabinId !== null) return showNotification('Please save or cancel the open cabin first', 'error');
                const allocated = getAllocatedSeats();
                if (allocated > parseInt(totalSeats.value)) return showNotification(`Cabin seats (${allocated}) exceed the aircraft capacity (${totalSeats.value})`, 'error');
                if (editingRestrictionId !== null) return showNotification('Please save or cancel the open passenger type constraint first', 'error');
                if (document.getElementById('ssrEditor').style.display === 'block') return showNotification('Please save or cancel the open SSR stock entry first', 'error');
                const cabins = cabinState.map(c => ({ cabin: c.cabin, seats: c.seats, created: c.created, by: c.by }));

                const typeDisplayMap = { '737-800':'Boeing 737-800','A380':'Airbus A380-800 Passenger','A320':'Airbus A320-200','777-300ER':'Boeing 777-300ER','787-9':'Boeing 787-9 Dreamliner','A350':'Airbus A350-900','737-MAX8':'Boeing 737 MAX 8','A321neo':'Airbus A321neo','747-8i':'Boeing 747-8i','A330':'Airbus A330-300','ATR72-600':'ATR 72-600','DHC8-Q400':'DHC8-Q400','A310':'Airbus A310-200 Passenger' };
                const selectedOption = aircraftTypeSelect.options[aircraftTypeSelect.selectedIndex];
                const aircraftType = (selectedOption && selectedOption.text !== 'Select aircraft type') ? selectedOption.text : (typeDisplayMap[aircraftTypeSelect.value] || aircraftTypeSelect.value);

                if (isEditMode && currentEditId) {
                    const idx = aircraftData.findIndex(a => a.id === currentEditId);
                    if (idx !== -1) {
                        aircraftData[idx] = { ...aircraftData[idx], type: aircraftType, code: aircraftCodeInput.value, registration: registrationNumber.value.trim(), airline: airlineCode.value, seats: parseInt(totalSeats.value), jumpSeats: parseInt(jumpSeats.value)||0, status: aircraftStatus.value, cabins, restrictions: restrictions.map(r => ({ ...r })), ssr: ssrState, ssrReplace: ssrReplace.checked, statusSchedule: schedState.map(s => ({ ...s })), statusProcessed: procState.map(p => ({ ...p })) };
                        activityLogs.unshift({ timestamp: new Date().toISOString().replace('T',' ').substr(0,19), action: "update", aircraft: aircraftData[idx].type, registration: aircraftData[idx].registration, user: "Admin User", details: "Updated aircraft configuration" });
                        showNotification('Aircraft updated successfully!', 'success');
                    }
                } else {
                    const newId = aircraftData.length ? Math.max(...aircraftData.map(a=>a.id)) + 1 : 1;
                    aircraftData.unshift({ id: newId, type: aircraftType, code: aircraftCodeInput.value, registration: registrationNumber.value, airline: airlineCode.value, seats: parseInt(totalSeats.value), jumpSeats: parseInt(jumpSeats.value)||0, status: aircraftStatus.value, cabins, restrictions: restrictions.map(r => ({ ...r })), ssr: ssrState, ssrReplace: ssrReplace.checked, statusSchedule: schedState.map(s => ({ ...s })), statusProcessed: procState.map(p => ({ ...p })) });
                    activityLogs.unshift({ timestamp: new Date().toISOString().replace('T',' ').substr(0,19), action: "create", aircraft: aircraftType, registration: registrationNumber.value, user: "Admin User", details: "Added new aircraft to inventory" });
                    showNotification('New aircraft added successfully!', 'success');
                }

                saveData(); // persist
                currentPage = 1;
                renderFullTable();
                renderSplitTable();
                closeForm();
            }

            // Delete
            confirmDeleteBtn.addEventListener('click', () => {
                if (aircraftToDelete) {
                    const idx = aircraftData.findIndex(a => a.id === aircraftToDelete.id);
                    if (idx !== -1) {
                        const deleted = aircraftData[idx];
                        activityLogs.unshift({ timestamp: new Date().toISOString().replace('T',' ').substr(0,19), action: "delete", aircraft: deleted.type, registration: deleted.registration, user: "Admin User", details: "Removed from aircraft list" });
                        aircraftData.splice(idx, 1);
                        saveData();
                        renderFullTable(); renderSplitTable();
                        showNotification('Aircraft deleted successfully!', 'success');
                    }
                    deleteModal.classList.remove('active');
                    aircraftToDelete = null;
                }
            });

            // Activity log
            let logActiveFilter = 'all';
            let logSearchQuery = '';

            const logFilterIcons = { create: 'fa-plus-circle', update: 'fa-pen', delete: 'fa-trash' };
            const logActionLabels = { create: 'CREATED', update: 'UPDATED', delete: 'DELETED' };

            function renderLogTimeline() {
                const timeline = document.getElementById('logTimeline');
                const countText = document.getElementById('logCountText');
                if (!timeline) return;

                const filtered = activityLogs.filter(log => {
                    const matchFilter = logActiveFilter === 'all' || log.action === logActiveFilter;
                    const q = logSearchQuery.toLowerCase();
                    const matchSearch = !q || log.aircraft.toLowerCase().includes(q) || log.registration.toLowerCase().includes(q) || log.user.toLowerCase().includes(q) || log.details.toLowerCase().includes(q);
                    return matchFilter && matchSearch;
                });

                if (filtered.length === 0) {
                    timeline.innerHTML = `<div class="log-empty"><i class="fas fa-inbox"></i><p>No log entries found</p></div>`;
                    countText.textContent = '0 entries';
                    return;
                }

                countText.textContent = `${filtered.length} entr${filtered.length === 1 ? 'y' : 'ies'}`;
                timeline.innerHTML = filtered.map((log, i) => {
                    const icon = logFilterIcons[log.action] || 'fa-circle';
                    const badge = logActionLabels[log.action] || log.action.toUpperCase();
                    const cls = log.action;
                    return `
                    <div class="log-entry" style="animation-delay:${i * 0.04}s">
                        <div class="log-entry-icon ${cls}"><i class="fas ${icon}"></i></div>
                        <div class="log-entry-body">
                            <div class="log-entry-top">
                                <span class="log-badge ${cls}">${badge}</span>
                                <span class="log-entry-aircraft">${log.aircraft}</span>
                                <span class="log-entry-reg">${log.registration}</span>
                            </div>
                            <div class="log-entry-detail">${log.details}</div>
                            <div class="log-entry-meta">
                                <span class="log-meta-item"><i class="fas fa-user"></i>${log.user}</span>
                                <span class="log-meta-item"><i class="fas fa-clock"></i>${log.timestamp}</span>
                            </div>
                        </div>
                    </div>`;
                }).join('');
            }

            function updateActivityLog() {
                // Stats
                const counts = { create: 0, update: 0, delete: 0 };
                activityLogs.forEach(l => { if (counts[l.action] !== undefined) counts[l.action]++; });
                document.getElementById('statCreate').textContent = counts.create;
                document.getElementById('statUpdate').textContent = counts.update;
                document.getElementById('statDelete').textContent = counts.delete;

                // Filter tab listeners
                document.querySelectorAll('.log-filter-tab').forEach(btn => {
                    btn.onclick = () => {
                        logActiveFilter = btn.dataset.filter;
                        document.querySelectorAll('.log-filter-tab').forEach(b => b.className = 'log-filter-tab');
                        btn.classList.add(logActiveFilter === 'all' ? 'active-all' : `active-${logActiveFilter}`);
                        renderLogTimeline();
                    };
                });

                // Search listener (use distinct variable name to avoid shadowing outer searchInput)
                const logSearchInput = document.getElementById('logSearchInput');
                if (logSearchInput) {
                    logSearchInput.oninput = () => { logSearchQuery = logSearchInput.value; renderLogTimeline(); };
                    logSearchInput.value = logSearchQuery;
                }

                const exportLogBtn = document.getElementById('exportLogBtn');
                if (exportLogBtn) {
                    exportLogBtn.onclick = () => {
                        try {
                            const data = activityLogs.map(l => ({ Timestamp: l.timestamp, Action: l.action.toUpperCase(), Aircraft: l.aircraft, Registration: l.registration, User: l.user, Details: l.details }));
                            const ws = XLSX.utils.json_to_sheet(data);
                            const wb = XLSX.utils.book_new();
                            XLSX.utils.book_append_sheet(wb, ws, 'Activity Log');
                            XLSX.writeFile(wb, `Activity_Log_${new Date().toISOString().slice(0,10)}.xlsx`);
                            showNotification('Log exported successfully!', 'success');
                        } catch(e) { showNotification('Error exporting log', 'error'); }
                    };
                }

                renderLogTimeline();
            }

            // Export
            function exportToExcel() {
                try {
                    const exportData = filteredData.map(a => ({ 'Aircraft Type': a.type, 'Aircraft Code': a.code, Registration: a.registration, Airline: a.airline, 'Total Seats': a.seats, 'Jump Seats': a.jumpSeats, Status: STATUS_LABELS[a.status] || a.status }));
                    const ws = XLSX.utils.json_to_sheet(exportData);
                    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Aircraft List');
                    XLSX.writeFile(wb, `Aircraft_List_${new Date().toISOString().slice(0,19).replace(/:/g,'-')}.xlsx`);
                    showNotification('Data exported successfully!', 'success');
                } catch (e) { showNotification('Error exporting data', 'error'); }
            }

            // Notification
            function showNotification(msg, type) {
                const notif = document.createElement('div');
                notif.className = `notification ${type}`;
                notif.style.cssText = `position:fixed; top:100px; right:20px; padding:15px 20px; background-color:${type==='success'?'#10b981':'#ef4444'}; color:white; border-radius:6px; box-shadow:0 4px 12px rgba(0,0,0,0.15); z-index:1200; animation:slideIn 0.3s ease; font-weight:500; max-width:300px;`;
                notif.innerHTML = `<div style="display:flex; align-items:center; gap:10px;"><i class="fas ${type==='success'?'fa-check-circle':'fa-exclamation-circle'}"></i><span>${msg}</span></div>`;
                document.body.appendChild(notif);
                setTimeout(() => { notif.style.animation = 'slideOut 0.3s ease'; setTimeout(() => notif.remove(), 300); }, 3000);
            }

            // Event listeners
            document.getElementById('sidebarToggle').addEventListener('click', (e) => {
                e.preventDefault(); document.getElementById('sidebar').classList.toggle('collapsed');
                const icon = e.currentTarget.querySelector('i');
                if (document.getElementById('sidebar').classList.contains('collapsed')) { icon.classList.remove('fa-chevron-left'); icon.classList.add('fa-chevron-right'); }
                else { icon.classList.remove('fa-chevron-right'); icon.classList.add('fa-chevron-left'); }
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
            document.getElementById('adminButton').addEventListener('click', () => window.location.href = '../PSS Admin Module/homepage.html');

            searchInput.addEventListener('input', () => { currentPage = 1; renderFullTable(); });
            statusFilter.addEventListener('change', () => { currentPage = 1; renderFullTable(); });
            splitSearchInput.addEventListener('input', () => { splitCurrentPage = 1; renderSplitTable(); });
            splitStatusFilter.addEventListener('change', () => { splitCurrentPage = 1; renderSplitTable(); });

            firstPageBtn.addEventListener('click', () => { if (currentPage > 1) { currentPage = 1; renderFullTable(); } });
            prevPageBtn.addEventListener('click', () => { if (currentPage > 1) { currentPage--; renderFullTable(); } });
            nextPageBtn.addEventListener('click', () => { const total = Math.ceil(filteredData.length/rowsPerPage); if (currentPage < total) { currentPage++; renderFullTable(); } });
            lastPageBtn.addEventListener('click', () => { const total = Math.ceil(filteredData.length/rowsPerPage); if (currentPage < total) { currentPage = total; renderFullTable(); } });
            pageInput.addEventListener('change', function() { let p = parseInt(this.value); const total = Math.ceil(filteredData.length/rowsPerPage); if (isNaN(p) || p<1) p=1; else if (p>total) p=total; currentPage = p; renderFullTable(); });

            splitFirstPageBtn.addEventListener('click', () => { if (splitCurrentPage > 1) { splitCurrentPage = 1; renderSplitTable(); } });
            splitPrevPageBtn.addEventListener('click', () => { if (splitCurrentPage > 1) { splitCurrentPage--; renderSplitTable(); } });
            splitNextPageBtn.addEventListener('click', () => { const total = Math.ceil(splitFilteredData.length/rowsPerPage); if (splitCurrentPage < total) { splitCurrentPage++; renderSplitTable(); } });
            splitLastPageBtn.addEventListener('click', () => { const total = Math.ceil(splitFilteredData.length/rowsPerPage); if (splitCurrentPage < total) { splitCurrentPage = total; renderSplitTable(); } });
            splitPageInput.addEventListener('change', function() { let p = parseInt(this.value); const total = Math.ceil(splitFilteredData.length/rowsPerPage); if (isNaN(p) || p<1) p=1; else if (p>total) p=total; splitCurrentPage = p; renderSplitTable(); });

            cancelDeleteBtn.addEventListener('click', () => { deleteModal.classList.remove('active'); aircraftToDelete = null; });
            closeDeleteModal.addEventListener('click', () => { deleteModal.classList.remove('active'); aircraftToDelete = null; });

            // Connect split container buttons
            if (splitAddAircraftBtn) splitAddAircraftBtn.addEventListener('click', () => openForm('add'));
            if (splitActivityLogBtn) splitActivityLogBtn.addEventListener('click', () => { updateActivityLog(); activityLogModal.classList.add('active'); });
            
            activityLogBtn.addEventListener('click', () => { updateActivityLog(); activityLogModal.classList.add('active'); });
            closeLogModal.addEventListener('click', () => { document.getElementById('activityLogModal').classList.remove('active'); });

            addAircraftBtn.addEventListener('click', () => openForm('add'));
            closeFormBtn.addEventListener('click', closeForm);
            cancelFormBtn.addEventListener('click', closeForm);
            saveFormBtn.addEventListener('click', saveAircraft);
            addCabinBtn.addEventListener('click', () => { editingCabinId = 'new'; renderCabins(); });
            totalSeats.addEventListener('input', updateSeatAllocation);

            // Initial render
            renderFullTable();
            renderSplitTable();
            initializeCabinConfiguration();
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
