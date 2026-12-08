// ── Live date & time
function updateTime(){
  const now = new Date();
  document.getElementById('liveDate').textContent = now.toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
  document.getElementById('rtSync').textContent = now.toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  document.getElementById('footerTime').textContent = 'Data refreshes every 60s · ' + now.toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'});
  const flightsSyncEl = document.getElementById('flightsLastSync');
  if (flightsSyncEl) flightsSyncEl.textContent = now.toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
}
updateTime();
setInterval(updateTime, 1000);

// ── Count-up animation
function animateCountUp(el){
  const target = parseInt(el.dataset.target);
  const duration = 900;
  const step = target / (duration / 16);
  let current = 0;
  const timer = setInterval(()=>{
    current = Math.min(current + step, target);
    el.textContent = Math.floor(current).toLocaleString();
    if(current >= target){ el.textContent = target.toLocaleString(); clearInterval(timer); }
  }, 16);
}
document.querySelectorAll('.count-up').forEach(el => animateCountUp(el));

// ── Refresh button
function handleRefresh(btn){
  const icon = btn.querySelector('i');
  icon.classList.add('spinning');
  btn.disabled = true;
  setTimeout(()=>{ window.location.reload(); }, 800);
}

// ── Tab switching (generic)
function switchTab(el, tab){
  el.closest('.tab-strip').querySelectorAll('.tab-item').forEach(t=>t.classList.remove('active'));
  el.classList.add('active');
}

// ── Flight tab switching with panels
function switchFlightTab(el, tabId){
  el.closest('.dash-card').querySelectorAll('.tab-item').forEach(t=>t.classList.remove('active'));
  el.classList.add('active');
  el.closest('.dash-card').querySelectorAll('.tab-panel').forEach(p=>{ p.style.display='none'; p.classList.remove('active'); });
  const panel = document.getElementById('panel-'+tabId);
  if(panel){ panel.style.display='block'; panel.classList.add('active'); }
}

// ── Sidebar toggle
const sidebar = document.getElementById('sidebar');
const sidebarToggle = document.getElementById('sidebarToggle');
const expandIconBtn = document.getElementById('expandIconBtn');
const ancillaryTrigger = document.getElementById('ancillaryTrigger');
const ancillarySubmenuItems = document.getElementById('ancillarySubmenuItems');

document.getElementById('ancillaryTextLink').addEventListener('click', function(e){
  e.stopPropagation();
  document.querySelectorAll('.feature-link,.submenu-item').forEach(el=>el.classList.remove('active'));
  this.closest('.submenu-trigger').classList.add('active');
});

expandIconBtn.addEventListener('click', function(e){
  e.preventDefault(); e.stopPropagation();
  const expanded = ancillaryTrigger.getAttribute('aria-expanded') === 'true';
  ancillaryTrigger.setAttribute('aria-expanded', !expanded);
  ancillarySubmenuItems.classList.toggle('expanded', !expanded);
});

sidebarToggle.addEventListener('click', function(e){
  e.preventDefault(); e.stopPropagation();
  const collapsed = sidebar.classList.toggle('collapsed');
  const icon = this.querySelector('i');
  icon.classList.toggle('fa-chevron-left', !collapsed);
  icon.classList.toggle('fa-chevron-right', collapsed);
  localStorage.setItem('sidebarCollapsed', collapsed);
});

if(localStorage.getItem('sidebarCollapsed') === 'true'){
  sidebar.classList.add('collapsed');
  sidebarToggle.querySelector('i').classList.replace('fa-chevron-left','fa-chevron-right');
}

// Admin nav
document.getElementById('adminButton')?.addEventListener('click', () => window.location.href = '../PSS Admin Module/homepage.html');

