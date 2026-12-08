/* Period column: start + end date in one cell, with the length in days and a live status (running / upcoming / ended) */
window.periodCell = function (s, e) {
    var M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    function P(d) { var a = String(d).split('-'); return new Date(+a[2], a[1] - 1, +a[0]); }
    var ds = P(s), de = P(e);
    if (isNaN(ds) || isNaN(de)) return '<td class="period-cell">' + s + ' \u2013 ' + e + '</td>';
    var t = new Date(); t.setHours(0, 0, 0, 0);
    var days = Math.round((de - ds) / 864e5) + 1, chip;
    if (t < ds) { var n = Math.round((ds - t) / 864e5); chip = ['upcoming', 'Starts in ' + n + 'd']; }
    else if (t > de) chip = ['ended', 'Ended'];
    else { var left = Math.round((de - t) / 864e5); chip = ['running', left === 0 ? 'Last day' : 'Running \u00b7 ' + left + 'd left']; }
    return '<td class="period-cell" title="' + days + ' day' + (days === 1 ? '' : 's') + '"><div class="period">' +
        '<div class="pr"><span class="pl">From</span><b>' + s + '</b></div><div class="pr"><span class="pl">To</span><b>' + e + '</b></div>' +
        '</div></td>';
};
;

                (function () {
                    function upd(id) { var t = document.getElementById(id), c = document.querySelector('[data-gds-count="' + id + '"]'); if (!t || !c) return; c.textContent = t.value.length + ' / 250'; c.classList.toggle('near', t.value.length >= 225); }
                    ['gdsPublicationComment', 'gdsBookingComment'].forEach(function (id) {
                        var t = document.getElementById(id); if (!t) return;
                        t.addEventListener('input', function () { upd(id); });
                        upd(id); window.addEventListener('load', function () { upd(id); setTimeout(function () { upd(id); }, 600); });
                    });
                })();
