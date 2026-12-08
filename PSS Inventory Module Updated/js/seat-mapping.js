// ─────────────────────────────────────────────────────────
//  MASTER DATA — 22 rows, each with a unique id
//  All configs are stored in localStorage keyed by item.id
// ─────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────
//  PERSISTENCE HELPERS — keyed by aircraft id
// ─────────────────────────────────────────────────────────
function saveConfigForId(id, cfg) { try { localStorage.setItem('seatmap_config_'+id, JSON.stringify(cfg)); } catch(e){} }
function loadConfigForId(id) { try { const r=localStorage.getItem('seatmap_config_'+id); return r?JSON.parse(r):null; } catch(e){ return null; } }
function saveRowOverride(id, ov) { try { localStorage.setItem('seatmap_row_'+id, JSON.stringify(ov)); } catch(e){} }
function loadRowOverride(id) { try { const r=localStorage.getItem('seatmap_row_'+id); return r?JSON.parse(r):null; } catch(e){ return null; } }
function deleteConfigForId(id) { try { localStorage.removeItem('seatmap_config_'+id); localStorage.removeItem('seatmap_row_'+id); } catch(e){} }
function emptyDeck() { return {cabins:[],seatConfig:{},zones:[],emergencyExits:[],lavSections:[],exitSections:[],reversedSeats:[],wings:null}; }
const MASTER_DATA = [
  { aircraftType:"Boeing 737-800", seatMap:"Boeing737 - 08. 800-Y189", aircraftCode:"S2-BGH", row13Available:false, id:39 },
  { aircraftType:"Boeing 737-800", seatMap:"Boeing737 - 06. 800-Y189", aircraftCode:"S2-BGF", row13Available:false, id:37 },
  { aircraftType:"Airbus A330-300", seatMap:"Airbus330 - 02. 300-Y436", aircraftCode:"S2-ALB", row13Available:false, id:10 },
  { aircraftType:"ATR 72-600", seatMap:"ATR72 - 08. 600-Y72", aircraftCode:"S2-AKG", row13Available:true, id:18 },
  { aircraftType:"ATR 72-600", seatMap:"ATR72 - 03. 600-Y72", aircraftCode:"S2-AKH", row13Available:false, id:13 },
  { aircraftType:"Airbus A330-300", seatMap:"Airbus330 - 01. 300-Y436", aircraftCode:"S2-ALA", row13Available:true, id:9 },
  { aircraftType:"ATR 72-600", seatMap:"ATR72 - 04. 600-Y72", aircraftCode:"S2-AKJ", row13Available:true, id:14 },
  { aircraftType:"ATR 72-600", seatMap:"ATR72 - 07. 600-Y72", aircraftCode:"S2-AKL", row13Available:true, id:17 },
  { aircraftType:"Airbus A330-300", seatMap:"Airbus330 - 03. 300-Y436", aircraftCode:"S2-ALC", row13Available:true, id:31 },
  { aircraftType:"Boeing 737-800", seatMap:"Boeing737 - 02. 800-Y189", aircraftCode:"S2-BGB", row13Available:false, id:20 },
  { aircraftType:"Boeing 737-800", seatMap:"Boeing737 - 07. 800-Y189", aircraftCode:"S2-BGG", row13Available:true, id:38 },
  { aircraftType:"ATR 72-600", seatMap:"ATR72 - 05. 600-Y72", aircraftCode:"S2-AKI", row13Available:true, id:15 },
  { aircraftType:"Boeing 737-800", seatMap:"Boeing737 - 04. 800-Y189", aircraftCode:"S2-BGD", row13Available:false, id:35 },
  { aircraftType:"Boeing 737-800", seatMap:"Boeing737 - 03. 800-Y189", aircraftCode:"S2-BGC", row13Available:true, id:34 },
  { aircraftType:"ATR 72-600", seatMap:"ATR72 - 10. 600-Y72", aircraftCode:"S2-AKO", row13Available:true, id:33 },
  { aircraftType:"ATR 72-600", seatMap:"ATR72 - 09. 600-Y72", aircraftCode:"S2-AKN", row13Available:false, id:32 },
  { aircraftType:"Boeing 737-800", seatMap:"Boeing737 - 09. 800-Y189", aircraftCode:"S2-BGI", row13Available:true, id:40 },
  { aircraftType:"ATR 72-600", seatMap:"ATR72 - 02. 600-Y78", aircraftCode:"S2-AKP", row13Available:true, id:12 },
  { aircraftType:"ATR 72-600", seatMap:"ATR72 - 01. 600-Y72", aircraftCode:"S2-AKM", row13Available:true, id:11 },
  { aircraftType:"Boeing 737-800", seatMap:"Boeing737 - 01. 800-Y189", aircraftCode:"S2-BGA", row13Available:true, id:19 },
  { aircraftType:"ATR 72-600", seatMap:"ATR72 - 06. 600-Y72", aircraftCode:"S2-AKK", row13Available:false, id:16 },
  { aircraftType:"Boeing 737-800", seatMap:"Boeing737 - 05. 800-Y189", aircraftCode:"S2-BGE", row13Available:true, id:36 }
];

// Working copy: MASTER_DATA merged with any saved config / row overrides
const initialSeatConfigData = MASTER_DATA.map(base => {
  const ov = loadRowOverride(base.id) || {};
  const saved = loadConfigForId(base.id);
  return Object.assign({}, base, {
    aircraftCode: ov.aircraftCode || base.aircraftCode,
    row13Available: ov.row13Available !== undefined ? ov.row13Available : base.row13Available,
    status: ov.status || '',
    jumpSeats: ov.jumpSeats || '',
    _savedConfig: saved || null
  });
});
let filteredData = [...initialSeatConfigData];
let currentPage = 1;
const rowsPerPage = 15;

let activityLogs = [
  {time:'2025-01-15 09:23:45',action:'Seat Map Added',        details:'Added new seat map for Airbus A330-300 (Y436 config)',user:'Admin User'},
  {time:'2025-01-15 08:47:10',action:'Configuration Updated', details:'Added Business cabin (Rows 1–3, 2-2) to Boeing 787-8 seat map',user:'Admin User'},
  {time:'2025-01-14 16:38:55',action:'Emergency Exit Removed', details:'Deleted emergency exit at Row 14 on Boeing 737-800 (S2-BGA)',user:'Admin User'},
  {time:'2025-01-14 14:12:30',action:'Configuration Updated', details:'Modified Row 13 availability for Boeing 737-800 (S2-BGA)',user:'Admin User'},
  {time:'2025-01-14 10:05:18',action:'Seat Map Exported',     details:'Exported seat map CSV for Airbus A330-300 (S2-ALA)',user:'Admin User'},
  {time:'2025-01-13 15:52:41',action:'Seat Map Added',        details:'Added new seat map for ATR 72-600 (Y72 config)',user:'Admin User'},
  {time:'2025-01-13 11:05:22',action:'Aircraft Type Edited',  details:'Renamed ATR72 seat map to "ATR72 - 02. 600-Y78"',user:'Admin User'},
  {time:'2025-01-12 17:20:09',action:'Zone Updated',          details:'Assigned "Premium" zone to Rows 4–8 on Airbus A330-300',user:'Admin User'},
  {time:'2025-01-12 13:44:33',action:'Lavatory Added',        details:'Added 1 lavatory section after Row 20 on Boeing 787-8',user:'Admin User'},
  {time:'2025-01-11 09:58:27',action:'Seat Map Deleted',      details:'Removed saved configuration for Boeing 737-700 (S2-AGZ)',user:'Admin User'},
  {time:'2025-01-10 18:11:50',action:'Configuration Updated', details:'Blocked 6 seats (Rows 30–31) on Airbus A330-300 (S2-ALB)',user:'Admin User'},
  {time:'2025-01-10 12:03:14',action:'Seat Map Added',        details:'Added new seat map for Boeing 787-8 (J28 / Y246 config)',user:'Admin User'}
];
let aircraftToDelete=null,aircraftToEdit=null,seatMapToEdit=null;

function updateLogCount(){ const el=document.getElementById('logCount'); if(el) el.innerText=activityLogs.length; }

function renderTable(){
  const tbody=document.getElementById('tableBody'); tbody.innerHTML='';
  const start=(currentPage-1)*rowsPerPage, pageData=filteredData.slice(start,start+rowsPerPage);
  const noMsg=document.getElementById('noResultsMessage');
  if(!pageData.length){ noMsg.style.display='block'; }
  else {
    noMsg.style.display='none';
    pageData.forEach((item,i)=>{
      const idx=start+i, row=document.createElement('tr'), hasConfig=!!item._savedConfig;
      row.innerHTML=
        `<td><div class="aircraft-type-box"><span class="aircraft-type-text">${item.aircraftType}</span><button class="aircraft-edit-btn" data-index="${idx}"><i class="fa-solid fa-pencil"></i></button></div></td>`+
        `<td><div class="seat-map-box"><span class="seat-map-text">${item.seatMap}</span><button class="seat-map-edit-btn" data-index="${idx}"><i class="fa-solid fa-pencil"></i></button></div></td>`+
        `<td style="text-align:center"><span class="aircraft-code">${item.aircraftCode}</span></td>`+
        `<td><div class="row-13-checkbox-container"><input type="checkbox" class="row-13-checkbox" ${item.row13Available?'checked':''} data-index="${idx}"></div></td>`+
        `<td><div class="action-buttons">`+
          `<button class="table-btn configuration" data-index="${idx}"><i class="fa-solid fa-cog"></i> Configuration</button>`+
          (hasConfig
            ? `<button class="table-btn view-seatmap configured" data-index="${idx}"><i class="fa-solid fa-plane"></i> View Seat Map</button>`
            : `<button class="table-btn view-seatmap not-configured" data-index="${idx}" disabled title="Configure & save first"><i class="fa-regular fa-eye-slash"></i> Not Configured</button>`)+
          `<button class="table-btn delete" data-index="${idx}"><i class="fa-solid fa-trash"></i> Delete</button>`+
        `</div></td>`;
      tbody.appendChild(row);
    });
    attachEvents();
  }
  updatePaginationInfo();
}

function attachEvents(){
  document.querySelectorAll('.aircraft-edit-btn').forEach(b=>b.addEventListener('click',()=>{const i=parseInt(b.dataset.index);showEditAircraftModal(filteredData[i],i);}));
  document.querySelectorAll('.seat-map-edit-btn').forEach(b=>b.addEventListener('click',()=>{const i=parseInt(b.dataset.index);showEditSeatMapModal(filteredData[i],i);}));
  document.querySelectorAll('.table-btn.configuration').forEach(b=>b.addEventListener('click',()=>{showConfigPanel(parseInt(b.dataset.index));}));
  document.querySelectorAll('.table-btn.view-seatmap').forEach(b=>b.addEventListener('click',()=>{const i=parseInt(b.dataset.index);if(filteredData[i]._savedConfig)showSeatMapViewer(i);}));
  document.querySelectorAll('.table-btn.delete').forEach(b=>b.addEventListener('click',()=>{showDeleteModal(filteredData[parseInt(b.dataset.index)]);}));
  document.querySelectorAll('.row-13-checkbox').forEach(cb=>cb.addEventListener('change',function(){
    const i=parseInt(this.dataset.index); filteredData[i].row13Available=this.checked;
    const mi=initialSeatConfigData.findIndex(x=>x.id===filteredData[i].id);
    if(mi>-1) initialSeatConfigData[mi].row13Available=this.checked;
    saveRowOverride(filteredData[i].id,{aircraftCode:filteredData[i].aircraftCode,row13Available:this.checked,status:filteredData[i].status||'',jumpSeats:filteredData[i].jumpSeats||''});
  }));
}

function updatePaginationInfo(){
  const total=filteredData.length,pages=Math.ceil(total/rowsPerPage),s=total?(currentPage-1)*rowsPerPage+1:0,e=Math.min(currentPage*rowsPerPage,total);
  document.getElementById('pageInfo').innerText=total?`Showing ${s} to ${e} of ${total} entries`:'No results';
  const nd=document.getElementById('pageNumbers'); nd.innerHTML='';
  for(let i=1;i<=pages;i++){const sp=document.createElement('span');sp.className=`page-number ${i===currentPage?'active':''}`;sp.innerText=i;sp.addEventListener('click',()=>{currentPage=i;renderTable();});nd.appendChild(sp);}
}
function performSearch(){
  const t=document.getElementById('globalSearchInput').value.toLowerCase().trim();
  filteredData=t?initialSeatConfigData.filter(x=>x.aircraftType.toLowerCase().includes(t)||x.seatMap.toLowerCase().includes(t)||x.aircraftCode.toLowerCase().includes(t)):[...initialSeatConfigData];
  currentPage=1;renderTable();
}
function showDeleteModal(ac){
  aircraftToDelete=ac;
  document.getElementById('aircraftToDeleteInfo').innerHTML=
    `<div style="display:flex;align-items:center;gap:12px;">`+
      `<div style="width:40px;height:40px;border-radius:10px;background:linear-gradient(135deg,#1558F6,#7C3AED);display:flex;align-items:center;justify-content:center;flex-shrink:0;">`+
        `<i class="fa-solid fa-plane" style="color:white;font-size:16px;"></i></div>`+
      `<div>`+
        `<div style="font-size:15px;font-weight:700;color:#be123c;">${ac.aircraftType}</div>`+
        `<div style="font-size:12.5px;color:#64748b;margin-top:2px;">${ac.seatMap} &nbsp;·&nbsp; <code style="font-size:12px;background:#f1f5f9;padding:1px 6px;border-radius:4px;">${ac.aircraftCode}</code></div>`+
      `</div>`+
    `</div>`;
  document.getElementById('deleteModal').style.display='flex';
}
function showEditAircraftModal(ac,i){aircraftToEdit={ac,idx:i};document.getElementById('aircraftNameInput').value=ac.aircraftType;document.getElementById('editAircraftModal').style.display='flex';}
function showEditSeatMapModal(ac,i){seatMapToEdit={ac,idx:i};document.getElementById('seatMapNameInput').value=ac.seatMap;document.getElementById('editSeatMapModal').style.display='flex';}

// ───── Activity Log (al-* timeline design) ─────
let alActiveFilter='all';
let alSearchQuery='';
function alGetCategory(action){
  const a=(action||'').toLowerCase();
  if(a.includes('added')||a.includes('add')) return 'added';
  if(a.includes('edit')||a.includes('modif')||a.includes('updat')||a.includes('renam')) return 'edited';
  if(a.includes('delet')||a.includes('remov')) return 'deleted';
  if(a.includes('export')) return 'export';
  return 'added';
}
const alIcons  = { added:'fa-plus-circle', edited:'fa-pen', deleted:'fa-trash', export:'fa-download' };
const alLabels = { added:'ADDED', edited:'EDITED', deleted:'DELETED', export:'EXPORT' };

function renderAlTimeline(){
  const timeline=document.getElementById('alTimeline');
  const countText=document.getElementById('alCountText');
  if(!timeline) return;
  const filtered=activityLogs.filter(log=>{
    const cat=alGetCategory(log.action);
    const matchFilter=alActiveFilter==='all'||cat===alActiveFilter;
    const q=alSearchQuery.toLowerCase();
    const matchSearch=!q || (log.action||'').toLowerCase().includes(q)
      || (log.details||'').toLowerCase().includes(q)
      || (log.user||'').toLowerCase().includes(q)
      || (log.time||'').toLowerCase().includes(q);
    return matchFilter && matchSearch;
  });
  if(countText) countText.textContent=`${filtered.length} entr${filtered.length===1?'y':'ies'}`;
  if(filtered.length===0){
    timeline.innerHTML=`<div class="al-empty"><i class="fas fa-inbox"></i><p>No log entries found</p></div>`;
    return;
  }
  timeline.innerHTML=filtered.map((log,i)=>{
    const cat=alGetCategory(log.action);
    const icon=alIcons[cat]||'fa-circle';
    const label=alLabels[cat]||cat.toUpperCase();
    return `
      <div class="al-entry" style="animation-delay:${i*0.04}s">
        <div class="al-entry-icon ${cat}"><i class="fas ${icon}"></i></div>
        <div class="al-entry-body">
          <div class="al-entry-top">
            <span class="al-badge ${cat}">${label}</span>
            <span style="font-size:13px;font-weight:600;color:#1e293b;">${log.action}</span>
          </div>
          <div class="al-entry-detail">${log.details}</div>
          <div class="al-entry-meta">
            <span class="al-meta-item"><i class="fas fa-user"></i>${log.user}</span>
            <span class="al-meta-item"><i class="fas fa-clock"></i>${log.time}</span>
          </div>
        </div>
      </div>`;
  }).join('');
}

function updateAlStats(){
  const counts={ added:0, edited:0, deleted:0, export:0 };
  activityLogs.forEach(l=>{ const c=alGetCategory(l.action); if(counts[c]!==undefined) counts[c]++; });
  document.getElementById('alStatAdded').textContent=counts.added;
  document.getElementById('alStatEdited').textContent=counts.edited;
  document.getElementById('alStatDeleted').textContent=counts.deleted;
  document.getElementById('alStatExport').textContent=counts.export;
}

function renderActivityLogs(){ updateAlStats(); renderAlTimeline(); }

