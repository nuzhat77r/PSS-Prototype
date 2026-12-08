// ===== Sidebar, submenu and top bar =====
document.addEventListener('DOMContentLoaded', () => {
    const sidebar = document.getElementById('sidebar');
    const toggleIcon = document.querySelector('#sidebarToggle i');
    const setCollapsed = c => {
        sidebar.classList.toggle('collapsed', c);
        toggleIcon.className = 'fa-solid ' + (c ? 'fa-chevron-right' : 'fa-chevron-left');
    };

    setCollapsed(localStorage.getItem('sidebarCollapsed') === 'true');
    document.getElementById('sidebarToggle').addEventListener('click', e => {
        e.preventDefault(); e.stopPropagation();
        setCollapsed(!sidebar.classList.contains('collapsed'));
        localStorage.setItem('sidebarCollapsed', sidebar.classList.contains('collapsed'));
    });

    // Ancillary submenu expand
    const trigger = document.getElementById('ancillaryTrigger');
    document.getElementById('expandIconBtn').addEventListener('click', e => {
        e.preventDefault(); e.stopPropagation();
        const open = trigger.getAttribute('aria-expanded') !== 'true';
        trigger.setAttribute('aria-expanded', open);
        document.getElementById('ancillarySubmenuItems').classList.toggle('expanded', open);
    });

    // Module buttons (Administration navigates away, the others just switch the active state)
    const buttons = document.querySelectorAll('.module-btn');
    buttons.forEach(btn => btn.addEventListener('click', () => {
        if (btn.id === 'adminButton') { window.location.href = '../PSS Admin Module/homepage.html'; return; }
        buttons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
    }));
});
;

