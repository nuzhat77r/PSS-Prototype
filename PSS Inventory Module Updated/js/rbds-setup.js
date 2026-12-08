// RBD Data with localStorage support
        const DEFAULT_RBDS = [
            { id: 1, name: "A - Premium Economy", rbd: "A", level: "8", status: "active", broadcast: "Yes", ffpClass: "No FFP", maxAvailability: "", combinability: "Fully Combinable" },
            { id: 2, name: "B - Economy Flex", rbd: "B", level: "10", status: "active", broadcast: "No", ffpClass: "No FFP", maxAvailability: "", combinability: "Partially Combinable" },
            { id: 3, name: "C - Business Saver", rbd: "C", level: "3", status: "deactivated", broadcast: "No", ffpClass: "FFP only", maxAvailability: "", combinability: "Not Combinable" },
            { id: 4, name: "D - Business Saver", rbd: "D", level: "4", status: "active", broadcast: "Yes", ffpClass: "No FFP", maxAvailability: "", combinability: "Fully Combinable" },
            { id: 5, name: "E - Economy Light", rbd: "E", level: "22", status: "active", broadcast: "No", ffpClass: "No FFP", maxAvailability: "", combinability: "Partially Combinable" },
            { id: 6, name: "F - First Class", rbd: "F", level: "1", status: "deactivated", broadcast: "No", ffpClass: "FFP only", maxAvailability: "", combinability: "Not Combinable" },
            { id: 7, name: "G - Economy Light", rbd: "G", level: "24", status: "active", broadcast: "Yes", ffpClass: "No FFP", maxAvailability: "", combinability: "Fully Combinable" },
            { id: 8, name: "H - Economy Value", rbd: "H", level: "11", status: "active", broadcast: "Yes", ffpClass: "No FFP", maxAvailability: "", combinability: "Partially Combinable" },
            { id: 9, name: "I - Econmoy Light", rbd: "I", level: "20", status: "deactivated", broadcast: "No", ffpClass: "FFP only", maxAvailability: "", combinability: "Not Combinable" },
            { id: 10, name: "J - Business flex", rbd: "J", level: "2", status: "active", broadcast: "No", ffpClass: "No FFP", maxAvailability: "", combinability: "Fully Combinable" },
            { id: 11, name: "K - Economy Light", rbd: "K", level: "21", status: "active", broadcast: "Yes", ffpClass: "No FFP", maxAvailability: "", combinability: "Partially Combinable" },
            { id: 12, name: "L - Economy ID Class", rbd: "L", level: "25", status: "active", broadcast: "Yes", ffpClass: "No FFP", maxAvailability: "", combinability: "Fully Combinable" },
            { id: 13, name: "M - Economy Value", rbd: "M", level: "12", status: "active", broadcast: "No", ffpClass: "FFP only", maxAvailability: "", combinability: "Not Combinable" },
            { id: 14, name: "N - Economy Saver", rbd: "N", level: "15", status: "active", broadcast: "Yes", ffpClass: "No FFP", maxAvailability: "", combinability: "Partially Combinable" },
            { id: 15, name: "O - Economy Saver", rbd: "O", level: "19", status: "active", broadcast: "Yes", ffpClass: "No FFP", maxAvailability: "", combinability: "Fully Combinable" },
            { id: 16, name: "P - Business FFP Class", rbd: "P", level: "6", status: "active", broadcast: "Yes", ffpClass: "FFP only", maxAvailability: "", combinability: "Not Combinable" },
            { id: 17, name: "Q - Economy FFP Class", rbd: "Q", level: "26", status: "active", broadcast: "No", ffpClass: "FFP only", maxAvailability: "", combinability: "Fully Combinable" },
            { id: 18, name: "R - Economy Value", rbd: "R", level: "13", status: "active", broadcast: "Yes", ffpClass: "No FFP", maxAvailability: "", combinability: "Partially Combinable" },
            { id: 19, name: "S - Economy Light", rbd: "S", level: "23", status: "deactivated", broadcast: "No", ffpClass: "FFP only", maxAvailability: "", combinability: "Not Combinable" },
            { id: 20, name: "T - Economy Saver", rbd: "T", level: "18", status: "active", broadcast: "Yes", ffpClass: "No FFP", maxAvailability: "", combinability: "Fully Combinable" },
            { id: 21, name: "U - Economy Value", rbd: "U", level: "14", status: "deactivated", broadcast: "No", ffpClass: "FFP only", maxAvailability: "", combinability: "Not Combinable" },
            { id: 22, name: "V - Economy Saver", rbd: "V", level: "16", status: "active", broadcast: "No", ffpClass: "No FFP", maxAvailability: "", combinability: "Partially Combinable" },
            { id: 23, name: "W - Premium Economy", rbd: "W", level: "7", status: "active", broadcast: "Yes", ffpClass: "No FFP", maxAvailability: "", combinability: "Fully Combinable" },
            { id: 24, name: "X - Economy Saver", rbd: "X", level: "17", status: "active", broadcast: "Yes", ffpClass: "No FFP", maxAvailability: "", combinability: "Partially Combinable" },
            { id: 25, name: "Y- Economy Flex", rbd: "Y", level: "9", status: "deactivated", broadcast: "No", ffpClass: "FFP only", maxAvailability: "", combinability: "Not Combinable" },
            { id: 26, name: "Z- Business Saver", rbd: "Z", level: "5", status: "active", broadcast: "Yes", ffpClass: "No FFP", maxAvailability: "", combinability: "Fully Combinable" }

        ];
        // Saved list + any default RBD (A-Z) that is missing from it, so no standard class disappears from the table
        let rbdData = (() => {
            let saved = null;
            try { saved = JSON.parse(localStorage.getItem('rbdData')); } catch (e) {}
            if (!Array.isArray(saved) || !saved.length) return DEFAULT_RBDS.map(r => ({ ...r }));
            const codes = new Set(saved.map(r => String(r.rbd).toUpperCase()));
            const ids = new Set(saved.map(r => r.id));
            DEFAULT_RBDS.forEach(d => {
                if (codes.has(d.rbd.toUpperCase()) || ids.has(d.id)) return;
                const at = saved.findIndex(r => r.id > d.id && r.id <= DEFAULT_RBDS.length); // keep the original A-Z position
                if (at === -1) saved.push({ ...d }); else saved.splice(at, 0, { ...d });
            });
            return saved;
        })();

        let activityLogs = JSON.parse(localStorage.getItem('rbdActivityLogs')) || [];
        function addActivityLog(action, rbdItem, user = "Admin User") {
            const logEntry = { id: Date.now(), timestamp: new Date().toLocaleString(), action: action, rbdCode: rbdItem.rbd, rbdName: rbdItem.name, rbdLevel: rbdItem.level, broadcast: rbdItem.broadcast, status: rbdItem.status === 'active' ? 'Active' : 'Deactivated', user: user };
            activityLogs.unshift(logEntry);
            if (activityLogs.length > 200) activityLogs.pop();
            localStorage.setItem('rbdActivityLogs', JSON.stringify(activityLogs));
        }
        if (activityLogs.length === 0 && rbdData.length > 0) { rbdData.forEach(r => addActivityLog('Initial Load', r, 'System')); }

        const DEFAULT_TEMPLATES = ["Domestic J, C, D, Z, P, A, Y, B & W", "Domestic Rest PRBDs", "International Common", "International Substitute", "PricingBS", "Promo Offer", "Temporary International"].map((name, i) => ({ id: i + 1, name, channels: {} }));
        let templates = (() => {
            let saved = null;
            try { saved = JSON.parse(localStorage.getItem('rbdTemplates')); } catch (e) {}
            const legacy = /^(Standard|Premium|Economy|Business) Template$|^Custom Template \d+$/;
            if (!Array.isArray(saved) || !saved.length || saved.some(t => legacy.test(t.name))) return DEFAULT_TEMPLATES.map(t => ({ ...t, channels: {} }));
            return saved;
        })();
        let templateSearchTerm = '';
        let selectedTemplateId = null, selectedTemplateName = null;
        let historyData = [{ DistributionChannel: "GDS (3)", TimeFrameFrom: "43200", TimeFrameTo: "21600", LimitBeforeFlight: "1440", LimitAfterBooking: "1440", Creator: "Faisal Ahmed (757)", Created: "2022-08-25 07:08:00", Modifier: "Faisal Ahmed (757)", Modified: "2022-08-25 07:08:00" },{ DistributionChannel: "GDS (3)", TimeFrameFrom: "21600", TimeFrameTo: "10080", LimitBeforeFlight: "480", LimitAfterBooking: "480", Creator: "Faisal Ahmed (757)", Created: "2022-08-25 07:08:00", Modifier: "Faisal Ahmed (757)", Modified: "2022-08-25 07:08:00" },{ DistributionChannel: "GDS (3)", TimeFrameFrom: "10080", TimeFrameTo: "2880", LimitBeforeFlight: "240", LimitAfterBooking: "240", Creator: "Faisal Ahmed (757)", Created: "2022-08-25 07:08:00", Modifier: "Faisal Ahmed (757)", Modified: "2022-08-25 07:08:00" },{ DistributionChannel: "GDS (3)", TimeFrameFrom: "2880", TimeFrameTo: "1440", LimitBeforeFlight: "120", LimitAfterBooking: "120", Creator: "Faisal Ahmed (757)", Created: "2022-08-25 07:08:00", Modifier: "Faisal Ahmed (757)", Modified: "2022-08-25 07:08:00" },{ DistributionChannel: "GDS (3)", TimeFrameFrom: "1440", TimeFrameTo: "0", LimitBeforeFlight: "0", LimitAfterBooking: "0", Creator: "Faisal Ahmed (757)", Created: "2022-08-25 07:08:00", Modifier: "Faisal Ahmed (757)", Modified: "2022-08-25 07:08:00" },{ DistributionChannel: "GDS (3)", TimeFrameFrom: "1440000", TimeFrameTo: "43200", LimitBeforeFlight: "2880", LimitAfterBooking: "2880", Creator: "Faisal Ahmed (757)", Created: "2022-08-25 07:08:00", Modifier: "Faisal Ahmed (757)", Modified: "2022-08-25 07:08:00" },{ DistributionChannel: "FrontOffice (1)", TimeFrameFrom: "10080", TimeFrameTo: "2880", LimitBeforeFlight: "30", LimitAfterBooking: "30", Creator: "Faisal Ahmed (757)", Created: "2022-08-25 07:08:00", Modifier: "Faisal Ahmed (757)", Modified: "2022-08-25 07:08:00" },{ DistributionChannel: "FrontOffice (1)", TimeFrameFrom: "2880", TimeFrameTo: "0", LimitBeforeFlight: "0", LimitAfterBooking: "0", Creator: "Faisal Ahmed (757)", Created: "2022-08-25 07:08:00", Modifier: "Faisal Ahmed (757)", Modified: "2022-08-25 07:08:00" },{ DistributionChannel: "FrontOffice (1)", TimeFrameFrom: "1440000", TimeFrameTo: "10080", LimitBeforeFlight: "60", LimitAfterBooking: "60", Creator: "Faisal Ahmed (757)", Created: "2022-08-25 07:08:00", Modifier: "Faisal Ahmed (757)", Modified: "2022-08-25 07:08:00" },{ DistributionChannel: "BackOffice (0)", TimeFrameFrom: "43200", TimeFrameTo: "21600", LimitBeforeFlight: "1440", LimitAfterBooking: "1440", Creator: "Faisal Ahmed (757)", Created: "2022-08-25 07:07:00", Modifier: "Faisal Ahmed (757)", Modified: "2022-08-25 07:07:00" },{ DistributionChannel: "BackOffice (0)", TimeFrameFrom: "21600", TimeFrameTo: "10080", LimitBeforeFlight: "480", LimitAfterBooking: "480", Creator: "Faisal Ahmed (757)", Created: "2022-08-25 07:07:00", Modifier: "Faisal Ahmed (757)", Modified: "2022-08-25 07:07:00" },{ DistributionChannel: "BackOffice (0)", TimeFrameFrom: "10080", TimeFrameTo: "2880", LimitBeforeFlight: "240", LimitAfterBooking: "240", Creator: "Faisal Ahmed (757)", Created: "2022-08-25 07:07:00", Modifier: "Faisal Ahmed (757)", Modified: "2022-08-25 07:07:00" },{ DistributionChannel: "BackOffice (0)", TimeFrameFrom: "2880", TimeFrameTo: "1440", LimitBeforeFlight: "120", LimitAfterBooking: "120", Creator: "Faisal Ahmed (757)", Created: "2022-08-25 07:07:00", Modifier: "Faisal Ahmed (757)", Modified: "2022-08-25 07:07:00" },{ DistributionChannel: "BackOffice (0)", TimeFrameFrom: "1440", TimeFrameTo: "0", LimitBeforeFlight: "0", LimitAfterBooking: "0", Creator: "Faisal Ahmed (757)", Created: "2022-08-25 07:07:00", Modifier: "Faisal Ahmed (757)", Modified: "2022-08-25 07:07:00" },{ DistributionChannel: "BackOffice (0)", TimeFrameFrom: "1440000", TimeFrameTo: "43200", LimitBeforeFlight: "2880", LimitAfterBooking: "2880", Creator: "Faisal Ahmed (757)", Created: "2022-08-25 07:07:00", Modifier: "Faisal Ahmed (757)", Modified: "2022-08-25 07:07:00" },{ DistributionChannel: "Extranet (2)", TimeFrameFrom: "43200", TimeFrameTo: "21600", LimitBeforeFlight: "1440", LimitAfterBooking: "1440", Creator: "Faisal Ahmed (757)", Created: "2022-08-25 07:07:00", Modifier: "Faisal Ahmed (757)", Modified: "2022-08-25 07:07:00" },{ DistributionChannel: "Extranet (2)", TimeFrameFrom: "21600", TimeFrameTo: "10080", LimitBeforeFlight: "480", LimitAfterBooking: "480", Creator: "Faisal Ahmed (757)", Created: "2022-08-25 07:07:00", Modifier: "Faisal Ahmed (757)", Modified: "2022-08-25 07:07:00" },{ DistributionChannel: "Extranet (2)", TimeFrameFrom: "10080", TimeFrameTo: "2880", LimitBeforeFlight: "240", LimitAfterBooking: "240", Creator: "Faisal Ahmed (757)", Created: "2022-08-25 07:07:00", Modifier: "Faisal Ahmed (757)", Modified: "2022-08-25 07:07:00" },{ DistributionChannel: "Extranet (2)", TimeFrameFrom: "2880", TimeFrameTo: "1440", LimitBeforeFlight: "120", LimitAfterBooking: "120", Creator: "Faisal Ahmed (757)", Created: "2022-08-25 07:07:00", Modifier: "Faisal Ahmed (757)", Modified: "2022-08-25 07:07:00" }];
        // Default time-limit table, applied to every RBD / channel
        const DEFAULT_TIME_LIMIT_ROWS = [
            { fromValue: "1000", fromUnit: "Days", toValue: "30", toUnit: "Days", afterValue: "2", afterUnit: "Days", beforeValue: "2", beforeUnit: "Days" },
            { fromValue: "30", fromUnit: "Days", toValue: "15", toUnit: "Days", afterValue: "1", afterUnit: "Days", beforeValue: "1", beforeUnit: "Days" },
            { fromValue: "15", fromUnit: "Days", toValue: "7", toUnit: "Days", afterValue: "8", afterUnit: "Hours", beforeValue: "8", beforeUnit: "Hours" },
            { fromValue: "7", fromUnit: "Days", toValue: "2", toUnit: "Days", afterValue: "4", afterUnit: "Hours", beforeValue: "4", beforeUnit: "Hours" },
            { fromValue: "2", fromUnit: "Days", toValue: "1", toUnit: "Days", afterValue: "2", afterUnit: "Hours", beforeValue: "2", beforeUnit: "Hours" },
            { fromValue: "1", fromUnit: "Days", toValue: "0", toUnit: "Days", afterValue: "0", afterUnit: "Days", beforeValue: "0", beforeUnit: "Days" }
        ];
        function defaultChannelData() {
            const d = {};
            ['backOffice', 'frontOffice', 'extranetAgency', 'gds'].forEach(c => { d[c] = { rows: DEFAULT_TIME_LIMIT_ROWS.map(x => ({ ...x })), isEditing: false }; });
            return d;
        }
        let channelData = defaultChannelData();

        let currentPage = 1, currentPageSplit = 1, rowsPerPage = 20;
        let filteredData = [...rbdData], filteredDataSplit = [...rbdData];
        let rbdToDelete = null;
        let sortColumn = null, sortDirection = 'asc', sortColumnSplit = null, sortDirectionSplit = 'asc';
        let isEditing = false, editId = null, nextId = rbdData.length > 0 ? Math.max(...rbdData.map(r => r.id)) + 1 : 27;
        let isGlobalEditMode = false;

        // DOM Elements
        const tableBody = document.getElementById('tableBody'), searchInput = document.getElementById('searchInput'), statusFilter = document.getElementById('statusFilter'), pageInfo = document.getElementById('pageInfo'), pageNumbers = document.getElementById('pageNumbers'), firstPageBtn = document.getElementById('firstPage'), prevPageBtn = document.getElementById('prevPage'), nextPageBtn = document.getElementById('nextPage'), lastPageBtn = document.getElementById('lastPage'), pageInput = document.getElementById('pageInput'), deleteModalEl = document.getElementById('deleteModal'), cancelDeleteBtn = document.getElementById('cancelDelete'), confirmDeleteBtn = document.getElementById('confirmDelete'), closeDeleteModal = document.getElementById('closeDeleteModal'), modalMessage = document.getElementById('modalMessage'), addRbdBtn = document.getElementById('addRbdBtn'), activityLogsBtn = document.getElementById('activityLogsBtn'), activityLogModal = document.getElementById('activityLogModal'), closeActivityLogModal = document.getElementById('closeActivityLogModal'), downloadActivityLogBtn = document.getElementById('downloadActivityLogBtn'), levelInfoIcon = document.getElementById('levelInfoIcon'), levelInfoTooltip = document.getElementById('levelInfoTooltip'), fullTableContainer = document.getElementById('fullTableContainer'), splitViewContainer = document.getElementById('splitViewContainer'), closeFormBtn = document.getElementById('closeFormBtn'), formPanelTitle = document.getElementById('formPanelTitle'), fullCancelFormBtn = document.getElementById('fullCancelFormBtn'), fullSaveRbdBtn = document.getElementById('fullSaveRbdBtn'), tableBodySplit = document.getElementById('tableBodySplit'), searchInputSplit = document.getElementById('searchInputSplit'), statusFilterSplit = document.getElementById('statusFilterSplit'), pageInfoSplit = document.getElementById('pageInfoSplit'), pageNumbersSplit = document.getElementById('pageNumbersSplit'), firstPageBtnSplit = document.getElementById('firstPageSplit'), prevPageBtnSplit = document.getElementById('prevPageSplit'), nextPageBtnSplit = document.getElementById('nextPageSplit'), lastPageBtnSplit = document.getElementById('lastPageSplit'), pageInputSplit = document.getElementById('pageInputSplit'), fullRbdForm = document.getElementById('fullRbdForm'), fullRbdName = document.getElementById('fullRbdName'), fullRbdCode = document.getElementById('fullRbdCode'), fullRbdLevel = document.getElementById('fullRbdLevel'), fullBroadcastGDS = document.getElementById('fullBroadcastGDS'), fullStatus = document.getElementById('fullStatus'), fullFfpClass = document.getElementById('fullFfpClass'), fullMaxAvailability = document.getElementById('fullMaxAvailability'), fullCombinabilitySelect = document.getElementById('fullCombinabilitySelect'), fullHistoryButton = document.getElementById('fullHistoryButton'), fullTemplatesButton = document.getElementById('fullTemplatesButton'), fullFormLevelInfoIcon = document.getElementById('fullFormLevelInfoIcon'), fullFormLevelInfoTooltip = document.getElementById('fullFormLevelInfoTooltip'), templateNameInput = document.getElementById('templateNameInput'), editTemplateBtn = document.getElementById('editTemplateBtn'), currentChannelName = document.getElementById('currentChannelName'), copyBackOfficeBtn = document.getElementById('copyBackOfficeBtn'), channelBtns = document.querySelectorAll('.template-channel-btn'), channelContents = document.querySelectorAll('.combinability-content'), editChannelBtns = document.querySelectorAll('.edit-channel-btn'), templatesModal = document.getElementById('templatesModal'), closeTemplatesModal = document.getElementById('closeTemplatesModal'), cancelTemplatesModal = document.getElementById('cancelTemplatesModal'), selectTemplateBtn = document.getElementById('selectTemplateBtn'), templatesList = document.getElementById('templatesList'), newTemplateName = document.getElementById('newTemplateName'), createTemplateBtn = document.getElementById('createTemplateBtn'), historyModal = document.getElementById('historyModal'), closeHistoryModal = document.getElementById('closeHistoryModal'), historyTableBody = document.getElementById('historyTableBody'), downloadHistoryBtn = document.getElementById('downloadHistoryBtn'), searchByName = document.getElementById('searchByName'), searchByRBD = document.getElementById('searchByRBD'), searchByLevel = document.getElementById('searchByLevel'), searchByNameSplit = document.getElementById('searchByNameSplit'), searchByRBDSplit = document.getElementById('searchByRBDSplit'), searchByLevelSplit = document.getElementById('searchByLevelSplit'), searchToggle = document.getElementById('searchToggle'), searchDropdown = document.getElementById('searchDropdown'), searchToggleSplit = document.getElementById('searchToggleSplit'), searchDropdownSplit = document.getElementById('searchDropdownSplit'), historyChannelFilter = document.getElementById('historyChannelFilter'), historySearchInput = document.getElementById('historySearchInput'), historyTotalCount = document.getElementById('historyTotalCount');

        // Tooltip that stays open while the pointer is on the icon OR the tooltip itself
        // (small close delay bridges the gap); also opens on click / keyboard focus, closes on Esc / outside click.
        function makeStableTooltip(icon, tip) {
            if (!icon || !tip) return;
            let timer = null;
            const place = () => {
                if (!tip.classList.contains('side-tip')) return;
                const r = icon.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, m = 12;
                let left = r.right + m;                                   // preferred: to the right of the icon
                if (left + w > window.innerWidth - m) left = r.left - w - m; // no room -> to the left
                if (left < m) left = Math.max(m, window.innerWidth - w - m);
                const top = Math.min(Math.max(r.top - 8, m), Math.max(m, window.innerHeight - h - m));
                tip.style.left = left + 'px'; tip.style.top = top + 'px';
            };
            const open = () => { clearTimeout(timer); tip.classList.add('active'); place(); };
            window.addEventListener('resize', () => { if (tip.classList.contains('active')) place(); });
            window.addEventListener('scroll', () => { if (tip.classList.contains('active')) place(); }, true);
            const close = () => { clearTimeout(timer); tip.classList.remove('active'); };
            const closeSoon = () => { clearTimeout(timer); timer = setTimeout(close, 200); };
            icon.setAttribute('tabindex', '0');
            icon.addEventListener('mouseenter', open); icon.addEventListener('mouseleave', closeSoon);
            tip.addEventListener('mouseenter', open); tip.addEventListener('mouseleave', closeSoon);
            icon.addEventListener('focus', open); icon.addEventListener('blur', closeSoon);
            icon.addEventListener('click', e => { e.stopPropagation(); tip.classList.contains('active') ? close() : open(); });
            tip.addEventListener('click', e => e.stopPropagation());
            document.addEventListener('click', close);
            document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
        }        function saveToLocalStorage() { localStorage.setItem('rbdData', JSON.stringify(rbdData)); localStorage.setItem('rbdTemplates', JSON.stringify(templates)); localStorage.setItem('channelData', JSON.stringify(channelData)); }
        function showNotification(message, type) { const n = document.createElement('div'); n.className = `notification ${type}`; n.innerHTML = `<div style="display:flex;align-items:center;gap:8px;"><i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i><span>${message}</span></div>`; document.body.appendChild(n); setTimeout(() => { if (n.parentNode) n.parentNode.removeChild(n); }, 3000); }
        let alCurrentFilter = 'all';
        function showActivityLogModal() {
            alCurrentFilter = 'all';
            document.querySelectorAll('.al-filter-tab').forEach(t => { t.classList.toggle('active', t.dataset.filter === 'all'); });
            const searchEl = document.getElementById('alSearchInput');
            if (searchEl) searchEl.value = '';
            renderActivityLogCards();
            activityLogModal.classList.add('active');
        }
        function getActionType(action) {
            const a = (action || '').toLowerCase();
            if (a.includes('creat') || a.includes('add') || a.includes('initial')) return 'created';
            if (a.includes('updat') || a.includes('edit')) return 'updated';
            if (a.includes('delet') || a.includes('remov')) return 'deleted';
            return 'other';
        }
        function renderActivityLogCards() {
            const list = document.getElementById('activityLogCardsList');
            const searchVal = (document.getElementById('alSearchInput')?.value || '').toLowerCase();
            let filtered = activityLogs.filter(l => {
                const type = getActionType(l.action);
                const matchFilter = alCurrentFilter === 'all' || type === alCurrentFilter;
                const matchSearch = !searchVal || l.rbdName?.toLowerCase().includes(searchVal) || l.rbdCode?.toLowerCase().includes(searchVal) || l.action?.toLowerCase().includes(searchVal) || l.user?.toLowerCase().includes(searchVal);
                return matchFilter && matchSearch;
            });
            // Update badge counts
            const allLogs = activityLogs;
            document.getElementById('alCountAdded').textContent = allLogs.filter(l => getActionType(l.action) === 'created').length;
            document.getElementById('alCountEdited').textContent = allLogs.filter(l => getActionType(l.action) === 'updated').length;
            document.getElementById('alCountDeleted').textContent = allLogs.filter(l => getActionType(l.action) === 'deleted').length;
            document.getElementById('alCountExport').textContent = 0;
            document.getElementById('alEntryCount').textContent = filtered.length + ' entries';
            if (!filtered.length) { list.innerHTML = '<div style="text-align:center;padding:30px;color:#94a3b8;">No activity logs found.</div>'; return; }
            const iconMap = { created: '<i class="fas fa-plus"></i>', updated: '<i class="fas fa-edit"></i>', deleted: '<i class="fas fa-trash"></i>', other: '<i class="fas fa-info"></i>' };
            list.innerHTML = filtered.slice(0, 50).map(l => {
                const type = getActionType(l.action);
                const rbdInfo = `${l.rbdCode} - ${l.rbdName} (Man: ${l.rbdLevel || 'N/A'}, Broadcast: ${l.broadcast}, Status: ${l.status})`;
                return `<div class="al-card">
                    <div class="al-card-icon ${type}">${iconMap[type]}</div>
                    <div class="al-card-body">
                        <span class="al-card-action-badge ${type}">${type.toUpperCase()}</span>
                        <div class="al-card-title">RBD Configuration ${type.charAt(0).toUpperCase()+type.slice(1)}</div>
                        <div class="al-card-detail">${rbdInfo}</div>
                    </div>
                    <div class="al-card-meta"><i class="fas fa-user-circle"></i> ${l.user}&nbsp;&nbsp;<i class="fas fa-clock"></i> ${l.timestamp}</div>
                </div>`;
            }).join('');
        }
        function closeActivityLogModalFunc() { activityLogModal.classList.remove('active'); }
        function downloadActivityLogs() { try { XLSX.writeFile(XLSX.utils.book_new(XLSX.utils.book_append_sheet(XLSX.utils.book_new(), XLSX.utils.json_to_sheet(activityLogs.map(l => ({ Timestamp: l.timestamp, Action: l.action, 'RBD Code': l.rbdCode, 'RBD Name': l.rbdName, 'RBD Level': l.rbdLevel, 'Broadcast to GDS': l.broadcast, Status: l.status, User: l.user }))), 'RBD Activity Logs')), `RBD_Activity_Logs_${new Date().toISOString().slice(0,19).replace(/[:]/g,'-')}.xlsx`); showNotification('Activity logs exported successfully', 'success'); } catch(e) { showNotification('Export failed', 'error'); } }

        function initSorting() { document.querySelectorAll('.sortable-header').forEach(h => { h.addEventListener('click', function(e) { e.stopPropagation(); let sk = this.dataset.sort; let isSplit = this.closest('.split-view-container') !== null; if (isSplit) { if (sortColumnSplit === sk) sortDirectionSplit = sortDirectionSplit === 'asc' ? 'desc' : 'asc'; else { sortColumnSplit = sk; sortDirectionSplit = 'asc'; } updateTableSplit(); } else { if (sortColumn === sk) sortDirection = sortDirection === 'asc' ? 'desc' : 'asc'; else { sortColumn = sk; sortDirection = 'asc'; } updateTable(); } }); }); }

        document.addEventListener('DOMContentLoaded', function() {
            // Sidebar JS (from Draft.html)
        (function() {
            const sidebar       = document.getElementById('sidebar');
            const sidebarToggle = document.getElementById('sidebarToggle');
            const expandIconBtn = document.getElementById('expandIconBtn');
            const ancillaryTrigger      = document.getElementById('ancillaryTrigger');
            const ancillarySubmenuItems = document.getElementById('ancillarySubmenuItems');

            /* Ancillary text click → navigate */
            document.getElementById('ancillaryTextLink').addEventListener('click', function (e) {
                e.stopPropagation();
                document.querySelectorAll('.feature-link, .submenu-item').forEach(el => el.classList.remove('active'));
                this.closest('.submenu-trigger').classList.add('active');
            });

            /* Toggle icon click → expand / collapse submenu */
            expandIconBtn.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                const expanded = ancillaryTrigger.getAttribute('aria-expanded') === 'true';
                ancillaryTrigger.setAttribute('aria-expanded', !expanded);
                ancillarySubmenuItems.classList.toggle('expanded', !expanded);
            });

            /* Submenu item navigation */
            ancillarySubmenuItems.addEventListener('click', function (e) {
                const item = e.target.closest('.submenu-item');
                if (!item) return;
                e.preventDefault();
                e.stopPropagation();
                document.querySelectorAll('.feature-link, .submenu-item').forEach(el => el.classList.remove('active'));
                item.classList.add('active');
                window.location.href = item.getAttribute('href');
            });

            /* Sidebar collapse */
            sidebarToggle.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                const collapsed = sidebar.classList.toggle('collapsed');
                const icon = this.querySelector('i');
                icon.classList.toggle('fa-chevron-left', !collapsed);
                icon.classList.toggle('fa-chevron-right', collapsed);
                localStorage.setItem('sidebarCollapsed', collapsed);
            });

            /* Restore saved state */
            if (localStorage.getItem('sidebarCollapsed') === 'true') {
                sidebar.classList.add('collapsed');
                const icon = sidebarToggle.querySelector('i');
                icon.classList.replace('fa-chevron-left', 'fa-chevron-right');
            }
        })();
            document.getElementById('adminButton').addEventListener('click', () => window.location.href = '../PSS Admin Module/homepage.html');
            activityLogsBtn.addEventListener('click', showActivityLogModal);
            closeActivityLogModal.addEventListener('click', closeActivityLogModalFunc);
            downloadActivityLogBtn.addEventListener('click', downloadActivityLogs);
            // Activity Log filter tabs
            document.querySelectorAll('.al-filter-tab').forEach(tab => {
                tab.addEventListener('click', function() {
                    document.querySelectorAll('.al-filter-tab').forEach(t => t.classList.remove('active'));
                    this.classList.add('active');
                    alCurrentFilter = this.dataset.filter;
                    renderActivityLogCards();
                });
            });
            // Activity Log search
            document.addEventListener('input', function(e) {
                if (e.target && e.target.id === 'alSearchInput') renderActivityLogCards();
            });
            // Close activity log when clicking outside
            activityLogModal.addEventListener('click', function(e) { if (e.target === activityLogModal) closeActivityLogModalFunc(); });
            addRbdBtn.addEventListener('click', () => { showSplitView(); resetFullForm(); isEditing = false; editId = null; formPanelTitle.innerHTML = '<i class="fas fa-plus-circle"></i> Add New RBD'; fullSaveRbdBtn.innerHTML = '<i class="fas fa-save"></i> Add RBD'; updateTableSplit(); });
            document.getElementById('addRbdBtnSplit').addEventListener('click', () => { showSplitView(); resetFullForm(); isEditing = false; editId = null; formPanelTitle.innerHTML = '<i class="fas fa-plus-circle"></i> Add New RBD'; fullSaveRbdBtn.innerHTML = '<i class="fas fa-save"></i> Add RBD'; updateTableSplit(); });
            closeFormBtn.addEventListener('click', hideSplitView); fullCancelFormBtn.addEventListener('click', () => { hideSplitView(); resetFullForm(); showNotification('Form cancelled.', 'info'); });
            fullSaveRbdBtn.addEventListener('click', saveFullRBD); fullRbdCode.addEventListener('input', function() { this.value = this.value.toUpperCase(); });
            makeStableTooltip(fullFormLevelInfoIcon, fullFormLevelInfoTooltip);
            fullHistoryButton.addEventListener('click', showHistoryModal);
            fullTemplatesButton.addEventListener('click', () => { templateSearchTerm = ''; document.getElementById('templateSearchInput').value = ''; const cur = templates.find(x => x.name === selectedTemplateName); if (cur) selectedTemplateId = cur.id; updateTemplatesList(); templatesModal.classList.add('active'); }); document.getElementById('templateSearchInput').addEventListener('input', function() { templateSearchTerm = this.value; updateTemplatesList(); }); newTemplateName.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); createTemplateBtn.click(); } });
            editTemplateBtn.addEventListener('click', () => toggleGlobalEditMode(!isGlobalEditMode));
            copyBackOfficeBtn.addEventListener('click', function() { let c = getCurrentChannel(); if (c === 'backOffice') { showNotification("You are already in Back Office settings.", 'info'); return; } copyBackOfficeToChannel(c); });
            makeStableTooltip(levelInfoIcon, levelInfoTooltip);
            searchToggle.addEventListener('click', (e) => { e.stopPropagation(); searchDropdown.classList.toggle('active'); });
            searchToggleSplit.addEventListener('click', (e) => { e.stopPropagation(); searchDropdownSplit.classList.toggle('active'); });
            searchInput.addEventListener('input', () => { currentPage = 1; updateTable(); }); statusFilter.addEventListener('change', () => { currentPage = 1; updateTable(); });
            searchInputSplit.addEventListener('input', () => { currentPageSplit = 1; updateTableSplit(); }); statusFilterSplit.addEventListener('change', () => { currentPageSplit = 1; updateTableSplit(); });
            firstPageBtn.addEventListener('click', () => { if (currentPage > 1) { currentPage = 1; updateTable(); } }); prevPageBtn.addEventListener('click', () => { if (currentPage > 1) { currentPage--; updateTable(); } }); nextPageBtn.addEventListener('click', () => { let tp = Math.ceil(filteredData.length / rowsPerPage); if (currentPage < tp) { currentPage++; updateTable(); } }); lastPageBtn.addEventListener('click', () => { let tp = Math.ceil(filteredData.length / rowsPerPage); if (currentPage < tp) { currentPage = tp; updateTable(); } }); pageInput.addEventListener('change', function() { let tp = Math.ceil(filteredData.length / rowsPerPage); let p = parseInt(this.value) || 1; currentPage = Math.min(Math.max(p, 1), tp); this.value = currentPage; updateTable(); });
            firstPageBtnSplit.addEventListener('click', () => { if (currentPageSplit > 1) { currentPageSplit = 1; updateTableSplit(); } }); prevPageBtnSplit.addEventListener('click', () => { if (currentPageSplit > 1) { currentPageSplit--; updateTableSplit(); } }); nextPageBtnSplit.addEventListener('click', () => { let tp = Math.ceil(filteredDataSplit.length / rowsPerPage); if (currentPageSplit < tp) { currentPageSplit++; updateTableSplit(); } }); lastPageBtnSplit.addEventListener('click', () => { let tp = Math.ceil(filteredDataSplit.length / rowsPerPage); if (currentPageSplit < tp) { currentPageSplit = tp; updateTableSplit(); } }); pageInputSplit.addEventListener('change', function() { let tp = Math.ceil(filteredDataSplit.length / rowsPerPage); let p = parseInt(this.value) || 1; currentPageSplit = Math.min(Math.max(p, 1), tp); this.value = currentPageSplit; updateTableSplit(); });
            cancelDeleteBtn.addEventListener('click', () => { deleteModalEl.classList.remove('active'); rbdToDelete = null; }); closeDeleteModal.addEventListener('click', () => { deleteModalEl.classList.remove('active'); rbdToDelete = null; }); confirmDeleteBtn.addEventListener('click', () => { if (rbdToDelete) { let i = rbdData.findIndex(r => r.id === rbdToDelete.id); if (i !== -1) { addActivityLog('Deleted', rbdToDelete); rbdData.splice(i, 1); saveToLocalStorage(); updateTable(); updateTableSplit(); } deleteModalEl.classList.remove('active'); rbdToDelete = null; } });
            
            closeTemplatesModal.addEventListener('click', () => templatesModal.classList.remove('active')); cancelTemplatesModal.addEventListener('click', () => templatesModal.classList.remove('active')); selectTemplateBtn.addEventListener('click', () => { if (selectedTemplateId) { let t = templates.find(t => t.id === selectedTemplateId); if (t) { selectedTemplateName = t.name; templateNameInput.value = t.name; if (t.channels && Object.keys(t.channels).length) { Object.keys(t.channels).forEach(c => { if (channelData[c] && t.channels[c]) channelData[c].rows = [...t.channels[c].rows]; }); ['backOffice', 'frontOffice', 'extranetAgency', 'gds'].forEach(c => { document.getElementById(c + 'TableBody').innerHTML = ''; channelData[c].rows.forEach(r => addFullCombinedRow(c, document.getElementById(c + 'TableBody'), r, !channelData[c].isEditing)); }); } } templatesModal.classList.remove('active'); } else showNotification('Please select a template first.', 'error'); });
            createTemplateBtn.addEventListener('click', () => { let n = newTemplateName.value.trim(); if (n && templates.some(x => x.name.toLowerCase() === n.toLowerCase())) { showNotification('A template with this name already exists.', 'error'); return; } if (n) { let nt = { id: templates.length ? Math.max(...templates.map(t => t.id)) + 1 : 1, name: n, channels: {} }; templates.push(nt); saveToLocalStorage(); newTemplateName.value = ''; updateTemplatesList(); selectedTemplateId = nt.id; updateTemplatesList(); } else showNotification('Please enter a template name.', 'error'); });
            closeHistoryModal.addEventListener('click', () => historyModal.classList.remove('active')); 
            historyModal.addEventListener('click', function(e) { if (e.target === historyModal) historyModal.classList.remove('active'); });
            downloadHistoryBtn.addEventListener('click', downloadHistoryToExcel); if (historyChannelFilter) historyChannelFilter.addEventListener('change', filterHistory); if (historySearchInput) historySearchInput.addEventListener('input', filterHistory);
            // Wire split-view activity log button
            const activityLogsBtnSplit = document.getElementById('activityLogsBtnSplit');
            if (activityLogsBtnSplit) activityLogsBtnSplit.addEventListener('click', showActivityLogModal);
            initSorting(); updateTable(); initializeFullFormTables(); templatesModal.addEventListener('click', e => { if (e.target === templatesModal) templatesModal.classList.remove('active'); }); document.addEventListener('keydown', e => { if (e.key === 'Escape') [templatesModal, historyModal, activityLogModal, deleteModalEl].forEach(m => { if (m && m.classList.contains('active')) m.classList.remove('active'); }); });
        });

        ['levelMin', 'levelMax'].forEach(id => document.getElementById(id).addEventListener('input', () => { currentPage = 1; updateTable(); }));
        ['levelMinSplit', 'levelMaxSplit'].forEach(id => document.getElementById(id).addEventListener('input', () => { currentPageSplit = 1; updateTableSplit(); }));
        function filterData(v) { let s = v === 'split' ? searchInputSplit.value.toLowerCase() : searchInput.value.toLowerCase(); let st = v === 'split' ? statusFilterSplit.value : statusFilter.value; let sfx = v === 'split' ? 'Split' : ''; let lo = parseInt(document.getElementById('levelMin' + sfx).value), hi = parseInt(document.getElementById('levelMax' + sfx).value); if (!isNaN(lo) && !isNaN(hi) && lo > hi) { let tmp = lo; lo = hi; hi = tmp; } let sn = v === 'split' ? searchByNameSplit.checked : searchByName.checked; let sr = v === 'split' ? searchByRBDSplit.checked : searchByRBD.checked; let sl = v === 'split' ? searchByLevelSplit.checked : searchByLevel.checked; let res = rbdData.filter(r => { let lv = parseInt(r.level); let ms = (st === 'all' || r.status === st) && (isNaN(lo) || lv >= lo) && (isNaN(hi) || lv <= hi); if (!s) return ms; let m = false; if (sn && r.name.toLowerCase().includes(s)) m = true; if (sr && r.rbd.toLowerCase().includes(s)) m = true; if (sl && r.level.toLowerCase().includes(s)) m = true; return m && ms; }); if (v === 'split') res = sortData(res, sortColumnSplit, sortDirectionSplit); else res = sortData(res, sortColumn, sortDirection); return res; }
        function sortData(d, c, dir) { if (!c) return d; return [...d].sort((a, b) => { let av = a[c], bv = b[c]; if (c === 'level') { av = parseInt(av); bv = parseInt(bv); } if (typeof av === 'string') { av = av.toLowerCase(); bv = bv.toLowerCase(); } return dir === 'asc' ? av > bv ? 1 : av < bv ? -1 : 0 : av < bv ? 1 : av > bv ? -1 : 0; }); }
        function updateTable() { filteredData = filterData('default'); let s = (currentPage - 1) * rowsPerPage; let e = s + rowsPerPage; let pd = filteredData.slice(s, e); tableBody.innerHTML = ''; pd.forEach(r => { let bc = r.broadcast === 'Yes' ? 'broadcast-yes' : 'broadcast-no'; let row = document.createElement('tr'); row.innerHTML = `<td>${r.name}</td><td>${r.rbd}</td><td>${r.level}</td><td><span class="broadcast-text ${bc}">${r.broadcast}</span></td><td><span class="status-badge ${r.status === 'active' ? 'status-active' : 'status-deactivated'}">${r.status === 'active' ? 'Active' : 'Deactivated'}</span></td><td><div class="action-buttons"><button class="table-btn edit" data-id="${r.id}"><i class="fas fa-edit"></i> Edit</button><button class="table-btn delete" data-id="${r.id}"><i class="fas fa-trash"></i> Delete</button></div></td>`; row.querySelector('.table-btn.edit').addEventListener('click', () => { let ri = rbdData.find(rd => rd.id === r.id); if (ri) { showSplitView(); populateFullFormForEditing(ri); updateTableSplit(); } }); row.querySelector('.table-btn.delete').addEventListener('click', () => { rbdToDelete = r; modalMessage.textContent = `Delete RBD ${r.rbd} (${r.name})?`; deleteModalEl.classList.add('active'); }); tableBody.appendChild(row); }); updatePaginationInfo('default'); updatePageNumbers('default'); }
        function updateTableSplit() { filteredDataSplit = filterData('split'); let s = (currentPageSplit - 1) * rowsPerPage; let e = s + rowsPerPage; let pd = filteredDataSplit.slice(s, e); tableBodySplit.innerHTML = ''; pd.forEach(r => { let bc = r.broadcast === 'Yes' ? 'broadcast-yes' : 'broadcast-no'; let row = document.createElement('tr'); row.innerHTML = `<td>${r.name}</td><td>${r.rbd}</td><td>${r.level}</td><td><span class="broadcast-text ${bc}">${r.broadcast}</span></td><td><span class="status-badge ${r.status === 'active' ? 'status-active' : 'status-deactivated'}">${r.status === 'active' ? 'Active' : 'Deactivated'}</span></td><td><div class="action-buttons"><button class="table-btn edit" data-id="${r.id}"><i class="fas fa-edit"></i> Edit</button><button class="table-btn delete" data-id="${r.id}"><i class="fas fa-trash"></i> Delete</button></div></td>`; row.querySelector('.table-btn.edit').addEventListener('click', () => { let ri = rbdData.find(rd => rd.id === r.id); if (ri) populateFullFormForEditing(ri); }); row.querySelector('.table-btn.delete').addEventListener('click', () => { rbdToDelete = r; modalMessage.textContent = `Delete RBD ${r.rbd} (${r.name})?`; deleteModalEl.classList.add('active'); }); tableBodySplit.appendChild(row); }); updatePaginationInfo('split'); updatePageNumbers('split'); }
        function updatePaginationInfo(v) { let is = v === 'split'; let t = is ? filteredDataSplit.length : filteredData.length; let tp = Math.ceil(t / rowsPerPage); let cp = is ? currentPageSplit : currentPage; let si = t > 0 ? (cp - 1) * rowsPerPage + 1 : 0; let ei = Math.min(cp * rowsPerPage, t); if (is) { pageInfoSplit.textContent = `Showing ${si} to ${ei} of ${t} entries`; firstPageBtnSplit.disabled = cp === 1; prevPageBtnSplit.disabled = cp === 1; nextPageBtnSplit.disabled = cp === tp || tp === 0; lastPageBtnSplit.disabled = cp === tp || tp === 0; pageInputSplit.value = cp; } else { pageInfo.textContent = `Showing ${si} to ${ei} of ${t} entries`; firstPageBtn.disabled = cp === 1; prevPageBtn.disabled = cp === 1; nextPageBtn.disabled = cp === tp || tp === 0; lastPageBtn.disabled = cp === tp || tp === 0; pageInput.value = cp; } }
        function updatePageNumbers(v) { let is = v === 'split'; let t = is ? filteredDataSplit.length : filteredData.length; let tp = Math.ceil(t / rowsPerPage); let cp = is ? currentPageSplit : currentPage; let pn = is ? pageNumbersSplit : pageNumbers; pn.innerHTML = ''; if (tp <= 1) { if (tp === 1) addPageNumber(1, v); return; } addPageNumber(1, v); let sp = Math.max(2, cp - 1); let ep = Math.min(tp - 1, cp + 1); if (sp > 2) pn.innerHTML += '<span class="page-number">...</span>'; for (let i = sp; i <= ep; i++) if (i !== 1 && i !== tp) addPageNumber(i, v); if (ep < tp - 1) pn.innerHTML += '<span class="page-number">...</span>'; if (tp > 1) addPageNumber(tp, v); }
        function addPageNumber(p, v) { let is = v === 'split'; let pn = is ? pageNumbersSplit : pageNumbers; let cp = is ? currentPageSplit : currentPage; let pe = document.createElement('span'); pe.className = 'page-number'; if (p === cp) pe.classList.add('active'); pe.textContent = p; pe.addEventListener('click', () => { if (is) { currentPageSplit = p; updateTableSplit(); } else { currentPage = p; updateTable(); } }); pn.appendChild(pe); }
        function exportToExcel() { try { let d = filteredData.map(r => ({ 'RBD Name': r.name, 'RBD Code': r.rbd, 'RBD Level': r.level, 'Broadcast to GDS': r.broadcast, 'Status': r.status === 'active' ? 'Active' : 'Deactivated', 'FFP Class': r.ffpClass || '', 'Max Availability': r.maxAvailability || '' })); XLSX.writeFile(XLSX.utils.book_new(XLSX.utils.book_append_sheet(XLSX.utils.book_new(), XLSX.utils.json_to_sheet(d), 'RBD List')), `RBD_List_${new Date().toISOString().slice(0, 19).replace(/[:]/g, '-')}.xlsx`); } catch (e) { showNotification('Export error', 'error'); } }
        function showSplitView() { fullTableContainer.style.display = 'none'; splitViewContainer.classList.add('active'); splitViewContainer.style.display = 'flex'; }
        function hideSplitView() { splitViewContainer.classList.remove('active'); splitViewContainer.style.display = 'none'; fullTableContainer.style.display = 'flex'; resetFullForm(); }
        function showRbdAuditInfo(r) { document.getElementById('rbdCreatedOn').textContent = r.createdAt || '—'; document.getElementById('rbdCreatedBy').textContent = r.createdBy || 'Admin User'; document.getElementById('rbdModifiedOn').textContent = r.modifiedAt || '—'; document.getElementById('rbdModifiedBy').textContent = r.modifiedBy || 'Admin User'; document.getElementById('rbdAuditInfo').style.display = 'flex'; }
        function hideRbdAuditInfo() { const el = document.getElementById('rbdAuditInfo'); if (el) el.style.display = 'none'; }
        function resetFullForm() { fullRbdForm.reset(); fullBroadcastGDS.selectedIndex = 0; fullStatus.selectedIndex = 0; fullFfpClass.selectedIndex = 0; fullCombinabilitySelect.selectedIndex = 0; ['backOffice', 'frontOffice', 'extranetAgency', 'gds'].forEach(c => { channelData[c].isEditing = false; clearFullFormChannelData(c); toggleChannelEditMode(c, false); }); channelBtns.forEach(b => b.classList.remove('active')); document.querySelector('.template-channel-btn[data-channel="backOffice"]').classList.add('active'); channelContents.forEach(c => c.classList.remove('active')); document.getElementById('backOfficeContent').classList.add('active'); currentChannelName.textContent = 'Back Office'; selectedTemplateId = null; selectedTemplateName = null; templateNameInput.value = 'No template selected'; isGlobalEditMode = false; editTemplateBtn.innerHTML = '<i class="fas fa-edit"></i> Edit Template'; editTemplateBtn.classList.remove('editing'); updateCopyButtonState(); setTimeLimitEnabled(true); isEditing = false; editId = null; hideRbdAuditInfo(); }
        function validateFullForm() { if (!fullRbdName.value.trim()) { showNotification('RBD Name required', 'error'); return false; } if (!/^[A-Za-z]$/.test(fullRbdCode.value.trim())) { showNotification('RBD Code must be a single letter', 'error'); return false; } if (rbdData.find(r => r.id !== editId && r.rbd.toLowerCase() === fullRbdCode.value.trim().toLowerCase())) { showNotification('RBD Code already exists', 'error'); return false; } if (fullRbdLevel.value === '' || !Number.isInteger(Number(fullRbdLevel.value)) || fullRbdLevel.value < 0 || fullRbdLevel.value > 200) { showNotification('RBD Level 0-200', 'error'); return false; } if (!fullBroadcastGDS.value || !fullStatus.value || !fullFfpClass.value || !fullCombinabilitySelect.value) { showNotification('All fields required', 'error'); return false; } if (fullMaxAvailability.value !== '' && (!Number.isInteger(Number(fullMaxAvailability.value)) || Number(fullMaxAvailability.value) < 0)) { showNotification('Max Availability must be a whole number (0 or more)', 'error'); return false; } if (timeLimitEnabled) { for (const c of ['backOffice', 'frontOffice', 'extranetAgency', 'gds']) { if (!document.getElementById(c + 'TableBody').children.length) continue; const { errors } = validateChannelRows(c); if (errors.length) { document.querySelector('.template-channel-btn[data-channel="' + c + '"]').click(); showNotification(getChannelDisplayName(c) + ': ' + errors[0], 'error'); return false; } } } return true; }
        function saveFullRBD() { if (!validateFullForm()) return; const wasEditing = isEditing; ['backOffice', 'frontOffice', 'extranetAgency', 'gds'].forEach(updateFullFormChannelData); let r = { id: isEditing ? editId : nextId++, name: fullRbdName.value.trim(), rbd: fullRbdCode.value.trim().toUpperCase(), level: fullRbdLevel.value, status: fullStatus.value, broadcast: fullBroadcastGDS.value, ffpClass: fullFfpClass.value, maxAvailability: fullMaxAvailability.value || '', combinability: fullCombinabilitySelect.value, templateName: selectedTemplateName, tlVersion: 2, timeLimitEnabled: timeLimitEnabled, channelData: JSON.parse(JSON.stringify(channelData)) }; { const nowStr = new Date().toLocaleDateString('en-GB'); const prev = isEditing ? rbdData.find(x => x.id === editId) : null; r.createdAt = (prev && prev.createdAt) || nowStr; r.createdBy = (prev && prev.createdBy) || 'Admin User'; r.modifiedAt = nowStr; r.modifiedBy = 'Admin User'; } if (isEditing) { let i = rbdData.findIndex(r => r.id === editId); if (i !== -1) { rbdData[i] = r; addActivityLog('Updated', r); } } else { addActivityLog('Created', r); rbdData.unshift(r); } saveToLocalStorage(); currentPage = currentPageSplit = 1; updateTable(); updateTableSplit(); hideSplitView(); resetFullForm(); showNotification(wasEditing ? 'RBD updated successfully.' : 'RBD added successfully.', 'success'); }
        function populateFullFormForEditing(r) { fullRbdName.value = r.name; fullRbdCode.value = r.rbd; fullRbdLevel.value = r.level; fullBroadcastGDS.value = r.broadcast; fullStatus.value = r.status; fullFfpClass.value = r.ffpClass || ''; fullMaxAvailability.value = r.maxAvailability || ''; fullCombinabilitySelect.value = r.combinability || ''; if (r.templateName) { selectedTemplateName = r.templateName; templateNameInput.value = r.templateName; const tm = templates.find(x => x.name === r.templateName); selectedTemplateId = tm ? tm.id : null; } else { selectedTemplateName = null; selectedTemplateId = null; templateNameInput.value = 'No template selected'; } { const src = (r.tlVersion === 2 && r.channelData) ? r.channelData : defaultChannelData(); Object.keys(src).forEach(c => { if (channelData[c] && src[c]) { channelData[c].rows = src[c].rows.map(x => ({ ...x })); channelData[c].isEditing = false; } }); ['backOffice', 'frontOffice', 'extranetAgency', 'gds'].forEach(c => { let t = document.getElementById(c + 'TableBody'); t.innerHTML = ''; channelData[c].rows.forEach(r => addFullCombinedRow(c, t, r, !channelData[c].isEditing)); toggleChannelEditMode(c, channelData[c].isEditing); }); } showRbdAuditInfo(r); setTimeLimitEnabled(r.timeLimitEnabled !== false); isGlobalEditMode = false; editTemplateBtn.innerHTML = '<i class="fas fa-edit"></i> Edit Template'; editTemplateBtn.classList.remove('editing'); setActiveChannel('backOffice'); formPanelTitle.innerHTML = `<i class="fas fa-edit"></i> Edit RBD: ${r.rbd}`; fullSaveRbdBtn.innerHTML = '<i class="fas fa-save"></i> Update RBD'; isEditing = true; editId = r.id; updateCopyButtonState(); if (!splitViewContainer.classList.contains('active')) showSplitView(); }
        function initializeFullFormTables() { ['backOffice', 'frontOffice', 'extranetAgency', 'gds'].forEach(c => { let t = document.getElementById(c + 'TableBody'); t.innerHTML = ''; channelData[c].rows.forEach(r => addFullCombinedRow(c, t, r, !channelData[c].isEditing)); }); initializeFullFormChannelSwitching(); setupFullFormTableEventListeners(); initializeEditButtons(); updateCopyButtonState(); }
        function initializeFullFormChannelSwitching() { channelBtns.forEach(b => { b.addEventListener('click', function() { let c = this.dataset.channel; channelBtns.forEach(b => b.classList.remove('active')); this.classList.add('active'); currentChannelName.textContent = getChannelDisplayName(c); updateCopyButtonState(); channelContents.forEach(con => con.classList.remove('active')); document.getElementById(c + 'Content').classList.add('active'); }); }); }
        function getCurrentChannel() { let a = document.querySelector('.template-channel-btn.active'); return a ? a.dataset.channel : 'backOffice'; }
        function getChannelDisplayName(c) { return { backOffice: 'Back Office', frontOffice: 'Front Office', extranetAgency: 'Extranet Agency', gds: 'GDS' }[c] || c; }
        function updateCopyButtonState() { let c = getCurrentChannel(); if (c === 'backOffice') copyBackOfficeBtn.style.display = 'none'; else { copyBackOfficeBtn.style.display = 'flex'; copyBackOfficeBtn.innerHTML = channelData[c].rows.length ? '<i class="fas fa-copy"></i> Copy from Back Office (overwrite)' : '<i class="fas fa-copy"></i> Copy from Back Office'; } }
        function copyBackOfficeToChannel(t) { if (!channelData.backOffice.rows.length) { showNotification('Back Office has no data to copy.', 'error'); return; } channelData[t].rows = JSON.parse(JSON.stringify(channelData.backOffice.rows)); document.getElementById(t + 'TableBody').innerHTML = ''; channelData[t].rows.forEach(r => addFullCombinedRow(t, document.getElementById(t + 'TableBody'), r, !channelData[t].isEditing)); saveToLocalStorage(); updateCopyButtonState(); showNotification('Copied from Back Office to ' + getChannelDisplayName(t) + '.', 'success'); }
        function initializeEditButtons() { editChannelBtns.forEach(b => { b.addEventListener('click', function() { let c = this.dataset.channel; if (channelData[c].isEditing) renderChannelTable(c); toggleChannelEditMode(c, !channelData[c].isEditing); }); }); }
        function toggleChannelEditMode(c, e) { channelData[c].isEditing = e; let eb = document.getElementById(c + 'EditBtn'); if (e) { eb.innerHTML = '<i class="fas fa-times"></i> Cancel'; eb.classList.add('edit-mode'); } else { eb.innerHTML = '<i class="fas fa-edit"></i> Edit ' + getChannelDisplayName(c); eb.classList.remove('edit-mode'); } updateTableEditability(c, e); saveToLocalStorage(); }
        function updateTableEditability(c, e) { let t = document.getElementById(c + 'TableBody'); let ar = document.getElementById(c + 'AddRowBtn'); let db = document.getElementById(c + 'DeleteBtn'); let sb = document.getElementById(c + 'SaveBtn'); t.querySelectorAll('input').forEach((i, idx) => { if (i.closest('td').cellIndex === 0) i.readOnly = true; else i.readOnly = !e; }); t.querySelectorAll('select').forEach(s => s.disabled = !e || s.closest('td').cellIndex === 0); t.querySelectorAll('.delete-icon-btn').forEach(d => { if (e) d.classList.remove('readonly'); else d.classList.add('readonly'); }); if (e) { ar.classList.remove('readonly'); db.classList.remove('readonly'); sb.classList.remove('readonly'); } else { ar.classList.add('readonly'); db.classList.add('readonly'); sb.classList.add('readonly'); } }
        function addFullCombinedRow(c, t, r, ro) { let { fromValue: fv, fromUnit: fu, toValue: tv, toUnit: tu, afterValue: av, afterUnit: au, beforeValue: bv, beforeUnit: bu } = r; let row = document.createElement('tr'); row.innerHTML = `<td class="value-cell"><div><input type="number" value="${fv}" readonly class="readonly"><select disabled class="readonly"><option value="Days" ${fu === 'Days' ? 'selected' : ''}>Days</option><option value="Hours" ${fu === 'Hours' ? 'selected' : ''}>Hours</option><option value="Mins" ${['Mins','Min','Minutes'].includes(fu) ? 'selected' : ''}>Mins</option></select></div></td><td class="value-cell"><div><input type="number" value="${tv}" ${ro ? 'readonly class="readonly"' : ''}><select ${ro ? 'disabled class="readonly"' : ''}><option value="Days" ${tu === 'Days' ? 'selected' : ''}>Days</option><option value="Hours" ${tu === 'Hours' ? 'selected' : ''}>Hours</option><option value="Mins" ${['Mins','Min','Minutes'].includes(tu) ? 'selected' : ''}>Mins</option></select></div></td><td class="value-cell"><div><input type="number" value="${av}" ${ro ? 'readonly class="readonly"' : ''}><select ${ro ? 'disabled class="readonly"' : ''}><option value="Days" ${au === 'Days' ? 'selected' : ''}>Days</option><option value="Hours" ${au === 'Hours' ? 'selected' : ''}>Hours</option><option value="Mins" ${['Mins','Min','Minutes'].includes(au) ? 'selected' : ''}>Mins</option></select></div></td><td class="value-cell"><div><input type="number" value="${bv}" ${ro ? 'readonly class="readonly"' : ''}><select ${ro ? 'disabled class="readonly"' : ''}><option value="Days" ${bu === 'Days' ? 'selected' : ''}>Days</option><option value="Hours" ${bu === 'Hours' ? 'selected' : ''}>Hours</option><option value="Mins" ${['Mins','Min','Minutes'].includes(bu) ? 'selected' : ''}>Mins</option></select></div></td><td class="action-cell"><button type="button" class="delete-icon-btn ${ro ? 'readonly' : ''}"><i class="fas fa-trash-alt"></i></button></td>`; t.appendChild(row); row.querySelector('.delete-icon-btn').addEventListener('click', function() { if (!this.classList.contains('readonly')) { row.remove(); syncFromColumn(t); updateCopyButtonState(); } }); }
        let timeLimitEnabled = true;
        function setTimeLimitEnabled(on) {
            timeLimitEnabled = !!on;
            const en = document.getElementById('tlEnableBtn'), di = document.getElementById('tlDisableBtn');
            if (!en || !di) return;
            en.classList.toggle('active', timeLimitEnabled); di.classList.toggle('active', !timeLimitEnabled);
            const sec = en.closest('.full-form-section'); if (sec) sec.classList.toggle('tl-disabled-state', !timeLimitEnabled);
        }
        function setActiveChannel(c) {
            channelBtns.forEach(b => b.classList.toggle('active', b.dataset.channel === c));
            channelContents.forEach(con => con.classList.remove('active'));
            document.getElementById(c + 'Content').classList.add('active');
            currentChannelName.textContent = getChannelDisplayName(c); updateCopyButtonState();
        }
        function renderChannelTable(c) { const tb = document.getElementById(c + 'TableBody'); tb.innerHTML = ''; channelData[c].rows.forEach(r => addFullCombinedRow(c, tb, r, true)); }        let pendingSaveChannel = null;
        function validateChannelRows(c) {
            const UNIT = { Days: 1440, Hours: 60, Mins: 1 }, errors = [];
            const rows = Array.from(document.querySelectorAll(`#${c}TableBody tr`));
            if (!rows.length) { errors.push('Add at least one time-limit row before saving.'); return { errors, count: 0 }; }
            rows.forEach((r, i) => {
                const n = i + 1, cell = k => ({ v: r.querySelector(`td:nth-child(${k}) input`).value.trim(), u: r.querySelector(`td:nth-child(${k}) select`).value });
                const f = cell(1), to = cell(2), af = cell(3), bf = cell(4);
                const bad = [['To', to], ['After Booking', af], ['Before Flight', bf]].filter(([, x]) => x.v === '' || isNaN(Number(x.v)) || Number(x.v) < 0).map(([l]) => l);
                if (bad.length) errors.push(`Row ${n}: enter a valid value (0 or more) for ${bad.join(', ')}.`);
                else if (Number(f.v) * (UNIT[f.u] || 1) <= Number(to.v) * (UNIT[to.u] || 1)) errors.push(`Row ${n}: "To" must be earlier than "From".`);
            });
            return { errors, count: rows.length };
        }
        function openSaveChannelModal(c) {
            pendingSaveChannel = c;
            const name = getChannelDisplayName(c), { errors, count } = validateChannelRows(c);
            const icon = document.getElementById('scIcon'), list = document.getElementById('scErrors'), confirmBtn = document.getElementById('scConfirmBtn'), cancelBtn = document.getElementById('scCancelBtn');
            if (errors.length) {
                icon.classList.add('warn'); icon.innerHTML = '<i class="fas fa-triangle-exclamation"></i>';
                document.getElementById('scTitle').textContent = 'Please fix the following';
                document.getElementById('scText').innerHTML = `${name} cannot be saved until these are resolved:`;
                list.innerHTML = errors.map(e => `<li>${e}</li>`).join(''); list.style.display = 'block';
                confirmBtn.style.display = 'none'; cancelBtn.textContent = 'Okay, got it';
            } else {
                icon.classList.remove('warn'); icon.innerHTML = '<i class="fas fa-floppy-disk"></i>';
                document.getElementById('scTitle').textContent = `Save ${name} changes?`;
                document.getElementById('scText').innerHTML = `<strong>${count} time-limit row${count === 1 ? '' : 's'}</strong> will be saved for <strong>${name}</strong>.`;
                list.style.display = 'none'; list.innerHTML = '';
                confirmBtn.style.display = ''; cancelBtn.textContent = 'Cancel';
            }
            document.getElementById('saveChannelModal').classList.add('active');
            (errors.length ? cancelBtn : confirmBtn).focus();
        }
        function closeSaveChannelModal() { document.getElementById('saveChannelModal').classList.remove('active'); pendingSaveChannel = null; }
        document.getElementById('scCancelBtn').addEventListener('click', closeSaveChannelModal);
        document.getElementById('saveChannelModal').addEventListener('click', e => { if (e.target.id === 'saveChannelModal') closeSaveChannelModal(); });
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && pendingSaveChannel) closeSaveChannelModal(); });
        document.getElementById('scConfirmBtn').addEventListener('click', () => {
            if (!pendingSaveChannel) return;
            const c = pendingSaveChannel, name = getChannelDisplayName(c);
            updateFullFormChannelData(c); toggleChannelEditMode(c, false); closeSaveChannelModal();
            showNotification(`${name} changes saved.`, 'success');
        });        let pendingDeleteChannel = null;
        function openDeleteChannelModal(c) {
            pendingDeleteChannel = c;
            const name = getChannelDisplayName(c), n = channelData[c].rows.length;
            document.getElementById('dcTitle').textContent = `Delete ${name} data?`;
            document.getElementById('dcText').innerHTML = `All <strong>${n} time-limit row${n === 1 ? '' : 's'}</strong> configured for <strong>${name}</strong> will be permanently removed from this RBD.`;
            document.getElementById('deleteChannelModal').classList.add('active');
            document.getElementById('dcCancelBtn').focus();
        }
        function closeDeleteChannelModal() { document.getElementById('deleteChannelModal').classList.remove('active'); pendingDeleteChannel = null; }
        document.getElementById('dcCancelBtn').addEventListener('click', closeDeleteChannelModal);
        document.getElementById('deleteChannelModal').addEventListener('click', e => { if (e.target.id === 'deleteChannelModal') closeDeleteChannelModal(); });
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && pendingDeleteChannel) closeDeleteChannelModal(); });
        document.getElementById('dcConfirmBtn').addEventListener('click', () => {
            if (!pendingDeleteChannel) return;
            const c = pendingDeleteChannel, name = getChannelDisplayName(c);
            clearFullFormChannelData(c); closeDeleteChannelModal();
            showNotification(`${name} data deleted.`, 'success');
        });        function syncFromColumn(tb) { const rows = Array.from(tb.querySelectorAll('tr')); for (let i = 1; i < rows.length; i++) { const prev = rows[i - 1], cur = rows[i]; cur.querySelector('td:nth-child(1) input').value = prev.querySelector('td:nth-child(2) input').value; cur.querySelector('td:nth-child(1) select').value = prev.querySelector('td:nth-child(2) select').value; } }
        function setupFullFormTableEventListeners() { ['backOffice', 'frontOffice', 'extranetAgency', 'gds'].forEach(c => { const tb = document.getElementById(c + 'TableBody'); ['input', 'change'].forEach(ev => tb.addEventListener(ev, () => syncFromColumn(tb))); tb.addEventListener('click', () => setTimeout(() => syncFromColumn(tb), 0)); document.getElementById(c + 'AddRowBtn').addEventListener('click', function() { if (!this.classList.contains('readonly')) { let t = document.getElementById(c + 'TableBody'); let lr = t.lastElementChild; let lv = lr ? lr.querySelector('td:nth-child(2) input').value : "0"; let lu = lr ? lr.querySelector('td:nth-child(2) select').value : "Days"; addFullCombinedRow(c, t, { fromValue: lv, fromUnit: lu, toValue: "", toUnit: "Days", afterValue: "", afterUnit: "Days", beforeValue: "", beforeUnit: "Days" }, !channelData[c].isEditing); } }); document.getElementById(c + 'DeleteBtn').addEventListener('click', function() { if (!this.classList.contains('readonly')) openDeleteChannelModal(c); }); document.getElementById(c + 'SaveBtn').addEventListener('click', function() { if (!this.classList.contains('readonly')) openSaveChannelModal(c); }); }); }
        function clearFullFormChannelData(c) { document.getElementById(c + 'TableBody').innerHTML = ''; channelData[c].rows = []; saveToLocalStorage(); updateCopyButtonState(); }
        function updateFullFormChannelData(c) { let t = document.getElementById(c + 'TableBody'); channelData[c].rows = []; t.querySelectorAll('tr').forEach(r => { channelData[c].rows.push({ fromValue: r.querySelector('td:nth-child(1) input').value, fromUnit: r.querySelector('td:nth-child(1) select').value, toValue: r.querySelector('td:nth-child(2) input').value, toUnit: r.querySelector('td:nth-child(2) select').value, afterValue: r.querySelector('td:nth-child(3) input').value, afterUnit: r.querySelector('td:nth-child(3) select').value, beforeValue: r.querySelector('td:nth-child(4) input').value, beforeUnit: r.querySelector('td:nth-child(4) select').value }); }); saveToLocalStorage(); }
        function toggleGlobalEditMode(e) { isGlobalEditMode = e; if (e) { editTemplateBtn.innerHTML = '<i class="fas fa-times"></i> Cancel Editing'; editTemplateBtn.classList.add('editing'); ['backOffice', 'frontOffice', 'extranetAgency', 'gds'].forEach(c => toggleChannelEditMode(c, true)); } else { editTemplateBtn.innerHTML = '<i class="fas fa-edit"></i> Edit Template'; editTemplateBtn.classList.remove('editing'); ['backOffice', 'frontOffice', 'extranetAgency', 'gds'].forEach(c => { if (channelData[c].isEditing) renderChannelTable(c); toggleChannelEditMode(c, false); }); } }
        function escTpl(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
        function updateTemplatesList() {
            templatesList.innerHTML = '';
            const q = templateSearchTerm.trim().toLowerCase();
            const shown = templates.filter(t => !q || t.name.toLowerCase().includes(q));
            document.getElementById('templateCount').textContent = q ? `${shown.length} of ${templates.length} templates` : `${templates.length} template${templates.length === 1 ? '' : 's'}`;
            const sel = templates.find(t => t.id === selectedTemplateId);
            document.getElementById('templateSelectedLabel').innerHTML = sel ? `Selected: <strong>${escTpl(sel.name)}</strong>` : 'No template selected';
            selectTemplateBtn.disabled = !sel;
            if (!shown.length) { templatesList.innerHTML = `<div class="template-empty"><i class="fas fa-folder-open"></i>${q ? 'No templates match your search.' : 'No templates yet. Create one above.'}</div>`; return; }
            shown.forEach(t => {
                const chCount = t.channels ? Object.keys(t.channels).length : 0;
                let row = document.createElement('div');
                row.className = `template-card ${t.id === selectedTemplateId ? 'selected' : ''}`;
                row.innerHTML = `<div class="template-radio"><i class="fas fa-check"></i></div><div class="template-icon"><i class="fas fa-file-alt"></i></div><div class="template-info"><div class="template-name" title="${escTpl(t.name)}">${escTpl(t.name)}</div><div class="template-meta">ID: ${t.id} · ${chCount} channel${chCount === 1 ? '' : 's'}</div></div><div class="template-actions"><button type="button" class="template-action-btn rename" title="Rename"><i class="fas fa-pencil"></i></button><button type="button" class="template-action-btn delete" title="Delete"><i class="fas fa-trash"></i></button></div>`;
                row.addEventListener('click', e => { if (!e.target.closest('.template-actions') && !e.target.closest('.template-rename-input')) { selectedTemplateId = t.id; updateTemplatesList(); } });
                row.addEventListener('dblclick', e => { if (!e.target.closest('.template-actions') && !e.target.closest('.template-rename-input')) { selectedTemplateId = t.id; selectTemplateBtn.click(); } });
                row.querySelector('.rename').addEventListener('click', e => {
                    e.stopPropagation();
                    const nameEl = row.querySelector('.template-name');
                    const inp = document.createElement('input');
                    inp.type = 'text'; inp.className = 'template-rename-input'; inp.value = t.name; inp.maxLength = 60;
                    nameEl.replaceWith(inp); inp.focus(); inp.select();
                    let done = false;
                    const commit = save => {
                        if (done) return; done = true;
                        const nn = inp.value.trim();
                        if (save && nn && nn !== t.name) {
                            if (templates.some(x => x.id !== t.id && x.name.toLowerCase() === nn.toLowerCase())) showNotification('A template with this name already exists.', 'error');
                            else { t.name = nn; saveToLocalStorage(); if (selectedTemplateId === t.id) selectedTemplateName = nn; }
                        }
                        updateTemplatesList();
                    };
                    inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') commit(true); else if (ev.key === 'Escape') { ev.stopPropagation(); commit(false); } });
                    inp.addEventListener('blur', () => commit(true));
                    inp.addEventListener('click', ev => ev.stopPropagation());
                });
                row.querySelector('.delete').addEventListener('click', e => {
                    e.stopPropagation();
                    if (confirm(`Delete "${t.name}"?`)) {
                        const i = templates.findIndex(tm => tm.id === t.id);
                        if (i !== -1) { templates.splice(i, 1); saveToLocalStorage(); if (selectedTemplateId === t.id) selectedTemplateId = null; updateTemplatesList(); }
                    }
                });
                templatesList.appendChild(row);
            });
        }        function showHistoryModal() { filterHistory(); historyModal.classList.add('active'); }
        function filterHistory() { let channel = historyChannelFilter?.value || 'all'; let search = historySearchInput?.value.toLowerCase() || ''; let filtered = historyData.filter(item => { if (channel !== 'all') { let ch = item.DistributionChannel.toLowerCase(); if (!ch.includes(channel.toLowerCase())) return false; } if (search) { return item.Creator.toLowerCase().includes(search) || item.Modifier.toLowerCase().includes(search); } return true; }); historyTotalCount.textContent = filtered.length; renderHistoryTable(filtered); }
        function fmtMinutes(v) {
            const m = parseInt(v, 10);
            if (isNaN(m)) return { main: String(v), sub: '' };
            if (m === 0) return { main: '0', sub: '0 min' };
            let main;
            if (m % 1440 === 0) { const d = m / 1440; main = d + (d === 1 ? ' Day' : ' Days'); }
            else if (m % 60 === 0) { const h = m / 60; main = h + (h === 1 ? ' Hour' : ' Hours'); }
            else main = m + ' Mins';
            return { main, sub: m.toLocaleString() + ' min' };
        }
        function histDur(v) { const f = fmtMinutes(v); return `<div class="history-dur">${f.main}${f.sub ? `<small>${f.sub}</small>` : ''}</div>`; }
        function histChannel(ch) {
            const name = String(ch).replace(/\s*\(\d+\)\s*$/, ''), id = (String(ch).match(/\((\d+)\)/) || [])[1];
            const cls = /gds/i.test(name) ? 'gds' : /front/i.test(name) ? 'front' : /extranet/i.test(name) ? 'extranet' : 'back';
            const label = name.replace(/([a-z])([A-Z])/g, '$1 $2');
            return `<span class="history-chan ${cls}">${label}${id !== undefined ? ' (' + id + ')' : ''}</span>`;
        }
        function histPerson(s) { const m = String(s).match(/^(.*?)\s*\((\d+)\)\s*$/); return m ? `<div class="history-person">${m[1]}<small>ID ${m[2]}</small></div>` : `<div class="history-person">${s}</div>`; }
        function histDate(s) { const [d, tm] = String(s).split(' '); return `<div class="history-date">${d}${tm ? `<small>${tm}</small>` : ''}</div>`; }
        function renderHistoryTable(data) {
            if (!data.length) { historyTableBody.innerHTML = '<tr><td colspan="9" class="history-empty">No history entries match your filters.</td></tr>'; return; }
            historyTableBody.innerHTML = data.map(i => `<tr><td>${histChannel(i.DistributionChannel)}</td><td>${histDur(i.TimeFrameFrom)}</td><td>${histDur(i.TimeFrameTo)}</td><td>${histDur(i.LimitBeforeFlight)}</td><td>${histDur(i.LimitAfterBooking)}</td><td>${histPerson(i.Creator)}</td><td>${histDate(i.Created)}</td><td>${histPerson(i.Modifier)}</td><td>${histDate(i.Modified)}</td></tr>`).join('');
        }        function downloadHistoryToExcel() { try { XLSX.writeFile(XLSX.utils.book_new(XLSX.utils.book_append_sheet(XLSX.utils.book_new(), XLSX.utils.json_to_sheet(historyData.map(i => ({ DistributionChannel: i.DistributionChannel, TimeFrameFrom: i.TimeFrameFrom, TimeFrameTo: i.TimeFrameTo, LimitBeforeFlight: i.LimitBeforeFlight, LimitAfterBooking: i.LimitAfterBooking, Creator: i.Creator, Created: i.Created, Modifier: i.Modifier, Modified: i.Modified }))), 'Time Limit History')), `TimeLimitHistory_${new Date().toISOString().slice(0, 19).replace(/[:]/g, '-')}.xlsx`); } catch (e) { showNotification('Export error', 'error'); } }
        // Time Limit Template Enable/Disable toggle
        (function() {
            const enableBtn = document.getElementById('tlEnableBtn');
            const disableBtn = document.getElementById('tlDisableBtn');
            if (enableBtn && disableBtn) {
                enableBtn.addEventListener('click', () => setTimeLimitEnabled(true));
                disableBtn.addEventListener('click', () => setTimeLimitEnabled(false));
            }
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