function showActivityLogs(){
  alActiveFilter='all';
  alSearchQuery='';
  document.querySelectorAll('.al-filter-tab').forEach(b=>{
    b.className='al-filter-tab';
    if(b.dataset.filter==='all') b.classList.add('f-all');
  });
  const si=document.getElementById('alSearchInput');
  if(si){ si.value=''; si.oninput=()=>{ alSearchQuery=si.value; renderAlTimeline(); }; }
  document.querySelectorAll('.al-filter-tab').forEach(btn=>{
    btn.onclick=()=>{
      alActiveFilter=btn.dataset.filter;
      document.querySelectorAll('.al-filter-tab').forEach(b=>b.className='al-filter-tab');
      const cls=alActiveFilter==='all'?'f-all'
        :alActiveFilter==='added'?'f-added'
        :alActiveFilter==='edited'?'f-edited'
        :alActiveFilter==='deleted'?'f-deleted':'f-export';
      btn.classList.add(cls);
      renderAlTimeline();
    };
  });
  const expBtn=document.getElementById('alExportBtn');
  if(expBtn) expBtn.onclick=()=>{
    let csv='Time,Action,Details,User\n';
    activityLogs.forEach(l=>{ csv+=`"${l.time}","${(l.action||'').replace(/"/g,'""')}","${(l.details||'').replace(/<br\s*\/?>/gi,' ').replace(/"/g,'""')}","${l.user}"\n`; });
    const a=document.createElement('a');
    a.href='data:text/csv;charset=utf-8,'+encodeURIComponent(csv);
    a.download=`ActivityLog_${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
  };
  renderActivityLogs();
  document.getElementById('activityLogsModal').style.display='flex';
}

// Back-compat alias for existing callers
function refreshActivityLogsUI(){ renderActivityLogs(); }

// ─────────────────────────────────────────────────────────
//  VIEW CONTROL
// ─────────────────────────────────────────────────────────
window._editingRowIndex=null;
window._editingItemId=null;

function showTableView(){
  document.getElementById('tableView').style.display='';
  document.getElementById('ac-config-panel').style.display='none';
  document.getElementById('seat-map-viewer').style.display='none';
  document.querySelector('.page-header').style.display='';
  window._editingRowIndex=null; window._editingItemId=null; if(typeof closeRulesPanel==='function') closeRulesPanel();
}

function showConfigPanel(rowIndex){
  window._editingRowIndex=rowIndex;
  const item=filteredData[rowIndex];
  window._editingItemId=item?item.id:null;
  document.getElementById('tableView').style.display='none';
  document.getElementById('ac-config-panel').style.display='';
  document.getElementById('seat-map-viewer').style.display='none';
  document.querySelector('.page-header').style.display='none';
  if(item){
    const atD=document.getElementById('aircraft-type-display'),atH=document.getElementById('aircraft-type');
    if(atD) atD.textContent=item.aircraftType||'—';
    if(atH) atH.value=item.aircraftType||'';
    const re=document.getElementById('reg-no'); if(re) re.value=item.aircraftCode||'';
    const se=document.getElementById('aircraft-status'); if(se) se.value=item.status||'';
    const je=document.getElementById('jump-seats'); if(je) je.value=item.jumpSeats||'';
  }
  // Load THIS aircraft's config from localStorage, or start empty
  const saved=item?loadConfigForId(item.id):null;
  if(saved&&saved.deck1){
    state.decks[1]=JSON.parse(JSON.stringify(saved.deck1));
    state.decks[2]=saved.deck2?JSON.parse(JSON.stringify(saved.deck2)):emptyDeck();
  } else {
    state.decks[1]=emptyDeck(); state.decks[2]=emptyDeck();
  }
  state.activeDeck=1; state.selectedSeats.clear(); state.exitMode=false; histReset(); if(typeof resetRules==='function') resetRules();
  document.getElementById('deck2-btn-wrap').style.display='none';
  document.getElementById('add-deck2-btn').style.display='';
  document.querySelectorAll('.deck-btn').forEach(b=>b.classList.toggle('active',parseInt(b.dataset.deck)===1));
  if(typeof render==='function') render();
}

function showSeatMapViewer(rowIndex){
  const item=filteredData[rowIndex];
  document.getElementById('tableView').style.display='none';
  document.getElementById('ac-config-panel').style.display='none';
  document.getElementById('seat-map-viewer').style.display='';
  document.querySelector('.page-header').style.display='none';
  const renderArea=document.getElementById('seat-map-render-area');
  if(item&&item._savedConfig){
    const saved=item._savedConfig, det=saved.details||{};
    window._currentSeatMapItem=item;
    const statusColor=det.status==='Active'?'#22c55e':'#94a3b8';
    if(typeof state!=='undefined'){
      state.decks[1]=JSON.parse(JSON.stringify(saved.deck1));
      state.decks[2]=saved.deck2?JSON.parse(JSON.stringify(saved.deck2)):emptyDeck();
      state.activeDeck=1; state.selectedSeats.clear();
    }
    renderArea.innerHTML=
      `<div style="background:linear-gradient(135deg,#00275e 0%,#1558F6 55%,#7C3AED 100%);border-radius:12px 12px 0 0;">`+
        `<div style="display:flex;align-items:center;justify-content:space-between;padding:14px 20px;">`+
          `<div style="display:flex;align-items:center;gap:10px;">`+
            `<div style="width:34px;height:34px;background:rgba(255,255,255,0.18);border:1px solid rgba(255,255,255,0.28);border-radius:8px;display:flex;align-items:center;justify-content:center;"><i class="fa-solid fa-map" style="color:white;font-size:15px;"></i></div>`+
            `<div><div style="font-size:10px;color:rgba(255,255,255,0.65);font-weight:600;text-transform:uppercase;letter-spacing:0.07em;margin-bottom:2px;">Seat Map — Read Only</div><div style="font-size:15px;font-weight:700;color:white;">${item.aircraftType} — ${item.seatMap}</div></div>`+
          `</div>`+
          `<div style="display:flex;align-items:center;gap:10px;">`+
            `<div style="display:flex;gap:8px;">`+
              `<div style="text-align:center;background:rgba(255,255,255,0.15);border:1px solid rgba(255,255,255,0.2);border-radius:10px;padding:7px 16px;min-width:90px;"><div style="font-size:9px;font-weight:600;color:rgba(255,255,255,0.75);text-transform:uppercase;letter-spacing:0.1em;margin-bottom:4px;">TOTAL SEATS</div><div style="font-size:22px;font-weight:800;color:#A5F3FC;line-height:1;">${saved.totalSeats||0}</div></div>`+
              `<div style="text-align:center;background:rgba(255,255,255,0.15);border:1px solid rgba(255,255,255,0.2);border-radius:10px;padding:7px 16px;min-width:90px;"><div style="font-size:9px;font-weight:600;color:rgba(255,255,255,0.75);text-transform:uppercase;letter-spacing:0.1em;margin-bottom:4px;">AVAILABLE SEATS</div><div style="font-size:22px;font-weight:800;color:#6EE7B7;line-height:1;">${saved.availableSeats||0}</div></div>`+
            `</div>`+
            `<button onclick="showTableView()" title="Close" style="width:32px;height:32px;border-radius:50%;border:1.5px solid rgba(255,255,255,0.35);background:rgba(255,255,255,0.12);color:white;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;" onmouseover="this.style.background='rgba(255,255,255,0.28)'" onmouseout="this.style.background='rgba(255,255,255,0.12)'">`+
              `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>`+
          `</div>`+
        `</div>`+
        `<div style="display:grid;grid-template-columns:1fr 1fr 0.8fr 1.7fr;padding:0 20px 16px;gap:16px;">`+
          `<div><div style="font-size:10px;color:rgba(255,255,255,0.65);font-weight:600;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:4px;">Aircraft Type</div><div style="font-size:13px;font-weight:700;color:white;">${det.aircraftType||item.aircraftType}</div></div>`+
          `<div><div style="font-size:10px;color:rgba(255,255,255,0.65);font-weight:600;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:4px;">Registration No.</div><div style="font-size:13px;font-weight:700;color:white;">${det.registrationNo||item.aircraftCode}</div></div>`+
          `<div><div style="font-size:10px;color:rgba(255,255,255,0.65);font-weight:600;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:4px;">Status</div><div style="display:flex;align-items:center;gap:6px;"><span style="width:7px;height:7px;border-radius:50%;background:${statusColor};display:inline-block;"></span><span style="font-size:13px;font-weight:700;color:white;">${det.status||'N/A'}</span></div></div>`+
          `<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">`+
            `<div><div style="font-size:10px;color:rgba(255,255,255,0.65);font-weight:600;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:4px;">Jump Seats</div><div style="font-size:13px;font-weight:700;color:white;">${det.jumpSeats||'—'}</div></div>`+
            `<button onclick="exportSeatMapData()" title="Export this seat map" style="display:flex;align-items:center;gap:6px;background:rgba(255,255,255,0.15);border:1px solid rgba(255,255,255,0.3);color:white;font-size:11.5px;font-weight:700;padding:7px 14px;border-radius:8px;cursor:pointer;white-space:nowrap;flex-shrink:0;transition:background 0.15s;" onmouseover="this.style.background='rgba(255,255,255,0.28)'" onmouseout="this.style.background='rgba(255,255,255,0.15)'"><i class="fa-solid fa-file-export" style="font-size:11px;"></i> Export Seat Map</button>`+
          `</div>`+
        `</div>`+
      `</div>`+
      `<div id="seatmap-view-canvas" style="background:white;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 12px 12px;overflow:auto;"></div>`;
    if(typeof render==='function'){
      const acPanel=document.getElementById('ac-config-panel');
      acPanel.style.cssText='position:fixed;left:-9999px;top:-9999px;width:900px;opacity:0;pointer-events:none;';
      render();
      setTimeout(()=>{
        const cp=acPanel.querySelector('.config-panel'),ca=document.getElementById('seatmap-view-canvas');
        if(cp&&ca){
          const cl=cp.cloneNode(true);
          const ts=cl.querySelector('.tools-sidebar');if(ts)ts.style.display='none';
          const fa=cl.querySelector('.footer-actions');if(fa)fa.remove();
          cl.style.cssText='pointer-events:none;user-select:none;border:none;box-shadow:none;border-radius:0 0 12px 12px;margin-top:0;';
          ca.appendChild(cl);
        }
        acPanel.style.cssText='display:none;';
      },120);
    }
  } else {
    renderArea.innerHTML=`<div style="text-align:center;padding:80px 20px;background:white;border-radius:12px;border:1px solid #e2e8f0;"><i class="fa-solid fa-map" style="font-size:52px;margin-bottom:20px;display:block;color:#cbd5e1;"></i><p style="font-size:17px;font-weight:700;color:#64748b;margin-bottom:8px;">No Seat Configuration Saved</p><p style="font-size:13px;color:#94a3b8;">Use the <b>Configuration</b> button to set up and save this aircraft's seat map first.</p></div>`;
  }
}

// ═════════════════════════════════════════════════════
//  EXPORT SEAT MAP (CSV — opens directly in Excel)
// ═════════════════════════════════════════════════════
function exportSeatMapData() {
  const item = window._currentSeatMapItem;
  if (!item || !item._savedConfig) { alert('No saved seat map found to export.'); return; }
  const saved = item._savedConfig, det = saved.details || {};
  const esc = v => '"' + String(v==null?'':v).replace(/"/g,'""') + '"';
  const slug = v => String(v||'').trim().replace(/[^a-z0-9]+/gi,'_').replace(/^_+|_+$/g,'') || 'na';

  const rows = [];
  rows.push(['Seat Map Export']);
  rows.push(['Aircraft Type', det.aircraftType || item.aircraftType || '']);
  rows.push(['Registration No.', det.registrationNo || item.aircraftCode || '']);
  rows.push(['Status', det.status || '']);
  rows.push(['Jump Seats', det.jumpSeats || '']);
  rows.push(['Total Seats', saved.totalSeats || 0]);
  rows.push(['Available Seats', saved.availableSeats || 0]);
  rows.push([]);
  rows.push(['Deck','Cabin','Row','Seat','Zone','Seat Status','Position','Characteristics (IATA)']);

  [1,2].forEach(deckNum => {
    const d = saved['deck'+deckNum];
    if (!d || !d.cabins || !d.cabins.length) return;
    d.cabins.forEach(cabin => {
      const labels = getLabels(cabin);
      for (let r = cabin.startRow; r <= cabin.endRow; r++) {
        const rowLabel = getRowLabel(cabin, r - cabin.startRow);
        labels.forEach(col => {
          const seatId = r + '-' + col;
          const eq = (d.seatConfig || {})[seatId];
          let statusLabel = 'Available';
          if (eq === 'block') statusLabel = 'Blocked';
          else if (eq === 'removed') statusLabel = 'Removed';
          else if (eq === 'lav' || eq === 'lav-occupied') statusLabel = 'Lavatory';
          else if (eq === 'baby-cot') statusLabel = 'Baby Cot';
          else if (eq === 'vip') statusLabel = 'VIP';
          else if (eq === 'whchr') statusLabel = 'Wheelchair';
          else if (eq === 'legroom') statusLabel = 'Extra Legroom';
          else if (eq === 'no-recline') statusLabel = 'No Recline';
          const zone = (d.zones || []).find(z => z.seatIds && z.seatIds.includes(seatId));
          const info = seatCharacteristics(d, cabin, r, col);
          rows.push([deckNum, cabin.label || '', rowLabel, col, zone ? zone.name : '', statusLabel, info.position, seatCodes(info).join(' ')]);
        });
      }
    });
  });

  const csv = rows.map(r => r.map(esc).join(',')).join('\r\n');
  const filename = 'seat_map_' + slug(det.aircraftType||item.aircraftType) + '_' + slug(det.registrationNo||item.aircraftCode) + '.csv';

  const a = document.createElement('a');
  a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();

  if (typeof activityLogs !== 'undefined') {
    const now = new Date();
    const ts = now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0')+
               ' '+String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0')+':'+String(now.getSeconds()).padStart(2,'0');
    activityLogs.unshift({time:ts, action:'Seat Map Exported', details:`Exported seat map for ${det.aircraftType||item.aircraftType} (${det.registrationNo||item.aircraftCode||'—'})`, user:'Admin User'});
  }
}

        document.addEventListener('DOMContentLoaded',()=>{
          renderTable(); refreshActivityLogsUI();
          document.getElementById('sidebarToggle').addEventListener('click',(e)=>{ e.preventDefault(); document.getElementById('sidebar').classList.toggle('collapsed'); const ic=e.currentTarget.querySelector('i'); if(document.getElementById('sidebar').classList.contains('collapsed')){ic.classList.remove('fa-chevron-left');ic.classList.add('fa-chevron-right');}else{ic.classList.remove('fa-chevron-right');ic.classList.add('fa-chevron-left');} });
          const anT=document.getElementById('ancillaryTrigger'),anB=document.getElementById('expandIconBtn'),anI=document.getElementById('ancillarySubmenuItems');
          if(anT&&anB&&anI){anB.addEventListener('click',(e)=>{e.preventDefault();e.stopPropagation();const ex=anT.getAttribute('aria-expanded')==='true';anT.setAttribute('aria-expanded',!ex);anI.classList.toggle('expanded',!ex);});}
          document.getElementById('globalSearchInput').addEventListener('input',performSearch);
          document.getElementById('addSeatMapBtn').addEventListener('click',()=>{
            // Reset form
            document.getElementById('newAircraftType').value='';
            document.getElementById('newSeatMapName').value='';
            document.getElementById('newAircraftCode').value='';
            document.getElementById('newRow13Available').checked=true;
            ['newAircraftTypeErr','newSeatMapNameErr','newAircraftCodeErr'].forEach(id=>document.getElementById(id).style.display='none');
            document.getElementById('addSeatMapModal').style.display='flex';
          });
          document.getElementById('closeAddSeatMapModal').onclick=()=>document.getElementById('addSeatMapModal').style.display='none';
          document.getElementById('cancelAddSeatMapBtn').onclick=()=>document.getElementById('addSeatMapModal').style.display='none';
          document.getElementById('confirmAddSeatMapBtn').onclick=()=>{
            let valid=true;
            const acType=document.getElementById('newAircraftType').value;
            const smName=document.getElementById('newSeatMapName').value.trim();
            const acCode=document.getElementById('newAircraftCode').value.trim().toUpperCase();
            const r13=document.getElementById('newRow13Available').checked;
            if(!acType){document.getElementById('newAircraftTypeErr').style.display='block';valid=false;}else{document.getElementById('newAircraftTypeErr').style.display='none';}
            if(!smName){document.getElementById('newSeatMapNameErr').style.display='block';valid=false;}else{document.getElementById('newSeatMapNameErr').style.display='none';}
            if(!acCode){document.getElementById('newAircraftCodeErr').style.display='block';valid=false;}else{document.getElementById('newAircraftCodeErr').style.display='none';}
            if(!valid) return;
            // Generate new unique id
            const newId=Date.now();
            const newItem={aircraftType:acType,seatMap:smName,aircraftCode:acCode,row13Available:r13,id:newId,status:'',jumpSeats:'',_savedConfig:null};
            initialSeatConfigData.push(newItem);
            filteredData=[...initialSeatConfigData];
            // Persist as row override
            saveRowOverride(newId,{aircraftCode:acCode,row13Available:r13,status:'',jumpSeats:''});
            // Log activity
            const now=new Date();
            const ts=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0')+' '+String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0')+':'+String(now.getSeconds()).padStart(2,'0');
            activityLogs.unshift({time:ts,action:'Seat Map Added',details:`Added new seat map "${smName}" for ${acType} (${acCode})`,user:'Admin User'});
            currentPage=Math.ceil(initialSeatConfigData.length/rowsPerPage);
            renderTable();
            document.getElementById('addSeatMapModal').style.display='none';
          };
          // Dismiss modals on backdrop click
          ['addSeatMapModal','deleteModal','editAircraftModal','editSeatMapModal','activityLogsModal'].forEach(id=>{
            document.getElementById(id).addEventListener('click',function(e){if(e.target===this)this.style.display='none';});
          });
          document.getElementById('activityLogsBtn').addEventListener('click',showActivityLogs);
          
          document.getElementById('closeActivityModal').onclick=()=>document.getElementById('activityLogsModal').style.display='none';
          document.getElementById('closeDeleteModal').onclick=()=>document.getElementById('deleteModal').style.display='none';
          document.getElementById('cancelDeleteBtn').onclick=()=>document.getElementById('deleteModal').style.display='none';
          document.getElementById('confirmDeleteBtn').onclick=()=>{ if(aircraftToDelete){ deleteConfigForId(aircraftToDelete.id); const iF=filteredData.findIndex(x=>x.id===aircraftToDelete.id); if(iF>-1)filteredData[iF]._savedConfig=null; const iM=initialSeatConfigData.findIndex(x=>x.id===aircraftToDelete.id); if(iM>-1)initialSeatConfigData[iM]._savedConfig=null; renderTable(); document.getElementById('deleteModal').style.display='none'; aircraftToDelete=null; } };
          document.getElementById('closeEditAircraftModal').onclick=()=>document.getElementById('editAircraftModal').style.display='none';
          document.getElementById('cancelEditAircraftBtn').onclick=()=>document.getElementById('editAircraftModal').style.display='none';
          document.getElementById('saveAircraftNameBtn').onclick=()=>{ if(aircraftToEdit){const n=document.getElementById('aircraftNameInput').value.trim();if(n){aircraftToEdit.ac.aircraftType=n;const m=initialSeatConfigData.findIndex(x=>x.id===aircraftToEdit.ac.id);if(m>-1)initialSeatConfigData[m].aircraftType=n;renderTable();document.getElementById('editAircraftModal').style.display='none';aircraftToEdit=null;}} };
          document.getElementById('closeEditSeatMapModal').onclick=()=>document.getElementById('editSeatMapModal').style.display='none';
          document.getElementById('cancelEditSeatMapBtn').onclick=()=>document.getElementById('editSeatMapModal').style.display='none';
          document.getElementById('saveSeatMapNameBtn').onclick=()=>{ if(seatMapToEdit){const n=document.getElementById('seatMapNameInput').value.trim();if(n){seatMapToEdit.ac.seatMap=n;const m=initialSeatConfigData.findIndex(x=>x.id===seatMapToEdit.ac.id);if(m>-1)initialSeatConfigData[m].seatMap=n;renderTable();document.getElementById('editSeatMapModal').style.display='none';seatMapToEdit=null;}} };
          document.getElementById('firstPage').addEventListener('click',()=>{if(currentPage>1){currentPage=1;renderTable();}});
          document.getElementById('prevPage').addEventListener('click',()=>{if(currentPage>1){currentPage--;renderTable();}});
          document.getElementById('nextPage').addEventListener('click',()=>{const mx=Math.ceil(filteredData.length/rowsPerPage);if(currentPage<mx){currentPage++;renderTable();}});
          document.getElementById('lastPage').addEventListener('click',()=>{const mx=Math.ceil(filteredData.length/rowsPerPage);if(currentPage<mx){currentPage=mx;renderTable();}});
          document.getElementById('pageInput').addEventListener('change',function(){let pg=parseInt(this.value);const mx=Math.ceil(filteredData.length/rowsPerPage);if(isNaN(pg))pg=1;else if(pg<1)pg=1;else if(pg>mx)pg=mx;currentPage=pg;renderTable();});
          document.getElementById('adminButton').addEventListener('click',()=>{window.location.href='../PSS Admin Module/homepage.html';});
        });
