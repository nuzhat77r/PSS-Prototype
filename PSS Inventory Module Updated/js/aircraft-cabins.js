// Data
    const nameToCodeMap = {"First Class":"F","Business Class":"J","Economy":"Y","Premium Economy":"W"};
    let cabinsData = [
        {id:1,name:"First Class",     code:"F",position:1,showBO:"yes",showFO:"yes", showAgency:"no", status:"active",  created:"2024-01-10",updated:"2024-03-15",updatedBy:"Admin"},
        {id:2,name:"Business Class",  code:"J",position:2,showBO:"yes",showFO:"no",  showAgency:"yes",status:"active",  created:"2024-01-12",updated:"2024-03-14",updatedBy:"Super Admin"},
        {id:3,name:"Economy",         code:"Y",position:4,showBO:"no", showFO:"yes", showAgency:"yes",status:"active",  created:"2024-01-15",updated:"2024-03-13",updatedBy:"Admin"},
        {id:4,name:"Premium Economy", code:"W",position:3,showBO:"yes",showFO:"yes", showAgency:"no", status:"inactive",created:"2024-02-01",updated:"2024-03-10",updatedBy:"Admin"},
    ];
    let activityLogs = [
        {id:1,type:"create",cabinName:"Premium Economy",cabinCode:"Y",user:"Admin",       timestamp:"2024-03-15 10:30:45",details:"Created new cabin Premium Economy with code Y"},
        {id:2,type:"update",cabinName:"Business Class", cabinCode:"J",user:"Super Admin", timestamp:"2024-03-14 14:20:30",details:"Updated status from inactive to active"},
        {id:3,type:"update",cabinName:"Economy",        cabinCode:"Y",user:"Admin",       timestamp:"2024-03-13 09:15:22",details:"Changed Show FO setting from No to Yes"},
        {id:4,type:"delete",cabinName:"First Class",    cabinCode:"F",user:"Super Admin", timestamp:"2024-03-12 16:45:10",details:"Deleted cabin First Class (F)"},
        {id:5,type:"update",cabinName:"Premium Economy",cabinCode:"Y",user:"Admin",       timestamp:"2024-03-10 13:25:40",details:"Updated cabin name from Business Premium to Premium Economy"},
        {id:6,type:"create",cabinName:"Business Class", cabinCode:"J",user:"Super Admin", timestamp:"2024-03-09 15:40:25",details:"Created new cabin Business Class with code J"},
        {id:7,type:"update",cabinName:"Economy",        cabinCode:"Y",user:"Admin",       timestamp:"2024-03-08 10:10:10",details:"Changed Show BO setting from Yes to No"},
        {id:8,type:"create",cabinName:"First Class",    cabinCode:"F",user:"Admin",       timestamp:"2024-03-07 12:35:50",details:"Created new cabin First Class with code F"}
    ];

    let nextId = cabinsData.length + 1, cabinToDelete = null, cabinToUpdateStatus = null, newStatusVal = null;
    let currentPage = 1, filteredData = [];
    const rowsPerPage = 15;

    function now() {
        return new Date().toLocaleString('en-US',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).replace(',','');
    }
    function today() { return new Date().toISOString().split('T')[0]; }

    function generateCabinCodeOptions() {
        const sel = document.getElementById('cabinCode');
        sel.innerHTML = '<option value="">Select</option>';
        for (let i=65;i<=90;i++) { const o=document.createElement('option'); o.value=o.textContent=String.fromCharCode(i); sel.appendChild(o); }
    }

    function applyFilters() {
        const status = document.getElementById('statusFilter').value;
        const search = document.getElementById('searchFilter').value.trim().toLowerCase();
        const bo     = document.getElementById('boFilter').value;
        const fo     = document.getElementById('foFilter').value;
        const agency = document.getElementById('agencyFilter').value;
        filteredData = cabinsData.filter(c =>
            (!status || c.status===status) &&
            (!search || c.name.toLowerCase().includes(search) || c.code.toLowerCase().includes(search)) &&
            (!bo     || c.showBO===bo) &&
            (!fo     || c.showFO===fo) &&
            (!agency || c.showAgency===agency)
        );
    }

    function renderTable() {
        applyFilters();
        const total = filteredData.length, totalPages = Math.ceil(total/rowsPerPage)||1;
        if (currentPage > totalPages) currentPage = totalPages;
        const start = (currentPage-1)*rowsPerPage, end = Math.min(start+rowsPerPage,total);
        const body = document.getElementById('tableBody');
        body.innerHTML = filteredData.slice(start,end).map(c => `
            <tr>
                <td><strong>${c.name}</strong></td>
                <td>${c.code}</td>
                <td>${c.position||'—'}</td>
                <td><input type="checkbox" class="show-check" data-id="${c.id}" data-field="showBO" data-label="Show BO" aria-label="Show BO" ${c.showBO==='yes'?'checked':''}></td>
                <td><input type="checkbox" class="show-check" data-id="${c.id}" data-field="showFO" data-label="Show FO" aria-label="Show FO" ${c.showFO==='yes'?'checked':''}></td>
                <td><input type="checkbox" class="show-check" data-id="${c.id}" data-field="showAgency" data-label="Show Agency" aria-label="Show Agency" ${c.showAgency==='yes'?'checked':''}></td>
                <td><button class="status-badge ${c.status==='active'?'status-active':'status-inactive'}" data-id="${c.id}" data-status="${c.status}">${c.status==='active'?'Active':'Inactive'}</button></td>
                <td class="action-cell">
                    <button class="action-btn action-btn-view" data-id="${c.id}" title="View"><i class="fa-solid fa-eye"></i></button>
                    <button class="action-btn action-btn-edit" data-id="${c.id}" title="Edit"><i class="fa-solid fa-pencil"></i></button>
                    <button class="action-btn action-btn-delete" data-id="${c.id}" title="Delete"><i class="fa-solid fa-trash"></i></button>
                </td>
            </tr>`).join('');

        // Pagination info
        document.getElementById('pageInfo').textContent = total>0?`Showing ${start+1} to ${end} of ${total} entries`:'No entries found';
        document.getElementById('firstPage').disabled = currentPage===1;
        document.getElementById('prevPage').disabled  = currentPage===1;
        document.getElementById('nextPage').disabled  = currentPage===totalPages;
        document.getElementById('lastPage').disabled  = currentPage===totalPages;
        const pi = document.getElementById('pageInput'); pi.value=currentPage; pi.max=totalPages;

        // Page numbers
        const pn = document.getElementById('pageNumbers');
        pn.innerHTML='';
        if(totalPages<=1) return;
        const addBtn = p => {
            const s=document.createElement('span'); s.className='page-number'+(p===currentPage?' active':'');
            s.textContent=p; s.onclick=()=>{currentPage=p;renderTable();}; pn.appendChild(s);
        };
        addBtn(1);
        let s=Math.max(2,currentPage-1), e=Math.min(totalPages-1,currentPage+1);
        if(s>2) pn.innerHTML+='<span class="page-number">...</span>';
        for(let i=s;i<=e;i++) if(i!==1&&i!==totalPages) addBtn(i);
        if(e<totalPages-1) pn.innerHTML+='<span class="page-number">...</span>';
        if(totalPages>1) addBtn(totalPages);
    }

    function loadActivityLogs(search='') {
        const c = document.getElementById('activityLogsContainer');
        const logs = search ? activityLogs.filter(l=>[l.cabinName,l.cabinCode,l.user,l.details,l.type].some(v=>v.toLowerCase().includes(search.toLowerCase()))) : activityLogs;
        c.innerHTML = logs.length ? logs.map(l=>`
            <div class="activity-log-item">
                <div class="activity-log-header">
                    <span class="activity-log-type ${l.type}">${l.type.charAt(0).toUpperCase()+l.type.slice(1)}</span>
                    <span class="activity-log-time">${l.timestamp}</span>
                </div>
                <div class="activity-log-details"><strong>${l.cabinName}</strong> (${l.cabinCode}) - ${l.details}</div>
                <div class="activity-log-user"><i class="fa-solid fa-user"></i> ${l.user}</div>
            </div>`).join('')
        : '<div class="text-center py-4"><i class="fa-solid fa-clipboard-list fa-2x text-muted mb-3"></i><p class="text-muted">No activity logs found</p></div>';
    }

    function addLog(type, name, code, details) {
        activityLogs.unshift({id:activityLogs.length+1,type,cabinName:name,cabinCode:code,user:"Admin",timestamp:now(),details});
    }

    document.addEventListener('DOMContentLoaded', function() {
        const sidebar = document.getElementById('sidebar');
        const sidebarToggle = document.getElementById('sidebarToggle');

        // Submenu
        document.getElementById('ancillaryTextLink').addEventListener('click', e => { e.stopPropagation(); document.querySelectorAll('.feature-link,.submenu-item').forEach(el=>el.classList.remove('active')); e.currentTarget.closest('.submenu-trigger').classList.add('active'); });
        document.getElementById('expandIconBtn').addEventListener('click', e => {
            e.preventDefault(); e.stopPropagation();
            const t = document.getElementById('ancillaryTrigger'), expanded = t.getAttribute('aria-expanded')==='true';
            t.setAttribute('aria-expanded',!expanded);
            document.getElementById('ancillarySubmenuItems').classList.toggle('expanded',!expanded);
        });
        document.getElementById('ancillarySubmenuItems').addEventListener('click', e => {
            const item = e.target.closest('.submenu-item'); if(!item) return;
            e.preventDefault(); e.stopPropagation();
            document.querySelectorAll('.feature-link,.submenu-item').forEach(el=>el.classList.remove('active'));
            item.classList.add('active'); window.location.href=item.getAttribute('href');
        });

        // Sidebar toggle
        sidebarToggle.addEventListener('click', e => {
            e.preventDefault(); e.stopPropagation();
            const collapsed = sidebar.classList.toggle('collapsed');
            const icon = sidebarToggle.querySelector('i');
            icon.classList.toggle('fa-chevron-left',!collapsed);
            icon.classList.toggle('fa-chevron-right',collapsed);
            localStorage.setItem('sidebarCollapsed',collapsed);
        });
        if(localStorage.getItem('sidebarCollapsed')==='true') {
            sidebar.classList.add('collapsed');
            sidebarToggle.querySelector('i').classList.replace('fa-chevron-left','fa-chevron-right');
        }

        // Admin nav
        document.getElementById('adminButton')?.addEventListener('click',()=>window.location.href='../PSS Admin Module/homepage.html');

        // Module buttons
        document.querySelector('.module-buttons').addEventListener('click', e => {
            const btn = e.target.closest('.module-btn'); if(!btn) return;
            document.querySelectorAll('.module-btn').forEach(b=>b.classList.remove('active'));
            btn.classList.add('active');
        });

        generateCabinCodeOptions();
        renderTable();

        // Show BO / FO / Agency checkboxes
        document.getElementById('tableBody').addEventListener('change', e => {
            const cb = e.target.closest('.show-check'); if(!cb) return;
            const c = cabinsData.find(x=>x.id===parseInt(cb.dataset.id)); if(!c) return;
            const field = cb.dataset.field, val = cb.checked?'yes':'no';
            addLog('update',c.name,c.code,`Changed ${cb.dataset.label} setting from ${c[field]==='yes'?'Yes':'No'} to ${cb.checked?'Yes':'No'}`);
            c[field]=val; c.updated=today(); c.updatedBy='Admin';
            renderTable();
        });

        // Table delegation
        document.getElementById('tableBody').addEventListener('click', e => {
            const id = parseInt(e.target.closest('[data-id]')?.getAttribute('data-id'));
            if(!id) return;
            if(e.target.closest('.status-toggle')) showStatusModal(id, e.target.closest('.status-toggle').getAttribute('data-status'));
            else if(e.target.closest('.action-btn-view'))   showDetails(id);
            else if(e.target.closest('.action-btn-edit'))   editCabin(id);
            else if(e.target.closest('.action-btn-delete')) showDeleteModal(id);
        });

        // Filters
        ['statusFilter','boFilter','foFilter','agencyFilter'].forEach(id => document.getElementById(id).addEventListener('change',()=>{currentPage=1;renderTable();}));
        ['searchFilter'].forEach(id => document.getElementById(id).addEventListener('input',()=>{currentPage=1;renderTable();}));

        // Add cabin
        document.getElementById('addCabinBtn').addEventListener('click', () => {
            document.getElementById('modalTitle').textContent='Add Cabin';
            document.getElementById('cabinForm').reset();
            document.getElementById('cabinId').value='';
            ['showBO','showFO','showAgency'].forEach(i=>document.getElementById(i).checked=false);
            new bootstrap.Modal(document.getElementById('cabinModal')).show();
        });

        // Save cabin
        document.getElementById('saveCabinBtn').addEventListener('click', () => {
            const id     = document.getElementById('cabinId').value;
            const name   = document.getElementById('cabinName').value.trim();
            const code   = document.getElementById('cabinCode').value;
            const status = document.getElementById('cabinStatus').value;
            const position = parseInt(document.getElementById('cabinPosition').value,10) || '';
            const bo     = document.getElementById('showBO').checked?'yes':'no';
            const fo     = document.getElementById('showFO').checked?'yes':'no';
            const agency = document.getElementById('showAgency').checked?'yes':'no';
            if(!name||!code||!status){alert('Please fill in all required fields');return;}
            if(id) {
                const idx = cabinsData.findIndex(c=>c.id==id);
                if(idx!==-1){ addLog('update',name,code,`Updated cabin ${name} (${code})`); cabinsData[idx]={...cabinsData[idx],name,code,position,status,showBO:bo,showFO:fo,showAgency:agency,updated:today(),updatedBy:'Admin'}; }
            } else {
                addLog('create',name,code,`Created new cabin ${name} with code ${code}`);
                cabinsData.unshift({id:nextId++,name,code,position,showBO:bo,showFO:fo,showAgency:agency,status,created:today(),updated:today(),updatedBy:'Admin'});
                currentPage=1;
            }
            renderTable();
            bootstrap.Modal.getInstance(document.getElementById('cabinModal')).hide();
        });

        // Activity logs
        document.getElementById('activityLogsBtn').addEventListener('click', ()=>{ loadActivityLogs(); new bootstrap.Modal(document.getElementById('activityLogsModal')).show(); });
        document.getElementById('logSearchInput').addEventListener('input', e=>loadActivityLogs(e.target.value));
        document.getElementById('clearLogSearch').addEventListener('click', ()=>{ document.getElementById('logSearchInput').value=''; loadActivityLogs(); });

        // Delete confirm
        document.getElementById('confirmDeleteBtn').addEventListener('click', () => {
            if(cabinToDelete){
                const c=cabinsData.find(x=>x.id===cabinToDelete);
                if(c) addLog('delete',c.name,c.code,`Deleted cabin ${c.name} (${c.code})`);
                cabinsData=cabinsData.filter(x=>x.id!==cabinToDelete);
                cabinToDelete=null; currentPage=1; renderTable();
            }
            bootstrap.Modal.getInstance(document.getElementById('deleteModal')).hide();
        });

        // Status confirm
        document.getElementById('confirmStatusBtn').addEventListener('click', () => {
            if(cabinToUpdateStatus&&newStatusVal){
                const idx=cabinsData.findIndex(c=>c.id===cabinToUpdateStatus);
                if(idx!==-1){ addLog('update',cabinsData[idx].name,cabinsData[idx].code,`Updated status from ${cabinsData[idx].status} to ${newStatusVal}`); cabinsData[idx].status=newStatusVal; cabinsData[idx].updated=today(); cabinsData[idx].updatedBy='Admin'; renderTable(); }
                cabinToUpdateStatus=null; newStatusVal=null;
            }
            bootstrap.Modal.getInstance(document.getElementById('statusModal')).hide();
        });

        // Pagination
        document.getElementById('firstPage').addEventListener('click', ()=>{if(currentPage>1){currentPage=1;renderTable();}});
        document.getElementById('prevPage').addEventListener('click',  ()=>{if(currentPage>1){currentPage--;renderTable();}});
        document.getElementById('nextPage').addEventListener('click',  ()=>{const tp=Math.ceil(filteredData.length/rowsPerPage);if(currentPage<tp){currentPage++;renderTable();}});
        document.getElementById('lastPage').addEventListener('click',  ()=>{const tp=Math.ceil(filteredData.length/rowsPerPage);if(currentPage<tp){currentPage=tp;renderTable();}});
        document.getElementById('pageInput').addEventListener('change', function(){
            const tp=Math.ceil(filteredData.length/rowsPerPage); let p=parseInt(this.value);
            p=isNaN(p)||p<1?1:p>tp?tp:p; currentPage=p; this.value=p; renderTable();
        });
    });

    // Position header tooltip
    (function () {
        const btn = document.getElementById('positionInfoBtn');
        const tip = document.createElement('div');
        tip.className = 'pro-tooltip'; tip.id = 'positionTooltip'; tip.setAttribute('role', 'tooltip');
        tip.innerHTML = '<div class="pt-title"><i class="fa-solid fa-circle-info"></i>Cabin Position</div>Display position when adding a cabin in a new offer template. Lower numbers appear first.';
        document.body.appendChild(tip);
        function show() {
            const r = btn.getBoundingClientRect(), w = tip.offsetWidth;
            const left = Math.max(8, Math.min(r.left + r.width/2 - 24, window.innerWidth - w - 8));
            tip.style.left = left + 'px'; tip.style.top = (r.bottom + 10) + 'px';
            tip.style.setProperty('--arrow-x', (r.left + r.width/2 - left - 5) + 'px');
            tip.classList.add('show');
        }
        function hide() { tip.classList.remove('show'); }
        btn.addEventListener('mouseenter', show); btn.addEventListener('mouseleave', hide);
        btn.addEventListener('focus', show); btn.addEventListener('blur', hide);
        window.addEventListener('scroll', hide, true);
    })();

    function showDetails(id) {
        const c=cabinsData.find(x=>x.id===id); if(!c) return;
        document.getElementById('detailName').textContent=c.name;
        document.getElementById('detailCode').textContent=c.code;
        document.getElementById('detailPosition').textContent=c.position||'—';
        document.getElementById('detailStatus').textContent=c.status==='active'?'Active':'Inactive';
        document.getElementById('detailBO').textContent=c.showBO==='yes'?'Yes':'No';
        document.getElementById('detailFO').textContent=c.showFO==='yes'?'Yes':'No';
        document.getElementById('detailAgency').textContent=c.showAgency==='yes'?'Yes':'No';
        document.getElementById('detailCreated').textContent=c.created;
        document.getElementById('detailUpdated').textContent=c.updated;
        document.getElementById('detailUpdatedBy').textContent=c.updatedBy||'Admin';
        new bootstrap.Modal(document.getElementById('viewModal')).show();
    }
    function editCabin(id) {
        const c=cabinsData.find(x=>x.id===id); if(!c) return;
        document.getElementById('modalTitle').textContent='Edit Cabin';
        document.getElementById('cabinId').value=c.id;
        document.getElementById('cabinName').value=c.name;
        document.getElementById('cabinCode').value=c.code;
        document.getElementById('cabinPosition').value=c.position||'';
        document.getElementById('cabinStatus').value=c.status;
        document.getElementById('showBO').checked=c.showBO==='yes';
        document.getElementById('showFO').checked=c.showFO==='yes';
        document.getElementById('showAgency').checked=c.showAgency==='yes';
        new bootstrap.Modal(document.getElementById('cabinModal')).show();
    }
    function showDeleteModal(id) {
        const c=cabinsData.find(x=>x.id===id); if(!c) return;
        cabinToDelete=id;
        document.getElementById('deleteCabinName').textContent=`${c.name} (${c.code})`;
        new bootstrap.Modal(document.getElementById('deleteModal')).show();
    }
    function showStatusModal(id, current) {
        const c=cabinsData.find(x=>x.id===id); if(!c) return;
        cabinToUpdateStatus=id; newStatusVal=current==='active'?'inactive':'active';
        document.getElementById('statusCabinName').textContent=`${c.name} (${c.code})`;
        document.getElementById('currentStatus').textContent=current==='active'?'Active':'Inactive';
        document.getElementById('newStatus').textContent=newStatusVal==='active'?'Active':'Inactive';
        new bootstrap.Modal(document.getElementById('statusModal')).show();
    }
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
