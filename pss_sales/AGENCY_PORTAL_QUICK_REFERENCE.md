# Agency Portal - Developer Quick Reference

**Quick Reference Guide for Agency Portal Development**  
**Date:** March 4, 2026

---

## 🚀 Quick Start

### Setup
```bash
npm install
npm run server      # Terminal 1: Start JSON-Server
npm run dev         # Terminal 2: Start Vite dev server
```

### Test Login
```
Username: agency1
Password: agency123
```

---

## 📂 Key Files Map

| File | Purpose | Lines |
|------|---------|-------|
| `src/AgencyPortal.jsx` | Main portal component | 335 |
| `src/utils/auth.js` | RBAC logic | 300+ |
| `src/utils/AuthContext.jsx` | Auth state | - |
| `src/services/api.js` | API calls | 592 |
| `db.json` | Database | 627 |

---

## 🔐 RBAC Quick Reference

### Roles
```javascript
ADMIN    → Full system access
SALES    → Full sales operations
AGENCY   → Own organization only
CORPORATE → Own organization only
```

### Key Functions

```javascript
// Permission checks
hasPermission(user, PERMISSIONS.VIEW_OWN_PNRS)
canManagePnr(user, pnr)
hasFeatureAccess(user, FEATURES.CREATE_BOOKING)

// Data filtering
filterPnrsByAccess(pnrs, user)
filterCustomersByAccess(customers, user)

// Role checks
isAdmin(user)
isSales(user)
isAgencyOrCorporate(user)
```

---

## 🎯 Agency Portal Feature Set

### What Agencies CAN Do
✅ View own PNRs only  
✅ Create new bookings  
✅ Edit own bookings  
✅ View own customers  
✅ Create new customers  
✅ View own statistics  

### What Agencies CANNOT Do (by default)
❌ Delete PNRs  
❌ View other agencies' bookings  
❌ Access cashbox  
❌ Create group PNRs  
❌ Access CRM tracking  
❌ Manage users  

---

## 📊 Component Structure

```
AgencyPortal
├── Header (Sticky)
├── Permission Notice
├── Stats Cards (4)
├── Create Booking Button
├── PNRs Table
└── Agency Info + Stats
```

---

## 🔄 Data Flow

```
1. Load PNRs from API
2. Filter by user role
3. Filter by agencyId/corporateId
4. Calculate stats
5. Render with filtered data
```

---

## 🛡️ Security Layers

```
Layer 1: Authentication → Check user logged in
Layer 2: Role-based filter → Apply role permissions
Layer 3: Data isolation → Check agencyId/corporateId
Layer 4: Feature access → Check features array
```

**Cart checkout (added 2026-09-22):** the global cart (`src/CartPage.jsx`) can settle multiple PNRs
in one "Complete Payment" click, but `canManagePnr(user, pnr)` is still checked per-PNR in that
batch — a PNR outside the user's agency/corporate is skipped, not silently paid and not allowed to
block the rest of the batch. See `RBAC_IMPLEMENTATION_GUIDE.md` for the code.

---

## 📋 State Variables

```javascript
const [pnrs, setPnrs] = useState([]);           // Filtered PNRs
const [agencyInfo, setAgencyInfo] = useState(null);  // Agency details
const [loading, setLoading] = useState(true);   // Loading state
const [statsLoading, setStatsLoading] = useState(true); // Stats loading
```

---

## 🔧 Common Tasks

### Add New Feature to Agency
1. Update `FEATURES` in `src/utils/auth.js`
2. Add to `DEFAULT_AGENCY_FEATURES` if needed
3. Add to agency's feature array in `db.json`

### Check Permission in Component
```javascript
{hasPermission(user, PERMISSIONS.CREATE_PNR) && (
  <button>Create Booking</button>
)}
```

### Filter PNRs
```javascript
const filtered = filterPnrsByAccess(pnrs, user);
```

### Add Agency to System
1. Create user in `db.json` users table with AGENCY role
2. Create agency in agencies table
3. Link via `agencyId` in user record

---

## 🐛 Common Issues

### Issue: Data leaking between agencies
**Check:** 
- `filterPnrsByAccess()` working correctly
- `agencyId`/`corporateId` filters applied
- Database records have correct IDs

### Issue: Feature not showing
**Check:**
- Feature in `FEATURES` object
- User has feature in features array
- `hasFeatureAccess()` check in component

### Issue: Can't see PNRs
**Check:**
- Correct agency logged in
- PNRs have matching `agencyId`
- `filterPnrsByAccess()` called

