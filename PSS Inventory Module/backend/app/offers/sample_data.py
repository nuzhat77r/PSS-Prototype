"""Starting values for the offer-template list columns and the Restrictions Log (the prototype's sample content).

Used by the seed and by the migration that backfills existing rows.
"""

SAMPLE_PERIODS = [
    ("01NOV26 00:00 – 31OCT27 23:59", "1234567"),
    ("10OCT26 00:00 – 09APR27 23:59", "1357"),
    ("30OCT26 00:00 – 29JUL27 23:59", "1234567"),
    ("15DEC26 00:00 – 14JUN27 23:59", "1234567"),
    ("15NOV26 06:00 – 14AUG27 22:00", "246"),
    ("01DEC26 00:00 – 30NOV27 23:59", "12345"),
]


def sample_period(template_id: int) -> tuple[str, str]:
    return SAMPLE_PERIODS[((template_id - 101) % 6 + 6) % 6]


def sample_load_factor(template_id: int) -> tuple[int, int]:
    low = (template_id * 7) % 40
    return low, min(100, low + 40 + (template_id % 4) * 10)


def sample_used(template_id: int) -> bool:
    return template_id % 3 != 0


def _e(action: str, description: str, date: str, user: str, pos: str) -> dict:
    return {"action": action, "description": description, "date": date, "user": user, "pos": pos}