;

// ═════════════════════════════════════════════════════
//  STATE
// ═════════════════════════════════════════════════════
const ZONE_COLORS = [
  {label:'Red',value:'#EF4444'},{label:'Orange',value:'#F97316'},
  {label:'Amber',value:'#F59E0B'},{label:'Green',value:'#22C55E'},
  {label:'Teal',value:'#14B8A6'},{label:'Blue',value:'#3B82F6'},
  {label:'Violet',value:'#8B5CF6'},{label:'Pink',value:'#EC4899'}
];

const TOOLS = [
  {
    // SEAT — front-view airline seat: backrest + cushion + side armrests + legs
    id:'seat', label:'Seat', fa:'fa-chair',
    svg:`<g stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="M5 11V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v5"/>
      <path d="M4 11h16v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/>
      <path d="M4 13.5H2.3M21.7 13.5H20"/>
      <path d="M7 17v3M17 17v3"/>
    </g>`
  },
  {
    // VIP — crown: premium / priority seat marker
    id:'vip', label:'VIP', fa:'fa-crown',
    svg:`<g stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="M3 7l3.5 3.5L12 4l5.5 6.5L21 7l-1.8 11H4.8L3 7z"/>
      <line x1="4.8" y1="18" x2="19.2" y2="18"/>
      <circle cx="3" cy="7" r="1.1" fill="currentColor" stroke="none"/>
      <circle cx="12" cy="4" r="1.1" fill="currentColor" stroke="none"/>
      <circle cx="21" cy="7" r="1.1" fill="currentColor" stroke="none"/>
    </g>`
  },
  {
    // LAV — toilet: raised lid + bowl + pedestal with spread feet (clear WC icon)
    id:'lav', label:'Lavatory', fa:'fa-toilet',
    svg:`<g stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="M8.5 3a1.5 1.5 0 0 1 3 0v6"/>
      <path d="M5 9h12v1.5a6 6 0 0 1-4.5 5.8V19h2.7v3H7.8v-3h2.7v-2.7A6 6 0 0 1 5 10.5V9z"/>
    </g>`
  },
  {
    // BABY COT — cradle: domed hood + basket + curved rocker
    id:'baby-cot', label:'Baby Cot', fa:'fa-baby',
    svg:`<g stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="M12 3a8 8 0 0 0-8 8h16a8 8 0 0 0-8-8z"/>
      <line x1="12" y1="3" x2="12" y2="11"/>
      <path d="M3 11h18v2a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4v-2z"/>
      <path d="M4 20c3.5-2 12.5-2 16 0"/>
    </g>`
  },
  {
    // WHCHR — wheelchair: head + torso + large wheel + small caster + footrest
    id:'whchr', label:'Wheelchair', fa:'fa-wheelchair',
    svg:`<g stroke-linecap="round" stroke-linejoin="round" fill="none">
      <circle cx="12" cy="3.5" r="2" fill="currentColor" stroke="none"/>
      <path d="M12 5.5 L10 10.5 L15 10.5"/>
      <line x1="12" y1="7.5" x2="17" y2="5.5"/>
      <path d="M10 10.5 L10 15.5 L16.5 15.5"/>
      <line x1="10" y1="10.5" x2="10" y2="16.5"/>
      <circle cx="11" cy="19" r="4"/>
      <line x1="11" y1="15" x2="11" y2="23"/>
      <line x1="7"  y1="19" x2="15" y2="19"/>
      <circle cx="18.5" cy="20.5" r="1.8"/>
      <line x1="16.5" y1="15.5" x2="18.5" y2="18.5"/>
    </g>`
  },
  {
    // BLOCK — padlock: arc shackle + rectangular body + keyhole detail
    id:'block', label:'Block', fa:'fa-lock',
    svg:`<g stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="M8 11 V7 A4 4 0 0 1 16 7 V11"/>
      <rect x="4" y="11" width="16" height="11" rx="2.5"/>
      <circle cx="12" cy="16.5" r="2"/>
      <line x1="12" y1="18.5" x2="12" y2="21"/>
    </g>`
  },
  {
    // DELETE — trash bin with lift-off lid and three vertical slots
    id:'delete', label:'Delete', fa:'fa-trash-can',
    svg:`<g stroke-linecap="round" stroke-linejoin="round" fill="none">
      <line x1="3" y1="6" x2="21" y2="6"/>
      <path d="M8 6 V4 A1 1 0 0 1 9 3 H15 A1 1 0 0 1 16 4 V6"/>
      <path d="M5 6 L6 21 A1 1 0 0 0 7 22 H17 A1 1 0 0 0 18 21 L19 6"/>
      <line x1="9"  y1="10" x2="9"  y2="18"/>
      <line x1="12" y1="10" x2="12" y2="18"/>
      <line x1="15" y1="10" x2="15" y2="18"/>
    </g>`
  }
];

// Extra seat attributes used by international seat-map standards
TOOLS.splice(5, 0,
  {
    // LEGROOM — extra legroom seat (IATA "L")
    id:'legroom', label:'Legroom', fa:'fa-up-down',
    svg:`<g stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M12 3v18"/><path d="M8 7l4-4 4 4"/><path d="M8 17l4 4 4-4"/></g>`
  },
  {
    // NO RECLINE — restricted recline seat (IATA "1")
    id:'no-recline', label:'No Recline', fa:'fa-ban',
    svg:`<g stroke-linecap="round" stroke-linejoin="round" fill="none"><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/></g>`
  }
);

let state = {
  activeDeck: 1,
  deck2Visible: false,
  activeTab: 'cabin',
  exitMode: false,
  draggingTool: null,
  selectedSeats: new Set(),
  pendingCabinInsertIndex: null,
  pendingRenameType: null, // 'col' | 'row' | 'zone'
  pendingRenameData: null,
  editingCabinId: null,
  decks: {
    1: { cabins: [], seatConfig: {}, zones: [], emergencyExits: [], lavSections: [], exitSections: [], reversedSeats: [], wings: null },
    2: { cabins: [], seatConfig: {}, zones: [], emergencyExits: [], lavSections: [], exitSections: [], reversedSeats: [], wings: null }
  },
  drafts: [],
  zoneSelectedColor: ZONE_COLORS[5].value
};

function deck() { return state.decks[state.activeDeck]; }

// ═════════════════════════════════════════════════════
//  UTILS
// ═════════════════════════════════════════════════════
function uid() { return Math.random().toString(36).slice(2,9); }

function getLabels(cabin) {
  const groups = cabin.seatFormat.split('-').map(Number);
  const totalCols = groups.reduce((a,b)=>a+b,0);
  if (cabin.customLabels && cabin.customLabels.length === totalCols) return cabin.customLabels;
  return Array.from({length:totalCols},(_,i)=>String.fromCharCode(65+i));
}

function getRowLabel(cabin, rowIndex) {
  if (cabin.customRowLabels && cabin.customRowLabels[rowIndex]) return cabin.customRowLabels[rowIndex];
  return String(cabin.startRow + rowIndex).padStart(2,'0');
}

function recalcRows(cabins, seatConfig) {
  let nextRow = 1;
  const newCabins = [];
  const newSeatConfig = {};
  const rowMap = new Map();
  for (const cabin of cabins) {
    const rowCount = Math.max(1, cabin.endRow - cabin.startRow + 1);
    const oldStart = cabin.startRow;
    const newStart = nextRow;
    const newEnd = nextRow + rowCount - 1;
    newCabins.push({...cabin, startRow: newStart, endRow: newEnd});
    const labels = getLabels(cabin);
    for (let r = 0; r < rowCount; r++) {
      const oldRow = oldStart + r;
      const newRow = newStart + r;
      rowMap.set(oldRow, newRow);
      labels.forEach(col => {
        const ok = `${oldRow}-${col}`, nk = `${newRow}-${col}`;
        if (seatConfig[ok]) newSeatConfig[nk] = seatConfig[ok];
      });
    }
    nextRow = newEnd + 1;
  }
  return {cabins: newCabins, seatConfig: newSeatConfig, rowMap};
}

function remapAux(rowMap, zones, exits, reversed) {
  const remap = sid => {
    const dash = sid.indexOf('-');
    if (dash === -1) return null;
    const r = parseInt(sid.slice(0, dash)), c = sid.slice(dash+1);
    const nr = rowMap.get(r);
    return nr == null ? null : `${nr}-${c}`;
  };
  return {
    zones: zones.map(z=>({...z, seatIds: z.seatIds.map(remap).filter(Boolean)})).filter(z=>z.seatIds.length>0),
    emergencyExits: exits.map(e=>{const nr=rowMap.get(e.row);return nr==null?null:{...e,row:nr};}).filter(Boolean),
    reversedSeats: reversed.map(remap).filter(Boolean)
  };
}

function deleteLavGroup(config, row, col, labels) {
  const ci = labels.indexOf(col);
  let pi = ci;
  if (config[`${row}-${col}`] === 'lav-occupied') {
    for (let i=ci+1;i<labels.length;i++) {
      if (config[`${row}-${labels[i]}`]==='lav') {pi=i;break;}
    }
  }
  delete config[`${row}-${labels[pi]}`];
  for (let i=pi-1;i>=0;i--) {
    if (config[`${row}-${labels[i]}`]==='lav-occupied') delete config[`${row}-${labels[i]}`];
    else break;
  }
}

// ═════════════════════════════════════════════════════
//  SEAT CHARACTERISTICS (IATA-style) — window / aisle / middle, bulkhead, exit row, equipment
// ═════════════════════════════════════════════════════
const EQUIP_LABELS = { 'vip':'VIP', 'baby-cot':'Baby Cot', 'whchr':'Wheelchair', 'legroom':'Extra Legroom', 'no-recline':'No Recline', 'block':'Blocked' };

function seatCharacteristics(d, cabin, row, col) {
  const groups = cabin.seatFormat.split('-').map(Number);
  const labels = getLabels(cabin);
  const ci = labels.indexOf(col);
  let position = 'Middle';
  if (ci === 0 || ci === labels.length - 1) position = 'Window';
  else {
    let start = 0;
    for (const gs of groups) {
      if (ci >= start && ci < start + gs) { if (ci === start || ci === start + gs - 1) position = 'Aisle'; break; }
      start += gs;
    }
  }
  const eq = (d.seatConfig || {})[`${row}-${col}`];
  return {
    position,
    isWindow: ci === 0 || ci === labels.length - 1,
    isAisle: isAisleSeat(groups, ci, labels.length),
    bulkhead: row === cabin.startRow,
    exitRow: (d.emergencyExits || []).some(e => e.row === row),
    equipment: eq && eq !== 'removed' && eq.indexOf('lav') !== 0 ? eq : null
  };
}

function seatInfoText(info) {
  const parts = [info.position];
  if (info.bulkhead) parts.push('Bulkhead');
  if (info.exitRow) parts.push('Exit Row');
  if (info.equipment) parts.push(EQUIP_LABELS[info.equipment] || info.equipment);
  return parts.join(' · ');
}

// IATA seat-characteristic style codes: W window, A aisle, 9 centre, K bulkhead, E exit row, L legroom, B bassinet, H handicapped, 1 restricted recline
function seatCodes(info) {
  const codes = [info.position === 'Window' ? 'W' : info.position === 'Aisle' ? 'A' : '9'];
  if (info.bulkhead) codes.push('K');
  if (info.exitRow) codes.push('E');
  const map = { 'baby-cot':'B', 'whchr':'H', 'legroom':'L', 'no-recline':'1', 'vip':'VIP', 'block':'BLK' };
  if (info.equipment && map[info.equipment]) codes.push(map[info.equipment]);
  return codes;
}

function computeSummary() {
  const d = deck();
  const s = { Window:0, Aisle:0, Middle:0, extra:{} };
  d.cabins.forEach(cab => {
    getLabels(cab).forEach(col => {
      for (let r = cab.startRow; r <= cab.endRow; r++) {
        const eq = d.seatConfig[`${r}-${col}`];
        if (eq === 'removed' || (eq && eq.indexOf('lav') === 0)) continue;
        const info = seatCharacteristics(d, cab, r, col);
        s[info.position]++;
        if (info.equipment) s.extra[info.equipment] = (s.extra[info.equipment] || 0) + 1;
      }
    });
  });
  return s;
}

// Interactive legend: click one or more items to highlight matching seats on the map (others are dimmed)
const legendFilter = new Set();

function legendHighlight(d, cabin, row, col) {
  if (!legendFilter.size) return '';
  const id = `${row}-${col}`;
  const eq = d.seatConfig[id];
  const isLav = !!eq && eq.indexOf('lav') === 0;
  const hit =
    (legendFilter.has('standard') && !eq) ||
    (legendFilter.has('selected') && state.selectedSeats.has(id)) ||
    (legendFilter.has('removed') && eq === 'removed') ||
    (legendFilter.has('lav') && isLav) ||
    (legendFilter.has('exit') && !isLav && eq !== 'removed' && (d.emergencyExits || []).some(e => e.row === row)) ||
    (!!eq && eq !== 'removed' && !isLav && legendFilter.has(eq));
  return hit ? 'hit' : 'dim';
}

document.getElementById('seat-legend').addEventListener('click', e => {
  if (e.target.closest('[data-legend-clear]')) { legendFilter.clear(); render(); return; }
  const b = e.target.closest('[data-legend]');
  if (!b) return;
  const k = b.dataset.legend;
  legendFilter.has(k) ? legendFilter.delete(k) : legendFilter.add(k);
  render();
});

function renderLegend() {
  const el = document.getElementById('seat-legend');
  if (!el) return;
  const sw = id => { const p = TOOL_PALETTE[id], t = TOOLS.find(x => x.id === id);
    return `<span class="legend-swatch" style="background:${p[0]};border-color:${p[2]};color:${p[1]}"><i class="fa-solid ${t.fa}"></i></span>`; };
  const item = (key, swatch, label) => `<button type="button" class="legend-item${legendFilter.has(key) ? ' active' : ''}" data-legend="${key}" title="Click to highlight these seats on the map">${swatch}${label}</button>`;
  const items = [
    item('standard', '<span class="legend-swatch"></span>', 'Standard'),
    item('selected', '<span class="legend-swatch sel"></span>', 'Selected'),
    ...['vip','baby-cot','whchr','legroom','no-recline','block','lav'].map(id => item(id, sw(id), TOOLS.find(t => t.id === id).label)),
    item('removed', '<span class="legend-swatch gap"></span>', 'Removed'),
    item('exit', '<span class="legend-swatch exit"><i class="fa-solid fa-door-open"></i></span>', 'Emergency Exit')
  ].join('') + (legendFilter.size ? '<button type="button" class="legend-clear" data-legend-clear="1"><i class="fa-solid fa-xmark"></i> Clear highlight</button>' : '');
  el.innerHTML = `<div class="legend-items">${items}</div>`;
}