// ===== Color customizer =====
(function () {
    const PREFS_KEY = 'colorPreferences', POS_KEY = 'colorCustomizerTogglePos', DOCK_PX = 40;
    const $ = id => document.getElementById(id);

    // Preset themes: name -> [swatch title, sidebar, headerHL, primary, primaryLight, hoverBorder, tableHeader]
    const PRESETS = {
        navy:    ['Navy Blue (Default)', '#00275e', '#1A3C7A', '#00275e', '#1A3C7A', '#d32f2f', '#00275e'],
        teal:    ['Teal',         '#0d4d4d', '#0d6e6e', '#0d6e6e', '#0d9488', '#f59e0b', '#0d4d4d'],
        slate:   ['Dark Slate',   '#0f172a', '#1e293b', '#1e293b', '#334155', '#3b82f6', '#0f172a'],
        emerald: ['Emerald',      '#052e16', '#065f46', '#065f46', '#047857', '#f59e0b', '#052e16'],
        crimson: ['Crimson',      '#450a0a', '#7f1d1d', '#7f1d1d', '#991b1b', '#f59e0b', '#450a0a'],
        purple:  ['Purple',       '#2e1065', '#4c1d95', '#4c1d95', '#5b21b6', '#f59e0b', '#2e1065'],
        indigo:  ['Indigo',       '#1e1b4b', '#312e81', '#312e81', '#3730a3', '#f59e0b', '#1e1b4b'],
        orange:  ['Burnt Orange', '#431407', '#7c2d12', '#7c2d12', '#9a3412', '#3b82f6', '#431407'],
        rose:    ['Rose',         '#4c0519', '#9f1239', '#9f1239', '#be123c', '#f59e0b', '#4c0519']
    };
    const themeOf = ([, sidebar, headerHL, primary, primaryLight, hoverBorder, tableHeader]) =>
        ({ sidebar, headerHL, primary, primaryLight, hoverBorder, tableHeader, daySelected: primary });
    const DEFAULTS = { ...themeOf(PRESETS.navy), daySelected: '#00275e', success: '#10b981', warning: '#f59e0b', danger: '#ef4444', bgBody: '#f4f7fa' };

    // Colour rows: section -> [pref key, label, CSS variable (null = table header, applied to the <th>s)]
    const SECTIONS = {
        'Sidebar':        [['sidebar', 'Sidebar Background', '--sidebar-bg'], ['headerHL', 'Header Highlight', '--header-highlight-bg'], ['hoverBorder', 'Hover Border', '--hover-border']],
        'Primary Brand':  [['primary', 'Primary Color', '--primary'], ['primaryLight', 'Primary Light', '--primary-light'], ['tableHeader', 'Table Header', null]],
        'Status Colors':  [['success', 'Success', '--success'], ['warning', 'Warning', '--warning'], ['danger', 'Danger', '--danger']],
        'Page & Content': [['bgBody', 'Page Background', '--bg-body'], ['daySelected', 'Day Box Selected', '--day-box-selected']]
    };
    const FIELDS = Object.values(SECTIONS).flat();

    // Build the panel body
    $('customizerBody').innerHTML =
        `<div class="customizer-section"><div class="customizer-section-title">Theme Presets</div><div class="preset-swatches">` +
        Object.entries(PRESETS).map(([k, p]) => `<div class="preset-swatch${k === 'navy' ? ' active' : ''}" data-preset="${k}" style="background:${p[1]}" title="${p[0]}"></div>`).join('') +
        `</div></div>` +
        Object.entries(SECTIONS).map(([title, rows]) =>
            `<div class="customizer-section"><div class="customizer-section-title">${title.replace('&', '&amp;')}</div>` +
            rows.map(([key, label]) => `<div class="color-row"><label>${label}</label><input type="color" id="cc-${key}" value="${DEFAULTS[key]}"></div>`).join('') +
            `</div>`).join('');

    function applyPrefs(p) {
        const root = document.documentElement.style;
        FIELDS.forEach(([key, , cssVar]) => { if (p[key] && cssVar) root.setProperty(cssVar, p[key]); });
        if (p.tableHeader) document.querySelectorAll('.table-custom thead th').forEach(th => {
            th.style.background = `linear-gradient(180deg, ${p.tableHeader} 0%, ${p.primary || p.tableHeader} 100%)`;
        });
    }
    const syncInputs = p => FIELDS.forEach(([key]) => { if (p[key]) $('cc-' + key).value = p[key]; });
    const readInputs = () => Object.fromEntries(FIELDS.map(([key]) => [key, $('cc-' + key).value]));
    const setActiveSwatch = name => document.querySelectorAll('.preset-swatch').forEach(s => s.classList.toggle('active', s.dataset.preset === name));

    try {
        const saved = JSON.parse(localStorage.getItem(PREFS_KEY));
        if (saved) { applyPrefs(saved); syncInputs(saved); }
    } catch (e) {}

    // Panel open/close, presets, live preview, apply, reset
    const panel = $('customizerPanel');
    $('customizerToggleBtn').addEventListener('click', () => panel.classList.toggle('open'));
    $('customizerClose').addEventListener('click', () => panel.classList.remove('open'));
    document.querySelectorAll('.preset-swatch').forEach(sw => sw.addEventListener('click', () => {
        setActiveSwatch(sw.dataset.preset);
        const theme = themeOf(PRESETS[sw.dataset.preset]);
        applyPrefs(theme); syncInputs(theme);
    }));
    document.querySelectorAll('.customizer-body input[type="color"]').forEach(inp => inp.addEventListener('input', () => applyPrefs(readInputs())));
    $('customizerApply').addEventListener('click', () => {
        const prefs = readInputs();
        applyPrefs(prefs);
        localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
        panel.classList.remove('open');
    });
    $('customizerReset').addEventListener('click', () => {
        localStorage.removeItem(PREFS_KEY);
        applyPrefs(DEFAULTS); syncInputs(DEFAULTS); setActiveSwatch('navy');
    });

    // THEME button: drag it anywhere. It docks as a vertical tab near the left/right edge, otherwise floats.
    const btn = $('customizerToggleBtn');
    let dragging = false, moved = false, startX, startY, startLeft, startTop;
    const clamp = (v, max) => Math.max(0, Math.min(Number.isFinite(v) ? v : 0, Math.max(0, max)));
    const modeFor = (left, width) => left <= DOCK_PX ? 'left' : (innerWidth - (left + width) <= DOCK_PX ? 'right' : 'floating');
    const showMode = mode => { btn.classList.toggle('docked-left', mode === 'left'); btn.classList.toggle('floating', mode === 'floating'); };

    function applyPosition(pos) {
        showMode(pos.mode);
        btn.style.transform = 'none';
        btn.style.top = clamp(pos.top, innerHeight - btn.offsetHeight) + 'px';
        btn.style.left = pos.mode === 'left' ? '0px' : pos.mode === 'right' ? 'auto' : clamp(pos.left, innerWidth - btn.offsetWidth) + 'px';
        btn.style.right = pos.mode === 'right' ? '0px' : 'auto';
    }

    try {
        const pos = JSON.parse(localStorage.getItem(POS_KEY));
        if (pos) {
            const valid = ['left', 'right', 'floating'].includes(pos.mode) && Number.isFinite(pos.top) && (pos.mode !== 'floating' || Number.isFinite(pos.left));
            valid ? applyPosition(pos) : localStorage.removeItem(POS_KEY);
        }
    } catch (e) { try { localStorage.removeItem(POS_KEY); } catch (e2) {} }

    btn.addEventListener('mousedown', e => {
        const r = btn.getBoundingClientRect();
        dragging = true; moved = false;
        startX = e.clientX; startY = e.clientY; startLeft = r.left; startTop = r.top;
        Object.assign(btn.style, { left: r.left + 'px', right: 'auto', top: r.top + 'px', transform: 'none', transition: 'none', cursor: 'grabbing' });
        document.body.style.userSelect = 'none';
        e.preventDefault();
    });
    document.addEventListener('mousemove', e => {
        if (!dragging) return;
        const dx = e.clientX - startX, dy = e.clientY - startY;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
        const left = clamp(startLeft + dx, innerWidth - btn.offsetWidth);
        btn.style.left = left + 'px';
        btn.style.top = clamp(startTop + dy, innerHeight - btn.offsetHeight) + 'px';
        showMode(modeFor(left, btn.offsetWidth));   // live preview of the mode it will snap to
    });
    document.addEventListener('mouseup', () => {
        if (!dragging) return;
        dragging = false;
        Object.assign(btn.style, { transition: '', cursor: 'grab' });
        document.body.style.userSelect = '';
        if (!moved) return;
        const r = btn.getBoundingClientRect(), mode = modeFor(r.left, r.width);
        const pos = mode === 'floating' ? { mode, top: r.top, left: r.left } : { mode, top: r.top };
        applyPosition(pos);
        try { localStorage.setItem(POS_KEY, JSON.stringify(pos)); } catch (e) {}
    });
    // A drag must not also open the panel
    btn.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopImmediatePropagation(); moved = false; } }, true);
})();
