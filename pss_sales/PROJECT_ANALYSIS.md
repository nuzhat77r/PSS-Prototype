# PSS Sales Portal - Complete Project Analysis
## Agencies & Corporates Module Deep Dive

**Analysis Date:** March 3, 2026  
**Project:** PSS Sales Portal with RBAC System  
**Focus:** Agency & Corporate Booking Management

---

## 📋 Executive Summary

The PSS Sales Portal is a **multi-role booking management system** with comprehensive Role-Based Access Control (RBAC). The system enables Agencies and Corporates to create and manage bookings based on permissions assigned during account creation.

### ✅ Current Implementation Status
- ✅ Complete RBAC system with 4 roles
- ✅ Feature-based permission control
- ✅ Agency/Corporate booking management
- ✅ Permission inheritance system
- ✅ Database persistence (JSON Server)
- ✅ Authentication & authorization layer
- ✅ Shopping-cart-driven checkout spanning multiple bookings (see [Shopping Cart & Checkout System](#-shopping-cart--checkout-system-added-2026-09-22))

---

## 🏗 System Architecture

### Core Components

```
┌─────────────────────────────────────────────────────────────┐
│                    PSS Sales Portal                          │
└─────────────────────────────────────────────────────────────┘
                           │
        ┌──────────────────┼──────────────────┐
        ▼                  ▼                  ▼
   ┌─────────┐      ┌──────────┐      ┌────────────┐
   │  ADMIN  │      │  SALES   │      │  AGENCY /  │
   │         │      │   STAFF  │      │ CORPORATE  │
   └─────────┘      └──────────┘      └────────────┘
        │                 │                  │
        ├─────────────────┼──────────────────┤
        │                 │                  │
        ▼                 ▼                  ▼
   ┌──────────┐    ┌─────────────┐    ┌──────────────┐
   │ Admin    │    │    Sales    │    │ Sales Module │
   │Dashboard │    │  Dashboard  │    │ With Custom  │
   │          │    │ (Full Suite)│    │ Feature Set  │
   └──────────┘    └─────────────┘    └──────────────┘
```

### Database Schema

#### Users Table
```json
{
  "id": "unique_user_id",
  "username": "unique_login",
  "password": "password_hash",
  "name": "Full Name",
  "email": "email@example.com",
  "role": "ADMIN|SALES|AGENCY|CORPORATE",
  "agencyId": "agency_xxx" (if AGENCY role),
  "corporateId": "corp_xxx" (if CORPORATE role),
  "createdAt": "ISO_DATE"
}
```

#### Agencies Table
```json
{
  "id": "agency_xxx",
  "name": "Agency Name",
  "email": "contact@agency.com",
  "phone": "+880XXXXXXXXXX",
  "address": "Full Address",
  "city": "City",
  "country": "Country",
  "iataCode": "ABC123",
  "contactPerson": "Name",
  "username": "agency_login",
  "password": "password",
  "status": "ACTIVE|INACTIVE|SUSPENDED",
  "features": ["CREATE_BOOKING", "VIEW_BOOKINGS", ...],
  "createdAt": "ISO_DATE"
}
```

**Note:** Agencies/Corporates can have direct login credentials (username/password) OR access via linked user accounts.

---

## 🔐 Role & Permission System

### 1. ADMIN Role
**Full System Access**

| Capability | Status |
|-----------|--------|
| Create/Manage Agencies | ✅ |
| Create/Manage Corporates | ✅ |
| Create/Manage Users | ✅ |
| Create PNRs | ✅ |
| View All PNRs | ✅ |
| Modify Any PNR | ✅ |
| Access All Customers | ✅ |
| Cashbox Management | ✅ |
| Reports & Analytics | ✅ |
| Access Level | Admin Dashboard |

### 2. SALES Role
**Full Sales Operations**

| Capability | Status |
|-----------|--------|
| Create PNRs | ✅ |
| View All PNRs | ✅ |
| Modify Any PNR | ✅ |
| Add Tickets | ✅ |
| Manage All Customers | ✅ |
| Cashbox Management | ✅ |
| CRM Tracking | ✅ |
| Quick Sale Terminal | ✅ |
| Reports | ✅ |
| Access Level | Sales Dashboard (Full) |

### 3. AGENCY Role
**Limited to Own Bookings**

#### Default Features (Customizable):
```javascript
[
  'CREATE_BOOKING',      // ✅ Can create new bookings
  'VIEW_BOOKINGS',       // ✅ Can view own bookings
  'MANAGE_BOOKINGS',     // ✅ Can modify own bookings
  'CREATE_CUSTOMER',     // ✅ Can create customer records
  'VIEW_CUSTOMERS',      // ✅ Can view customer list
  'VIEW_REPORTS',        // ✅ Can view reports
]
```

#### Restricted Features:
```javascript
[
  'CREATE_GROUP_PNR',     // ❌ Cannot create group bookings
  'ADD_TICKET',           // ❌ Cannot add tickets
  'MANAGE_CASHBOX',       // ❌ No financial access
  'CRM_TRACKING',         // ❌ No CRM access
  'QUICK_SALE_TERMINAL',  // ❌ No terminal access
  'GLOBAL_SEARCH',        // ❌ Can only see own bookings
]
```

#### Data Access:
- Can only view/modify their own PNRs
- Can only view their own customers
- Cannot access other agencies' data
- All bookings automatically tagged with agencyId

### 4. CORPORATE Role
**Same as AGENCY with slight variations**

#### Default Features:
```javascript
[
  'CREATE_BOOKING',      // ✅
  'VIEW_BOOKINGS',       // ✅
  'MANAGE_BOOKINGS',     // ✅
  'VIEW_CUSTOMERS',      // ✅ (view only)
  'VIEW_REPORTS',        // ✅
]
```

#### Key Difference:
- VIEW_CUSTOMERS: View only, no CREATE_CUSTOMER by default
- Corporates typically manage employee travel (restricted)

---

## 📊 Feature-Based Access Control (FBAC)

### Available Features (13 Total)

#### Booking Operations
| Feature | Description | Default For Agency | Customizable |
|---------|------------|-------------------|--------------|
| CREATE_BOOKING | Create new flight bookings | ✅ | ✅ |
| VIEW_BOOKINGS | View booking list and details | ✅ | ✅ |
| MANAGE_BOOKINGS | Modify existing bookings | ✅ | ✅ |
| ADD_TICKET | Add tickets to PNRs | ❌ | ✅ |
| CREATE_GROUP_PNR | Create group bookings | ❌ | ✅ |

#### Customer Management
| Feature | Description | Default For Agency | Customizable |
|---------|------------|-------------------|--------------|
| CREATE_CUSTOMER | Create customer records | ✅ | ✅ |
| VIEW_CUSTOMERS | View customer list | ✅ | ✅ |
| MANAGE_CUSTOMERS | Edit customer details | ❌ | ✅ |

#### Advanced Features
| Feature | Description | Default For Agency | Customizable |
|---------|------------|-------------------|--------------|
| CRM_TRACKING | Access CRM features | ❌ | ✅ |
| VIEW_REPORTS | Generate/view reports | ✅ | ✅ |
| MANAGE_CASHBOX | Manage payments | ❌ | ✅ |
| QUICK_SALE_TERMINAL | Command line booking | ❌ | ✅ |
| GLOBAL_SEARCH | Search all bookings | ❌ | ✅ |

### How Features Are Applied

#### Step 1: Account Creation
When Admin creates a new Agency:
```
Admin Dashboard → Create New Agency
  ↓
Select Features to Grant
  ↓
Agency record created with features array
  ↓
User account created and linked to agency
```

#### Step 2: User Login
When Agency user logs in:
```
Login.jsx (Username/Password)
  ↓
loginUser() in api.js
  ↓
Check users table → Check agencies table → Check corporates table
  ↓
Load features from agency/corporate record
  ↓
Features stored in user context
```

#### Step 3: Feature Validation
During operation:
```
Component calls hasFeatureAccess(user, FEATURES.CREATE_BOOKING)
  ↓
Check user.role (AGENCY/CORPORATE)
  ↓
Check if feature in user.features array
  ↓
Show/Hide UI component or allow/block action
```

---

## 🔑 Authentication Flow

### Login Process
```
User enters credentials
    ↓
loginUser(username, password)
    ↓
┌─────────────────────────────────┐
│ Check sources (in order):       │
├─────────────────────────────────┤
│ 1. Users table                  │
│ 2. Agencies table               │
│ 3. Corporates table             │
└─────────────────────────────────┘
    ↓
Validate password
    ↓
Load agency/corporate features
    ↓
Create user object with features
    ↓
Store in localStorage
    ↓
Route to appropriate dashboard
    ↓
┌─────────────────────────────────┐
│ Route based on role:            │
├─────────────────────────────────┤
│ ADMIN → /admin-dashboard        │
│ SALES → / (Sales Dashboard)     │
│ AGENCY → /agency-portal (or /)  │
│ CORPORATE → /agency-portal (or /)
└─────────────────────────────────┘
```

---

## 🛠 Agency Booking Creation Flow

### Complete Workflow

#### Phase 1: Navigation & Data Loading
```
User clicks "New PNR"
    ↓
Check hasFeatureAccess(user, FEATURES.CREATE_BOOKING)
    ↓
If ✅ → Show OneWayFlightSearch
If ❌ → Show RestrictedFeature warning
```

#### Phase 2: Flight Search & Selection
```
OneWayFlightSearch.jsx
    ↓
Search available flights
    ↓
OneWayFlightSelection.jsx
    ↓
User selects flight(s)
```

#### Phase 3: Customer Details
```
OneWayCustomerDetails.jsx
    ↓
Agency user can:
  ✅ Select existing customer (if VIEW_CUSTOMERS)
  ✅ Create new customer (if CREATE_CUSTOMER)
  ✅ Enter customer manually
```

#### Phase 4: Passenger Information
```
OneWayPassengerDetails.jsx
    ↓
Enter passenger details
    ↓
Check canCreateGroupPnr(user)
    ↓
If ✅ → Show "Group PNR" option
If ❌ → Hide or disable "Group PNR" with message:
        "Not available for your account"
```

#### Phase 5: Booking Management & Submission
```
BookingManagement.jsx
    ↓
Review booking details
    ↓
createPnrWithOwnership(pnrData, user)
    ↓
PNR created with:
  - agencyId: user.agencyId
  - corporateId: user.corporateId
  - status: PENDING
  - createdBy: user.id
    ↓
PNR appears in agency's booking list
```

### Key Implementation Details

#### PNR Ownership Tagging
```javascript
// In api.js - createPnrWithOwnership()
const enrichedData = {
  ...pnrData,
  agencyId: user?.agencyId || null,        // Extracted from user
  corporateId: user?.corporateId || null,  // Extracted from user
};
```

This ensures **every booking created by an agency/corporate is tagged** with their ID.

#### Data Filtering
```javascript
// In auth.js - filterPnrsByAccess()
if (hasPermission(user, PERMISSIONS.VIEW_ALL_PNRS)) {
  return pnrs;  // Admin/Sales see all
}

if (hasPermission(user, PERMISSIONS.VIEW_OWN_PNRS)) {
  return pnrs.filter(pnr => 
    pnr.agencyId === user.agencyId || 
    pnr.corporateId === user.corporateId
  );
}
```

**Only their own bookings are visible** to agencies/corporates.

---

## 📁 Project File Structure

### Core Files
```
src/
├── App.jsx                          # Main router & SalesModule
├── Login.jsx                        # Login page
├── AdminDashboard.jsx               # Admin: Manage agencies/corporates
├── AgencyPortal.jsx                 # Agency/Corporate: Summary view
├── Dashboard.jsx                    # Sales Dashboard (all roles)
│
├── utils/
│   ├── auth.js                      # Role/permission/feature logic
│   └── AuthContext.jsx              # React context for auth state
│
├── services/
│   └── api.js                       # All API calls (json-server)
│
├── components/
│   ├── Header.jsx                   # Navigation header
│   ├── RestrictedFeature.jsx        # Permission check wrapper
│   ├── SearchForm.jsx               # Search component
│   └── ...other components
│
├── Booking Pages
│   ├── OneWayFlightSearch.jsx
│   ├── OneWayFlightSelection.jsx
│   ├── OneWayCustomerDetails.jsx
│   ├── OneWayPassengerDetails.jsx
│   ├── BookingManagement.jsx
│   ├── RoundTripFlightSelection.jsx
│   ├── MultiCityFlightSelection.jsx
│   ├── PnrWithoutTicket.jsx
│   └── CashboxManagement.jsx
│
└── Customer Pages
    ├── CustomerProfiles.jsx
    ├── CRMTracking.jsx
    └── customer/...
```

### Configuration Files
```
root/
├── db.json                          # Database (users, agencies, corporates, PNRs)
├── package.json                     # Dependencies
├── vite.config.js                   # Vite build config
├── tailwind.config.js               # Tailwind CSS
└── postcss.config.js                # PostCSS
```

### Documentation Files
```
root/
├── SYSTEM_SUMMARY.md                # Overview
├── RBAC_IMPLEMENTATION_GUIDE.md     # Detailed RBAC docs
├── AGENCY_BOOKING_ACCESS.md         # Feature-based access
├── QUICK_START_GUIDE.md             # Getting started
├── FEATURE_ACCESS_GUIDE.md          # Feature descriptions
└── RBAC_COMPONENT_EXAMPLES.md       # Code examples
```

---

## 📊 Current Database Data

### Test Accounts
| Username | Password | Role | Organization |
|----------|----------|------|--------------|
| admin | admin123 | ADMIN | System |
| sales1 | sales123 | SALES | System |
| agency1 | agency123 | AGENCY | Global Travel Agency |
| corporate1 | corp123 | CORPORATE | TechCorp Bangladesh |

### Existing Agencies
```
1. Global Travel Agency (agency_001)
   - Contact: Mr. Rahman
   - City: Dhaka
   - Status: ACTIVE
   - Features: [CREATE_BOOKING, VIEW_BOOKINGS, MANAGE_BOOKINGS, CREATE_CUSTOMER, VIEW_CUSTOMERS, VIEW_REPORTS]

2. Express Tours BD (agency_002)
   - Contact: Ms. Fatima
   - City: Chittagong
   - Status: ACTIVE
   - Features: [CREATE_BOOKING, VIEW_BOOKINGS, MANAGE_BOOKINGS, CREATE_CUSTOMER, VIEW_CUSTOMERS, VIEW_REPORTS]

3. Triplover (agency_1772095051728)
   - Contact: Nill
   - City: Dhaka
   - Status: ACTIVE
   - Features: [CREATE_BOOKING, VIEW_BOOKINGS, MANAGE_BOOKINGS, CREATE_CUSTOMER, VIEW_CUSTOMERS, VIEW_REPORTS]

4. Niaz Travels (agency_1772346311631)
   - Contact: Niaz
   - City: Dhaka
   - Status: ACTIVE
   - Features: [CREATE_BOOKING, VIEW_BOOKINGS, MANAGE_BOOKINGS, CREATE_CUSTOMER, VIEW_CUSTOMERS, VIEW_REPORTS]
```

### Existing Corporates
```
1. TechCorp Bangladesh (corp_001)
   - Contact: Mr. Hasan
   - City: Dhaka
   - Status: ACTIVE
   - Features: [CREATE_BOOKING, VIEW_BOOKINGS, MANAGE_BOOKINGS, VIEW_CUSTOMERS, VIEW_REPORTS]

2. Manufacturing Ltd (corp_002)
   - Contact: Mr. Ahmed
   - City: Gazipur
   - Status: ACTIVE
   - Features: [CREATE_BOOKING, VIEW_BOOKINGS, MANAGE_BOOKINGS, VIEW_CUSTOMERS, VIEW_REPORTS]
```

---

## ✅ Working Features

### ✅ Agency Booking Creation
- Agencies can create new bookings
- Bookings are automatically tagged with agency ID
- Only agency's bookings are visible to agency users
- Features properly restrict access

### ✅ Feature Assignment
- Admin can customize features per agency/corporate
- Features persist in database
- Features are loaded on login
- Components check features before rendering

### ✅ Role-Based Routing
- ADMIN → Admin Dashboard
- SALES → Sales Dashboard
- AGENCY → Sales Module (with feature restrictions)
- CORPORATE → Sales Module (with feature restrictions)

### ✅ Permission Enforcement
- PNR filtering works correctly
- Customer filtering works correctly
- Group PNR creation properly restricted
- Cashbox access properly restricted

### ✅ Authentication
- Login validates credentials
- Features loaded from agency/corporate
- Session persisted in localStorage
- Logout clears session

---

## 🔍 Key Implementation Details

### 1. Feature Access Check (auth.js)
```javascript
export const hasFeatureAccess = (user, feature) => {
  if (!user) return false;
  
  // Admin/Sales have all features
  if (user.role === ROLES.ADMIN || user.role === ROLES.SALES) 
    return true;
  
  // Agency/Corporate check their features array
  if (user.role === ROLES.AGENCY || user.role === ROLES.CORPORATE) {
    const features = user.features || DEFAULT_AGENCY_FEATURES;
    return features.includes(feature);
  }
  
  return false;
};
```

### 2. PNR Creation with Ownership (api.js)
```javascript
export const createPnrWithOwnership = async (pnrData, user) => {
  const enrichedData = {
    ...pnrData,
    agencyId: user?.agencyId || null,
    corporateId: user?.corporateId || null,
  };
  return await createPnr(enrichedData);
};
```

### 3. Login Feature Loading (api.js)
```javascript
// If AGENCY user
if (user.role === 'AGENCY' && user.agencyId && !user.features) {
  const agencyResponse = await fetch(`${API_URL}/agencies/${user.agencyId}`);
  if (agencyResponse.ok) {
    const agency = await agencyResponse.json();
    userWithoutPassword.features = agency.features || [];
  }
}

// If CORPORATE user
if (user.role === 'CORPORATE' && user.corporateId && !user.features) {
  const corpResponse = await fetch(`${API_URL}/corporates/${user.corporateId}`);
  if (corpResponse.ok) {
    const corporate = await corpResponse.json();
    userWithoutPassword.features = corporate.features || [];
  }
}
```

### 4. Component Feature Checking (Dashboard.jsx)
```javascript
{(hasPermission(user, PERMISSIONS.CREATE_PNR) || 
  hasFeatureAccess(user, FEATURES.CREATE_BOOKING)) && (
  <button onClick={onNewPnr} className="...">
    New PNR
  </button>
)}
```

Components check **both permission AND feature access** using OR logic.

---

## 🧪 Testing Scenarios

### Scenario 1: Agency Creating Booking
```
1. Login as agency1 / agency123
2. Dashboard shows stats for agency's bookings only
3. Click "New PNR"
4. Complete booking flow
5. Verify:
   - PNR created with agencyId
   - Only visible to this agency
   - Group PNR option disabled (no CREATE_GROUP_PNR feature)
```

### Scenario 2: Customizing Agency Features
```
1. Login as admin / admin123
2. Go to Admin Dashboard
3. Click Edit on agency
4. Uncheck "Create Customer" feature
5. Save changes
6. Agency user logs back in
7. "Create Customer" option now hidden
```

### Scenario 3: Corporate Employee Travel
```
1. Login as corporate1 / corp123
2. Can create bookings
3. Can view customers (view-only)
4. Cannot edit customers (no MANAGE_CUSTOMERS)
5. Cannot access cashbox (no MANAGE_CASHBOX)
```

### Scenario 4: Admin Full Control
```
1. Login as admin / admin123
2. Go to Admin Dashboard
3. View all agencies and corporates
4. Create new agency
5. Modify features
6. All features are enabled for admin
```

---

## 📈 System Flow Diagram

```
AGENCY USER LOGIN
    ↓
[Enter credentials]
    ↓
loginUser() validates
    ↓
Load features from agency record
    ↓
[User logged in with features]
    ↓
┌─────────────────────────────────┐
│ Dashboard/Agency Portal         │
├─────────────────────────────────┤
│ Display features user has       │
│ "New PNR" button (if CREATE_)   │
│ "Cashbox" button (if MANAGE_)   │
│ "CRM" button (if CRM_TRACKING)  │
└─────────────────────────────────┘
    ↓
USER CLICKS "NEW PNR"
    ↓
Check hasFeatureAccess(CREATE_BOOKING)
    ↓
┌─────────────────────────────────┐
│ If ✅ ALLOWED:                  │
│ → Flow to OneWayFlightSearch    │
│                                 │
│ If ❌ BLOCKED:                  │
│ → Show RestrictedFeature alert  │
└─────────────────────────────────┘
    ↓
[Booking flow continues...]
    ↓
[User submits booking]
    ↓
createPnrWithOwnership(pnrData, user)
    ↓
PNR saved with agencyId = user.agencyId
    ↓
[Booking confirmation]
```

---

## 🛒 Shopping Cart & Checkout System (Added 2026-09-22)

A shopping-cart-driven checkout flow now sits across the entire sales workflow, replacing the old single-PNR issue/reissue actions with one persistent cart that can hold work from **multiple bookings (PNRs) at once**.

### Core Pieces

| Piece | File | Role |
|-------|------|------|
| Cart state | `src/contexts/CartContext.jsx` | App-wide, localStorage-backed cart of pending items; not scoped to one PNR |
| Cart page | `src/CartPage.jsx` | Standalone page with two views: all-bookings (`GlobalCartView`) and single-booking (`PnrCartView`) |
| Cart logic | `src/utils/cartHelpers.js` | Shared pricing, checkout, and Booking ID/Order ID helpers used by both the Cart page and Booking Management |

### How It Works

- **Multi-PNR cart:** Each cart item (`FARE`, `ANCILLARY`, `SSR`, `REFUND`, `REROUTE`, `ADD_FLIGHT`, `ANCILLARY_REFUND`, `SSR_REMOVE`, `SPLIT`) is tagged with its own `pnrCode`, so items from several different bookings can sit in the cart together and be paid in one action.
- **Add Flight = new linked booking:** From a booking's cart, "Add Flight" opens a passenger picker (any subset of that booking's existing passengers, plus brand-new passengers who were never on it), then a flight search. On return it queues an `ADD_FLIGHT` cart item. At checkout this becomes its **own new PNR** (built by `buildAddFlightChildPnr` in `cartHelpers.js`), sharing the checkout's Booking ID and linked back to the original booking via `parentPnr` — it is never merged into the original itinerary.
- **Flights can be added or removed freely:** a booking's cart isn't limited to a locked one-for-one flight swap. Segments can be added (Add Flight) and independently removed (`handleRemoveSegment`) — an unticketed segment is simply dropped, a ticketed one queues a refund for its coupons.
- **Passenger-completeness gate:** `isPassengerComplete()` requires first name, last name, and date of birth. Checkout is blocked (with an inline list of who's incomplete) until every passenger who would actually be ticketed by the selected items has full details — incomplete cart items can still sit in the cart.
- **Booking ID → Order ID:** the same identifier (format `BK######`) is assigned the moment anything enters the cart (shown as "Booking ID"), and becomes the "Order ID" once payment completes. It can cover several linked bookings paid together in one action.
- **One-click combined payment:** "Complete Payment" settles every selected booking currently in the cart in a single action, even though each PNR (and any Add-Flight sibling PNR) is still saved individually behind the scenes.
- **Select-a-subset checkout (newest addition):** individual cart items now have checkboxes; only checked items are included in the payment. Unchecked items stay in the cart under a freshly issued new Booking ID once the current one "graduates" to an Order ID for the paid batch.
- **Search integration:** the global search dropdown now defaults to "Booking ID" (was "PNR Number") and adds an explicit "Order ID" option — both search the same underlying field, just labeled for the lifecycle stage the user is thinking in.

---

## 🎯 Summary of Agency Booking Control

| Aspect | Implementation | Status |
|--------|----------------|--------|
| **Permission Model** | Feature-based + Role-based | ✅ Complete |
| **Booking Creation** | Agency creates with own ID | ✅ Implemented |
| **Data Isolation** | Only see own bookings | ✅ Implemented |
| **Cart Checkout** | Multi-PNR cart, select-subset payment | ✅ Implemented |
| **Feature Control** | Customizable per agency | ✅ Implemented |
| **UI Restrictions** | Dynamic component rendering | ✅ Implemented |
| **Database Tagging** | agencyId/corporateId on PNRs | ✅ Implemented |
| **Feature Persistence** | Loaded on every login | ✅ Implemented |
| **Admin Override** | Full access for admins | ✅ Implemented |

---

## 📝 Conclusion

The PSS Sales Portal has a **fully functional RBAC system** that enables:

✅ **Agencies and Corporates** to create bookings based on assigned features  
✅ **Permission-based UI** that changes based on role and features  
✅ **Data isolation** ensuring agencies only see their own data  
✅ **Feature customization** allowing fine-grained control  
✅ **Admin management** of all agencies and feature assignments  

The system is **production-ready** for managing multi-tenant booking operations with role and feature-based access control.

---

## 📚 Documentation References

- See [QUICK_START_GUIDE.md](QUICK_START_GUIDE.md) for testing
- See [AGENCY_BOOKING_ACCESS.md](AGENCY_BOOKING_ACCESS.md) for feature details
- See [RBAC_IMPLEMENTATION_GUIDE.md](RBAC_IMPLEMENTATION_GUIDE.md) for technical specs
- See [FEATURE_ACCESS_GUIDE.md](FEATURE_ACCESS_GUIDE.md) for feature descriptions