// ═════════════════════════════════════════════════════
//  UNDO / REDO  (snapshots of both decks, recorded after every render)
// ═════════════════════════════════════════════════════
const hist = { stack: [], idx: -1, lock: false };
function histSnapshot() { return JSON.stringify([state.decks[1], state.decks[2]]); }
function histReset() { hist.stack = []; hist.idx = -1; }
function histRecord() {
  if (hist.lock) return;
  const s = histSnapshot();
  if (hist.stack[hist.idx] === s) { updateUndoButtons(); return; }
  hist.stack = hist.stack.slice(0, hist.idx + 1);
  hist.stack.push(s);
  if (hist.stack.length > 60) hist.stack.shift();
  hist.idx = hist.stack.length - 1;
  updateUndoButtons();
}
function updateUndoButtons() {
  const u = document.getElementById('undo-btn'), r = document.getElementById('redo-btn');
  if (u) u.disabled = hist.idx <= 0;
  if (r) r.disabled = hist.idx >= hist.stack.length - 1;
}
function applyHistory() {
  const [a, b] = JSON.parse(hist.stack[hist.idx]);
  state.decks[1] = a; state.decks[2] = b;
  state.selectedSeats.clear(); updateSelectedBadge();
  hist.lock = true; render(); hist.lock = false;
  updateUndoButtons();
}
function undo() { if (hist.idx > 0) { hist.idx--; applyHistory(); } }
function redo() { if (hist.idx < hist.stack.length - 1) { hist.idx++; applyHistory(); } }

function selectAllSeats() {
  const d = deck();
  state.selectedSeats.clear();
  d.cabins.forEach(cab => getLabels(cab).forEach(col => {
    for (let r = cab.startRow; r <= cab.endRow; r++) {
      const eq = d.seatConfig[`${r}-${col}`];
      if (eq !== 'removed' && !(eq && eq.indexOf('lav') === 0)) state.selectedSeats.add(`${r}-${col}`);
    }
  }));
  updateSelectedBadge(); render();
}

// Keyboard shortcuts: Ctrl+Z undo, Ctrl+Y / Ctrl+Shift+Z redo, Ctrl+A select all seats, Esc clear selection
document.addEventListener('keydown', e => {
  const panel = document.getElementById('ac-config-panel'), viewer = document.getElementById('seat-map-viewer');
  if (!panel || panel.style.display === 'none' || panel.offsetParent === null) return;
  if (viewer && viewer.style.display !== 'none') return;
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (mod && k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
  else if (mod && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); redo(); }
  else if (mod && k === 'a') { e.preventDefault(); selectAllSeats(); }
  else if (k === 'escape' && state.selectedSeats.size) { state.selectedSeats.clear(); updateSelectedBadge(); render(); }
});

// ═════════════════════════════════════════════════════
//  RULES & RESTRICTIONS — highlight seats by characteristic (multi-select dropdown)
// ═════════════════════════════════════════════════════
function isAisleSeat(groups, ci, total) {
  let start = 0;
  for (const gs of groups) {
    if (ci >= start && ci < start + gs) return (ci === start && start > 0) || (ci === start + gs - 1 && start + gs < total);
    start += gs;
  }
  return false;
}

const RULE_GROUPS = [{
  name: 'Seat Characteristics',
  rules: [
    { code:'A',  label:'A - Aisle seat',                           color:'#4F5A47', test: i => !i.isWindow && i.isAisle },
    { code:'K',  label:'K - Bulkhead seat',                        color:'#F59E1B', test: i => i.bulkhead },
    { code:'9',  label:'9 - Center seat (not window, not aisle)',  color:'#DD4F25', test: i => !i.isWindow && !i.isAisle },
    { code:'E',  label:'E - Exit and emergency exit',              color:'#6E7058', test: i => i.exitRow },
    { code:'N',  label:'N - No smoking seat',                      color:'#B6B7B0', test: () => true },
    { code:'WA', label:'WA - Window and aisle together',           color:'#E8BF00', test: i => i.isWindow && i.isAisle },
    { code:'W',  label:'W - Window seat',                          color:'#474A50', test: i => i.isWindow && !i.isAisle }
  ]
}];
const ALL_RULES = RULE_GROUPS.flatMap(g => g.rules);
const ruleSelected = new Set();
let ruleSearch = '', ruleCollapsed = false;

function activeRuleColors(d, cabin, row, col) {
  if (!ruleSelected.size) return [];
  const eq = d.seatConfig[`${row}-${col}`];
  if (eq === 'removed' || (eq && eq.indexOf('lav') === 0)) return [];
  const info = seatCharacteristics(d, cabin, row, col);
  return ALL_RULES.filter(r => ruleSelected.has(r.code) && r.test(info)).map(r => r.color);
}

const rulesPanel = document.createElement('div');
rulesPanel.className = 'rules-panel';
rulesPanel.id = 'rules-panel';
rulesPanel.innerHTML = `
  <div class="rules-head"><span><i class="fa-solid fa-gear"></i>&nbsp; Rules and Restrictions</span><button type="button" id="rules-close" title="Close"><i class="fa-solid fa-xmark"></i></button></div>
  <div class="rules-tools">
    <button type="button" class="rules-all" id="rules-all"><i class="fa-solid fa-check-double"></i> All</button>
    <span class="rules-info-wrap"><i class="fa-solid fa-circle-info rules-info"></i><span class="rules-tip">Selected restrictions of the same type (Ancillary, SSR or Passenger type) will show highlighted in color if they do not overlap over the same seat.</span></span>
    <span class="rules-count" id="rules-count"></span>
  </div>
  <div class="rules-group-head"><button type="button" class="chev" id="rules-chev"><i class="fa-solid fa-chevron-down"></i></button><input type="checkbox" id="rules-group-cb"><span>${RULE_GROUPS[0].name}</span><span class="rules-badge">${RULE_GROUPS[0].rules.length}</span></div>
  <div class="rules-search"><i class="fa-solid fa-magnifying-glass" style="color:#64748B"></i><input type="text" id="rules-search" placeholder="Search rules..." autocomplete="off"><button type="button" id="rules-clear">Clear</button></div>
  <div class="rules-list" id="rules-list"></div>`;
document.body.appendChild(rulesPanel);

function refreshRulesPanel() {
  const list = document.getElementById('rules-list');
  const q = ruleSearch.trim().toLowerCase();
  const rules = RULE_GROUPS[0].rules.filter(r => !q || r.label.toLowerCase().includes(q));
  list.style.display = ruleCollapsed ? 'none' : '';
  list.innerHTML = rules.length ? rules.map(r => `<label class="rules-row"><input type="checkbox" data-rule="${r.code}" ${ruleSelected.has(r.code) ? 'checked' : ''}><span class="rules-swatch" style="background:${r.color}"></span><span>${r.label}</span></label>`).join('')
    : '<div class="rules-empty">No matching rules</div>';
  const total = ALL_RULES.length, sel = ruleSelected.size;
  const gcb = document.getElementById('rules-group-cb');
  gcb.checked = sel === total; gcb.indeterminate = sel > 0 && sel < total;
  document.getElementById('rules-all').classList.toggle('on', sel === total);
  document.getElementById('rules-count').textContent = sel ? `${sel} of ${total} active` : '';
  document.getElementById('rules-chev').firstChild.className = ruleCollapsed ? 'fa-solid fa-chevron-right' : 'fa-solid fa-chevron-down';
}
function applyRules() { refreshRulesPanel(); render(); }
function setAllRules(on) { ruleSelected.clear(); if (on) ALL_RULES.forEach(r => ruleSelected.add(r.code)); applyRules(); }

document.getElementById('rules-list').addEventListener('change', e => {
  const c = e.target.dataset.rule; if (!c) return;
  e.target.checked ? ruleSelected.add(c) : ruleSelected.delete(c);
  applyRules();
});
document.getElementById('rules-group-cb').addEventListener('change', e => setAllRules(e.target.checked));
document.getElementById('rules-all').addEventListener('click', () => setAllRules(ruleSelected.size !== ALL_RULES.length));
document.getElementById('rules-chev').addEventListener('click', () => { ruleCollapsed = !ruleCollapsed; refreshRulesPanel(); });
document.getElementById('rules-search').addEventListener('input', e => { ruleSearch = e.target.value; refreshRulesPanel(); });
document.getElementById('rules-clear').addEventListener('click', () => { ruleSearch = ''; document.getElementById('rules-search').value = ''; refreshRulesPanel(); });
document.getElementById('rules-close').addEventListener('click', () => closeRulesPanel());

// Toolbar button, placed after "Emergency Exit"
const rulesTabBtn = document.createElement('button');
rulesTabBtn.className = 'tab-btn';
rulesTabBtn.id = 'rules-tab';
rulesTabBtn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg> Rules and Restrictions <span class="tab-badge" id="rules-badge" style="display:none;background:#1558F6;">0</span>';
rulesTabBtn.addEventListener('click', () => rulesPanel.classList.contains('open') ? closeRulesPanel() : openRulesPanel());
document.getElementById('toolbar-tabs').appendChild(rulesTabBtn);

function placeRulesPanel() {
  const r = rulesTabBtn.getBoundingClientRect(), w = Math.min(400, window.innerWidth - 16);
  rulesPanel.style.width = w + 'px';
  rulesPanel.style.left = Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8)) + 'px';
  rulesPanel.style.top = (r.bottom + 8) + 'px';
}
function openRulesPanel() { refreshRulesPanel(); rulesPanel.classList.add('open'); rulesTabBtn.classList.add('rules-open'); placeRulesPanel(); }
function closeRulesPanel() { rulesPanel.classList.remove('open'); rulesTabBtn.classList.remove('rules-open'); }
function resetRules() { legendFilter.clear(); ruleSelected.clear(); ruleSearch = ''; document.getElementById('rules-search').value = ''; closeRulesPanel(); }
function updateRulesBadge() {
  const b = document.getElementById('rules-badge');
  if (b) { b.textContent = ruleSelected.size; b.style.display = ruleSelected.size ? '' : 'none'; }
}
window.addEventListener('resize', () => { if (rulesPanel.classList.contains('open')) placeRulesPanel(); });

function computeStats() {
  const d = deck();
  let structural = 0;
  const exitRowSet = new Set(d.emergencyExits.map(e=>e.row));
  for (const cab of d.cabins) {
    const rc = cab.endRow - cab.startRow + 1;
    const groups = cab.seatFormat.split('-').map(Number);
    const sp = groups.reduce((a,b)=>a+b,0);
    const exitInCabin = [...exitRowSet].filter(r=>r>=cab.startRow&&r<=cab.endRow).length;
    structural += (rc - exitInCabin) * sp;
  }
  const lavCount = Object.values(d.seatConfig).filter(v=>v==='lav'||v==='lav-occupied').length;
  const removed = Object.values(d.seatConfig).filter(v=>v==='removed').length;
  const blocked = Object.values(d.seatConfig).filter(v=>v==='block').length;
  const total = structural - lavCount - removed;
  const available = total - blocked;
  return {total, available, blocked};
}

// ═════════════════════════════════════════════════════
//  SYNC AIRCRAFT HEAD WIDTH
//  Width is derived purely from height × SVG aspect ratio.
//  The nose shape is fixed — it should NOT scale wider for more seats.
// ═════════════════════════════════════════════════════
function syncAircraftHead() {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const wrapper = document.getElementById('cabins-wrapper');
    const head    = document.querySelector('.aircraft-head');
    if (!wrapper || !head) return;
    const h = wrapper.getBoundingClientRect().height;
    if (h > 0) {
      // SVG viewBox: 185 wide × 312 tall → nose width = height × (185/312)
      const w = Math.max(60, Math.round(h * (185 / 312)));
      head.style.width = w + 'px';
    }
  }));
}

// fitMapToCanvas removed — canvas now scrolls freely, no scaling

// ═════════════════════════════════════════════════════
//  RENDER
// ═════════════════════════════════════════════════════
function render() {
  renderTools();
  renderCabins();
  renderStats();
  renderSaveBtn();
  renderDraftsCount();
  renderLegend(); updateRulesBadge(); histRecord();
  // Update cabin list badge count
  const d = deck();
  const badge = document.getElementById('cabin-list-count');
  if (badge) {
    badge.textContent = d.cabins.length;
    badge.style.display = d.cabins.length > 0 ? '' : 'none';
  }
}

// ═════════════════════════════════════════════════════
//  CABIN LIST MODAL
// ═════════════════════════════════════════════════════
function openCabinListModal() {
  const d = deck();
  const tbody = document.getElementById('cabin-list-tbody');
  const emptyMsg = document.getElementById('cabin-list-empty');
  const countEl = document.getElementById('cabin-list-modal-count');

  if (countEl) countEl.textContent = d.cabins.length;

  if (!d.cabins.length) {
    tbody.innerHTML = '';
    emptyMsg.style.display = 'block';
  } else {
    emptyMsg.style.display = 'none';
    tbody.innerHTML = d.cabins.map((cabin, idx) => {
      const deckNum = state.activeDeck;

      // Build configuration string: groups separated by " - "
      const groups = cabin.seatFormat.split('-').map(Number);
      const configStr = groups.join(' - ');

      // Find zone code(s) assigned to this cabin's rows
      const zones = d.zones || [];
      const cabinSeats = new Set();
      const labels = getLabels(cabin);
      for (let r = cabin.startRow; r <= cabin.endRow; r++) {
        labels.forEach(col => cabinSeats.add(`${r}-${col}`));
      }
      // Find distinct zone names/codes that cover seats in this cabin
      const zoneNames = [];
      zones.forEach(z => {
        if (z.seatIds && z.seatIds.some(sid => cabinSeats.has(sid))) {
          // Use first letter of zone name as code, or full name if short
          const code = z.name && z.name.length <= 3 ? z.name : (z.name ? z.name[0].toUpperCase() : '—');
          if (!zoneNames.includes(code)) zoneNames.push(code);
        }
      });
      const zoneCell = zoneNames.length
        ? zoneNames.map(n => `<span style="display:inline-block;padding:2px 10px;border-radius:999px;background:#EFF6FF;color:#1558F6;font-weight:700;font-size:12px;border:1px solid #BFDBFE;">${n}</span>`).join(' ')
        : '<span style="color:#94a3b8;font-style:italic;font-size:12px;">—</span>';

      const rowText = `${cabin.startRow} to ${cabin.endRow}`;
      const isEven = idx % 2 === 0;

      return `<tr style="border-bottom:1px solid #f1f5f9;background:${isEven?'#ffffff':'#fafcff'};" onmouseenter="this.style.background='#f0f7ff'" onmouseleave="this.style.background='${isEven?'#ffffff':'#fafcff'}'">
        <td style="padding:13px 16px;font-weight:700;color:#1e293b;font-size:13.5px;">${cabin.label}</td>
        <td style="padding:13px 16px;text-align:center;">
          <span style="display:inline-block;padding:3px 12px;border-radius:999px;background:#EFF6FF;color:#1558F6;font-weight:700;font-size:12px;">${deckNum}</span>
        </td>
        <td style="padding:13px 16px;text-align:center;font-size:13px;color:#475569;font-weight:600;">${rowText}</td>
        <td style="padding:13px 16px;text-align:center;">
          <span style="font-family:'DM Mono',monospace;font-size:13px;font-weight:600;color:#334155;background:#f1f5f9;padding:3px 10px;border-radius:6px;">${configStr}</span>
        </td>
        <td style="padding:13px 16px;text-align:center;">${zoneCell}</td>
        <td style="padding:13px 16px;text-align:center;">
          <div style="display:flex;align-items:center;justify-content:center;gap:8px;">
            <button onclick="closeCabinListAndEdit('${cabin.id}')" style="display:flex;align-items:center;gap:5px;padding:5px 13px;border-radius:7px;background:#EFF6FF;color:#1558F6;border:1px solid #BFDBFE;font-size:12px;font-weight:700;cursor:pointer;transition:all 0.15s;" onmouseover="this.style.background='#DBEAFE'" onmouseout="this.style.background='#EFF6FF'">
              <i class="fa-solid fa-pencil"></i> Edit
            </button>
            <button onclick="deleteCabinFromList('${cabin.id}')" style="display:flex;align-items:center;gap:5px;padding:5px 13px;border-radius:7px;background:#FFF1F2;color:#e11d48;border:1px solid #FECDD3;font-size:12px;font-weight:700;cursor:pointer;transition:all 0.15s;" onmouseover="this.style.background='#FFE4E6'" onmouseout="this.style.background='#FFF1F2'">
              <i class="fa-solid fa-trash"></i> Delete
            </button>
          </div>
        </td>
      </tr>`;
    }).join('');
  }
  document.getElementById('modal-cabin-list').classList.add('open');
}

function closeCabinListAndEdit(cabinId) {
  closeModal('modal-cabin-list');
  // Open the edit cabin modal for this cabin
  const d = deck();
  const cabin = d.cabins.find(c => c.id === cabinId);
  if (cabin) openEditCabin(cabinId);
}