---

## ✅ Testing Checklist

- [ ] Login as agency user
- [ ] See only own PNRs
- [ ] Cannot see other agency PNRs
- [ ] Create booking appears in portal
- [ ] Statistics update correctly
- [ ] Logout works
- [ ] Cannot access admin dashboard

---

## 📞 API Endpoints

```
GET  /pnrs              → Get all PNRs
POST /pnrs              → Create PNR
GET  /agencies          → Get all agencies
GET  /corporates        → Get all corporates
GET  /customers         → Get customers
POST /users             → Create user (login)
```

---

## 🎨 UI Components

### Stats Card
```jsx
{
  label: 'Total PNRs',
  value: totalBookings,
  icon: FileText,
  color: 'blue'
}
```

### PNR Table Row
```
PNR | Passenger | Route | Date | Status | Segments | Actions
```

### Status Badge
```
TICKETED  → Green
PENDING   → Yellow
NEW       → Gray
```

---

## 📱 Responsive Breakpoints

- Mobile: 1 column grid
- Tablet: 2 columns
- Desktop: 4 columns

---

## 🔗 Related Documentation

- [PROJECT_ANALYSIS_DETAILED.md](PROJECT_ANALYSIS_DETAILED.md) - Complete analysis
- [AGENCY_PORTAL_DEEP_DIVE.md](AGENCY_PORTAL_DEEP_DIVE.md) - Deep dive
- [DATA_MODEL_AND_ARCHITECTURE.md](DATA_MODEL_AND_ARCHITECTURE.md) - Data models
- [RBAC_IMPLEMENTATION_GUIDE.md](RBAC_IMPLEMENTATION_GUIDE.md) - RBAC details

---

## 🚀 Performance Tips

1. **Memoize expensive calculations**
   ```javascript
   const stats = useMemo(() => calculateStats(pnrs), [pnrs]);
   ```

2. **Paginate large lists**
   ```javascript
   const pageSize = 50;
   const displayedPnrs = pnrs.slice((page-1)*pageSize, page*pageSize);
   ```

3. **Lazy load agency info**
   ```javascript
   const agencyInfo = await getAgencies().find(a => a.id === user.agencyId);
   ```

---

## 📚 Code Examples

### Load PNR with Filtering
```javascript
const loadData = async () => {
  const pnrsData = await getPnrs();
  let accessiblePnrs = filterPnrsByAccess(pnrsData, user);
  
  if (user?.role === 'AGENCY') {
    accessiblePnrs = accessiblePnrs.filter(
      p => p.agencyId === user.agencyId
    );
  }
  
  setPnrs(accessiblePnrs);
};
```

### Check Permissions
```javascript
if (canManagePnr(user, pnr) && 
    hasFeatureAccess(user, FEATURES.MANAGE_BOOKINGS)) {
  // Show edit button
}
```

### Calculate Statistics
```javascript
const totalBookings = pnrs.length;
const ticketedBookings = pnrs.filter(p => p.status === 'TICKETED').length;
const totalPassengers = pnrs.reduce(
  (sum, p) => sum + (p.passengers?.length || 1),
  0
);
```

---

## 🎓 Learning Path

1. **Start Here:** Agency Portal Quick Reference (this file)
2. **Understanding RBAC:** RBAC_IMPLEMENTATION_GUIDE.md
3. **Component Deep Dive:** AGENCY_PORTAL_DEEP_DIVE.md
4. **Data Models:** DATA_MODEL_AND_ARCHITECTURE.md
5. **Complete Analysis:** PROJECT_ANALYSIS_DETAILED.md

---

## 🔄 Development Workflow

```
1. Create user in db.json
2. Add features to user/agency
3. Start dev server
4. Login with credentials
5. Test feature access
6. Verify data isolation
7. Check UI rendering
8. Test error cases
```

---

## 🎯 Key Metrics

- **Data Load Time:** < 500ms
- **Feature Check:** ~1ms
- **Filtering:** O(n) complexity
- **Current DB Size:** ~50KB
- **Max Records:** ~10,000 (with JSON-Server)

---

## 🚨 Watch Out For

1. **Data Leaking** - Always double-check agency/corporate filters
2. **Feature Overflow** - Features can be over-generous, limit by default
3. **Missing Filters** - Every query should filter by organization
4. **Session Timeout** - No auto-logout yet, implement for production
5. **Error Messages** - Don't expose internal errors to users

---

**Last Updated:** 2026-09-22  
**Status:** ✅ Production Ready (MVP)

