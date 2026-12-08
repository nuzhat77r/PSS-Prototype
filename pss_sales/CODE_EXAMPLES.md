# Agency & Corporates Module - Code Examples & Scenarios
## Practical Implementation Guide

**Updated:** 2026-09-22 — added a "Cart Checkout Flow" section covering the new shopping-cart subsystem, with snippets pulled directly from `src/CartPage.jsx` and `src/utils/cartHelpers.js`. All earlier RBAC sections are unchanged.

---

## 📋 Table of Contents
1. [Agency Account Lifecycle](#agency-account-lifecycle)
2. [Feature-Based Access Examples](#feature-based-access-examples)
3. [Booking Creation Flow](#booking-creation-flow)
4. [Data Access & Filtering](#data-access--filtering)
5. [Permission Checking Patterns](#permission-checking-patterns)
6. [Common Scenarios](#common-scenarios)
7. [Cart Checkout Flow (Added 2026-09-22)](#cart-checkout-flow-added-2026-09-22)

---

## Agency Account Lifecycle

### Scenario 1: Admin Creates a New Agency

#### Step 1: Admin on AdminDashboard.jsx

```jsx
// User clicks "Create New Agency" button
const handleAddNew = () => {
  const defaultFeatures = [
    FEATURES.CREATE_BOOKING,
    FEATURES.VIEW_BOOKINGS,
    FEATURES.MANAGE_BOOKINGS,
    FEATURES.CREATE_CUSTOMER,
    FEATURES.VIEW_CUSTOMERS,
    FEATURES.VIEW_REPORTS,
  ];
  
  setFormData({
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    country: '',
    iataCode: '',
    contactPerson: '',
    username: 'new_agency_1',    // Auto-generated or manual
    password: 'secure_pass_123',  // Server should hash this
    status: 'ACTIVE',
    features: defaultFeatures,    // Can customize
  });
  
  setShowForm(true);
};
```

#### Step 2: Admin Customizes Features

```jsx
// Admin can toggle features
const handleFeatureToggle = (feature) => {
  setFormData(prev => ({
    ...prev,
    features: prev.features.includes(feature)
      ? prev.features.filter(f => f !== feature)
      : [...prev.features, feature]
  }));
};

// UI shows:
// ☑ Create Booking
// ☑ View Bookings  
// ☑ Manage Bookings
// ☑ Create Customer
// ☑ View Customers
// ☑ View Reports
// ☐ Create Group PNR      (unchecked - agencies can't create group bookings)
// ☐ Manage Cashbox        (unchecked - no financial access)
// ☐ CRM Tracking          (unchecked - no CRM access)
```

#### Step 3: Submit to API

```jsx
const handleSubmit = async (e) => {
  e.preventDefault();
  
  try {
    // Create agency with features
    const newAgency = await createAgency({
      name: formData.name,
      email: formData.email,
      phone: formData.phone,
      address: formData.address,
      city: formData.city,
      country: formData.country,
      iataCode: formData.iataCode,
      contactPerson: formData.contactPerson,
      username: formData.username,
      password: formData.password,        // TODO: Hash this server-side
      status: formData.status,
      features: formData.features,        // ← Features saved here
      createdAt: new Date().toISOString(),
    });
    
    console.log('Agency created:', newAgency);
    // Result in db.json:
    // {
    //   "id": "agency_xxxxx",
    //   "name": "New Agency",
    //   "email": "...",
    //   ...
    //   "features": [
    //     "CREATE_BOOKING",
    //     "VIEW_BOOKINGS",
    //     "MANAGE_BOOKINGS",
    //     "CREATE_CUSTOMER",
    //     "VIEW_CUSTOMERS",
    //     "VIEW_REPORTS"
    //   ]
    // }
    
  } catch (err) {
    console.error('Error creating agency:', err);
  }
};
```

#### Step 4: Agency User Logs In

```jsx
// File: Login.jsx
// Agency user enters: agency_username / secure_pass_123

const handleLogin = async (e) => {
  e.preventDefault();
  
  try {
    // In api.js - loginUser()
    const user = await loginUser('agency_username', 'secure_pass_123');
    
    // Result: user object loaded from agency record
    // {
    //   "id": "agency_xxxxx",
    //   "username": "agency_username",
    //   "name": "New Agency",
    //   "email": "...",
    //   "role": "AGENCY",
    //   "agencyId": "agency_xxxxx",
    //   "features": [
    //     "CREATE_BOOKING",
    //     "VIEW_BOOKINGS",
    //     "MANAGE_BOOKINGS",
    //     "CREATE_CUSTOMER",
    //     "VIEW_CUSTOMERS",
    //     "VIEW_REPORTS"
    //   ]
    // }
    
    login(user);  // Store in context
    navigate('/');
    
  } catch (err) {
    setError('Invalid credentials');
  }
};
```

---

## Feature-Based Access Examples

### Example 1: CREATE_BOOKING Feature

#### Where It's Checked

```jsx
// File: Dashboard.jsx
import { hasFeatureAccess, FEATURES } from './utils/auth';

const Dashboard = () => {
  const { user } = useAuth();
  
  return (
    <div>
      {/* Check if user can create bookings */}
      {hasFeatureAccess(user, FEATURES.CREATE_BOOKING) && (
        <button onClick={onNewPnr} className="btn-primary">
          New PNR
        </button>
      )}
      
      {/* If agency doesn't have this feature: button is hidden */}
      {/* If admin/sales: always shown */}
    </div>
  );
};
```

#### Implementation Details

```javascript
// File: auth.js
export const hasFeatureAccess = (user, feature) => {
  if (!user) return false;
  
  // ADMIN and SALES always have all features
  if (user.role === ROLES.ADMIN || user.role === ROLES.SALES) {
    return true;  // ✅ Button shown
  }
  
  // AGENCY and CORPORATE check their features array
  if (user.role === ROLES.AGENCY || user.role === ROLES.CORPORATE) {
    const features = user.features || DEFAULT_AGENCY_FEATURES;
    
    // Check if CREATE_BOOKING is in their features array
    if (features.includes(feature)) {
      return true;  // ✅ Button shown
    } else {
      return false; // ❌ Button hidden
    }
  }
  
  return false;
};
```

#### Multi-Feature Checking

```javascript
// Check if user has ALL required features
export const hasAllFeaturesAccess = (user, features) => {
  return features.every(feature => hasFeatureAccess(user, feature));
};

// Check if user has ANY of the required features
export const hasAnyFeatureAccess = (user, features) => {
  return features.some(feature => hasFeatureAccess(user, feature));
};

// Usage:
if (hasAllFeaturesAccess(user, [
  FEATURES.CREATE_BOOKING,
  FEATURES.VIEW_CUSTOMERS,
])) {
  // Both features required to proceed
}

if (hasAnyFeatureAccess(user, [
  FEATURES.MANAGE_CASHBOX,
  FEATURES.QUICK_SALE_TERMINAL,
])) {
  // Show menu if user has either feature
}
```

### Example 2: GROUP PNR Feature Control

#### Show/Hide Group PNR Option

```jsx
// File: OneWayPassengerDetails.jsx
import { canCreateGroupPnr } from './utils/auth';

const OneWayPassengerDetails = () => {
  const { user } = useAuth();
  const [isGroupPnr, setIsGroupPnr] = useState(false);
  
  return (
    <div>
      {/* Group PNR Checkbox */}
      <div className="form-group">
        <label>
          <input
            type="checkbox"
            checked={isGroupPnr}
            onChange={(e) => setIsGroupPnr(e.target.checked)}
            disabled={!canCreateGroupPnr(user)}  // ← Disable if not allowed
          />
          Group PNR
        </label>
        
        {/* Show warning if disabled */}
        {!canCreateGroupPnr(user) && (
          <div className="warning">
            <Lock size={16} />
            Not available for your account
          </div>
        )}
      </div>
    </div>
  );
};
```

#### Check Function Implementation

```javascript
// File: auth.js
export const canCreateGroupPnr = (user) => {
  if (!user) return false;
  
  // ADMIN and SALES can always create group PNRs
  if (user.role === ROLES.ADMIN || user.role === ROLES.SALES) {
    return true;
  }
  
  // AGENCY and CORPORATE only if they have the feature
  if (user.role === ROLES.AGENCY || user.role === ROLES.CORPORATE) {
    return hasFeatureAccess(user, FEATURES.CREATE_GROUP_PNR);
  }
  
  return false;
};
```

#### Result

```
ADMIN/SALES:           ✅ Checkbox enabled
AGENCY (with feature): ✅ Checkbox enabled
AGENCY (no feature):   ❌ Checkbox disabled + warning message
```

### Example 3: MANAGE_CASHBOX Feature

```jsx
// File: Dashboard.jsx
import { hasFeatureAccess, FEATURES } from './utils/auth';

const Dashboard = () => {
  const { user } = useAuth();
  
  return (
    <div className="quick-actions">
      {/* Cashbox Button - Only if allowed */}
      {hasFeatureAccess(user, FEATURES.MANAGE_CASHBOX) && (
        <button onClick={onCashboxClick} className="action-button">
          Cashbox Management
        </button>
      )}
    </div>
  );
};

// For agencies:
// Admin/Sales: ✅ Button visible
// Agency:      ❌ Button hidden (not in their features)
```

---

## Booking Creation Flow

### Complete Booking Flow with Feature Checks

#### Step 1: Agency Initiates New Booking

```jsx
// File: Dashboard.jsx
const handleNewPnr = () => {
  // Check feature access before proceeding
  if (!hasFeatureAccess(user, FEATURES.CREATE_BOOKING)) {
    setError('You do not have permission to create bookings');
    return;
  }
  
  // If allowed, navigate to booking flow
  navigate('/');  // Goes to OneWayFlightSearch
};
```

#### Step 2: Flight Search & Selection

```jsx
// File: OneWayFlightSearch.jsx
// Agency searches for flights (same as any user)
// Returns matching flights from flight API

const handleSearch = (data) => {
  // Pass to OneWayFlightSelection
  setCurrentPage('selection');
};
```

#### Step 3: Customer Details

```jsx
// File: OneWayCustomerDetails.jsx
import { hasFeatureAccess, FEATURES } from './utils/auth';

const OneWayCustomerDetails = () => {
  const { user } = useAuth();
  
  return (
    <div>
      <h2>Customer Information</h2>
      
      {/* Option 1: Existing Customer */}
      {hasFeatureAccess(user, FEATURES.VIEW_CUSTOMERS) && (
        <div>
          <label>Existing Customer:</label>
          {/* Show list of customer's own customers */}
          <select>
            // filtered by agencyId = user.agencyId
          </select>
        </div>
      )}
      
      {/* Option 2: Create New Customer */}
      {hasFeatureAccess(user, FEATURES.CREATE_CUSTOMER) && (
        <div>
          <button onClick={handleCreateCustomer}>
            Create New Customer
          </button>
        </div>
      )}
      
      {/* Option 3: Manual Entry (always allowed) */}
      <div>
        <input type="text" placeholder="First Name" />
        <input type="text" placeholder="Last Name" />
        <input type="email" placeholder="Email" />
      </div>
    </div>
  );
};
```

#### Step 4: Passenger Details

```jsx
// File: OneWayPassengerDetails.jsx
import { canCreateGroupPnr } from './utils/auth';

const OneWayPassengerDetails = () => {
  const { user } = useAuth();
  const [isGroupPnr, setIsGroupPnr] = useState(false);
  
  return (
    <div>
      <h2>Passenger Information</h2>
      
      {/* Add individual passengers */}
      <div>
        <input type="text" placeholder="First Name" />
        <input type="text" placeholder="Last Name" />
        <button onClick={handleAddPassenger}>Add Passenger</button>
      </div>
      
      {/* Group PNR Option */}
      <div>
        <label>
          <input
            type="checkbox"
            checked={isGroupPnr}
            onChange={(e) => setIsGroupPnr(e.target.checked)}
            disabled={!canCreateGroupPnr(user)}
          />
          Create as Group PNR
        </label>
        
        {!canCreateGroupPnr(user) && (
          <p className="text-gray-500 text-sm">
            Group bookings not available for your account
          </p>
        )}
      </div>
    </div>
  );
};
```

#### Step 5: Booking Submission with Ownership Tagging

```jsx
// File: BookingManagement.jsx
import { createPnrWithOwnership } from './services/api';

const handleSubmitBooking = async (bookingData) => {
  try {
    // Create PNR with agency/corporate ownership
    const createdPnr = await createPnrWithOwnership(bookingData, user);
    
    // Result in database:
    // {
    //   "id": "pnr_12345",
    //   "pnr": "ABCDEF",
    //   "passengers": [...],
    //   "flight": {...},
    //   "status": "PENDING",
    //   "createdBy": user.id,
    //   "agencyId": "agency_xxxxx",    ← ✅ Tagged with agency
    //   "corporateId": null,
    //   "createdAt": "2026-03-03T..."
    // }
    
    setGeneratedPNR(createdPnr);
    showSuccessMessage('Booking created successfully!');
    
  } catch (err) {
    showErrorMessage('Failed to create booking: ' + err.message);
  }
};
```

#### Implementation: createPnrWithOwnership()

```javascript
// File: api.js
export const createPnrWithOwnership = async (pnrData, user) => {
  try {
    // Enrich booking data with ownership information
    const enrichedData = {
      ...pnrData,
      agencyId: user?.agencyId || null,        // ← Ownership tagging
      corporateId: user?.corporateId || null,  // ← Ownership tagging
      createdBy: user?.id,
      createdAt: new Date().toISOString(),
    };
    
    // Create PNR in database
    const response = await fetch(`${API_URL}/pnrs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(enrichedData),
    });
    
    if (!response.ok) throw new Error('Failed to create PNR');
    
    return await response.json();
    
  } catch (error) {
    console.error('Error creating PNR with ownership:', error);
    throw error;
  }
};
```

---

## Data Access & Filtering

### Agency Can Only See Their Own Data

#### PNR Filtering

```javascript
// File: auth.js
export const filterPnrsByAccess = (pnrs, user) => {
  if (!user) return [];
  
  // ADMIN and SALES can see all PNRs
  if (hasPermission(user, PERMISSIONS.VIEW_ALL_PNRS)) {
    return pnrs;  // Return all 100+ PNRs
  }
  
  // AGENCY and CORPORATE can only see their own PNRs
  if (hasPermission(user, PERMISSIONS.VIEW_OWN_PNRS)) {
    return pnrs.filter(pnr => 
      // Match if PNR belongs to this agency OR this corporate
      pnr.agencyId === user.agencyId || 
      pnr.corporateId === user.corporateId
    );
  }
  
  return [];  // No access
};
```

#### Usage Example

```jsx
// File: BookingManagement.jsx or SearchPage.jsx
const { user } = useAuth();
const [pnrs, setPnrs] = useState([]);

useEffect(() => {
  const loadData = async () => {
    try {
      // Get ALL PNRs from API
      const allPnrs = await getPnrs();
      
      // Filter to only show what user can access
      const accessiblePnrs = filterPnrsByAccess(allPnrs, user);
      
      setPnrs(accessiblePnrs);
      
      // Result:
      // Admin:     100 PNRs (all agencies)
      // Sales:     100 PNRs (all agencies)
      // Agency 1:  8 PNRs (only from agency_001)
      // Agency 2:  3 PNRs (only from agency_002)
      // Corporate: 5 PNRs (only from corp_001)
      
    } catch (err) {
      console.error('Error loading PNRs:', err);
    }
  };
  
  loadData();
}, [user]);

return (
  <div>
    <h2>My Bookings ({pnrs.length})</h2>
    {pnrs.map(pnr => (
      <PnrRow key={pnr.id} pnr={pnr} />
    ))}
  </div>
);
```

#### Customer Filtering

```javascript
// File: auth.js
export const filterCustomersByAccess = (customers, user) => {
  if (!user) return [];
  
  // ADMIN and SALES can see all customers
  if (hasPermission(user, PERMISSIONS.VIEW_ALL_CUSTOMERS)) {
    return customers;
  }
  
  // AGENCY and CORPORATE can only see their own customers
  if (hasPermission(user, PERMISSIONS.VIEW_OWN_CUSTOMERS)) {
    return customers.filter(customer => 
      customer.agencyId === user.agencyId || 
      customer.corporateId === user.corporateId
    );
  }
  
  return [];
};
```

### Can Manage Check

```javascript
// File: auth.js
export const canManagePnr = (user, pnr) => {
  if (!user || !pnr) return false;
  
  // ADMIN can manage any PNR
  if (user.role === ROLES.ADMIN) return true;
  
  // SALES can manage any PNR
  if (user.role === ROLES.SALES) return true;
  
  // AGENCY/CORPORATE can only manage their own PNRs
  if (user.role === ROLES.AGENCY || user.role === ROLES.CORPORATE) {
    // Must be their PNR AND they must have the feature
    const isOwnPnr = 
      pnr.agencyId === user.agencyId || 
      pnr.corporateId === user.corporateId;
    
    return isOwnPnr && hasFeatureAccess(user, FEATURES.MANAGE_BOOKINGS);
  }
  
  return false;
};
```

#### Usage

```jsx
// File: BookingManagement.jsx
const handleUpdateBooking = async (pnrData) => {
  // Check if user can modify this PNR
  if (!canManagePnr(user, pnrData)) {
    showError('You cannot modify this booking');
    return;
  }
  
  // Proceed with update
  const updated = await updatePnr(pnrData.id, pnrData);
};

// Result:
// ADMIN:     Can update ANY PNR
// SALES:     Can update ANY PNR
// Agency:    Can update only their own PNRs (if MANAGE_BOOKINGS feature)
// Corporate: Can update only their own PNRs (if MANAGE_BOOKINGS feature)
```

---

## Permission Checking Patterns

### Pattern 1: Simple Feature Check

```jsx
import { hasFeatureAccess, FEATURES } from './utils/auth';
import { useAuth } from './utils/AuthContext';

const MyComponent = () => {
  const { user } = useAuth();
  
  if (!hasFeatureAccess(user, FEATURES.CREATE_BOOKING)) {
    return <div>No access to create bookings</div>;
  }
  
  return <BookingForm />;
};
```

### Pattern 2: Multiple Features

```jsx
const MyComponent = () => {
  const { user } = useAuth();
  
  // Check if user has ALL these features
  const hasFullAccess = hasAllFeaturesAccess(user, [
    FEATURES.CREATE_BOOKING,
    FEATURES.MANAGE_BOOKINGS,
    FEATURES.VIEW_REPORTS,
  ]);
  
  // Check if user has ANY of these features
  const canManageMoney = hasAnyFeatureAccess(user, [
    FEATURES.MANAGE_CASHBOX,
    FEATURES.QUICK_SALE_TERMINAL,
  ]);
  
  return hasFullAccess ? <FullAccessUI /> : <RestrictedUI />;
};
```

### Pattern 3: Conditional Button/Link

```jsx
const MyComponent = () => {
  const { user } = useAuth();
  
  return (
    <div>
      {hasFeatureAccess(user, FEATURES.CREATE_BOOKING) && (
        <button onClick={handleCreateBooking}>
          New Booking
        </button>
      )}
      
      {!hasFeatureAccess(user, FEATURES.CREATE_BOOKING) && (
        <p className="text-gray-500">
          You don't have permission to create bookings
        </p>
      )}
    </div>
  );
};
```

### Pattern 4: With RestrictedFeature Component

```jsx
import { RestrictedFeature, AccessNotice } from './components/RestrictedFeature';
import { FEATURES } from './utils/auth';

const MyComponent = () => {
  const { user } = useAuth();
  
  return (
    <div>
      <AccessNotice user={user} />
      
      <RestrictedFeature
        feature={FEATURES.CREATE_BOOKING}
        message="You don't have permission to create bookings"
      >
        <BookingForm />
      </RestrictedFeature>
    </div>
  );
};
```

---

## Common Scenarios

### Scenario 1: Agency Creates Booking vs Admin Creates Booking

**Agency User:**
```
Login as: agency1 / agency123
↓
Redirected to: / (Sales Dashboard)
↓
Click "New PNR"
↓
Complete booking flow
↓
Booking created with agencyId = "agency_001"
↓
Later search: Only this agency sees the booking
```

**Admin User:**
```
Login as: admin / admin123
↓
Redirected to: /admin-dashboard
↓
Navigate back to Sales Dashboard
↓
Click "New PNR"
↓
Complete booking flow
↓
Booking created with agencyId = null, corporateId = null
↓
Later search: All users can see the booking
```

### Scenario 2: Modify Agency Features

**Before:**
```
Agency "Global Travel": 
  Features: CREATE_BOOKING, VIEW_BOOKINGS, MANAGE_BOOKINGS, ...
  User can: Create bookings, view their own PNRs
```

**Admin removes CREATE_BOOKING feature:**
```
1. Admin opens AdminDashboard
2. Edits "Global Travel" agency
3. Unchecks "CREATE_BOOKING" feature
4. Saves changes
5. Feature removed from db.json agencies array
```

**After:**
```
Agency user logs in again:
  Features loaded from updated record
  "New PNR" button now hidden
  User sees: "Not available for your account"
  Result: User cannot create bookings anymore
```

### Scenario 3: Agency Trying Unauthorized Action

```
Agency user without CREATE_GROUP_PNR feature:

1. User tries to check "Group PNR" checkbox
2. Checkbox is disabled (or ignored by system)
3. Booking submitted goes through normal flow
4. Backend should verify: 
   hasFeatureAccess(user, FEATURES.CREATE_GROUP_PNR)
5. If false: Reject booking or convert to individual passengers
6. Result: Prevented unauthorized operation
```

### Scenario 4: Data Access Control

```
Agency 1 user searches for PNRs:
  
  Database has:
  - 10 PNRs from Agency 1 (agencyId = "agency_001")
  - 8 PNRs from Agency 2 (agencyId = "agency_002")
  - 5 PNRs from Corporate 1 (corporateId = "corp_001")
  
  filterPnrsByAccess() called:
    Filters to only: pnrs where agencyId = "agency_001"
    Result: Agency 1 sees only 10 PNRs
  
  Result: Data isolation maintained! Agency 1 can't access Agency 2's data
```

### Scenario 5: Admin Bulk Creating Multiple Agencies

```
Admin creates three agencies, each with different features:

Agency 1 - "Budget Operator":
  Features: CREATE_BOOKING, VIEW_BOOKINGS
  (Limited feature set)

Agency 2 - "Standard Partner":
  Features: CREATE_BOOKING, VIEW_BOOKINGS, MANAGE_BOOKINGS, 
            CREATE_CUSTOMER, VIEW_CUSTOMERS
  (Standard set)

Agency 3 - "Premium Partner":
  Features: All except MANAGE_CASHBOX, QUICK_SALE_TERMINAL
  (Premium set)

Result: Each agency has different capabilities based on their tier!
```

---

## Cart Checkout Flow (Added 2026-09-22)

The shopping-cart-driven checkout rebuild adds a global `CartContext`, a `CartPage.jsx` with `GlobalCartView`/`PnrCartView`, and a shared pure computation layer in `src/utils/cartHelpers.js`. The snippets below are copied verbatim from the real source files so they stay accurate as documentation.

### Example 1: CartContext — global, localStorage-persisted cart state

```jsx
// File: src/contexts/CartContext.jsx
export const CartProvider = ({ children }) => {
    const [cartItems, setCartItems] = useState(() => {
        try {
            const saved = localStorage.getItem('pss_cart');
            return saved ? JSON.parse(saved) : [];
        } catch (err) {
            console.error('Failed to parse saved cart:', err);
            return [];
        }
    });
    const [activePnrCode, setActivePnrCode] = useState(null);
    // The Booking ID a checkout will actually use, assigned as soon as the cart has anything in
    // it (not just at the moment of payment) so it can be shown up front — persisted so it
    // survives a reload, and cleared once the cart empties (checkout completed, or everything
    // removed) so the next shopping session gets a fresh one.
    const [pendingBookingId, setPendingBookingId] = useState(() => {
        try { return localStorage.getItem('pss_cart_booking_id') || null; } catch { return null; }
    });

    useEffect(() => {
        if (cartItems.length > 0 && !pendingBookingId) {
            setPendingBookingId(generateBookingId());
        } else if (cartItems.length === 0 && pendingBookingId) {
            setPendingBookingId(null);
        }
    }, [cartItems.length, pendingBookingId]);

    // Called after a PARTIAL checkout (some cart items paid and removed, others left behind) —
    // the pending Booking ID just got "spent" as that batch's Order ID, so whatever's left in
    // the cart needs a genuinely new one rather than reusing an ID that now belongs to a
    // completed order.
    const refreshPendingBookingId = useCallback(() => {
        setPendingBookingId(generateBookingId());
    }, []);
    // ...addToCart / removeFromCart / clearCartForPnr omitted for brevity — see the file.
};
```

### Example 2: Shared pure checkout functions (`cartHelpers.js`)

```javascript
// File: src/utils/cartHelpers.js

// The shared "ticket" half of a cart checkout: issues/reissues the ORIGINAL PNR's own fare
// (FARE/REROUTE items) and spawns a brand-new sibling PNR for every ADD_FLIGHT item — never
// merging an added flight's segment/passengers into the original PNR. Pure: returns the patch
// and new-PNR objects for the caller to persist (`updatePnr`/`createPnr`), no API calls here.
export const computeTicketAndAddFlightCheckout = ({ pnrData, currentSegments, cartItems, paymentForm, bookingId }) => {
    const fareItem = cartItems.find((i) => i.kind === 'FARE');
    const rerouteItem = cartItems.find((i) => i.kind === 'REROUTE');
    const ticketItem = fareItem || rerouteItem;
    const addFlightItems = cartItems.filter((i) => i.kind === 'ADD_FLIGHT');
    const childPnrs = addFlightItems.map((item) => buildAddFlightChildPnr({ originalPnrData: pnrData, item, bookingId }));

    if (!ticketItem) {
        return { hasTicketWork: false, ticketPatch: null, childPnrs, ticketNumber: null, ticketTotal: 0 };
    }
    // ...ticket/eticket/coupon construction omitted for brevity — see the file.
};

// "Add Flight" from the cart is an independent shopping-cart purchase — it becomes its OWN new
// PNR (not a segment bolted onto the original), carrying only the passengers chosen for it
// (existing PNR passengers copied in, or brand-new ones), sharing the checkout's Booking ID and
// pointing back at the original via `parentPnr` (same shape Split-PNR's child records use).
export const buildAddFlightChildPnr = ({ originalPnrData, item, bookingId }) => {
    // ...builds childPassengers/segment/fareBreakdown/coupons...
    return {
        pnr: generatePnrCode(),
        parentPnr: originalPnrData?.pnr || null,
        bookingId,
        status: 'TICKETED',
        // ...segments, fareBreakdown, passengers, eticket, bookingHistory...
    };
};
```

### Example 3: Calling the shared functions from `CartPage.jsx`'s `GlobalCartView`

This is the actual checkout call site — note that `groupItems` is the caller-chosen **subset** of `cartItems` (from `selectedItemIds`), not the whole cart, which is what makes partial/selective checkout possible:

```jsx
// File: src/CartPage.jsx (GlobalCartView's handleCheckout)
for (const code of selectedGroupCodes) {
    const groupPnrData = pnrDataByCode[code];
    const groupItems = groups[code].filter((i) => selectedItemIds.has(i.id));
    if (!groupPnrData) { skippedCodes.push(`${code} (still loading)`); continue; }
    if (!canManagePnr(user, groupPnrData)) { skippedCodes.push(`${code} (no permission)`); continue; }

    const { ticketPatch, childPnrs } = computeTicketAndAddFlightCheckout({
        pnrData: groupPnrData, currentSegments: normalizeSegments(groupPnrData), cartItems: groupItems, paymentForm, bookingId,
    });
    const { patch: ancillarySsrRefundPatch } = computeAncillarySsrRefundPatch({
        pnrData: groupPnrData, cartItems: groupItems, paymentForm, bookingId,
    });
    const bookingHistory = [
        ...(groupPnrData.bookingHistory || []),
        {
            type: 'CART_CHECKOUT_COMPLETED', action: 'Cart Checkout (combined payment)',
            description: `Order ${bookingId}: settled from the global cart alongside ${selectedGroupCodes.length - 1} other PNR(s).`,
            timestamp: new Date().toISOString(), performedBy: user?.name || 'System', role: user?.role || 'SYSTEM',
            details: { 'Order ID': bookingId, 'Payment Method': paymentForm.method },
        },
    ];
    await updatePnr(groupPnrData.id, { ...groupPnrData, ...(ticketPatch || {}), ...ancillarySsrRefundPatch, bookingId, bookingHistory });
    await Promise.all(childPnrs.map((child) => createPnr(child)));
    // ...accumulate processedCodes / allChildPnrs / processedItemIds...
}

// After the loop: anything left unselected/unpaid must not keep the ID that just
// became a completed Order ID.
if (cartItems.some((i) => !processedItemIds.includes(i.id))) {
    refreshPendingBookingId();
}
```

Note that `BookingManagement.jsx`'s own checkout path (used for flows not routed through the cart, such as Split-PNR) calls this same `computeTicketAndAddFlightCheckout`/`computeAncillarySsrRefundPatch` pair — the checkout math itself has exactly one implementation, even though each caller's API-call sequencing/orchestration is separate.

### Example 4: Reconstructing a completed order by Booking/Order ID

```javascript
// File: src/utils/cartHelpers.js
// Every distinct Booking ID stamped anywhere on this PNR — the PNR's own top-level `bookingId`
// only reflects its most recent checkout, so earlier ones only survive on the items they
// created (ancillaries/EMDs/SSRs) or on the eticket/refund records.
export const getPnrBookingIds = (pnr) => {
    const ids = new Set();
    const add = (value) => { if (value) ids.add(String(value).toUpperCase()); };
    (pnr?.ancillaries || []).forEach((a) => add(a?.bookingId));
    (pnr?.emdRecords || []).forEach((e) => add(e?.bookingId));
    (pnr?.ssrs || []).forEach((s) => add(s?.bookingId));
    add(pnr?.eticket?.bookingId);
    add(pnr?.refund?.bookingId);
    add(pnr?.bookingId);
    return Array.from(ids).reverse();
};
```

`src/SearchPage.jsx` uses this same lookup so its search-type dropdown (now defaulting to `'bookingId'`, with a separate `'orderId'` option) can find a PNR by any Booking ID/Order ID it has ever carried, not just its current one.

---

## Summary Checklist

### Feature Access Pattern
- [x] Check role first (ADMIN/SALES/AGENCY/CORPORATE)
- [x] Load features from agency/corporate record on login
- [x] Check feature in UI components before rendering
- [x] Use hasFeatureAccess() function
- [x] Validate on backend before accepting data

### Data Filtering Pattern
- [x] Filter PNRs by agencyId/corporateId
- [x] Filter Customers by agencyId/corporateId
- [x] Admin/Sales see all, Agency/Corporate see only own
- [x] Use filterPnrsByAccess() and filterCustomersByAccess()

### Booking Creation Pattern
- [x] Check CREATE_BOOKING feature
- [x] Tag PNR with agencyId/corporateId
- [x] Save features in agency/corporate record
- [x] Load features on user login
- [x] Review booking only shows to authorized users

### Permission Checking Pattern
- [x] Use hasFeatureAccess() for features
- [x] Use hasPermission() for permissions
- [x] Combine checks with OR for flexibility
- [x] Show restricted feature messages
- [x] Disable UI elements for unauthorized users

### Cart Checkout Pattern (Added 2026-09-22)
- [x] Keep cart state in `CartContext`, not on any single PNR
- [x] Mint `pendingBookingId` as soon as the cart has an item; show it as "Booking ID"
- [x] Pass an explicit `cartItems` subset (via `selectedItemIds`) into `computeTicketAndAddFlightCheckout`/`computeAncillarySsrRefundPatch` to support partial checkout
- [x] Persist the returned patch/new-PNR objects via `updatePnr`/`createPnr` — the compute functions themselves make no API calls
- [x] Spawn a new sibling PNR (`parentPnr` set) for every `ADD_FLIGHT` item instead of merging into the original PNR
- [x] Call `refreshPendingBookingId()` whenever items remain in the cart after checkout, so the same ID isn't reused as both a completed Order ID and a still-pending Booking ID
