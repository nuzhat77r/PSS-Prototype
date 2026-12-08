# Agency Portal - Deep Dive Analysis

**Document:** Agency Portal Architecture & Implementation Details  
**Created:** March 4, 2026  
**Focus:** AgencyPortal.jsx Component & Related Systems

---

## 📑 Quick Navigation

- [Component Overview](#component-overview)
- [Architecture](#architecture)
- [Component State & Lifecycle](#component-state--lifecycle)
- [Data Flow](#data-flow)
- [Security Layer](#security-layer)
- [UI Structure](#ui-structure)
- [Feature Breakdown](#feature-breakdown)
- [API Integration](#api-integration)
- [Access Control](#access-control)
- [Error Handling](#error-handling)
- [Performance Considerations](#performance-considerations)

---

## Component Overview

### File Information
- **File:** `src/AgencyPortal.jsx`
- **Lines:** 335
- **Imports:** 8 external, 3 internal
- **Export:** Functional Component (AgencyPortal)
- **Type:** Main portal interface for AGENCY/CORPORATE users

### Responsibilities
1. Display restricted portal interface
2. Load and filter PNRs for current user's organization
3. Show agency/corporate information
4. Manage booking creation and viewing
5. Calculate real-time statistics
6. Handle logout functionality

---

## Architecture

### Component Hierarchy

```
AgencyPortal Component
│
├── Header (Sticky)
│   ├── Back Button (optional)
│   ├── Portal Title
│   ├── Agency Name
│   ├── User Greeting
│   └── Logout Button
│
├── Main Content (Scrollable)
│   ├── Permission Notice (Alert Box)
│   │   └── Capability List
│   │
│   ├── Stats Section (4 Cards)
│   │   ├── Total PNRs
│   │   ├── Ticketed Count
│   │   ├── Pending Count
│   │   └── Passengers Count
│   │
│   ├── Action Buttons
│   │   └── Create New Booking
│   │
│   ├── Bookings Table
│   │   ├── Empty State
│   │   └── Data Rows (when populated)
│   │
│   └── Info Section (Bottom)
│       ├── Agency Information Card
│       └── Quick Stats Card
│
└── Loading States
    └── Spinner (while loading)
```

### Data Dependencies

```
AgencyPortal
│
├── Depends On: useAuth()
│   └── Provides: user, logout
│
├── Depends On: useNavigate()
│   └── Provides: navigation methods
│
├── API Calls:
│   ├── getPnrs() → all PNRs in system
│   ├── getAgencies() → all agencies (if AGENCY role)
│   └── getCorporates() → all corporates (if CORPORATE role)
│
└── Utilities:
    ├── filterPnrsByAccess(pnrs, user)
    └── canManagePnr(user, pnr)
```

---

## Component State & Lifecycle

### State Variables

```javascript
const [pnrs, setPnrs] = useState([]);
// Purpose: Store filtered PNRs accessible to current user
// Type: Array of PNR objects
// Updates: On loadData() | When user changes bookings

const [agencyInfo, setAgencyInfo] = useState(null);
// Purpose: Store agency/corporate information
// Type: Object | null
// Updates: On loadData() | When navigating to portal

const [loading, setLoading] = useState(true);
// Purpose: Track initial data load status
// Type: Boolean
// Updates: Set to false after first loadData() completes

const [statsLoading, setStatsLoading] = useState(true);
// Purpose: Track stats calculation loading
// Type: Boolean
// Updates: Set to false after calculations complete
```

### Lifecycle Hooks

#### useEffect: Load Data on Mount
```javascript
useEffect(() => {
  loadData();
}, []); // Runs once on component mount
```

**Purpose:** Fetch PNRs and agency info when portal opens

**Sequence:**
1. Set loading states to true
2. Fetch all PNRs from API
3. Filter by user's access level
4. Apply additional agency/corporate filters
5. Fetch agency/corporate details
6. Update state with results
7. Set loading states to false

---

## Data Flow

### Load Data Flow
```
User Opens AgencyPortal
    ↓
loadData() called
    ├── setLoading(true)
    ├── setStatsLoading(true)
    │
    ├── getPnrs()
    │   └── All PNRs from API
    │
    ├── filterPnrsByAccess(pnrsData, user)
    │   └── Apply role-based filter
    │
    ├── Agency/Corporate specific filter
    │   └── Only show own organization's PNRs
    │
    ├── setPnrs(accessiblePnrs)
    │   └── Update state with filtered data
    │
    ├── Fetch Agency/Corporate info
    │   └── getAgencies() or getCorporates()
    │
    ├── setAgencyInfo(organization)
    │   └── Update with organization details
    │
    └── setLoading(false)
        ├── setStatsLoading(false)
        └── Render with data
```

### PNR Access Filtering

```javascript
// Step 1: Apply role-based permissions
let accessiblePnrs = filterPnrsByAccess(pnrsData, user);
// Result: Array filtered by user role (ADMIN → all, AGENCY → limited)

// Step 2: Double-check agency/corporate isolation
if (user?.role === 'AGENCY' && user?.agencyId) {
  accessiblePnrs = accessiblePnrs.filter(
    pnr => pnr.agencyId === user.agencyId
  );
} else if (user?.role === 'CORPORATE' && user?.corporateId) {
  accessiblePnrs = accessiblePnrs.filter(
    pnr => pnr.corporateId === user.corporateId
  );
}

// Result: Final filtered array with only user's org bookings
```

---

## Security Layer

### Multi-Level Security

#### Level 1: Authentication
```javascript
// Check in App.jsx before rendering
if (!user || user.role !== 'AGENCY' && user.role !== 'CORPORATE') {
  // Redirect to login or dashboard
  return <Navigate to="/login" />;
}
```

#### Level 2: Role-Based Filtering
```javascript
// In AgencyPortal.jsx
let accessiblePnrs = filterPnrsByAccess(pnrsData, user);
// Utility function checks user.role and applies appropriate filter
```

#### Level 3: Data Isolation
```javascript
// Double confirmation of agency/corporate ID
if (user?.agencyId) {
  accessiblePnrs = accessiblePnrs.filter(
    pnr => pnr.agencyId === user.agencyId
  );
}
```

#### Level 4: Action Authorization
```javascript
// Before allowing edit/view
if (canManagePnr(user, pnr)) {
  // Show edit button
} else {
  // Hide button
}
```

### Data Access Rules

```javascript
AGENCY User Can See:
├── Own agency's PNRs only
├── Own agency's customers only
├── Cannot see other agencies' data
├── Cannot modify other agencies' bookings
└── Cannot access cash box or advanced features

CORPORATE User Can See:
├── Own corporate's PNRs only
├── Own corporate's customers only
├── Cannot see other corporates' data
├── Cannot see agencies' data
├── Limited to standard features
└── Cannot modify other corporates' bookings
```

### Permission Checks

```javascript
// hasPermission() checks
✅ hasPermission(user, PERMISSIONS.VIEW_OWN_PNRS);
✅ hasPermission(user, PERMISSIONS.UPDATE_PNR);
✅ hasPermission(user, PERMISSIONS.CREATE_PNR);
❌ hasPermission(user, PERMISSIONS.DELETE_PNR);
❌ hasPermission(user, PERMISSIONS.MANAGE_CASHBOX);

// Feature checks
✅ hasFeatureAccess(user, FEATURES.CREATE_BOOKING);
✅ hasFeatureAccess(user, FEATURES.VIEW_BOOKINGS);
✅ hasFeatureAccess(user, FEATURES.MANAGE_BOOKINGS);
❌ hasFeatureAccess(user, FEATURES.CREATE_GROUP_PNR);
❌ hasFeatureAccess(user, FEATURES.MANAGE_CASHBOX);
```

---

## UI Structure

### Header Section

```jsx
<div className="bg-white border-b border-gray-200 sticky top-0 z-40">
├── Left Side:
│   ├── Back Button (if onBack prop provided)
│   ├── Portal Title
│   │   └── "🏢 Agency Portal" or "🏭 Corporate Portal"
│   └── Agency Name
│       └── Subtitle with organization name
│
└── Right Side:
    ├── User Greeting
    │   ├── "Logged in as"
    │   └── User Name
    └── Logout Button
        └── Red themed button with LogOut icon
```

**Styling:** Sticky position with z-40 to stay on top during scroll

### Stats Cards Grid

```jsx
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4">
├── Card 1: Total PNRs (Blue)
│   ├── Label: "Total PNRs"
│   ├── Value: {totalBookings}
│   └── Icon: FileText
│
├── Card 2: Ticketed (Green)
│   ├── Label: "Ticketed"
│   ├── Value: {ticketedBookings}
│   └── Icon: CheckCircle
│
├── Card 3: Pending (Yellow)
│   ├── Label: "Pending"
│   ├── Value: {pendingBookings}
│   └── Icon: Clock
│
└── Card 4: Passengers (Purple)
    ├── Label: "Passengers"
    ├── Value: {totalPassengers}
    └── Icon: Plane
```

**Responsive:** 1 column (mobile) → 2 columns (tablet) → 4 columns (desktop)

### Bookings Table

```jsx
<table className="w-full">
├── Header Row (sticky, bg-gray-50):
│   ├── PNR [Mono, Bold, Blue]
│   ├── Passenger [Name of first passenger]
│   ├── Route [Origin-Destination]
│   ├── Date [Booking date]
│   ├── Status [Badge: NEW/PENDING/TICKETED]
│   ├── Segments [Number of flight segments]
│   └── Actions [View Details button]
│
└── Data Rows (divide-y divide-gray-200):
    ├── PNR Code: {pnr.pnr}
    ├── Passenger: {firstName} {lastName} (+X more)
    ├── Route: {pnr.route}
    ├── Date: {pnr.date}
    ├── Status Badge:
    │   ├── TICKETED: Green background
    │   ├── PENDING: Yellow background
    │   └── NEW: Gray background
    ├── Segments: {count} segment(s)
    └── View Details Button
        └── Navigates to PNR details
```

**Features:**
- Hover effect (bg-gray-50)
- Sortable columns (future improvement)
- Filterable status (future improvement)
- Responsive table with horizontal scroll on mobile

### Empty State

```jsx
When pnrs.length === 0:
├── Plane Icon (Large, gray)
├── "No bookings yet" message
└── "Create your first booking" button
    └── Links to booking creation
```

### Agency Information Section

```jsx
<div className="lg:col-span-2">
├── Header: "Agency Information"
└── Details:
    ├── Name: {agencyInfo.name}
    ├── Email: {agencyInfo.email}
    ├── Phone: {agencyInfo.phone}
    ├── City: {agencyInfo.city}
    └── Country: {agencyInfo.country}
</div>

<div className="lg:col-span-1">
├── Header: "Quick Stats"
└── Cards:
    ├── This Month:
    │   ├── Ticketed PNRs
    │   └── Count: {ticketedBookings}
    └── Total Passengers:
        └── Count: {totalPassengers}
</div>
```

---

## Feature Breakdown

### 1. Load & Display Data

```javascript
loadData() {
  try {
    // Get all PNRs
    const pnrsData = await getPnrs();
    
    // Filter 1: By user permission level
    let accessiblePnrs = filterPnrsByAccess(pnrsData, user);
    
    // Filter 2: By organization
    if (user?.role === 'AGENCY' && user?.agencyId) {
      accessiblePnrs = accessiblePnrs.filter(
        pnr => pnr.agencyId === user.agencyId
      );
    }
    
    // Update state
    setPnrs(accessiblePnrs);
    
    // Get organization info
    if (user?.role === 'AGENCY') {
      const agencies = await getAgencies();
      const agency = agencies.find(a => a.id === user.agencyId);
      setAgencyInfo(agency);
    }
  } catch (err) {
    console.error('Error loading data:', err);
  }
}
```

### 2. Calculate Statistics

```javascript
// Total Bookings
const totalBookings = pnrs.length;

// Ticketed Bookings
const ticketedBookings = pnrs.filter(p => p.status === 'TICKETED').length;

// Pending Bookings
const pendingBookings = pnrs.filter(
  p => p.status === 'PENDING' || !p.status
).length;

// Total Passengers
const totalPassengers = pnrs.reduce(
  (sum, p) => sum + (p.passengers?.length || 1),
  0
);
```

### 3. Handle Logout

```javascript
const handleLogout = () => {
  logout();           // Clear auth from context
  navigate('/login'); // Redirect to login page
};
```

**Flow:**
1. User clicks logout button
2. AuthContext.logout() clears user data
3. useAuth() hook returns null user
4. App.jsx redirects to login
5. Login page displayed

### 4. View PNR Details

```javascript
const handleViewPnr = (pnrCode) => {
  if (onViewPnr) {
    // Use callback if provided (for modal views)
    onViewPnr({ pnr: pnrCode });
  } else {
    // Otherwise navigate to home with view state
    navigate('/', { state: { viewPnr: pnrCode } });
  }
};
```

**Options:**
- **Option 1:** Via props callback (modal in same page)
- **Option 2:** Via router navigation (new view)

### 5. Create New Booking

```javascript
const handleNewBooking = () => {
  if (onNewBooking) {
    // Use callback if provided
    onNewBooking();
  } else {
    // Otherwise navigate to search page
    navigate('/');
  }
};
```

**Navigation:**
- Starts booking creation flow
- User selects travel type (OneWay, RoundTrip, MultiCity)
- Continues through multi-step form
- PNR generated and saved
- Appears in portal automatically

---

## API Integration

### API Methods Used

#### 1. getPnrs()
```javascript
// URL: GET http://localhost:3000/pnrs
// Returns: Array of all PNR objects
// Usage: Fetch all bookings from system
```

**Response Format:**
```json
[
  {
    "id": 1,
    "pnr": "ABC123",
    "agencyId": "agency_001",
    "status": "TICKETED",
    "passengers": [{...}],
    "route": "DAC-JFK",
    "date": "2026-03-15",
    "segments": [{...}]
  }
]
```

#### 2. getAgencies()
```javascript
// URL: GET http://localhost:3000/agencies
// Returns: Array of agency objects
// Usage: Fetch agency details
```

**Response Format:**
```json
[
  {
    "id": "agency_001",
    "name": "Global Travel Agency",
    "email": "contact@globaltravelagency.com",
    "phone": "+8809876543210",
    "address": "123 Travel Street",
    "city": "Dhaka",
    "country": "Bangladesh",
    "features": ["CREATE_BOOKING", "VIEW_BOOKINGS", ...]
  }
]
```

#### 3. getCorporates()
```javascript
// URL: GET http://localhost:3000/corporates
// Returns: Array of corporate objects
// Usage: Fetch corporate details
```

---

## Access Control

### Permission Matrix for Agency Portal

| Action | AGENCY | CORPORATE | Notes |
|--------|--------|-----------|-------|
| View Portal | ✅ | ✅ | Main interface |
| View Own PNRs | ✅ | ✅ | Filtered by ID |
| Create PNR | ✅ | ✅ | Full booking form |
| Edit Own PNR | ✅ | ✅ | Update existing booking |
| Delete PNR | ❌ | ❌ | Admin only |
| View Other Org PNRs | ❌ | ❌ | Secure isolation |
| Manage Cashbox | ❌* | ❌ | Optional feature |
| Access CRM | ❌* | ❌ | Optional feature |
| Create Group PNR | ❌* | ❌ | Optional feature |
| View Statistics | ✅ | ✅ | Own org only |
| Download Reports | ✅ | ✅ | Own org only |

*Can be enabled via features array

### Feature-Based Access

```javascript
// Determine available features
const userFeatures = user.features || DEFAULT_AGENCY_FEATURES;

// Check before showing UI
if (userFeatures.includes(FEATURES.MANAGE_CASHBOX)) {
  // Show cashbox button
}

if (userFeatures.includes(FEATURES.CREATE_GROUP_PNR)) {
  // Show group PNR option
}
```

### Component-Level Guards

```jsx
{/* Only show if can manage */}
{canManagePnr(user, pnr) && (
  <button onClick={() => handleViewPnr(pnr.pnr)}>
    View Details
  </button>
)}

{/* Only show if has permission */}
{hasPermission(user, PERMISSIONS.UPDATE_PNR) && (
  <button onClick={handleEdit}>
    Edit Booking
  </button>
)}
```

### Note: Cart Checkout Respects the Same Isolation (added 2026-09-22)

"View Details" on a PNR routes into Booking Management, which can hand off to the global cart
(`src/CartPage.jsx`) for payment. The cart can combine several PNRs into a single "Complete Payment"
click, but it does not weaken the isolation documented above: `canManagePnr(user, pnr)` is still
checked per-PNR at checkout, so an AGENCY/CORPORATE user's payment batch only ever settles PNRs
belonging to their own organization — any other PNR in the batch is skipped and reported back,
never silently processed or allowed to abort the rest of the payment.

---

## Error Handling

### Try-Catch in loadData()

```javascript
try {
  // Fetch and process data
  const pnrsData = await getPnrs();
  setPnrs(accessiblePnrs);
} catch (err) {
  console.error('Error loading data:', err);
  // User sees loading spinner with error message
}
```

### Loading States

```javascript
// Show spinner while loading
if (loading) {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <Spinner />
        <p className="text-gray-600">Loading your portal...</p>
      </div>
    </div>
  );
}
```

### Empty State Handling

```javascript
if (pnrs.length === 0) {
  return (
    <EmptyState>
      <p>No bookings yet</p>
      <button onClick={handleNewBooking}>
        Create first booking
      </button>
    </EmptyState>
  );
}
```

---

## Performance Considerations

### 1. Data Fetching

```javascript
// ❌ INEFFICIENT: Multiple separate calls
const pnrs = await getPnrs();
const agency = await getAgencies();
const corporate = await getCorporates(); // Unnecessary if AGENCY

// ✅ BETTER: Conditional fetching
const pnrs = await getPnrs();
if (user?.role === 'AGENCY') {
  const agencies = await getAgencies();
  const agency = agencies.find(a => a.id === user.agencyId);
}
```

### 2. Filtering Performance

```javascript
// Current: O(2n) - Two passes through array
let accessiblePnrs = filterPnrsByAccess(pnrsData, user);
accessiblePnrs = accessiblePnrs.filter(p => p.agencyId === user.agencyId);

// Could optimize to: O(n) - Single pass
const filtered = pnrsData.filter(p => {
  return filterPnrsByAccess([p], user).length > 0 &&
         p.agencyId === user.agencyId;
});
```

### 3. Calculation Memoization

```javascript
// Current: Recalculated on every render
const totalBookings = pnrs.length;
const ticketedBookings = pnrs.filter(p => p.status === 'TICKETED').length;

// Could optimize with useMemo
const stats = useMemo(() => ({
  total: pnrs.length,
  ticketed: pnrs.filter(p => p.status === 'TICKETED').length,
  pending: pnrs.filter(p => p.status === 'PENDING').length,
  passengers: pnrs.reduce((sum, p) => sum + (p.passengers?.length || 1), 0),
}), [pnrs]);
```

### 4. Re-render Prevention

```javascript
// Consider using useCallback for event handlers
const handleLogout = useCallback(() => {
  logout();
  navigate('/login');
}, [logout, navigate]);

// Consider using useMemo for expensive computations
const stats = useMemo(() => calculateStats(pnrs), [pnrs]);
```

---

## Integration Points

### 1. With App.jsx Router

```javascript
// In App.jsx
{isAgencyOrCorporate(user) ? (
  <AgencyPortal
    onBack={handleBackToDashboard}
    onNewBooking={handleNewBooking}
    onViewPnr={handleViewPnr}
  />
) : null}
```

### 2. With AuthContext

```javascript
// AgencyPortal uses
const { user, logout } = useAuth();

// user contains:
// - id, username, name, email
// - role, agencyId or corporateId
// - features array
```

### 3. With API Layer

```javascript
// Calls from services/api.js
- getPnrs()
- getAgencies()
- getCorporates()
- All error handling delegated to API layer
```

---

## Proposed Improvements

### 1. Add Pagination
```javascript
// For large PNR lists
const [currentPage, setCurrentPage] = useState(1);
const itemsPerPage = 10;
const displayedPnrs = pnrs.slice(
  (currentPage - 1) * itemsPerPage,
  currentPage * itemsPerPage
);
```

### 2. Add Search & Filter
```javascript
const [searchTerm, setSearchTerm] = useState('');
const filteredPnrs = pnrs.filter(pnr =>
  pnr.pnr.includes(searchTerm) ||
  pnr.passengers?.[0]?.firstName.includes(searchTerm)
);
```

### 3. Add Export Functionality
```javascript
const exportToCSV = () => {
  const csv = convertPnrsToCSV(pnrs);
  downloadCSV(csv, 'bookings.csv');
};
```

### 4. Add Refresh Button
```javascript
const handleRefresh = async () => {
  setLoading(true);
  await loadData();
};

// In header
<button onClick={handleRefresh} className="ml-2">
  <RefreshCw size={18} />
</button>
```

### 5. Add Real-time Updates
```javascript
// Set up WebSocket listener
useEffect(() => {
  const interval = setInterval(loadData, 30000); // Every 30 seconds
  return () => clearInterval(interval);
}, []);
```

---

## Testing Checklist

### Manual Testing

- [ ] Login as Agency user
- [ ] Verify can see only own PNRs
- [ ] Verify cannot see other agency PNRs
- [ ] Create new booking (should appear in portal)
- [ ] Click "View Details" on a PNR
- [ ] Verify statistics are correct
- [ ] Click logout (should redirect to login)
- [ ] Verify cannot access Admin Dashboard
- [ ] Verify cannot access Cashbox (if not enabled)
- [ ] Test with multiple agencies simultaneously
- [ ] Verify data isolation between agencies

### Security Testing

- [ ] Try to access other agency's PNRs via URL manipulation
- [ ] Try to edit another agency's PNR
- [ ] Attempt to bypass authentication
- [ ] Verify session timeout works
- [ ] Check for XSS vulnerabilities in PNR display
- [ ] Verify no API data exposure

### Performance Testing

- [ ] Load portal with 1000+ PNRs
- [ ] Measure page load time
- [ ] Verify statistics calculate within 100ms
- [ ] Test with slow network (3G)
- [ ] Measure memory usage during edit

---

## Deployment Considerations

### Prerequisites
- Node.js v14+
- npm v6+

### Environment Variables
```env
REACT_APP_API_URL=http://localhost:3000
REACT_APP_PORT=5173
```

### Build Steps
```bash
npm run build
# Output: dist/

# Deploy dist/ to:
# - Static hosting (Netlify, Vercel)
# - Web server (Nginx, Apache)
# - CDN (CloudFlare, AWS S3)
```

### Backend Deployment
```bash
# Replace JSON-Server with real API
# Update API_URL in src/services/api.js
# Example:
# REACT_APP_API_URL=https://api.pss-sales.com
```

---

## Conclusion

The Agency Portal is a well-architected, secure component that successfully implements multi-tenant data isolation while providing a clean, intuitive interface for Agency and Corporate users. The double-layer security (role-based + organization-specific filtering) ensures data integrity, and the modular design allows for easy feature additions and customizations.

**Key Strengths:**
- Secure data isolation ✅
- Clean, responsive UI ✅
- Comprehensive permission checking ✅
- Error handling & loading states ✅
- Easy to customize features ✅

**Areas for Enhancement:**
- Pagination for large datasets
- Advanced search & filtering
- Real-time updates
- Export functionality
- Audit logging