function deleteCabinFromList(cabinId) {
  if (!confirm('Delete this cabin and all its seats?')) return;
  const d = deck();
  const idx = d.cabins.findIndex(c => c.id === cabinId);
  if (idx > -1) {
    const cabin = d.cabins[idx];
    // Remove seatConfig entries for this cabin
    const labels = getLabels(cabin);
    for (let r = cabin.startRow; r <= cabin.endRow; r++) {
      labels.forEach(col => delete d.seatConfig[`${r}-${col}`]);
    }
    d.cabins.splice(idx, 1);
    render();
    // Refresh cabin list modal
    openCabinListModal();
  }
}

function renderStats() {
  const {total, available, blocked} = computeStats();
  document.getElementById('stat-total').textContent = total;
  document.getElementById('stat-available').textContent = available;
  document.getElementById('stat-blocked').textContent = blocked;
  document.getElementById('stat-blocked-wrap').style.display = blocked > 0 ? '' : 'none';
}

function renderSaveBtn() {
  // Save Aircraft stays available at all times — including after every cabin
  // has been removed — so an emptied/cleared aircraft layout can still be saved.
  document.getElementById('save-btn').disabled = false;
}

function renderDraftsCount() {
  const cnt = state.drafts.length;
  const badge = document.getElementById('drafts-count');
  badge.textContent = cnt;
  badge.style.display = cnt > 0 ? '' : 'none';
}

// Per-tool accent palette: [iconBg, iconColor, borderColor, hoverBg, hoverText]
const TOOL_PALETTE = {
  'seat':      ['#EFF6FF','#1558F6','#BFDBFE','#DBEAFE','#1558F6'],
  'vip':       ['#FEFCE8','#CA8A04','#FDE68A','#FEF9C3','#A16207'],
  'lav':       ['#F0FDF4','#059669','#BBF7D0','#D1FAE5','#059669'],
  'baby-cot':  ['#FFF7ED','#EA580C','#FED7AA','#FFEDD5','#C2410C'],
  'whchr':     ['#F5F3FF','#7C3AED','#DDD6FE','#EDE9FE','#6D28D9'],
  'legroom':   ['#ECFEFF','#0891B2','#A5F3FC','#CFFAFE','#0E7490'],
  'no-recline':['#FDF2F8','#DB2777','#FBCFE8','#FCE7F3','#BE185D'],
  'block':     ['#FFFBEB','#D97706','#FDE68A','#FEF3C7','#B45309'],
  'delete':    ['#FEF2F2','#DC2626','#FECACA','#FEE2E2','#B91C1C'],
};

function renderTools() {
  const sidebar = document.getElementById('tools-sidebar');
  sidebar.innerHTML = TOOLS.map(t => {
    const [iconBg, iconColor, border, hoverBg, hoverText] = TOOL_PALETTE[t.id] || ['#F1F5F9','#475569','#CBD5E1','#E2E8F0','#1E293B'];
    return `
    <div class="tool-item" draggable="true"
      id="tool-${t.id}"
      data-tool="${t.id}"
      title="${t.label}"
      style="--ti-border:${border};--ti-hover-bg:${hoverBg};--ti-hover-text:${hoverText};border-color:${border}"
      onmouseenter="this.style.borderColor=this.style.getPropertyValue('--ti-border');this.querySelector('.tool-icon-wrap').style.background='${hoverBg}'"
      onmouseleave="this.querySelector('.tool-icon-wrap').style.background='${iconBg}'"
      onmousedown="startToolDrag(event,'${t.id}')"
    >
      <div class="tool-icon-wrap" style="background:${iconBg}">
        <i class="fa-solid ${t.fa}" style="color:${iconColor}"></i>
      </div>
      <span style="color:${iconColor}">${t.label}</span>
    </div>`;
  }).join('');
}

function renderCabins() {
  const d = deck();
  const inner = document.getElementById('cabins-inner');
  const seatZoneMap = buildSeatZoneMap(d.zones);
  const exitRowSet = new Set(d.emergencyExits.map(e=>e.row));

  const SEAT_SIZE = 30;
  const GAP = 4;
  const AISLE_H = Math.max(8, Math.floor(SEAT_SIZE * 0.5)); // 15px

  // ── COMPUTE WRAPPER HEIGHT from seat data (no DOM measurement needed) ──
  // Cabin vertical height = sum of each group's seat stack + aisles between groups
  // Overhead = row-headers + cabin padding + inner padding + scaler padding + breathing room
  const OVERHEAD = 300; // tuned so 3-3 (211px seats) → 511px ≈ 520px reference

  let maxCabinContentH = 0;
  d.cabins.forEach(cabin => {
    const groups = cabin.seatFormat.split('-').map(Number).filter(n => !isNaN(n) && n > 0);
    const numAisles = groups.length - 1;
    const seatsH = groups.reduce((sum, g) => sum + g * SEAT_SIZE + (g - 1) * GAP, 0);
    const aislesH = numAisles * AISLE_H;
    const total = seatsH + aislesH;
    if (total > maxCabinContentH) maxCabinContentH = total;
  });

  const neededH = maxCabinContentH > 0 ? maxCabinContentH + OVERHEAD : 520;
  const wrapperH = Math.max(420, neededH);

  // Set min-height so plane shape looks proportional; flex:1 fills remaining space
  const seatMapWrapper = document.querySelector('.seat-map-wrapper');
  if (seatMapWrapper) {
    seatMapWrapper.style.height = '';          // let flex:1 control height
    seatMapWrapper.style.minHeight = Math.max(240, wrapperH) + 'px';
  }

  let html = '';
  html += renderSlotInserter(0, d);

  d.cabins.forEach((cabin, idx) => {
    const slotExits = d.exitSections.filter(e=>e.position===idx);
    const slotLavs = d.lavSections.filter(l=>l.position===idx);
    if (slotExits.length > 0) html += renderExitSection(slotExits);
    if (slotLavs.length > 0) html += renderLavSection(slotLavs, SEAT_SIZE, GAP);
    html += renderCabinSection(cabin, d, seatZoneMap, exitRowSet, SEAT_SIZE, GAP, idx === 0 || d.cabins[idx-1].label !== cabin.label);
    html += renderSlotInserter(idx + 1, d);
  });

  const lastPos = d.cabins.length;
  const lastExits = d.exitSections.filter(e=>e.position===lastPos);
  const lastLavs = d.lavSections.filter(l=>l.position===lastPos);
  if (lastExits.length > 0) html += renderExitSection(lastExits);
  if (lastLavs.length > 0) html += renderLavSection(lastLavs, SEAT_SIZE, GAP);

  if (d.cabins.length === 0) {
    if (seatMapWrapper) seatMapWrapper.style.height = '520px';
    html += `<div class="empty-state">
      <div class="empty-state-icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <rect x="2" y="6" width="20" height="12" rx="3"/><path d="M6 6V4M10 6V4M14 6V4M18 6V4"/>
          <path d="M6 18v2M10 18v2M14 18v2M18 18v2"/>
        </svg>
      </div>
      <p>Click + to add a cabin</p>
      <span>Configure your aircraft seat layout</span>
    </div>`;
  }

  inner.innerHTML = html;
  attachSeatEvents();
  renderWings();
  syncAircraftHead();
}

function renderSlotInserter(position, d) {
  const lavCount = d.lavSections.filter(l=>l.position===position).length;
  const exitCount = d.exitSections.filter(e=>e.position===position).length;
  const cabinBtn = state.activeTab === 'cabin' ? `
    <button class="add-cabin-btn" title="Add Cabin" onclick="openAddCabin(${position})">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
    </button>
  ` : '';
  const lavDrop = lavCount < 2 ? `
    <div class="lav-drop-zone" data-lav-slot="${position}" title="Drop LAV here">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2h8l1 8H7L8 2z"/><path d="M5 10h14v10H5z"/><circle cx="12" cy="15" r="2"/></svg>
    </div>
  ` : '';
  const exitBtn = state.exitMode && exitCount < 2 ? `
    <button class="exit-slot-btn" title="Add Exit" onclick="addExitSection(${position})">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
    </button>
  ` : '';
  // Show top↑ and bottom↓ upload arrows for the first slot (position===0), matching reference
  const isFirst = position === 0;
  const arrowTop = isFirst ? `<div style="width:28px;height:28px;display:flex;align-items:center;justify-content:center;color:var(--blue-mid);opacity:0.7">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 16 12 12 8 16"/><line x1="12" y1="12" x2="12" y2="21"/><path d="M20 16.7A9 9 0 1 0 4 12"/></svg>
  </div>` : '';
  const arrowBottom = isFirst ? `<div style="width:28px;height:28px;display:flex;align-items:center;justify-content:center;color:var(--blue-mid);opacity:0.7">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="8 8 12 12 16 8"/><line x1="12" y1="12" x2="12" y2="3"/><path d="M20 16.7A9 9 0 1 0 4 12"/></svg>
  </div>` : '';
  return `<div class="slot-inserter">${arrowTop}${cabinBtn}${lavDrop}${exitBtn}${arrowBottom}</div>`;
}

function renderExitSection(exits) {
  return exits.map(e => `
    <div class="exit-section">
      <div class="exit-block" data-exit-id="${e.id}" oncontextmenu="showExitCtx(event,'${e.id}')">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="transform:rotate(90deg)"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
        <span style="writing-mode:vertical-rl;transform:rotate(180deg)">EXIT</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="transform:rotate(-90deg)"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
      </div>
    </div>
  `).join('');
}

function renderLavSection(lavs, SEAT_SIZE, GAP) {
  // Each lav can span N "seats" worth of height.
  // Height of N seats in a column = N*SEAT_SIZE + (N-1)*GAP
  // We add the group spacer (aisle) height as well when spanning into multiple groups —
  // for simplicity we just use seat rows: height = seats*SEAT_SIZE + (seats-1)*GAP
  SEAT_SIZE = SEAT_SIZE || 30;
  GAP = GAP || 4;

  const lavSvg = `<svg class="lav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <rect x="7" y="2" width="10" height="5" rx="1.5"/>
    <path d="M5 9 C5 7.5 7 7 12 7 C17 7 19 7.5 19 9 L19 15 C19 18.5 16 21 12 21 C8 21 5 18.5 5 15 Z"/>
    <path d="M7 9 C7 8.3 9.5 8 12 8 C14.5 8 17 8.3 17 9" stroke-width="1.2"/>
  </svg>`;

  return `<div class="lav-section">${lavs.map(l => {
    const seats = l.seats || 1;
    const maxSeats = 10;
    const blockH = seats * SEAT_SIZE + (seats - 1) * GAP;
    return `
    <div class="lav-block" data-lav-id="${l.id}" style="height:${blockH}px"
      oncontextmenu="showLavCtx(event,'${l.id}')">
      <button class="lav-resize-btn" title="Expand LAV (+1 seat)"
        onclick="event.stopPropagation();resizeLav('${l.id}',1)">+</button>
      <div class="lav-block-inner">
        ${lavSvg}
        <span class="lav-label">LAV</span>
        <span class="lav-size-badge">${seats} seat${seats !== 1 ? 's' : ''}</span>
      </div>
      <button class="lav-resize-btn" title="Shrink LAV (−1 seat)"
        onclick="event.stopPropagation();resizeLav('${l.id}',-1)" ${seats <= 1 ? 'disabled style="opacity:0.4;cursor:default"' : ''}>−</button>
    </div>`;
  }).join('')}</div>`;
}

function renderCabinSection(cabin, d, seatZoneMap, exitRowSet, SEAT_SIZE, GAP, showLabel) {
  const groups = cabin.seatFormat.split('-').map(Number);
  const allLabels = getLabels(cabin);
  const rows = [];
  for (let r = cabin.startRow; r <= cabin.endRow; r++) rows.push(r);

  // Build slots (rows + exits)
  const slots = [];
  rows.forEach((row, rowIdx) => {
    if (exitRowSet.has(row)) {
      const ex = d.emergencyExits.find(e=>e.row===row);
      if (ex) slots.push({kind:'exit', exit:ex});
    }
    slots.push({kind:'row', row, rowIdx});
  });

  const EXIT_W = 28;
  const ROW_W = SEAT_SIZE + 8;
  const slotWidths = slots.map(s => s.kind==='exit' ? EXIT_W : ROW_W);
  const slotEdges = slotWidths.reduce((acc,w,i)=>{
    acc.push(i===0?0:acc[i-1]+w+2);
    return acc;
  }, []);

  // Zone spans
  const zoneSpans = buildZoneSpans(slots, allLabels, seatZoneMap);

  // Column groups (bottom-to-top reversed for vertical display)
  const reversedLabels = [...allLabels].reverse();
  const colGroups = [];
  let idx = 0;
  for (const gs of [...groups].reverse()) {
    colGroups.push(reversedLabels.slice(idx, idx+gs));
    idx += gs;
  }

  const TOTAL_W = slotEdges[slotEdges.length-1] + slotWidths[slotWidths.length-1];
  const COL_W = 32;

  // Zone strip HTML
  let zoneHtml = '';
  if (zoneSpans.length > 0) {
    zoneHtml = `<div class="zone-strips" style="height:20px;margin-bottom:2px;position:relative;width:${COL_W + TOTAL_W + 2*(slots.length-1)}px">
      ${zoneSpans.map(span => {
        const left = COL_W + 2 + slotEdges[span.startIdx];
        const endIdx = span.startIdx + span.length - 1;
        const width = slotEdges[endIdx] + slotWidths[endIdx] - slotEdges[span.startIdx];
        return `<div class="zone-strip" style="left:${left}px;width:${width}px;background:${span.color}"
          oncontextmenu="showZoneCtx(event,'${span.id}','${span.name.replace(/'/g,"\\'")}','${span.color}')"
          title="${span.name}">
          <span class="zone-strip-label">${span.name}</span>
        </div>`;
      }).join('')}
    </div>`;
  }

  // Row headers
  let rowHeaderHtml = `<div class="row-headers" style="gap:2px;padding-top:8px;margin-bottom:${GAP}px">
    <div class="row-header-spacer" style="width:${COL_W}px"></div>
    ${slots.map((slot, si) => {
      if (slot.kind === 'exit') {
        return `<div style="width:${slotWidths[si]}px;flex-shrink:0;text-align:center;font-size:9px;color:transparent">-</div>`;
      }
      const {row, rowIdx} = slot;
      const lbl = getRowLabel(cabin, rowIdx);
      return `<div class="row-header" style="width:${slotWidths[si]}px" title="Right-click for options | Click to assign zone"
        oncontextmenu="showRowHeaderCtx(event,'${cabin.id}',${rowIdx},'${lbl}')"
        onclick="event.stopPropagation();openZoneByRow(${row},'${cabin.id}')">${lbl}</div>`;
    }).join('')}
  </div>`;

  // Emergency exit overlays positions
  const exitOverlays = slots.map((slot, si) => {
    if (slot.kind !== 'exit') return '';
    const left = COL_W + 2 + slotEdges[si];
    return `<div class="emergency-exit-overlay" style="left:${left}px;width:${slotWidths[si]}px;top:0;bottom:0;cursor:context-menu" title="Right-click to delete emergency exit" oncontextmenu="showEmergencyExitCtx(event,'${slot.exit.id}')">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="2" stroke-linecap="round" style="transform:rotate(90deg)">
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
      </svg>
      <span class="emergency-exit-label">EMERGENCY EXIT</span>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="2" stroke-linecap="round" style="transform:rotate(-90deg)">
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
      </svg>
    </div>`;
  }).join('');

  // Seat rows by group
  let seatsHtml = `<div class="seat-grid" style="position:relative">
    ${exitOverlays}`;

  const spacerH = Math.max(8, Math.floor(SEAT_SIZE * 0.5));
  colGroups.forEach((group, gIdx) => {
    seatsHtml += `<div class="seat-row-group" style="display:flex;flex-direction:column;gap:${GAP}px">`;
    group.forEach(col => {
      seatsHtml += `<div class="seat-row" style="height:${SEAT_SIZE}px;gap:2px">
        <div class="col-label" style="width:${COL_W}px"
          oncontextmenu="showColCtx(event,'${cabin.id}','${col}')">
          ${col}
        </div>`;

      slots.forEach((slot, si) => {
        if (slot.kind === 'exit') {
          seatsHtml += `<div style="width:${slotWidths[si]}px;height:${SEAT_SIZE}px;flex-shrink:0"></div>`;
          return;
        }
        const {row} = slot;
        const id = `${row}-${col}`;
        const eq = d.seatConfig[id];
        const selected = state.selectedSeats.has(id);
        const reversed = d.reversedSeats.includes(id);
        const zone = seatZoneMap[id];
        seatsHtml += renderSeatCell(id, eq, selected, reversed, SEAT_SIZE, slotWidths[si], seatInfoText(seatCharacteristics(d, cabin, row, col)), activeRuleColors(d, cabin, row, col), legendHighlight(d, cabin, row, col));
      });

      seatsHtml += `</div>`;
    });
    seatsHtml += `</div>`;

    if (gIdx < colGroups.length - 1) {
      seatsHtml += `<div class="aisle-spacer" style="min-height:${spacerH}px;padding:0 ${COL_W}px">
        <div class="aisle-line"></div>
      </div>`;
    }
  });
  seatsHtml += `</div>`;

  const labelBar = showLabel ? `
    <div class="cabin-label-bar" oncontextmenu="showCabinCtx(event,'${cabin.id}')">
      <span class="cabin-label-text">${cabin.label}</span>
    </div>
  ` : '';

  return `
    <div class="cabin-section" data-cabin-id="${cabin.id}">
      ${labelBar}
      <div class="cabin-card" oncontextmenu="showCabinCtx(event,'${cabin.id}')">
        ${zoneHtml}
        ${rowHeaderHtml}
        ${seatsHtml}
      </div>
    </div>
  `;
}