// ── Load Factor Chart (enhanced)
new Chart(document.getElementById('lfChart').getContext('2d'),{
  type: 'bar',
  data: {
    labels: ['DAC-CGP','DAC-JFK','CGP-DAC','DAC-LHR','DAC-SIN','CGP-KUL'],
    datasets: [
      { label:'Economy', data:[91,74,83,67,55,48], backgroundColor:'#00275e', borderRadius:5, barPercentage:0.5 },
      { label:'Business', data:[80,60,72,45,40,35], backgroundColor:'#f59e0b', borderRadius:5, barPercentage:0.5 }
    ]
  },
  options: {
    responsive:true, maintainAspectRatio:false,
    animation:{ duration:1000, easing:'easeOutQuart' },
    plugins:{
      legend:{ display:false },
      tooltip:{ callbacks:{ label: ctx => ctx.dataset.label+': '+ctx.raw+'%' } }
    },
    scales:{
      x:{ grid:{ display:false }, ticks:{ font:{ family:'JetBrains Mono',size:10 }, color:'#94a3b8' } },
      y:{ min:0, max:100, grid:{ color:'rgba(0,0,0,0.04)' }, ticks:{ font:{ family:'JetBrains Mono',size:10 }, color:'#94a3b8', callback: v=>v+'%' } }
    }
  }
});

// ── Booking Donut (enhanced)
new Chart(document.getElementById('donutChart').getContext('2d'),{
  type:'doughnut',
  data:{
    labels:['Ticketed','Not Ticketed','Available'],
    datasets:[{ data:[62,16,22], backgroundColor:['#00275e','#f59e0b','#e2e8f0'], borderWidth:0, hoverOffset:6 }]
  },
  options:{
    responsive:true, maintainAspectRatio:false, cutout:'70%',
    animation:{ duration:1000, easing:'easeOutQuart' },
    plugins:{
      legend:{ display:false },
      tooltip:{ callbacks:{ label: ctx=>ctx.label+': '+ctx.raw+'%' } }
    }
  }
});

// ── Availability Heatmap
const routes = ['DAC-CGP','DAC-JFK','CGP-DAC','DAC-LHR','DAC-SIN','CGP-KUL'];
const days   = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const hmData = [
  [95,88,72,65,80,90,85],
  [60,55,70,74,80,50,45],
  [80,75,68,72,85,88,78],
  [45,50,62,67,72,55,60],
  [30,40,55,55,60,48,35],
  [25,35,48,48,55,42,28],
];
function hmColor(v){
  if(v>=90) return ['#1e3a8a','#fff'];
  if(v>=75) return ['#1d4ed8','#fff'];
  if(v>=60) return ['#3b82f6','#fff'];
  if(v>=45) return ['#93c5fd','#1e3a8a'];
  return ['#dbeafe','#1e3a8a'];
}
let hmHtml = '<div style="display:grid;grid-template-columns:60px repeat(7,1fr);gap:3px;font-size:10px;">';
hmHtml += '<div></div>';
days.forEach(d=>{ hmHtml += `<div style="text-align:center;color:#94a3b8;font-weight:700;padding:2px 0;">${d}</div>`; });
routes.forEach((r,ri)=>{
  hmHtml += `<div style="display:flex;align-items:center;font-size:9.5px;color:#64748b;font-weight:700;font-family:'JetBrains Mono',monospace;">${r}</div>`;
  hmData[ri].forEach(v=>{
    const [bg,fg] = hmColor(v);
    hmHtml += `<div title="${r}: ${v}%" style="height:26px;border-radius:4px;background:${bg};display:flex;align-items:center;justify-content:center;color:${fg};font-weight:700;font-size:9px;font-family:'JetBrains Mono',monospace;cursor:default;transition:transform 0.15s;" onmouseenter="this.style.transform='scale(1.1)'" onmouseleave="this.style.transform='scale(1)'">${v}%</div>`;
  });
});
hmHtml += '</div>';
document.getElementById('heatmap').innerHTML = hmHtml;

