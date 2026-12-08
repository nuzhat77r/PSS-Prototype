function parseAircraftListFromFile() {

const listContent = `ATT - ATR 72-600
738 - Boeing 737-800
7M8 - Boeing 737 MAX 8
DH4 - DHC8-Q400
333 - Airbus A330-300
312 - Airbus A310-200 Passenger
ND2 - Aerospatiale (Nord) 262
CRV - Aerospatiale (Sud Aviation) SE.210 Caravelle
NDC - Aerospatiale SN601 Corvette
AT5 - Aerospatiale/Alenia ATR 42-500
SSC - Aerospatiale/BAC Concorde
AGH - AgustaWestland A109
AWH - AgustaWestland AW139
AW8 - AgustaWestland AW189
ABY - Airbus A300-600 Freighter
AB6 - Airbus A300-600 Passenger
ABB - Airbus A300-600ST Beluga Freighter
AB4 - Airbus A300B2 / A300B4 Passenger
ABX - Airbus A300B4 / A300C4 / A300F4 Freighter
31X - Airbus A310-200 Freighter
312 - Airbus A310-200 Passenger
31Y - Airbus A310-300 Freighter
313 - Airbus A310-300 Passenger
318 - Airbus A318
31A - Airbus A318 (Sharklets)
319 - Airbus A319
31B - Airbus A319 (Sharklets)
320 - Airbus A320
321 - Airbus A321
32B - Airbus A321 (Sharklets)
32X - Airbus A321 Freighter
332 - Airbus A330-200
33X - Airbus A330-200 Freighter
333 - Airbus A330-300
342 - Airbus A340-200
343 - Airbus A340-300
345 - Airbus A340-500
346 - Airbus A340-600
351 - Airbus A350-1000
358 - Airbus A350-800
359 - Airbus A350-900
388 - Airbus A380-800 Passenger
387 - Airbus A380-800F Freighter
L4T - Aircraft Industries (LET) 410
L4F - Aircraft Industries (LET) 410 Freighter
ANF - Antonov An-12
A4F - Antonov An-124 Ruslan
A40 - Antonov An-140
A81 - Antonov An-148-100
A58 - Antonov An-158
A22 - Antonov An-22
A5F - Antonov An-225
AM4 - Antonov An-24
A26 - Antonov An-26
A28 - Antonov An-28 / PZL Mielec M-28 SkyTruck
A30 - Antonov An-30
A32 - Antonov An-32
A38 - Antonov An-38
ANT - Antonov An-72 / An-74
ATZ - ATR 42 Freighter
AT4 - ATR 42-300 / 320
ATT - ATR 72-600
ATF - ATR 72 Freighter
AWZ - AgustaWestland AW200
AR1 - Avro RJ100
AR7 - Avro RJ70
AR8 - Avro RJ85
AX1 - Avro RJX100
AX8 - Avro RJX85
ARX - Avro RJX85 / RJX100
ALM - Ayres LM-200 Loadmaster
ATP - BAE Systems ATP
B13 - BAE Systems (BAC) One-Eleven 300
B14 - BAE Systems (BAC) One-Eleven 400 / 475
B15 - BAE Systems (BAC) One-Eleven 500 / RomBac One-Eleven 560
DHD - BAE Systems (De Havilland) 104 Dove
DHH - BAE Systems (De Havilland) 114 Heron
HS7 - BAE Systems (Hawker Siddeley) 748 / Andover
14X - BAE Systems 146-100 Freighter
141 - BAE Systems 146-100 Passenger
14Y - BAE Systems 146-200 Freighter
142 - BAE Systems 146-200 Passenger
14Z - BAE Systems 146-300 Freighter
143 - BAE Systems 146-300 Passenger
J31 - BAE Systems Jetstream 31
J41 - BAE Systems Jetstream 41
BH2 - Bell (Helicopters)
D11 - Boeing (Douglas) DC-10-10 / 15 Passenger
D1X - Boeing (Douglas) DC-10-10 Freighter
D1Y - Boeing (Douglas) DC-10-30 / 40 Freighter
D1C - Boeing (Douglas) DC-10-30 / 40 Passenger
D1M - Boeing (Douglas) DC-10-30 Mixed Configuration
D3F - Boeing (Douglas) DC-3 Freighter
DC3 - Boeing (Douglas) DC-3 Passenger
DC4 - Boeing (Douglas) DC-4
D6F - Boeing (Douglas) DC-6A / DC-6B / DC-6C Freighter
DC6 - Boeing (Douglas) DC-6B Passenger
D8T - Boeing (Douglas) DC-8-50 Freighter
D8X - Boeing (Douglas) DC-8-61 / 62 / 63 Freighter
D8M - Boeing (Douglas) DC-8-62 Mixed Configuration
D8L - Boeing (Douglas) DC-8-62 Passenger
D8Y - Boeing (Douglas) DC-8-71 / 72 / 73 Freighter
D8Q - Boeing (Douglas) DC-8-72 Passenger
D9X - Boeing (Douglas) DC-9-10 Freighter
D9I - Boeing (Douglas) DC-9-10 Passenger
D9Z - Boeing (Douglas) DC-9-20 Passenger
D9C - Boeing (Douglas) DC-9-30 Freighter
D93 - Boeing (Douglas) DC-9-30 Passenger
D9D - Boeing (Douglas) DC-9-40 Freighter
D94 - Boeing (Douglas) DC-9-40 Passenger
D95 - Boeing (Douglas) DC-9-50 Passenger
M1F - Boeing (Douglas) MD-11 Freighter
M1M - Boeing (Douglas) MD-11 Mixed Configuration
M11 - Boeing (Douglas) MD-11 Passenger
M81 - Boeing (Douglas) MD-81
M82 - Boeing (Douglas) MD-82
M2F - Boeing (Douglas) MD-82 Freighter
M83 - Boeing (Douglas) MD-83
M3F - Boeing (Douglas) MD-83 Freighter
M87 - Boeing (Douglas) MD-87
M88 - Boeing (Douglas) MD-88
M8F - Boeing (Douglas) MD-88 Freighter
M90 - Boeing (Douglas) MD-90
70F - Boeing 707-320B / 320C Freighter
70M - Boeing 707-320B / 320C Mixed Configuration
703 - Boeing 707-320B / 320C Passenger
717 - Boeing 717-200
B72 - Boeing 720-020B
72X - Boeing 727-100 Freighter
72B - Boeing 727-100 Mixed Configuration
721 - Boeing 727-100 Passenger
72W - Boeing 727-200 (Winglets) Passenger
72S - Boeing 727-200 Advanced Passenger
72Y - Boeing 727-200 Freighter
72C - Boeing 727-200 Mixed Configuration
722 - Boeing 727-200 Passenger
731 - Boeing 737-100 Passenger
73X - Boeing 737-200 Freighter
73M - Boeing 737-200 Mixed Configuration
732 - Boeing 737-200 Passenger
73W - Boeing 737-300 (Winglets) Passenger
73F - Boeing 737-300 Freighter
73M - Boeing 737-300 Mixed Configuration
733 - Boeing 737-300 Passenger
73G - Boeing 737-400 Freighter
74M - Boeing 737-400 Mixed Configuration
734 - Boeing 737-400 Passenger
73E - Boeing 737-500 (Winglets) Passenger
735 - Boeing 737-500 Passenger
736 - Boeing 737-600 Passenger
73G - Boeing 737-700 (Winglets) Passenger/BBJ1
73F - Boeing 737-700 Freighter
73M - Boeing 737-700 Mixed Configuration/BBJC
73C - Boeing 737-700 Passenger
73H - Boeing 737-800 (Winglets) Passenger/BBJ2
738 - Boeing 737-800 Passenger
73J - Boeing 737-900 (Winglets) Passenger/BBJ3
739 - Boeing 737-900 Passenger
74F - Boeing 747-100 Freighter
741 - Boeing 747-100 Passenger
74M - Boeing 747-200 Mixed Configuration
742 - Boeing 747-200 Passenger
743 - Boeing 747-300 / 747-100/200 SUD Passenger
74F - Boeing 747-300 / 747-200 SUD Freighter
74D - Boeing 747-300 / 747-200 SUD Mixed Configuration
74J - Boeing 747-400 (Domestic) Passenger
74Y - Boeing 747-400 Freighter
74E - Boeing 747-400 Mixed Configuration
744 - Boeing 747-400 Passenger
74B - Boeing 747-400 Swingtail Freighter
74H - Boeing 747-8 Passenger
74N - Boeing 747-8F Freighter
74L - Boeing 747SP Passenger
74V - Boeing 747SR Freighter
74R - Boeing 747SR Passenger
75W - Boeing 757-200 (Winglets) Passenger
75F - Boeing 757-200 Freighter
75M - Boeing 757-200 Mixed Configuration
752 - Boeing 757-200 Passenger
75T - Boeing 757-300 (Winglets) Passenger
753 - Boeing 757-300 Passenger
76X - Boeing 767-200 Freighter
76F - Boeing 767-300 Freighter
763 - Boeing 767-300 Passenger
764 - Boeing 767-400 Passenger
772 - Boeing 777-200 / 200ER
77X - Boeing 777-200F Freighter
77L - Boeing 777-200LR
773 - Boeing 777-300
77W - Boeing 777-300ER
788 - Boeing 787-8
789 - Boeing 787-9
CCX - Bombardier BD-700 Global Express/Global 500
CL3 - Bombardier Challenger 300
CL5 - Bombardier Challenger 350
CS1 - Bombardier CS100
CS3 - Bombardier CS300
BNI - Britten-Norman BN-2A / BN-2B Islander
BNT - Britten-Norman BN-2A Mk.III Trislander
BTA - Business Turbo-Prop Aircraft
CCJ - Canadair (Bombardier) CL-600 / 601 / 604 / 605 Challenger
CR1 - Canadair (Bombardier) Regional Jet 100
CRK - Canadair (Bombardier) Regional Jet 1000
CR2 - Canadair (Bombardier) Regional Jet 200
CR7 - Canadair (Bombardier) Regional Jet 700 and Challenger 870
CRA - Canadair (Bombardier) Regional Jet 705
CR9 - Canadair (Bombardier) Regional Jet 900 and Challenger 890
CRF - Canadair (Bombardier) Regional Jet Freighter
CL4 - Canadair CL-44
CS2 - CASA / IPTN 212 Aviocar
CS9 - CASA / IPTN C-295
CS5 - CASA / IPTN CN-235
CNT - Cessna (Light aircraft - twin turboprop engines)
CN1 - Cessna 172/207
CNC - Cessna 182T
CNJ - Cessna 208 Caravan
CNF - Cessna 208B Caravan
CNF - Cessna 208B Caravan Freighter
CN2 - Cessna 404/208B EX
CJ1 - Cessna 500/501/525/M2 Citation
CJM - Cessna 510 Mustang Citation
CJ2 - Cessna 550/551/552 Citation
CJ5 - Cessna 560 Citation
CJL - Cessna 560 XL/XLS Citation
CJ6 - Cessna 650 Citation
CJ8 - Cessna 660 Citation
CJ8 - Cessna 680 Citation
CJX - Cessna 750 Citation X
CNJ - Cessna Citation
CZ7 - Comac ARJ21-700
CWF - Convair 240 Freighter
CV2 - Convair 240 Passenger
CVX - Convair 340/440 Freighter
CV4 - Convair 440 Metropolitan Passenger
CVY - Convair 580/5800/600/640 Freighter
CV5 - Convair 580 Passenger
CWC - Curtiss C-46 Commando
DF3 - Dassault (Breguet Mystère) Falcon 50/900
DF1 - Dassault Falcon 10/100
DF2 - Dassault Falcon 20/200
D20 - Dassault Falcon 2000/2000DX
D2L - Dassault Falcon 2000EX/EASy/LX
DF5 - Dassault Falcon 50/50EX
DF7 - Dassault Falcon 7X
DF9 - Dassault Falcon 900/900B/900C/900DX/900EX/EASy
D9L - Dassault Falcon 900LX
DHP - De Havilland (Bombardier) DHC-2 Beaver
DHR - De Havilland (Bombardier) DHC-2 Turbo Beaver`;

const lines = listContent.split('\n');
const aircraftOptions = [];

lines.forEach(line => {
line = line.trim();
if (line) {

const parts = line.split(' - ');
if (parts.length >= 2) {
const code = parts[0].trim();
const description = parts.slice(1).join(' - ').trim();
aircraftOptions.push({
code: code,
description: description,
fullText: line
});
}
}
});

return aircraftOptions;
 }

 const aircraftOptionsList = parseAircraftListFromFile();

 const LS_DATA = 'aircraftTypes_data';
 const LS_LOGS = 'aircraftTypes_logs';
 const LS_VERSION = 'aircraftTypes_version';
 const DATA_VERSION = 'v3';

 if (localStorage.getItem(LS_VERSION) !== DATA_VERSION) {
localStorage.removeItem(LS_DATA);
localStorage.removeItem(LS_LOGS);
localStorage.setItem(LS_VERSION, DATA_VERSION);
 }
 function saveToStorage() {
localStorage.setItem(LS_DATA, JSON.stringify(aircraftData));
localStorage.setItem(LS_LOGS, JSON.stringify(activityLogs));
 }
 function loadFromStorage(key) {
try { const r = localStorage.getItem(key); return r ? JSON.parse(r) : null; } catch(e) { return null; }
 }

 function generateInitialAircraftData() {
return [
{ code: 'ATT', description: 'ATR 72-600',               manWeight: 75, womanWeight: 70, childWeight: 35, infantWeight: 10 },
{ code: '738', description: 'Boeing 737-800',            manWeight: 75, womanWeight: 70, childWeight: 35, infantWeight: 10 },
{ code: '7M8', description: 'Boeing 737 MAX 8',          manWeight: 75, womanWeight: 70, childWeight: 35, infantWeight: 10 },
{ code: 'DH4', description: 'DHC8-Q400',                 manWeight: 75, womanWeight: 70, childWeight: 35, infantWeight: 10 },
{ code: '333', description: 'Airbus A330-300',           manWeight: 75, womanWeight: 70, childWeight: 35, infantWeight: 10 },
{ code: '312', description: 'Airbus A310-200 Passenger', manWeight: 75, womanWeight: 70, childWeight: 35, infantWeight: 10 },
{ code: 'ATT', description: 'ATR 72-600',               manWeight: 75, womanWeight: 70, childWeight: 35, infantWeight: 10 },
{ code: '738', description: 'Boeing 737-800',            manWeight: 75, womanWeight: 70, childWeight: 35, infantWeight: 10 },
{ code: 'DH4', description: 'DHC8-Q400',                 manWeight: 75, womanWeight: 70, childWeight: 35, infantWeight: 10 },
{ code: '333', description: 'Airbus A330-300',           manWeight: 75, womanWeight: 70, childWeight: 35, infantWeight: 10 },
{ code: '7M8', description: 'Boeing 737 MAX 8',          manWeight: 75, womanWeight: 70, childWeight: 35, infantWeight: 10 },
{ code: '312', description: 'Airbus A310-200 Passenger', manWeight: 75, womanWeight: 70, childWeight: 35, infantWeight: 10 },
{ code: 'ATT', description: 'ATR 72-600',               manWeight: 75, womanWeight: 70, childWeight: 35, infantWeight: 10 },
{ code: '738', description: 'Boeing 737-800',            manWeight: 75, womanWeight: 70, childWeight: 35, infantWeight: 10 },
{ code: '333', description: 'Airbus A330-300',           manWeight: 75, womanWeight: 70, childWeight: 35, infantWeight: 10 }
];
 }

 const _storedData = loadFromStorage(LS_DATA);
 const aircraftData = (_storedData && _storedData.length > 0) ? _storedData : generateInitialAircraftData();
 if (!_storedData) localStorage.setItem(LS_DATA, JSON.stringify(aircraftData));

 let currentPage = 1;
 let splitCurrentPage = 1;
 const rowsPerPage = 15;
 let splitRowsPerPage = 11; // recalculated by fitSplitRows() to fill the available height
 let filteredData = [...aircraftData];
 let splitFilteredData = [...aircraftData];
 let searchActive = false;
 let splitSearchActive = false;

 let isEditMode = false;
 let editingAircraftId = null;

 const _storedLogs = loadFromStorage(LS_LOGS);
 const activityLogs = _storedLogs || [
{ time: '2026-06-15 10:12:00', action: 'Aircraft Type Added',   details: 'ATT - ATR 72-600 (Man: 80kg, Woman: 75kg, Child: 35kg, Infant: 10kg)', user: 'Admin User' },
{ time: '2026-06-15 10:18:00', action: 'Aircraft Type Added',   details: '738 - Boeing 737-800 (Man: 82kg, Woman: 77kg, Child: 36kg, Infant: 11kg)', user: 'Admin User' },
{ time: '2026-06-14 09:30:00', action: 'Aircraft Type Added',   details: '7M8 - Boeing 737 MAX 8 (Man: 81kg, Woman: 76kg, Child: 36kg, Infant: 10kg)', user: 'Admin User' },
{ time: '2026-06-14 09:45:00', action: 'Aircraft Type Added',   details: 'DH4 - DHC8-Q400 (Man: 79kg, Woman: 74kg, Child: 34kg, Infant: 9kg)', user: 'Admin User' },
{ time: '2026-06-13 11:20:00', action: 'Aircraft Type Added',   details: '333 - Airbus A330-300 (Man: 83kg, Woman: 78kg, Child: 37kg, Infant: 11kg)', user: 'Admin User' },
{ time: '2026-06-13 11:35:00', action: 'Aircraft Type Added',   details: '312 - Airbus A310-200 Passenger (Man: 80kg, Woman: 75kg, Child: 35kg, Infant: 10kg)', user: 'Admin User' },
{ time: '2026-06-12 14:10:00', action: 'Aircraft Type Edited',  details: 'ATT - ATR 72-600 weight config updated', user: 'Admin User' },
{ time: '2026-06-11 09:05:00', action: 'Aircraft Type Edited',  details: '333 - Airbus A330-300 (Man: 84kg, Woman: 79kg, Child: 38kg, Infant: 12kg)', user: 'Admin User' },
{ time: '2026-06-10 15:50:00', action: 'Aircraft Type Deleted', details: '312 - Airbus A310-200 Passenger (old config)', user: 'Admin User' },
{ time: '2026-06-09 13:30:00', action: 'Data Exported',         details: '15 aircraft types exported to CSV', user: 'Admin User' }
 ];

 document.addEventListener('DOMContentLoaded', function() {

const sidebar = document.getElementById('sidebar');
const sidebarToggle = document.getElementById('sidebarToggle');
const adminButton = document.getElementById('adminButton');
const moduleButtons = document.querySelectorAll('.module-btn');

const fullTableContainer = document.getElementById('fullTableContainer');
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const clearSearchBtn = document.getElementById('clearSearchBtn');
const tableBody = document.getElementById('tableBody');
const pageInfo = document.getElementById('pageInfo');
const noResultsMessage = document.getElementById('noResultsMessage');

const splitContainer = document.getElementById('splitContainer');
const splitSearchInput = document.getElementById('splitSearchInput');
const splitSearchBtn = document.getElementById('splitSearchBtn');
const splitClearSearchBtn = document.getElementById('splitClearSearchBtn');
const splitTableBody = document.getElementById('splitTableBody');
const splitPageInfo = document.getElementById('splitPageInfo');
const splitNoResultsMessage = document.getElementById('splitNoResultsMessage');

const activityLogsBtn = document.getElementById('activityLogsBtn');
const addAircraftBtn = document.getElementById('addAircraftBtn');
const splitAddAircraftBtn = document.getElementById('splitAddAircraftBtn');
const splitActivityLogsBtn = document.getElementById('splitActivityLogsBtn');
const activityLogsModal = document.getElementById('activityLogsModal');
const closeActivityModal = document.getElementById('closeActivityModal');
const activityLogsContent = document.getElementById('activityLogsContent');

if (closeActivityModal) {
closeActivityModal.addEventListener('click', function() {
activityLogsModal.style.display = 'none';
});
}
const deleteModal = document.getElementById('deleteModal');
const closeDeleteModal = document.getElementById('closeDeleteModal');
const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
const deleteModalContent = document.getElementById('deleteModalContent');

const formTitle = document.getElementById('formTitle');
const closeFormBtn = document.getElementById('closeFormBtn');
const cancelFormBtn = document.getElementById('cancelFormBtn');
const saveFormBtn = document.getElementById('saveFormBtn');
const aircraftForm = document.getElementById('aircraftForm');
const aircraftTypeSelect = document.getElementById('aircraftType');
const manWeightInput = document.getElementById('manWeight');
const womanWeightInput = document.getElementById('womanWeight');
const childWeightInput = document.getElementById('childWeight');
const infantWeightInput = document.getElementById('infantWeight');

let aircraftToDelete = null;

const selectWrapper   = document.getElementById('searchableSelectWrapper');
const selectTrigger   = document.getElementById('selectTrigger');
const selectDisplayText = document.getElementById('selectDisplayText');
const selectArrow     = document.getElementById('selectArrow');
const selectDropdown  = document.getElementById('selectDropdown');
const selectSearchInp = document.getElementById('selectSearchInput');
const selectOptionsList = document.getElementById('selectOptionsList');
let selectedAircraftValue = '';

function renderSelectOptions(filter) {
const q = (filter || '').toLowerCase();
const filtered = aircraftOptionsList.filter(o =>
o.code.toLowerCase().includes(q) || o.description.toLowerCase().includes(q)
);
if (filtered.length === 0) {
selectOptionsList.innerHTML = `<div class="select-no-results"><i class="fas fa-search"></i>No aircraft found</div>`;
return;
}
selectOptionsList.innerHTML = filtered.map(o => {
const val = `${o.code} - ${o.description}`;
const isSel = val === selectedAircraftValue;
return `<div class="select-option${isSel ? ' selected' : ''}" data-value="${val}" data-code="${o.code}" data-desc="${o.description}">
<span class="opt-code">${o.code}</span>
<span>${o.description}</span>
</div>`;
}).join('');
selectOptionsList.querySelectorAll('.select-option').forEach(el => {
el.addEventListener('click', () => {
selectedAircraftValue = el.dataset.value;
selectDisplayText.textContent = el.dataset.value;
selectDisplayText.classList.remove('placeholder');
aircraftTypeSelect.value = el.dataset.value;
closeSelectDropdown();
});
});
}

function openSelectDropdown() {
selectWrapper.classList.add('open');
selectSearchInp.value = '';
renderSelectOptions('');
selectSearchInp.focus();
}
function closeSelectDropdown() {
selectWrapper.classList.remove('open');
}

selectTrigger.addEventListener('click', () => {
selectWrapper.classList.contains('open') ? closeSelectDropdown() : openSelectDropdown();
});
selectTrigger.addEventListener('keydown', e => {
if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSelectDropdown(); }
if (e.key === 'Escape') closeSelectDropdown();
});
selectSearchInp.addEventListener('input', () => renderSelectOptions(selectSearchInp.value));
document.addEventListener('click', e => {
if (!selectWrapper.contains(e.target)) closeSelectDropdown();
});

function setSelectValue(val) {
selectedAircraftValue = val;
if (val) {
selectDisplayText.textContent = val;
selectDisplayText.classList.remove('placeholder');
} else {
selectDisplayText.textContent = 'Select an aircraft type';
selectDisplayText.classList.add('placeholder');
}
aircraftTypeSelect.value = val;
}

function resetSelectDropdown() {
setSelectValue('');
}

function populateAircraftDropdown() {

aircraftTypeSelect.innerHTML = '<option value="">Select an aircraft type</option>';
aircraftOptionsList.forEach(option => {
const opt = document.createElement('option');
opt.value = `${option.code} - ${option.description}`;
opt.textContent = option.fullText;
aircraftTypeSelect.appendChild(opt);
});

renderSelectOptions('');

selectDisplayText.textContent = 'Select an aircraft type';
selectDisplayText.classList.add('placeholder');
}

populateAircraftDropdown();
renderFullTable();
updateFullPaginationInfo();

renderSplitTable();
updateSplitPaginationInfo();

document.getElementById('ancillaryTextLink').addEventListener('click', function(e) {
e.stopPropagation();
document.querySelectorAll('.feature-link, .submenu-item').forEach(el => el.classList.remove('active'));
this.closest('.submenu-trigger').classList.add('active');
});

document.getElementById('expandIconBtn').addEventListener('click', function(e) {
e.preventDefault();
e.stopPropagation();
const trigger = document.getElementById('ancillaryTrigger');
const items   = document.getElementById('ancillarySubmenuItems');
const expanded = trigger.getAttribute('aria-expanded') === 'true';
trigger.setAttribute('aria-expanded', !expanded);
items.classList.toggle('expanded', !expanded);
});

document.getElementById('ancillarySubmenuItems').addEventListener('click', function(e) {
const item = e.target.closest('.submenu-item');
if (!item) return;
e.preventDefault();
e.stopPropagation();
document.querySelectorAll('.feature-link, .submenu-item').forEach(el => el.classList.remove('active'));
item.classList.add('active');
window.location.href = item.getAttribute('href');
});

sidebarToggle.addEventListener('click', function(e) {
e.preventDefault();
e.stopPropagation();
const collapsed = sidebar.classList.toggle('collapsed');
const icon = this.querySelector('i');
icon.classList.toggle('fa-chevron-left', !collapsed);
icon.classList.toggle('fa-chevron-right', collapsed);
localStorage.setItem('sidebarCollapsed', collapsed);
});

if (localStorage.getItem('sidebarCollapsed') === 'true') {
sidebar.classList.add('collapsed');
sidebarToggle.querySelector('i').classList.replace('fa-chevron-left', 'fa-chevron-right');
}

adminButton.addEventListener('click', function() {
window.location.href = '../PSS Admin Module/homepage.html';
});

document.querySelector('.module-buttons').addEventListener('click', function(e) {
const btn = e.target.closest('.module-btn');
if (!btn) return;
document.querySelectorAll('.module-btn').forEach(b => b.classList.remove('active'));
btn.classList.add('active');

});

function performFullSearch() {
const searchTerm = searchInput.value.toLowerCase().trim();

if (searchTerm === '') {
filteredData = [...aircraftData];
searchActive = false;
clearSearchBtn.style.display = 'none';
} else {
filteredData = aircraftData.filter(item => {
const code = item.code.toLowerCase();
const description = item.description.toLowerCase();
return code.includes(searchTerm) || description.includes(searchTerm);
});

searchActive = true;
clearSearchBtn.style.display = 'flex';
}

currentPage = 1;
renderFullTable();
updateFullPaginationInfo();

splitFilteredData = [...filteredData];
splitCurrentPage = 1;
renderSplitTable();
updateSplitPaginationInfo();
}

let fullSearchTimeout;
searchInput.addEventListener('input', function() {
clearTimeout(fullSearchTimeout);
fullSearchTimeout = setTimeout(performFullSearch, 300);
});

searchInput.addEventListener('keyup', function(e) {
if (e.key === 'Enter') {
performFullSearch();
}
});

searchBtn.addEventListener('click', performFullSearch);

function clearFullSearch() {
searchInput.value = '';
filteredData = [...aircraftData];
searchActive = false;
clearSearchBtn.style.display = 'none';

currentPage = 1;
renderFullTable();
updateFullPaginationInfo();

splitFilteredData = [...filteredData];
splitCurrentPage = 1;
renderSplitTable();
updateSplitPaginationInfo();
}

clearSearchBtn.addEventListener('click', clearFullSearch);

function renderFullTable() {
tableBody.innerHTML = '';

const startIndex = (currentPage - 1) * rowsPerPage;
const endIndex = startIndex + rowsPerPage;
const pageData = filteredData.slice(startIndex, endIndex);

if (pageData.length === 0) {
noResultsMessage.style.display = 'block';
} else {
noResultsMessage.style.display = 'none';

pageData.forEach((item, index) => {
const row = document.createElement('tr');

row.innerHTML = `
<td>
<span class="aircraft-description" title="${item.description}">${item.description}</span>
</td>
<td>
<span class="aircraft-code">${item.code}</span>
</td>
<td>
<div class="action-buttons">
<button class="table-btn edit" data-index="${startIndex + index}">
<i class="fa-solid fa-edit"></i> Edit
</button>
<button class="table-btn delete" data-index="${startIndex + index}">
<i class="fa-solid fa-trash"></i> Delete
</button>
</div>
</td>
`;

tableBody.appendChild(row);
});
}

document.querySelectorAll('#tableBody .table-btn.edit').forEach(button => {
button.addEventListener('click', function(e) {
e.stopPropagation();
const index = parseInt(this.getAttribute('data-index'));
const aircraft = filteredData[index];
showEditForm(aircraft, index);
});
});

document.querySelectorAll('#tableBody .table-btn.delete').forEach(button => {
button.addEventListener('click', function(e) {
e.stopPropagation();
const index = parseInt(this.getAttribute('data-index'));
const aircraft = filteredData[index];
showDeleteModal(aircraft.code, aircraft.description);
});
});

updateFullPageNumbers();
updatePaginationButtons();
}

function updateFullPaginationInfo() {
const totalItems = filteredData.length;
const totalPages = Math.ceil(totalItems / rowsPerPage);
const startItem = totalItems > 0 ? (currentPage - 1) * rowsPerPage + 1 : 0;
const endItem = Math.min(currentPage * rowsPerPage, totalItems);

if (totalItems === 0) {
pageInfo.textContent = 'No results found';
} else {

pageInfo.textContent = `Showing ${startItem} to ${endItem} of ${totalItems} entries`;
}

updatePaginationButtons();
}

function updateFullPageNumbers() {
const pageNumbersContainer = document.getElementById('pageNumbers');
pageNumbersContainer.innerHTML = '';

const totalPages = Math.ceil(filteredData.length / rowsPerPage);

if (totalPages <= 1) return;

addFullPageNumber(1);

let startPage = Math.max(2, currentPage - 1);
let endPage = Math.min(totalPages - 1, currentPage + 1);

if (startPage > 2) {
pageNumbersContainer.innerHTML += '<span class="page-number">...</span>';
}

for (let i = startPage; i <= endPage; i++) {
if (i !== 1 && i !== totalPages) {
addFullPageNumber(i);
}
}

if (endPage < totalPages - 1) {
pageNumbersContainer.innerHTML += '<span class="page-number">...</span>';
}

if (totalPages > 1) {
addFullPageNumber(totalPages);
}
}

function addFullPageNumber(page) {
const pageElement = document.createElement('span');
pageElement.className = 'page-number';
if (page === currentPage) {
pageElement.classList.add('active');
}
pageElement.textContent = page;
pageElement.addEventListener('click', function() {
currentPage = page;
renderFullTable();
updateFullPaginationInfo();
});
document.getElementById('pageNumbers').appendChild(pageElement);
}

function updatePaginationButtons() {
const totalPages = Math.ceil(filteredData.length / rowsPerPage);

document.getElementById('firstPage').disabled = currentPage === 1;
document.getElementById('prevPage').disabled = currentPage === 1;
document.getElementById('nextPage').disabled = currentPage === totalPages || totalPages === 0;
document.getElementById('lastPage').disabled = currentPage === totalPages || totalPages === 0;

document.getElementById('pageInput').value = currentPage;
document.getElementById('pageInput').max = totalPages;
}

function performSplitSearch() {
const searchTerm = splitSearchInput.value.toLowerCase().trim();

if (searchTerm === '') {
splitFilteredData = [...filteredData];
splitSearchActive = false;
splitClearSearchBtn.style.display = 'none';
} else {
splitFilteredData = filteredData.filter(item => {
const code = item.code.toLowerCase();
const description = item.description.toLowerCase();
return code.includes(searchTerm) || description.includes(searchTerm);
});

splitSearchActive = true;
splitClearSearchBtn.style.display = 'flex';
}

splitCurrentPage = 1;
renderSplitTable();
updateSplitPaginationInfo();
}

let splitSearchTimeout;
splitSearchInput.addEventListener('input', function() {
clearTimeout(splitSearchTimeout);
splitSearchTimeout = setTimeout(performSplitSearch, 300);
});

splitSearchInput.addEventListener('keyup', function(e) {
if (e.key === 'Enter') {
performSplitSearch();
}
});

splitSearchBtn.addEventListener('click', performSplitSearch);

function clearSplitSearch() {
splitSearchInput.value = '';
splitFilteredData = [...filteredData];
splitSearchActive = false;
splitClearSearchBtn.style.display = 'none';

splitCurrentPage = 1;
renderSplitTable();
updateSplitPaginationInfo();
}

splitClearSearchBtn.addEventListener('click', clearSplitSearch);

// Fit as many rows as the split table area can show (row height ~49px, header ~46px)
function fitSplitRows() {
const area = document.querySelector('#splitTableContainer .data-table-container');
if (!area || !area.clientHeight) return;
const header = document.querySelector('#splitAircraftTable thead');
const headerH = header ? header.offsetHeight : 46;
const fitted = Math.max(5, Math.floor((area.clientHeight - headerH) / 49) + 1);
if (fitted !== splitRowsPerPage) {
const firstItem = (splitCurrentPage - 1) * splitRowsPerPage;
splitRowsPerPage = fitted;
splitCurrentPage = Math.floor(firstItem / splitRowsPerPage) + 1;
}
}

window.addEventListener('resize', function() {
if (splitContainer.classList.contains('active')) {
renderSplitTable();
updateSplitPaginationInfo();
}
});

function renderSplitTable() {
fitSplitRows();
splitTableBody.innerHTML = '';

const startIndex = (splitCurrentPage - 1) * splitRowsPerPage;
const endIndex = startIndex + splitRowsPerPage;
const pageData = splitFilteredData.slice(startIndex, endIndex);

if (pageData.length === 0) {
splitNoResultsMessage.style.display = 'block';
} else {
splitNoResultsMessage.style.display = 'none';

pageData.forEach((item, index) => {
const row = document.createElement('tr');

row.innerHTML = `
<td>
<span class="aircraft-description" title="${item.description}">${item.description}</span>
</td>
<td>
<span class="aircraft-code">${item.code}</span>
</td>
<td>
<div class="action-buttons">
<button class="table-btn edit" data-index="${startIndex + index}">
<i class="fa-solid fa-edit"></i> Edit
</button>
<button class="table-btn delete" data-index="${startIndex + index}">
<i class="fa-solid fa-trash"></i> Delete
</button>
</div>
</td>
`;

splitTableBody.appendChild(row);
});

if (pageData.length < splitRowsPerPage) {
for (let i = pageData.length; i < splitRowsPerPage; i++) {
const emptyRow = document.createElement('tr');
emptyRow.innerHTML = `
<td>&nbsp;</td>
<td>&nbsp;</td>
<td>&nbsp;</td>
`;
splitTableBody.appendChild(emptyRow);
}
}
}

document.querySelectorAll('#splitTableBody .table-btn.edit').forEach(button => {
button.addEventListener('click', function(e) {
e.stopPropagation();
const index = parseInt(this.getAttribute('data-index'));
const aircraft = splitFilteredData[index];
showEditForm(aircraft, index);
});
});

document.querySelectorAll('#splitTableBody .table-btn.delete').forEach(button => {
button.addEventListener('click', function(e) {
e.stopPropagation();
const index = parseInt(this.getAttribute('data-index'));
const aircraft = splitFilteredData[index];
showDeleteModal(aircraft.code, aircraft.description);
});
});

updateSplitPageNumbers();
updateSplitPaginationButtons();
}

function updateSplitPaginationInfo() {
const totalItems = splitFilteredData.length;
const totalPages = Math.ceil(totalItems / splitRowsPerPage);
const startItem = totalItems > 0 ? (splitCurrentPage - 1) * splitRowsPerPage + 1 : 0;
const endItem = Math.min(splitCurrentPage * splitRowsPerPage, totalItems);

if (totalItems === 0) {
splitPageInfo.textContent = 'No results found';
} else {
splitPageInfo.textContent = `Showing ${startItem} to ${endItem} of ${totalItems} entries`;
}

updateSplitPaginationButtons();
}

function updateSplitPageNumbers() {
const pageNumbersContainer = document.getElementById('splitPageNumbers');
pageNumbersContainer.innerHTML = '';

const totalPages = Math.ceil(splitFilteredData.length / splitRowsPerPage);

if (totalPages <= 1) return;

addSplitPageNumber(1);

let startPage = Math.max(2, splitCurrentPage - 1);
let endPage = Math.min(totalPages - 1, splitCurrentPage + 1);

if (startPage > 2) {
pageNumbersContainer.innerHTML += '<span class="page-number">...</span>';
}

for (let i = startPage; i <= endPage; i++) {
if (i !== 1 && i !== totalPages) {
addSplitPageNumber(i);
}
}

if (endPage < totalPages - 1) {
pageNumbersContainer.innerHTML += '<span class="page-number">...</span>';
}

if (totalPages > 1) {
addSplitPageNumber(totalPages);
}
}

function addSplitPageNumber(page) {
const pageElement = document.createElement('span');
pageElement.className = 'page-number';
if (page === splitCurrentPage) {
pageElement.classList.add('active');
}
pageElement.textContent = page;
pageElement.addEventListener('click', function() {
splitCurrentPage = page;
renderSplitTable();
updateSplitPaginationInfo();
});
document.getElementById('splitPageNumbers').appendChild(pageElement);
}

function updateSplitPaginationButtons() {
const totalPages = Math.ceil(splitFilteredData.length / splitRowsPerPage);

document.getElementById('splitFirstPage').disabled = splitCurrentPage === 1;
document.getElementById('splitPrevPage').disabled = splitCurrentPage === 1;
document.getElementById('splitNextPage').disabled = splitCurrentPage === totalPages || totalPages === 0;
document.getElementById('splitLastPage').disabled = splitCurrentPage === totalPages || totalPages === 0;

document.getElementById('splitPageInput').value = splitCurrentPage;
document.getElementById('splitPageInput').max = totalPages;
}

function showAddForm() {
isEditMode = false;
formTitle.textContent = 'Add / Modify an aircraft type';
aircraftForm.reset();

resetSelectDropdown();
manWeightInput.value = '75';
womanWeightInput.value = '70';
childWeightInput.value = '35';
infantWeightInput.value = '10';

fullTableContainer.style.display = 'none';
splitContainer.classList.add('active');

splitFilteredData = [...filteredData];
splitCurrentPage = 1;
splitSearchInput.value = searchInput.value;
renderSplitTable();
updateSplitPaginationInfo();
}

function showEditForm(aircraft, index) {
isEditMode = true;
editingAircraftId = index;
formTitle.textContent = 'Add / Modify an aircraft type';

const optionValue = `${aircraft.code} - ${aircraft.description}`;
setSelectValue(optionValue);
manWeightInput.value = aircraft.manWeight || '75';
womanWeightInput.value = aircraft.womanWeight || '70';
childWeightInput.value = aircraft.childWeight || '35';
infantWeightInput.value = aircraft.infantWeight || '10';

fullTableContainer.style.display = 'none';
splitContainer.classList.add('active');

splitFilteredData = [...filteredData];
splitCurrentPage = Math.floor(index / splitRowsPerPage) + 1;
splitSearchInput.value = searchInput.value;
renderSplitTable();
updateSplitPaginationInfo();
}

function hideForm() {

splitContainer.classList.remove('active');
fullTableContainer.style.display = 'flex';

aircraftForm.reset();
resetSelectDropdown();
isEditMode = false;
editingAircraftId = null;
}

addAircraftBtn.addEventListener('click', showAddForm);
splitAddAircraftBtn.addEventListener('click', showAddForm);

closeFormBtn.addEventListener('click', hideForm);
cancelFormBtn.addEventListener('click', hideForm);

saveFormBtn.addEventListener('click', function() {
const selectedType = aircraftTypeSelect.value;
if (!selectedType) {
alert('Please select an aircraft type');
return;
}
const manWeight = parseFloat(manWeightInput.value);
const womanWeight = parseFloat(womanWeightInput.value);
const childWeight = parseFloat(childWeightInput.value);
const infantWeight = parseFloat(infantWeightInput.value);
if (isNaN(manWeight) || isNaN(womanWeight) || isNaN(childWeight) || isNaN(infantWeight)) {
alert('Please fill in all weight fields');
return;
}
const [code, ...descParts] = selectedType.split(' - ');
const description = descParts.join(' - ');

if (isEditMode && editingAircraftId !== null) {

const aircraft = splitFilteredData[editingAircraftId];
const oldWeights = {
man: aircraft.manWeight,
woman: aircraft.womanWeight,
child: aircraft.childWeight,
infant: aircraft.infantWeight
};

aircraft.code = code;
aircraft.description = description;
aircraft.manWeight = manWeight;
aircraft.womanWeight = womanWeight;
aircraft.childWeight = childWeight;
aircraft.infantWeight = infantWeight;

const mainIndex = aircraftData.findIndex(item =>
item.code === aircraft.code && item.description === aircraft.description);
if (mainIndex > -1) {
aircraftData[mainIndex] = { ...aircraft };
}

const now = new Date();
const timestamp = now.toISOString().replace('T', ' ').substr(0, 19);
activityLogs.unshift({
time: timestamp,
action: 'Aircraft Type Edited',
details: `${code} - ${description}<br>Man: ${oldWeights.man}kg → ${manWeight}kg<br>Woman: ${oldWeights.woman}kg → ${womanWeight}kg<br>Child: ${oldWeights.child}kg → ${childWeight}kg<br>Infant: ${oldWeights.infant}kg → ${infantWeight}kg`,
user: 'Admin User'
});

saveToStorage();
saveToStorage();
alert(`Aircraft Type updated: ${code} - ${description}`);
} else {

const existingIndex = aircraftData.findIndex(item =>
item.code === code && item.description === description);

if (existingIndex > -1) {
alert('This aircraft type already exists! Use edit instead.');
return;
}

const newAircraft = {
code,
description,
manWeight,
womanWeight,
childWeight,
infantWeight
};

aircraftData.unshift(newAircraft);
filteredData.unshift(newAircraft);
splitFilteredData.unshift(newAircraft);

const now = new Date();
const timestamp = now.toISOString().replace('T', ' ').substr(0, 19);
activityLogs.unshift({
time: timestamp,
action: 'Aircraft Type Added',
details: `${code} - ${description}<br>Man: ${manWeight}kg<br>Woman: ${womanWeight}kg<br>Child: ${childWeight}kg<br>Infant: ${infantWeight}kg`,
user: 'Admin User'
});

saveToStorage();
saveToStorage();
alert(`Aircraft Type added: ${code} - ${description}`);
}

renderFullTable();
updateFullPaginationInfo();

renderSplitTable();
updateSplitPaginationInfo();

hideForm();
});

let alActiveFilter = 'all';
let alSearchQuery  = '';

function alGetCategory(action) {
const a = action.toLowerCase();
if (a.includes('added') || a.includes('add')) return 'added';
if (a.includes('edit') || a.includes('modif') || a.includes('updat')) return 'edited';
if (a.includes('delet') || a.includes('remov')) return 'deleted';
if (a.includes('export')) return 'export';
return 'added';
}
const alIcons   = { added:'fa-plus-circle', edited:'fa-pen', deleted:'fa-trash', export:'fa-download' };
const alLabels  = { added:'ADDED', edited:'EDITED', deleted:'DELETED', export:'EXPORT' };

function renderAlTimeline() {
const timeline   = document.getElementById('alTimeline');
const countText  = document.getElementById('alCountText');
if (!timeline) return;

const filtered = activityLogs.filter(log => {
const cat = alGetCategory(log.action);
const matchFilter = alActiveFilter === 'all' || cat === alActiveFilter;
const q = alSearchQuery.toLowerCase();
const matchSearch = !q || log.action.toLowerCase().includes(q)
|| log.details.toLowerCase().includes(q)
|| log.user.toLowerCase().includes(q)
|| log.time.toLowerCase().includes(q);
return matchFilter && matchSearch;
});

countText.textContent = `${filtered.length} entr${filtered.length === 1 ? 'y' : 'ies'}`;

if (filtered.length === 0) {
timeline.innerHTML = `<div class="al-empty"><i class="fas fa-inbox"></i><p>No log entries found</p></div>`;
return;
}

timeline.innerHTML = filtered.map((log, i) => {
const cat   = alGetCategory(log.action);
const icon  = alIcons[cat]  || 'fa-circle';
const label = alLabels[cat] || cat.toUpperCase();
return `
<div class="al-entry" style="animation-delay:${i * 0.04}s">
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

function updateAlStats() {
const counts = { added:0, edited:0, deleted:0, export:0 };
activityLogs.forEach(l => { const c = alGetCategory(l.action); if (counts[c] !== undefined) counts[c]++; });
document.getElementById('alStatAdded').textContent   = counts.added;
document.getElementById('alStatEdited').textContent  = counts.edited;
document.getElementById('alStatDeleted').textContent = counts.deleted;
document.getElementById('alStatExport').textContent  = counts.export;
}

function renderActivityLogs() { updateAlStats(); renderAlTimeline(); }

function showActivityLogs() {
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
const cls = alActiveFilter === 'all' ? 'f-all'
: alActiveFilter === 'added'   ? 'f-added'
: alActiveFilter === 'edited'  ? 'f-edited'
: alActiveFilter === 'deleted' ? 'f-deleted' : 'f-export';
btn.classList.add(cls);
renderAlTimeline();
};
});

const expBtn = document.getElementById('alExportBtn');
if (expBtn) expBtn.onclick = () => {
let csv = 'Time,Action,Details,User\n';
activityLogs.forEach(l => { csv += `"${l.time}","${l.action}","${l.details}","${l.user}"\n`; });
const a = document.createElement('a');
a.href = 'data:text/csv;charset=utf-8,' + encodeURI(csv);
a.download = `ActivityLog_${new Date().toISOString().slice(0,10)}.csv`;
a.click();
};
renderActivityLogs();
activityLogsModal.style.display = 'flex';
}

activityLogsBtn.addEventListener('click', showActivityLogs);
splitActivityLogsBtn.addEventListener('click', showActivityLogs);

window.addEventListener('click', function(event) {
if (event.target === activityLogsModal) {
activityLogsModal.style.display = 'none';
}
if (event.target === deleteModal) {
deleteModal.style.display = 'none';
}
});

function exportData() {

let csvContent = "data:text/csv;charset=utf-8,";
csvContent += "Aircraft Type Code,Aircraft Type Description,Man Weight (kg),Woman Weight (kg),Child Weight (kg),Infant Weight (kg)\n";

filteredData.forEach(item => {
csvContent += `"${item.code}","${item.description}","${item.manWeight}","${item.womanWeight}","${item.childWeight}","${item.infantWeight}"\n`;
});

const encodedUri = encodeURI(csvContent);
const link = document.createElement("a");
link.setAttribute("href", encodedUri);
link.setAttribute("download", "aircraft_types.csv");
document.body.appendChild(link);

link.click();
document.body.removeChild(link);

const now = new Date();
const timestamp = now.toISOString().replace('T', ' ').substr(0, 19);
activityLogs.unshift({
time: timestamp,
action: 'Data Exported',
details: `${filteredData.length} aircraft types exported to CSV`,
user: 'Admin User'
});
saveToStorage();
}


function showDeleteModal(code, description) {
aircraftToDelete = { code, description };
deleteModalContent.innerHTML = `
<p><strong>Aircraft Type Code:</strong> ${code}</p>
<p><strong>Aircraft Type Description:</strong> ${description}</p>
`;
deleteModal.style.display = 'flex';
}

closeDeleteModal.addEventListener('click', function() {
deleteModal.style.display = 'none';
aircraftToDelete = null;
});

cancelDeleteBtn.addEventListener('click', function() {
deleteModal.style.display = 'none';
aircraftToDelete = null;
});

confirmDeleteBtn.addEventListener('click', function() {
if (aircraftToDelete) {

const index1 = aircraftData.findIndex(item =>
item.code === aircraftToDelete.code && item.description === aircraftToDelete.description);
if (index1 > -1) aircraftData.splice(index1, 1);

const index2 = filteredData.findIndex(item =>
item.code === aircraftToDelete.code && item.description === aircraftToDelete.description);
if (index2 > -1) filteredData.splice(index2, 1);

const index3 = splitFilteredData.findIndex(item =>
item.code === aircraftToDelete.code && item.description === aircraftToDelete.description);
if (index3 > -1) splitFilteredData.splice(index3, 1);

renderFullTable();
updateFullPaginationInfo();

renderSplitTable();
updateSplitPaginationInfo();

const now = new Date();
const timestamp = now.toISOString().replace('T', ' ').substr(0, 19);
activityLogs.unshift({
time: timestamp,
action: 'Aircraft Type Deleted',
details: `${aircraftToDelete.code} - ${aircraftToDelete.description}`,
user: 'Admin User'
});

saveToStorage();
saveToStorage();

alert(`Aircraft Type deleted: ${aircraftToDelete.code} - ${aircraftToDelete.description}`);

deleteModal.style.display = 'none';
aircraftToDelete = null;
}
});

document.getElementById('firstPage').addEventListener('click', function() {
if (currentPage > 1) {
currentPage = 1;
renderFullTable();
updateFullPaginationInfo();
}
});

document.getElementById('prevPage').addEventListener('click', function() {
if (currentPage > 1) {
currentPage--;
renderFullTable();
updateFullPaginationInfo();
}
});

document.getElementById('nextPage').addEventListener('click', function() {
const totalPages = Math.ceil(filteredData.length / rowsPerPage);
if (currentPage < totalPages) {
currentPage++;
renderFullTable();
updateFullPaginationInfo();
}
});

document.getElementById('lastPage').addEventListener('click', function() {
const totalPages = Math.ceil(filteredData.length / rowsPerPage);
if (currentPage < totalPages) {
currentPage = totalPages;
renderFullTable();
updateFullPaginationInfo();
}
});

document.getElementById('pageInput').addEventListener('change', function() {
const totalPages = Math.ceil(filteredData.length / rowsPerPage);
let page = parseInt(this.value);

if (isNaN(page) || page < 1) {
page = 1;
} else if (page > totalPages) {
page = totalPages;
}

currentPage = page;
this.value = page;
renderFullTable();
updateFullPaginationInfo();
});

document.getElementById('splitFirstPage').addEventListener('click', function() {
if (splitCurrentPage > 1) {
splitCurrentPage = 1;
renderSplitTable();
updateSplitPaginationInfo();
}
});

document.getElementById('splitPrevPage').addEventListener('click', function() {
if (splitCurrentPage > 1) {
splitCurrentPage--;
renderSplitTable();
updateSplitPaginationInfo();
}
});

document.getElementById('splitNextPage').addEventListener('click', function() {
const totalPages = Math.ceil(splitFilteredData.length / splitRowsPerPage);
if (splitCurrentPage < totalPages) {
splitCurrentPage++;
renderSplitTable();
updateSplitPaginationInfo();
}
});

document.getElementById('splitLastPage').addEventListener('click', function() {
const totalPages = Math.ceil(splitFilteredData.length / splitRowsPerPage);
if (splitCurrentPage < totalPages) {
splitCurrentPage = totalPages;
renderSplitTable();
updateSplitPaginationInfo();
}
});

document.getElementById('splitPageInput').addEventListener('change', function() {
const totalPages = Math.ceil(splitFilteredData.length / splitRowsPerPage);
let page = parseInt(this.value);

if (isNaN(page) || page < 1) {
page = 1;
} else if (page > totalPages) {
page = totalPages;
}

splitCurrentPage = page;
this.value = page;
renderSplitTable();
updateSplitPaginationInfo();
});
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
