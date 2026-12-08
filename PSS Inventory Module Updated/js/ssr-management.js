// Complete SSR Options Data (unchanged)
        const ssrOptionsData = [
            { code: "OTHS", description: "Requires action or provides reservations related information" },
            { code: "MAAS", description: "Meet and Assist" },
            { code: "WCHR", description: "Passenger requires wheelchair for distance to/from a destination" },
            { code: "SEMN", description: "Ship's crew - Seamen" },
            { code: "XBAG", description: "Excess baggage" },
            { code: "UMNIR", description: "Unaccompanied minor" },
            { code: "CHLD", description: "Child" },
            { code: "INFT", description: "Infant" },
            { code: "SMSB", description: "Smoking Bulkhead Seat" },
            { code: "TKNE", description: "Ticket Number for Electronic Tickets" },
            { code: "ADTK", description: "Advise if ticketed" },
            { code: "TKNX", description: "AIRIMP back-up code for EDIFACT cancel electronic messages" },
            { code: "AOXY", description: "Airline Supplied Oxygen" },
            { code: "PETC", description: "Animal in Cabin" },
            { code: "AVIH", description: "Animal In Hold" },
            { code: "AVML", description: "Asian Vegetarian Meal" },
            { code: "TKNC", description: "Automatically generated paper TCNs" },
            { code: "BSCT", description: "Bassinet / Carrycot / Baby Basket" },
            { code: "SLPR", description: "Berth/Bed in the cabin (but excludes stretcher)" },
            { code: "BIKE", description: "Bicycle" },
            { code: "BLML", description: "Bland/Soft Meal" },
            { code: "BULK", description: "Bulky Baggage" },
            { code: "CHML", description: "Child Meal" },
            { code: "CLID", description: "Client identification" },
            { code: "CVIP", description: "Corporate VIP" },
            { code: "COUR", description: "Courier" },
            { code: "CRUZ", description: "Cruise Passenger" },
            { code: "DEAF", description: "Deaf passenger (accompagnied by hearing dog)" },
            { code: "DEPA", description: "Deportee - accompanied by an escort" },
            { code: "DEPU", description: "Deportee - unaccompanied" },
            { code: "DBML", description: "Diabetic meal" },
            { code: "DPNA", description: "Disabled passenger with intellectual or developmental disability" },
            { code: "EXST", description: "Extra Seat" },
            { code: "CBBG", description: "Extra seat for cabin baggage" },
            { code: "FRAV", description: "First Available" },
            { code: "FOID", description: "Form of Identification" },
            { code: "FRAG", description: "Fragile Baggage" },
            { code: "FQTR", description: "Frequent traveller award redemption journey" },
            { code: "FQTV", description: "Frequent traveller mileage program information" },
            { code: "FQTU", description: "Frequent traveller requesting redemption for upgrade" },
            { code: "FQTS", description: "Frequent traveller service benefit information" },
            { code: "FPML", description: "Fruit platter" },
            { code: "GFML", description: "Glutten free Meal" },
            { code: "GRPF", description: "Group Fare data" },
            { code: "GPST", description: "Group Seat Request" },
            { code: "GRPK", description: "Group space passive notification" },
            { code: "HNML", description: "Hindu Meal" },
            { code: "BBML", description: "Infant/Baby Food" },
            { code: "KSML", description: "Kosher Meal" },
            { code: "LCML", description: "Low calories meal" },
            { code: "LFML", description: "Low cholesterol, low fat Meal" },
            { code: "LSML", description: "Low sodium Meal, no salt added Meal" },
            { code: "TKNM", description: "Manually entered ticket number(s) to report handwritten" },
            { code: "MEDA", description: "Medical Case" },
            { code: "MEQT", description: "Medical Equipment" },
            { code: "UNZZ", description: "Minor over 12 years travelling alone" },
            { code: "MOML", description: "Muslim Meal" },
            { code: "NAME", description: "Name change caused segments status change" },
            { code: "NOML", description: "No meal" },
            { code: "NSSA", description: "No Smoking Aisle Seat" },
            { code: "NSSB", description: "No Smoking Bulkhead Seat" },
            { code: "NSSR", description: "No Smoking Rear-Facing Seat" },
            { code: "NSST", description: "No Smoking Seat" },
            { code: "NSSW", description: "No Smoking Window Seat" },
            { code: "NLML", description: "Non lactose meal" },
            { code: "TKNR", description: "Notification that an electronically ticketed reservation" },
            { code: "WCOB", description: "On-board wheelchair - provided by airline (by bilateral agreement)" }
        ];

        // Initial SSR Groups Data (usage = how frequently the group is applied)
        let ssrGroups = [
            { id: 1,  name: "food",            description: "Food related services",        usage: 1180, codes: ["BBML", "AVML", "HNML", "KSML", "MOML"] },
            { id: 2,  name: "general",         description: "General services",             usage: 1320, codes: ["CHLD", "INFT", "UMNIR", "WCHR"] },
            { id: 3,  name: "special",         description: "Special handling",             usage: 760,  codes: ["MAAS", "WCHR", "DEAF", "DPNA"] },
            { id: 4,  name: "minors",          description: "Minor services",               usage: 940,  codes: ["UMNIR", "CHLD", "INFT", "UNZZ"] },
            { id: 5,  name: "meals",           description: "Special meal requests",        usage: 1080, codes: ["AVML", "BLML", "CHML", "DBML", "GFML", "FPML"] },
            { id: 6,  name: "medical",         description: "Medical assistance",           usage: 870,  codes: ["MEDA", "MEQT", "AOXY", "DEAF", "DPNA"] },
            { id: 7,  name: "baggage",         description: "Baggage handling",             usage: 1010, codes: ["XBAG", "BULK", "FRAG", "CBBG", "BIKE"] },
            { id: 8,  name: "wheelchair",      description: "Mobility assistance",          usage: 1450, codes: ["WCHR", "WCOB", "MAAS"] },
            { id: 9,  name: "dietary",         description: "Dietary restrictions",         usage: 690,  codes: ["DBML", "GFML", "LCML", "LFML", "LSML", "NLML"] },
            { id: 10, name: "frequent flyer",  description: "Loyalty program services",     usage: 980,  codes: ["FQTV", "FQTR", "FQTU", "FQTS"] },
            { id: 11, name: "seating",         description: "Seat preferences",             usage: 1150, codes: ["NSSA", "NSSB", "NSST", "NSSW", "EXST", "SMSB"] },
            { id: 12, name: "infants",         description: "Infant care",                  usage: 820,  codes: ["INFT", "BBML", "BSCT"] },
            { id: 13, name: "deportees",       description: "Deportee handling",            usage: 210,  codes: ["DEPA", "DEPU"] },
            { id: 14, name: "animals",         description: "Animal transport",             usage: 340,  codes: ["PETC", "AVIH"] },
            { id: 15, name: "ticketing",       description: "Ticketing & documentation",    usage: 600,  codes: ["TKNE", "TKNM", "TKNR", "TKNC", "ADTK"] },
            { id: 16, name: "corporate",       description: "Corporate & courier services", usage: 280,  codes: ["CVIP", "CLID", "COUR", "CRUZ"] }
        ];

        // ─── ACTIVITY LOG (al-* timeline design, same as Offer Templates) ─────────
        let ssrActivityLogData = [];
        let alActiveFilter = 'all';

        const SSR_CATS = {
            'Creation':     { key: 'added',   label: 'CREATION',     icon: 'fa-plus-circle' },
            'Modification': { key: 'edited',  label: 'MODIFICATION', icon: 'fa-pen' },
            'Code Update':  { key: 'export',  label: 'CODE UPDATE',  icon: 'fa-right-left' },
            'Deletion':     { key: 'deleted', label: 'DELETION',     icon: 'fa-trash' }
        };
        function alCatOf(action) { return (SSR_CATS[action] || SSR_CATS['Modification']).key; }

        function generateSsrActivityLog(count) {
            const arr = [];
            const actions = ['Creation', 'Modification', 'Deletion', 'Code Update'];
            const users = ['devadmin', 'admin', 'super admin', 'Afrin MS', 'John Doe', 'shahin.ahmed', 'nasrin.sultana', 'rakib.hasan', 'farzana.khan', 'sohel.rahman'];
            const now = new Date();
            for (let i = 0; i < count; i++) {
                const d = new Date(now);
                d.setDate(d.getDate() - Math.floor(Math.random() * 90));
                d.setHours(Math.floor(Math.random() * 24));
                d.setMinutes(Math.floor(Math.random() * 60));
                const act = actions[Math.floor(Math.random() * actions.length)];
                const user = users[Math.floor(Math.random() * users.length)];
                const g = ssrGroups.length ? ssrGroups[Math.floor(Math.random() * ssrGroups.length)] : { name: 'sample', id: 1, codes: [] };
                const codeCount = (g.codes || []).length;
                let details = '';
                switch (act) {
                    case 'Creation':     details = `Created new SSR group "${g.name}" with ID ${g.id}`; break;
                    case 'Modification': details = `Modified SSR group "${g.name}" - Updated ${Math.random() > 0.5 ? 'description' : 'name'}`; break;
                    case 'Deletion':     details = `Deleted SSR group "${g.name}"`; break;
                    case 'Code Update':  details = `Updated codes of "${g.name}" (${codeCount} code${codeCount !== 1 ? 's' : ''})`; break;
                }
                arr.push({
                    id: i + 1,
                    date: d,
                    user: user,
                    action: act,
                    group: g.name,
                    groupId: g.id,
                    groupCodes: (g.codes || []).join(', ') || '-',
                    details: details
                });
            }
            return arr.sort((a, b) => b.date - a.date);
        }

        function initActivityLog() {
            if (!ssrActivityLogData.length) ssrActivityLogData = generateSsrActivityLog(30);
            alActiveFilter = 'all';
            document.querySelectorAll('#alFilterTabs .al-filter-tab').forEach(b => {
                b.className = 'al-filter-tab';
                if (b.dataset.filter === 'all') b.classList.add('f-all');
                b.onclick = () => {
                    alActiveFilter = b.dataset.filter;
                    document.querySelectorAll('#alFilterTabs .al-filter-tab').forEach(x => x.className = 'al-filter-tab');
                    const cls = alActiveFilter === 'all'    ? 'f-all'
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
            return ssrActivityLogData.filter(item => {
                if (alActiveFilter !== 'all' && alCatOf(item.action) !== alActiveFilter) return false;
                if (searchText) {
                    const s = `${item.group} ${item.details} ${item.user} ${item.action}`.toLowerCase();
                    if (!s.includes(searchText)) return false;
                }
                return true;
            });
        }

        function updateAlStats() {
            const counts = { added: 0, edited: 0, export: 0, deleted: 0 };
            ssrActivityLogData.forEach(i => { const k = alCatOf(i.action); if (counts[k] !== undefined) counts[k]++; });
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
                const meta = SSR_CATS[item.action] || SSR_CATS['Modification'];
                const d = new Date(item.date);
                const dateStr = d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
                const timeStr = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
                return `
                    <div class="al-entry" style="animation-delay:${i * 0.03}s">
                        <div class="al-entry-icon ${meta.key}"><i class="fas ${meta.icon}"></i></div>
                        <div class="al-entry-body">
                            <div class="al-entry-top">
                                <span class="al-badge ${meta.key}">${meta.label}</span>
                                <span style="font-size:13px;font-weight:600;color:#1e293b;">${item.group}</span>
                            </div>
                            <div class="al-entry-detail">${item.details}</div>
                            <div class="al-entry-meta">
                                <span class="al-meta-item"><i class="fas fa-user"></i>${item.user}</span>
                                <span class="al-meta-item"><i class="fas fa-clock"></i>${dateStr} ${timeStr}</span>
                                <span class="al-meta-item"><i class="fas fa-hashtag"></i>ID ${item.groupId} · ${item.groupCodes}</span>
                            </div>
                        </div>
                    </div>`;
            }).join('');

            if (filtered.length > 30) {
                timeline.innerHTML += `<div style="text-align:center;color:#94a3b8;font-size:12px;padding:8px 0 2px;">Showing first 30 of ${filtered.length} entries — refine your search to see more.</div>`;
            }
        }

        function exportActivityLog() {
            const filtered = getFilteredActivityLog();
            let csv = 'Date,Time,User,Action,Group ID,Group Name,Codes,Details\n';
            filtered.forEach(item => {
                const date = new Date(item.date);
                const formattedDate = date.toLocaleDateString('en-GB');
                const formattedTime = date.toLocaleTimeString('en-GB');
                csv += `"${formattedDate}","${formattedTime}","${item.user}","${item.action}",${item.groupId},"${item.group}","${item.groupCodes}","${item.details}"\n`;
            });
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `ssr_activity_log_${new Date().toISOString().split('T')[0]}.csv`;
            link.click();
            URL.revokeObjectURL(url);
        }

        document.addEventListener('DOMContentLoaded', function() {
            const moduleButtons = document.querySelectorAll('.module-btn');
            const adminButton = document.getElementById('adminButton');
            const sidebar = document.getElementById('sidebar');
            const sidebarToggle = document.getElementById('sidebarToggle');
            const newSsrGroupBtn = document.getElementById('newSsrGroupBtn');
            const ssrGroupNameInput = document.getElementById('ssrGroupName');
            const dropdownInputContainer = document.getElementById('dropdownInputContainer');
            const dropdownOptions = document.getElementById('dropdownOptions');
            const ssrGroupsTableBody = document.getElementById('ssrGroupsTableBody');
            const modalTitle = document.getElementById('modalTitle');
            const newSsrGroupModal = document.getElementById('newSsrGroupModal');
            const closeNewSsrGroupModal = document.getElementById('closeNewSsrGroupModal');
            const cancelSsrGroupBtn = document.getElementById('cancelSsrGroupBtn');
            const saveSsrGroupBtn = document.getElementById('saveSsrGroupBtn');
            const groupNameInput = document.getElementById('groupName');
            const groupDescriptionInput = document.getElementById('groupDescription');
            const modalDropdownInputContainer = document.getElementById('modalDropdownInputContainer');
            const modalDropdownOptions = document.getElementById('modalDropdownOptions');
            const modalSelectAllBtn = document.getElementById('modalSelectAllBtn');
            const modalDeselectAllBtn = document.getElementById('modalDeselectAllBtn');
            const editGroupIdInput = document.getElementById('editGroupId');
            const deleteConfirmationModal = document.getElementById('deleteConfirmationModal');
            const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
            const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
            const deleteConfirmationDetails = document.getElementById('deleteConfirmationDetails');

            // State variables
            let selectedOptions = [];
            let modalSelectedOptions = [];
            let dropdownOpen = false;
            let modalDropdownOpen = false;
            let deleteGroupId = null;

            // Sidebar Toggle
            if (sidebarToggle) {
                sidebarToggle.addEventListener('click', function(e) {
                    e.preventDefault();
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
            }

            const savedState = localStorage.getItem('sidebarCollapsed');
            if (savedState === 'true') {
                sidebar.classList.add('collapsed');
                const icon = sidebarToggle.querySelector('i');
                if (icon) {
                    icon.classList.remove('fa-chevron-left');
                    icon.classList.add('fa-chevron-right');
                }
            }

            // Admin Button
            if (adminButton) {
                adminButton.addEventListener('click', function() {
                    window.location.href = '../PSS Admin Module/homepage.html';
                });
            }

            // Module Buttons
            moduleButtons.forEach(button => {
                if (button === adminButton) return;
                button.addEventListener('click', function() {
                    moduleButtons.forEach(btn => btn.classList.remove('active'));
                    this.classList.add('active');
                });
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

            // ========== SSR MANAGEMENT FUNCTIONS (unchanged) ==========
            const SSR_AVATAR_PALETTE = [
                ['#1A3C7A', '#0d4fa8'], ['#0f766e', '#14b8a6'], ['#9333ea', '#c084fc'],
                ['#ea580c', '#fb923c'], ['#be123c', '#fb7185'], ['#0369a1', '#38bdf8'],
                ['#4d7c0f', '#84cc16'], ['#b45309', '#f59e0b']
            ];
            const MAX_VISIBLE_CODES = 8;
            const SSR_ROWS_PER_PAGE = 9;

            let ssrCurrentPage = 1;
            let ssrCurrentData = [];   // full dataset for the current view (sorted or filtered)

            function sortByUsage(list) {
                return [...list].sort((a, b) => (b.usage || 0) - (a.usage || 0));
            }

            // Set the dataset to display (most-used first by default), then render page 1
            function setTableData(data, resetPage = true) {
                ssrCurrentData = data;
                if (resetPage) ssrCurrentPage = 1;
                renderTablePage();
            }

            // Default view: all groups, most used first
            function refreshTable() {
                setTableData(sortByUsage(ssrGroups));
            }

            function renderTablePage() {
                const total = ssrCurrentData.length;
                const totalPages = Math.max(1, Math.ceil(total / SSR_ROWS_PER_PAGE));
                if (ssrCurrentPage > totalPages) ssrCurrentPage = totalPages;
                const start = (ssrCurrentPage - 1) * SSR_ROWS_PER_PAGE;
                const pageGroups = ssrCurrentData.slice(start, start + SSR_ROWS_PER_PAGE);
                renderRows(pageGroups, start);
                updatePaginationInfo();
                updatePageNumbers();
                updatePaginationButtons();
            }

            function renderRows(groups, offset) {
                ssrGroupsTableBody.innerHTML = '';

                if (groups.length === 0) {
                    ssrGroupsTableBody.innerHTML = '<tr><td colspan="3" style="text-align: center; padding: 48px; color: #999;"><i class="fa-solid fa-layer-group" style="font-size:34px;display:block;margin-bottom:12px;color:#cbd5e1;"></i>No SSR groups found. Click "New SSR Group" to create one.</td></tr>';
                    return;
                }

                groups.forEach((group, idx) => {
                    const codes = group.codes || [];
                    const shown = codes.slice(0, MAX_VISIBLE_CODES)
                        .map(code => `<span class="ssr-code-badge">${code}</span>`).join('');
                    const extra = codes.length > MAX_VISIBLE_CODES
                        ? `<span class="ssr-code-badge ssr-code-more">+${codes.length - MAX_VISIBLE_CODES}</span>` : '';
                    const subtitle = group.description || `${codes.length} code${codes.length !== 1 ? 's' : ''}`;

                    const row = document.createElement('tr');
                    row.innerHTML = `
                        <td>
                            <div class="group-name-cell">
                                <div class="group-name-text">
                                    <span class="gname">${group.name}</span>
                                    <span class="gdesc">${subtitle}</span>
                                </div>
                            </div>
                        </td>
                        <td><div class="ssr-code-list">${shown}${extra}</div></td>
                        <td class="action-cell"><div class="action-buttons"><button class="btn-edit" data-id="${group.id}"><i class="fa-solid fa-edit"></i> Edit</button><button class="btn-delete" data-id="${group.id}"><i class="fa-solid fa-trash"></i> Delete</button></div></td>
                    `;
                    ssrGroupsTableBody.appendChild(row);
                });

                document.querySelectorAll('.btn-edit').forEach(btn => {
                    btn.addEventListener('click', function() {
                        editGroup(parseInt(this.getAttribute('data-id')));
                    });
                });

                document.querySelectorAll('.btn-delete').forEach(btn => {
                    btn.addEventListener('click', function() {
                        showDeleteConfirmation(parseInt(this.getAttribute('data-id')));
                    });
                });
            }

            // ----- Pagination (matches Aircraft Types) -----
            function updatePaginationInfo() {
                const info = document.getElementById('ssrPageInfo');
                if (!info) return;
                const total = ssrCurrentData.length;
                if (total === 0) { info.textContent = 'No results found'; return; }
                const start = (ssrCurrentPage - 1) * SSR_ROWS_PER_PAGE + 1;
                const end = Math.min(ssrCurrentPage * SSR_ROWS_PER_PAGE, total);
                info.textContent = `Showing ${start} to ${end} of ${total} entries`;
            }

            function addSsrPageNumber(page, container) {
                const el = document.createElement('span');
                el.className = 'page-number' + (page === ssrCurrentPage ? ' active' : '');
                el.textContent = page;
                el.addEventListener('click', function() { ssrCurrentPage = page; renderTablePage(); });
                container.appendChild(el);
            }

            function addSsrDots(container) {
                const el = document.createElement('span');
                el.className = 'page-number dots';
                el.textContent = '...';
                container.appendChild(el);
            }

            function updatePageNumbers() {
                const container = document.getElementById('ssrPageNumbers');
                if (!container) return;
                container.innerHTML = '';
                const totalPages = Math.ceil(ssrCurrentData.length / SSR_ROWS_PER_PAGE);
                if (totalPages <= 1) return;

                addSsrPageNumber(1, container);
                const startPage = Math.max(2, ssrCurrentPage - 1);
                const endPage = Math.min(totalPages - 1, ssrCurrentPage + 1);
                if (startPage > 2) addSsrDots(container);
                for (let i = startPage; i <= endPage; i++) {
                    if (i !== 1 && i !== totalPages) addSsrPageNumber(i, container);
                }
                if (endPage < totalPages - 1) addSsrDots(container);
                addSsrPageNumber(totalPages, container);
            }

            function updatePaginationButtons() {
                const totalPages = Math.ceil(ssrCurrentData.length / SSR_ROWS_PER_PAGE);
                const first = document.getElementById('ssrFirstPage');
                const prev = document.getElementById('ssrPrevPage');
                const next = document.getElementById('ssrNextPage');
                const last = document.getElementById('ssrLastPage');
                if (!first) return;
                first.disabled = ssrCurrentPage === 1;
                prev.disabled = ssrCurrentPage === 1;
                next.disabled = ssrCurrentPage === totalPages || totalPages === 0;
                last.disabled = ssrCurrentPage === totalPages || totalPages === 0;
                const input = document.getElementById('ssrPageInput');
                if (input) { input.value = ssrCurrentPage; input.max = totalPages; }
            }

            function editGroup(groupId) {
                const group = ssrGroups.find(g => g.id === groupId);
                if (!group) return;
                
                editGroupIdInput.value = group.id;
                groupNameInput.value = group.name;
                groupDescriptionInput.value = group.description || '';
                modalSelectedOptions = [...group.codes];
                modalTitle.textContent = "Edit SSR Group";
                
                updateModalDropdownInput();
                updateModalDropdownCheckboxes();
                
                newSsrGroupModal.classList.add('show');
            }

            function showDeleteConfirmation(groupId) {
                const group = ssrGroups.find(g => g.id === groupId);
                if (!group) return;
                
                deleteGroupId = groupId;
                deleteConfirmationDetails.textContent = `Group: ${group.name} (${group.codes.join(', ')})`;
                deleteConfirmationModal.classList.add('show');
            }

            function closeModal() {
                newSsrGroupModal.classList.remove('show');
            }

            function closeDeleteModal() {
                deleteConfirmationModal.classList.remove('show');
                deleteGroupId = null;
            }

            function resetForm() {
                editGroupIdInput.value = '';
                groupNameInput.value = '';
                groupDescriptionInput.value = '';
                modalSelectedOptions = [];
                updateModalDropdownInput();
                updateModalDropdownCheckboxes();
            }

            function saveSsrGroup() {
                if (!groupNameInput.value.trim()) {
                    alert('Please enter SSR Group Name');
                    return;
                }

                if (modalSelectedOptions.length === 0) {
                    alert('Please select at least one SSR Code');
                    return;
                }

                const groupData = {
                    id: editGroupIdInput.value ? parseInt(editGroupIdInput.value) : Date.now(),
                    name: groupNameInput.value.trim(),
                    description: groupDescriptionInput.value.trim(),
                    codes: [...modalSelectedOptions]
                };

                if (editGroupIdInput.value) {
                    const index = ssrGroups.findIndex(g => g.id === parseInt(editGroupIdInput.value));
                    if (index !== -1) {
                        // Preserve the existing usage so the edited group keeps its ranking
                        groupData.usage = ssrGroups[index].usage || 0;
                        ssrGroups[index] = groupData;
                    }
                } else {
                    // New group: rank it at the top so it's immediately visible
                    groupData.usage = Math.max(0, ...ssrGroups.map(g => g.usage || 0)) + 1;
                    ssrGroups.push(groupData);
                }

                refreshTable();
                closeModal();
                resetForm();
            }

            function confirmDeleteGroup() {
                if (deleteGroupId) {
                    ssrGroups = ssrGroups.filter(group => group.id !== deleteGroupId);
                    refreshTable();
                    closeDeleteModal();
                    deleteGroupId = null;
                }
            }

            if (ssrGroupNameInput) {
                ssrGroupNameInput.addEventListener('input', function() {
                    const searchTerm = this.value.trim().toLowerCase();
                    if (searchTerm) {
                        const filtered = ssrGroups.filter(group =>
                            group.name.toLowerCase().includes(searchTerm) ||
                            group.codes.some(code => code.toLowerCase().includes(searchTerm))
                        );
                        setTableData(sortByUsage(filtered));
                    } else {
                        refreshTable();
                    }
                });
            }

            // ── Pagination controls
            const ssrFirstPage = document.getElementById('ssrFirstPage');
            const ssrPrevPage  = document.getElementById('ssrPrevPage');
            const ssrNextPage  = document.getElementById('ssrNextPage');
            const ssrLastPage  = document.getElementById('ssrLastPage');
            const ssrPageInput = document.getElementById('ssrPageInput');

            if (ssrFirstPage) ssrFirstPage.addEventListener('click', function() {
                if (ssrCurrentPage > 1) { ssrCurrentPage = 1; renderTablePage(); }
            });
            if (ssrPrevPage) ssrPrevPage.addEventListener('click', function() {
                if (ssrCurrentPage > 1) { ssrCurrentPage--; renderTablePage(); }
            });
            if (ssrNextPage) ssrNextPage.addEventListener('click', function() {
                const totalPages = Math.ceil(ssrCurrentData.length / SSR_ROWS_PER_PAGE);
                if (ssrCurrentPage < totalPages) { ssrCurrentPage++; renderTablePage(); }
            });
            if (ssrLastPage) ssrLastPage.addEventListener('click', function() {
                const totalPages = Math.ceil(ssrCurrentData.length / SSR_ROWS_PER_PAGE);
                if (ssrCurrentPage < totalPages) { ssrCurrentPage = totalPages; renderTablePage(); }
            });
            if (ssrPageInput) ssrPageInput.addEventListener('change', function() {
                const totalPages = Math.ceil(ssrCurrentData.length / SSR_ROWS_PER_PAGE);
                let page = parseInt(this.value);
                if (isNaN(page) || page < 1) page = 1;
                else if (page > totalPages) page = totalPages;
                ssrCurrentPage = page;
                this.value = page;
                renderTablePage();
            });

            // ========== DROPDOWN FUNCTIONS (unchanged) ==========
            function renderDropdownOptions() {
                dropdownOptions.innerHTML = '';
                
                const controlsDiv = document.createElement('div');
                controlsDiv.className = 'dropdown-controls';
                controlsDiv.innerHTML = '<button class="select-all-btn" id="selectAllBtn">Select All</button><button class="deselect-all-btn" id="deselectAllBtn">Deselect All</button>';
                dropdownOptions.appendChild(controlsDiv);

                document.getElementById('selectAllBtn')?.addEventListener('click', function(e) {
                    e.stopPropagation();
                    selectedOptions = ssrOptionsData.map(opt => opt.code);
                    updateDropdownInput();
                    updateDropdownCheckboxes();
                });

                document.getElementById('deselectAllBtn')?.addEventListener('click', function(e) {
                    e.stopPropagation();
                    selectedOptions = [];
                    updateDropdownInput();
                    updateDropdownCheckboxes();
                });

                ssrOptionsData.forEach(option => {
                    const optionElement = document.createElement('div');
                    optionElement.className = 'dropdown-option';
                    optionElement.dataset.code = option.code;
                    optionElement.innerHTML = `
                        <input type="checkbox" class="option-checkbox" id="main-option-${option.code}">
                        <div><span class="option-code">${option.code}</span> <span class="option-description">${option.description}</span></div>
                    `;
                    
                    const checkbox = optionElement.querySelector('.option-checkbox');
                    checkbox.checked = selectedOptions.includes(option.code);
                    if (checkbox.checked) optionElement.classList.add('selected');

                    optionElement.addEventListener('click', function(e) {
                        if (e.target.type !== 'checkbox') {
                            checkbox.checked = !checkbox.checked;
                            checkbox.dispatchEvent(new Event('change'));
                        }
                    });

                    checkbox.addEventListener('change', function() {
                        const code = optionElement.dataset.code;
                        if (this.checked) {
                            if (!selectedOptions.includes(code)) selectedOptions.push(code);
                            optionElement.classList.add('selected');
                        } else {
                            const index = selectedOptions.indexOf(code);
                            if (index > -1) selectedOptions.splice(index, 1);
                            optionElement.classList.remove('selected');
                        }
                        updateDropdownInput();
                    });

                    dropdownOptions.appendChild(optionElement);
                });
            }

            function renderModalDropdownOptions() {
                modalDropdownOptions.innerHTML = '';
                
                const controlsDiv = document.createElement('div');
                controlsDiv.className = 'dropdown-controls';
                controlsDiv.innerHTML = '<button class="select-all-btn" id="modalSelectAllBtnInside">Select All</button><button class="deselect-all-btn" id="modalDeselectAllBtnInside">Deselect All</button>';
                modalDropdownOptions.appendChild(controlsDiv);

                document.getElementById('modalSelectAllBtnInside')?.addEventListener('click', function(e) {
                    e.stopPropagation();
                    modalSelectedOptions = ssrOptionsData.map(opt => opt.code);
                    updateModalDropdownInput();
                    updateModalDropdownCheckboxes();
                });

                document.getElementById('modalDeselectAllBtnInside')?.addEventListener('click', function(e) {
                    e.stopPropagation();
                    modalSelectedOptions = [];
                    updateModalDropdownInput();
                    updateModalDropdownCheckboxes();
                });

                ssrOptionsData.forEach(option => {
                    const optionElement = document.createElement('div');
                    optionElement.className = 'dropdown-option';
                    optionElement.dataset.code = option.code;
                    optionElement.innerHTML = `
                        <input type="checkbox" class="option-checkbox" id="modal-option-${option.code}">
                        <div><span class="option-code">${option.code}</span> <span class="option-description">${option.description}</span></div>
                    `;
                    
                    const checkbox = optionElement.querySelector('.option-checkbox');
                    checkbox.checked = modalSelectedOptions.includes(option.code);
                    if (checkbox.checked) optionElement.classList.add('selected');

                    optionElement.addEventListener('click', function(e) {
                        if (e.target.type !== 'checkbox') {
                            checkbox.checked = !checkbox.checked;
                            checkbox.dispatchEvent(new Event('change'));
                        }
                    });

                    checkbox.addEventListener('change', function() {
                        const code = optionElement.dataset.code;
                        if (this.checked) {
                            if (!modalSelectedOptions.includes(code)) modalSelectedOptions.push(code);
                            optionElement.classList.add('selected');
                        } else {
                            const index = modalSelectedOptions.indexOf(code);
                            if (index > -1) modalSelectedOptions.splice(index, 1);
                            optionElement.classList.remove('selected');
                        }
                        updateModalDropdownInput();
                    });

                    modalDropdownOptions.appendChild(optionElement);
                });
            }

            function updateDropdownInput() {
                dropdownInputContainer.innerHTML = '';
                if (selectedOptions.length === 0) {
                    dropdownInputContainer.innerHTML = '<span class="dropdown-placeholder">Click to select SSR codes</span>';
                } else {
                    selectedOptions.forEach(code => {
                        const option = ssrOptionsData.find(o => o.code === code);
                        if (option) {
                            const tag = document.createElement('div');
                            tag.className = 'selected-tag';
                            tag.innerHTML = `${option.code} <button class="selected-tag-remove" data-code="${option.code}" data-type="main"><i class="fa-solid fa-times"></i></button>`;
                            tag.querySelector('.selected-tag-remove').addEventListener('click', function(e) {
                                e.stopPropagation();
                                const codeToRemove = this.getAttribute('data-code');
                                selectedOptions = selectedOptions.filter(c => c !== codeToRemove);
                                updateDropdownInput();
                                updateDropdownCheckboxes();
                            });
                            dropdownInputContainer.appendChild(tag);
                        }
                    });
                }
                updateDropdownCheckboxes();
            }

            function updateModalDropdownInput() {
                modalDropdownInputContainer.innerHTML = '';
                if (modalSelectedOptions.length === 0) {
                    modalDropdownInputContainer.innerHTML = '<span class="dropdown-placeholder">Click to select SSR codes</span>';
                } else {
                    modalSelectedOptions.forEach(code => {
                        const option = ssrOptionsData.find(o => o.code === code);
                        if (option) {
                            const tag = document.createElement('div');
                            tag.className = 'selected-tag';
                            tag.innerHTML = `${option.code} <button class="selected-tag-remove" data-code="${option.code}" data-type="modal"><i class="fa-solid fa-times"></i></button>`;
                            tag.querySelector('.selected-tag-remove').addEventListener('click', function(e) {
                                e.stopPropagation();
                                const codeToRemove = this.getAttribute('data-code');
                                modalSelectedOptions = modalSelectedOptions.filter(c => c !== codeToRemove);
                                updateModalDropdownInput();
                                updateModalDropdownCheckboxes();
                            });
                            modalDropdownInputContainer.appendChild(tag);
                        }
                    });
                }
                updateModalDropdownCheckboxes();
            }

            function updateDropdownCheckboxes() {
                dropdownOptions.querySelectorAll('.dropdown-option').forEach(opt => {
                    const code = opt.dataset.code;
                    const checkbox = opt.querySelector('.option-checkbox');
                    if (checkbox) {
                        checkbox.checked = selectedOptions.includes(code);
                        opt.classList.toggle('selected', checkbox.checked);
                    }
                });
            }

            function updateModalDropdownCheckboxes() {
                modalDropdownOptions.querySelectorAll('.dropdown-option').forEach(opt => {
                    const code = opt.dataset.code;
                    const checkbox = opt.querySelector('.option-checkbox');
                    if (checkbox) {
                        checkbox.checked = modalSelectedOptions.includes(code);
                        opt.classList.toggle('selected', checkbox.checked);
                    }
                });
            }

            if (dropdownInputContainer) {
                updateDropdownInput();
                renderDropdownOptions();
                
                dropdownInputContainer.addEventListener('click', function(e) {
                    e.stopPropagation();
                    dropdownOpen = !dropdownOpen;
                    dropdownOptions.classList.toggle('show', dropdownOpen);
                    const icon = this.parentElement.querySelector('.dropdown-icon i');
                    if (icon) {
                        icon.classList.toggle('fa-chevron-up', dropdownOpen);
                        icon.classList.toggle('fa-chevron-down', !dropdownOpen);
                    }
                });
            }

            if (modalDropdownInputContainer) {
                updateModalDropdownInput();
                renderModalDropdownOptions();
                
                modalDropdownInputContainer.addEventListener('click', function(e) {
                    e.stopPropagation();
                    modalDropdownOpen = !modalDropdownOpen;
                    modalDropdownOptions.classList.toggle('show', modalDropdownOpen);
                    const icon = this.parentElement.querySelector('.dropdown-icon i');
                    if (icon) {
                        icon.classList.toggle('fa-chevron-up', modalDropdownOpen);
                        icon.classList.toggle('fa-chevron-down', !modalDropdownOpen);
                    }
                });
            }

            if (modalSelectAllBtn) {
                modalSelectAllBtn.addEventListener('click', function() {
                    modalSelectedOptions = ssrOptionsData.map(opt => opt.code);
                    updateModalDropdownInput();
                    updateModalDropdownCheckboxes();
                });
            }

            if (modalDeselectAllBtn) {
                modalDeselectAllBtn.addEventListener('click', function() {
                    modalSelectedOptions = [];
                    updateModalDropdownInput();
                    updateModalDropdownCheckboxes();
                });
            }

            document.addEventListener('click', function(event) {
                if (!event.target.closest('.dropdown-wrapper')) {
                    dropdownOpen = false;
                    if (dropdownOptions) dropdownOptions.classList.remove('show');
                    const mainIcon = document.querySelector('.dropdown-icon i');
                    if (mainIcon) {
                        mainIcon.classList.remove('fa-chevron-up');
                        mainIcon.classList.add('fa-chevron-down');
                    }
                }
                if (!event.target.closest('.modal-dropdown-wrapper') && !event.target.closest('#modalDropdownInputContainer')) {
                    modalDropdownOpen = false;
                    if (modalDropdownOptions) modalDropdownOptions.classList.remove('show');
                    const modalIcon = document.querySelector('.modal-dropdown-wrapper .dropdown-icon i');
                    if (modalIcon) {
                        modalIcon.classList.remove('fa-chevron-up');
                        modalIcon.classList.add('fa-chevron-down');
                    }
                }
            });

            if (newSsrGroupBtn) {
                newSsrGroupBtn.addEventListener('click', function() {
                    resetForm();
                    modalTitle.textContent = "New SSR Group";
                    newSsrGroupModal.classList.add('show');
                });
            }

            if (closeNewSsrGroupModal) {
                closeNewSsrGroupModal.addEventListener('click', closeModal);
            }

            if (cancelSsrGroupBtn) {
                cancelSsrGroupBtn.addEventListener('click', closeModal);
            }

            if (cancelDeleteBtn) {
                cancelDeleteBtn.addEventListener('click', closeDeleteModal);
            }

            if (saveSsrGroupBtn) {
                saveSsrGroupBtn.addEventListener('click', saveSsrGroup);
            }

            if (confirmDeleteBtn) {
                confirmDeleteBtn.addEventListener('click', confirmDeleteGroup);
            }

            newSsrGroupModal.addEventListener('click', function(e) {
                if (e.target === this) closeModal();
            });

            deleteConfirmationModal.addEventListener('click', function(e) {
                if (e.target === this) closeDeleteModal();
            });

            // ── Activity Log modal wiring
            const activityLogBtn = document.getElementById('activityLogBtn');
            const activityLogModal = document.getElementById('activityLogModal');
            const activityLogModalClose = document.getElementById('activityLogModalClose');
            const activityLogExportBtn = document.getElementById('activityLogExportBtn');

            if (activityLogBtn) {
                activityLogBtn.addEventListener('click', function() {
                    initActivityLog();
                    activityLogModal.classList.add('show');
                });
            }
            if (activityLogModalClose) {
                activityLogModalClose.addEventListener('click', function() {
                    activityLogModal.classList.remove('show');
                });
            }
            if (activityLogExportBtn) {
                activityLogExportBtn.addEventListener('click', exportActivityLog);
            }
            if (activityLogModal) {
                activityLogModal.addEventListener('click', function(e) {
                    if (e.target === this) this.classList.remove('show');
                });
            }

            refreshTable();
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