;

        const FLIGHT_DATA_STORAGE_KEY = 'flight_schedules_data';
        const HISTORY_DATA_STORAGE_KEY = 'flight_history_data';
        const aircraftTypes = [{code:"333",name:"Airbus A330-300"},{code:"738",name:"Boeing 737-800"},{code:"AT7",name:"ATR 72-600"},{code:"DH4",name:"Dash 8-Q400"},{code:"32N",name:"Airbus A320neo"}];
        
        let flightHistory = {};
        
        function generateUSBAId() {
            const randomDigits = Math.floor(10000 + Math.random() * 90000);
            return `USBA-${randomDigits}`;
        }
        
        function getCurrentUserWithId() {
            const users = [
                { name: 'Admin User', role: 'Admin' },
                { name: 'Super Admin', role: 'Super Admin' },
                { name: 'John Doe (Operations)', role: 'User' },
                { name: 'Sarah Smith (Revenue)', role: 'User' }
            ];
            const selected = users[Math.floor(Math.random() * users.length)];
            return { fullName: selected.name, userId: generateUSBAId(), role: selected.role };
        }
        
        function addHistoryEntry(flightId, action, remarks) {
            if (!flightHistory[flightId]) flightHistory[flightId] = [];
            const userInfo = getCurrentUserWithId();
            flightHistory[flightId].unshift({
                date: new Date().toLocaleString(),
                ts: new Date().toISOString(),
                type: /offer template|nesting/i.test(action || '') ? 'nesting' : 'flight',
                action: action,
                user: userInfo.fullName,
                userId: userInfo.userId,
                userRole: userInfo.role,
                remarks: remarks || 'No remarks provided'
            });
            if (flightHistory[flightId].length > 20) flightHistory[flightId] = flightHistory[flightId].slice(0, 20);
            localStorage.setItem(HISTORY_DATA_STORAGE_KEY, JSON.stringify(flightHistory));
        }
        
        function ensureAllFlightsHaveHistory(flights) {
            flights.forEach(flight => {
                const flightNum = flight.flightNumber;
                if (!flightHistory[flightNum] || flightHistory[flightNum].length === 0) {
                    const randomUser = ['Admin User', 'Super Admin', 'John Doe (Operations)', 'Sarah Smith (Revenue)'][Math.floor(Math.random() * 4)];
                    const randomRole = randomUser === 'Super Admin' ? 'Super Admin' : (randomUser === 'Admin User' ? 'Admin' : 'User');
                    flightHistory[flightNum] = [{
                        date: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toLocaleString(),
                        action: "Flight schedule created",
                        user: randomUser,
                        userId: generateUSBAId(),
                        userRole: randomRole,
                        remarks: "Initial schedule creation"
                    }];
                    const additionalCount = Math.floor(Math.random() * 3) + 1;
                    const actions = ["Flight status updated","Sales status changed","Web check-in toggled","Schedule validity extended","Operating days modified"];
                    const usersList = [{ name: 'Admin User', role: 'Admin' },{ name: 'Super Admin', role: 'Super Admin' },{ name: 'John Doe (Operations)', role: 'User' },{ name: 'Sarah Smith (Revenue)', role: 'User' }];
                    for (let i = 0; i < additionalCount; i++) {
                        const randUser = usersList[Math.floor(Math.random() * usersList.length)];
                        flightHistory[flightNum].push({
                            date: new Date(Date.now() - Math.random() * 15 * 24 * 60 * 60 * 1000).toLocaleString(),
                            action: actions[Math.floor(Math.random() * actions.length)],
                            user: randUser.name,
                            userId: generateUSBAId(),
                            userRole: randUser.role,
                            remarks: `Automated update: ${actions[Math.floor(Math.random() * actions.length)].toLowerCase()}`
                        });
                    }
                    flightHistory[flightNum].sort((a, b) => new Date(b.date) - new Date(a.date));
                }
            });
            localStorage.setItem(HISTORY_DATA_STORAGE_KEY, JSON.stringify(flightHistory));
        }
        
        // Adds a sample "Nesting template modification" event to schedules that have none (kept in the same history store)
        function ensureNestingHistory(flights) {
            const templates = [{n:'CGP 2024',id:238},{n:'JSR 2024',id:239},{n:'CGP-Domestic BOEING',id:202},{n:'BS201 INTL DAC CCU',id:206}];
            const people = [
                { name: 'Tanni Nishat Tasnim', id: 'tanni7196', role: 'User' },
                { name: 'Rizu Rizuana Hasan', id: 'rizu7195', role: 'User' },
                { name: 'Admin User', id: 'admin7001', role: 'Admin' }
            ];
            let changed = false;
            flights.forEach((f, i) => {
                const list = flightHistory[f.flightNumber] || (flightHistory[f.flightNumber] = []);
                if (list.some(h => h.type === 'nesting')) return;
                if (i % 3 === 2) return;   // leave some schedules without one
                const tpl = templates[i % templates.length], who = people[i % people.length];
                const num = parseInt(String(f.flightNumber).replace(/\D/g, ''), 10) || 0;
                const pair = String(f.route || '').replace(/[^A-Z]/g, '');
                const when = new Date(Date.now() - (2 + (i * 3) % 25) * 86400000 - (i * 977) * 1000);
                list.push({
                    date: when.toLocaleString(), ts: when.toISOString(), type: 'nesting',
                    action: 'Offer template link modified', user: who.name, userId: who.id, userRole: who.role,
                    remarks: "Offer template/Flight schedule link modified: '" + tpl.n + "' (id:" + tpl.id + ") => '" + tpl.n + "' (id:" + tpl.id + ") applied on " + num + " (id:" + (18315 + num) + ") on City pair " + pair + "\nThe manually edited offer has been overwritten"
                });
                changed = true;
            });
            if (changed) localStorage.setItem(HISTORY_DATA_STORAGE_KEY, JSON.stringify(flightHistory));
        }

        function loadHistoryData() {
            const stored = localStorage.getItem(HISTORY_DATA_STORAGE_KEY);
            flightHistory = stored ? JSON.parse(stored) : {};
        }
        
        const generateExpandedFlightData = () => {
            // 30 schedules: 15 domestic + 15 international (50 / 50), flown by ATR 72-600, Boeing 737-800 and Airbus A330-300 only
            const B738 = 'Boeing 737-800', A333 = 'Airbus A330-300', ATR72 = 'ATR 72 - 600';
            // [flight, route, departure HH:MM, block minutes, aircraft, registration]
            const domestic = [
                ['BS101', 'DAC → CXB', '07:00', 55, B738, 'S2-AJA'], ['BS102', 'CXB → DAC', '17:00', 55, B738, 'S2-AJA'],
                ['BS131', 'DAC → CGP', '09:00', 45, ATR72, 'S2-AKG'], ['BS132', 'CGP → DAC', '10:30', 45, ATR72, 'S2-AKG'],
                ['BS141', 'DAC → JSR', '11:00', 40, ATR72, 'S2-AKH'], ['BS142', 'JSR → DAC', '12:30', 40, ATR72, 'S2-AKH'],
                ['BS151', 'DAC → ZYL', '15:00', 50, ATR72, 'S2-AKI'], ['BS152', 'ZYL → DAC', '16:30', 50, ATR72, 'S2-AKI'],
                ['BS161', 'DAC → BZL', '08:00', 45, ATR72, 'S2-AKJ'], ['BS162', 'BZL → DAC', '09:30', 45, ATR72, 'S2-AKJ'],
                ['BS171', 'DAC → RJH', '13:00', 50, ATR72, 'S2-AKK'], ['BS172', 'RJH → DAC', '14:30', 50, ATR72, 'S2-AKK'],
                ['BS181', 'DAC → SPD', '18:00', 60, ATR72, 'S2-AKL'], ['BS182', 'SPD → DAC', '19:45', 60, ATR72, 'S2-AKL'],
                ['BS103', 'DAC → CXB', '14:00', 55, B738, 'S2-AJB']
            ];
            const international = [
                ['BS201', 'DAC → CCU', '08:00', 60, B738, 'S2-AJC'], ['BS202', 'CCU → DAC', '10:00', 60, B738, 'S2-AJC'],
                ['BS211', 'DAC → KTM', '12:30', 105, B738, 'S2-AJD'], ['BS212', 'KTM → DAC', '15:00', 105, B738, 'S2-AJD'],
                ['BS221', 'DAC → DEL', '09:30', 165, B738, 'S2-AJE'], ['BS222', 'DEL → DAC', '13:00', 165, B738, 'S2-AJE'],
                ['BS231', 'DAC → MAA', '06:30', 180, B738, 'S2-AJG'], ['BS232', 'MAA → DAC', '10:00', 180, B738, 'S2-AJG'],
                ['BS307', 'DAC → SIN', '23:00', 270, A333, 'S2-ALA'], ['BS308', 'SIN → DAC', '08:30', 270, A333, 'S2-ALA'],
                ['BS313', 'DAC → KUL', '22:00', 240, A333, 'S2-ALB'], ['BS314', 'KUL → DAC', '07:00', 240, A333, 'S2-ALB'],
                ['BS341', 'DAC → DXB', '02:30', 330, A333, 'S2-ALA'], ['BS342', 'DXB → DAC', '09:30', 330, A333, 'S2-ALD'],
                ['BS351', 'DAC → JED', '00:30', 420, A333, 'S2-ALB']
            ];
            const pad2 = n => String(n).padStart(2, '0');
            const span = (h, m, b) => { const t = h * 60 + m, e = t + b; return pad2(h) + ':' + pad2(m) + ' → ' + pad2(Math.floor(e / 60) % 24) + ':' + pad2(e % 60) + ' LT'; };
            // validity periods: current season (running), next winter season (upcoming), earlier season (ended), a short season
            const periods = [['28-03-2026', '24-10-2026'], ['25-10-2026', '27-03-2027'], ['01-09-2026', '31-12-2026'], ['01-01-2026', '30-09-2026'], ['01-10-2026', '31-01-2027']];
            const dayPatterns = [['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'], ['Mo', 'We', 'Fr', 'Su'], ['Tu', 'Th', 'Sa'], ['Mo', 'Tu', 'We', 'Th', 'Fr'], ['Mo', 'Tu', 'Th', 'Fr', 'Sa', 'Su'], ['Fr', 'Sa', 'Su'], ['Mo', 'We', 'Th']];
            const baseData = [];
            for (let i = 0; i < 15; i++) {
                [international[i], domestic[i]].forEach((r, k) => {
                    const n = baseData.length, p = periods[n % periods.length], hm = r[2].split(':');
                    const ended = p[1] === '30-09-2026';
                    baseData.push({
                        flightNumber: r[0], route: r[1], time: span(+hm[0], +hm[1], r[3]),
                        aircraftName: r[4], aircraftReg: r[5],
                        operatingDays: k === 0 && n % 3 === 0 ? dayPatterns[0] : dayPatterns[n % dayPatterns.length],
                        startDate: p[0], endDate: p[1],
                        flightStatus: ended || n % 7 === 3 ? 'inactive' : 'active',
                        salesStatus: ended || n % 7 === 3 ? 'close' : (n % 5 === 4 ? 'close' : 'open'),
                        webCheckinStatus: ended || n % 7 === 3 ? 'off' : (n % 4 === 3 ? 'off' : 'on'),
                        publishStatus: 'unpublished'
                    });
                });
            }
            // Sample data split: 60% Published, 40% Draft
            baseData.forEach((d, i) => { d.publishStatus = (i % 5) < 3 ? "published" : "unpublished"; });
            return baseData;
        };
        
        const initialFlightData = generateExpandedFlightData();
        
        // Fleet from the Inventory dashboard (Aircraft Available). Every schedule must use one of these aircraft.
        const FLEET = [
            {type:'Airbus A330-300',reg:'S2-AGA',seats:436},{type:'Airbus A330-300',reg:'S2-AGB',seats:436},
            {type:'Boeing 737-800',reg:'S2-AHA',seats:162},{type:'Boeing 737-800',reg:'S2-AHB',seats:162},{type:'Boeing 737-800',reg:'S2-AHC',seats:162},{type:'Boeing 737-800',reg:'S2-AHD',seats:162},{type:'Boeing 737-800',reg:'S2-AHE',seats:162},{type:'Boeing 737-800',reg:'S2-AHG',seats:162},{type:'Boeing 737-800',reg:'S2-AHH',seats:162},
            {type:'ATR 72-600',reg:'S2-AKA',seats:70},{type:'ATR 72-600',reg:'S2-AKB',seats:70},{type:'ATR 72-600',reg:'S2-AKC',seats:70},{type:'ATR 72-600',reg:'S2-AKD',seats:70},{type:'ATR 72-600',reg:'S2-AKE',seats:70},{type:'ATR 72-600',reg:'S2-AKF',seats:70},
            {type:'Dash 8-Q400',reg:'S2-AJA',seats:76},{type:'Dash 8-Q400',reg:'S2-AJB',seats:76},
            {type:'Airbus A320neo',reg:'S2-ANA',seats:81},
            /* aircraft offered in the Aircraft dropdown of the schedule form */
            {type:'Airbus A320',reg:'HS-SXA',seats:180},{type:'Airbus A330-300',reg:'S2-ALA',seats:436},{type:'Airbus A330-300',reg:'S2-ALB',seats:436},{type:'Airbus A330-300',reg:'S2-ALD',seats:436},
            {type:'ATR 72 - 600',reg:'S2-AKG',seats:70},{type:'ATR 72 - 600',reg:'S2-AKH',seats:70},{type:'ATR 72 - 600',reg:'S2-AKI',seats:70},{type:'ATR 72 - 600',reg:'S2-AKJ',seats:70},{type:'ATR 72 - 600',reg:'S2-AKK',seats:70},{type:'ATR 72 - 600',reg:'S2-AKL',seats:70},{type:'ATR 72 - 600',reg:'S2-AKM',seats:70},{type:'ATR 72 - 600',reg:'S2-AKO',seats:70},{type:'ATR 72 - 600',reg:'S2-AKP',seats:70},{type:'ATR 72 - 600',reg:'S2-AKQ',seats:70},
            {type:'Boeing 737-800',reg:'S2-AJF',seats:162},{type:'Boeing 737-800',reg:'9H-SAU',seats:162},{type:'Boeing 737-800',reg:'S2-AJA',seats:162},{type:'Boeing 737-800',reg:'S2-AJB',seats:162},{type:'Boeing 737-800',reg:'S2-AJC',seats:162},{type:'Boeing 737-800',reg:'S2-AJD',seats:162},{type:'Boeing 737-800',reg:'S2-AJE',seats:162},{type:'Boeing 737-800',reg:'S2-AJG',seats:162},{type:'Boeing 737-800',reg:'S2-AJH',seats:162},{type:'Boeing 737-800',reg:'UR-SQB',seats:162},
            {type:'DHC8-Q400',reg:'S2-AGU',seats:76},{type:'DHC8-Q400',reg:'S2-AGV',seats:76},{type:'DHC8-Q400',reg:'S2-AGW',seats:76},{type:'DHC8-Q400',reg:'S2-AGX',seats:76},{type:'DHC8-Q400',reg:'S2-AXX',seats:76},{type:'DHC8-Q400',reg:'S2-CGU',seats:76},{type:'DHC8-Q400',reg:'S2-XXA',seats:76},{type:'DHC8-Q400',reg:'S2-YYY',seats:76},{type:'Embraer E190-E2',reg:'PR-ZGQ',seats:114}
        ];
        // Moves schedules that still carry an old/unknown aircraft onto a fleet aircraft of the same model (same old aircraft -> same new aircraft)
        function normalizeFleet(list){
            const norm=s=>(s||'').toLowerCase().replace(/[^a-z0-9]/g,'').replace('dhc8','dash8');
            const mapped={}, used={}; let changed=false;
            list.forEach(f=>{
                if(FLEET.some(a=>a.reg===f.aircraftReg&&a.type===f.aircraftName)) return;
                const key=f.aircraftName+'|'+f.aircraftReg;
                if(!mapped[key]){
                    let pool=FLEET.filter(a=>norm(a.type)===norm(f.aircraftName));
                    if(!pool.length) pool=FLEET.filter(a=>a.type==='Airbus A320neo');
                    const k=pool[0].type; used[k]=used[k]||0;
                    mapped[key]=pool[used[k]++%pool.length];
                }
                f.aircraftName=mapped[key].type; f.aircraftReg=mapped[key].reg; changed=true;
            });
            return changed;
        }
        // Codeshare type, SSIM publication status and partner flight (filter fields). Sample values are filled in once for schedules that don't have them.
        function ensureExtraFields(list){
            const cs=['','marketing_block','','operating_free','marketing_free','','operating_block','wet_lease'], ssim=['accepted','pending','missing','rejected'], partners=['UL','EK','AI','SQ'];
            let changed=false;
            list.forEach((f,i)=>{
                if(f.codeshareType===undefined){f.codeshareType=cs[i%cs.length];changed=true;}
                if(f.ssimStatus===undefined){f.ssimStatus=ssim[i%ssim.length];changed=true;}
                if(f.displayCommentOn===undefined){f.displayCommentOn=['back','front','extranet','passenger','pnr'].slice(0,(i%5)+1);changed=true;}
                if(f.partnerFlight===undefined){f.partnerFlight=f.codeshareType?partners[i%partners.length]+' '+(200+i*7):'';changed=true;}
            });
            return changed;
        }
        const FLIGHT_SEED='intl-dom-50-50-v2';
        function loadFlightData(){const d=localStorage.getItem(FLIGHT_DATA_STORAGE_KEY);if(d&&localStorage.getItem('flightSchedulesSeed')===FLIGHT_SEED){const arr=JSON.parse(d);const c1=normalizeFleet(arr),c2=ensureExtraFields(arr);if(c1||c2)localStorage.setItem(FLIGHT_DATA_STORAGE_KEY,JSON.stringify(arr));return arr;}normalizeFleet(initialFlightData);ensureExtraFields(initialFlightData);localStorage.setItem('flightSchedulesSeed',FLIGHT_SEED);flightHistory={};localStorage.removeItem(HISTORY_DATA_STORAGE_KEY);localStorage.setItem(FLIGHT_DATA_STORAGE_KEY,JSON.stringify(initialFlightData));return initialFlightData;}
        function saveFlightData(d){localStorage.setItem(FLIGHT_DATA_STORAGE_KEY,JSON.stringify(d));}
        let currentPage=1, rowsPerPage=15, flightData=[], filteredData=[];
        let currentModalData={flightIndex:null,columnType:null,currentStatus:null,newStatus:null};

        function formatDateForInput(dateStr) { if(!dateStr) return ''; let parts = dateStr.split('-'); return `${parts[2]}-${parts[1]}-${parts[0]}`; }
        function formatDateForDisplay(dateStr) { if(!dateStr) return ''; let parts = dateStr.split('-'); return `${parts[2]}-${parts[1]}-${parts[0]}`; }

        document.addEventListener('DOMContentLoaded',function(){
            loadHistoryData();
            flightData=loadFlightData(); 
            ensureAllFlightsHaveHistory(flightData);
            ensureNestingHistory(flightData);
            filteredData=[...flightData];
            const sidebar = document.getElementById('sidebar');
            const toggle = document.getElementById('sidebarToggle');
            toggle.addEventListener('click', (e) => {
                e.preventDefault();
                sidebar.classList.toggle('collapsed');
                const icon = e.currentTarget.querySelector('i');
                if (sidebar.classList.contains('collapsed')) {
                    icon.classList.remove('fa-chevron-left'); icon.classList.add('fa-chevron-right');
                } else {
                    icon.classList.remove('fa-chevron-right'); icon.classList.add('fa-chevron-left');
                }
                localStorage.setItem('sidebarCollapsed', sidebar.classList.contains('collapsed'));
            });
            if (localStorage.getItem('sidebarCollapsed') === 'true') {
                sidebar.classList.add('collapsed');
                toggle.querySelector('i').classList.replace('fa-chevron-left', 'fa-chevron-right');
            }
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
            document.getElementById('adminButton')?.addEventListener('click', () => window.location.href = '../PSS Admin Module/homepage.html');
            
            function initAircraftTypeDropdown(){
                const d=document.getElementById('aircraft-type-dropdown'),o=document.getElementById('aircraft-type-options');
                let selectedTypes=[];
                aircraftTypes.forEach(a=>{const e=document.createElement('div');e.className='multi-select-option';e.innerHTML=`<div class="multi-select-option-content"><input type="checkbox" id="aircraft-${a.code}" value="${a.code}"><label for="aircraft-${a.code}">${a.code} - ${a.name}</label></div><i class="fas fa-check check-icon" style="display:none;"></i>`;o.appendChild(e);const cb=e.querySelector('input');cb.addEventListener('change',function(){this.checked?selectedTypes.push(a):selectedTypes=selectedTypes.filter(i=>i.code!==a.code);e.querySelector('.check-icon').style.display=this.checked?'inline':'none';updateDisplay();performSearch();});});
                const selAll=document.createElement('div');selAll.className='multi-select-option select-all-option';selAll.innerHTML=`<div class="multi-select-option-content"><input type="checkbox" id="select-all-aircraft"><label for="select-all-aircraft">Select All</label></div>`;o.insertBefore(selAll,o.firstChild);
                const allCb=selAll.querySelector('input');allCb.addEventListener('change',function(){const cbs=o.querySelectorAll('input[type="checkbox"]:not(#select-all-aircraft)'),icons=o.querySelectorAll('.check-icon');if(this.checked){cbs.forEach(cb=>cb.checked=true);icons.forEach(ic=>ic.style.display='inline');selectedTypes=[...aircraftTypes];}else{cbs.forEach(cb=>cb.checked=false);icons.forEach(ic=>ic.style.display='none');selectedTypes=[];}updateDisplay();performSearch();});
                d.addEventListener('click',function(e){e.stopPropagation();o.classList.toggle('show');this.querySelector('i').classList.toggle('fa-chevron-down');this.querySelector('i').classList.toggle('fa-chevron-up');});
                document.addEventListener('click',e=>{if(!o.contains(e.target)&&!d.contains(e.target)){o.classList.remove('show');d.querySelector('i').classList.remove('fa-chevron-up');d.querySelector('i').classList.add('fa-chevron-down');}});
                function updateDisplay(){if(selectedTypes.length===0)d.querySelector('span').textContent='Select Aircraft Types';else if(selectedTypes.length===aircraftTypes.length)d.querySelector('span').textContent='All Aircraft Types';else d.querySelector('span').textContent=`${selectedTypes.length} Selected`;allCb.checked=selectedTypes.length===aircraftTypes.length;allCb.indeterminate=selectedTypes.length>0&&selectedTypes.length<aircraftTypes.length;}
                updateDisplay();
            }
            function initDayButtons(){document.querySelectorAll('.day-button').forEach(b=>b.addEventListener('click',function(){this.classList.toggle('active');performSearch();}));}
            initAircraftTypeDropdown(); initDayButtons();
            
            const tbody=document.getElementById('tableBody'),noRes=document.getElementById('noResultsMessage'),pageInfo=document.getElementById('pageInfo');
            
            function renderTable(){
                tbody.innerHTML='';
                const start=(currentPage-1)*rowsPerPage, end=start+rowsPerPage, pageData=filteredData.slice(start,end);
                if(pageData.length===0) noRes.style.display='block';
                else{
                    noRes.style.display='none';
                    pageData.forEach((f,i)=>{
                        const idx=flightData.indexOf(f);   // real position in flightData, so edit/delete/status hit the right schedule even when the list is filtered
                        let daysHtml='';
                        ["Mo","Tu","We","Th","Fr","Sa","Su"].forEach(day=>{
                            const isActive=f.operatingDays.includes(day);
                            daysHtml+=`<span class="day-pill" style="${isActive?'background-color:#00275e;color:white;':'background-color:#f8f9fa;color:#6c757d;'}">${day}</span>`;
                        });
                        const publishBadgeClass = f.publishStatus === 'published' ? 'schedule-publish-badge published' : 'schedule-publish-badge unpublished';
                        const publishLabel = f.publishStatus === 'published' ? 'Published' : 'Draft';
                        tbody.innerHTML+=`<tr data-global-idx="${idx}"><td><div class="schedule-cell"><div class="flight-number-cell">${f.flightNumber}</div><div class="flight-details"><button type="button" class="flight-route route-btn" data-index="${idx}" title="City pair">${f.route}</button><div class="flight-time">${displayTime(f.time)}</div></div></div></td><td><div class="aircraft-info"><div class="aircraft-name">${f.aircraftName}</div><div class="aircraft-reg">${f.aircraftReg}</div></div></td><td><div class="operating-days-container"><div class="operating-days">${daysHtml}</div></div></td>${periodCell(f.startDate,f.endDate)}<td class="status-column-cell"><label class="wc-check" title="${f.flightStatus==='active'?'Flight is active':'Flight is inactive'}"><input type="checkbox" class="wc-box" data-index="${idx}" data-column="flight" data-current="${f.flightStatus}" data-new="${f.flightStatus==='active'?'inactive':'active'}" ${f.flightStatus==='active'?'checked':''}><i class="wc-bx"></i></label></td><td class="status-column-cell"><label class="wc-check" title="${f.salesStatus==='open'?'Sales are open':'Sales are closed'}"><input type="checkbox" class="wc-box" data-index="${idx}" data-column="sales" data-current="${f.salesStatus}" data-new="${f.salesStatus==='open'?'close':'open'}" ${f.salesStatus==='open'?'checked':''}><i class="wc-bx"></i></label></td><td class="status-column-cell"><label class="wc-check" title="${f.webCheckinStatus==='on'?'Web check-in is on':'Web check-in is off'}"><input type="checkbox" class="wc-box" data-index="${idx}" data-column="web-checkin" data-current="${f.webCheckinStatus}" data-new="${f.webCheckinStatus==='on'?'off':'on'}" ${f.webCheckinStatus==='on'?'checked':''}><i class="wc-bx"></i></label></td><td><span class="${publishBadgeClass}${f.publishStatus==='published'?'':' publish-action-badge'}" data-index="${idx}" style="${f.publishStatus==='published'?'cursor:default;':'cursor:pointer;'}" ${f.publishStatus==='published'?'data-tip="This schedule is published and cannot be unpublished or moved to draft."':'title="Click to Publish"'}>${publishLabel}</span></td><td><div class="action-icons"><div class="action-icon edit-icon" data-tooltip="Edit" data-index="${idx}"><i class="fas fa-edit"></i></div><div class="action-icon delete-icon" data-tooltip="Delete" data-index="${idx}"><i class="fas fa-trash"></i></div><div class="action-icon view-icon" data-tooltip="Activity logs" data-index="${idx}"><i class="fas fa-eye"></i></div><div class="action-icon split-icon" data-tooltip="Split Schedule" data-index="${idx}"><i class="fas fa-code-branch"></i></div><div class="action-icon extend-icon" data-tooltip="Extend Schedule" data-index="${idx}"><i class="fas fa-calendar-plus"></i></div></div></td></tr>`;
                    });
                    addStatusListeners(); addActionListeners(); addPublishBadgeListeners();
                }
            }
            
            function addPublishBadgeListeners() {
                document.querySelectorAll('.publish-action-badge').forEach(badge => {
                    badge.addEventListener('click', function(e) {
                        e.stopPropagation();
                        const idx = parseInt(this.dataset.index);
                        const f = flightData[idx];
                        if(!f || f.publishStatus === 'published') return; // Published is final
                        showPublishDetailModal(idx, f);
                    });
                });
            }
            
            function showPublishDetailModal(idx, f) {
                // Draft -> publish; Published -> unpublish (back to Draft)
                const isPublished = f.publishStatus === 'published';
                const willPublish = !isPublished;
                const routeParts = f.route.split(' → ');
                const depCode = routeParts[0] || '';
                const arrCode = routeParts[1] || '';
                const timeParts = f.time ? f.time.split(' → ') : ['', ''];
                const depTime = timeParts[0] || '';
                const arrTime = (timeParts[1] || '').replace(' LT','');

                // Compute block time
                function parseMinutes(tStr) {
                    const t = tStr.replace(' LT','').trim();
                    const parts = t.split(':');
                    return parseInt(parts[0])*60 + parseInt(parts[1]);
                }
                let blockTimeStr = '';
                try {
                    let diff = parseMinutes(arrTime) - parseMinutes(depTime);
                    if(diff < 0) diff += 24*60;
                    blockTimeStr = `${Math.floor(diff/60)}h ${diff%60}m`;
                } catch(err) { blockTimeStr = '—'; }

                // Header color
                const headerEl = document.getElementById('publishModalHeader');
                if(willPublish) {
                    headerEl.style.background = 'linear-gradient(135deg, #1a3a6b 0%, #00275e 100%)';
                } else {
                    headerEl.style.background = 'linear-gradient(135deg, #c0392b 0%, #e74c3c 100%)';
                }

                // Title
                const title = willPublish
                    ? `Publish Flight Schedule ${f.flightNumber}?`
                    : `Unpublish Flight Schedule ${f.flightNumber}?`;
                document.getElementById('publishModalTitle').textContent = title;
                document.getElementById('publishModalIcon').className = willPublish ? 'fa-solid fa-globe' : 'fa-solid fa-ban';

                // Banner
                const banner = document.getElementById('publishModalBanner');
                const bannerIcon = document.getElementById('publishBannerIcon');
                const bannerTitle = document.getElementById('publishBannerTitle');
                const bannerSub = document.getElementById('publishBannerSub');
                if(willPublish) {
                    banner.style.background = '#e3f2fd';
                    banner.style.border = '1px solid #bbdefb';
                    bannerIcon.className = 'fa-solid fa-check-circle';
                    bannerIcon.style.color = '#0b5e8a';
                    bannerTitle.style.color = '#0b5e8a';
                    bannerTitle.textContent = `Flight schedule ${f.flightNumber} will be published on OAG/GDS.`;
                    bannerSub.style.color = '#1565c0';
                    bannerSub.textContent = 'This schedule will be visible to distribution channels and booking systems.';
                } else {
                    banner.style.background = '#fff3e0';
                    banner.style.border = '1px solid #ffe0b2';
                    bannerIcon.className = 'fa-solid fa-exclamation-triangle';
                    bannerIcon.style.color = '#e65100';
                    bannerTitle.style.color = '#e65100';
                    bannerTitle.textContent = `Flight schedule ${f.flightNumber} will be unpublished from OAG/GDS and moved to Draft.`;
                    bannerSub.style.color = '#bf360c';
                    bannerSub.textContent = 'This schedule will be removed from distribution channels and booking systems.';
                }

                // Route card
                document.getElementById('pubDepCode').textContent = depCode;
                document.getElementById('pubArrCode').textContent = arrCode;
                document.getElementById('pubBlockTime').textContent = blockTimeStr;
                document.getElementById('pubFlightBadge').textContent = `✈ ${f.flightNumber}`;
                document.getElementById('pubDepFull').innerHTML = `<strong>${depCode}</strong>`;
                document.getElementById('pubArrFull').innerHTML = `<strong>${arrCode}</strong>`;

                // Details
                document.getElementById('pubDepTime').textContent = depTime + ' LT';
                document.getElementById('pubArrTime').textContent = arrTime + ' LT';
                document.getElementById('pubBlockTimeFull').textContent = blockTimeStr;
                document.getElementById('pubAircraft').textContent = `${f.aircraftName} ${f.aircraftReg}`;
                document.getElementById('pubFromDate').textContent = f.startDate;
                document.getElementById('pubToDate').textContent = f.endDate;

                // Operating days
                const daysContainer = document.getElementById('pubOpDays');
                daysContainer.innerHTML = '';
                ["Mo","Tu","We","Th","Fr","Sa","Su"].forEach(day => {
                    const active = f.operatingDays.includes(day);
                    const pill = document.createElement('span');
                    pill.className = 'day-pill';
                    pill.textContent = day;
                    pill.style.cssText = active ? 'background:#00275e;color:white;padding:3px 7px;border-radius:4px;font-size:10px;font-weight:700;' : 'background:#f8f9fa;color:#aaa;padding:3px 7px;border-radius:4px;font-size:10px;font-weight:700;border:1px solid #ddd;';
                    daysContainer.appendChild(pill);
                });

                // Status badges
                const fsEl = document.getElementById('pubFlightStatus');
                fsEl.textContent = f.flightStatus === 'active' ? '● Active' : '● Inactive';
                fsEl.style.cssText = f.flightStatus === 'active' ? 'padding:4px 12px;border-radius:20px;font-size:11px;font-weight:700;background:rgba(40,167,69,0.1);color:#28a745;border:1px solid #28a745;' : 'padding:4px 12px;border-radius:20px;font-size:11px;font-weight:700;background:rgba(220,53,69,0.1);color:#dc3545;border:1px solid #dc3545;';
                const ssEl = document.getElementById('pubSalesStatus');
                ssEl.textContent = f.salesStatus === 'open' ? '● Open for Sales' : '● Closed for Sales';
                ssEl.style.cssText = f.salesStatus === 'open' ? 'padding:4px 12px;border-radius:20px;font-size:11px;font-weight:700;background:rgba(40,167,69,0.1);color:#28a745;border:1px solid #28a745;' : 'padding:4px 12px;border-radius:20px;font-size:11px;font-weight:700;background:rgba(220,53,69,0.1);color:#dc3545;border:1px solid #dc3545;';
                const wsEl = document.getElementById('pubWebStatus');
                wsEl.textContent = f.webCheckinStatus === 'on' ? '● Web Check-in ON' : '● Web Check-in OFF';
                wsEl.style.cssText = f.webCheckinStatus === 'on' ? 'padding:4px 12px;border-radius:20px;font-size:11px;font-weight:700;background:rgba(40,167,69,0.1);color:#28a745;border:1px solid #28a745;' : 'padding:4px 12px;border-radius:20px;font-size:11px;font-weight:700;background:rgba(220,53,69,0.1);color:#dc3545;border:1px solid #dc3545;';

                // Confirm button
                const confirmBtn = document.getElementById('publishConfirmBtn');
                if(willPublish) {
                    confirmBtn.textContent = 'Confirm Publish';
                    confirmBtn.style.background = '#00275e';
                } else {
                    confirmBtn.textContent = 'Confirm Unpublish';
                    confirmBtn.style.background = '#dc3545';
                }
                // Remove old listener and attach new one
                const newBtn = confirmBtn.cloneNode(true);
                confirmBtn.parentNode.replaceChild(newBtn, confirmBtn);
                newBtn.addEventListener('click', function() {
                    const newStatus = willPublish ? 'published' : 'unpublished';
                    flightData[idx].publishStatus = newStatus;
                    saveFlightData(flightData);
                    addHistoryEntry(f.flightNumber, willPublish ? 'Schedule published' : 'Schedule unpublished', willPublish ? 'Status changed from Draft to Published' : 'Status changed from Published to Draft');
                    filteredData = [...flightData];
                    renderTable();
                    updatePagination();
                    document.getElementById('publishDetailModal').style.display = 'none';
                    // Show success toast
                    if(newStatus === 'published') {
                        showPublishToast(
                            'published',
                            `${f.flightNumber} Published Successfully!`,
                            `Flight schedule ${f.flightNumber} (${f.route}) has been published to OAG/GDS and is now visible on distribution channels.`
                        );
                    } else {
                        showPublishToast(
                            'unpublished',
                            `${f.flightNumber} Unpublished Successfully!`,
                            `Flight schedule ${f.flightNumber} (${f.route}) has been unpublished from OAG/GDS, removed from distribution channels and moved to Draft.`
                        );
                    }
                });

                document.getElementById('publishDetailModal').style.display = 'flex';
            }
            
            function addStatusListeners(){document.querySelectorAll('.status-button').forEach(b=>b.addEventListener('click',function(e){e.stopPropagation();const i=parseInt(this.dataset.index),col=this.dataset.column,cur=this.dataset.current,neu=this.dataset.new;if(cur!==neu) showModal(i,col,cur,neu);}));
                /* flight status, sales status and web check-in are checkboxes: the box only changes after the confirmation, exactly like the old ON/OFF button */
                document.querySelectorAll('.wc-check').forEach(l=>l.addEventListener('click',function(e){e.stopPropagation();}));
                document.querySelectorAll('.wc-box').forEach(b=>b.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();const i=parseInt(this.dataset.index),col=this.dataset.column,cur=this.dataset.current,neu=this.dataset.new;if(cur!==neu) showModal(i,col,cur,neu);}));}
            function addActionListeners(){
                document.querySelectorAll('.edit-icon').forEach(e=>e.addEventListener('click',function(e){e.stopPropagation();const idx=parseInt(this.dataset.index);const f=flightData[idx];sessionStorage.setItem('editFlightIndex',idx);sessionStorage.setItem('editFlightData',JSON.stringify(f));window.open('flight-schedules.html?edit=true','_blank');}));
                document.querySelectorAll('.delete-icon').forEach(d=>d.addEventListener('click',function(e){e.stopPropagation();const idx=parseInt(this.dataset.index);showDeleteModal(idx);}));
                document.querySelectorAll('.view-icon').forEach(v=>v.addEventListener('click',function(e){e.stopPropagation();const idx=parseInt(this.dataset.index);showHistoryModal(idx);}));
                document.querySelectorAll('.split-icon').forEach(s=>s.addEventListener('click',function(e){e.stopPropagation();const idx=parseInt(this.dataset.index);openSplitModal(idx);}));
                document.querySelectorAll('.extend-icon').forEach(e=>e.addEventListener('click',function(e){e.stopPropagation();const idx=parseInt(this.dataset.index);openExtendModal(idx);}));
            }
            
            function updatePagination(){
                const total=filteredData.length, start=(currentPage-1)*rowsPerPage+1, end=Math.min(currentPage*rowsPerPage,total);
                pageInfo.innerText=total?`Showing ${start} to ${end} of ${total} entries`:'No results found';
                const tp=Math.ceil(filteredData.length/rowsPerPage);
                const pageNumbersDiv=document.getElementById('pageNumbers');
                pageNumbersDiv.innerHTML='';
                for(let i=1;i<=tp;i++){
                    const pageSpan=document.createElement('span');
                    pageSpan.className='page-number'+(i===currentPage?' active':'');
                    pageSpan.textContent=i;
                    pageSpan.addEventListener('click',()=>{currentPage=i;renderTable();updatePagination();});
                    pageNumbersDiv.appendChild(pageSpan);
                }
                document.getElementById('firstPage').disabled=currentPage===1;
                document.getElementById('prevPage').disabled=currentPage===1;
                document.getElementById('nextPage').disabled=currentPage===tp||tp===0;
                document.getElementById('lastPage').disabled=currentPage===tp||tp===0;
                document.getElementById('pageInput').value=currentPage;
                document.getElementById('pageInput').max=tp||1;
            }
            
            document.getElementById('firstPage')?.addEventListener('click',()=>{if(currentPage>1){currentPage=1;renderTable();updatePagination();}});
            document.getElementById('prevPage')?.addEventListener('click',()=>{if(currentPage>1){currentPage--;renderTable();updatePagination();}});
            document.getElementById('nextPage')?.addEventListener('click',()=>{const tp=Math.ceil(filteredData.length/rowsPerPage);if(currentPage<tp){currentPage++;renderTable();updatePagination();}});
            document.getElementById('lastPage')?.addEventListener('click',()=>{const tp=Math.ceil(filteredData.length/rowsPerPage);if(currentPage<tp){currentPage=tp;renderTable();updatePagination();}});
            document.getElementById('pageInput')?.addEventListener('change',function(){let p=parseInt(this.value);const tp=Math.ceil(filteredData.length/rowsPerPage);if(isNaN(p)||p<1)p=1;else if(p>tp)p=tp;currentPage=p;renderTable();updatePagination();});
            
            // GMT / LT display (LT = GMT+6, Bangladesh)
            function displayTime(timeStr){
                const gmt=document.getElementById('display-gmt')?.checked, lt=document.getElementById('display-lt')?.checked;
                if(!gmt||lt||!timeStr) return timeStr;
                const shift=m=>{const [h,mi]=m.split(':').map(Number);const tot=((h*60+mi-360)%1440+1440)%1440;return String(Math.floor(tot/60)).padStart(2,'0')+':'+String(tot%60).padStart(2,'0');};
                return timeStr.replace(/(\d{2}:\d{2})/g,m=>shift(m)).replace(/\bLT\b/,'GMT');
            }
            function parseScheduleDate(ds){const p=ds.split('-');return new Date(p[2],p[1]-1,p[0]);}
            function performSearch(){
                const airlineCode=document.getElementById('airline-code').value.trim(),flightNumCode=document.getElementById('flight-number-code').value.trim();
                const selectedAircraft=Array.from(document.querySelectorAll('#aircraft-type-options input[type="checkbox"]:checked:not(#select-all-aircraft)')).map(cb=>cb.value);
                const reg=document.getElementById('aircraft-registration').value,dep=document.getElementById('departure-airport').value,conn=document.getElementById('connecting-airport').value,arr=document.getElementById('arrival-airport').value,from=document.getElementById('flight-from').value,to=document.getElementById('flight-to').value;
                const multilegs=document.getElementById('search-multilegs').checked;
                const codeshare=document.getElementById('codeshare-type').value,ssim=document.getElementById('publication-status').value;
                const partnerCode=document.getElementById('partner-airline-code').value.trim().toUpperCase(),partnerNum=document.getElementById('partner-flight-number').value.trim();
                const activeDays=Array.from(document.querySelectorAll('.day-button.active')).map(b=>b.dataset.day);
                const openOnly=document.getElementById('only-open-schedules').checked,pubOnly=document.getElementById('only-publishable-schedules').checked,draftOnly=document.getElementById('only-unpublished-schedules').checked;
                const fromD=from?new Date(from+'T00:00:00'):null,toD=to?new Date(to+'T23:59:59'):null;
                filteredData=flightData.filter(f=>{
                    // flight number: airline prefix + (part of) the number
                    if(airlineCode && !f.flightNumber.toUpperCase().startsWith(airlineCode.toUpperCase())) return false;
                    if(flightNumCode && !f.flightNumber.slice(airlineCode.length||2).includes(flightNumCode)) return false;
                    if(reg && f.aircraftReg!==reg) return false;
                    if(selectedAircraft.length && !selectedAircraft.some(t=>f.aircraftName===t||f.aircraftName.includes(t))) return false;
                    // route: normally first -> last airport; with "Search in Multilegs" any airport on the route counts
                    const parts=f.route.split('→').map(s=>s.trim());
                    if(multilegs){
                        const di=dep?parts.indexOf(dep):-1,ai=arr?parts.lastIndexOf(arr):-1;
                        if(dep&&di<0) return false; if(arr&&ai<0) return false; if(dep&&arr&&di>=ai) return false;
                    } else {
                        if(dep && parts[0]!==dep) return false;
                        if(arr && parts[parts.length-1]!==arr) return false;
                    }
                    if(conn && !parts.includes(conn)) return false;
                    if(codeshare && f.codeshareType!==codeshare) return false;
                    if(ssim && (f.ssimStatus||'missing')!==ssim) return false;
                    if(partnerCode||partnerNum){const pf=(f.partnerFlight||'').toUpperCase().split(' ');if(!pf[0]) return false;if(partnerCode&&pf[0]!==partnerCode) return false;if(partnerNum&&!(pf[1]||'').includes(partnerNum)) return false;}
                    // validity period overlaps the selected Flight From / Flight To range
                    if(fromD && parseScheduleDate(f.endDate)<fromD) return false;
                    if(toD && parseScheduleDate(f.startDate)>toD) return false;
                    if(activeDays.length && !activeDays.some(d=>f.operatingDays.includes(d))) return false;
                    if(openOnly && f.salesStatus!=='open') return false;
                    if(pubOnly && !(f.publishStatus!=='published' && f.flightStatus==='active')) return false;   // draft schedules that can be published
                    if(draftOnly && f.publishStatus==='published') return false;
                    return true;
                });
                currentPage=1; renderTable(); updatePagination();
            }
            
            function showModal(i,col,cur,neu){
                const f=flightData[i]; let txt='';
                if(col==='flight') txt=`Change Flight Status from <strong>${cur==='active'?'Active':'Inactive'}</strong> to <strong>${neu==='active'?'Active':'Inactive'}</strong>`;
                else if(col==='sales') txt=`Change Sales Status from <strong>${cur==='open'?'Open':'Close'}</strong> to <strong>${neu==='open'?'Open':'Close'}</strong>`;
                else if(col==='web-checkin') txt=`Change Web Check-in Status from <strong>${cur==='on'?'ON':'OFF'}</strong> to <strong>${neu==='on'?'ON':'OFF'}</strong>`;
                document.getElementById('statusInfo').innerHTML=txt;
                document.getElementById('flightDetailsModal').innerHTML=`<div><strong>Flight:</strong> ${f.flightNumber}</div><div><strong>Route:</strong> ${f.route}</div><div><strong>Time:</strong> ${f.time}</div><div><strong>Aircraft:</strong> ${f.aircraftName} (${f.aircraftReg})</div>`;
                document.getElementById('statusRemarks').value = '';
                currentModalData={flightIndex:i,columnType:col,currentStatus:cur,newStatus:neu};
                document.getElementById('confirmationModal').style.display='flex';
            }
            function hideModal(){document.getElementById('confirmationModal').style.display='none';currentModalData={flightIndex:null,columnType:null,currentStatus:null,newStatus:null};}
            document.getElementById('closeModal')?.addEventListener('click',hideModal);
            document.getElementById('cancelModal')?.addEventListener('click',hideModal);
            document.getElementById('confirmModal')?.addEventListener('click',function(){
                const {flightIndex,columnType,newStatus}=currentModalData;
                const remarks = document.getElementById('statusRemarks').value.trim();
                if(flightIndex!==null&&columnType!==null&&newStatus!==null){
                    const flight = flightData[flightIndex];
                    const oldValue = columnType==='flight' ? flight.flightStatus : (columnType==='sales' ? flight.salesStatus : flight.webCheckinStatus);
                    const newValue = newStatus;
                    let actionText = '';
                    if(columnType==='flight') {
                        actionText = `Flight status changed from ${oldValue==='active'?'Active':'Inactive'} to ${newValue==='active'?'Active':'Inactive'}`;
                        flight.flightStatus = newStatus;
                    } else if(columnType==='sales') {
                        actionText = `Sales status changed from ${oldValue==='open'?'Open':'Close'} to ${newValue==='open'?'Open':'Close'}`;
                        flight.salesStatus = newStatus;
                    } else if(columnType==='web-checkin') {
                        actionText = `Web check-in status changed from ${oldValue==='on'?'ON':'OFF'} to ${newValue==='on'?'ON':'OFF'}`;
                        flight.webCheckinStatus = newStatus;
                    }
                    saveFlightData(flightData);
                    addHistoryEntry(flight.flightNumber, actionText, remarks || 'Status updated via schedule management');
                    filteredData=[...flightData];
                    renderTable();
                    updatePagination();
                }
                hideModal();
            });
            
            function showDeleteModal(i){const f=flightData[i];document.getElementById('deleteStatusInfo').innerHTML=`Delete Flight Schedule: <strong>${f.flightNumber}</strong>`;document.getElementById('deleteFlightDetailsModal').innerHTML=`<div><strong>Flight:</strong> ${f.flightNumber}</div><div><strong>Route:</strong> ${f.route}</div><div><strong>Time:</strong> ${f.time}</div><div><strong>Aircraft:</strong> ${f.aircraftName} (${f.aircraftReg})</div><div><strong>Operating Days:</strong> ${f.operatingDays.join(', ')}</div><div><strong>Schedule:</strong> ${f.startDate} to ${f.endDate}</div>`;document.getElementById('confirmDeleteModal').setAttribute('data-index',i);document.getElementById('deleteModal').style.display='flex';}
            function hideDeleteModal(){document.getElementById('deleteModal').style.display='none';document.getElementById('confirmDeleteModal').removeAttribute('data-index');}
            document.getElementById('closeDeleteModal')?.addEventListener('click',hideDeleteModal);
            document.getElementById('cancelDeleteModal')?.addEventListener('click',hideDeleteModal);
            document.getElementById('confirmDeleteModal')?.addEventListener('click',function(){const i=parseInt(this.getAttribute('data-index'));if(!isNaN(i)){const flight = flightData[i];flightData.splice(i,1);saveFlightData(flightData);addHistoryEntry(flight.flightNumber, `Flight schedule deleted`, `Schedule removed from system`);filteredData=[...flightData];const tp=Math.ceil(filteredData.length/rowsPerPage);if(currentPage>tp && currentPage>1)currentPage=tp;renderTable();updatePagination();}hideDeleteModal();});
            
            function showHistoryModal(i){
                const f = flightData[i];
                const num = parseInt(String(f.flightNumber).replace(/\D/g, ''), 10) || 0;
                const dayNo = { Mo:1, Tu:2, We:3, Th:4, Fr:5, Sa:6, Su:7 };
                const mon = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
                const shortDate = ds => { const p = String(ds || '').split('-'); return p.length === 3 ? p[0].padStart(2,'0') + mon[(+p[1] - 1) % 12] + String(p[2]).slice(-2) : ''; };
                const deptOf = r => r === 'Super Admin' ? 'Administration' : (r === 'Admin' ? 'Inventory Management' : 'Revenue Management');
                const pad = n => String(n).padStart(2, '0');
                const clock = d => pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
                const esc = s => String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

                // Build one event per history record
                const events = (flightHistory[f.flightNumber] || []).map(h => {
                    const ts = h.ts ? new Date(h.ts) : new Date(h.date);
                    const nesting = h.type === 'nesting' || /offer template|nesting/i.test(h.action || '');
                    let desc;
                    if (nesting) desc = h.remarks;
                    else if (/creat/i.test(h.action || '')) desc = 'New flight schedule: ' + f.flightNumber + ' ' + shortDate(f.startDate) + '-' + shortDate(f.endDate) + ' ' + (f.operatingDays || []).map(d => dayNo[d]).sort().join('') + ' ' + String(f.route || '').replace(/\s*→\s*/g, '-') + ' (id: ' + (18315 + num) + ', split id: ' + (14807 + num) + ')';
                    else desc = h.action + (h.remarks && h.remarks !== 'No remarks provided' ? ': ' + h.remarks : '');
                    const gmt = new Date(ts.getTime() + ts.getTimezoneOffset() * 60000);        // GMT clock
                    const lt = new Date(gmt.getTime() + 6 * 3600000);                              // Bangladesh local time (GMT+6)
                    return { ts, type: nesting ? 'nesting' : 'flight', desc, user: h.user, userId: h.userId, role: h.userRole,
                        dateStr: pad(lt.getDate()) + '/' + pad(lt.getMonth() + 1) + '/' + lt.getFullYear(), lt: clock(lt), gmt: clock(gmt) };
                }).sort((a, b) => b.ts - a.ts);

                const typeLabel = { flight: 'Flight Schedule Modification', nesting: 'Nesting template modification' };
                const typeSel = document.getElementById('historyEventType'), qIn = document.getElementById('historyTextSearch');
                typeSel.value = ''; qIn.value = '';

                document.getElementById('historyModalSubtitle').textContent = f.flightNumber + '  ·  ' + f.route;
                document.getElementById('historyFlightBar').innerHTML =
                    '<span><b>Aircraft:</b> ' + esc(f.aircraftName) + ' (' + esc(f.aircraftReg) + ')</span>' +
                    '<span><b>Flight:</b> ' + (f.flightStatus === 'active' ? 'Active' : 'Inactive') + '</span>' +
                    '<span><b>Sales:</b> ' + (f.salesStatus === 'open' ? 'Open' : 'Close') + '</span>' +
                    '<span><b>Web Check-in:</b> ' + (f.webCheckinStatus === 'on' ? 'ON' : 'OFF') + '</span>';

                let shown = [];
                function render() {
                    const type = typeSel.value, q = qIn.value.trim().toLowerCase();
                    shown = events.filter(e => (!type || e.type === type) && (!q || (e.desc + ' ' + e.user + ' ' + e.userId).toLowerCase().includes(q)));
                    document.getElementById('historyResultsCount').textContent = shown.length;
                    document.getElementById('historyCount').textContent = shown.length + ' of ' + events.length + ' entr' + (events.length === 1 ? 'y' : 'ies');
                    const hb = document.getElementById('historyBody');
                    if (!shown.length) {
                        hb.innerHTML = '<div class="al-empty"><i class="fa-regular fa-clock"></i><p>No history records match your search.</p></div>';
                        return;
                    }
                    hb.innerHTML = shown.map((e, n) =>
                        '<div class="hm-entry" style="animation-delay:' + Math.min(n, 8) * 0.03 + 's">' +
                            '<div class="hm-created"><span class="hm-created-label">Created by</span><span>' + esc(e.user) + ' (' + esc(String(e.userId).toLowerCase()) + '/BO-3 ' + deptOf(e.role) + ')</span></div>' +
                            '<div class="hm-row">' +
                                '<div class="hm-date"><div class="hm-date-main">' + e.dateStr + '</div>' +
                                    '<div>' + e.lt + ' LT <span class="hm-tz">Your local time</span></div>' +
                                    '<div>' + e.lt + ' LT <span class="hm-tz">User local time</span></div>' +
                                    '<div>' + e.gmt + ' GMT</div></div>' +
                                '<div class="hm-desc"><div>' + esc(e.desc).replace(/\n/g, '<br>') + '</div></div>' +
                                '<div class="hm-type"><span class="hm-chip ' + e.type + '">' + typeLabel[e.type] + '</span></div>' +
                            '</div></div>').join('');
                }

                // Wire controls (fresh handlers each time the modal opens)
                typeSel.onchange = render;
                qIn.oninput = render;
                qIn.onkeydown = ev => { if (ev.key === 'Enter') render(); };
                document.getElementById('historySearchBtn').onclick = render;
                document.getElementById('historyResetBtn').onclick = () => { typeSel.value = ''; qIn.value = ''; render(); };
                document.getElementById('historyExcelBtn').onclick = () => {
                    const q = s => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"';
                    const rows = [['Date (LT)', 'Time (LT)', 'Time (GMT)', 'Created by', 'Description', 'Type']].concat(
                        shown.map(e => [e.dateStr, e.lt, e.gmt, e.user + ' (' + e.userId + '/BO-3 ' + deptOf(e.role) + ')', e.desc.replace(/\n/g, ' '), typeLabel[e.type]]));
                    const blob = new Blob(['\uFEFF' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' });
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob); a.download = 'flight_schedule_history_' + f.flightNumber + '.csv';
                    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(a.href);
                };

                render();
                document.getElementById('historyModal').style.display = 'flex';
            }
            document.getElementById('closeHistoryModal')?.addEventListener('click',()=>document.getElementById('historyModal').style.display='none');
            document.getElementById('closeHistoryModalBtn')?.addEventListener('click',()=>document.getElementById('historyModal').style.display='none');

            // ===== Activity Logs (aggregated from all flight history) =====
            let fsAlFilter = 'all';
            let fsAlSearchQuery = '';
            let fsAlWired = false;

            function fsAlGetCategory(action) {
                const a = (action || '').toLowerCase();
                if (a.includes('creat') || a.includes('add')) return 'added';
                if (a.includes('delet') || a.includes('remov') || a.includes('cancel')) return 'deleted';
                return 'edited';
            }
            const fsAlIcons = { added:'fa-plus-circle', edited:'fa-pen', deleted:'fa-trash' };

            function fsAlBuildLogs() {
                const logs = [];
                Object.keys(flightHistory).forEach(fn => {
                    (flightHistory[fn] || []).forEach(h => {
                        logs.push({ flightNumber: fn, action: h.action, user: h.user, userId: h.userId, userRole: h.userRole, remarks: h.remarks, date: h.date });
                    });
                });
                logs.sort((a, b) => new Date(b.date) - new Date(a.date));
                return logs;
            }

            function fsAlRender() {
                const all = fsAlBuildLogs();
                const counts = { added:0, edited:0, deleted:0 };
                all.forEach(l => { const c = fsAlGetCategory(l.action); if (counts[c] !== undefined) counts[c]++; });
                document.getElementById('fsAlStatAdded').textContent = counts.added;
                document.getElementById('fsAlStatEdited').textContent = counts.edited;
                document.getElementById('fsAlStatDeleted').textContent = counts.deleted;

                const q = fsAlSearchQuery.toLowerCase();
                const filtered = all.filter(l => {
                    const cat = fsAlGetCategory(l.action);
                    const mf = fsAlFilter === 'all' || cat === fsAlFilter;
                    const ms = !q
                        || (l.flightNumber && l.flightNumber.toLowerCase().includes(q))
                        || (l.action && l.action.toLowerCase().includes(q))
                        || (l.remarks && l.remarks.toLowerCase().includes(q))
                        || (l.user && l.user.toLowerCase().includes(q))
                        || (l.date && String(l.date).toLowerCase().includes(q));
                    return mf && ms;
                }).slice(0, 15);

                const countEl = document.getElementById('fsAlCount');
                if (countEl) countEl.textContent = `${filtered.length} entr${filtered.length === 1 ? 'y' : 'ies'}`;

                const timeline = document.getElementById('fsAlTimeline');
                if (filtered.length === 0) {
                    timeline.innerHTML = `<div class="al-empty"><i class="fas fa-inbox"></i><p>No log entries found</p></div>`;
                    return;
                }
                timeline.innerHTML = filtered.map(l => {
                    const cat = fsAlGetCategory(l.action);
                    const icon = fsAlIcons[cat] || 'fa-circle';
                    const badge = l.userRole === 'Super Admin' ? '<span style="background:#dc3545;color:white;padding:2px 8px;border-radius:12px;font-size:10px;margin-left:2px;">Super Admin</span>' : (l.userRole === 'Admin' ? '<span style="background:#00275e;color:white;padding:2px 8px;border-radius:12px;font-size:10px;margin-left:2px;">Admin</span>' : '<span style="background:#6c757d;color:white;padding:2px 8px;border-radius:12px;font-size:10px;margin-left:2px;">User</span>');
                    return `
                        <div class="al-entry">
                            <div class="al-entry-icon ${cat}"><i class="fas ${icon}"></i></div>
                            <div class="al-entry-body">
                                <div class="al-entry-top">
                                    <span class="al-badge ${cat}">${cat.toUpperCase()}</span>
                                    <span style="font-size:13px;font-weight:600;color:#1e293b;">${l.flightNumber} — ${l.action}</span>
                                </div>
                                <div class="al-entry-detail"><i class="fa-solid fa-comment" style="color:#64748b;margin-right:6px;"></i><strong>Remarks:</strong> ${l.remarks}</div>
                                <div class="al-entry-meta">
                                    <span class="al-meta-item"><i class="fas fa-user"></i>${l.user} (ID: ${l.userId})</span>
                                    ${badge}
                                    <span class="al-meta-item"><i class="fa-regular fa-calendar"></i>${l.date}</span>
                                </div>
                            </div>
                        </div>`;
                }).join('');
            }

            function fsAlExportCsv() {
                const esc = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
                let csv = 'Date,Flight,Action,Remarks,User,User ID,Role\n';
                fsAlBuildLogs().forEach(l => {
                    csv += [esc(l.date), esc(l.flightNumber), esc(l.action), esc(l.remarks), esc(l.user), esc(l.userId), esc(l.userRole)].join(',') + '\n';
                });
                const blob = new Blob([csv], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url; a.download = 'flight_schedule_activity_log.csv';
                document.body.appendChild(a); a.click(); document.body.removeChild(a);
                URL.revokeObjectURL(url);
                const ex = document.getElementById('fsAlStatExport');
                if (ex) ex.textContent = (parseInt(ex.textContent) || 0) + 1;
            }

            function fsAlOpen() {
                const modal = document.getElementById('activityLogModal');
                fsAlFilter = 'all';
                fsAlSearchQuery = '';
                modal.querySelectorAll('.al-filter-tab').forEach(b => {
                    b.className = 'al-filter-tab' + (b.dataset.filter === 'all' ? ' f-all' : '');
                });
                const searchInput = document.getElementById('fsAlSearch');
                if (searchInput) searchInput.value = '';
                if (!fsAlWired) {
                    modal.querySelectorAll('.al-filter-tab').forEach(btn => {
                        btn.addEventListener('click', function() {
                            fsAlFilter = this.dataset.filter;
                            modal.querySelectorAll('.al-filter-tab').forEach(b => {
                                b.className = 'al-filter-tab' + (b.dataset.filter === fsAlFilter ? ' f-' + fsAlFilter : '');
                            });
                            fsAlRender();
                        });
                    });
                    if (searchInput) searchInput.addEventListener('input', function() { fsAlSearchQuery = this.value; fsAlRender(); });
                    document.getElementById('fsAlExport')?.addEventListener('click', fsAlExportCsv);
                    fsAlWired = true;
                }
                fsAlRender();
                modal.style.display = 'flex';
            }

            document.getElementById('activityLogBtn')?.addEventListener('click', fsAlOpen);
            document.getElementById('closeActivityLogModal')?.addEventListener('click', () => document.getElementById('activityLogModal').style.display = 'none');
            document.getElementById('activityLogModal')?.addEventListener('click', function(e){ if (e.target === this) this.style.display = 'none'; });
            
            function openSplitModal(index){const flight=flightData[index];if(!flight) return;splitTargetIndex=index;document.getElementById('splitFlightInfo').innerHTML=`<strong>${flight.flightNumber}</strong> ${flight.route} | ${flight.aircraftName} (${flight.aircraftReg})<br>Validity: ${flight.startDate} to ${flight.endDate}`;const container=document.getElementById('splitDaysContainer');container.innerHTML='';const dayMap={'Mo':'Monday','Tu':'Tuesday','We':'Wednesday','Th':'Thursday','Fr':'Friday','Sa':'Saturday','Su':'Sunday'};flight.operatingDays.forEach(day=>{const div=document.createElement('div');div.className='day-checkbox';div.innerHTML=`<input type="checkbox" class="split-day-cb" value="${day}" checked> <label>${dayMap[day]||day}</label>`;container.appendChild(div);});function toDateInput(dd){if(!dd)return '';let p=dd.split('-');return `${p[2]}-${p[1]}-${p[0]}`;}document.getElementById('splitFromDate').value=toDateInput(flight.startDate);document.getElementById('splitToDate').value=toDateInput(flight.endDate);const enableDateCb=document.getElementById('enableDateEdit'),fromDate=document.getElementById('splitFromDate'),toDate=document.getElementById('splitToDate');enableDateCb.checked=false;fromDate.disabled=true;toDate.disabled=true;enableDateCb.replaceWith(enableDateCb.cloneNode(true));document.getElementById('enableDateEdit').addEventListener('change',function(){fromDate.disabled=!this.checked;toDate.disabled=!this.checked;});const enableDayCb=document.getElementById('enableDaySelection'),dayCheckboxes=document.querySelectorAll('.split-day-cb');enableDayCb.checked=true;dayCheckboxes.forEach(cb=>cb.disabled=false);enableDayCb.replaceWith(enableDayCb.cloneNode(true));document.getElementById('enableDaySelection').addEventListener('change',function(){dayCheckboxes.forEach(cb=>cb.disabled=!this.checked);});document.getElementById('splitModal').style.display='flex';}
            let splitTargetIndex = null;
            document.getElementById('closeSplitModal')?.addEventListener('click',()=>document.getElementById('splitModal').style.display='none');
            document.getElementById('cancelSplitModal')?.addEventListener('click',()=>document.getElementById('splitModal').style.display='none');
            document.getElementById('confirmSplitBtn')?.addEventListener('click',function(){if(splitTargetIndex===null)return;const enableDate=document.getElementById('enableDateEdit').checked,enableDay=document.getElementById('enableDaySelection').checked;const dayCheckboxes=document.querySelectorAll('#splitDaysContainer .split-day-cb');let selectedDays=[],unselectedDays=[];if(enableDay){dayCheckboxes.forEach(cb=>{if(cb.checked)selectedDays.push(cb.value);else unselectedDays.push(cb.value);});}else{dayCheckboxes.forEach(cb=>selectedDays.push(cb.value));}if(enableDay&&(selectedDays.length===0||unselectedDays.length===0)){alert('Please select at least one day for the new schedule and leave at least one day for the original.');return;}let fromDate,toDate;if(enableDate){fromDate=document.getElementById('splitFromDate').value;toDate=document.getElementById('splitToDate').value;if(!fromDate||!toDate){alert('Please fill both from and to dates.');return;}}else{const original=flightData[splitTargetIndex];fromDate=original.startDate.split('-').reverse().join('-');toDate=original.endDate.split('-').reverse().join('-');}function toStorageDate(iso){if(!iso)return'';let p=iso.split('-');return `${p[2]}-${p[1]}-${p[0]}`;}const originalFlight=flightData[splitTargetIndex];const newFlight={...originalFlight};if(enableDay){newFlight.operatingDays=[...unselectedDays];originalFlight.operatingDays=selectedDays;}else{newFlight.operatingDays=[...originalFlight.operatingDays];}newFlight.startDate=toStorageDate(fromDate);newFlight.endDate=toStorageDate(toDate);flightData.splice(splitTargetIndex+1,0,newFlight);saveFlightData(flightData);addHistoryEntry(originalFlight.flightNumber, `Flight schedule split`, `Split schedule with new validity from ${newFlight.startDate} to ${newFlight.endDate}`);addHistoryEntry(newFlight.flightNumber, `Flight schedule created (from split)`, `Created from split of ${originalFlight.flightNumber}`);filteredData=[...flightData];renderTable();updatePagination();document.getElementById('splitModal').style.display='none';splitTargetIndex=null;});
            
            let extendTargetIndex = null;
            function openExtendModal(index){
                const flight = flightData[index];
                if(!flight) return;
                extendTargetIndex = index;
                document.getElementById('extendFlightInfo').innerHTML = `<strong>${flight.flightNumber}</strong> ${flight.route} | ${flight.aircraftName} (${flight.aircraftReg})<br><div class="info-row"><span class="info-badge">Valid: ${flight.startDate} to ${flight.endDate}</span><span class="info-badge">Days: ${flight.operatingDays.join(', ')}</span></div>`;
                document.getElementById('extendFromDate').value = formatDateForInput(flight.startDate);
                document.getElementById('extendToDate').value = formatDateForInput(flight.endDate);
                const daysContainer = document.getElementById('extendDaysContainer');
                daysContainer.innerHTML = '';
                const allDays = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
                const dayMap = {'Monday':'Mo','Tuesday':'Tu','Wednesday':'We','Thursday':'Th','Friday':'Fr','Saturday':'Sa','Sunday':'Su'};
                allDays.forEach(day => {
                    const dayCode = dayMap[day];
                    const isChecked = flight.operatingDays.includes(dayCode);
                    const div = document.createElement('div');
                    div.className = 'day-checkbox';
                    div.innerHTML = `<input type="checkbox" class="extend-day-cb" value="${dayCode}" ${isChecked ? 'checked' : ''}> <label>${day}</label>`;
                    daysContainer.appendChild(div);
                });
                document.getElementById('extendModal').style.display = 'flex';
            }
            document.getElementById('closeExtendModal')?.addEventListener('click',()=>document.getElementById('extendModal').style.display='none');
            document.getElementById('cancelExtendModal')?.addEventListener('click',()=>document.getElementById('extendModal').style.display='none');
            document.getElementById('addValidityPeriod')?.addEventListener('click',function(){const newPair=document.createElement('div');newPair.className='date-pair';newPair.innerHTML=`<div class="date-field"><label>Start Date</label><input type="date" class="form-control"></div><div class="date-field"><label>End Date</label><input type="date" class="form-control"></div>`;this.parentNode.insertBefore(newPair,this);});
            document.getElementById('addOperatingDays')?.addEventListener('click',function(){const newGrid=document.createElement('div');newGrid.className='days-grid';const allDays=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];const dayMap={'Monday':'Mo','Tuesday':'Tu','Wednesday':'We','Thursday':'Th','Friday':'Fr','Saturday':'Sa','Sunday':'Su'};let html='';allDays.forEach(day=>{html+=`<div class="day-checkbox"><input type="checkbox" class="extend-day-cb" value="${dayMap[day]}"> <label>${day}</label></div>`;});newGrid.innerHTML=html;this.parentNode.insertBefore(newGrid,this);});
            document.getElementById('confirmExtendBtn')?.addEventListener('click', function(){
                if(extendTargetIndex === null) return;
                const newEndDateIso = document.getElementById('extendToDate').value;
                if(!newEndDateIso){ alert('Please select a new end date.'); return; }
                const selectedDayCheckboxes = document.querySelectorAll('#extendDaysContainer .extend-day-cb:checked');
                const newOperatingDays = Array.from(selectedDayCheckboxes).map(cb => cb.value);
                if(newOperatingDays.length === 0){ alert('Please select at least one operating day for the schedule.'); return; }
                const flight = flightData[extendTargetIndex];
                const oldEndDate = flight.endDate;
                flight.endDate = formatDateForDisplay(newEndDateIso);
                flight.operatingDays = newOperatingDays;
                saveFlightData(flightData);
                addHistoryEntry(flight.flightNumber, `Schedule extended`, `End date changed from ${oldEndDate} to ${flight.endDate}. Operating days updated to: ${newOperatingDays.join(', ')}`);
                filteredData = [...flightData];
                renderTable();
                updatePagination();
                document.getElementById('extendModal').style.display = 'none';
                extendTargetIndex = null;
            });
            
            document.getElementById('searchButton')?.addEventListener('click',performSearch);
            document.getElementById('resetBtn')?.addEventListener('click',function(){
                document.getElementById('airline-code').value='BS';document.getElementById('flight-number-code').value='';
                document.querySelectorAll('#aircraft-type-options input[type="checkbox"]').forEach(cb=>cb.checked=false);
                document.querySelectorAll('#aircraft-type-options .check-icon').forEach(ic=>ic.style.display='none');
                document.getElementById('aircraft-type-dropdown').querySelector('span').textContent='Select Aircraft Types';
                document.getElementById('aircraft-registration').value='';
                document.getElementById('display-gmt').checked=false;document.getElementById('display-lt').checked=true;
                document.getElementById('search-multilegs').checked=false;document.getElementById('codeshare-type').value='';document.getElementById('publication-status').value='';document.getElementById('partner-airline-code').value='';document.getElementById('partner-flight-number').value='';
                document.getElementById('departure-airport').value='';document.getElementById('connecting-airport').value='';
                document.getElementById('arrival-airport').value='';['flight-from','flight-to'].forEach(id=>{const el=document.getElementById(id);if(el._flatpickr)el._flatpickr.clear();else el.value='';});
                document.querySelectorAll('.day-button').forEach(b=>b.classList.remove('active'));
                document.getElementById('only-open-schedules').checked=false;
                document.getElementById('only-publishable-schedules').checked=false;
                document.getElementById('only-unpublished-schedules').checked=false;
                filteredData=[...flightData];currentPage=1;renderTable();updatePagination();
            });
            document.getElementById('toggleFilterBtn')?.addEventListener('click',function(){
                const c=document.getElementById('searchFilterContainer');
                const open=getComputedStyle(c).display!=='none';   // panel is hidden by CSS until the first click
                c.style.display=open?'none':'block';
                this.innerHTML=open?'<i class="fa-solid fa-plus"></i> Search by Filter':'<i class="fa-solid fa-minus"></i> Search by Filter';
                this.classList.toggle('active',!open);
                if(!open) c.scrollIntoView({behavior:'smooth',block:'nearest'});
            });
            window.refreshScheduleList=function(){loadHistoryData();flightData=loadFlightData();filteredData=[...flightData];performSearch();};
            // also refresh when another tab (the Edit Schedule tab) saves, even if the opener link was lost
            window.addEventListener('storage',function(e){if(e.key===FLIGHT_DATA_STORAGE_KEY&&document.getElementById('tableBody')&&!document.body.classList.contains('add-view-open'))window.refreshScheduleList();});
            document.getElementById('addScheduleBtn')?.addEventListener('click',()=>{sessionStorage.removeItem('editFlightIndex');sessionStorage.removeItem('editFlightData');window.open('flight-schedules.html?add=true','_blank');});
            document.getElementById('flight-number-code')?.addEventListener('input',function(){this.value=this.value.replace(/[^0-9]/g,'').substring(0,4);performSearch();});
            document.getElementById('airline-code')?.addEventListener('input',function(){this.value=this.value.toUpperCase().substring(0,2);performSearch();});
if(window.flatpickr){['flight-from','flight-to'].forEach(id=>flatpickr('#'+id,{dateFormat:'Y-m-d',altInput:true,altFormat:'d/m/Y',altInputClass:'filter-control',allowInput:false}));}
            ['aircraft-registration','codeshare-type','publication-status','departure-airport','connecting-airport','arrival-airport','flight-from','flight-to','search-multilegs','only-open-schedules','only-publishable-schedules','only-unpublished-schedules'].forEach(id=>document.getElementById(id)?.addEventListener('change',performSearch));
            document.getElementById('partner-airline-code')?.addEventListener('input',function(){this.value=this.value.toUpperCase().substring(0,2);performSearch();});
            document.getElementById('partner-flight-number')?.addEventListener('input',function(){this.value=this.value.replace(/[^0-9]/g,'').substring(0,4);performSearch();});
            // Display in: GMT or LT (one at a time), table times update straight away
            ['display-gmt','display-lt'].forEach(id=>document.getElementById(id)?.addEventListener('change',function(){
                const other=document.getElementById(id==='display-gmt'?'display-lt':'display-gmt');
                if(this.checked) other.checked=false; else other.checked=true;
                renderTable();
            }));
            // Enter in any filter box runs the search
            document.getElementById('searchFilterContainer')?.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target.tagName!=='BUTTON'){e.preventDefault();performSearch();}});
            
            renderTable(); updatePagination();
        });

        let _toastTimer = null;
        function showPublishToast(type, title, message) {
            const toast = document.getElementById('publishSuccessToast');
            const bar   = document.getElementById('publishToastBar');
            const iconWrap = document.getElementById('publishToastIconWrap');
            const icon  = document.getElementById('publishToastIcon');
            const ttl   = document.getElementById('publishToastTitle');
            const msg   = document.getElementById('publishToastMsg');

            if(type === 'published') {
                bar.style.background = 'linear-gradient(90deg,#28a745,#20c997)';
                iconWrap.style.background = 'rgba(40,167,69,0.12)';
                icon.className = 'fa-solid fa-circle-check';
                icon.style.color = '#28a745';
                ttl.style.color = '#1a5c2e';
            } else {
                bar.style.background = 'linear-gradient(90deg,#e65100,#ff7043)';
                iconWrap.style.background = 'rgba(230,81,0,0.10)';
                icon.className = 'fa-solid fa-circle-xmark';
                icon.style.color = '#e65100';
                ttl.style.color = '#7f2200';
            }
            ttl.textContent = title;
            msg.textContent = message;

            toast.style.display = 'block';
            toast.style.animation = 'slideInToast 0.35s cubic-bezier(.4,0,.2,1)';

            if(_toastTimer) clearTimeout(_toastTimer);
            _toastTimer = setTimeout(() => hidePublishToast(), 4500);
        }

        function hidePublishToast() {
            const toast = document.getElementById('publishSuccessToast');
            toast.style.animation = 'fadeOutToast 0.3s cubic-bezier(.4,0,.2,1) forwards';
            setTimeout(() => { toast.style.display = 'none'; }, 300);
            if(_toastTimer) { clearTimeout(_toastTimer); _toastTimer = null; }
        }