def sample_log(template_id: int, name: str) -> list[dict]:
    """Canned entries per template id (105, 101, 102, 104) and a default set for the others."""
    if template_id == 105:
        return [
            _e("CREATED", f'Nesting template "{name}" created for Jessore operations', "2025-01-15 10:24", "shahin.ahmed", "JSR-1 Jessore Airport"),
            _e("MODIFIED", "Validity extended to 2025-12-31 for JSR sector", "2025-01-18 14:17", "nasrin.sultana", "JSR-2 City Office"),
            _e("ACTIVATED", "Published for JSR–DAC sector", "2025-01-20 11:02", "rakib.hasan", "JSR-3 Main Branch"),
            _e("RESTRICTION", "SSR CHLD limit max 2 per booking for JSR flights", "2025-01-22 16:30", "farzana.khan", "JSR-4 Airport Counter"),
            _e("RESTRICTION", "Added SSR INFT restriction for JSR routes", "2025-01-25 09:15", "tamim.iqbal", "JSR-5 Travel Agency"),
            _e("MODIFIED", "Minimum stay condition updated for JSR", "2025-01-28 13:30", "sumaiya.islam", "JSR-6 Online Booking"),
            _e("RESTRICTION", "Added blackout dates for JSR during peak season", "2025-01-30 11:45", "mushfiq.r", "JSR-7 Operations"),
            _e("DEACTIVATED", "Temporarily deactivated for JSR due to schedule change", "2025-02-01 08:45", "sohel.rahman", "JSR-7 Operations"),
            _e("ACTIVATED", "Reactivated for JSR–DAC flights with updated restrictions", "2025-02-05 09:05", "mushfiq.r", "JSR-8 Airport"),
            _e("RESTRICTION", "SSR INFT limit max 1 per booking for JSR", "2025-02-08 14:22", "nazma.akter", "JSR-9 City Center"),
            _e("MODIFIED", "Advanced purchase requirement removed for JSR", "2025-02-10 11:30", "shams.reza", "JSR-10 Main Office"),
            _e("RESTRICTION", "Added weekend surcharge for JSR flights", "2025-02-12 09:20", "farzana.khan", "JSR-4 Airport Counter"),
        ]
    if template_id == 101:
        return [
            _e("CREATED", f'Template "{name}" created for B737 domestic routes', "2025-01-10 09:30", "admin.user", "DAC-01 Dhaka Airport"),
            _e("ACTIVATED", "Activated for DAC-CGP sector", "2025-01-12 11:15", "system.admin", "DAC-02 Head Office"),
            _e("RESTRICTION", "SSR CHLD limit max 3 per booking", "2025-01-15 14:20", "operator.one", "CGP-1 Chittagong"),
            _e("MODIFIED", "Updated fare rules for B737 aircraft", "2025-01-18 10:30", "nasrin.sultana", "DAC-03 Banani"),
            _e("RESTRICTION", "Added SSR INFT restriction for B737 flights", "2025-01-20 13:45", "rakib.hasan", "DAC-04 Gulshan"),
        ]
    if template_id == 102:
        return [
            _e("CREATED", f'Template "{name}" created for ATR regional routes', "2025-01-05 08:15", "shahin.ahmed", "DAC-01 Dhaka Airport"),
            _e("ACTIVATED", "Activated for DAC-JSR sector", "2025-01-07 10:30", "nasrin.sultana", "JSR-1 Jessore"),
            _e("RESTRICTION", "SSR CHLD limit max 2 per booking for ATR flights", "2025-01-09 14:20", "rakib.hasan", "CXB-1 Cox's Bazar"),
            _e("MODIFIED", "Updated baggage allowance for ATR", "2025-01-12 11:15", "farzana.khan", "DAC-05 Dhanmondi"),
            _e("DEACTIVATED", "Temporarily deactivated for maintenance", "2025-01-15 09:45", "sohel.rahman", "DAC-06 Motijheel"),
        ]
    if template_id == 104:
        return [
            _e("CREATED", f'Template "{name}" created for A330 international routes', "2025-01-20 11:30", "super.admin", "DAC-01 Dhaka Airport"),
            _e("ACTIVATED", "Activated for DAC-BKK sector", "2025-01-22 14:15", "admin.user", "BKK-1 Bangkok"),
            _e("RESTRICTION", "SSR CHLD limit max 4 per booking for international", "2025-01-25 10:20", "rakib.hasan", "DAC-03 Banani"),
            _e("RESTRICTION", "SSR INFT limit max 2 per booking", "2025-01-28 16:30", "farzana.khan", "DAC-04 Gulshan"),
            _e("MODIFIED", "Updated meal preferences for A330", "2025-02-01 09:45", "nasrin.sultana", "DAC-02 Head Office"),
            _e("ACTIVATED", "Activated for DAC-KUL sector", "2025-02-05 11:20", "shahin.ahmed", "KUL-1 Kuala Lumpur"),
        ]
    return [
        _e("CREATED", f'Template "{name}" created', "2025-02-10 09:24", "shahin.ahmed", "DAC-1 Airport (Dhaka)"),
        _e("MODIFIED", "Validity extended to 2025-12-31", "2025-02-12 14:17", "nasrin.sultana", "DAC-2 Banani"),
        _e("ACTIVATED", "Published for MCT–DAC sector", "2025-02-15 11:02", "rakib.hasan", "CXB-1 Cox’s Bazar"),
        _e("RESTRICTION", "SSR CHLD limit max 2 per booking", "2025-02-18 16:30", "farzana.khan", "DAC-03 Banani"),
        _e("RESTRICTION", "SSR INFT limit max 1 per booking", "2025-02-19 10:15", "tamim.iqbal", "DAC-04 Gulshan"),
        _e("DEACTIVATED", "Deactivated due to schedule change", "2025-02-20 08:45", "sohel.rahman", "DAC-05 Dhanmondi"),
        _e("CREATED", 'Nested rule "MAX 9 pax" added', "2025-02-22 10:12", "tamim.iqbal", "DAC-10 Gulshan2"),
        _e("MODIFIED", "Minimum stay condition removed", "2025-02-23 13:30", "sumaiya.islam", "DAC-14 Mirpur"),
        _e("ACTIVATED", "Activated for CGP–DAC flights", "2025-02-24 09:05", "mushfiq.r", "CXB 2 Airport (Cox’s Bazar)"),
        _e("RESTRICTION", "SSR INFT limit max 1 per booking", "2025-02-25 14:22", "nazma.akter", "CGP-5 EPZ"),
        _e("DEACTIVATED", "Deactivated for winter schedule", "2025-02-26 07:35", "shams.reza", "DAC-01 Airport (Dhaka)"),
        _e("MODIFIED", "Updated fare rules for domestic routes", "2025-02-27 11:40", "farzana.khan", "DAC-03 Banani"),
        _e("ACTIVATED", "Reactivated for summer schedule", "2025-02-28 10:15", "rakib.hasan", "DAC-02 Head Office"),
    ]