function renderSeatCell(id, eq, selected, reversed, size, cellWidth, info, ruleColors, hl) {
  const isRemoved = eq === 'removed';
  const isLav = eq === 'lav';
  const isLavOcc = eq === 'lav-occupied';
  const isBlocked = eq === 'block';
  const hasEquip = !!eq && !isRemoved && !isLav && !isLavOcc;

  let cls = 'seat-cell';
  if (isRemoved) cls += ' removed';
  else if (isLav) cls += ' lav';
  else if (isLavOcc) cls += ' lav-occupied';
  else if (isBlocked) cls += ' blocked';
  else if (hasEquip) cls += ' has-equipment';
  if (selected && !isLavOcc) cls += ' selected';
  if (hl) cls += hl === 'hit' ? ' seat-hit' : ' seat-dim';

  const bgColor = selected ? '#EFF6FF' : hasEquip ? '#F0FDF4' : isBlocked ? '#FFF7ED' : '#F8FAFC';
  const borderColor = selected ? '#93C5FD' : hasEquip ? '#86EFAC' : isBlocked ? '#FED7AA' : '#E2E8F0';
  const armColor = selected ? '#93C5FD' : '#CAD5E2';
  const armAccent = selected ? '#3B82F6' : '#62748E';
  const detailColor = selected ? '#BFDBFE' : '#E2E8F0';

  let inner = '';
  if (!isRemoved && !isLav && !isLavOcc) {
    const flipStyle = reversed ? 'transform:scaleX(-1)' : '';
    inner = `<div style="width:100%;height:100%;${flipStyle}">
      <svg width="100%" height="100%" viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg">
        <mask id="m${id}" fill="white"><path d="M44 38C44 41.3137 41.3137 44 38 44H6C2.68629 44 0 41.3137 0 38V6C0 2.68629 2.68629 0 6 0H38C41.3137 0 44 2.68629 44 6V38Z"/></mask>
        <path d="M44 38C44 41.3137 41.3137 44 38 44H6C2.68629 44 0 41.3137 0 38V6C0 2.68629 2.68629 0 6 0H38C41.3137 0 44 2.68629 44 6V38Z" fill="${bgColor}"/>
        <path d="M44 38C44 41.3137 41.3137 44 38 44H6C2.68629 44 0 41.3137 0 38V6C0 2.68629 2.68629 0 6 0H38C41.3137 0 44 2.68629 44 6V38Z" fill="${borderColor}" mask="url(#m${id})"/>
        <path d="M40 36C37.7909 36 36 34.2091 36 32V12C36 9.79086 37.7909 8 40 8V36Z" fill="${armColor}"/>
        <path d="M43 31C41.3431 31 40 29.6569 40 28V16C40 14.3431 41.3431 13 43 13V31Z" fill="${armAccent}"/>
        <path d="M37 4C37 5.10457 36.1046 6 35 6H9C7.89543 6 7 5.10457 7 4C7 2.89543 7.89543 2 9 2H35C36.1046 2 37 2.89543 37 4Z" fill="${detailColor}"/>
        <path d="M37 40C37 41.1046 36.1046 42 35 42H9C7.89543 42 7 41.1046 7 40C7 38.8954 7.89543 38 9 38H35C36.1046 38 37 38.8954 37 40Z" fill="${detailColor}"/>
      </svg>
    </div>`;
    if (hasEquip) {
      const tool = TOOLS.find(t=>t.id===eq);
      const palette = TOOL_PALETTE[eq] || ['','#059669','','',''];
      const icolor = selected ? '#2563EB' : palette[1];
      if (tool) inner += `<div class="seat-equipment-icon"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="${icolor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${tool.svg}</svg></div>`;
    }
  } else if (isLav) {
    inner = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1558F6" stroke-width="2" stroke-linecap="round"><path d="M8 2h8l1 8H7L8 2z"/><path d="M5 10h14v10H5z"/><circle cx="12" cy="15" r="2"/></svg>`;
  }

  if (ruleColors && ruleColors.length && !isRemoved && !isLav && !isLavOcc) {
    const n = ruleColors.length;
    const bg = n === 1 ? ruleColors[0] : `linear-gradient(90deg, ${ruleColors.map((c, i) => `${c} ${i * 100 / n}% ${(i + 1) * 100 / n}%`).join(', ')})`;
    inner += `<div class="seat-rule-overlay" style="background:${bg}"></div>`;
  }
  const tooltip = isLavOcc ? '' : `<div class="tooltip">${id}${info ? '<br><span style="opacity:.8;font-size:10px">' + info + '</span>' : ''}</div>`;
  const seatStyle = `width:${size}px;height:${size}px;border-radius:${Math.max(4,Math.floor(size*0.18))}px;border:2px solid ${isLav?'rgba(21,88,246,0.25)':isBlocked?'#FED7AA':hasEquip?'#86EFAC':isRemoved?'transparent':borderColor};`;

  return `<div style="width:${cellWidth}px;height:${size}px;flex-shrink:0;display:flex;align-items:center;justify-content:center;position:relative">
    <div class="tooltip-wrap">
      <div class="${cls}" id="seat-${id}" data-seat-id="${id}"
        style="${seatStyle}"
        onclick="handleSeatClick(event,'${id}')"
        oncontextmenu="showSeatCtx(event,'${id}')"
        ondragover="handleSeatDragOver(event,'${id}')"
        ondrop="handleSeatDrop(event,'${id}')"
        ondragleave="handleSeatDragLeave(event,'${id}')"
      >${inner}</div>
      ${tooltip}
    </div>
  </div>`;
}

function buildSeatZoneMap(zones) {
  const map = {};
  zones.forEach(z => z.seatIds.forEach(id => { map[id] = {id: z.id, name: z.name, color: z.color}; }));
  return map;
}

function buildZoneSpans(slots, allLabels, seatZoneMap) {
  const rawZones = slots.map(slot => {
    if (slot.kind === 'exit') return null;
    for (const col of allLabels) {
      const z = seatZoneMap[`${slot.row}-${col}`];
      if (z) return z;
    }
    return null;
  });
  // Inherit zone for exit slots
  const slotZones = rawZones.map((sz, i) => {
    if (sz !== null) return sz;
    if (slots[i].kind !== 'exit') return null;
    let prev = null, next = null;
    for (let j=i-1;j>=0;j--) { if(slots[j].kind!=='exit'){prev=rawZones[j];break;} }
    for (let j=i+1;j<slots.length;j++) { if(slots[j].kind!=='exit'){next=rawZones[j];break;} }
    if (prev && next && prev.id === next.id) return prev;
    if (prev && !next) return prev;
    return null;
  });
  const spans = [];
  slotZones.forEach((sz, i) => {
    const last = spans[spans.length-1];
    if (sz && last && last.id === sz.id) { last.length++; }
    else if (sz) spans.push({...sz, startIdx:i, length:1});
  });
  return spans;
}

function renderWings() {
  const d = deck();
  // Always remove existing wing DOM nodes first (handles delete case)
  requestAnimationFrame(() => {
    const wrapper = document.getElementById('cabins-wrapper');
    if (wrapper) wrapper.querySelectorAll('.wing').forEach(w => w.remove());
    if (!d.wings) return;
    const inner = document.getElementById('cabins-inner');
    if (!wrapper || !inner) return;
    const wRect = wrapper.getBoundingClientRect();

    const getRange = (from, to) => {
      const fromEls = inner.querySelectorAll(`[data-seat-id^="${from}-"]`);
      const toEls = inner.querySelectorAll(`[data-seat-id^="${to}-"]`);
      if (!fromEls.length || !toEls.length) return null;
      let minL = Infinity, maxR = -Infinity;
      [...fromEls, ...toEls].forEach(el => {
        const r = el.getBoundingClientRect();
        minL = Math.min(minL, r.left - wRect.left);
        maxR = Math.max(maxR, r.right - wRect.left);
      });
      return {left: minL, width: maxR - minL};
    };

    const w = d.wings;
    const h = w.height || 40;

    const right = getRange(w.rightFromRow, w.rightToRow);
    if (right) {
      const wing = document.createElement('div');
      wing.className = 'wing wing-top';
      wing.style.cssText = `left:${right.left}px;width:${right.width}px;top:${-h}px;height:${h}px;display:flex;align-items:center;justify-content:center;`;
      wing.innerHTML = `<span style="font-size:9px;font-weight:700;color:#999;letter-spacing:0.12em;text-transform:uppercase">WING</span>`;
      wing.title = 'Right wing (top)';
      wing.oncontextmenu = e => showWingCtx(e);
      wrapper.appendChild(wing);
    }

    const left = getRange(w.leftFromRow, w.leftToRow);
    if (left) {
      const wing = document.createElement('div');
      wing.className = 'wing wing-bottom';
      wing.style.cssText = `left:${left.left}px;width:${left.width}px;bottom:${-h}px;height:${h}px;display:flex;align-items:center;justify-content:center;`;
      wing.innerHTML = `<span style="font-size:9px;font-weight:700;color:#999;letter-spacing:0.12em;text-transform:uppercase">WING</span>`;
      wing.title = 'Left wing (bottom)';
      wing.oncontextmenu = e => showWingCtx(e);
      wrapper.appendChild(wing);
    }
  });
}

// ═════════════════════════════════════════════════════
//  EVENT: SEAT CLICK
// ═════════════════════════════════════════════════════
function handleSeatClick(e, id) {
  e.stopPropagation();
  if (state.draggingTool) return;
  // Toggle selection
  if (state.selectedSeats.has(id)) {
    state.selectedSeats.delete(id);
  } else {
    if (!e.shiftKey && !e.ctrlKey && !e.metaKey) state.selectedSeats.clear();
    state.selectedSeats.add(id);
  }
  updateSelectedBadge();
  render();
}

function updateSelectedBadge() {
  const cnt = state.selectedSeats.size;
  const badge = document.getElementById('selected-count-badge');
  badge.textContent = cnt;
  badge.style.display = cnt > 0 ? '' : 'none';
}

// ═════════════════════════════════════════════════════
//  DRAG & DROP (tool to seat)
// ═════════════════════════════════════════════════════
let dragToolId = null;

function startToolDrag(e, toolId) {
  dragToolId = toolId;
  state.draggingTool = toolId;
  const tool = TOOLS.find(t=>t.id===toolId);
  const ghost = document.getElementById('drag-ghost');
  ghost.querySelector('#drag-ghost-icon').innerHTML = tool ? tool.svg : '';
  ghost.querySelector('#drag-ghost-label').textContent = tool ? tool.label : '';
  ghost.classList.add('visible');

  const move = ev => {
    ghost.style.left = (ev.clientX + 12) + 'px';
    ghost.style.top = (ev.clientY + 12) + 'px';
    // Highlight lav drop zones if lav tool
    document.querySelectorAll('.lav-drop-zone').forEach(z => {
      const r = z.getBoundingClientRect();
      if (ev.clientX>=r.left && ev.clientX<=r.right && ev.clientY>=r.top && ev.clientY<=r.bottom) {
        z.classList.add('drag-over');
      } else {
        z.classList.remove('drag-over');
      }
    });
  };
  const up = ev => {
    ghost.classList.remove('visible');
    ghost.style.left = '-9999px';
    document.querySelectorAll('.lav-drop-zone').forEach(z=>z.classList.remove('drag-over'));

    // Check if dropped on lav slot
    if (toolId === 'lav') {
      const zone = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.lav-drop-zone');
      if (zone) {
        const pos = parseInt(zone.dataset.lavSlot);
        addLavSection(pos);
        dragToolId = null;
        state.draggingTool = null;
        document.removeEventListener('mousemove', move);
        document.removeEventListener('mouseup', up);
        return;
      }
    }

    dragToolId = null;
    state.draggingTool = null;
    document.removeEventListener('mousemove', move);
    document.removeEventListener('mouseup', up);
  };
  document.addEventListener('mousemove', move);
  document.addEventListener('mouseup', up);
}

function handleSeatDragOver(e, id) {
  if (!dragToolId) return;
  e.preventDefault();
  document.getElementById('seat-' + id)?.classList.add('drag-over');
}

function handleSeatDragLeave(e, id) {
  document.getElementById('seat-' + id)?.classList.remove('drag-over');
}

function handleSeatDrop(e, id) {
  if (!dragToolId) return;
  e.preventDefault();
  document.getElementById('seat-' + id)?.classList.remove('drag-over');
  applyToolToSeat(dragToolId, id);
  dragToolId = null;
  state.draggingTool = null;
}

function applyToolToSeat(toolId, seatId) {
  const targets = state.selectedSeats.has(seatId) ? [...state.selectedSeats] : [seatId];
  const d = deck();
  targets.forEach(id => {
    const eq = d.seatConfig[id];
    if (toolId === 'delete' || toolId === 'seat') {
      if (eq === 'lav' || eq === 'lav-occupied') {
        const [rowStr, col] = id.split('-');
        const row = parseInt(rowStr);
        const cabin = d.cabins.find(c=>row>=c.startRow&&row<=c.endRow);
        if (cabin) deleteLavGroup(d.seatConfig, row, col, getLabels(cabin));
      } else if (toolId === 'delete') {
        delete d.seatConfig[id];
      } else {
        delete d.seatConfig[id]; // seat = restore
      }
    } else if (toolId === 'lav') {
      const [rowStr, col] = id.split('-');
      const row = parseInt(rowStr);
      const cabin = d.cabins.find(c=>row>=c.startRow&&row<=c.endRow);
      if (cabin) {
        const groups = cabin.seatFormat.split('-').map(Number);
        const labels = getLabels(cabin);
        const ci = labels.indexOf(col);
        if (ci !== -1) {
          let start = 0;
          for (const gs of groups) {
            if (ci >= start && ci < start+gs) {
              for (let i=0;i<gs;i++) {
                const tid = `${row}-${labels[start+i]}`;
                d.seatConfig[tid] = i === gs-1 ? 'lav' : 'lav-occupied';
              }
              break;
            }
            start += gs;
          }
        }
      }
    } else {
      d.seatConfig[id] = toolId;
    }
  });
  state.selectedSeats.clear();
  render();
}

// ═════════════════════════════════════════════════════
//  CONTEXT MENUS
// ═════════════════════════════════════════════════════
let ctxCloseTimer = null;

function showCtx(e, html) {
  e.preventDefault();
  e.stopPropagation();
  const menu = document.getElementById('ctx-menu');
  menu.innerHTML = html;
  // Stop clicks inside the menu from bubbling to the document close-listener
  menu.onclick = ev => ev.stopPropagation();
  menu.onpointerdown = ev => ev.stopPropagation();
  const x = Math.min(e.clientX, window.innerWidth - 220);
  const y = Math.min(e.clientY, window.innerHeight - 160);
  menu.style.left = x + 'px';
  menu.style.top  = y + 'px';
  menu.classList.add('open');
  if (ctxCloseTimer) clearTimeout(ctxCloseTimer);
}

function closeCtx() {
  document.getElementById('ctx-menu').classList.remove('open');
}

// Close ctx on left-click OUTSIDE the menu only (ignore right-click / middle-click)
document.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;  // ignore right-click (2) and middle-click (1)
  const menu = document.getElementById('ctx-menu');
  if (menu && !menu.contains(e.target)) closeCtx();
});
document.addEventListener('keydown', e => { if(e.key==='Escape'){closeCtx();closeAllModals();} });

function showSeatCtx(e, id) {
  const d = deck();
  const eq = d.seatConfig[id];
  const isLav = eq === 'lav' || eq === 'lav-occupied';
  const isRemoved = eq === 'removed';
  const isSelected = state.selectedSeats.has(id);
  const equips = [{id:'vip',label:'VIP'},{id:'baby-cot',label:'Baby Cot'},{id:'whchr',label:'Wheelchair'},{id:'legroom',label:'Extra Legroom'},{id:'no-recline',label:'No Recline'},{id:'block',label:'Block'}];
  const equipItems = !isLav && !isRemoved ? equips.map(opt => `
    <button class="ctx-item" onclick="setSeatEquipment('${id}','${opt.id}');closeCtx()">
      ${eq===opt.id?'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>':'<span style="width:14px;display:inline-block"></span>'}
      ${opt.label}
    </button>
  `).join('') + `<div class="ctx-sep"></div>
    <button class="ctx-item" onclick="reverseSeat('${id}');closeCtx()">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 4H4v5"/><path d="M20 15v5h-5"/><path d="M4 9a9 9 0 0 1 15.4-6.3"/><path d="M20 15a9 9 0 0 1-15.4 6.3"/></svg>
      ${isSelected?'Reverse Selected':'Reverse Seat'}
    </button>
    <div class="ctx-sep"></div>` : '';

  showCtx(e, `${equipItems}
    <button class="ctx-item danger" onclick="deleteSeat('${id}');closeCtx()" ${isRemoved?'disabled':''}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
      ${isLav?'Delete LAV':'Delete Seat'}
    </button>
  `);
}

function showCabinCtx(e, cabinId) {
  showCtx(e, `
    <button class="ctx-item" onclick="openEditCabin('${cabinId}');closeCtx()">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
      Edit Cabin
    </button>
    <div class="ctx-sep"></div>
    <button class="ctx-item danger" onclick="deleteCabin('${cabinId}');closeCtx()">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
      Delete Cabin
    </button>
  `);
}

function showColCtx(e, cabinId, col) {
  showCtx(e, `
    <button class="ctx-item" onclick="openRenameCol('${cabinId}','${col}');closeCtx()">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>
      Rename Label
    </button>
  `);
}