;

        window.__mountAddSchedule = function(__addSearch) {
            // ---------- Existing Setup (Sidebar, Status, etc.) ----------
            const backBtn = document.getElementById('backBtn');
            const prevStepBtn = document.getElementById('prevStep');
            const nextStepBtn = document.getElementById('nextStep');
            const steps = document.querySelectorAll('.form-step');
            const stepCircles = document.querySelectorAll('.step-circle');
            const stepLabels = document.querySelectorAll('.step-label');
            const progressSteps = document.querySelectorAll('.progress-step');
            let currentStep = 1;
            const totalSteps = 5;
            const selectAllDaysBtn = document.getElementById('selectAllDays');
            const deselectAllDaysBtn = document.getElementById('deselectAllDays');
            const dayButtons = document.querySelectorAll('.day-btn:not(#selectAllDays):not(#deselectAllDays)');
            let selectedDays = [];

            const flightStatusCheckboxes = document.querySelectorAll('input[name="flightStatus"]');
            const salesStatusCheckboxes = document.querySelectorAll('input[name="salesStatus"]');
            const webCheckinStatusCheckboxes = document.querySelectorAll('input[name="webCheckinStatus"]');

            // Constants for storage
            const FLIGHT_DATA_STORAGE_KEY = 'flight_schedules_data';

            // Check if we're in edit mode
            const urlParams = new URLSearchParams(__addSearch);
            const isEditMode = urlParams.get('edit') === 'true';
            let editIndex = null;
            let editData = null;

            if (isEditMode) {
                editIndex = sessionStorage.getItem('editFlightIndex');
                editData = JSON.parse(sessionStorage.getItem('editFlightData') || 'null');
                document.getElementById('formTitleText').textContent = 'Edit Flight Schedule';
            } else {
                document.getElementById('formTitleText').textContent = 'Configure Flight Schedule';
            }

            // BACK BUTTON: closes the tab and returns to the previous page (Flight Schedules)
            backBtn.addEventListener('click', function() {
                // Navigate back to the Flight Schedules page - this effectively closes current tab/returns to previous page
                window.closeAddScheduleView();
            });

            // Navigation
            nextStepBtn.addEventListener('click', function() {
                if (currentStep < totalSteps) { 
                    currentStep++; 
                    updateStepDisplay(); 
                } else {
                    // On step 5, save the schedule
                    saveFlightSchedule();
                }
            });
            prevStepBtn.addEventListener('click', function() { if (currentStep > 1) { currentStep--; updateStepDisplay(); } });

            // Day buttons logic with Select All / Deselect All
            function updateSelectAllButton() {
                if (selectedDays.length === dayButtons.length) {
                    selectAllDaysBtn.style.display = 'none';
                    deselectAllDaysBtn.style.display = 'inline-block';
                } else {
                    selectAllDaysBtn.style.display = 'inline-block';
                    deselectAllDaysBtn.style.display = 'none';
                }
                document.getElementById('operatingDays').value = JSON.stringify(selectedDays);
            }

            dayButtons.forEach(button => {
                button.addEventListener('click', function() {
                    const day = this.getAttribute('data-day');
                    if (this.classList.contains('active')) {
                        this.classList.remove('active');
                        selectedDays = selectedDays.filter(d => d !== day);
                    } else {
                        this.classList.add('active');
                        selectedDays.push(day);
                    }
                    updateSelectAllButton();
                });
            });

            selectAllDaysBtn.addEventListener('click', function() {
                dayButtons.forEach(btn => { btn.classList.add('active'); const day = btn.getAttribute('data-day'); if (!selectedDays.includes(day)) selectedDays.push(day); });
                updateSelectAllButton();
            });

            deselectAllDaysBtn.addEventListener('click', function() {
                dayButtons.forEach(btn => btn.classList.remove('active'));
                selectedDays = [];
                updateSelectAllButton();
            });

            // Status checkbox setup
            function setupStatusCheckboxes() {
                flightStatusCheckboxes.forEach(cb => cb.addEventListener('change', function() {
                    if (this.checked) flightStatusCheckboxes.forEach(c => { if (c !== this) c.checked = false; });
                    else if (!Array.from(flightStatusCheckboxes).some(c => c.checked)) this.checked = true;
                }));
                salesStatusCheckboxes.forEach(cb => cb.addEventListener('change', function() {
                    if (this.checked) salesStatusCheckboxes.forEach(c => { if (c !== this) c.checked = false; });
                    else if (!Array.from(salesStatusCheckboxes).some(c => c.checked)) this.checked = true;
                }));
                webCheckinStatusCheckboxes.forEach(cb => cb.addEventListener('change', function() {
                    if (this.checked) webCheckinStatusCheckboxes.forEach(c => { if (c !== this) c.checked = false; });
                    else if (!Array.from(webCheckinStatusCheckboxes).some(c => c.checked)) this.checked = true;
                }));
            }
            setupStatusCheckboxes();

            // Step circle click
            progressSteps.forEach(step => step.addEventListener('click', function() {
                const stepNum = parseInt(this.getAttribute('data-step'));
                if (stepNum !== currentStep) { currentStep = stepNum; updateStepDisplay(); }
            }));

            function updateStepDisplay() {
                steps.forEach(step => step.classList.remove('active'));
                document.getElementById(`step${currentStep}`).classList.add('active');
                stepCircles.forEach((circle, index) => {
                    circle.classList.remove('active', 'completed');
                    if (index + 1 === currentStep) { circle.classList.add('active'); stepLabels[index].classList.add('active'); }
                    else if (index + 1 < currentStep) circle.classList.add('completed');
                });
                prevStepBtn.disabled = currentStep === 1;
                if (currentStep === totalSteps) {
                    nextStepBtn.innerHTML = 'Save Schedules <i class="fa-solid fa-check"></i>';
                } else {
                    nextStepBtn.innerHTML = 'Next <i class="fa-solid fa-arrow-right"></i>';
                }
            }

            function initForm() {
                // Show From/To dates as dd/mm/yyyy (the underlying value stays yyyy-mm-dd)
                if (window.flatpickr) {
                    ['startDate', 'endDate'].forEach(id => flatpickr('#' + id, { dateFormat: 'Y-m-d', altInput: true, altFormat: 'd/m/Y', altInputClass: 'form-control', allowInput: false, static: true }));
                }
                const setDateField = (id, iso) => { const el = document.getElementById(id); if (el._flatpickr) el._flatpickr.setDate(iso, true); else el.value = iso; };
                const today = new Date(); 
                const nextMonth = new Date(); 
                nextMonth.setMonth(nextMonth.getMonth() + 1);
                
                const formatDate = (date) => {
                    const year = date.getFullYear();
                    const month = String(date.getMonth() + 1).padStart(2, '0');
                    const day = String(date.getDate()).padStart(2, '0');
                    return `${year}-${month}-${day}`;
                };

                if (isEditMode && editData) {
                    const airlineCode = editData.flightNumber.substring(0, 2);
                    const flightNum = editData.flightNumber.substring(2);
                    document.getElementById('airlineCode').value = airlineCode;
                    document.getElementById('flightNumber').value = flightNum;
                    
                    const aircraftSelect = document.getElementById('aircraftType');
                    const normAc = s => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '').replace('dhc8', 'dash8');
                    let acIdx = -1;
                    for (let i = 1; i < aircraftSelect.options.length && acIdx < 0; i++) { if (editData.aircraftReg && aircraftSelect.options[i].text.includes(editData.aircraftReg)) acIdx = i; }
                    for (let i = 1; i < aircraftSelect.options.length && acIdx < 0; i++) { if (normAc(aircraftSelect.options[i].text).includes(normAc(editData.aircraftName))) acIdx = i; }
                    if (acIdx > 0) aircraftSelect.selectedIndex = acIdx;
                    
                    const parseDate = (dateStr) => {
                        if (!dateStr) return '';
                        const parts = dateStr.split('-');
                        if (parts.length === 3) {
                            return `${parts[2]}-${parts[1]}-${parts[0]}`;
                        }
                        return '';
                    };
                    
                    setDateField('startDate', parseDate(editData.startDate));
                    setDateField('endDate', parseDate(editData.endDate));
                    
                    selectedDays = [...editData.operatingDays];
                    dayButtons.forEach(btn => {
                        const day = btn.getAttribute('data-day');
                        if (selectedDays.includes(day)) {
                            btn.classList.add('active');
                        } else {
                            btn.classList.remove('active');
                        }
                    });
                    updateSelectAllButton();
                    
                    document.querySelector('#flightActive').checked = editData.flightStatus === 'active';
                    document.querySelector('#flightInactive').checked = editData.flightStatus === 'inactive';
                    document.querySelector('#salesOpen').checked = editData.salesStatus === 'open';
                    document.querySelector('#salesClose').checked = editData.salesStatus === 'close';
                    document.querySelector('#webCheckinOn').checked = editData.webCheckinStatus === 'on';
                    document.querySelector('#webCheckinOff').checked = editData.webCheckinStatus === 'off';
                    document.getElementById('gdsNotice').style.display = editData.publishStatus === 'published' ? 'inline-flex' : 'none';
                    (editData.displayCommentOn || []).forEach(v => { const c = document.querySelector('#displayCommentChips input[value="' + v + '"]'); if (c) c.checked = true; });
                }   // Add form: dates start empty
                
                document.getElementById('airlineCode').addEventListener('input', function() { this.value = this.value.toUpperCase().slice(0,2); });
                document.getElementById('flightNumber').addEventListener('input', function() { this.value = this.value.replace(/[^0-9]/g, '').slice(0,4); });
                
                if (!isEditMode) {
                    dayButtons.forEach(btn => btn.classList.remove('active'));
                    selectedDays = [];
                    updateSelectAllButton();
                }
            }
            initForm();

            function saveFlightSchedule() {
                const airlineCode = document.getElementById('airlineCode').value;
                const flightNum = document.getElementById('flightNumber').value;
                if (!airlineCode || !flightNum) {
                    showError('Flight number is required');
                    return;
                }
                
                const flightNumber = airlineCode + flightNum;
                
                const aircraftSelect = document.getElementById('aircraftType');
                if (!aircraftSelect.value) {
                    showError('Aircraft type is required');
                    return;
                }
                
                const startDate = document.getElementById('startDate').value;
                const endDate = document.getElementById('endDate').value;
                if (!startDate || !endDate) {
                    showError('Validity period dates are required');
                    return;
                }
                
                if (selectedDays.length === 0) {
                    showError('At least one operating day must be selected');
                    return;
                }
                
                let route = 'DAC → CXB';
                const firstLegDep = document.querySelector('.dep-select');
                const firstLegArr = document.querySelector('.arr-select');
                if (firstLegDep && firstLegDep.value && firstLegArr && firstLegArr.value) {
                    route = `${firstLegDep.value} → ${firstLegArr.value}`;
                }
                
                let time = '07:00 → 07:55 LT';
                const depTime = document.querySelector('.dep-time');
                const arrTime = document.querySelector('.arr-time');
                if (depTime && depTime.value && arrTime && arrTime.value) {
                    time = `${depTime.value} → ${arrTime.value} LT`;
                }
                
                const aircraftFull = aircraftSelect.value;
                const aircraftParts = aircraftFull.split(' ');
                const aircraftName = aircraftParts.slice(0, -1).join(' ');
                const aircraftReg = aircraftParts[aircraftParts.length - 1] || 'S2-XXX';
                
                let flightStatus = 'inactive';
                flightStatusCheckboxes.forEach(cb => { if (cb.checked) flightStatus = cb.value; });
                
                let salesStatus = 'close';
                salesStatusCheckboxes.forEach(cb => { if (cb.checked) salesStatus = cb.value; });
                
                let webCheckinStatus = 'off';
                webCheckinStatusCheckboxes.forEach(cb => { if (cb.checked) webCheckinStatus = cb.value; });
                
                const formatDateForStorage = (dateStr) => {
                    if (!dateStr) return '';
                    const parts = dateStr.split('-');
                    return `${parts[2]}-${parts[1]}-${parts[0]}`;
                };
                
                const newSchedule = {
                    flightNumber: flightNumber,
                    route: route,
                    time: time,
                    aircraftName: aircraftName,
                    aircraftReg: aircraftReg,
                    operatingDays: selectedDays,
                    startDate: formatDateForStorage(startDate),
                    endDate: formatDateForStorage(endDate),
                    flightStatus: flightStatus,
                    salesStatus: salesStatus,
                    webCheckinStatus: webCheckinStatus,
                    displayCommentOn: Array.from(document.querySelectorAll('#displayCommentChips input:checked')).map(el => el.value)
                };
                
                let flightData = [];
                try {
                    const saved = localStorage.getItem(FLIGHT_DATA_STORAGE_KEY);
                    flightData = saved ? JSON.parse(saved) : [];
                } catch (e) {
                    flightData = [];
                }
                
                if (isEditMode && editIndex !== null) {
                    // keep fields the form doesn't edit (publish status, codeshare, SSIM, ...) and log what changed
                    const old = flightData[editIndex] || {};
                    const changes = [];
                    ['flightNumber','route','time','aircraftName','aircraftReg','startDate','endDate','flightStatus','salesStatus','webCheckinStatus'].forEach(k => { if (old[k] !== undefined && String(old[k]) !== String(newSchedule[k])) changes.push(`${k}: ${old[k]} → ${newSchedule[k]}`); });
                    if ((old.operatingDays || []).join() !== newSchedule.operatingDays.join()) changes.push(`operatingDays: ${(old.operatingDays || []).join(', ')} → ${newSchedule.operatingDays.join(', ')}`);
                    flightData[editIndex] = Object.assign({}, old, newSchedule);
                    try { addHistoryEntry(newSchedule.flightNumber, 'Schedule modified', changes.join('; ') || 'Schedule edited'); } catch (e) {}
                } else {
                    flightData.push(newSchedule);
                }
                
                localStorage.setItem(FLIGHT_DATA_STORAGE_KEY, JSON.stringify(flightData));
                
                document.getElementById('successAlert').style.display = 'flex';
                setTimeout(() => {
                    document.getElementById('successAlert').style.display = 'none';
                    sessionStorage.removeItem('editFlightIndex');
                    sessionStorage.removeItem('editFlightData');
                    window.closeAddScheduleView(true);
                }, 1500);
            }

            function showError(message) {
                document.getElementById('errorMessage').textContent = message;
                document.getElementById('errorAlert').style.display = 'flex';
                setTimeout(() => {
                    document.getElementById('errorAlert').style.display = 'none';
                }, 3000);
            }

            // Airport dropdown options - airports served by USS-Bangla Airlines
            const airportList = [
                "BKK - Bangkok", "BZL - Barishal", "CGP - Chattogram", "MAA - Chennai", "CXB - Cox's Bazar",
                "DEL - Delhi, Indira Gandhi Intl", "DAC - Dhaka", "DXB - Dubai Intl", "JSR - Jashore",
                "JED - Jeddah, King Abdulaziz Intl", "KTM - Kathmandu", "CCU - Kolkata", "KUL - Kuala Lumpur",
                "MCT - Muscat", "RJH - Rajshahi", "SPD - Saidpur", "SIN - Singapore", "ZYL - Sylhet"
            ];

            // ============================================================
            // CITY PAIR LEGS — persistent, dynamic, with departure/arrival saving
            // ============================================================
            const container = document.getElementById('cityPairLegsContainer');
            const addBtn = document.getElementById('addCityPairBtn');

            // legData stores { legNumber, dep, arr, depTime, arrTime, depTerm, arrTerm, checkinMin, boardingMin, checkinComment }
            let legData = [];

            function getAirportOptions(selectedCode) {
                let html = '<option value="">Select Airport</option>';
                airportList.forEach(airport => {
                    const code = airport.split(' - ')[0];
                    html += `<option value="${code}" ${code === selectedCode ? 'selected' : ''}>${airport}</option>`;
                });
                return html;
            }

            function createLegElement(legObj, isFirst) {
                const legDiv = document.createElement('div');
                legDiv.className = 'leg-item';
                legDiv.setAttribute('data-leg', legObj.legNumber);

                const deleteBtn = isFirst ? '' : `<button type="button" class="delete-leg-btn action-icon-btn delete" title="Remove this leg"><i class="fa-solid fa-trash"></i></button>`;

                legDiv.innerHTML = `
                    <div class="leg-header">
                        <h3 class="step-subtitle">
                            City Pair Information &mdash; Leg ${legObj.legNumber}
                            ${legObj.dep && legObj.arr ? `<span class="leg-saved-badge"><i class="fa-solid fa-circle-check"></i> ${legObj.dep} → ${legObj.arr}</span>` : ''}
                        </h3>
                        <div class="leg-actions">
                            <button type="button" class="edit-leg-btn action-icon-btn edit" title="Edit"><i class="fa-solid fa-pen"></i></button>
                            <button type="button" class="save-leg-btn action-icon-btn save" title="Save" style="display:none;"><i class="fa-solid fa-check"></i></button>
                            ${deleteBtn}
                        </div>
                    </div>
                    <table class="config-table leg-table">
                        <thead>
                            <tr>
                                <th>Departure *</th><th>Arrival *</th>
                                <th>Dep. Time *</th><th>Arr. Time *</th>
                                <th>Dep. Term.</th><th>Arr. Term.</th>
                                <th>Check-in (Mins)</th><th>Boarding (Mins)</th><th>Check-in Comment</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td><select class="form-control dep-select" disabled>${getAirportOptions(legObj.dep || '')}</select></td>
                                <td><select class="form-control arr-select" disabled>${getAirportOptions(legObj.arr || '')}</select></td>
                                <td><input type="time" class="form-control dep-time" value="${legObj.depTime || ''}" disabled></td>
                                <td><input type="time" class="form-control arr-time" value="${legObj.arrTime || ''}" disabled></td>
                                <td><input type="text" class="form-control dep-term" value="${legObj.depTerm || ''}" disabled></td>
                                <td><input type="text" class="form-control arr-term" value="${legObj.arrTerm || ''}" disabled></td>
                                <td><input type="text" class="form-control checkin-min" placeholder="Start - End" value="${legObj.checkinMin || ''}" disabled></td>
                                <td><input type="text" class="form-control boarding-min" placeholder="Start - End" value="${legObj.boardingMin || ''}" disabled></td>
                                <td><input type="text" class="form-control checkin-comment" placeholder="Comment" value="${legObj.checkinComment || ''}" disabled></td>
                            </tr>
                        </tbody>
                    </table>
                `;

                container.appendChild(legDiv);
                wireLegEvents(legDiv, isFirst);
            }

            function wireLegEvents(legDiv, isFirst) {
                const editBtn = legDiv.querySelector('.edit-leg-btn');
                const saveBtn = legDiv.querySelector('.save-leg-btn');
                const deleteBtn = legDiv.querySelector('.delete-leg-btn');

                editBtn.addEventListener('click', () => {
                    legDiv.querySelectorAll('select, input').forEach(el => el.disabled = false);
                    editBtn.style.display = 'none';
                    saveBtn.style.display = 'inline-block';
                });

                saveBtn.addEventListener('click', () => {
                    legDiv.querySelectorAll('select, input').forEach(el => el.disabled = true);
                    saveBtn.style.display = 'none';
                    editBtn.style.display = 'inline-block';

                    const legNum = parseInt(legDiv.getAttribute('data-leg'));
                    const dep = legDiv.querySelector('.dep-select').value;
                    const arr = legDiv.querySelector('.arr-select').value;

                    // Update legData
                    const idx = legData.findIndex(l => l.legNumber === legNum);
                    const updated = {
                        legNumber: legNum,
                        dep: dep,
                        arr: arr,
                        depTime: legDiv.querySelector('.dep-time').value,
                        arrTime: legDiv.querySelector('.arr-time').value,
                        depTerm: legDiv.querySelector('.dep-term').value,
                        arrTerm: legDiv.querySelector('.arr-term').value,
                        checkinMin: legDiv.querySelector('.checkin-min').value,
                        boardingMin: legDiv.querySelector('.boarding-min').value,
                        checkinComment: legDiv.querySelector('.checkin-comment').value,
                    };
                    if (idx !== -1) legData[idx] = updated;
                    else legData.push(updated);

                    saveLegsToStorage();

                    // Update saved badge in header
                    const header = legDiv.querySelector('.step-subtitle');
                    const existingBadge = header.querySelector('.leg-saved-badge');
                    if (dep && arr) {
                        const badgeHtml = `<span class="leg-saved-badge"><i class="fa-solid fa-circle-check"></i> ${dep} → ${arr}</span>`;
                        if (existingBadge) existingBadge.outerHTML = badgeHtml;
                        else header.insertAdjacentHTML('beforeend', badgeHtml);
                    } else if (existingBadge) {
                        existingBadge.remove();
                    }

                    // Refresh offer setup on step 5
                    renderOfferSetup();
                });

                if (!isFirst && deleteBtn) {
                    deleteBtn.addEventListener('click', () => {
                        const legNum = parseInt(legDiv.getAttribute('data-leg'));
                        legData = legData.filter(l => l.legNumber !== legNum);
                        legDiv.remove();
                        saveLegsToStorage();
                        renderOfferSetup();
                    });
                }
            }

            function saveLegsToStorage() {
                localStorage.setItem('cityPairLegsData', JSON.stringify(legData));
            }

            function loadLegs() {
                const saved = localStorage.getItem('cityPairLegsData');
                if (!isEditMode) { localStorage.removeItem('cityPairLegsData'); }   // Add form always starts blank
                if (isEditMode && editData && editData.route) {
                    // Edit: city pair comes from the selected schedule (e.g. "DAC → CXB", "07:00 → 08:45 LT")
                    const codes = editData.route.split('→').map(s => s.trim()).filter(Boolean);
                    const times = (editData.time || '').replace('LT', '').split('→').map(s => s.trim());
                    legData = [];
                    for (let i = 0; i + 1 < codes.length; i++) {
                        legData.push({ legNumber: i + 1, dep: codes[i], arr: codes[i + 1],
                            depTime: codes.length === 2 ? (times[0] || '') : '', arrTime: codes.length === 2 ? (times[1] || '') : '',
                            depTerm: '', arrTerm: '', checkinMin: '', boardingMin: '', checkinComment: '' });
                    }
                } else if (saved && isEditMode) {
                    try { legData = JSON.parse(saved); } catch(e) { legData = []; }
                }
                container.innerHTML = '';
                if (legData.length === 0) {
                    legData = [{ legNumber: 1, dep: '', arr: '', depTime: '', arrTime: '', depTerm: '', arrTerm: '', checkinMin: '', boardingMin: '', checkinComment: '' }];
                }
                legData.forEach((leg, i) => createLegElement(leg, i === 0));
            }

            addBtn.addEventListener('click', function() {
                const nextNum = legData.length > 0 ? Math.max(...legData.map(l => l.legNumber)) + 1 : 2;
                const newLeg = { legNumber: nextNum, dep: '', arr: '', depTime: '', arrTime: '', depTerm: '', arrTerm: '', checkinMin: '', boardingMin: '', checkinComment: '' };
                legData.push(newLeg);
                createLegElement(newLeg, false);
                saveLegsToStorage();
            });

            loadLegs();

            // ============================================================
            // OFFER SETUP — renders one template per leg, based on saved dep/arr
            // ============================================================
            // Load offer templates from localStorage (populated by offer-template.html)
            let offerTemplatesData = [];
            let offerTemplates = [];

            function loadOfferTemplatesFromStorage() {
                try {
                    const saved = localStorage.getItem('offerTemplatesData');
                    if (saved) {
                        offerTemplatesData = JSON.parse(saved);
                        // Extract just the names for the dropdown
                        offerTemplates = offerTemplatesData.map(t => ({ id: t.id, name: t.name, category: t.category, status: t.status }));
                    } else {
                        // Fallback to hardcoded templates if no data in localStorage
                        offerTemplates = [
                            { id: 201, name: 'BS321 INT DAC-CGP-MCT', category: 'International', status: 'active' },
                            { id: 202, name: 'CGP-Domestic BOEING', category: 'Domestic', status: 'active' },
                            { id: 203, name: 'BS217 / 218 S2 AJD', category: 'Domestic', status: 'active' },
                            { id: 204, name: 'BS307 DAC-SIN', category: 'International', status: 'active' },
                            { id: 205, name: 'BS308 SIN-DAC', category: 'International', status: 'active' },
                            { id: 206, name: 'BS201 INTL DAC CCU', category: 'International', status: 'active' },
                            { id: 207, name: 'CGP 2024', category: 'Domestic', status: 'active' },
                            { id: 208, name: 'JSR 2024', category: 'Domestic', status: 'active' },
                            { id: 209, name: 'BS334 DOH-CGP/DAC', category: 'International', status: 'active' },
                            { id: 210, name: 'MLE BS337', category: 'International', status: 'active' },
                            { id: 211, name: 'MLE-DAC BS338', category: 'International', status: 'active' },
                            { id: 212, name: 'BS-333 Domestic CGP', category: 'Domestic', status: 'active' },
                            { id: 213, name: 'S2AJE AJF BS321 INTL DAC-CGP-MCT', category: 'International', status: 'active' },
                            { id: 214, name: 'S2-AJE/AJF BS346', category: 'International', status: 'active' },
                            { id: 215, name: 'S2-AJE/AJF BS201 Dhaka-Kolkata', category: 'International', status: 'active' }
                        ];
                    }
                } catch(e) {
                    console.warn('Error loading offer templates:', e);
                    // Fallback templates
                    offerTemplates = [
                        { id: 201, name: 'BS321 INT DAC-CGP-MCT', category: 'International', status: 'active' },
                        { id: 202, name: 'CGP-Domestic BOEING', category: 'Domestic', status: 'active' },
                        { id: 203, name: 'BS217 / 218 S2 AJD', category: 'Domestic', status: 'active' },
                        { id: 204, name: 'BS307 DAC-SIN', category: 'International', status: 'active' },
                        { id: 205, name: 'BS308 SIN-DAC', category: 'International', status: 'active' },
                        { id: 206, name: 'BS201 INTL DAC CCU', category: 'International', status: 'active' },
                        { id: 207, name: 'CGP 2024', category: 'Domestic', status: 'active' },
                        { id: 208, name: 'JSR 2024', category: 'Domestic', status: 'active' },
                        { id: 209, name: 'BS334 DOH-CGP/DAC', category: 'International', status: 'active' },
                        { id: 210, name: 'MLE BS337', category: 'International', status: 'active' },
                        { id: 211, name: 'MLE-DAC BS338', category: 'International', status: 'active' },
                        { id: 212, name: 'BS-333 Domestic CGP', category: 'Domestic', status: 'active' },
                        { id: 213, name: 'S2AJE AJF BS321 INTL DAC-CGP-MCT', category: 'International', status: 'active' },
                        { id: 214, name: 'S2-AJE/AJF BS346', category: 'International', status: 'active' },
                        { id: 215, name: 'S2-AJE/AJF BS201 Dhaka-Kolkata', category: 'International', status: 'active' }
                    ];
                }
            }

            loadOfferTemplatesFromStorage();

            // Stored offer selections: { legNumber: templateValue }
            let offerSelections = {};
            try { offerSelections = JSON.parse(localStorage.getItem('offerSelections') || '{}'); } catch(e) {}

            function renderOfferSetup() {
                const offerContainer = document.getElementById('offerSetupContainer');
                if (!offerContainer) return;

                const savedLegs = legData.filter(l => l.dep && l.arr);

                if (savedLegs.length === 0) {
                    offerContainer.innerHTML = `
                        <div class="offer-empty-msg">
                            <i class="fa-solid fa-route"></i>
                            No city pair legs saved yet. Go to Step 2, configure your city pairs and save each leg to see offer templates here.
                        </div>`;
                    return;
                }

                offerContainer.innerHTML = '';
                savedLegs.forEach(leg => {
                    const pairKey = `${leg.dep}-${leg.arr}-leg${leg.legNumber}`;
                    const savedVal = offerSelections[pairKey] || '';

                    const optionsHtml = offerTemplates.map(t => `<option value="${t.name}" data-id="${t.id}" data-category="${t.category}" data-status="${t.status}" ${t.name === savedVal ? 'selected' : ''}>${t.name}</option>`).join('');

                    const rowDiv = document.createElement('div');
                    rowDiv.className = 'offer-row';
                    rowDiv.innerHTML = `
                        <div class="city-pair-section">
                            <div class="city-pair-label">City Pair :</div>
                            <div class="city-pair-value">
                                ${leg.dep} <span class="arrow">→</span> ${leg.arr}
                                <span class="offer-type" style="font-size:11px;color:#888;margin-left:4px;">● Leg ${leg.legNumber}</span>
                            </div>
                            <div class="offer-type" style="margin-top:4px;">
                                <i class="fa-solid fa-clock" style="font-size:11px;"></i>
                                ${leg.depTime} → ${leg.arrTime}
                            </div>
                        </div>
                        <div class="offer-template-section">
                            <div class="template-select-container">
                                <div class="offer-template-label">Offer Template</div>
                                <select class="form-control offer-template-select" data-pair="${pairKey}" data-leg="${leg.legNumber}">
                                    <option value="">— Choose Offer Template —</option>
                                    ${optionsHtml}
                                </select>
                            </div>
                            <button class="preview-btn preview-offer-btn" data-pair="${pairKey}" data-leg="${leg.legNumber}" data-dep="${leg.dep}" data-arr="${leg.arr}" data-deptime="${leg.depTime}" data-arrtime="${leg.arrTime}">
                                <i class="fa-solid fa-eye"></i> Preview
                            </button>
                        </div>
                    `;

                    // Save selection on change
                    const sel = rowDiv.querySelector('.offer-template-select');
                    sel.addEventListener('change', function() {
                        offerSelections[this.getAttribute('data-pair')] = this.value;
                        localStorage.setItem('offerSelections', JSON.stringify(offerSelections));
                        
                        // Update button data attributes with selected template info
                        const selectedOption = this.options[this.selectedIndex];
                        const prevBtn = rowDiv.querySelector('.preview-offer-btn');
                        if (selectedOption.value) {
                            prevBtn.setAttribute('data-template-id', selectedOption.getAttribute('data-id'));
                            prevBtn.setAttribute('data-template-category', selectedOption.getAttribute('data-category'));
                            prevBtn.setAttribute('data-template-status', selectedOption.getAttribute('data-status'));
                        }
                    });

                    // Preview button - opens offer-template.html?view=settings for the selected offer template
                    const prevBtn = rowDiv.querySelector('.preview-offer-btn');
                    prevBtn.addEventListener('click', function() {
                        const selectedOption = sel.options[sel.selectedIndex];
                        if (!selectedOption.value) {
                            alert('Please select an offer template first');
                            return;
                        }
                        
                        const templateId = selectedOption.getAttribute('data-id');
                        const templateName = selectedOption.value;
                        const templateCategory = selectedOption.getAttribute('data-category');
                        const templateStatus = selectedOption.getAttribute('data-status');
                        
                        // Collect flight schedule info to pass to offer-template.html?view=settings
                        const airlineCode = document.getElementById('airlineCode').value || 'BS';
                        const flightNum = document.getElementById('flightNumber').value || '';
                        const fullFlightNumber = airlineCode + flightNum;
                        
                        const depCode = this.getAttribute('data-dep') || '';
                        const arrCode = this.getAttribute('data-arr') || '';
                        const route = depCode && arrCode ? `${depCode} → ${arrCode}` : '';
                        
                        const startDateRaw = document.getElementById('startDate').value;
                        const endDateRaw   = document.getElementById('endDate').value;
                        const fmtDate = d => {
                            if (!d) return '';
                            const p = d.split('-');
                            return `${p[2]}-${p[1]}-${p[0]}`;
                        };
                        const dateRange = (startDateRaw && endDateRaw) ? `${fmtDate(startDateRaw)} to ${fmtDate(endDateRaw)}` : '';
                        
                        // Get operating days
                        const activeDays = Array.from(document.querySelectorAll('.day-btn.active:not(#selectAllDays):not(#deselectAllDays)')).map(b => b.getAttribute('data-day'));
                        const operatingDays = activeDays.length > 0 ? activeDays.join(', ') : '';
                        
                        // Open offer-template.html?view=settings in a new tab with template parameters + flight schedule info
                        const settingsUrl = `offer-template.html?view=settings&id=${encodeURIComponent(templateId)}&name=${encodeURIComponent(templateName)}&category=${encodeURIComponent(templateCategory)}&status=${encodeURIComponent(templateStatus)}&fromPreview=true&source=flightSchedule&flightNumber=${encodeURIComponent(fullFlightNumber)}&route=${encodeURIComponent(route)}&dateRange=${encodeURIComponent(dateRange)}&operatingDays=${encodeURIComponent(operatingDays)}`;
                        window.open(settingsUrl, '_blank');
                    });

                    offerContainer.appendChild(rowDiv);
                });
            }

            // ============================================================
            // PREVIEW MODAL — beautiful, rich info
            // ============================================================
            const previewModal = document.getElementById('offerPreviewModal');
            const closePreviewModalBtn = document.getElementById('closePreviewModalBtn');
            const closePreviewBtn = document.getElementById('closePreviewBtn');

            function closePreviewModal() { previewModal.style.display = 'none'; }
            closePreviewModalBtn.addEventListener('click', closePreviewModal);
            closePreviewBtn.addEventListener('click', closePreviewModal);
            previewModal.addEventListener('click', e => { if (e.target === previewModal) closePreviewModal(); });

            function openPreviewModal(btn) {
                const pairKey = btn.getAttribute('data-pair');
                const legNum  = btn.getAttribute('data-leg');
                const dep     = btn.getAttribute('data-dep');
                const arr     = btn.getAttribute('data-arr');
                const depTime = btn.getAttribute('data-deptime');
                const arrTime = btn.getAttribute('data-arrtime');

                const selectEl = document.querySelector(`.offer-template-select[data-pair="${pairKey}"]`);
                const template = selectEl ? selectEl.value : '';

                const flightNum = (document.getElementById('airlineCode').value + document.getElementById('flightNumber').value) || 'BS---';
                const aircraftSel = document.getElementById('aircraftType');
                const aircraftFull = aircraftSel.options[aircraftSel.selectedIndex]?.text || 'Not selected';

                // Validity
                const startDateRaw = document.getElementById('startDate').value;
                const endDateRaw   = document.getElementById('endDate').value;
                const fmtDate = d => { if (!d) return '—'; const p = d.split('-'); return `${p[2]}-${p[1]}-${p[0]}`; };

                // Operating days
                const allDayNames = { Mo:'Mon', Tu:'Tue', We:'Wed', Th:'Thu', Fr:'Fri', Sa:'Sat', Su:'Sun' };
                const activeDays = Array.from(document.querySelectorAll('.day-btn.active:not(#selectAllDays):not(#deselectAllDays)')).map(b => b.getAttribute('data-day'));

                // Statuses
                const flightStatus   = Array.from(document.querySelectorAll('input[name="flightStatus"]')).find(c => c.checked)?.value || 'inactive';
                const salesStatus    = Array.from(document.querySelectorAll('input[name="salesStatus"]')).find(c => c.checked)?.value || 'close';
                const webStatus      = Array.from(document.querySelectorAll('input[name="webCheckinStatus"]')).find(c => c.checked)?.value || 'off';

                // Template-specific rules
                const templateMeta = {
                    'Basic Economy':     { type:'Domestic', passType:'Zonal Air Pass', baggageEco:'1 × 20 kg', baggageBiz:'—', minStay:'1 night', refund:'Non-refundable', changeFee:'Not allowed', noShow:'100% forfeited', gds:'Amadeus · Sabre', ndc:'Level 2', ticketing:'T–1 day', horizon:'180 days', currency:'BDT' },
                    'Flexible Economy':  { type:'Regional', passType:'Flexible Pass',  baggageEco:'1 × 23 kg', baggageBiz:'—', minStay:'No min', refund:'Fully refundable', changeFee:'Free', noShow:'50% forfeited', gds:'Amadeus · Sabre · Galileo', ndc:'Level 3', ticketing:'T–3 days', horizon:'270 days', currency:'BDT · USD' },
                    'Premium Economy':   { type:'Regional', passType:'Comfort Pass',   baggageEco:'1 × 30 kg', baggageBiz:'—', minStay:'1 night', refund:'Partly refundable', changeFee:'BDT 1,500', noShow:'75% forfeited', gds:'Amadeus · Sabre', ndc:'Level 3', ticketing:'T–3 days', horizon:'270 days', currency:'BDT · USD' },
                    'Business Saver':    { type:'International', passType:'Business Pass', baggageEco:'—', baggageBiz:'2 × 32 kg', minStay:'2 nights', refund:'50% refundable', changeFee:'USD 75', noShow:'100% forfeited', gds:'Amadeus · Sabre · Galileo', ndc:'Level 4', ticketing:'T–3 days', horizon:'330 days', currency:'BDT · USD · AED' },
                    'Flexible Business': { type:'International', passType:'Executive Pass', baggageEco:'—', baggageBiz:'2 × 32 kg', minStay:'No min', refund:'Fully refundable', changeFee:'Free', noShow:'50% forfeited', gds:'Amadeus · Sabre · Galileo · Worldspan', ndc:'Level 4', ticketing:'T–7 days', horizon:'330 days', currency:'BDT · USD · GBP' },
                    'First Class':       { type:'International', passType:'Elite Pass',    baggageEco:'—', baggageBiz:'3 × 40 kg', minStay:'No min', refund:'Fully refundable', changeFee:'Free', noShow:'25% forfeited', gds:'Amadeus · Sabre · Galileo · Worldspan', ndc:'Level 4', ticketing:'T–7 days', horizon:'330 days', currency:'BDT · USD · GBP · EUR' },
                    'Group Fare':        { type:'Charter', passType:'Group Pass',       baggageEco:'1 × 20 kg', baggageBiz:'—', minStay:'2 nights', refund:'Non-refundable', changeFee:'Group fee applies', noShow:'100% forfeited', gds:'Amadeus', ndc:'Level 2', ticketing:'T–7 days', horizon:'180 days', currency:'BDT' },
                    'Corporate Fare':    { type:'International', passType:'Corporate Pass', baggageEco:'—', baggageBiz:'2 × 32 kg', minStay:'No min', refund:'Contract terms', changeFee:'Contract terms', noShow:'Contract terms', gds:'Amadeus · Sabre', ndc:'Level 3', ticketing:'T–3 days', horizon:'330 days', currency:'BDT · USD' },
                };
                const meta = template ? (templateMeta[template] || null) : null;

                // Compute block time
                function calcBlockTime(d, a) {
                    if (!d || !a) return '—';
                    const [dh, dm] = d.split(':').map(Number);
                    const [ah, am] = a.split(':').map(Number);
                    let mins = (ah * 60 + am) - (dh * 60 + dm);
                    if (mins < 0) mins += 1440;
                    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
                }
                const blockTime = calcBlockTime(depTime, arrTime);

                // Airport lookup
                const airportNames = { DAC:'Hazrat Shahjalal Intl', CXB:"Cox's Bazar", CGP:'Shah Amanat Intl', JSR:'Jessore', ZYL:'Osmani Intl', BZL:'Barisal', RJH:'Shah Makhdum', SPD:'Saidpur', DXB:'Dubai International', DOH:'Hamad International', AUH:'Zayed International', JED:'King Abdulaziz Intl', RUH:'King Khalid Intl', LHR:'London Heathrow', SIN:'Changi', BKK:'Suvarnabhumi', KUL:'KLIA', DEL:'Indira Gandhi Intl', CCU:'Netaji Subhas Chandra Bose', KTM:'Tribhuvan', CMB:'Bandaranaike', MLE:'Velana Intl', MCT:'Muscat Intl' };
                const depName = airportNames[dep] || dep;
                const arrName = airportNames[arr] || arr;

                // Days HTML
                const daysHtml = Object.entries(allDayNames).map(([code, label]) =>
                    `<span class="pv-day-pill ${activeDays.includes(code) ? 'pv-day-active' : 'pv-day-inactive'}">${label}</span>`
                ).join('');

                // Status pills
                const flPill  = flightStatus === 'active'   ? '<span class="pv-pill pv-pill-green"><i class="fa-solid fa-circle-check"></i> Active</span>'   : '<span class="pv-pill pv-pill-amber">Inactive</span>';
                const salePill = salesStatus === 'open'     ? '<span class="pv-pill pv-pill-blue"><i class="fa-solid fa-tag"></i> Open for Sales</span>'     : '<span class="pv-pill pv-pill-amber">Closed</span>';
                const webPill  = webStatus === 'on'         ? '<span class="pv-pill pv-pill-green"><i class="fa-solid fa-globe"></i> Web Check-in ON</span>' : '<span class="pv-pill pv-pill-amber">Web Check-in OFF</span>';

                // Template badge
                const tplBadgeHtml = template
                    ? `<span class="pv-template-badge has-template"><i class="fa-solid fa-file-contract"></i> ${template}</span>`
                    : `<span class="pv-template-badge no-template"><i class="fa-solid fa-triangle-exclamation"></i> No template selected</span>`;

                // Flight type badge
                const ftypeColor = { 'Domestic':'pv-pill-green', 'Regional':'pv-pill-blue', 'International':'pv-pill-purple', 'Charter':'pv-pill-amber' };
                const ftypePill = meta ? `<span class="pv-pill ${ftypeColor[meta.type] || 'pv-pill-blue'}">${meta.type}</span>` : '';

                document.getElementById('previewModalSubtitle').textContent = `Leg ${legNum}: ${dep} → ${arr}  ·  ${flightNum}`;

                document.getElementById('offerPreviewContent').innerHTML = `

                    <!-- ROUTE HERO BAND -->
                    <div class="pv-route-band">
                        <div class="pv-route-airports">
                            <div class="pv-airport-block">
                                <div class="pv-iata">${dep || '---'}</div>
                                <div class="pv-airport-name">${depName}</div>
                            </div>
                            <div class="pv-route-arrow">
                                <div class="pv-route-line"></div>
                                <div class="pv-block-time">${blockTime}</div>
                            </div>
                            <div class="pv-airport-block">
                                <div class="pv-iata">${arr || '---'}</div>
                                <div class="pv-airport-name">${arrName}</div>
                            </div>
                        </div>
                        <div class="pv-route-meta">
                            <div class="pv-flight-badge"><i class="fa-solid fa-plane-up"></i> ${flightNum}</div><br>
                            ${tplBadgeHtml}
                            ${ftypePill ? `<br><span style="display:inline-block;margin-top:4px;">${ftypePill}</span>` : ''}
                        </div>
                    </div>

                    <div class="preview-modal-body">

                        <!-- FLIGHT SCHEDULE DETAILS -->
                        <div class="pv-section">
                            <div class="pv-section-title"><i class="fa-solid fa-calendar-week"></i> Flight schedule details</div>
                            <div class="pv-grid pv-grid-4">
                                <div class="pv-field">
                                    <div class="pv-field-label">Departure</div>
                                    <div class="pv-field-value"><i class="fa-solid fa-clock" style="color:#00275e;font-size:11px;"></i> ${depTime || '—'} LT</div>
                                </div>
                                <div class="pv-field">
                                    <div class="pv-field-label">Arrival</div>
                                    <div class="pv-field-value"><i class="fa-solid fa-clock" style="color:#1A3C7A;font-size:11px;"></i> ${arrTime || '—'} LT</div>
                                </div>
                                <div class="pv-field">
                                    <div class="pv-field-label">Block time</div>
                                    <div class="pv-field-value">${blockTime}</div>
                                </div>
                                <div class="pv-field">
                                    <div class="pv-field-label">Aircraft</div>
                                    <div class="pv-field-value" style="font-size:11px;word-break:break-all;">${aircraftFull !== 'Not selected' ? aircraftFull : '<span style="color:#aaa;">Not selected</span>'}</div>
                                </div>
                            </div>
                            <div class="pv-grid pv-grid-4">
                                <div class="pv-field">
                                    <div class="pv-field-label">Leg no.</div>
                                    <div class="pv-field-value mono">Leg ${legNum}</div>
                                </div>
                                <div class="pv-field">
                                    <div class="pv-field-label">From date</div>
                                    <div class="pv-field-value">${fmtDate(startDateRaw)}</div>
                                </div>
                                <div class="pv-field">
                                    <div class="pv-field-label">To date</div>
                                    <div class="pv-field-value">${fmtDate(endDateRaw)}</div>
                                </div>
                                <div class="pv-field">
                                    <div class="pv-field-label">Season</div>
                                    <div class="pv-field-value mono">IATA S26</div>
                                </div>
                            </div>
                            <!-- Operating Days -->
                            <div style="padding:8px 14px 4px;border-bottom:1px solid #e2e8f0;">
                                <div class="pv-field-label" style="margin-bottom:6px;"><i class="fa-solid fa-calendar-days"></i> Operating days</div>
                            </div>
                            <div class="pv-days-row">${daysHtml}</div>
                        </div>

                        <!-- FLIGHT STATUS -->
                        <div class="pv-section">
                            <div class="pv-section-title"><i class="fa-solid fa-signal"></i> Flight status &amp; controls</div>
                            <div class="pv-status-row">
                                ${flPill}
                                ${salePill}
                                ${webPill}
                            </div>
                        </div>

                        <!-- PASS SYSTEM & ANCILLARY RULES (only shown if template selected) -->
                        ${meta ? `
                        <div class="pv-section">
                            <div class="pv-section-title"><i class="fa-solid fa-id-card"></i> Pass system &amp; ancillary rules</div>
                            <div class="pv-grid pv-grid-3">
                                <div class="pv-field">
                                    <div class="pv-field-label">Pass type</div>
                                    <div class="pv-field-value">${meta.passType}</div>
                                </div>
                                <div class="pv-field">
                                    <div class="pv-field-label">Baggage (Economy)</div>
                                    <div class="pv-field-value">${meta.baggageEco}</div>
                                </div>
                                <div class="pv-field">
                                    <div class="pv-field-label">Baggage (Business)</div>
                                    <div class="pv-field-value">${meta.baggageBiz}</div>
                                </div>
                            </div>
                            <div class="pv-grid pv-grid-3">
                                <div class="pv-field">
                                    <div class="pv-field-label">Min. stay</div>
                                    <div class="pv-field-value">${meta.minStay}</div>
                                </div>
                                <div class="pv-field">
                                    <div class="pv-field-label">Refund policy</div>
                                    <div class="pv-field-value">${meta.refund}</div>
                                </div>
                                <div class="pv-field">
                                    <div class="pv-field-label">Change fee</div>
                                    <div class="pv-field-value">${meta.changeFee}</div>
                                </div>
                            </div>
                            <div class="pv-grid pv-grid-2">
                                <div class="pv-field" style="border-bottom:none;">
                                    <div class="pv-field-label">No-show penalty</div>
                                    <div class="pv-field-value">${meta.noShow}</div>
                                </div>
                                <div class="pv-field" style="border-bottom:none;">
                                    <div class="pv-field-label">Currency</div>
                                    <div class="pv-field-value">${meta.currency}</div>
                                </div>
                            </div>
                        </div>

                        <!-- OFFER CONTROL & DISTRIBUTION -->
                        <div class="pv-section">
                            <div class="pv-section-title"><i class="fa-solid fa-network-wired"></i> Offer control &amp; distribution</div>
                            <div class="pv-grid pv-grid-4">
                                <div class="pv-field">
                                    <div class="pv-field-label">GDS availability</div>
                                    <div class="pv-field-value" style="font-size:11px;">${meta.gds}</div>
                                </div>
                                <div class="pv-field">
                                    <div class="pv-field-label">NDC tier</div>
                                    <div class="pv-field-value">${meta.ndc}</div>
                                </div>
                                <div class="pv-field">
                                    <div class="pv-field-label">Ticketing deadline</div>
                                    <div class="pv-field-value">${meta.ticketing}</div>
                                </div>
                                <div class="pv-field">
                                    <div class="pv-field-label">Booking horizon</div>
                                    <div class="pv-field-value">${meta.horizon}</div>
                                </div>
                            </div>
                        </div>
                        ` : `
                        <div class="pv-note">
                            <i class="fa-solid fa-circle-info"></i>
                            <span>Select an offer template above to see pass system rules, ancillary details, and distribution settings for this city pair leg.</span>
                        </div>
                        `}

                        <div class="pv-note">
                            <i class="fa-solid fa-circle-info"></i>
                            <span>This preview reflects the offer template configuration that will be applied to <strong>Leg ${legNum}: ${dep} → ${arr}</strong> when the schedule is saved. Actual inventory capacity is governed by the aircraft configuration.</span>
                        </div>

                    </div><!-- /preview-modal-body -->
                `;

                previewModal.style.display = 'flex';
            }

            // ============================================================
            // APPLY OFFER TEMPLATE — confirmation modal → open background job list
            // ============================================================
            const offerConfirmModal = document.getElementById('offerConfirmModal');
            const offerConfirmCancelBtn = document.getElementById('offerConfirmCancelBtn');
            const offerConfirmOkBtn = document.getElementById('offerConfirmOkBtn');
            const applyOfferTemplateBtn = document.getElementById('applyOfferTemplateBtn');

            if (applyOfferTemplateBtn) {
                applyOfferTemplateBtn.addEventListener('click', function(e) {
                    e.preventDefault();
                    e.stopPropagation();
                    console.log('Apply offer template button clicked');
                    
                    // Build schedule label from flight number + date range
                    const airlineCode = document.getElementById('airlineCode').value || 'BS';
                    const flightNum = document.getElementById('flightNumber').value || '184';
                    const startRaw = document.getElementById('startDate').value;
                    const endRaw = document.getElementById('endDate').value;
                    const fmtD = d => { if (!d) return '—'; const p = d.split('-'); return `${p[2]}/${p[1]}/${p[0]}`; };
                    const label = `${airlineCode}${flightNum}(${fmtD(startRaw)}-${fmtD(endRaw)})`;
                    document.getElementById('offerConfirmScheduleLabel').textContent = label;

                    // Store for background job list
                    sessionStorage.setItem('bgJobFlightNumber', airlineCode + flightNum);
                    sessionStorage.setItem('bgJobStartDate', fmtD(startRaw));
                    sessionStorage.setItem('bgJobEndDate', fmtD(endRaw));

                    // Show modal using class
                    offerConfirmModal.classList.add('show');
                    console.log('Modal displayed');
                });
            } else {
                console.error('Apply offer template button not found');
            }

            if (offerConfirmCancelBtn) {
                offerConfirmCancelBtn.addEventListener('click', function() {
                    offerConfirmModal.classList.remove('show');
                });
            }

            if (offerConfirmOkBtn) {
                offerConfirmOkBtn.addEventListener('click', function() {
                    offerConfirmModal.classList.remove('show');
                    setTimeout(() => {
                        window.open('flight-schedules.html?bgjobs=true', '_blank');
                    }, 300);
                });
            }

            if (offerConfirmModal) {
                offerConfirmModal.addEventListener('click', function(e) {
                    if (e.target === offerConfirmModal) {
                        offerConfirmModal.classList.remove('show');
                    }
                });
            }

            // Any city-pair leg still open for editing (departure + arrival chosen) is saved when you reach Offer Setup
            function commitPendingLegs() {
                document.querySelectorAll('#cityPairLegsContainer .leg-item').forEach(leg => {
                    const saveBtn = leg.querySelector('.save-leg-btn');
                    const open = saveBtn && saveBtn.style.display !== 'none';
                    if (open && leg.querySelector('.dep-select').value && leg.querySelector('.arr-select').value) saveBtn.click();
                });
            }

            // Render offer setup when navigating to step 5
            const origUpdateStepDisplay = updateStepDisplay;
            // Extend step display to refresh offer when reaching step 5
            document.getElementById('nextStep').addEventListener('click', function() {
                if (currentStep === 4) {
                    // Will transition to step 5 after click — use setTimeout to render after step change
                    setTimeout(function () { commitPendingLegs(); renderOfferSetup(); }, 50);
                }
            });
            document.querySelectorAll('.progress-step').forEach(step => {
                step.addEventListener('click', function() {
                    const num = parseInt(this.getAttribute('data-step'));
                    if (num === 5) setTimeout(function () { commitPendingLegs(); renderOfferSetup(); }, 50);
                });
            });

            // Initial render if starting on step 5
            if (currentStep === 5) renderOfferSetup();
            const passengerConfigBody = document.getElementById('passengerConfigBody');
            const ssrBody = document.getElementById('ssrBody');

            const cabinOptions = ['First Class', 'Business Class', 'Economy', 'Premium Economy'];
            const passengerTypeOptions = ['Infant', 'Child', 'Adult'];

            const ssrOptions = [
                'SEMN - Ship\'s crew - Seamen', 'XBAG - Excess baggage', 'UMNIR - Unaccompanied minor', 'CHLD - Child',
                'INFT - Infant', 'SMSB - Smoking Bulkhead Seat', 'TKNE - Ticket Number for Electronic Tickets',
                'ADTK - Advise if ticketed', 'TKNX - AIRIMP back-up code for EDIFACT cancel e',
                'AOXY - Airline Supplied Oxygen', 'PETC - Animal in Cabin', 'AVIH - Animal In Hold',
                'AVML - Asian Vegetarian Meal', 'TKNC - Automatically generated paper TCNs',
                'BSCT - Bassinet / Carrycot / Baby Basket', 'Food (BBML,VGML)', 'Wheelchair', 'Extra Baggage'
            ];

            function attachPassengerRowEvents(row) {
                const editBtn = row.querySelector('.edit');
                const deleteBtn = row.querySelector('.delete');
                if (editBtn) {
                    editBtn.addEventListener('click', function() {
                        row.querySelectorAll('select, input').forEach(el => el.disabled = false);
                        editBtn.style.display = 'none';
                        let saveBtn = row.querySelector('.save');
                        if (!saveBtn) {
                            saveBtn = document.createElement('button');
                            saveBtn.className = 'action-icon-btn save';
                            saveBtn.innerHTML = '<i class="fa-solid fa-check"></i>';
                            saveBtn.title = 'Save';
                            row.querySelector('td:last-child').appendChild(saveBtn);
                        } else {
                            saveBtn.style.display = 'inline-block';
                        }
                        saveBtn.addEventListener('click', function() {
                            row.querySelectorAll('select, input').forEach(el => el.disabled = true);
                            editBtn.style.display = 'inline-block';
                            saveBtn.style.display = 'none';
                        }, { once: true });
                    });
                }
                if (deleteBtn) {
                    deleteBtn.addEventListener('click', function() {
                        if (row.classList.contains('last-row')) return;
                        row.remove();
                    });
                }
            }

            function renderPassengerConfig() {
                let html = '';
                // Add form: no pre-filled rows (two blank rows are created below). Edit keeps the existing rows.
                // Edit: starting split follows the selected aircraft's capacity (never above it)
                const acSel = document.getElementById('aircraftType');
                const capNow = parseInt(acSel.options[acSel.selectedIndex]?.dataset.seats || '0', 10);
                const childSeats = Math.floor(capNow * 0.10), infantSeats = Math.floor(capNow * 0.05);
                const rows = (isEditMode && capNow) ? [
                    { type: 'Adult', cabin: 'Economy', seats: capNow - childSeats - infantSeats },
                    { type: 'Child', cabin: 'Economy', seats: childSeats },
                    { type: 'Infant', cabin: 'Economy', seats: infantSeats }
                ] : [];
                rows.forEach((r) => {
                    html += `<tr>
                        <td><select class="form-control" disabled>${passengerTypeOptions.map(opt => `<option value="${opt}" ${opt===r.type?'selected':''}>${opt}</option>`).join('')}</select></td>
                        <td><select class="form-control cabin-wide" disabled>${cabinOptions.map(opt => `<option value="${opt}" ${opt===r.cabin?'selected':''}>${opt}</option>`).join('')}</select></td>
                        <td><input type="number" class="form-control" value="${r.seats}" disabled></td>
                        <td><button class="action-icon-btn edit" title="Edit"><i class="fa-solid fa-pen"></i></button><button class="action-icon-btn delete" title="Delete"><i class="fa-solid fa-trash"></i></button></td>
                    </tr>`;
                });
                html += `<tr class="last-row">
                    <td><select class="form-control"><option value="">Select passenger type</option>${passengerTypeOptions.map(opt => `<option value="${opt}">${opt}</option>`).join('')}</select></td>
                    <td><select class="form-control cabin-wide"><option value="">Select cabin</option>${cabinOptions.map(opt => `<option value="${opt}">${opt}</option>`).join('')}</select></td>
                    <td><input type="number" class="form-control" value="0"></td>
                    <td><button class="action-icon-btn add" id="addPassengerRowBtn" title="Add new row"><i class="fa-solid fa-plus"></i></button></td>
                </tr>`;
                passengerConfigBody.innerHTML = html;
                passengerConfigBody.querySelectorAll('tr:not(.last-row)').forEach(row => attachPassengerRowEvents(row));
                const buildPassengerRow = (type, cabin, seats, locked) => {
                    const row = document.createElement('tr');
                    const dis = locked ? ' disabled' : '';
                    row.innerHTML = `
                        <td><select class="form-control"${dis}><option value="">Select passenger type</option>${passengerTypeOptions.map(opt => `<option value="${opt}" ${opt === type ? 'selected' : ''}>${opt}</option>`).join('')}</select></td>
                        <td><select class="form-control cabin-wide"${dis}><option value="">Select cabin</option>${cabinOptions.map(opt => `<option value="${opt}" ${opt === cabin ? 'selected' : ''}>${opt}</option>`).join('')}</select></td>
                        <td><input type="number" class="form-control" value="${seats}"${dis}></td>
                        <td><button class="action-icon-btn edit" title="Edit"><i class="fa-solid fa-pen"></i></button><button class="action-icon-btn delete" title="Delete"><i class="fa-solid fa-trash"></i></button></td>
                    `;
                    return row;
                };
                // "+" takes what is typed in the entry row, adds it as a saved row BELOW the previous rows, and clears the entry row
                document.getElementById('addPassengerRowBtn')?.addEventListener('click', function() {
                    const lastRow = passengerConfigBody.querySelector('.last-row');
                    const [typeSel, cabinSel] = lastRow.querySelectorAll('select');
                    const seatsInput = lastRow.querySelector('input[type="number"]');
                    [typeSel, cabinSel].forEach(s => { s.style.borderColor = s.value ? '' : '#dc3545'; });
                    if (!typeSel.value || !cabinSel.value) return;
                    const newRow = buildPassengerRow(typeSel.value, cabinSel.value, seatsInput.value || 0, true);
                    passengerConfigBody.insertBefore(newRow, lastRow);
                    attachPassengerRowEvents(newRow);
                    typeSel.value = ''; cabinSel.value = ''; seatsInput.value = 0;
                });
                if (!isEditMode) {
                    // Two rows by default: one blank row already open for editing + the entry row
                    const firstRow = buildPassengerRow('', '', 0, false);
                    passengerConfigBody.insertBefore(firstRow, passengerConfigBody.querySelector('.last-row'));
                    attachPassengerRowEvents(firstRow);
                    firstRow.querySelector('.edit').click();
                }            }

            function attachSSRRowEvents(row) {
                const editBtn = row.querySelector('.edit');
                const deleteBtn = row.querySelector('.delete');
                if (editBtn) {
                    editBtn.addEventListener('click', function() {
                        row.querySelectorAll('select, input').forEach(el => el.disabled = false);
                        editBtn.style.display = 'none';
                        let saveBtn = row.querySelector('.save');
                        if (!saveBtn) {
                            saveBtn = document.createElement('button');
                            saveBtn.className = 'action-icon-btn save';
                            saveBtn.innerHTML = '<i class="fa-solid fa-check"></i>';
                            saveBtn.title = 'Save';
                            row.querySelector('td:last-child').appendChild(saveBtn);
                        } else {
                            saveBtn.style.display = 'inline-block';
                        }
                        saveBtn.addEventListener('click', function() {
                            row.querySelectorAll('select, input').forEach(el => el.disabled = true);
                            editBtn.style.display = 'inline-block';
                            saveBtn.style.display = 'none';
                        }, { once: true });
                    });
                }
                if (deleteBtn) {
                    deleteBtn.addEventListener('click', function() {
                        if (row.classList.contains('ssr-last-row')) return;
                        row.remove();
                    });
                }
            }

            function renderSSR() {
                let html = '';
                // Add form: no pre-filled row (two blank rows are created below). Edit keeps the existing row.
                const ssrRows = isEditMode ? [
                    { service: 'Food (BBML,VGML)', cabin: 'Economy', maxQty: 0, avail: 0, fare: '200 BDT' }
                ] : [];
                ssrRows.forEach((r) => {
                    html += `<tr>
                        <td><select class="form-control" disabled>${ssrOptions.map(opt => `<option value="${opt}" ${opt===r.service?'selected':''}>${opt}</option>`).join('')}</select></td>
                        <td><select class="form-control cabin-wide" disabled>${cabinOptions.map(opt => `<option value="${opt}" ${opt===r.cabin?'selected':''}>${opt}</option>`).join('')}</select></td>
                        <td><input type="number" class="form-control" value="${r.maxQty}" disabled></td>
                        <td><input type="number" class="form-control" value="${r.avail}" disabled></td>
                        <td class="fare-info-col"><div class="fare-input-group"><select class="form-control" disabled><option value="BDT">BDT</option><option value="USD">USD</option></select><input type="number" class="form-control" value="200" disabled></div></td>
                        <td><button class="action-icon-btn edit" title="Edit"><i class="fa-solid fa-pen"></i></button><button class="action-icon-btn delete" title="Delete"><i class="fa-solid fa-trash"></i></button></td>
                    </tr>`;
                });
                html += `<tr class="ssr-last-row">
                    <td><select class="form-control"><option value="">Select special service</option>${ssrOptions.map(opt => `<option value="${opt}">${opt}</option>`).join('')}</select></td>
                    <td><select class="form-control cabin-wide"><option value="">Select cabin</option>${cabinOptions.map(opt => `<option value="${opt}">${opt}</option>`).join('')}</select></td>
                    <td><input type="number" class="form-control" placeholder="0"></td>
                    <td><input type="number" class="form-control" placeholder="0"></td>
                    <td class="fare-info-col"><div class="fare-input-group"><select class="form-control"><option value="BDT">BDT</option><option value="USD">USD</option></select><input type="number" class="form-control" value="0"></div></td>
                    <td><button class="action-icon-btn add" id="addSSRRowBtn" title="Add new row"><i class="fa-solid fa-plus"></i></button></td>
                </tr>`;
                ssrBody.innerHTML = html;
                ssrBody.querySelectorAll('tr:not(.ssr-last-row)').forEach(row => attachSSRRowEvents(row));
                const buildSSRRow = (svc, cabin, maxQty, avail, cur, fare, locked) => {
                    const row = document.createElement('tr');
                    const dis = locked ? ' disabled' : '';
                    row.innerHTML = `
                        <td><select class="form-control"${dis}><option value="">Select special service</option>${ssrOptions.map(opt => `<option value="${opt}" ${opt === svc ? 'selected' : ''}>${opt}</option>`).join('')}</select></td>
                        <td><select class="form-control cabin-wide"${dis}><option value="">Select cabin</option>${cabinOptions.map(opt => `<option value="${opt}" ${opt === cabin ? 'selected' : ''}>${opt}</option>`).join('')}</select></td>
                        <td><input type="number" class="form-control" value="${maxQty}"${dis}></td>
                        <td><input type="number" class="form-control" value="${avail}"${dis}></td>
                        <td class="fare-info-col"><div class="fare-input-group"><select class="form-control"${dis}><option value="BDT" ${cur === 'BDT' ? 'selected' : ''}>BDT</option><option value="USD" ${cur === 'USD' ? 'selected' : ''}>USD</option></select><input type="number" class="form-control" value="${fare}"${dis}></div></td>
                        <td><button class="action-icon-btn edit" title="Edit"><i class="fa-solid fa-pen"></i></button><button class="action-icon-btn delete" title="Delete"><i class="fa-solid fa-trash"></i></button></td>
                    `;
                    return row;
                };
                // "+" takes what is typed in the entry row, adds it as a saved row BELOW the previous rows, and clears the entry row
                document.getElementById('addSSRRowBtn')?.addEventListener('click', function() {
                    const lastRow = ssrBody.querySelector('.ssr-last-row');
                    const [svcSel, cabinSel, curSel] = lastRow.querySelectorAll('select');
                    const [maxIn, availIn, fareIn] = lastRow.querySelectorAll('input[type="number"]');
                    [svcSel, cabinSel].forEach(s => { s.style.borderColor = s.value ? '' : '#dc3545'; });
                    if (!svcSel.value || !cabinSel.value) return;
                    const newRow = buildSSRRow(svcSel.value, cabinSel.value, maxIn.value || 0, availIn.value || 0, curSel.value, fareIn.value || 0, true);
                    ssrBody.insertBefore(newRow, lastRow);
                    attachSSRRowEvents(newRow);
                    svcSel.value = ''; cabinSel.value = ''; curSel.value = 'BDT'; maxIn.value = ''; availIn.value = ''; fareIn.value = 0;
                });
                if (!isEditMode) {
                    // Two rows by default: one blank row already open for editing + the entry row
                    const firstRow = buildSSRRow('', '', 0, 0, 'BDT', 0, false);
                    ssrBody.insertBefore(firstRow, ssrBody.querySelector('.ssr-last-row'));
                    attachSSRRowEvents(firstRow);
                    firstRow.querySelector('.edit').click();
                }            }

            renderPassengerConfig();

            // ---- Seat allocation is limited by the selected aircraft's capacity (from the dashboard fleet) ----
            const aircraftSelectEl = document.getElementById('aircraftType');
            const seatInfo = document.createElement('div');
            seatInfo.id = 'seatCapacityInfo';
            seatInfo.style.cssText = 'display:flex;flex-wrap:wrap;gap:18px;align-items:center;padding:6px 14px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;font-size:13px;';
            // Place the capacity bar on the right of the 'Passenger Configuration' sub title
            const pcTitle = document.getElementById('passengerConfigTable').previousElementSibling;
            const pcHeader = document.createElement('div');
            pcHeader.style.cssText = 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px;';
            pcTitle.before(pcHeader);
            pcTitle.style.marginBottom = '0';
            pcTitle.style.display = 'inline-flex'; pcTitle.style.alignItems = 'center'; pcTitle.style.gap = '8px';
            pcTitle.insertAdjacentHTML('beforeend', '<button type="button" class="info-tip-btn" data-tip="nesting" aria-label="Offer and availability by aircraft size"><i class="fa-solid fa-circle-info"></i></button>');
            pcHeader.appendChild(pcTitle);
            pcHeader.appendChild(seatInfo);
            const seatInputs = () => Array.from(passengerConfigBody.querySelectorAll('input[type="number"]'));
            const aircraftCapacity = () => parseInt(aircraftSelectEl.options[aircraftSelectEl.selectedIndex]?.dataset.seats || '0', 10);
            function updateSeatCapacity() {
                const cap = aircraftCapacity();
                const used = seatInputs().reduce((s, el) => s + (parseInt(el.value, 10) || 0), 0);
                if (!cap) {
                    seatInfo.innerHTML = '<span style="color:#6c757d;"><i class="fa-solid fa-circle-info"></i> Select an aircraft in step 1 to allocate seats by its capacity.</span>';
                    return;
                }
                const left = cap - used, over = left < 0;
                seatInfo.innerHTML =
                    '<span><i class="fa-solid fa-plane" style="color:#00275e;"></i> <strong>' + aircraftSelectEl.options[aircraftSelectEl.selectedIndex].text + '</strong></span>' +
                    '<span>Capacity: <strong>' + cap + '</strong> seats</span>' +
                    '<span>Allocated: <strong>' + used + '</strong></span>' +
                    '<span style="color:' + (over ? '#dc3545' : '#28a745') + ';">' + (over ? 'Over capacity by <strong>' + (-left) + '</strong>' : 'Remaining: <strong>' + left + '</strong>') + '</span>';
            }
            passengerConfigBody.addEventListener('input', function (e) {
                const el = e.target;
                if (el.type !== 'number') return;
                const cap = aircraftCapacity();
                if (cap) {
                    const others = seatInputs().filter(x => x !== el).reduce((s, x) => s + (parseInt(x.value, 10) || 0), 0);
                    const max = Math.max(0, cap - others);
                    if ((parseInt(el.value, 10) || 0) > max) el.value = max;
                }
                if (parseInt(el.value, 10) < 0) el.value = 0;
                updateSeatCapacity();
            });
            passengerConfigBody.addEventListener('click', function () { setTimeout(updateSeatCapacity, 0); });
            aircraftSelectEl.addEventListener('change', function () {
                // Smaller aircraft: scale every seat box down so the total never exceeds the new capacity
                const cap = aircraftCapacity();
                const inputs = seatInputs();
                const used = inputs.reduce((s, el) => s + (parseInt(el.value, 10) || 0), 0);
                if (cap && used > cap) inputs.forEach(el => { el.value = Math.floor((parseInt(el.value, 10) || 0) * cap / used); });
                updateSeatCapacity();
            });
            updateSeatCapacity();
            renderSSR();

            updateStepDisplay();

            // If returning from the offer template Preview page, land directly on the Offer Setup step
            if (new URLSearchParams(__addSearch).get('step') === '5') {
                currentStep = 5;
                updateStepDisplay();
                renderOfferSetup();
            }

        // Ancillary category toggle
        window.toggleAncillaryCategory = function(header) {
            const category = header.closest('.ancillary-category');
            category.classList.toggle('open');
        };

        // Toggle all product switches in a category
        window.toggleAllProducts = function(masterCb) {
            const panel = masterCb.closest('.ancillary-category').querySelector('.ancillary-products-panel');
            panel.querySelectorAll('.anc-switch input[type="checkbox"]').forEach(cb => {
                cb.checked = masterCb.checked;
            });
        };
        };