// ── Revenue Trend Chart
new Chart(document.getElementById('revChart').getContext('2d'),{
  type:'line',
  data:{
    labels:['Mon','Tue','Wed','Thu','Fri','Sat','Today'],
    datasets:[
      { label:'Revenue (USD K)', data:[118,132,109,145,127,138,142],
        borderColor:'#00275e', backgroundColor:'rgba(0,39,94,0.07)',
        borderWidth:2.5, pointRadius:4, pointBackgroundColor:'#00275e',
        tension:0.4, fill:true },
      { label:'Bookings', data:[95,112,98,130,115,124,127],
        borderColor:'#f59e0b', backgroundColor:'transparent',
        borderWidth:2, pointRadius:3, pointBackgroundColor:'#f59e0b',
        borderDash:[5,3], tension:0.4 }
    ]
  },
  options:{
    responsive:true, maintainAspectRatio:false,
    animation:{ duration:1000, easing:'easeOutQuart' },
    plugins:{
      legend:{ position:'top', labels:{ font:{ size:11 }, padding:12 } },
      tooltip:{ mode:'index', intersect:false }
    },
    scales:{
      x:{ grid:{ display:false }, ticks:{ font:{ family:'JetBrains Mono',size:10 }, color:'#94a3b8' } },
      y:{ grid:{ color:'rgba(0,0,0,0.04)' }, ticks:{ font:{ family:'JetBrains Mono',size:10 }, color:'#94a3b8' } }
    }
  }
});

// ── Animate realtime numbers slightly over time (simulated live)
setInterval(()=>{
  const el = document.getElementById('rtSold');
  const val = parseInt(el.textContent.replace(/,/g,'')) + Math.floor(Math.random()*3);
  el.textContent = val.toLocaleString();
}, 8000);

// ── Animate pax checked-in counter
setInterval(()=>{
  const el = document.getElementById('rtPax');
  if(el){ const val = parseInt(el.textContent.replace(/,/g,'')) + Math.floor(Math.random()*2); el.textContent = val.toLocaleString(); }
}, 12000);

// ── Data Filter
function toggleDataFilter(e){
  e.stopPropagation();
  const btn = document.getElementById('dataFilterBtn');
  const menu = document.getElementById('dataFilterMenu');
  const isOpen = menu.classList.contains('open');
  menu.classList.toggle('open', !isOpen);
  btn.classList.toggle('open', !isOpen);
}

function selectDateFilter(el, value){
  // Update active state
  document.querySelectorAll('.df-option').forEach(o => o.classList.remove('active'));
  el.classList.add('active');
  // Update button text
  document.getElementById('dataFilterText').textContent = value;
  // Close menu
  document.getElementById('dataFilterMenu').classList.remove('open');
  document.getElementById('dataFilterBtn').classList.remove('open');
  // Show/hide custom range
  const customDiv = document.getElementById('dataFilterCustom');
  if(value === 'Custom Range...'){
    customDiv.style.display = 'block';
    // Set default dates (today and today)
    const today = new Date().toISOString().split('T')[0];
    if(!document.getElementById('dfFrom').value) document.getElementById('dfFrom').value = today;
    if(!document.getElementById('dfTo').value) document.getElementById('dfTo').value = today;
  } else {
    customDiv.style.display = 'none';
    applyDateFilter(value, null, null);
  }
}

function applyCustomRange(){
  const from = document.getElementById('dfFrom').value;
  const to = document.getElementById('dfTo').value;
  if(from && to){
    document.getElementById('dataFilterText').textContent = from + ' → ' + to;
    applyDateFilter('Custom Range', from, to);
  }
}

function applyDateFilter(range, from, to){
  // Update the live ticker to reflect selected period label
  const rtSync = document.getElementById('rtSync');
  const now = new Date();
  const label = range === 'Custom Range' ? (from + ' → ' + to) : range;
  // Visual feedback: briefly flash the realtime bar
  const bar = document.querySelector('.realtime-bar');
  if(bar){ bar.style.transition='opacity 0.2s'; bar.style.opacity='0.6'; setTimeout(()=>{ bar.style.opacity='1'; }, 300); }
  console.log('Data filter applied:', label);
}

// Close data filter menu when clicking outside
document.addEventListener('click', function(e){
  if(!document.getElementById('dataFilterWrap').contains(e.target)){
    document.getElementById('dataFilterMenu').classList.remove('open');
    document.getElementById('dataFilterBtn').classList.remove('open');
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
