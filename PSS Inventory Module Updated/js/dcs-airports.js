// DCS Airports Data - Updated with US-Bangla Airlines airports
        const typeBAddresses = [
            "MUCKM1A", "MUCPNMH", "HDQHND", "AUHMLXH", 
            "HDQKMEK", "PEKKMCA", "HDQCRRA", "JEDLDXH", "HDQRM1P"
        ];

        // US-Bangla Airlines operated airports (Domestic and International)
        const usBanglaAirports = [
            // Domestic (Bangladesh)
            { name: "Shahjalal International Airport", iata: "DAC", city: "Dhaka" },
            { name: "Shah Amanat International Airport", iata: "CGP", city: "Chittagong" },
            { name: "Osmani International Airport", iata: "ZYL", city: "Sylhet" },
            { name: "Shah Makhdum Airport", iata: "RJH", city: "Rajshahi" },
            { name: "Saidpur Airport", iata: "SPD", city: "Saidpur" },
            { name: "Barisal Airport", iata: "BZL", city: "Barisal" },
            { name: "Jessore Airport", iata: "JSR", city: "Jessore" },
            { name: "Cox's Bazar Airport", iata: "CXB", city: "Cox's Bazar" },
            
            // International (South Asia)
            { name: "Tribhuvan International Airport", iata: "KTM", city: "Kathmandu" },
            { name: "Chennai International Airport", iata: "MAA", city: "Chennai" },
            { name: "Indira Gandhi International Airport", iata: "DEL", city: "Delhi" },
            { name: "Kuala Lumpur International Airport", iata: "KUL", city: "Kuala Lumpur" },
            { name: "Singapore Changi Airport", iata: "SIN", city: "Singapore" },
            { name: "Dubai International Airport", iata: "DXB", city: "Dubai" },
            { name: "Hamad International Airport", iata: "DOH", city: "Doha" },
            { name: "Abu Dhabi International Airport", iata: "AUH", city: "Abu Dhabi" },
            { name: "King Khalid International Airport", iata: "RUH", city: "Riyadh" },
            { name: "King Abdulaziz International Airport", iata: "JED", city: "Jeddah" },
            { name: "Muscat International Airport", iata: "MCT", city: "Muscat" },
            { name: "Bangkok Suvarnabhumi Airport", iata: "BKK", city: "Bangkok" },
            { name: "Hong Kong International Airport", iata: "HKG", city: "Hong Kong" },
            { name: "Guangzhou Baiyun International Airport", iata: "CAN", city: "Guangzhou" },
            { name: "Kunming Changshui International Airport", iata: "KMG", city: "Kunming" }
        ];

        // Activity Log Data
        const generateActivityLogData = () => {
            const activities = [];
            const activityTypes = ["create", "edit", "delete", "view"];
            const activityTypeLabels = {
                "create": "Create",
                "edit": "Edit", 
                "delete": "Delete",
                "view": "View"
            };
            const users = [
                { name: "Admin User", role: "admin", initials: "AU" },
                { name: "Airport Manager", role: "manager", initials: "AM" },
                { name: "DCS Operator", role: "operator", initials: "DO" },
                { name: "System Admin", role: "admin", initials: "SA" }
            ];
            const descriptions = [
                "Created new DCS airport configuration",
                "Updated airport parameters",
                "Modified connection time settings",
                "Changed terminal configuration",
                "Updated email and contact information",
                "Modified sales closing times",
                "Changed PNL/ADL time limits",
                "Updated baggage handling settings",
                "Modified go-show configuration",
                "Changed external DCS system settings"
            ];
            const ipAddresses = [
                "192.168.1.100", "10.0.0.15", "172.16.0.25", 
                "192.168.0.50", "10.1.1.100", "172.20.0.30"
            ];
            
            const startDate = new Date(2024, 0, 1); // Jan 1, 2024
            const endDate = new Date(2024, 0, 31); // Jan 31, 2024
            
            for (let i = 0; i < 50; i++) {
                const randomDate = new Date(startDate.getTime() + Math.random() * (endDate.getTime() - startDate.getTime()));
                const user = users[Math.floor(Math.random() * users.length)];
                const activityType = activityTypes[Math.floor(Math.random() * activityTypes.length)];
                const airport = usBanglaAirports[Math.floor(Math.random() * usBanglaAirports.length)];
                
                activities.push({
                    id: i + 1,
                    dateTime: randomDate.toISOString().replace('T', ' ').substring(0, 19),
                    user: user.name,
                    userRole: user.role,
                    userInitials: user.initials,
                    activityType: activityType,
                    activityTypeLabel: activityTypeLabels[activityType],
                    description: descriptions[Math.floor(Math.random() * descriptions.length)],
                    airportName: airport.name,
                    airportIata: airport.iata,
                    ipAddress: ipAddresses[Math.floor(Math.random() * ipAddresses.length)]
                });
            }
            
            // Sort by date (newest first)
            activities.sort((a, b) => new Date(b.dateTime) - new Date(a.dateTime));
            
            return activities;
        };

        const activityLogData = generateActivityLogData();

        // Generate DCS Airports Data - reduced to 30 rows
        const generateDcsAirportsData = () => {
            const data = [];
            const statusOptions = ["Active", "Deactivated"];
            const externalDcsOptions = ["Altea", "Quick DCS"];
            const emailDomains = [
                "@us-bangla.com", "@airport-dcs.com", "@dca.net",
                "@airport-management.com", "@aviation-dcs.com"
            ];
            const bagTagOptions = ["automated", "manual", "mixed"];
            
            for (let i = 0; i < 30; i++) {
                const airport = usBanglaAirports[i % usBanglaAirports.length];
                const typeBAddress = typeBAddresses[i % typeBAddresses.length];
                const status = statusOptions[i % 2];
                const externalDcs = externalDcsOptions[i % 2];
                const email = `${airport.iata.toLowerCase()}${i % 5}${emailDomains[i % emailDomains.length]}`;
                const vfo = i % 3 === 0 ? 'o' : 's';
                const showAgency = i % 2 === 0 ? 'Yes' : 'No';
                const bagTag = bagTagOptions[i % 3];
                
                data.push({
                    id: i + 1,
                    vfo: vfo,
                    showAgency: showAgency,
                    airportName: airport.name,
                    iataCode: airport.iata,
                    typeBAddress1: typeBAddress,
                    typeBAddress2: i % 3 === 0 ? typeBAddress + "2" : "",
                    typeBAddressMan: i % 4 === 0 ? typeBAddress + "MAN" : "",
                    email: email,
                    pnlTimeLimit: [1200, 1440, 900, 1800][i % 4],
                    adlTimeLimit: [20, 30, 40, 15][i % 4],
                    startCheckin: [180, 240, 120, 150][i % 4],
                    endCheckin: [60, 45, 90, 75][i % 4],
                    startBoarding: [30, 45, 20, 40][i % 4],
                    endBoarding: [10, 15, 5, 20][i % 4],
                    depTerm: i % 2 === 0 ? "T1" : i % 3 === 0 ? "T2" : "T3",
                    arrTerm: i % 2 === 0 ? "T1" : i % 3 === 0 ? "T2" : "T3",
                    sendSsrDoc: status,
                    externalDcs: externalDcs,
                    goShowLimit: [180, 365, 90, 270][i % 4],
                    airportControlTime: 200,
                    multipleAdl: i % 2 === 0,
                    allowGoShow: i % 2 === 0,
                    realWeight: i % 3 === 0,
                    orderByClass: i % 3 === 0,
                    pnlCapitalLetters: i % 2 === 0,
                    domesticDomesticMin: 30,
                    domesticDomesticMax: 1440,
                    internationalDomesticMin: 30,
                    internationalDomesticMax: 1440,
                    domesticInternationalMin: 30,
                    domesticInternationalMax: 1440,
                    internationalInternationalMin: 30,
                    internationalInternationalMax: 1440,
                    bagTag: bagTag,
                    groupCheckin: i % 2 === 0,
                    samePnrCheckin: i % 3 === 0,
                    authorizeThroughCheckin: i % 2 === 0,
                    specialCounterBaggage: i % 3 === 0,
                    groupBaggagePooling: i % 2 === 0,
                    excessBaggagePayment: i % 3 === 0,
                    palTimeLimit: 0,
                    calTimeLimit: 0,
                    palTypeBAddress1: i % 4 === 0 ? typeBAddress + "PAL" : "",
                    palTypeBAddressMan: i % 5 === 0 ? typeBAddress + "PALMAN" : "",
                    palTypeBAddress2: i % 6 === 0 ? typeBAddress + "PAL2" : "",
                    palEmail: i % 3 === 0 ? email.replace("@", ".pal@") : "",
                    sendSsrDocCheck: true,
                    priorityMvt: true,
                    apisContactName: i % 4 === 0 ? "John Smith" : "",
                    apisPhone: i % 4 === 0 ? "+1 234 567 8900" : "",
                    apisEmail: i % 4 === 0 ? "apis@" + email.split("@")[1] : "",
                    allowSpaceNames: i % 2 === 0 ? "Yes" : "",
                    classicBoarding: i % 2 === 0,
                    barcodeReader: i % 3 === 0,
                    autoReloadPnl: i % 2 === 0,
                    salesClosingTime: 2 // Default value for sales closing
                });
            }
            
            // Remove specific airport rows by email (requested deletions)
            const removedEmails = [
                "rjh3@airport-management.com",
                "ktm3@airport-management.com",
                "dxb3@airport-management.com",
                "mct3@airport-management.com",
                "dac3@airport-management.com",
                "bzl3@airport-management.com"
            ];
            return data.filter(airport => !removedEmails.includes((airport.email || "").toLowerCase()));
        };

        const dcsAirportsData = generateDcsAirportsData();

        // DOM Elements
        const tableBody = document.getElementById('tableBody');
        const searchInput = document.getElementById('searchInput');
        const statusFilter = document.getElementById('statusFilter');
        const exportDataBtn = document.getElementById('exportDataBtn');
        const pageInfo = document.getElementById('pageInfo');
        const pageNumbers = document.getElementById('pageNumbers');
        const firstPageBtn = document.getElementById('firstPage');
        const prevPageBtn = document.getElementById('prevPage');
        const nextPageBtn = document.getElementById('nextPage');
        const lastPageBtn = document.getElementById('lastPage');
        const pageInput = document.getElementById('pageInput');
        const deleteModal = document.getElementById('deleteModal');
        const cancelDeleteBtn = document.getElementById('cancelDelete');
        const confirmDeleteBtn = document.getElementById('confirmDelete');
        const closeDeleteModal = document.getElementById('closeDeleteModal');
        const modalMessage = document.getElementById('modalMessage');
        const activityLogBtn = document.getElementById('activityLogBtn');
        const dcsTable = document.getElementById('dcsTable');
        const splitLayout = document.getElementById('splitLayout');
        const editFormContainer = document.getElementById('editFormContainer');
        const editFormTitle = document.getElementById('editFormTitle');
        const editFormContent = document.getElementById('editFormContent');
        const cancelEditBtn = document.getElementById('cancelEditBtn');
        const saveEditBtn = document.getElementById('saveEditBtn');
        const historyModal = document.getElementById('historyModal');
        const closeHistoryModal = document.getElementById('closeHistoryModal');
        const closeHistoryBtn = document.getElementById('closeHistoryBtn');
        const historyModalTitle = document.getElementById('historyModalTitle');
        const historyModalMessage = document.getElementById('historyModalMessage');
        const historyAirportName = document.getElementById('historyAirportName');
        const historyTimeline = document.getElementById('historyTimeline');
        
        // Activity Log Modal Elements (al-* timeline design)
        const activityLogModal = document.getElementById('activityLogModal');
        const closeActivityLogModal = document.getElementById('closeActivityLogModal');

        // Edit Form Input Elements
        const editIataCode = document.getElementById('editIataCode');
        const editAirportName = document.getElementById('editAirportName');
        const editTypeBAddress1 = document.getElementById('editTypeBAddress1');
        const editTypeBAddress2 = document.getElementById('editTypeBAddress2');
        const editTypeBAddressMan = document.getElementById('editTypeBAddressMan');
        const editEmail = document.getElementById('editEmail');
        const editStartCheckin = document.getElementById('editStartCheckin');
        const editEndCheckin = document.getElementById('editEndCheckin');
        const editStartBoarding = document.getElementById('editStartBoarding');
        const editEndBoarding = document.getElementById('editEndBoarding');
        const editPnlTimeLimit = document.getElementById('editPnlTimeLimit');
        const editMultipleAdl = document.getElementById('editMultipleAdl');
        const editAdlTimeLimit = document.getElementById('editAdlTimeLimit');
        const editAirportControlTime = document.getElementById('editAirportControlTime');
        const editDepartureTerminal = document.getElementById('editDepartureTerminal');
        const editArrivalTerminal = document.getElementById('editArrivalTerminal');
        const editGoShowTimeLimit = document.getElementById('editGoShowTimeLimit');
        const editAllowGoShow = document.getElementById('editAllowGoShow');
        const editRealWeight = document.getElementById('editRealWeight');
        const editOrderByClass = document.getElementById('editOrderByClass');
        const editAllowSpaceNames = document.getElementById('editAllowSpaceNames');
        const editPnlCapitalLetters = document.getElementById('editPnlCapitalLetters');
        const editDomesticDomesticMin = document.getElementById('editDomesticDomesticMin');
        const editDomesticDomesticMax = document.getElementById('editDomesticDomesticMax');
        const editInternationalDomesticMin = document.getElementById('editInternationalDomesticMin');
        const editInternationalDomesticMax = document.getElementById('editInternationalDomesticMax');
        const editDomesticInternationalMin = document.getElementById('editDomesticInternationalMin');
        const editDomesticInternationalMax = document.getElementById('editDomesticInternationalMax');
        const editInternationalInternationalMin = document.getElementById('editInternationalInternationalMin');
        const editInternationalInternationalMax = document.getElementById('editInternationalInternationalMax');
        const editBagTag = document.getElementById('editBagTag');
        const editGroupCheckin = document.getElementById('editGroupCheckin');
        const editSamePnrCheckin = document.getElementById('editSamePnrCheckin');
        const editAuthorizeThroughCheckin = document.getElementById('editAuthorizeThroughCheckin');
        const editSpecialCounterBaggage = document.getElementById('editSpecialCounterBaggage');
        const editGroupBaggagePooling = document.getElementById('editGroupBaggagePooling');
        const editExcessBaggagePayment = document.getElementById('editExcessBaggagePayment');
        const editPalTimeLimit = document.getElementById('editPalTimeLimit');
        const editCalTimeLimit = document.getElementById('editCalTimeLimit');
        const editPalTypeBAddress1 = document.getElementById('editPalTypeBAddress1');
        const editPalTypeBAddressMan = document.getElementById('editPalTypeBAddressMan');
        const editPalTypeBAddress2 = document.getElementById('editPalTypeBAddress2');
        const editPalEmail = document.getElementById('editPalEmail');
        const editSendSsrDoc = document.getElementById('editSendSsrDoc');
        const editPriorityMvt = document.getElementById('editPriorityMvt');
        const editApisContactName = document.getElementById('editApisContactName');
        const editApisPhone = document.getElementById('editApisPhone');
        const editApisEmail = document.getElementById('editApisEmail');
        const salesClosingBo = document.getElementById('salesClosingBo');
        const salesClosingExtranet = document.getElementById('salesClosingExtranet');
        const salesClosingWeb = document.getElementById('salesClosingWeb');
        const salesClosingGds = document.getElementById('salesClosingGds');
        const editClassicBoarding = document.getElementById('editClassicBoarding');
        const editBarcodeReader = document.getElementById('editBarcodeReader');
        const editAutoReloadPnl = document.getElementById('editAutoReloadPnl');

        // Activity Log Variables (al-* timeline design)
        let filteredActivities = [...activityLogData];
        let alActiveFilter = 'all';
        let alSearchQuery  = '';

        // Pagination Variables
        let currentPage = 1;
        const rowsPerPage = 20;
        let filteredData = [...dcsAirportsData];
        let sortColumn = null;
        let sortDirection = 'asc';
        let airportToDelete = null;
        let airportToEdit = null;
        let airportForHistory = null;

        // Initialize
        document.addEventListener('DOMContentLoaded', function() {
            const moduleButtons = document.querySelectorAll('.module-btn');
            const adminButton = document.getElementById('adminButton');
            const sidebar = document.getElementById('sidebar');
            const sidebarToggle = document.getElementById('sidebarToggle');
            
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

            // Initialize table
            updateTable();
            
            // Event Listeners for Search and Filter
            searchInput.addEventListener('input', function() {
                currentPage = 1;
                updateTable();
            });
            
            statusFilter.addEventListener('change', function() {
                currentPage = 1;
                updateTable();
            });
            
            // Pagination Event Listeners
            firstPageBtn.addEventListener('click', function() {
                if (currentPage > 1) {
                    currentPage = 1;
                    updateTable();
                }
            });
            
            prevPageBtn.addEventListener('click', function() {
                if (currentPage > 1) {
                    currentPage--;
                    updateTable();
                }
            });
            
            nextPageBtn.addEventListener('click', function() {
                const totalPages = Math.ceil(filteredData.length / rowsPerPage);
                if (currentPage < totalPages) {
                    currentPage++;
                    updateTable();
                }
            });
            
            lastPageBtn.addEventListener('click', function() {
                const totalPages = Math.ceil(filteredData.length / rowsPerPage);
                if (currentPage < totalPages) {
                    currentPage = totalPages;
                    updateTable();
                }
            });
            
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
                updateTable();
            });
            
            // Modal Event Listeners
            cancelDeleteBtn.addEventListener('click', function() {
                deleteModal.classList.remove('active');
                airportToDelete = null;
            });
            
            closeDeleteModal.addEventListener('click', function() {
                deleteModal.classList.remove('active');
                airportToDelete = null;
            });
            
            confirmDeleteBtn.addEventListener('click', function() {
                if (airportToDelete !== null) {
                    // Find airport to delete
                    const airportIndex = dcsAirportsData.findIndex(a => a.id === airportToDelete.id);
                    
                    if (airportIndex !== -1) {
                        // Remove airport from data
                        dcsAirportsData.splice(airportIndex, 1);
                        updateTable();
                        
                        // Show success message
                        showNotification('DCS Airport deleted successfully!', 'success');
                    }
                    
                    deleteModal.classList.remove('active');
                    airportToDelete = null;
                }
            });
            
            // Activity Log Button - UPDATED: Now opens modal instead of showing notification
            activityLogBtn.addEventListener('click', function() {
                openActivityLogModal();
            });
            
            // Export Data Button
            exportDataBtn.addEventListener('click', function() {
                exportToExcel();
            });
            
            // Add sorting event listeners to table headers (except History and Actions)
            const tableHeaders = dcsTable.querySelectorAll('th[data-sort]');
            tableHeaders.forEach(header => {
                header.addEventListener('click', function() {
                    const column = this.getAttribute('data-sort');
                    sortTable(column);
                });
            });
            
            // Edit Form Event Listeners
            cancelEditBtn.addEventListener('click', function() {
                closeEditForm();
            });
            
            saveEditBtn.addEventListener('click', function() {
                saveEditForm();
            });
            
            // History Modal Event Listeners
            closeHistoryModal.addEventListener('click', function() {
                historyModal.classList.remove('active');
            });
            
            closeHistoryBtn.addEventListener('click', function() {
                historyModal.classList.remove('active');
            });
            
            // Activity Log Modal Event Listeners (al-* timeline design)
            closeActivityLogModal.addEventListener('click', function() {
                activityLogModal.classList.remove('active');
            });

            // Close activity log modal when clicking outside
            activityLogModal.addEventListener('click', function(e) {
                if (e.target === this) {
                    this.classList.remove('active');
                }
            });
        });

        // ===== Activity Log (al-* timeline design, adapted to DCS Airports data) =====
        // Map DCS activityType -> visual category
        function alGetCategory(activityType) {
            switch ((activityType || '').toLowerCase()) {
                case 'create': return 'added';
                case 'edit':   return 'edited';
                case 'delete': return 'deleted';
                case 'view':   return 'view';
                default:       return 'edited';
            }
        }
        const alIcons  = { added:'fa-plus-circle', edited:'fa-pen', deleted:'fa-trash', view:'fa-eye', export:'fa-download' };
        const alLabels = { added:'CREATE', edited:'EDIT', deleted:'DELETE', view:'VIEW', export:'EXPORT' };

        function renderAlTimeline() {
            const timeline  = document.getElementById('alTimeline');
            const countText = document.getElementById('alCountText');
            if (!timeline) return;

            const q = alSearchQuery.toLowerCase();
            filteredActivities = activityLogData.filter(activity => {
                const cat = alGetCategory(activity.activityType);
                const matchFilter = alActiveFilter === 'all' || cat === alActiveFilter;
                const matchSearch = !q
                    || (activity.description       && activity.description.toLowerCase().includes(q))
                    || (activity.user              && activity.user.toLowerCase().includes(q))
                    || (activity.airportName       && activity.airportName.toLowerCase().includes(q))
                    || (activity.airportIata       && activity.airportIata.toLowerCase().includes(q))
                    || (activity.activityTypeLabel && activity.activityTypeLabel.toLowerCase().includes(q))
                    || (activity.ipAddress         && activity.ipAddress.toLowerCase().includes(q))
                    || (activity.dateTime          && activity.dateTime.toLowerCase().includes(q));
                return matchFilter && matchSearch;
            });

            if (countText) countText.textContent = `${filteredActivities.length} entr${filteredActivities.length === 1 ? 'y' : 'ies'}`;

            if (filteredActivities.length === 0) {
                timeline.innerHTML = `<div class="al-empty"><i class="fas fa-inbox"></i><p>No log entries found</p></div>`;
                return;
            }

            timeline.innerHTML = filteredActivities.map((activity, i) => {
                const cat   = alGetCategory(activity.activityType);
                const icon  = alIcons[cat]  || 'fa-circle';
                const label = activity.activityTypeLabel ? activity.activityTypeLabel.toUpperCase() : (alLabels[cat] || cat.toUpperCase());
                const airportLine = activity.airportName
                    ? `<span class="al-meta-item"><i class="fas fa-plane"></i>${activity.airportName}${activity.airportIata ? ' (' + activity.airportIata + ')' : ''}</span>` : '';
                const ipLine = activity.ipAddress
                    ? `<span class="al-meta-item"><i class="fas fa-network-wired"></i>${activity.ipAddress}</span>` : '';
                return `
                <div class="al-entry" style="animation-delay:${i * 0.04}s">
                    <div class="al-entry-icon ${cat}"><i class="fas ${icon}"></i></div>
                    <div class="al-entry-body">
                        <div class="al-entry-top">
                            <span class="al-badge ${cat}">${label}</span>
                            <span style="font-size:13px;font-weight:600;color:#1e293b;">${activity.description || ''}</span>
                        </div>
                        <div class="al-entry-meta">
                            <span class="al-meta-item"><i class="fas fa-user"></i>${activity.user || ''}</span>
                            ${airportLine}
                            ${ipLine}
                            <span class="al-meta-item"><i class="fas fa-clock"></i>${activity.dateTime || ''}</span>
                        </div>
                    </div>
                </div>`;
            }).join('');
        }

        function updateAlStats() {
            const counts = { added:0, edited:0, deleted:0, export:0 };
            activityLogData.forEach(a => { const c = alGetCategory(a.activityType); if (counts[c] !== undefined) counts[c]++; });
            const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
            setTxt('alStatAdded',   counts.added);
            setTxt('alStatEdited',  counts.edited);
            setTxt('alStatDeleted', counts.deleted);
            setTxt('alStatExport',  counts.export); // no export activity type in DCS data -> stays 0
        }

        function renderActivityLogs() { updateAlStats(); renderAlTimeline(); }

        // Alias kept so any remaining callers of updateActivityLogTable() keep working
        function updateActivityLogTable() { renderActivityLogs(); }

        // Reset filters/search, wire toolbar controls, then render
        function setupActivityLogControls() {
            alActiveFilter = 'all';
            alSearchQuery  = '';

            document.querySelectorAll('.al-filter-tab').forEach(b => {
                b.className = 'al-filter-tab';
                if (b.dataset.filter === 'all') b.classList.add('f-all');
            });

            const si = document.getElementById('alSearchInput');
            if (si) { si.value = ''; si.oninput = () => { alSearchQuery = si.value; renderAlTimeline(); }; }

            document.querySelectorAll('.al-filter-tab').forEach(btn => {
                btn.onclick = () => {
                    alActiveFilter = btn.dataset.filter;
                    document.querySelectorAll('.al-filter-tab').forEach(b => b.className = 'al-filter-tab');
                    const cls = alActiveFilter === 'all'     ? 'f-all'
                              : alActiveFilter === 'added'    ? 'f-added'
                              : alActiveFilter === 'edited'   ? 'f-edited'
                              : alActiveFilter === 'deleted'  ? 'f-deleted'
                              : alActiveFilter === 'view'     ? 'f-view' : 'f-export';
                    btn.classList.add(cls);
                    renderAlTimeline();
                };
            });

            const expBtn = document.getElementById('alExportBtn');
            if (expBtn) expBtn.onclick = () => exportActivityLogToExcel();

            renderActivityLogs();
        }

        // Open Activity Log Modal (al-* timeline design)
        function openActivityLogModal() {
            setupActivityLogControls();
            activityLogModal.classList.add('active');
        }

        // Export Activity Log to Excel
        function exportActivityLogToExcel() {
            try {
                // Prepare data for export
                const exportData = filteredActivities.map(activity => ({
                    'Date & Time': activity.dateTime,
                    'User': activity.user,
                    'User Role': activity.userRole,
                    'Activity Type': activity.activityTypeLabel,
                    'Description': activity.description,
                    'Airport': activity.airportName,
                    'IATA Code': activity.airportIata,
                    'IP Address': activity.ipAddress
                }));
                
                // Create worksheet
                const worksheet = XLSX.utils.json_to_sheet(exportData);
                
                // Create workbook
                const workbook = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(workbook, worksheet, 'Activity Log');
                
                // Generate filename with timestamp
                const timestamp = new Date().toISOString().slice(0, 19).replace(/[:]/g, '-');
                const filename = `DCS_Airports_Activity_Log_${timestamp}.xlsx`;
                
                // Export to file
                XLSX.writeFile(workbook, filename);
                
                showNotification('Activity log exported successfully!', 'success');
                
            } catch (error) {
                console.error('Export error:', error);
                showNotification('Error exporting activity log. Please try again.', 'error');
            }
        }

        // Filter Data Function with enhanced search
        function filterData() {
            const searchTerm = searchInput.value.toLowerCase();
            const statusValue = statusFilter.value;
            
            filteredData = dcsAirportsData.filter(airport => {
                // Enhanced search across multiple fields
                const matchesSearch = searchTerm === '' || 
                    airport.airportName.toLowerCase().includes(searchTerm) ||
                    airport.iataCode.toLowerCase().includes(searchTerm) ||
                    airport.typeBAddress1.toLowerCase().includes(searchTerm) ||
                    airport.email.toLowerCase().includes(searchTerm);
                
                const matchesStatus = statusValue === 'all' || 
                    (statusValue === 'active' && airport.sendSsrDoc === 'Active') ||
                    (statusValue === 'deactivated' && airport.sendSsrDoc === 'Deactivated');
                return matchesSearch && matchesStatus;
            });
            
            return filteredData;
        }

        // Sort Table Function
        function sortTable(column) {
            // Update sort indicators
            const tableHeaders = dcsTable.querySelectorAll('th[data-sort]');
            tableHeaders.forEach(header => {
                header.classList.remove('sort-asc', 'sort-desc');
                const indicator = header.querySelector('.sort-indicator i');
                if (indicator) {
                    indicator.className = 'fas fa-sort';
                }
            });
            
            // Toggle sort direction if clicking the same column
            if (sortColumn === column) {
                sortDirection = sortDirection === 'asc' ? 'desc' : 'asc';
            } else {
                sortColumn = column;
                sortDirection = 'asc';
            }
            
            // Update current header
            const currentHeader = dcsTable.querySelector(`th[data-sort="${column}"]`);
            if (currentHeader) {
                currentHeader.classList.add(sortDirection === 'asc' ? 'sort-asc' : 'sort-desc');
                const indicator = currentHeader.querySelector('.sort-indicator i');
                if (indicator) {
                    indicator.className = sortDirection === 'asc' ? 'fas fa-sort-up' : 'fas fa-sort-down';
                }
            }
            
            // Sort data
            filteredData.sort((a, b) => {
                let aValue = a[column];
                let bValue = b[column];
                
                // Handle numeric sorting for numeric columns
                if (['pnlTimeLimit', 'adlTimeLimit', 'startCheckin', 'endCheckin', 'goShowLimit'].includes(column)) {
                    aValue = parseInt(aValue) || 0;
                    bValue = parseInt(bValue) || 0;
                }
                
                // Handle string comparison
                if (typeof aValue === 'string' && typeof bValue === 'string') {
                    aValue = aValue.toLowerCase();
                    bValue = bValue.toLowerCase();
                }
                
                if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
                if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
                return 0;
            });
            
            updateTable();
        }

        // Update Table Function
        function updateTable() {
            filterData();
            
            // Apply sorting if any
            if (sortColumn) {
                filteredData.sort((a, b) => {
                    let aValue = a[sortColumn];
                    let bValue = b[sortColumn];
                    
                    if (['pnlTimeLimit', 'adlTimeLimit', 'startCheckin', 'endCheckin', 'goShowLimit'].includes(sortColumn)) {
                        aValue = parseInt(aValue) || 0;
                        bValue = parseInt(bValue) || 0;
                    }
                    
                    if (typeof aValue === 'string' && typeof bValue === 'string') {
                        aValue = aValue.toLowerCase();
                        bValue = bValue.toLowerCase();
                    }
                    
                    if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
                    if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
                    return 0;
                });
            }
            
            const startIndex = (currentPage - 1) * rowsPerPage;
            const endIndex = startIndex + rowsPerPage;
            const pageData = filteredData.slice(startIndex, endIndex);
            
            tableBody.innerHTML = '';
            
            pageData.forEach(airport => {
                const row = document.createElement('tr');
                
                row.innerHTML = `
                    <td>${airport.airportName}</td>
                    <td>${airport.iataCode}</td>
                    <td>${airport.typeBAddress1}</td>
                    <td class="email-cell">${airport.email}</td>
                    <td>${airport.pnlTimeLimit}</td>
                    <td>${airport.adlTimeLimit}</td>
                    <td>${airport.startCheckin}</td>
                    <td>${airport.endCheckin}</td>
                    <td>${airport.depTerm}</td>
                    <td>${airport.arrTerm}</td>
                    <td>
                        <span class="status-badge ${airport.sendSsrDoc === 'Active' ? 'status-active' : 'status-deactivated'}">
                            ${airport.sendSsrDoc}
                        </span>
                    </td>
                    <td>${airport.externalDcs}</td>
                    <td>${airport.goShowLimit}</td>
                    <td>
                        <button class="history-icon" title="View History" data-id="${airport.id}">
                            <i class="fas fa-eye"></i>
                        </button>
                    </td>
                    <td>
                        <div class="action-icons">
                            <button class="action-icon" title="Edit" data-id="${airport.id}">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="action-icon" title="Delete" data-id="${airport.id}">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </td>
                `;
                
                // Add event listener to delete button
                const deleteBtn = row.querySelector('.action-icon:nth-child(2)');
                deleteBtn.addEventListener('click', function() {
                    const id = parseInt(this.getAttribute('data-id'));
                    const airport = dcsAirportsData.find(a => a.id === id);
                    
                    if (airport) {
                        airportToDelete = airport;
                        modalMessage.textContent = `Are you sure you want to delete DCS airport ${airport.airportName} (${airport.iataCode})? This action cannot be undone.`;
                        deleteModal.classList.add('active');
                    }
                });
                
                // Add event listener to edit button
                const editBtn = row.querySelector('.action-icon:nth-child(1)');
                editBtn.addEventListener('click', function() {
                    const id = parseInt(this.getAttribute('data-id'));
                    const airport = dcsAirportsData.find(a => a.id === id);
                    
                    if (airport) {
                        openEditForm(airport);
                    }
                });
                
                // Add event listener to history button
                const historyBtn = row.querySelector('.history-icon');
                historyBtn.addEventListener('click', function() {
                    const id = parseInt(this.getAttribute('data-id'));
                    const airport = dcsAirportsData.find(a => a.id === id);
                    
                    if (airport) {
                        openHistoryModal(airport);
                    }
                });
                
                tableBody.appendChild(row);
            });
            
            updatePaginationInfo();
            updatePageNumbers();
        }

        // Open Edit Form Function
        function openEditForm(airport) {
            airportToEdit = airport;
            
            // Update form title
            editFormTitle.textContent = `Edit DCS Airport - ${airport.iataCode}`;
            
            // Populate form fields with airport data
            editIataCode.value = airport.iataCode;
            editAirportName.value = airport.airportName;
            editTypeBAddress1.value = airport.typeBAddress1;
            editTypeBAddress2.value = airport.typeBAddress2;
            editTypeBAddressMan.value = airport.typeBAddressMan;
            editEmail.value = airport.email;
            editStartCheckin.value = airport.startCheckin;
            editEndCheckin.value = airport.endCheckin;
            editStartBoarding.value = airport.startBoarding;
            editEndBoarding.value = airport.endBoarding;
            editPnlTimeLimit.value = airport.pnlTimeLimit;
            editMultipleAdl.checked = airport.multipleAdl;
            editAdlTimeLimit.value = airport.adlTimeLimit;
            editAirportControlTime.value = airport.airportControlTime;
            editDepartureTerminal.value = airport.depTerm;
            editArrivalTerminal.value = airport.arrTerm;
            editGoShowTimeLimit.value = airport.goShowLimit;
            editAllowGoShow.checked = airport.allowGoShow;
            editRealWeight.checked = airport.realWeight;
            editOrderByClass.checked = airport.orderByClass;
            editAllowSpaceNames.checked = airport.allowSpaceNames === "Yes";
            editPnlCapitalLetters.checked = airport.pnlCapitalLetters;
            editDomesticDomesticMin.value = airport.domesticDomesticMin;
            editDomesticDomesticMax.value = airport.domesticDomesticMax;
            editInternationalDomesticMin.value = airport.internationalDomesticMin;
            editInternationalDomesticMax.value = airport.internationalDomesticMax;
            editDomesticInternationalMin.value = airport.domesticInternationalMin;
            editDomesticInternationalMax.value = airport.domesticInternationalMax;
            editInternationalInternationalMin.value = airport.internationalInternationalMin;
            editInternationalInternationalMax.value = airport.internationalInternationalMax;
            editBagTag.value = airport.bagTag;
            editGroupCheckin.checked = airport.groupCheckin;
            editSamePnrCheckin.checked = airport.samePnrCheckin;
            editAuthorizeThroughCheckin.checked = airport.authorizeThroughCheckin;
            editSpecialCounterBaggage.checked = airport.specialCounterBaggage;
            editGroupBaggagePooling.checked = airport.groupBaggagePooling;
            editExcessBaggagePayment.checked = airport.excessBaggagePayment;
            editPalTimeLimit.value = airport.palTimeLimit;
            editCalTimeLimit.value = airport.calTimeLimit;
            editPalTypeBAddress1.value = airport.palTypeBAddress1;
            editPalTypeBAddressMan.value = airport.palTypeBAddressMan;
            editPalTypeBAddress2.value = airport.palTypeBAddress2;
            editPalEmail.value = airport.palEmail;
            editSendSsrDoc.checked = airport.sendSsrDocCheck;
            editPriorityMvt.checked = airport.priorityMvt;
            editApisContactName.value = airport.apisContactName;
            editApisPhone.value = airport.apisPhone;
            editApisEmail.value = airport.apisEmail;
            salesClosingBo.value = airport.salesClosingTime || 2;
            salesClosingExtranet.value = airport.salesClosingTime || 2;
            salesClosingWeb.value = airport.salesClosingTime || 2;
            salesClosingGds.value = airport.salesClosingTime || 2;
            editClassicBoarding.checked = airport.classicBoarding;
            editBarcodeReader.checked = airport.barcodeReader;
            editAutoReloadPnl.checked = airport.autoReloadPnl;
            
            // Activate split layout with 50/50 ratio with smoother transition
            splitLayout.classList.add('active');
            
            // Show edit form container with smoother transition
            editFormContainer.style.display = 'block';
            // Force a reflow to ensure transition works properly
            void editFormContainer.offsetHeight;
            
            // Add smooth animation
            setTimeout(() => {
                editFormContainer.scrollTop = 0;
            }, 150);
        }

        // Close Edit Form Function
        function closeEditForm() {
            splitLayout.classList.remove('active');
            editFormContainer.style.display = 'none';
            airportToEdit = null;
        }

        // Save Edit Form Function
        function saveEditForm() {
            if (!airportToEdit) return;
            
            // Update airport data with form values
            airportToEdit.iataCode = editIataCode.value;
            airportToEdit.airportName = editAirportName.value;
            airportToEdit.typeBAddress1 = editTypeBAddress1.value;
            airportToEdit.typeBAddress2 = editTypeBAddress2.value;
            airportToEdit.typeBAddressMan = editTypeBAddressMan.value;
            airportToEdit.email = editEmail.value;
            airportToEdit.startCheckin = parseInt(editStartCheckin.value) || 0;
            airportToEdit.endCheckin = parseInt(editEndCheckin.value) || 0;
            airportToEdit.startBoarding = parseInt(editStartBoarding.value) || 0;
            airportToEdit.endBoarding = parseInt(editEndBoarding.value) || 0;
            airportToEdit.pnlTimeLimit = parseInt(editPnlTimeLimit.value) || 0;
            airportToEdit.multipleAdl = editMultipleAdl.checked;
            airportToEdit.adlTimeLimit = parseInt(editAdlTimeLimit.value) || 0;
            airportToEdit.airportControlTime = parseInt(editAirportControlTime.value) || 0;
            airportToEdit.depTerm = editDepartureTerminal.value;
            airportToEdit.arrTerm = editArrivalTerminal.value;
            airportToEdit.goShowLimit = parseInt(editGoShowTimeLimit.value) || 0;
            airportToEdit.allowGoShow = editAllowGoShow.checked;
            airportToEdit.realWeight = editRealWeight.checked;
            airportToEdit.orderByClass = editOrderByClass.checked;
            airportToEdit.allowSpaceNames = editAllowSpaceNames.checked ? "Yes" : "";
            airportToEdit.pnlCapitalLetters = editPnlCapitalLetters.checked;
            airportToEdit.domesticDomesticMin = parseInt(editDomesticDomesticMin.value) || 0;
            airportToEdit.domesticDomesticMax = parseInt(editDomesticDomesticMax.value) || 0;
            airportToEdit.internationalDomesticMin = parseInt(editInternationalDomesticMin.value) || 0;
            airportToEdit.internationalDomesticMax = parseInt(editInternationalDomesticMax.value) || 0;
            airportToEdit.domesticInternationalMin = parseInt(editDomesticInternationalMin.value) || 0;
            airportToEdit.domesticInternationalMax = parseInt(editDomesticInternationalMax.value) || 0;
            airportToEdit.internationalInternationalMin = parseInt(editInternationalInternationalMin.value) || 0;
            airportToEdit.internationalInternationalMax = parseInt(editInternationalInternationalMax.value) || 0;
            airportToEdit.bagTag = editBagTag.value;
            airportToEdit.groupCheckin = editGroupCheckin.checked;
            airportToEdit.samePnrCheckin = editSamePnrCheckin.checked;
            airportToEdit.authorizeThroughCheckin = editAuthorizeThroughCheckin.checked;
            airportToEdit.specialCounterBaggage = editSpecialCounterBaggage.checked;
            airportToEdit.groupBaggagePooling = editGroupBaggagePooling.checked;
            airportToEdit.excessBaggagePayment = editExcessBaggagePayment.checked;
            airportToEdit.palTimeLimit = parseInt(editPalTimeLimit.value) || 0;
            airportToEdit.calTimeLimit = parseInt(editCalTimeLimit.value) || 0;
            airportToEdit.palTypeBAddress1 = editPalTypeBAddress1.value;
            airportToEdit.palTypeBAddressMan = editPalTypeBAddressMan.value;
            airportToEdit.palTypeBAddress2 = editPalTypeBAddress2.value;
            airportToEdit.palEmail = editPalEmail.value;
            airportToEdit.sendSsrDocCheck = editSendSsrDoc.checked;
            airportToEdit.sendSsrDoc = editSendSsrDoc.checked ? "Active" : "Deactivated";
            airportToEdit.priorityMvt = editPriorityMvt.checked;
            airportToEdit.apisContactName = editApisContactName.value;
            airportToEdit.apisPhone = editApisPhone.value;
            airportToEdit.apisEmail = editApisEmail.value;
            airportToEdit.salesClosingTime = parseInt(salesClosingBo.value) || 2;
            airportToEdit.classicBoarding = editClassicBoarding.checked;
            airportToEdit.barcodeReader = editBarcodeReader.checked;
            airportToEdit.autoReloadPnl = editAutoReloadPnl.checked;
            
            // Update the table
            updateTable();
            
            // Show success message
            showNotification(`DCS Airport ${airportToEdit.iataCode} updated successfully!`, 'success');
            
            // Close edit form
            closeEditForm();
        }

        // Open History Modal Function
        function openHistoryModal(airport) {
            airportForHistory = airport;
            
            // Update modal content
            historyModalTitle.textContent = `History - ${airport.iataCode}`;
            historyAirportName.textContent = `${airport.airportName} (${airport.iataCode})`;
            
            // Generate sample history data
            const historyData = generateHistoryData(airport);

            // Map a history action to an al-* category
            const histCat = (action) => {
                const a = (action || '').toLowerCase();
                if (a.includes('creat')) return 'added';
                if (a.includes('delet') || a.includes('remov')) return 'deleted';
                return 'edited';
            };
            const histIcons = { added: 'fa-plus-circle', edited: 'fa-pen', deleted: 'fa-trash' };

            const countText = document.getElementById('historyCountText');
            if (countText) countText.textContent = `${historyData.length} entr${historyData.length === 1 ? 'y' : 'ies'}`;

            // Populate history timeline (al-* design)
            if (historyData.length === 0) {
                historyTimeline.innerHTML = `<div class="al-empty"><i class="fas fa-inbox"></i><p>No history found</p></div>`;
            } else {
                historyTimeline.innerHTML = historyData.map((record, i) => {
                    const cat  = histCat(record.action);
                    const icon = histIcons[cat] || 'fa-circle';
                    const diff = (record.oldValue || record.newValue)
                        ? `<div class="al-entry-detail"><span style="color:#dc2626;">${record.oldValue || '—'}</span> <i class="fas fa-arrow-right" style="font-size:10px;color:#94a3b8;"></i> <span style="color:#16a34a;font-weight:600;">${record.newValue || '—'}</span></div>`
                        : '';
                    return `
                    <div class="al-entry" style="animation-delay:${i * 0.04}s">
                        <div class="al-entry-icon ${cat}"><i class="fas ${icon}"></i></div>
                        <div class="al-entry-body">
                            <div class="al-entry-top">
                                <span class="al-badge ${cat}">${(record.action || '').toUpperCase()}</span>
                                <span style="font-size:13px;font-weight:600;color:#1e293b;">${record.field || ''}</span>
                            </div>
                            ${diff}
                            <div class="al-entry-meta">
                                <span class="al-meta-item"><i class="fas fa-user"></i>${record.user || ''}</span>
                                <span class="al-meta-item"><i class="fas fa-clock"></i>${record.dateTime || ''}</span>
                            </div>
                        </div>
                    </div>`;
                }).join('');
            }

            // Show modal
            historyModal.classList.add('active');
        }

        // Generate Sample History Data
        function generateHistoryData(airport) {
            const actions = ["Updated", "Created", "Modified"];
            const fields = ["IATA Code", "Email", "Type B Address", "PNL Time Limit", "Status", "External DCS"];
            const users = ["admin.user", "system.admin", "airport.manager", "dcs.operator"];
            const dates = [
                "2024-01-15 10:30:45",
                "2024-01-14 14:20:30",
                "2024-01-13 09:15:22",
                "2024-01-12 16:45:10",
                "2024-01-11 11:10:05"
            ];
            
            const history = [];
            
            for (let i = 0; i < 5; i++) {
                const field = fields[Math.floor(Math.random() * fields.length)];
                let oldValue, newValue;
                
                if (field === "IATA Code") {
                    oldValue = "OLD" + airport.iataCode;
                    newValue = airport.iataCode;
                } else if (field === "Email") {
                    oldValue = "old." + airport.email;
                    newValue = airport.email;
                } else if (field === "Type B Address") {
                    oldValue = "OLD" + airport.typeBAddress1;
                    newValue = airport.typeBAddress1;
                } else if (field === "PNL Time Limit") {
                    oldValue = (airport.pnlTimeLimit - 100) + " min";
                    newValue = airport.pnlTimeLimit + " min";
                } else if (field === "Status") {
                    oldValue = airport.sendSsrDoc === "Active" ? "Deactivated" : "Active";
                    newValue = airport.sendSsrDoc;
                } else {
                    oldValue = "Previous value";
                    newValue = "Current value";
                }
                
                history.push({
                    dateTime: dates[i],
                    user: users[Math.floor(Math.random() * users.length)],
                    action: actions[Math.floor(Math.random() * actions.length)],
                    field: field,
                    oldValue: oldValue,
                    newValue: newValue
                });
            }
            
            return history;
        }

        // Update Pagination Info
        function updatePaginationInfo() {
            const totalItems = filteredData.length;
            const totalPages = Math.ceil(totalItems / rowsPerPage);
            const startItem = totalItems > 0 ? (currentPage - 1) * rowsPerPage + 1 : 0;
            const endItem = Math.min(currentPage * rowsPerPage, totalItems);
            
            pageInfo.textContent = `Showing ${startItem} to ${endItem} of ${totalItems} entries`;
            
            firstPageBtn.disabled = currentPage === 1;
            prevPageBtn.disabled = currentPage === 1;
            nextPageBtn.disabled = currentPage === totalPages || totalPages === 0;
            lastPageBtn.disabled = currentPage === totalPages || totalPages === 0;
            
            pageInput.value = currentPage;
            pageInput.max = totalPages;
        }

        // Update Page Numbers
        function updatePageNumbers() {
            const totalPages = Math.ceil(filteredData.length / rowsPerPage);
            pageNumbers.innerHTML = '';
            
            if (totalPages <= 1) return;
            
            addPageNumber(1);
            
            let startPage = Math.max(2, currentPage - 1);
            let endPage = Math.min(totalPages - 1, currentPage + 1);
            
            if (startPage > 2) {
                pageNumbers.innerHTML += '<span class="page-number">...</span>';
            }
            
            for (let i = startPage; i <= endPage; i++) {
                if (i !== 1 && i !== totalPages) {
                    addPageNumber(i);
                }
            }
            
            if (endPage < totalPages - 1) {
                pageNumbers.innerHTML += '<span class="page-number">...</span>';
            }
            
            if (totalPages > 1) {
                addPageNumber(totalPages);
            }
        }

        // Add Page Number Function
        function addPageNumber(page) {
            const pageElement = document.createElement('span');
            pageElement.className = 'page-number';
            if (page === currentPage) {
                pageElement.classList.add('active');
            }
            pageElement.textContent = page;
            pageElement.addEventListener('click', function() {
                currentPage = page;
                updateTable();
            });
            pageNumbers.appendChild(pageElement);
        }

        // Export to Excel Function
        function exportToExcel() {
            try {
                // Prepare data for export
                const exportData = filteredData.map(airport => ({
                    'Airport Name': airport.airportName,
                    'IATA Code': airport.iataCode,
                    'Type B Address 1': airport.typeBAddress1,
                    'Email': airport.email,
                    'PNL Time Limit (min)': airport.pnlTimeLimit,
                    'ADL Time Limit (min)': airport.adlTimeLimit,
                    'Start Check-in (min)': airport.startCheckin,
                    'End Check-in (min)': airport.endCheckin,
                    'Dep. Term': airport.depTerm,
                    'Arr. Term': airport.arrTerm,
                    'Send SSR DOC in PNL/ADL/PRL': airport.sendSsrDoc,
                    'External DCs': airport.externalDcs,
                    'Go-show time limit (days)': airport.goShowLimit
                }));
                
                // Create worksheet
                const worksheet = XLSX.utils.json_to_sheet(exportData);
                
                // Create workbook
                const workbook = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(workbook, worksheet, 'DCS Airports');
                
                // Generate filename with timestamp
                const timestamp = new Date().toISOString().slice(0, 19).replace(/[:]/g, '-');
                const filename = `DCS_Airports_${timestamp}.xlsx`;
                
                // Export to file
                XLSX.writeFile(workbook, filename);
                
                showNotification('Data exported successfully!', 'success');
                
            } catch (error) {
                console.error('Export error:', error);
                showNotification('Error exporting data. Please try again.', 'error');
            }
        }
        // Show Notification Function
        function showNotification(message, type) {
            // Create notification element
            const notification = document.createElement('div');
            notification.className = `notification ${type}`;
            notification.style.cssText = `
                position: fixed;
                top: 100px;
                right: 20px;
                padding: 12px 16px;
                background-color: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : type === 'info' ? '#3b82f6' : '#3b82f6'};
                color: white;
                border-radius: 4px;
                box-shadow: 0 3px 8px rgba(0,0,0,0.15);
                z-index: 1200;
                animation: slideIn 0.3s ease;
                font-weight: 500;
                max-width: 280px;
                font-size: 13px;
            `;
            
            notification.innerHTML = `
                <div style="display: flex; align-items: center; gap: 8px;">
                    <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i>
                    <span>${message}</span>
                </div>
            `;
            
            document.body.appendChild(notification);
            
            // Add CSS animation
            const style = document.createElement('style');
            style.textContent = `
                @keyframes slideIn {
                    from {
                        transform: translateX(100%);
                        opacity: 0;
                    }
                    to {
                        transform: translateX(0);
                        opacity: 1;
                    }
                }
                @keyframes slideOut {
                    from {
                        transform: translateX(0);
                        opacity: 1;
                    }
                    to {
                        transform: translateX(100%);
                        opacity: 0;
                    }
                }
            `;
            document.head.appendChild(style);
            
            // Remove notification after 3 seconds
            setTimeout(() => {
                notification.style.animation = 'slideOut 0.3s ease';
                setTimeout(() => {
                    if (notification.parentNode) {
                        notification.parentNode.removeChild(notification);
                    }
                    if (style.parentNode) {
                        style.parentNode.removeChild(style);
                    }
                }, 300);
            }, 3000);
        }