;

    window.__mountBgJobs = function() {
        // ===== JOB DATA =====
        // Retrieve flight data passed from the Add Flight Schedule form (flight-schedules.html) via sessionStorage
        const bgFlightNumber = sessionStorage.getItem('bgJobFlightNumber') || 'BS184';
        const bgStartDate    = sessionStorage.getItem('bgJobStartDate')    || '17/09/2026';
        const bgEndDate      = sessionStorage.getItem('bgJobEndDate')      || '17/03/2027';
        const scheduleLabel  = `${bgFlightNumber}(${bgStartDate}-${bgEndDate})`;

        // Helper: get today GMT string
        function getGMT(offsetMinutes = 0) {
            const d = new Date(Date.now() + offsetMinutes * 60000);
            const pad = n => String(n).padStart(2,'0');
            return `${d.getUTCFullYear()}/${pad(d.getUTCMonth()+1)}/${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
        }

        function getDayDisplay(dateStr) {
            // dateStr: 17/09/2026 → format nicely
            return dateStr;
        }

        // Build jobs array
        const todayStr = (() => {
            const d = new Date();
            const pad = n => String(n).padStart(2,'0');
            return `${d.getUTCFullYear()}/${pad(d.getUTCMonth()+1)}/${pad(d.getUTCDate())}`;
        })();

        const jobs = [
            {
                id: 19868,
                description: `Apply nesting template on schedule ${scheduleLabel}`,
                status: 'created',
                creationDate: `${todayStr} 06:45:02`,
                startProcessing: '',
                endProcessing: '',
                duration: '—',
                errorGuid: '',
                errorCityPair: '',
                errorFlightDate: '',
                errorMsg: ''
            },
            {
                id: 19867,
                description: `Apply nesting template on schedule ${scheduleLabel}`,
                status: 'processing',
                creationDate: `${todayStr} 06:10:14`,
                startProcessing: `${todayStr} 06:10:15`,
                endProcessing: '',
                duration: '00:01',
                errorGuid: '',
                errorCityPair: '',
                errorFlightDate: '',
                errorMsg: ''
            },
            {
                id: 19866,
                description: `Apply nesting template on schedule ${scheduleLabel}`,
                status: 'succeeded',
                creationDate: `${todayStr} 05:50:22`,
                startProcessing: `${todayStr} 05:50:23`,
                endProcessing: `${todayStr} 05:50:26`,
                duration: '00:03',
                errorGuid: '',
                errorCityPair: '',
                errorFlightDate: '',
                errorMsg: ''
            },
            {
                id: 19865,
                description: `Apply nesting template on schedule ${scheduleLabel}`,
                status: 'failed',
                creationDate: `${todayStr} 04:11:18`,
                startProcessing: `${todayStr} 04:11:33`,
                endProcessing: `${todayStr} 04:11:35`,
                duration: '00:02',
                errorGuid: 'a18eab8b-e80b-4e3b-899e-7cf5f9aa0dab',
                errorCityPair: 'SPD-CXB',
                errorFlightDate: '17/09/2026 00:00:00',
                errorMsg: 'This offer template cannot be used for this city pair.'
            }
        ];

        let filteredJobs = [...jobs];

        // ===== RENDER =====
        function statusBadgeHtml(status) {
            const map = {
                created:    { cls: 'created',    icon: 'fa-circle-plus',        label: 'Created'    },
                processing: { cls: 'running',    icon: 'fa-circle-notch fa-spin', label: 'Processing' },
                succeeded:  { cls: 'success',    icon: 'fa-circle-check',       label: 'Succeeded'  },
                failed:     { cls: 'failed',     icon: 'fa-circle-xmark',       label: 'Failed'     }
            };
            const s = map[status] || map.created;
            return `<span class="status-badge ${s.cls}">
                        <span class="status-dot-anim"></span>
                        <i class="fa-solid ${s.icon}" style="font-size:11px;"></i>
                        ${s.label}
                    </span>`;
        }

        function errorCellHtml(job) {
            if (!job.errorMsg) return '<span style="color:#bbb;font-size:12px;">—</span>';
            return `<div class="error-tag">
                        <div><span class="error-id">(${job.errorGuid})</span>
                        City pair: <strong>${job.errorCityPair}</strong>
                        Flight date: ${job.errorFlightDate}</div>
                        <div class="error-msg"><i class="fa-solid fa-triangle-exclamation" style="color:#e53935;font-size:11px;margin-right:4px;"></i>${job.errorMsg}</div>
                    </div>`;
        }

        function renderTable(data) {
            const tbody = document.getElementById('jobTableBody');
            if (data.length === 0) {
                tbody.innerHTML = `<tr><td colspan="8">
                    <div class="table-empty">
                        <i class="fa-solid fa-box-open"></i>
                        <p>No background jobs match the current filter.</p>
                    </div>
                </td></tr>`;
                document.getElementById('bgPageInfo').textContent = 'No records found';
                return;
            }

            tbody.innerHTML = data.map(job => `
                <tr>
                    <td><a href="#" class="job-id-link" title="View job details">${job.id}</a></td>
                    <td>
                        <div class="job-desc">${job.description}</div>
                        <div class="job-desc-flight"><i class="fa-solid fa-plane-up" style="font-size:10px;"></i>${bgFlightNumber}</div>
                    </td>
                    <td>${statusBadgeHtml(job.status)}</td>
                    <td>
                        <div class="datetime-main">${job.creationDate.split(' ')[0]}</div>
                        <div class="datetime-sub">${job.creationDate.split(' ')[1] || ''}</div>
                    </td>
                    <td>
                        ${job.startProcessing
                            ? `<div class="datetime-main">${job.startProcessing.split(' ')[0]}</div>
                               <div class="datetime-sub">${job.startProcessing.split(' ')[1] || ''}</div>`
                            : `<span style="color:#bbb;font-size:13px;">—</span>`
                        }
                    </td>
                    <td>
                        ${job.endProcessing
                            ? `<div class="datetime-main">${job.endProcessing.split(' ')[0]}</div>
                               <div class="datetime-sub">${job.endProcessing.split(' ')[1] || ''}</div>`
                            : `<span style="color:#bbb;font-size:13px;">—</span>`
                        }
                    </td>
                    <td>
                        <span class="duration-pill">
                            <i class="fa-regular fa-clock"></i>
                            ${job.duration}
                        </span>
                    </td>
                    <td class="error-cell">${errorCellHtml(job)}</td>
                </tr>
            `).join('');

            document.getElementById('bgPageInfo').textContent = `Showing 1–${data.length} of ${data.length} job${data.length !== 1 ? 's' : ''}`;
            document.getElementById('tableMetaText').textContent = `${data.length} record${data.length !== 1 ? 's' : ''} found`;
        }

        // Initial render
        renderTable(filteredJobs);
        // Set today's date as default in the filter
        (function setDefaultDate() {
            const d = new Date();
            const pad = n => String(n).padStart(2,'0');
            document.getElementById('filterDate').value = `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
        })();

        document.getElementById('filterBtn').addEventListener('click', function() {
            const statusVal = document.getElementById('filterStatus').value.toLowerCase();
            const dateVal   = document.getElementById('filterDate').value;

            filteredJobs = jobs.filter(job => {
                const statusMatch = !statusVal || job.status === statusVal;
                let dateMatch = true;
                if (dateVal) {
                    const filterDateFormatted = dateVal.replace(/-/g, '/');
                    dateMatch = job.creationDate.startsWith(filterDateFormatted);
                }
                return statusMatch && dateMatch;
            });

            renderTable(filteredJobs);
        });

        // Initial render
        renderTable(filteredJobs);

    };