function showRowHeaderCtx(e, cabinId, rowIndex, currentLabel) {
  const d = deck();
  const cabin = d.cabins.find(c=>c.id===cabinId);
  if (!cabin) return;
  const rowNum = cabin.startRow + rowIndex;
  const labels = getLabels(cabin);

  showCtx(e, `
    <button class="ctx-item" onclick="openRenameRow('${cabinId}',${rowIndex},'${currentLabel}');closeCtx()">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="12" x2="21" y2="12"/><path d="M9 5l7 7-7 7"/></svg>
      Rename Row
    </button>
    <div class="ctx-sep"></div>
    <button class="ctx-item" onclick="openZoneByRow(${rowNum},'${cabinId}');closeCtx()">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/></svg>
      Assign Zone to Row
    </button>
  `);
}

function showZoneCtx(e, zoneId, zoneName, zoneColor) {
  const swatches = ZONE_COLORS.map(c=>`
    <button onclick="changeZoneColor('${zoneId}','${c.value}');closeCtx()"
      style="width:20px;height:20px;border-radius:50%;background:${c.value};border:none;cursor:pointer;box-shadow:${c.value===zoneColor?'0 0 0 2px white,0 0 0 4px '+c.value:'none'}"
      title="${c.label}"></button>
  `).join('');
  showCtx(e, `
    <button class="ctx-item" onclick="openRenameZone('${zoneId}','${zoneName}');closeCtx()">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
      Rename Zone
    </button>
    <div class="ctx-sep"></div>
    <div class="ctx-sub-title">Color</div>
    <div style="display:flex;flex-wrap:wrap;gap:6px;padding:6px 12px">${swatches}</div>
    <div class="ctx-sep"></div>
    <button class="ctx-item danger" onclick="deleteZone('${zoneId}');closeCtx()">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
      Delete Zone
    </button>
  `);
}

function showLavCtx(e, lavId) {
  const d = deck();
  const lav = d.lavSections.find(l => l.id === lavId);
  const seats = lav ? (lav.seats || 1) : 1;
  showCtx(e, `
    <div class="ctx-sub-title">LAV Size (${seats} seat${seats!==1?'s':''})</div>
    <div style="display:flex;align-items:center;gap:8px;padding:6px 12px">
      <button class="ctx-item" style="padding:4px 10px;min-width:28px;justify-content:center;font-size:14px;font-weight:700"
        onclick="resizeLav('${lavId}',-1);closeCtx()" ${seats<=1?'disabled':''}>−</button>
      <span style="font-size:13px;font-weight:700;color:var(--gray-700);min-width:20px;text-align:center">${seats}</span>
      <button class="ctx-item" style="padding:4px 10px;min-width:28px;justify-content:center;font-size:14px;font-weight:700"
        onclick="resizeLav('${lavId}',1);closeCtx()" ${seats>=10?'disabled':''}>+</button>
    </div>
    <div class="ctx-sep"></div>
    <button class="ctx-item danger" onclick="deleteLavSection('${lavId}');closeCtx()">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
      Delete LAV Section
    </button>
  `);
}

function showExitCtx(e, exitId) {
  showCtx(e, `
    <button class="ctx-item danger" onclick="deleteExitSection('${exitId}');closeCtx()">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
      Delete Exit Section
    </button>
  `);
}

function showEmergencyExitCtx(e, exitId) {
  showCtx(e, `
    <button class="ctx-item danger" onclick="deleteEmergencyExit('${exitId}');closeCtx()">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
      Delete Emergency Exit
    </button>
  `);
}

function deleteEmergencyExit(id) {
  const d = deck();
  d.emergencyExits = d.emergencyExits.filter(e => e.id !== id);
  render();
}

function showWingCtx(e) {
  e.preventDefault();
  e.stopPropagation();
  showCtx(e, `
    <div class="ctx-sub-title">Wings</div>
    <button class="ctx-item" onclick="openModal('modal-add-wing');closeCtx()">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
      </svg>
      Edit Wings
    </button>
    <div class="ctx-sep"></div>
    <button class="ctx-item danger" onclick="deleteWings();closeCtx()">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="3 6 5 6 21 6"/>
        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/>
        <path d="M10 11v6M14 11v6"/>
      </svg>
      Delete Wings
    </button>
  `);
}

// ═════════════════════════════════════════════════════
//  ACTIONS
// ═════════════════════════════════════════════════════
function deleteSeat(id) {
  const d = deck();
  const targets = state.selectedSeats.has(id) ? [...state.selectedSeats] : [id];
  targets.forEach(sid => {
    const eq = d.seatConfig[sid];
    if (eq==='lav'||eq==='lav-occupied') {
      const [rowStr, col] = sid.split('-');
      const row = parseInt(rowStr);
      const cabin = d.cabins.find(c=>row>=c.startRow&&row<=c.endRow);
      if (cabin) deleteLavGroup(d.seatConfig, row, col, getLabels(cabin));
    } else {
      d.seatConfig[sid] = 'removed';
    }
  });
  state.selectedSeats.clear();
  render();
}

function setSeatEquipment(id, toolId) {
  const d = deck();
  const targets = state.selectedSeats.has(id) ? [...state.selectedSeats] : [id];
  targets.forEach(sid => {
    if (d.seatConfig[sid] === toolId) delete d.seatConfig[sid];
    else d.seatConfig[sid] = toolId;
  });
  state.selectedSeats.clear();
  render();
}

function reverseSeat(id) {
  const d = deck();
  const targets = state.selectedSeats.has(id) ? [...state.selectedSeats] : [id];
  const allRev = targets.every(sid => d.reversedSeats.includes(sid));
  if (allRev) d.reversedSeats = d.reversedSeats.filter(s=>!targets.includes(s));
  else { targets.forEach(sid=>{ if(!d.reversedSeats.includes(sid)) d.reversedSeats.push(sid); }); }
  render();
}

function deleteCabin(id) {
  const d = deck();
  d.cabins = d.cabins.filter(c=>c.id!==id);
  const result = recalcRows(d.cabins, d.seatConfig);
  const aux = remapAux(result.rowMap, d.zones, d.emergencyExits, d.reversedSeats);
  d.cabins = result.cabins;
  d.seatConfig = result.seatConfig;
  d.zones = aux.zones;
  d.emergencyExits = aux.emergencyExits;
  d.reversedSeats = aux.reversedSeats;
  state.selectedSeats.clear();
  render();
}

function deleteLavSection(id) {
  const d = deck();
  d.lavSections = d.lavSections.filter(l=>l.id!==id);
  render();
}

function deleteExitSection(id) {
  const d = deck();
  d.exitSections = d.exitSections.filter(e=>e.id!==id);
  render();
}

function addLavSection(position) {
  const d = deck();
  const existing = d.lavSections.filter(l=>l.position===position);
  if (existing.length >= 2) return;
  const align = existing.length === 0 ? 'center' : existing[0].alignment === 'left' ? 'right' : 'left';
  d.lavSections.push({id:uid(), position, seats:1, alignment: align});
  render();
}

function resizeLav(id, delta) {
  const d = deck();
  const lav = d.lavSections.find(l => l.id === id);
  if (!lav) return;
  lav.seats = Math.max(1, Math.min(10, (lav.seats || 1) + delta));
  render();
}

function addExitSection(position) {
  const d = deck();
  const existing = d.exitSections.filter(e=>e.position===position);
  if (existing.length >= 2) return;
  const align = existing.length===0 ? 'right' : existing[0].alignment==='right' ? 'left' : 'right';
  d.exitSections.push({id:uid(), position, alignment: align});
  render();
}

function deleteZone(id) {
  const d = deck();
  d.zones = d.zones.filter(z=>z.id!==id);
  render();
}

function changeZoneColor(id, color) {
  const d = deck();
  const z = d.zones.find(z=>z.id===id);
  if (z) { z.color = color; render(); }
}

function deleteWings() {
  deck().wings = null;
  render();
}

function attachSeatEvents() {
  const canvas = document.getElementById('map-canvas');
  const overlay = document.getElementById('sel-overlay');
  if (!canvas || !overlay) return;

  // Remove old listeners by replacing the element
  const newCanvas = canvas.cloneNode(false);
  // Move children
  while (canvas.firstChild) newCanvas.appendChild(canvas.firstChild);
  canvas.parentNode.replaceChild(newCanvas, canvas);

  let dragStart = null;

  newCanvas.addEventListener('mousedown', e => {
    // Only on canvas background (not on seats, buttons, etc.)
    if (state.draggingTool) return;
    if (e.button !== 0) return;
    if (e.target.closest('.seat-cell') || e.target.closest('.ctx-menu') ||
        e.target.closest('button') || e.target.closest('.tool-item')) return;

    // Deselect on plain click (no drag)
    dragStart = { x: e.clientX, y: e.clientY };
    let didDrag = false;

    const canvasRect = newCanvas.getBoundingClientRect();

    const onMove = ev => {
      const dx = ev.clientX - dragStart.x;
      const dy = ev.clientY - dragStart.y;
      if (!didDrag && Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
      didDrag = true;

      // Show overlay relative to canvas
      const x1 = Math.min(dragStart.x, ev.clientX) - canvasRect.left;
      const y1 = Math.min(dragStart.y, ev.clientY) - canvasRect.top;
      const w  = Math.abs(dx);
      const h  = Math.abs(dy);
      overlay.style.display = 'block';
      overlay.style.left   = x1 + 'px';
      overlay.style.top    = y1 + 'px';
      overlay.style.width  = w  + 'px';
      overlay.style.height = h  + 'px';
    };

    const onUp = ev => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup',   onUp);
      overlay.style.display = 'none';

      if (!didDrag) {
        // Plain click on canvas — deselect all
        state.selectedSeats.clear();
        updateSelectedBadge();
        render();
        return;
      }

      // Compute selection rect in viewport coords
      const selRect = {
        left:   Math.min(dragStart.x, ev.clientX),
        right:  Math.max(dragStart.x, ev.clientX),
        top:    Math.min(dragStart.y, ev.clientY),
        bottom: Math.max(dragStart.y, ev.clientY),
      };

      if (!e.shiftKey && !e.ctrlKey && !e.metaKey) state.selectedSeats.clear();

      // Hit-test every seat cell
      document.querySelectorAll('.seat-cell').forEach(cell => {
        if (cell.classList.contains('removed') || cell.classList.contains('lav-occupied')) return;
        const r = cell.getBoundingClientRect();
        const cx = (r.left + r.right) / 2;
        const cy = (r.top  + r.bottom) / 2;
        if (cx >= selRect.left && cx <= selRect.right &&
            cy >= selRect.top  && cy <= selRect.bottom) {
          const sid = cell.dataset.seatId;
          if (sid) state.selectedSeats.add(sid);
        }
      });

      updateSelectedBadge();
      render();
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup',   onUp);
  });
}

// ═════════════════════════════════════════════════════
//  TOOLBAR TABS & DECK
// ═════════════════════════════════════════════════════
function handleTab(tab) {
  const d = deck();
  if (tab === 'exit') {
    state.exitMode = !state.exitMode;
    document.getElementById('exit-tab').classList.toggle('active', state.exitMode);
    render();
    return;
  }
  if (tab === 'zones') {
    const mode = state.selectedSeats.size > 0 ? 'seats' : 'rows';
    openModal_AddZone(mode);
    return;
  } else if (tab === 'wing') {
    openModal('modal-add-wing');
    initWingModal();
    return;
  } else if (tab === 'emgexit') {
    openModal('modal-emgexit');
    document.getElementById('emgexit-row').value = '';
    document.getElementById('emgexit-error').style.display = 'none';
    return;
  } else {
    state.activeTab = tab === state.activeTab ? null : tab;
  }
  document.querySelectorAll('.tab-btn').forEach(b=>{
    b.classList.toggle('active', b.dataset.tab === state.activeTab);
  });
  render();
}

function switchDeck(n) {
  state.activeDeck = n;
  state.selectedSeats.clear();
  state.exitMode = false;
  document.querySelectorAll('.deck-btn').forEach(b=>b.classList.toggle('active', parseInt(b.dataset.deck)===n));
  render();
}

function addDeck2() {
  state.deck2Visible = true;
  document.getElementById('deck2-btn-wrap').style.display = '';
  document.getElementById('add-deck2-btn').style.display = 'none';
  switchDeck(2);
}

function removeDeck2() {
  state.deck2Visible = false;
  document.getElementById('deck2-btn-wrap').style.display = 'none';
  document.getElementById('add-deck2-btn').style.display = '';
  switchDeck(1);
}

// ═════════════════════════════════════════════════════
//  MODALS
// ═════════════════════════════════════════════════════
function openModal(id) {
  document.getElementById(id).classList.add('open');
}
function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}
function closeAllModals() {
  document.querySelectorAll('.modal-backdrop.open').forEach(m=>m.classList.remove('open'));
}
document.querySelectorAll('.modal-backdrop').forEach(bd => {
  bd.addEventListener('click', e => { if(e.target===bd) closeModal(bd.id); });
});

// ADD CABIN
function openAddCabin(position) {
  state.pendingCabinInsertIndex = position;
  const d = deck();
  const prevCabin = d.cabins[position - 1];
  const startRow = prevCabin ? prevCabin.endRow + 1 : 1;
  document.getElementById('cabin-row-from').value = startRow;
  document.getElementById('cabin-row-to').value = startRow + 9;
  document.getElementById('cabin-row-from').disabled = position > 0 && position < d.cabins.length;
  document.getElementById('cabin-type').value = 'Y - Economy';
  document.getElementById('cabin-format').value = '3-3';
  document.getElementById('cabin-row-error').style.display = 'none';
  document.getElementById('cabin-format-error').style.display = 'none';
  const isBetween = position > 0 && position < d.cabins.length;
  document.getElementById('cabin-modal-desc').textContent = isBetween
    ? 'Insert a new cabin. Rows update automatically.'
    : 'Add a new cabin to the aircraft.';
  openModal('modal-add-cabin');
}

function submitAddCabin() {
  const type = document.getElementById('cabin-type').value;
  const rowFrom = parseInt(document.getElementById('cabin-row-from').value);
  const rowTo = parseInt(document.getElementById('cabin-row-to').value);
  const fmt = document.getElementById('cabin-format').value.trim();
  let valid = true;

  if (!fmt || !/^\d+(-\d+)*$/.test(fmt)) {
    document.getElementById('cabin-format-error').textContent = 'Invalid format (e.g., 3-3, 2-4-2)';
    document.getElementById('cabin-format-error').style.display = '';
    valid = false;
  } else document.getElementById('cabin-format-error').style.display = 'none';

  if (isNaN(rowFrom) || isNaN(rowTo) || rowTo < rowFrom) {
    document.getElementById('cabin-row-error').textContent = 'Row To must be ≥ Row From';
    document.getElementById('cabin-row-error').style.display = '';
    valid = false;
  } else document.getElementById('cabin-row-error').style.display = 'none';

  if (!valid) return;

  const newCabin = {
    id: uid(), label: type, startRow: rowFrom, endRow: rowTo, seatFormat: fmt,
    seatSize: (type==='J - Business Class'||type==='F - First Class')?'lg':type==='W - Premium Economy'?'md':'sm'
  };

  const d = deck();
  const idx = state.pendingCabinInsertIndex ?? d.cabins.length;
  d.cabins.splice(idx, 0, newCabin);
  const result = recalcRows(d.cabins, d.seatConfig);
  const aux = remapAux(result.rowMap, d.zones, d.emergencyExits, d.reversedSeats);
  d.cabins = result.cabins;
  d.seatConfig = result.seatConfig;
  d.zones = aux.zones;
  d.emergencyExits = aux.emergencyExits;
  d.reversedSeats = aux.reversedSeats;
  d.lavSections = d.lavSections.map(l=>l.position>idx?{...l,position:l.position+1}:l);
  d.exitSections = d.exitSections.map(e=>e.position>idx?{...e,position:e.position+1}:e);

  closeModal('modal-add-cabin');
  render();
}

// EDIT CABIN
function openEditCabin(cabinId) {
  const d = deck();
  const cabin = d.cabins.find(c=>c.id===cabinId);
  if (!cabin) return;
  state.editingCabinId = cabinId;
  document.getElementById('edit-cabin-type').value = cabin.label;
  document.getElementById('edit-cabin-row-from').value = cabin.startRow;
  document.getElementById('edit-cabin-row-to').value = cabin.endRow;
  document.getElementById('edit-cabin-format').value = cabin.seatFormat;
  document.getElementById('edit-cabin-row-error').style.display = 'none';
  document.getElementById('edit-cabin-format-error').style.display = 'none';
  openModal('modal-edit-cabin');
}

function submitEditCabin() {
  const d = deck();
  const cabin = d.cabins.find(c=>c.id===state.editingCabinId);
  if (!cabin) return;
  const type = document.getElementById('edit-cabin-type').value;
  const rowFrom = parseInt(document.getElementById('edit-cabin-row-from').value);
  const rowTo = parseInt(document.getElementById('edit-cabin-row-to').value);
  const fmt = document.getElementById('edit-cabin-format').value.trim();
  let valid = true;
  if (!fmt || !/^\d+(-\d+)*$/.test(fmt)) {
    document.getElementById('edit-cabin-format-error').textContent = 'Invalid format';
    document.getElementById('edit-cabin-format-error').style.display = '';
    valid = false;
  } else document.getElementById('edit-cabin-format-error').style.display = 'none';
  if (isNaN(rowFrom)||isNaN(rowTo)||rowTo<rowFrom) {
    document.getElementById('edit-cabin-row-error').textContent = 'Row To must be ≥ Row From';
    document.getElementById('edit-cabin-row-error').style.display = '';
    valid = false;
  } else document.getElementById('edit-cabin-row-error').style.display = 'none';
  if (!valid) return;
  Object.assign(cabin, {label:type, startRow:rowFrom, endRow:rowTo, seatFormat:fmt});
  const result = recalcRows(d.cabins, d.seatConfig);
  const aux = remapAux(result.rowMap, d.zones, d.emergencyExits, d.reversedSeats);
  d.cabins = result.cabins; d.seatConfig = result.seatConfig;
  d.zones = aux.zones; d.emergencyExits = aux.emergencyExits; d.reversedSeats = aux.reversedSeats;
  closeModal('modal-edit-cabin');
  render();
}