;

    (function() {
        const STORE_KEY = 'dcsHiddenColumns';
        const table = document.getElementById('dcsTable');
        const btn = document.getElementById('columnToggleBtn');
        const badge = document.getElementById('colHiddenBadge');
        if (!table || !btn) return;

        // Column names come straight from the table header (so they always match)
        const heads = Array.from(table.querySelectorAll('thead th'));
        const columns = heads.map((th, i) => {
            const lines = Array.from(th.querySelectorAll('.line1, .line2')).map(s => s.textContent.trim()).filter(Boolean);
            return { index: i + 1, name: (lines.join(' ') || th.textContent.replace(/\s+/g, ' ').trim()) };
        });

        let hidden = new Set();
        try { (JSON.parse(localStorage.getItem(STORE_KEY)) || []).forEach(n => { if (columns.some(c => c.name === n)) hidden.add(n); }); } catch (e) {}

        // One <style> rule set hides the chosen columns, so it keeps working after the table re-renders
        const styleEl = document.createElement('style'); styleEl.id = 'dcsColumnStyle'; document.head.appendChild(styleEl);
        function applyHidden() {
            styleEl.textContent = columns.filter(c => hidden.has(c.name)).map(c =>
                `#dcsTable thead th:nth-child(${c.index}), #dcsTable tbody td:nth-child(${c.index}) { display: none; }`).join('\n');
            const n = hidden.size;
            badge.style.display = n ? 'inline-flex' : 'none';
            badge.textContent = n;
            try { localStorage.setItem(STORE_KEY, JSON.stringify(Array.from(hidden))); } catch (e) {}
            renderPanelState();
        }

        // ---- Panel ----
        const panel = document.createElement('div');
        panel.className = 'col-panel'; panel.id = 'columnPanel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Show or hide columns');
        panel.innerHTML = `
            <div class="col-panel-head">
                <div class="col-panel-title"><b>Show / Hide columns</b><span id="colPanelSummary"></span></div>
                <button type="button" class="col-panel-close" id="colPanelClose" aria-label="Close" title="Close"><i class="fas fa-times"></i></button>
            </div>
            <div class="col-panel-hint">Tick the columns you want to <b>hide</b>. This panel stays open until you close it.</div>
            <ul class="col-list" id="colList"></ul>
            <div class="col-panel-foot">
                <button type="button" class="col-foot-btn" id="colShowAll"><i class="fas fa-eye"></i> Show all</button>
                <button type="button" class="col-foot-btn primary" id="colDone">Done</button>
            </div>`;
        document.body.appendChild(panel);
        const list = panel.querySelector('#colList');
        columns.forEach(c => {
            const li = document.createElement('li');
            li.innerHTML = `<label class="col-item"><input type="checkbox" data-col="${c.index}"><span class="col-box"><i class="fas fa-check"></i></span><span class="col-name"></span><span class="col-state"></span></label>`;
            li.querySelector('.col-name').textContent = c.name;
            list.appendChild(li);
        });
        function renderPanelState() {
            list.querySelectorAll('input').forEach(inp => {
                const c = columns[inp.dataset.col - 1], isHidden = hidden.has(c.name);
                inp.checked = isHidden;
                inp.closest('.col-item').querySelector('.col-state').innerHTML = isHidden ? '<i class="fas fa-eye-slash"></i> Hidden' : '<i class="fas fa-eye"></i> Shown';
            });
            panel.querySelector('#colPanelSummary').textContent = hidden.size ? `${hidden.size} of ${columns.length} columns hidden` : `All ${columns.length} columns shown`;
            panel.querySelector('#colShowAll').disabled = hidden.size === 0;
            panel.querySelector('#colShowAll').style.opacity = hidden.size === 0 ? '0.5' : '1';
        }

        list.addEventListener('change', e => {
            const inp = e.target.closest('input[data-col]');
            if (!inp) return;
            const c = columns[inp.dataset.col - 1];
            if (inp.checked) {
                if (hidden.size >= columns.length - 1) { inp.checked = false; toast('At least one column must stay visible.'); return; }
                hidden.add(c.name);
            } else hidden.delete(c.name);
            applyHidden();
        });
        panel.querySelector('#colShowAll').addEventListener('click', () => { hidden.clear(); applyHidden(); });

        // ---- Open / close: only by the button, the X or Done (never on an outside click) ----
        function place() {
            const r = btn.getBoundingClientRect(), w = panel.offsetWidth || 330, m = 12;
            let left = Math.min(Math.max(r.left, m), window.innerWidth - w - m);
            let top = r.bottom + 8;
            const maxH = window.innerHeight - top - m;
            panel.style.left = left + 'px'; panel.style.top = top + 'px';
            list.style.maxHeight = Math.max(160, Math.min(360, maxH - 190)) + 'px';
        }
        function open() { panel.classList.add('open'); btn.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); place(); }
        function close() { panel.classList.remove('open'); btn.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); }
        btn.addEventListener('click', () => panel.classList.contains('open') ? close() : open());
        panel.querySelector('#colPanelClose').addEventListener('click', close);
        panel.querySelector('#colDone').addEventListener('click', close);
        window.addEventListener('resize', () => { if (panel.classList.contains('open')) place(); });
        document.addEventListener('scroll', () => { if (panel.classList.contains('open')) place(); }, true);

        function toast(msg) { if (typeof showNotification === 'function') showNotification(msg, 'error'); }

        applyHidden();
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