;

    // ---- Info tooltips (Weight per Aircraft): live leg list, flips above/below and stays inside the viewport ----
    (function () {
        let tip = null, activeBtn = null;
        const messages = {
            pieces: 'Weight concept: number of ancillaries additional baggage. Piece concept : additional baggage piece allowance.',
            coupon: 'Maximum weight beyond bag allowance per coupon, including excess bag and ancillaries.'
        };
        const nestingBlock = function (title, rows) {
            return '<div class="ws-nest-sec"><div class="ws-nest-title">' + title + '</div>' +
                rows.map(function (r) { return '<div class="ws-nest-row"><span class="ws-rbd">' + r[0] + '</span><span class="ws-nest-val">' + r[1] + '</span><span class="ws-nest-val ws-nest-avail">' + r[2] + '</span></div>'; }).join('') + '</div>';
        };
        const nestingContent = function () {
            const std = [['Y', 10, 100], ['Q', 20, 90], ['B', 30, 70], ['Z', 40, 40]];
            return '<div class="ws-tip-head"><i class="fa-solid fa-circle-info"></i><div><strong>Offer &amp; availability by aircraft size</strong></div></div>' +
                '<div class="ws-nest-wrap">' +
                nestingBlock('As defined in the nesting template', std) +
                nestingBlock('For a 100 seats aircraft', std) +
                nestingBlock('For a 40 seats aircraft', [['Y', 10, 40], ['Q', 20, 30], ['B', 10, 10]]) +
                '</div>';
        };        const content = function (btn) {
            if (btn.dataset.tip === 'nesting') return nestingContent();
            if (messages[btn.dataset.tip]) return '<div class="ws-tip-head"><i class="fa-solid fa-circle-info"></i><div>' + messages[btn.dataset.tip] + '</div></div>';
            const legs = Array.from(document.querySelectorAll('#cityPairLegsContainer .leg-item')).map(function (l) {
                const d = l.querySelector('.dep-select'), a = l.querySelector('.arr-select');
                return d && a && d.value && a.value ? d.value + ' \u2192 ' + a.value : '';
            }).filter(Boolean);
            return '<div class="ws-tip-head"><i class="fa-solid fa-circle-info"></i><div>Maximum weight beyond bag allowance, including excess bag and ancillaries.</div></div>' +
                '<div class="ws-tip-sub">Current weight on leg(s)</div>' +
                (legs.length ? '<ul class="ws-tip-list">' + legs.map(function (x) { return '<li><span>' + x + '</span><b>0 Kg</b></li>'; }).join('') + '</ul>'
                             : '<div class="ws-tip-empty">No city pair selected yet \u2014 add legs in the City Pairs step.</div>');
        };
        const place = function () {
            if (!tip || !activeBtn) return;
            const r = activeBtn.getBoundingClientRect(), m = 12, gap = 12;
            tip.style.left = '0px'; tip.style.top = '0px';
            const w = tip.offsetWidth, h = tip.offsetHeight;
            const above = r.top - h - gap >= m;
            let left = r.left + r.width / 2 - w / 2;
            left = Math.max(m, Math.min(left, window.innerWidth - w - m));
            tip.style.left = left + 'px';
            tip.style.top = (above ? r.top - h - gap : Math.min(r.bottom + gap, window.innerHeight - h - m)) + 'px';
            tip.classList.toggle('above', above); tip.classList.toggle('below', !above);
            tip.style.setProperty('--arrow-x', Math.max(16, Math.min(w - 16, r.left + r.width / 2 - left)) + 'px');
        };
        const show = function (btn) {
            if (!tip) { tip = document.createElement('div'); tip.className = 'ws-tip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip); }
            activeBtn = btn; btn.classList.add('open');
            tip.innerHTML = content(btn); tip.classList.toggle('wide', btn.dataset.tip === 'nesting'); place();
            requestAnimationFrame(function () { place(); tip.classList.add('show'); });
        };
        const hide = function () { if (tip) tip.classList.remove('show'); if (activeBtn) activeBtn.classList.remove('open'); activeBtn = null; };
        document.addEventListener('mouseover', function (e) { const b = e.target.closest && e.target.closest('.info-tip-btn'); if (b) show(b); });
        document.addEventListener('mouseout', function (e) { const b = e.target.closest && e.target.closest('.info-tip-btn'); if (b && !b.contains(e.relatedTarget)) hide(); });
        document.addEventListener('focusin', function (e) { const b = e.target.closest && e.target.closest('.info-tip-btn'); if (b) show(b); });
        document.addEventListener('focusout', function (e) { if (e.target.closest && e.target.closest('.info-tip-btn')) hide(); });
        document.addEventListener('click', function (e) { const b = e.target.closest && e.target.closest('.info-tip-btn'); if (b) { (activeBtn === b && tip && tip.classList.contains('show')) ? hide() : show(b); } else hide(); });
        window.addEventListener('resize', place);
        window.addEventListener('scroll', hide, true);
    })();

    // ---- Merged page: switch between the schedule list and the Add / Edit form ----
    (function() {
        const listView = document.getElementById('schedulesListView');
        const addView = document.getElementById('addScheduleView');
        const addTemplate = addView.innerHTML;           // pristine form markup, restored on every open
        const listTitle = document.title;
        window.openAddScheduleView = function(search) {
            addView.innerHTML = addTemplate;
            listView.style.display = 'none';
            addView.style.display = '';
            document.body.classList.add('add-view-open');
            document.title = 'Configure Flight Schedule | US-Bangla Inventory';
            addView.scrollTop = 0;
            window.__mountAddSchedule(search || '');
        };
        // Add / Edit open in a new tab (flight-schedules.html?add=true or ?edit=true) and show the form straight away
        const tabParams = new URLSearchParams(location.search);
        const formTab = tabParams.get('add') === 'true' || tabParams.get('edit') === 'true';
        window.closeAddScheduleView = function(refresh) {
            if (formTab) {   // close this tab and return to the schedule list tab
                if (refresh) { try { window.opener && window.opener.refreshScheduleList && window.opener.refreshScheduleList(); } catch (e) {} }
                window.close();
                setTimeout(function () { window.location.href = 'flight-schedules.html'; }, 150);   // if the browser won't close the tab
                return;
            }
            addView.style.display = 'none';
            addView.innerHTML = addTemplate;
            listView.style.display = '';
            document.body.classList.remove('add-view-open');
            document.title = listTitle;
            if (refresh && window.refreshScheduleList) window.refreshScheduleList();
        };
        if (formTab) {
            const initParams = new URLSearchParams();
            if (tabParams.get('edit') === 'true') initParams.set('edit', 'true');
            if (tabParams.get('step')) initParams.set('step', tabParams.get('step'));
            window.openAddScheduleView(initParams.toString() ? '?' + initParams.toString() : '');
        }
        // Background Job List opens in its own tab (flight-schedules.html?bgjobs=true)
        if (tabParams.get('bgjobs') === 'true') {
            listView.style.display = 'none';
            document.getElementById('bgJobView').style.display = '';
            document.body.classList.add('bgjob-open');
            document.title = 'Background Job List | US-Bangla Inventory';
            window.__mountBgJobs();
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