// ═════════════════════════════════════════════════════
//  ADD ZONE  (row-range OR seat-selection)
// ═════════════════════════════════════════════════════
// state flag: 'seats' | 'rows'
state.zoneMode = 'seats';
state.zoneByRowNum = null; // if opened via "Assign Zone to Row"

function openModal_AddZone(mode) {
  mode = mode || (state.selectedSeats.size > 0 ? 'seats' : 'rows');
  state.zoneMode = mode;

  // Populate color swatches
  const swatchContainer = document.getElementById('zone-color-swatches');
  swatchContainer.innerHTML = ZONE_COLORS.map(c=>`
    <button class="swatch${c.value===state.zoneSelectedColor?' active':''}"
      style="background:${c.value}" title="${c.label}"
      onclick="selectZoneColor('${c.value}',this)">
    </button>
  `).join('');

  document.getElementById('zone-name').value = '';
  document.getElementById('zone-name-error').style.display = 'none';
  document.getElementById('zone-row-error').style.display = 'none';

  if (mode === 'seats') {
    // Hide row range, show seat count
    document.getElementById('zone-row-range-wrap').style.display = 'none';
    document.getElementById('zone-seat-count-wrap').style.display = '';
    document.getElementById('zone-seat-count').textContent =
      `${state.selectedSeats.size} seat${state.selectedSeats.size!==1?'s':''} selected`;
    document.getElementById('zone-modal-desc').textContent =
      'Name and color the zone for your selected seats.';
  } else {
    // Show row range
    document.getElementById('zone-row-range-wrap').style.display = '';
    document.getElementById('zone-seat-count-wrap').style.display = 'none';
    document.getElementById('zone-modal-desc').textContent =
      'Select a row range and assign a zone name and color.';

    // Pre-fill if opened via row right-click
    const d = deck();
    const minRow = d.cabins[0]?.startRow ?? 1;
    const maxRow = d.cabins[d.cabins.length-1]?.endRow ?? minRow;
    if (state.zoneByRowNum !== null) {
      document.getElementById('zone-row-from').value = state.zoneByRowNum;
      document.getElementById('zone-row-to').value = state.zoneByRowNum;
    } else {
      document.getElementById('zone-row-from').value = minRow;
      document.getElementById('zone-row-to').value = maxRow;
    }
    // Update seat count preview live
    updateZoneRowPreview();
    document.getElementById('zone-row-from').oninput = updateZoneRowPreview;
    document.getElementById('zone-row-to').oninput = updateZoneRowPreview;
  }

  openModal('modal-add-zone');
}

function updateZoneRowPreview() {
  const d = deck();
  const from = parseInt(document.getElementById('zone-row-from').value);
  const to   = parseInt(document.getElementById('zone-row-to').value);
  if (isNaN(from) || isNaN(to) || to < from) return;
  let count = 0;
  for (const cab of d.cabins) {
    const fRow = Math.max(cab.startRow, from);
    const tRow = Math.min(cab.endRow,   to);
    if (fRow > tRow) continue;
    const labels = getLabels(cab);
    count += (tRow - fRow + 1) * labels.length;
  }
  const el = document.getElementById('zone-seat-count');
  if (el) { el.textContent = `${count} seat${count!==1?'s':''} will be included`; }
  document.getElementById('zone-seat-count-wrap').style.display = '';
}

function selectZoneColor(val, btn) {
  state.zoneSelectedColor = val;
  document.querySelectorAll('#zone-color-swatches .swatch').forEach(s=>s.classList.remove('active'));
  btn.classList.add('active');
}

function submitAddZone() {
  const name = document.getElementById('zone-name').value.trim();
  if (!name) {
    document.getElementById('zone-name-error').textContent = 'Zone name is required';
    document.getElementById('zone-name-error').style.display = '';
    return;
  }

  const d = deck();
  let seatIds = [];

  if (state.zoneMode === 'rows') {
    const from = parseInt(document.getElementById('zone-row-from').value);
    const to   = parseInt(document.getElementById('zone-row-to').value);
    if (isNaN(from) || isNaN(to) || to < from) {
      document.getElementById('zone-row-error').textContent = 'Enter a valid row range';
      document.getElementById('zone-row-error').style.display = '';
      return;
    }
    document.getElementById('zone-row-error').style.display = 'none';
    for (const cab of d.cabins) {
      const fRow = Math.max(cab.startRow, from);
      const tRow = Math.min(cab.endRow,   to);
      if (fRow > tRow) continue;
      const labels = getLabels(cab);
      for (let r = fRow; r <= tRow; r++) {
        labels.forEach(col => seatIds.push(`${r}-${col}`));
      }
    }
  } else {
    seatIds = [...state.selectedSeats];
  }

  if (seatIds.length === 0) {
    document.getElementById('zone-name-error').textContent = 'No seats to assign';
    document.getElementById('zone-name-error').style.display = '';
    return;
  }

  d.zones.push({ id: uid(), name, color: state.zoneSelectedColor, seatIds });
  state.selectedSeats.clear();
  state.zoneByRowNum = null;
  closeModal('modal-add-zone');
  render();
}

// Open zone from row right-click
function openZoneByRow(rowNum, cabinId) {
  state.zoneByRowNum = rowNum;
  openModal_AddZone('rows');
}

// WING
function initWingModal() {
  const d = deck();
  const w = d.wings;
  const minRow = d.cabins[0]?.startRow ?? 1;
  const maxRow = d.cabins[d.cabins.length-1]?.endRow ?? 1;
  const mid = Math.floor((minRow+maxRow)/2);
  document.getElementById('wing-lf').value = w?.leftFromRow ?? mid-1;
  document.getElementById('wing-lt').value = w?.leftToRow ?? mid+1;
  document.getElementById('wing-rf').value = w?.rightFromRow ?? mid-1;
  document.getElementById('wing-rt').value = w?.rightToRow ?? mid+1;
  document.getElementById('wing-height').value = w?.height ?? 28;
  ['wing-left-error','wing-right-error','wing-height-error'].forEach(id=>document.getElementById(id).style.display='none');
}

function submitAddWing() {
  const lf=parseInt(document.getElementById('wing-lf').value);
  const lt=parseInt(document.getElementById('wing-lt').value);
  const rf=parseInt(document.getElementById('wing-rf').value);
  const rt=parseInt(document.getElementById('wing-rt').value);
  const h=parseInt(document.getElementById('wing-height').value);
  let valid=true;
  if(isNaN(lf)||isNaN(lt)||lt<lf){document.getElementById('wing-left-error').textContent='Invalid range';document.getElementById('wing-left-error').style.display='';valid=false;}else document.getElementById('wing-left-error').style.display='none';
  if(isNaN(rf)||isNaN(rt)||rt<rf){document.getElementById('wing-right-error').textContent='Invalid range';document.getElementById('wing-right-error').style.display='';valid=false;}else document.getElementById('wing-right-error').style.display='none';
  if(isNaN(h)||h<10||h>100){document.getElementById('wing-height-error').textContent='Height 10–100';document.getElementById('wing-height-error').style.display='';valid=false;}else document.getElementById('wing-height-error').style.display='none';
  if(!valid)return;
  deck().wings={leftFromRow:lf,leftToRow:lt,rightFromRow:rf,rightToRow:rt,height:h};
  closeModal('modal-add-wing');
  render();
}

// EMERGENCY EXIT
function submitEmgExit() {
  const rowVal = parseInt(document.getElementById('emgexit-row').value);
  const d = deck();
  const inCabin = d.cabins.some(c=>rowVal>=c.startRow&&rowVal<=c.endRow);
  if (isNaN(rowVal)||!inCabin) {
    document.getElementById('emgexit-error').textContent = inCabin?'Invalid row':'Row not in any cabin';
    document.getElementById('emgexit-error').style.display = '';
    return;
  }
  document.getElementById('emgexit-error').style.display = 'none';
  // Clear seats in that row
  const cabin = d.cabins.find(c=>rowVal>=c.startRow&&rowVal<=c.endRow);
  if (cabin) {
    getLabels(cabin).forEach(col => { delete d.seatConfig[`${rowVal}-${col}`]; });
  }
  d.emergencyExits.push({id:uid(), row:rowVal});
  closeModal('modal-emgexit');
  render();
}

// RENAME
function openRenameCol(cabinId, col) {
  state.pendingRenameType = 'col';
  state.pendingRenameData = {cabinId, col};
  document.getElementById('rename-title').textContent = 'Rename Column Label';
  document.getElementById('rename-desc').textContent = 'Enter a new label for this column.';
  document.getElementById('rename-input').value = col;
  openModal('modal-rename');
}

function openRenameRow(cabinId, rowIndex, currentLabel) {
  state.pendingRenameType = 'row';
  state.pendingRenameData = {cabinId, rowIndex};
  document.getElementById('rename-title').textContent = 'Rename Row Label';
  document.getElementById('rename-desc').textContent = 'Enter a new label for this row.';
  document.getElementById('rename-input').value = currentLabel;
  openModal('modal-rename');
}

function openRenameZone(zoneId, currentName) {
  state.pendingRenameType = 'zone';
  state.pendingRenameData = {zoneId};
  document.getElementById('rename-title').textContent = 'Rename Zone';
  document.getElementById('rename-desc').textContent = 'Enter a new name for this zone.';
  document.getElementById('rename-input').value = currentName;
  openModal('modal-rename');
}

function submitRename() {
  const val = document.getElementById('rename-input').value.trim();
  if (!val) return;
  const d = deck();
  if (state.pendingRenameType === 'col') {
    const {cabinId, col} = state.pendingRenameData;
    const cabin = d.cabins.find(c=>c.id===cabinId);
    if (cabin) {
      const labels = getLabels(cabin).slice();
      const ci = labels.indexOf(col);
      if (ci !== -1) { labels[ci] = val; cabin.customLabels = labels; }
    }
  } else if (state.pendingRenameType === 'row') {
    const {cabinId, rowIndex} = state.pendingRenameData;
    const cabin = d.cabins.find(c=>c.id===cabinId);
    if (cabin) {
      const numRows = cabin.endRow - cabin.startRow + 1;
      const labels = cabin.customRowLabels && cabin.customRowLabels.length===numRows
        ? [...cabin.customRowLabels]
        : Array.from({length:numRows},(_,i)=>String(cabin.startRow+i).padStart(2,'0'));
      labels[rowIndex] = val;
      cabin.customRowLabels = labels;
    }
  } else if (state.pendingRenameType === 'zone') {
    const {zoneId} = state.pendingRenameData;
    const z = d.zones.find(z=>z.id===zoneId);
    if (z) z.name = val;
  }
  closeModal('modal-rename');
  render();
}
document.getElementById('rename-input').addEventListener('keydown', e=>{ if(e.key==='Enter') submitRename(); });

// ═════════════════════════════════════════════════════
//  SAVE & DRAFTS
// ═════════════════════════════════════════════════════
function saveAircraft() {
  const d = deck();

  const details = {
    aircraftType: document.getElementById('aircraft-type').value ||
      (document.getElementById('aircraft-type-display') ? document.getElementById('aircraft-type-display').textContent : ''),
    registrationNo: document.getElementById('reg-no').value.trim(),
    status: document.getElementById('aircraft-status').value,
    jumpSeats: document.getElementById('jump-seats').value.trim()
  };

  if (d.cabins.length && !d.emergencyExits.length &&
      !confirm('No emergency exit rows are defined on this deck.\nA seat map normally needs at least one emergency exit row. Save anyway?')) return;
  if (!state.decks[1].cabins.length && !state.decks[2].cabins.length &&
      !confirm('No cabins have been defined. Save an empty seat map anyway?')) return;
  const {total, available} = computeStats();
  const entry = {
    id: uid(), createdAt: Date.now(), updatedAt: Date.now(),
    details, totalSeats: total, availableSeats: available,
    deck1: JSON.parse(JSON.stringify(state.decks[1])),
    deck2: JSON.parse(JSON.stringify(state.decks[2]))
  };

  // Persist per aircraft ID
  const itemId = window._editingItemId;
  if (itemId != null) {
    // Save config keyed by this aircraft's unique ID
    saveConfigForId(itemId, entry);

    // Save row overrides (reg no, status, jump seats)
    saveRowOverride(itemId, {
      aircraftCode:   details.registrationNo || '',
      row13Available: (filteredData[window._editingRowIndex]||{}).row13Available ?? true,
      status:         details.status || '',
      jumpSeats:      details.jumpSeats || ''
    });

    // Update in-memory data
    const row = filteredData[window._editingRowIndex];
    if (row) {
      if (details.registrationNo) row.aircraftCode = details.registrationNo;
      row.status    = details.status;
      row.jumpSeats = details.jumpSeats;
      row._savedConfig = entry;
    }
    const mainIdx = initialSeatConfigData.findIndex(i => i.id === itemId);
    if (mainIdx > -1) {
      if (details.registrationNo) initialSeatConfigData[mainIdx].aircraftCode = details.registrationNo;
      initialSeatConfigData[mainIdx].status    = details.status;
      initialSeatConfigData[mainIdx].jumpSeats = details.jumpSeats;
      initialSeatConfigData[mainIdx]._savedConfig = entry;
    }
    // Log activity
    if (typeof activityLogs !== 'undefined') {
      const now = new Date();
      const ts = now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0')+
                 ' '+String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0')+':'+String(now.getSeconds()).padStart(2,'0');
      activityLogs.unshift({time:ts, action:'Configuration Updated', details:`Saved seat map for ${details.aircraftType} (${details.registrationNo||'—'}) — ${total} seats`, user:'Admin User'});
    }
  }

  // Re-render table so the View Seat Map button updates instantly
  if (typeof renderTable === 'function') renderTable();
  showTableView();
}

function clearAll() {
  if (!confirm('Clear all configuration for this aircraft?')) return;
  state.decks[1] = emptyDeck();
  state.decks[2] = emptyDeck();
  state.selectedSeats.clear();
  render();
}

// DRAFTS
function openDraftsModal() {
  renderDraftsList();
  document.getElementById('new-draft-name').value = '';
  openModal('modal-drafts');
}

function renderDraftsList() {
  const list = document.getElementById('drafts-list');
  if (state.drafts.length === 0) {
    list.innerHTML = '<p style="text-align:center;color:var(--gray-400);font-size:13px;padding:16px 0">No saved drafts yet.</p>';
    return;
  }
  list.innerHTML = state.drafts.map(d=>`
    <div class="draft-item" onclick="loadDraft('${d.id}')">
      <div>
        <div class="draft-name">${d.name}</div>
        <div class="draft-meta">${new Date(d.updatedAt).toLocaleString()}</div>
      </div>
      <div class="draft-actions">
        <button class="icon-btn" title="Delete" onclick="deleteDraft(event,'${d.id}')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
        </button>
      </div>
    </div>
  `).join('');
}

function saveNewDraft() {
  const name = document.getElementById('new-draft-name').value.trim();
  if (!name) return;
  state.drafts.unshift({
    id: uid(), name, updatedAt: Date.now(),
    deck1: JSON.parse(JSON.stringify(state.decks[1])),
    deck2: JSON.parse(JSON.stringify(state.decks[2]))
  });
  localStorage.setItem('aircraft-drafts', JSON.stringify(state.drafts));
  renderDraftsList();
  renderDraftsCount();
  document.getElementById('new-draft-name').value = '';
}

function loadDraft(id) {
  const d = state.drafts.find(x=>x.id===id);
  if (!d) return;
  state.decks[1] = JSON.parse(JSON.stringify(d.deck1));
  state.decks[2] = JSON.parse(JSON.stringify(d.deck2));
  state.selectedSeats.clear();
  closeModal('modal-drafts');
  render();
}

function deleteDraft(e, id) {
  e.stopPropagation();
  state.drafts = state.drafts.filter(d=>d.id!==id);
  localStorage.setItem('aircraft-drafts', JSON.stringify(state.drafts));
  renderDraftsList();
  renderDraftsCount();
}

document.getElementById('drafts-btn').onclick = openDraftsModal;

// ═════════════════════════════════════════════════════
//  ZONE DIALOG TRIGGER FROM TOOLBAR
// ═════════════════════════════════════════════════════

// Fix zone tab to call openModal_AddZone correctly
document.querySelector('[data-tab="zones"]').onclick = (e) => {
  const mode = state.selectedSeats.size > 0 ? 'seats' : 'rows';
  openModal_AddZone(mode);
};

// ═════════════════════════════════════════════════════
//  LOAD DRAFTS FROM STORAGE
// ═════════════════════════════════════════════════════
(function init() {
  try {
    const raw = localStorage.getItem('aircraft-drafts');
    if (raw) state.drafts = JSON.parse(raw) || [];
  } catch(e){}
  // render() will be called when the config panel is opened via showConfigPanel()
  // but also render now if the panel is already visible
  if (document.getElementById('ac-config-panel') && document.getElementById('ac-config-panel').style.display !== 'none') {
    render();
  }
  if (typeof ResizeObserver !== 'undefined') {
    const wrapper = document.getElementById('cabins-wrapper');
    if (wrapper) new ResizeObserver(() => syncAircraftHead()).observe(wrapper);
  }
  window.addEventListener('resize', syncAircraftHead);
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
