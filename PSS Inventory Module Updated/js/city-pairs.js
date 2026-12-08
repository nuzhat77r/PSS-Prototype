// Load data from localStorage or initialize with default data
        function loadDataFromStorage() {
            const savedData = localStorage.getItem('cityPairsData');
            const savedLogs = localStorage.getItem('activityLogs');
            const savedNextId = localStorage.getItem('nextId');
            
            if (savedData) {
                try {
                    const parsedData = JSON.parse(savedData);
                    if (Array.isArray(parsedData) && parsedData.length > 0) {
                        return parsedData;
                    }
                } catch (e) {
                    console.error('Error parsing saved city pairs data:', e);
                }
            }
            return null;
        }

        // Save data to localStorage
        function saveDataToStorage() {
            localStorage.setItem('cityPairsData', JSON.stringify(cityPairsData));
            localStorage.setItem('activityLogs', JSON.stringify(activityLogs));
            localStorage.setItem('nextId', nextId.toString());
        }

        // Helper function to safely split airport string
        function getAirportInfo(airportString) {
            if (!airportString || typeof airportString !== 'string') {
                return { code: '-', name: 'Not specified' };
            }
            
            const parts = airportString.split(' - ');
            if (parts.length >= 2) {
                return {
                    code: parts[0],
                    name: parts.slice(1).join(' - ')
                };
            }
            return {
                code: airportString,
                name: airportString
            };
        }

        // US-BANGLA AIRLINES - 20 City Pairs (5 Domestic + 15 International)
        let cityPairsData = [
            // ── SHUFFLED: Domestic & International Mixed ──────────────────────────────
            { id: 1,   departure: "DXB - Dubai",          connecting: "CGP - Chattogram",   arrival: "DAC - Dhaka",         apis: "APIS UAE",                   level: 5, distanceKm: 3849, distanceMiles: 2392, mpm: 4234, tpm: 3849, market: "International", ffpMiles: 750,  idCardMandatory: true,  displayedIdCard: "Passport",    dobMandatory: true,  nationalityMandatory: true,  legUsedForInterline: true,  displaySearchCriteria: true, displaySearchResults: true, displayETicket: true, language: "English", message: "Via CGP" },
            { id: 2,   departure: "CGP - Chattogram",     connecting: "",                   arrival: "DAC - Dhaka",         apis: "Not Activated",              level: 1, distanceKm: 263,  distanceMiles: 163,  mpm: 263,  tpm: 263,  market: "Domestic",      ffpMiles: 50,   idCardMandatory: true,  displayedIdCard: "National ID", dobMandatory: false, nationalityMandatory: false, legUsedForInterline: false, displaySearchCriteria: true, displaySearchResults: true, displayETicket: true, language: "English", message: "" },
            { id: 3,  departure: "KUL - Kuala Lumpur",   connecting: "CGP - Chattogram",   arrival: "DAC - Dhaka",         apis: "APIS Malaysia",              level: 5, distanceKm: 4439, distanceMiles: 2759, mpm: 4883, tpm: 4439, market: "International", ffpMiles: 850,  idCardMandatory: true,  displayedIdCard: "Passport",    dobMandatory: true,  nationalityMandatory: true,  legUsedForInterline: true,  displaySearchCriteria: true, displaySearchResults: true, displayETicket: true, language: "English", message: "Via CGP" },
            { id: 4,   departure: "DAC - Dhaka",          connecting: "",                   arrival: "ZYL - Sylhet",        apis: "Not Activated",              level: 1, distanceKm: 242,  distanceMiles: 150,  mpm: 242,  tpm: 242,  market: "Domestic",      ffpMiles: 45,   idCardMandatory: true,  displayedIdCard: "National ID", dobMandatory: false, nationalityMandatory: false, legUsedForInterline: false, displaySearchCriteria: true, displaySearchResults: true, displayETicket: true, language: "English", message: "" },
            { id: 5,   departure: "MCT - Muscat",         connecting: "DXB - Dubai",        arrival: "DAC - Dhaka",         apis: "APIS Oman Outbound",         level: 5, distanceKm: 3638, distanceMiles: 2261, mpm: 4002, tpm: 3638, market: "International", ffpMiles: 700,  idCardMandatory: true,  displayedIdCard: "Passport",    dobMandatory: true,  nationalityMandatory: true,  legUsedForInterline: true,  displaySearchCriteria: true, displaySearchResults: true, displayETicket: true, language: "English", message: "Via DXB" },
            { id: 6,   departure: "DAC - Dhaka",          connecting: "",                   arrival: "CXB - Cox's Bazar",   apis: "Not Activated",              level: 1, distanceKm: 396,  distanceMiles: 246,  mpm: 396,  tpm: 396,  market: "Domestic",      ffpMiles: 75,   idCardMandatory: true,  displayedIdCard: "National ID", dobMandatory: false, nationalityMandatory: false, legUsedForInterline: false, displaySearchCriteria: true, displaySearchResults: true, displayETicket: true, language: "English", message: "" },
            { id: 7,  departure: "DAC - Dhaka",          connecting: "CXB - Cox's Bazar",  arrival: "CCU - Kolkata",       apis: "APIS India Inbound",         level: 5, distanceKm: 361,  distanceMiles: 224,  mpm: 397,  tpm: 361,  market: "International", ffpMiles: 80,   idCardMandatory: true,  displayedIdCard: "Passport",    dobMandatory: false, nationalityMandatory: true,  legUsedForInterline: false, displaySearchCriteria: true, displaySearchResults: true, displayETicket: true, language: "English", message: "Via CXB" },
            { id: 8,  departure: "JED - Jeddah",         connecting: "DXB - Dubai",        arrival: "DAC - Dhaka",         apis: "APIS Saudi Arabia OutBound", level: 8, distanceKm: 5367, distanceMiles: 3336, mpm: 5904, tpm: 5367, market: "International", ffpMiles: 1000, idCardMandatory: true,  displayedIdCard: "Passport",    dobMandatory: true,  nationalityMandatory: true,  legUsedForInterline: true,  displaySearchCriteria: true, displaySearchResults: true, displayETicket: true, language: "English", message: "Via DXB" },
            { id: 9,   departure: "DAC - Dhaka",          connecting: "",                   arrival: "JSR - Jessore",       apis: "Not Activated",              level: 1, distanceKm: 174,  distanceMiles: 108,  mpm: 174,  tpm: 174,  market: "Domestic",      ffpMiles: 35,   idCardMandatory: true,  displayedIdCard: "National ID", dobMandatory: false, nationalityMandatory: false, legUsedForInterline: false, displaySearchCriteria: true, displaySearchResults: true, displayETicket: true, language: "English", message: "" },
            { id: 10,  departure: "SIN - Singapore",      connecting: "ZYL - Sylhet",       arrival: "DAC - Dhaka",         apis: "APIS Singapore Outbound",    level: 5, distanceKm: 4469, distanceMiles: 2777, mpm: 4916, tpm: 4469, market: "International", ffpMiles: 860,  idCardMandatory: true,  displayedIdCard: "Passport",    dobMandatory: true,  nationalityMandatory: true,  legUsedForInterline: true,  displaySearchCriteria: true, displaySearchResults: true, displayETicket: true, language: "English", message: "Via ZYL" },
            { id: 11,   departure: "DAC - Dhaka",          connecting: "",                   arrival: "CGP - Chattogram",    apis: "Not Activated",              level: 1, distanceKm: 263,  distanceMiles: 163,  mpm: 263,  tpm: 263,  market: "Domestic",      ffpMiles: 50,   idCardMandatory: true,  displayedIdCard: "National ID", dobMandatory: false, nationalityMandatory: false, legUsedForInterline: false, displaySearchCriteria: true, displaySearchResults: true, displayETicket: true, language: "English", message: "" },
            { id: 12,  departure: "DAC - Dhaka",          connecting: "JSR - Jessore",      arrival: "DEL - Delhi",         apis: "APIS India Inbound",         level: 5, distanceKm: 1340, distanceMiles: 833,  mpm: 1474, tpm: 1340, market: "International", ffpMiles: 260,  idCardMandatory: true,  displayedIdCard: "Passport",    dobMandatory: false, nationalityMandatory: true,  legUsedForInterline: true,  displaySearchCriteria: true, displaySearchResults: true, displayETicket: true, language: "English", message: "Via JSR" },
            { id: 13,   departure: "DAC - Dhaka",          connecting: "DXB - Dubai",        arrival: "MCT - Muscat",        apis: "APIS Oman Inbound",          level: 5, distanceKm: 3638, distanceMiles: 2261, mpm: 4002, tpm: 3638, market: "International", ffpMiles: 700,  idCardMandatory: true,  displayedIdCard: "Passport",    dobMandatory: true,  nationalityMandatory: true,  legUsedForInterline: true,  displaySearchCriteria: true, displaySearchResults: true, displayETicket: true, language: "English", message: "Via DXB" },
            { id: 14,  departure: "DAC - Dhaka",          connecting: "CXB - Cox's Bazar",  arrival: "BKK - Bangkok",       apis: "APIS Thailand Destination",  level: 5, distanceKm: 1805, distanceMiles: 1122, mpm: 1986, tpm: 1805, market: "International", ffpMiles: 350,  idCardMandatory: true,  displayedIdCard: "Passport",    dobMandatory: true,  nationalityMandatory: true,  legUsedForInterline: false, displaySearchCriteria: true, displaySearchResults: true, displayETicket: true, language: "English", message: "Via CXB" },
            { id: 15,  departure: "DEL - Delhi",          connecting: "JSR - Jessore",      arrival: "DAC - Dhaka",         apis: "APIS India Outbound",        level: 5, distanceKm: 1340, distanceMiles: 833,  mpm: 1474, tpm: 1340, market: "International", ffpMiles: 260,  idCardMandatory: true,  displayedIdCard: "Passport",    dobMandatory: false, nationalityMandatory: true,  legUsedForInterline: true,  displaySearchCriteria: true, displaySearchResults: true, displayETicket: true, language: "English", message: "Via JSR" },
            { id: 16,  departure: "DAC - Dhaka",          connecting: "DXB - Dubai",        arrival: "JED - Jeddah",        apis: "APIS Saudi Arabia Inbound",  level: 8, distanceKm: 5367, distanceMiles: 3336, mpm: 5904, tpm: 5367, market: "International", ffpMiles: 1000, idCardMandatory: true,  displayedIdCard: "Passport",    dobMandatory: true,  nationalityMandatory: true,  legUsedForInterline: true,  displaySearchCriteria: true, displaySearchResults: true, displayETicket: true, language: "English", message: "Via DXB" },
            { id: 17,  departure: "DAC - Dhaka",          connecting: "ZYL - Sylhet",       arrival: "SIN - Singapore",     apis: "APIS Singapore Inbound",     level: 5, distanceKm: 4469, distanceMiles: 2777, mpm: 4916, tpm: 4469, market: "International", ffpMiles: 860,  idCardMandatory: true,  displayedIdCard: "Passport",    dobMandatory: true,  nationalityMandatory: true,  legUsedForInterline: true,  displaySearchCriteria: true, displaySearchResults: true, displayETicket: true, language: "English", message: "Via ZYL" },
            { id: 18,   departure: "DAC - Dhaka",          connecting: "CGP - Chattogram",   arrival: "DXB - Dubai",         apis: "APIS UAE",                   level: 5, distanceKm: 3849, distanceMiles: 2392, mpm: 4234, tpm: 3849, market: "International", ffpMiles: 750,  idCardMandatory: true,  displayedIdCard: "Passport",    dobMandatory: true,  nationalityMandatory: true,  legUsedForInterline: true,  displaySearchCriteria: true, displaySearchResults: true, displayETicket: true, language: "English", message: "Via CGP" },
            { id: 19,  departure: "CCU - Kolkata",        connecting: "CXB - Cox's Bazar",  arrival: "DAC - Dhaka",         apis: "APIS India Outbound",        level: 5, distanceKm: 361,  distanceMiles: 224,  mpm: 397,  tpm: 361,  market: "International", ffpMiles: 80,   idCardMandatory: true,  displayedIdCard: "Passport",    dobMandatory: false, nationalityMandatory: true,  legUsedForInterline: false, displaySearchCriteria: true, displaySearchResults: true, displayETicket: true, language: "English", message: "Via CXB" },
            { id: 20,  departure: "DAC - Dhaka",          connecting: "CGP - Chattogram",   arrival: "KUL - Kuala Lumpur",  apis: "APIS Malaysia",              level: 5, distanceKm: 4439, distanceMiles: 2759, mpm: 4883, tpm: 4439, market: "International", ffpMiles: 850,  idCardMandatory: true,  displayedIdCard: "Passport",    dobMandatory: true,  nationalityMandatory: true,  legUsedForInterline: true,  displaySearchCriteria: true, displaySearchResults: true, displayETicket: true, language: "English", message: "Via CGP" }
        ];

        let activityLogs = [
            { id: 1,  type: "create", cityPair: "DAC -> CGP", user: "Admin",       timestamp: "2025-01-05 09:00:00", details: "Created domestic city pair DAC to CGP" },
            { id: 2,  type: "create", cityPair: "DAC -> CXB", user: "Admin",       timestamp: "2025-01-05 09:10:00", details: "Created domestic city pair DAC to CXB" },
            { id: 3,  type: "create", cityPair: "DAC -> DXB", user: "Super Admin", timestamp: "2025-01-06 10:15:00", details: "Created international city pair DAC to DXB via CGP" },
            { id: 4,  type: "update", cityPair: "DAC -> KUL", user: "Admin",       timestamp: "2025-01-08 11:30:00", details: "Updated APIS status to APIS Malaysia" },
            { id: 5,  type: "create", cityPair: "DAC -> JED", user: "Admin",       timestamp: "2025-01-10 09:00:00", details: "Created international city pair DAC to JED via DXB" },
            { id: 6,  type: "update", cityPair: "DAC -> MCT", user: "Admin",       timestamp: "2025-01-12 14:20:00", details: "Updated MPM and TPM distance values for MCT route" },
            { id: 7,  type: "create", cityPair: "DAC -> SIN", user: "Super Admin", timestamp: "2025-01-14 09:00:00", details: "Created international city pair DAC to SIN via ZYL" },
            { id: 8,  type: "update", cityPair: "DAC -> BKK", user: "Admin",       timestamp: "2025-01-16 13:45:00", details: "Updated APIS Thailand Destination status" },
            { id: 9,  type: "create", cityPair: "DAC -> ZYL", user: "Admin",       timestamp: "2025-01-18 08:40:00", details: "Created domestic city pair DAC to ZYL" },
            { id: 10, type: "update", cityPair: "DAC -> DEL", user: "Admin",       timestamp: "2025-01-20 12:25:00", details: "Updated APIS India Inbound status for DEL route" }
        ];

        let nextId = 56;
        let cityPairToDelete = null;
        let currentPage = 1;
        const rowsPerPage = 20;
        let filteredData = [];

        // Initialize the table
        function initializeTable() {
            const tableBody = document.getElementById('tableBody');
            if (!tableBody) {
                console.error('Table body element not found!');
                return;
            }
            
            tableBody.innerHTML = '';
            
            // Apply filters
            applyFilters();
            
            // Calculate pagination
            const totalPages = Math.ceil(filteredData.length / rowsPerPage);
            const startIndex = (currentPage - 1) * rowsPerPage;
            const endIndex = Math.min(startIndex + rowsPerPage, filteredData.length);
            const pageData = filteredData.slice(startIndex, endIndex);
            
            // Populate table with Connecting column BEFORE Arrival column
            pageData.forEach(cityPair => {
                const departureInfo = getAirportInfo(cityPair.departure);
                const arrivalInfo = getAirportInfo(cityPair.arrival);
                const connectingInfo = getAirportInfo(cityPair.connecting);
                
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>
                        <div class="airport-info">
                            <span class="airport-code">${departureInfo.code}</span>
                            <span class="airport-separator">-</span>
                            <span class="airport-name">${departureInfo.name}</span>
                        </div>
                    </td>
                    <td>
                        <div class="airport-info">
                            <span class="airport-code">${connectingInfo.code}</span>
                            <span class="airport-separator">-</span>
                            <span class="airport-name">${connectingInfo.name}</span>
                        </div>
                    </td>
                    <td>
                        <div class="airport-info">
                            <span class="airport-code">${arrivalInfo.code}</span>
                            <span class="airport-separator">-</span>
                            <span class="airport-name">${arrivalInfo.name}</span>
                        </div>
                    </td>
                    <td>
                        <span class="apis-text">${cityPair.apis || 'Not Activated'}</span>
                    </td>
                    <td>${cityPair.level || 1}</td>
                    <td>${(cityPair.distanceKm || 0).toLocaleString()}</td>
                    <td>${(cityPair.distanceMiles || 0).toLocaleString()}</td>
                    <td>
                        <span class="numeric-text">${cityPair.mpm || 1}</span>
                    </td>
                    <td>
                        <span class="numeric-text">${cityPair.tpm || 1}</span>
                    </td>
                    <td>
                        <span class="market-text">${cityPair.market || 'Not specified'}</span>
                    </td>
                    <td>
                        <div class="action-cell">
                            <button class="action-btn action-btn-edit" data-id="${cityPair.id}" title="Edit">
                                <i class="fa-solid fa-pencil"></i>
                            </button>
                            <button class="action-btn action-btn-delete" data-id="${cityPair.id}" title="Delete">
                                <i class="fa-solid fa-trash"></i>
                            </button>
                        </div>
                    </td>
                `;
                tableBody.appendChild(row);
            });
            
            // Update entries count (the small number next to the table)
            const entriesCountElement = document.getElementById('entriesCount');
            if (entriesCountElement) {
                entriesCountElement.textContent = filteredData.length;
            }
            
            // Update pagination info
            updatePaginationInfo();
            updatePageNumbers();
            
            // Re-attach event listeners
            attachEventListeners();
        }

        // Apply filters
        function applyFilters() {
            filteredData = [...cityPairsData];
            
            // Get filter values safely
            const departureFilter = document.getElementById('departureFilter') ? document.getElementById('departureFilter').value.toLowerCase() : '';
            const arrivalFilter = document.getElementById('arrivalFilter') ? document.getElementById('arrivalFilter').value.toLowerCase() : '';
            const connectingFilter = document.getElementById('connectingFilter') ? document.getElementById('connectingFilter').value.toLowerCase() : '';
            const apisFilter = document.getElementById('apisFilter') ? document.getElementById('apisFilter').value : '';
            const levelMin = document.getElementById('levelMin') ? document.getElementById('levelMin').value : '';
            const levelMax = document.getElementById('levelMax') ? document.getElementById('levelMax').value : '';
            const marketFilter = document.getElementById('marketFilter') ? document.getElementById('marketFilter').value : '';
            
            if (departureFilter) {
                filteredData = filteredData.filter(cityPair => 
                    cityPair.departure && cityPair.departure.toLowerCase().includes(departureFilter)
                );
            }
            
            if (arrivalFilter) {
                filteredData = filteredData.filter(cityPair => 
                    cityPair.arrival && cityPair.arrival.toLowerCase().includes(arrivalFilter)
                );
            }
            
            if (connectingFilter) {
                filteredData = filteredData.filter(cityPair => 
                    cityPair.connecting && cityPair.connecting.toLowerCase().includes(connectingFilter)
                );
            }
            
            if (apisFilter) {
                filteredData = filteredData.filter(cityPair => cityPair.apis === apisFilter);
            }
            
            if (levelMin) {
                filteredData = filteredData.filter(cityPair => cityPair.level >= parseInt(levelMin));
            }
            
            if (levelMax) {
                filteredData = filteredData.filter(cityPair => cityPair.level <= parseInt(levelMax));
            }
            
            if (marketFilter) {
                filteredData = filteredData.filter(cityPair => cityPair.market === marketFilter);
            }
        }

        // Update pagination info
        function updatePaginationInfo() {
            const totalItems = filteredData.length;
            const totalPages = Math.ceil(totalItems / rowsPerPage);
            const startItem = totalItems > 0 ? (currentPage - 1) * rowsPerPage + 1 : 0;
            const endItem = Math.min(currentPage * rowsPerPage, totalItems);
            
            const pageInfoElement = document.getElementById('pageInfo');
            if (pageInfoElement) {
                pageInfoElement.textContent = `Showing ${startItem} to ${endItem} of ${totalItems} entries`;
            }
            
            // Update button states
            const firstPageBtn = document.getElementById('firstPage');
            const prevPageBtn = document.getElementById('prevPage');
            const nextPageBtn = document.getElementById('nextPage');
            const lastPageBtn = document.getElementById('lastPage');
            
            if (firstPageBtn) firstPageBtn.disabled = currentPage === 1 || totalItems === 0;
            if (prevPageBtn) prevPageBtn.disabled = currentPage === 1 || totalItems === 0;
            if (nextPageBtn) nextPageBtn.disabled = currentPage === totalPages || totalPages === 0;
            if (lastPageBtn) lastPageBtn.disabled = currentPage === totalPages || totalPages === 0;
            
            const pageInput = document.getElementById('pageInput');
            if (pageInput) {
                pageInput.value = currentPage;
                pageInput.max = totalPages || 1;
            }
        }

        // Update page numbers
        function updatePageNumbers() {
            const totalPages = Math.ceil(filteredData.length / rowsPerPage);
            const pageNumbersContainer = document.getElementById('pageNumbers');
            if (!pageNumbersContainer) return;
            
            pageNumbersContainer.innerHTML = '';
            
            if (totalPages <= 1 || filteredData.length === 0) return;
            
            addPageNumber(1);
            
            let startPage = Math.max(2, currentPage - 1);
            let endPage = Math.min(totalPages - 1, currentPage + 1);
            
            if (startPage > 2) {
                pageNumbersContainer.innerHTML += '<span class="page-number">...</span>';
            }
            
            for (let i = startPage; i <= endPage; i++) {
                if (i !== 1 && i !== totalPages) {
                    addPageNumber(i);
                }
            }
            
            if (endPage < totalPages - 1) {
                pageNumbersContainer.innerHTML += '<span class="page-number">...</span>';
            }
            
            if (totalPages > 1) {
                addPageNumber(totalPages);
            }
        }

        // Add page number
        function addPageNumber(page) {
            const pageElement = document.createElement('span');
            pageElement.className = 'page-number';
            if (page === currentPage) {
                pageElement.classList.add('active');
            }
            pageElement.textContent = page;
            pageElement.addEventListener('click', function() {
                currentPage = page;
                initializeTable();
            });
            const pageNumbersContainer = document.getElementById('pageNumbers');
            if (pageNumbersContainer) {
                pageNumbersContainer.appendChild(pageElement);
            }
        }

        // Attach event listeners
        function attachEventListeners() {
            // Edit buttons
            document.querySelectorAll('.action-btn-edit').forEach(button => {
                button.addEventListener('click', function() {
                    const id = parseInt(this.getAttribute('data-id'));
                    editCityPair(id);
                });
            });
            
            // Delete buttons
            document.querySelectorAll('.action-btn-delete').forEach(button => {
                button.addEventListener('click', function() {
                    const id = parseInt(this.getAttribute('data-id'));
                    showDeleteModal(id);
                });
            });
        }

        // Show form in split view
        function showForm() {
            const container = document.getElementById('splitViewContainer');
            if (container) {
                container.classList.remove('table-only');
                container.classList.add('table-with-form');
            }
        }

        // Hide form
        function hideForm() {
            const container = document.getElementById('splitViewContainer');
            if (container) {
                container.classList.remove('table-with-form');
                container.classList.add('table-only');
            }
            
            const form = document.getElementById('cityPairForm');
            if (form) {
                form.reset();
            }
            
            document.getElementById('cityPairId').value = '';
            document.getElementById('distanceMiles').value = '';
            document.getElementById('apisActivated').value = 'Not Activated';
            document.getElementById('level').value = 1;
            document.getElementById('mpm').value = '';
            document.getElementById('tpm').value = '';
            document.getElementById('ffpMiles').value = '0';
            document.getElementById('idCardMandatory').checked = false;
            document.getElementById('displayedIdCard').value = 'All';
            document.getElementById('dobMandatory').checked = false;
            document.getElementById('nationalityMandatory').checked = false;
            document.getElementById('legUsedForInterline').checked = false;
            document.getElementById('displaySearchCriteria').checked = true;
            document.getElementById('displaySearchResults').checked = true;
            document.getElementById('displayETicket').checked = true;
            document.getElementById('language').value = 'English';
            document.getElementById('message').value = '';
        }

        // Auto-calculate miles
        function calculateMilesFromKm() {
            const kmInput = document.getElementById('distanceKm');
            const milesInput = document.getElementById('distanceMiles');
            
            if (kmInput && milesInput && kmInput.value && !isNaN(parseFloat(kmInput.value))) {
                const km = parseFloat(kmInput.value);
                const miles = km * 0.539957;
                milesInput.value = miles.toFixed(2);
            } else if (milesInput) {
                milesInput.value = '';
            }
        }

        // Edit city pair
        function editCityPair(id) {
            const cityPair = cityPairsData.find(c => c.id === id);
            if (cityPair) {
                document.getElementById('formTitle').textContent = 'Edit City Pair';
                document.getElementById('cityPairId').value = cityPair.id;
                document.getElementById('departureAirport').value = cityPair.departure || '';
                document.getElementById('arrivalAirport').value = cityPair.arrival || '';
                document.getElementById('connectingAirport').value = cityPair.connecting || '';
                document.getElementById('apisActivated').value = cityPair.apis || 'Not Activated';
                document.getElementById('level').value = cityPair.level || 1;
                document.getElementById('distanceKm').value = cityPair.distanceKm || '';
                document.getElementById('distanceMiles').value = cityPair.distanceMiles || '';
                document.getElementById('mpm').value = cityPair.mpm || '';
                document.getElementById('tpm').value = cityPair.tpm || '';
                document.getElementById('market').value = cityPair.market || '';
                document.getElementById('ffpMiles').value = cityPair.ffpMiles || '0';
                document.getElementById('idCardMandatory').checked = cityPair.idCardMandatory || false;
                document.getElementById('displayedIdCard').value = cityPair.displayedIdCard || 'All';
                document.getElementById('dobMandatory').checked = cityPair.dobMandatory || false;
                document.getElementById('nationalityMandatory').checked = cityPair.nationalityMandatory || false;
                document.getElementById('legUsedForInterline').checked = cityPair.legUsedForInterline || false;
                document.getElementById('displaySearchCriteria').checked = cityPair.displaySearchCriteria !== false;
                document.getElementById('displaySearchResults').checked = cityPair.displaySearchResults !== false;
                document.getElementById('displayETicket').checked = cityPair.displayETicket !== false;
                document.getElementById('language').value = cityPair.language || 'English';
                document.getElementById('message').value = cityPair.message || '';
                
                // Update created info
                document.getElementById('createdInfoText').textContent = `Updated on the ${new Date().toLocaleDateString('en-GB')} by devadmin /devadmin`;
                
                showForm();
            }
        }

        // Show delete modal
        function showDeleteModal(id) {
            const cityPair = cityPairsData.find(c => c.id === id);
            if (cityPair) {
                cityPairToDelete = id;
                const departureInfo = getAirportInfo(cityPair.departure);
                const arrivalInfo = getAirportInfo(cityPair.arrival);
                document.getElementById('deleteCityPairName').textContent = `${departureInfo.code} → ${arrivalInfo.code}`;
                const modal = new bootstrap.Modal(document.getElementById('deleteModal'));
                modal.show();
            }
        }

        // ===== Activity Logs (al-* timeline design, adapted to City Pairs data) =====
        // Map City Pairs log type -> visual category
        let clpAlActiveFilter = 'all';
        let clpAlSearchQuery = '';
        let clpAlControlsWired = false;

        function clpAlGetCategory(type) {
            switch ((type || '').toLowerCase()) {
                case 'create': return 'added';
                case 'update': return 'edited';
                case 'delete': return 'deleted';
                default:       return 'edited';
            }
        }
        const clpAlIcons  = { added:'fa-plus-circle', edited:'fa-pen', deleted:'fa-trash', export:'fa-download' };
        const clpAlLabels = { create:'CREATE', update:'UPDATE', delete:'DELETE' };

        function clpAlUpdateStats() {
            const counts = { added:0, edited:0, deleted:0, export:0 };
            activityLogs.forEach(log => { const c = clpAlGetCategory(log.type); if (counts[c] !== undefined) counts[c]++; });
            const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
            setTxt('clpStatAdded',   counts.added);
            setTxt('clpStatEdited',  counts.edited);
            setTxt('clpStatDeleted', counts.deleted);
            setTxt('clpStatExport',  counts.export); // no export log type -> stays 0
        }

        function clpAlRenderTimeline() {
            const timeline  = document.getElementById('clpAlTimeline');
            const countText = document.getElementById('clpAlCount');
            if (!timeline) return;

            const q = clpAlSearchQuery.toLowerCase();
            const filtered = activityLogs.filter(log => {
                const cat = clpAlGetCategory(log.type);
                const matchFilter = clpAlActiveFilter === 'all' || cat === clpAlActiveFilter;
                const matchSearch = !q
                    || (log.cityPair  && log.cityPair.toLowerCase().includes(q))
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
                const cat   = clpAlGetCategory(log.type);
                const icon  = clpAlIcons[cat] || 'fa-circle';
                const label = clpAlLabels[(log.type || '').toLowerCase()] || cat.toUpperCase();
                return `
                <div class="al-entry" style="animation-delay:${i * 0.04}s">
                    <div class="al-entry-icon ${cat}"><i class="fas ${icon}"></i></div>
                    <div class="al-entry-body">
                        <div class="al-entry-top">
                            <span class="al-badge ${cat}">${label}</span>
                            <span style="font-size:13px;font-weight:600;color:#1e293b;">${log.cityPair || ''}</span>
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

        function clpAlExportCsv() {
            const esc = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
            let csv = 'Timestamp,Type,City Pair,Details,User\n';
            activityLogs.forEach(log => {
                csv += [esc(log.timestamp), esc(log.type), esc(log.cityPair), esc(log.details), esc(log.user)].join(',') + '\n';
            });
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.setAttribute('hidden', '');
            a.setAttribute('href', url);
            a.setAttribute('download', 'city-pairs-activity-logs.csv');
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
        }

        // Wire toolbar controls once, reset state, then render
        function loadActivityLogs() {
            clpAlActiveFilter = 'all';
            clpAlSearchQuery  = '';

            const modal = document.getElementById('activityLogsModal');
            if (!modal) return;

            // Reset filter tabs visual state
            modal.querySelectorAll('.al-filter-tab').forEach(b => {
                b.className = 'al-filter-tab';
                if (b.dataset.filter === 'all') b.classList.add('f-all');
            });

            const search = document.getElementById('clpAlSearch');
            if (search) search.value = '';

            if (!clpAlControlsWired) {
                if (search) {
                    search.oninput = () => { clpAlSearchQuery = search.value; clpAlRenderTimeline(); };
                }
                modal.querySelectorAll('.al-filter-tab').forEach(btn => {
                    btn.onclick = () => {
                        clpAlActiveFilter = btn.dataset.filter;
                        modal.querySelectorAll('.al-filter-tab').forEach(b => b.className = 'al-filter-tab');
                        const cls = clpAlActiveFilter === 'all'     ? 'f-all'
                                  : clpAlActiveFilter === 'added'    ? 'f-added'
                                  : clpAlActiveFilter === 'edited'   ? 'f-edited'
                                  : clpAlActiveFilter === 'deleted'  ? 'f-deleted' : 'f-all';
                        btn.classList.add(cls);
                        clpAlRenderTimeline();
                    };
                });
                const expBtn = document.getElementById('clpAlExport');
                if (expBtn) expBtn.onclick = clpAlExportCsv;
                clpAlControlsWired = true;
            }

            clpAlUpdateStats();
            clpAlRenderTimeline();
        }

        // Export to CSV
        function exportToCSV() {
            let csv = 'Departure Airport,Connecting Airport,Arrival Airport,APIS Activated,Level,Distance (Km),Distance (Miles),MPM,TPM,Market,FFP Miles\n';
            
            filteredData.forEach(cityPair => {
                csv += `"${cityPair.departure || ''}","${cityPair.connecting || ''}","${cityPair.arrival || ''}","${cityPair.apis || ''}",${cityPair.level || ''},${cityPair.distanceKm || ''},${cityPair.distanceMiles || ''},${cityPair.mpm || ''},${cityPair.tpm || ''},"${cityPair.market || ''}",${cityPair.ffpMiles || 0}\n`;
            });
            
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.setAttribute('hidden', '');
            a.setAttribute('href', url);
            a.setAttribute('download', 'city_pairs.csv');
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        }

        // DOM Ready
        document.addEventListener('DOMContentLoaded', function() {
            console.log('DOM loaded, initializing application...');
            
            // Always use hardcoded default data; clear any stale localStorage cache
            localStorage.removeItem('cityPairsData');
            localStorage.removeItem('activityLogs');
            localStorage.removeItem('nextId');
            console.log('Using default data (' + cityPairsData.length + ' items)');
            
            // Initialize table with data
            try {
                initializeTable();
                console.log('Table initialized successfully');
            } catch (error) {
                console.error('Error initializing table:', error);
            }
            
            // Fixed Sidebar toggle functionality
            const sidebarToggle = document.getElementById('sidebarToggle');
            if (sidebarToggle) {
                sidebarToggle.addEventListener('click', function(e) {
                    e.preventDefault();
                    e.stopPropagation();
                    
                    const sidebar = document.getElementById('sidebar');
                    sidebar.classList.toggle('collapsed');
                    
                    const icon = this.querySelector('i');
                    if (sidebar.classList.contains('collapsed')) {
                        icon.classList.remove('fa-chevron-left');
                        icon.classList.add('fa-chevron-right');
                    } else {
                        icon.classList.remove('fa-chevron-right');
                        icon.classList.add('fa-chevron-left');
                    }
                });
            }

            // Admin nav
            document.getElementById('adminButton')?.addEventListener('click', () => window.location.href = '../PSS Admin Module/homepage.html');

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
            
            // New City Pair button
            const addCityPairBtn = document.getElementById('addCityPairBtn');
            if (addCityPairBtn) {
                addCityPairBtn.addEventListener('click', function() {
                    document.getElementById('formTitle').textContent = 'Add New City Pair';
                    hideForm();
                    setTimeout(() => {
                        document.getElementById('cityPairForm').reset();
                        document.getElementById('cityPairId').value = '';
                        document.getElementById('level').value = 1;
                        document.getElementById('distanceMiles').value = '';
                        document.getElementById('apisActivated').value = 'Not Activated';
                        document.getElementById('mpm').value = '';
                        document.getElementById('tpm').value = '';
                        document.getElementById('ffpMiles').value = '0';
                        document.getElementById('idCardMandatory').checked = false;
                        document.getElementById('displayedIdCard').value = 'All';
                        document.getElementById('dobMandatory').checked = false;
                        document.getElementById('nationalityMandatory').checked = false;
                        document.getElementById('legUsedForInterline').checked = false;
                        document.getElementById('displaySearchCriteria').checked = true;
                        document.getElementById('displaySearchResults').checked = true;
                        document.getElementById('displayETicket').checked = true;
                        document.getElementById('language').value = 'English';
                        document.getElementById('message').value = '';
                        
                        // Update created info
                        document.getElementById('createdInfoText').textContent = `Created on the ${new Date().toLocaleDateString('en-GB')} by devadmin /devadmin`;
                        
                        showForm();
                    }, 10);
                });
            }
            
            const cancelFormBtn = document.getElementById('cancelFormBtn');
            if (cancelFormBtn) {
                cancelFormBtn.addEventListener('click', hideForm);
            }
            
            // Auto-calculate miles
            const distanceKmInput = document.getElementById('distanceKm');
            if (distanceKmInput) {
                distanceKmInput.addEventListener('input', calculateMilesFromKm);
            }
            
            // Save City Pair button
            const saveCityPairBtn = document.getElementById('saveCityPairBtn');
            if (saveCityPairBtn) {
                saveCityPairBtn.addEventListener('click', function() {
                    const cityPairId = document.getElementById('cityPairId').value;
                    const departureAirport = document.getElementById('departureAirport').value;
                    const arrivalAirport = document.getElementById('arrivalAirport').value;
                    const connectingAirport = document.getElementById('connectingAirport').value;
                    const apisActivated = document.getElementById('apisActivated').value;
                    const level = document.getElementById('level').value;
                    const distanceKm = document.getElementById('distanceKm').value;
                    const distanceMiles = document.getElementById('distanceMiles').value;
                    const mpm = document.getElementById('mpm').value;
                    const tpm = document.getElementById('tpm').value;
                    const market = document.getElementById('market').value;
                    const ffpMiles = document.getElementById('ffpMiles').value;
                    const idCardMandatory = document.getElementById('idCardMandatory').checked;
                    const displayedIdCard = document.getElementById('displayedIdCard').value;
                    const dobMandatory = document.getElementById('dobMandatory').checked;
                    const nationalityMandatory = document.getElementById('nationalityMandatory').checked;
                    const legUsedForInterline = document.getElementById('legUsedForInterline').checked;
                    const displaySearchCriteria = document.getElementById('displaySearchCriteria').checked;
                    const displaySearchResults = document.getElementById('displaySearchResults').checked;
                    const displayETicket = document.getElementById('displayETicket').checked;
                    const language = document.getElementById('language').value;
                    const message = document.getElementById('message').value;
                    
                    if (!departureAirport || !arrivalAirport || !market || !distanceKm || !apisActivated) {
                        alert('Please fill in all required fields');
                        return;
                    }
                    
                    // Add activity log
                    const action = cityPairId ? 'update' : 'create';
                    const departureInfo = getAirportInfo(departureAirport);
                    const arrivalInfo = getAirportInfo(arrivalAirport);
                    const cityPairCode = `${departureInfo.code} → ${arrivalInfo.code}`;
                    const details = cityPairId ? 
                        `Updated city pair ${cityPairCode}` : 
                        `Created new city pair ${cityPairCode} with APIS: ${apisActivated}`;
                    
                    activityLogs.unshift({
                        id: activityLogs.length + 1,
                        type: action,
                        cityPair: cityPairCode,
                        user: "Admin User",
                        timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
                        details: details
                    });
                    
                    if (cityPairId) {
                        // Update existing
                        const index = cityPairsData.findIndex(c => c.id == cityPairId);
                        if (index !== -1) {
                            cityPairsData[index] = {
                                ...cityPairsData[index],
                                departure: departureAirport,
                                connecting: connectingAirport || '',
                                arrival: arrivalAirport,
                                apis: apisActivated,
                                level: parseInt(level) || 1,
                                distanceKm: parseFloat(distanceKm) || 0,
                                distanceMiles: parseFloat(distanceMiles) || 0,
                                mpm: parseFloat(mpm) || 0,
                                tpm: parseFloat(tpm) || 0,
                                market: market,
                                ffpMiles: parseInt(ffpMiles) || 0,
                                idCardMandatory: idCardMandatory,
                                displayedIdCard: displayedIdCard,
                                dobMandatory: dobMandatory,
                                nationalityMandatory: nationalityMandatory,
                                legUsedForInterline: legUsedForInterline,
                                displaySearchCriteria: displaySearchCriteria,
                                displaySearchResults: displaySearchResults,
                                displayETicket: displayETicket,
                                language: language,
                                message: message
                            };
                        }
                    } else {
                        // Add new
                        const newCityPair = {
                            id: nextId++,
                            departure: departureAirport,
                            connecting: connectingAirport || '',
                            arrival: arrivalAirport,
                            apis: apisActivated,
                            level: parseInt(level) || 1,
                            distanceKm: parseFloat(distanceKm) || 0,
                            distanceMiles: parseFloat(distanceMiles) || 0,
                            mpm: parseFloat(mpm) || 0,
                            tpm: parseFloat(tpm) || 0,
                            market: market,
                            ffpMiles: parseInt(ffpMiles) || 0,
                            idCardMandatory: idCardMandatory,
                            displayedIdCard: displayedIdCard,
                            dobMandatory: dobMandatory,
                            nationalityMandatory: nationalityMandatory,
                            legUsedForInterline: legUsedForInterline,
                            displaySearchCriteria: displaySearchCriteria,
                            displaySearchResults: displaySearchResults,
                            displayETicket: displayETicket,
                            language: language,
                            message: message
                        };
                        cityPairsData.unshift(newCityPair);
                        currentPage = 1;
                    }
                    
                    // Save to localStorage
                    saveDataToStorage();
                    
                    initializeTable();
                    hideForm();
                });
            }
            
            // Clear filters button
            const clearFiltersBtn = document.getElementById('clearFiltersBtn');
            if (clearFiltersBtn) {
                clearFiltersBtn.addEventListener('click', function() {
                    document.getElementById('departureFilter').value = '';
                    document.getElementById('arrivalFilter').value = '';
                    document.getElementById('connectingFilter').value = '';
                    document.getElementById('apisFilter').value = '';
                    document.getElementById('levelMin').value = '';
                    document.getElementById('levelMax').value = '';
                    document.getElementById('marketFilter').value = '';
                    currentPage = 1;
                    initializeTable();
                });
            }
            
            // Apply filters button
            const applyFiltersBtn = document.getElementById('applyFiltersBtn');
            if (applyFiltersBtn) {
                applyFiltersBtn.addEventListener('click', function() {
                    currentPage = 1;
                    initializeTable();
                });
            }
            
            // Filter change listeners
            const filters = ['departureFilter', 'arrivalFilter', 'connectingFilter', 'apisFilter', 'levelMin', 'levelMax', 'marketFilter'];
            filters.forEach(filterId => {
                const filterElement = document.getElementById(filterId);
                if (filterElement) {
                    if (filterId === 'apisFilter' || filterId === 'marketFilter') {
                        filterElement.addEventListener('change', function() {
                            currentPage = 1;
                            initializeTable();
                        });
                    } else {
                        filterElement.addEventListener('input', function() {
                            currentPage = 1;
                            initializeTable();
                        });
                    }
                }
            });
            
            // Confirm delete button
            const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
            if (confirmDeleteBtn) {
                confirmDeleteBtn.addEventListener('click', function() {
                    if (cityPairToDelete) {
                        const cityPair = cityPairsData.find(c => c.id === cityPairToDelete);
                        if (cityPair) {
                            // Add delete activity log
                            const departureInfo = getAirportInfo(cityPair.departure);
                            const arrivalInfo = getAirportInfo(cityPair.arrival);
                            activityLogs.unshift({
                                id: activityLogs.length + 1,
                                type: "delete",
                                cityPair: `${departureInfo.code} → ${arrivalInfo.code}`,
                                user: "Admin User",
                                timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
                                details: `Deleted city pair ${departureInfo.code} → ${arrivalInfo.code}`
                            });
                        }
                        
                        cityPairsData = cityPairsData.filter(cityPair => cityPair.id !== cityPairToDelete);
                        cityPairToDelete = null;
                        currentPage = 1;
                        
                        // Save to localStorage
                        saveDataToStorage();
                        
                        initializeTable();
                    }
                    const deleteModal = document.getElementById('deleteModal');
                    if (deleteModal) {
                        const modalInstance = bootstrap.Modal.getInstance(deleteModal);
                        if (modalInstance) {
                            modalInstance.hide();
                        }
                    }
                });
            }
            
            // Activity Logs button
            const activityLogsBtn = document.getElementById('activityLogsBtn');
            if (activityLogsBtn) {
                activityLogsBtn.addEventListener('click', function() {
                    loadActivityLogs();
                    const modal = new bootstrap.Modal(document.getElementById('activityLogsModal'));
                    modal.show();
                });
            }
            
            // Export button
            const exportBtn = document.getElementById('exportBtn');
            if (exportBtn) {
                exportBtn.addEventListener('click', exportToCSV);
            }
            
            // Pagination
            const paginationButtons = ['firstPage', 'prevPage', 'nextPage', 'lastPage'];
            paginationButtons.forEach(btnId => {
                const button = document.getElementById(btnId);
                if (button) {
                    button.addEventListener('click', function() {
                        if (this.disabled) return;
                        
                        const totalPages = Math.ceil(filteredData.length / rowsPerPage);
                        
                        switch(btnId) {
                            case 'firstPage':
                                if (currentPage > 1) currentPage = 1;
                                break;
                            case 'prevPage':
                                if (currentPage > 1) currentPage--;
                                break;
                            case 'nextPage':
                                if (currentPage < totalPages) currentPage++;
                                break;
                            case 'lastPage':
                                if (currentPage < totalPages) currentPage = totalPages;
                                break;
                        }
                        
                        initializeTable();
                    });
                }
            });
            
            // Page input
            const pageInput = document.getElementById('pageInput');
            if (pageInput) {
                pageInput.addEventListener('change', function() {
                    const totalPages = Math.ceil(filteredData.length / rowsPerPage);
                    let page = parseInt(this.value);
                    
                    if (isNaN(page) || page < 1) {
                        page = 1;
                    } else if (page > totalPages) {
                        page = totalPages;
                    }
                    
                    currentPage = page;
                    this.value = page;
                    initializeTable();
                });
            }
            
            console.log('Application initialized successfully');
        });
;

        (function () {
            const icon = document.getElementById('levelInfoIcon');
            const tip  = document.getElementById('levelInfoTooltip');
            if (!icon || !tip) return;

            function positionTip() {
                const r = icon.getBoundingClientRect();
                // Measure tooltip while visible-but-transparent
                const tw = tip.offsetWidth;
                const th = tip.offsetHeight;
                const gap = 10;
                let left = r.left + r.width / 2 - tw / 2;
                left = Math.max(8, Math.min(left, window.innerWidth - tw - 8));
                let top = r.bottom + gap;
                // Flip above if it would overflow the bottom of the viewport
                if (top + th > window.innerHeight - 8) top = r.top - th - gap;
                tip.style.left = left + 'px';
                tip.style.top  = top + 'px';
            }

            function showTip() {
                // Make measurable, then position, then reveal
                tip.style.visibility = 'hidden';
                tip.classList.add('show');
                positionTip();
                tip.style.visibility = '';
            }
            function hideTip() { tip.classList.remove('show'); }

            icon.addEventListener('mouseenter', showTip);
            icon.addEventListener('mouseleave', hideTip);
            icon.addEventListener('focus', showTip);
            icon.addEventListener('blur', hideTip);
            window.addEventListener('scroll', hideTip, true);
            window.addEventListener('resize', hideTip);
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
