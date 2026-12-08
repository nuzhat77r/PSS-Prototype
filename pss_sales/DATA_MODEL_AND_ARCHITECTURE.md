# PSS Sales Portal - Data Model & Visual Architecture

**Document:** Comprehensive Data Models and System Architecture Diagrams  
**Date:** March 4, 2026  
**Updated:** 2026-09-22 — added the Cart/Checkout data model (`CartContext`, cart item shape, `parentPnr`/`bookingId` PNR fields) after the shopping-cart-driven checkout rebuild. See "Cart & Checkout Data Model" below; all other sections are unchanged.

---

## 📊 Data Models

### User Entity

```
┌─────────────────────────────────────┐
│          USER OBJECT                │
├─────────────────────────────────────┤
│ id              : String (UUID)     │
│ username        : String (unique)   │
│ password        : String (hashed)   │
│ name            : String            │
│ email           : String            │
│ role            : Enum [           │
│                   ADMIN,            │
│                   SALES,            │
│                   AGENCY,           │
│                   CORPORATE         │
│                 ]                   │
│ agencyId        : String (optional) │
│ corporateId     : String (optional) │
│ features        : Array (String)    │
│ isActive        : Boolean           │
│ lastLogin       : DateTime          │
│ createdAt       : DateTime          │
│ updatedAt       : DateTime          │
└─────────────────────────────────────┘
```

**Role Assignment:**
```
ADMIN/SALES:
├── agencyId: null
├── corporateId: null
└── features: [] (not used, full access)

AGENCY:
├── agencyId: "agency_xxx"
├── corporateId: null
└── features: ["CREATE_BOOKING", "VIEW_BOOKINGS", ...]

CORPORATE:
├── agencyId: null
├── corporateId: "corp_xxx"
└── features: ["CREATE_BOOKING", "VIEW_BOOKINGS", ...]
```

### Agency Entity

```
┌─────────────────────────────────────────┐
│        AGENCY OBJECT                    │
├─────────────────────────────────────────┤
│ id              : String (unique)       │
│ name            : String                │
│ email           : String                │
│ phone           : String                │
│ address         : String                │
│ city            : String                │
│ country         : String                │
│ iataCode        : String (optional)     │
│ contactPerson   : String                │
│ registrationNo  : String (optional)     │
│ taxId           : String (optional)     │
│ status          : Enum [ACTIVE,         │
│                    INACTIVE,            │
│                    SUSPENDED]           │
│ features        : Array [               │
│                    CREATE_BOOKING,      │
│                    VIEW_BOOKINGS,       │
│                    MANAGE_BOOKINGS,     │
│                    CREATE_CUSTOMER,     │
│                    VIEW_CUSTOMERS,      │
│                    MANAGE_CASHBOX,      │
│                    CREATE_GROUP_PNR,    │
│                    CRM_TRACKING,        │
│                    VIEW_REPORTS         │
│                 ]                       │
│ commission      : Decimal               │
│ creditLimit     : Decimal               │
│ createdAt       : DateTime              │
│ updatedAt       : DateTime              │
└─────────────────────────────────────────┘
```

**Relationships:**
- 1 Agency → N Users
- 1 Agency → N PNRs
- 1 Agency → N Customers

### PNR (Passenger Name Record) Entity

```
┌────────────────────────────────────────┐
│         PNR OBJECT                     │
├────────────────────────────────────────┤
│ id              : String (unique)      │
│ pnr             : String (6-char code) │
│ agencyId        : String (foreign key) │
│ corporateId     : String (optional)    │
│ customerId      : String (foreign key) │
│                                        │
│ passengers      : Array [              │
│   ├── firstName : String               │
│   ├── lastName  : String               │
│   ├── email     : String               │
│   ├── phone     : String               │
│   ├── dateOfBirth : Date               │
│   ├── nationality : String (2-char)    │
│   ├── passport : String                │
│   ├── seatNumber : String              │
│   └── status : Enum [ACTIVE,           │
│                CANCELLED]              │
│ ]                                      │
│                                        │
│ route           : String (e.g. DAC-JFK)│
│ date            : Date                 │
│ travelType      : Enum [ONEWAY,        │
│                    ROUNDTRIP,          │
│                    MULTICITY]          │
│                                        │
│ segments        : Array [              │
│   ├── airline   : String (2-char code) │
│   ├── flightNo  : String               │
│   ├── departure : String (airport code)│
│   ├── arrival   : String (airport code)│
│   ├── depTime   : DateTime             │
│   ├── arvTime   : DateTime             │
│   ├── class     : Enum [ECONOMY,       │
│                    BUSINESS,           │
│                    FIRST]              │
│   └── status    : String               │
│ ]                                      │
│                                        │
│ status          : Enum [NEW,           │
│                    PENDING,            │
│                    TICKETED,           │
│                    CANCELLED]          │
│ fare            : Decimal              │
│ tax             : Decimal              │
│ totalAmount     : Decimal              │
│ paymentStatus   : Enum [UNPAID,        │
│                    PAID,               │
│                    PARTIAL]            │
│ ticketNumber    : String (optional)    │
│ remarks         : String               │
│ createdAt       : DateTime             │
│ updatedAt       : DateTime             │
│                                        │
│ ── Added by Cart/Checkout (2026-09-22)│
│ bookingId       : String (e.g. BK012345)│
│                   most recent checkout's│
│                   id; shown as "Booking │
│                   ID" while pending, or │
│                   "Order ID" once paid  │
│ parentPnr       : String (optional)    │
│                   set only on a PNR     │
│                   spawned by "Add       │
│                   Flight" checkout;     │
│                   points at the PNR     │
│                   whose cart created it │
└────────────────────────────────────────┘
```

> `bookingId` is also written onto the PNR's own sub-records at checkout time
> (`eticket.bookingId`, each `ancillaries[]`/`emdRecords[]`/`ssrs[]` entry's
> `bookingId`, `refund.bookingId`) — see "Cart & Checkout Data Model" below.
> A PNR can carry several historical Booking IDs across its lifetime, one per
> past checkout, recoverable only by scanning those sub-records.

### Customer Entity

```
┌─────────────────────────────────────┐
│      CUSTOMER OBJECT                │
├─────────────────────────────────────┤
│ id              : String (unique)   │
│ agencyId        : String            │
│ firstName       : String            │
│ lastName        : String            │
│ email           : String (unique)   │
│ phone           : String            │
│ mobile          : String            │
│ gender          : Enum [M, F, O]    │
│ dateOfBirth     : Date              │
│ nationality     : String (2-char)   │
│ address         : String            │
│ city            : String            │
│ country         : String            │
│ passportNo      : String            │
│ passportExpiry  : Date              │
│ nidNo           : String            │
│ visaStatus      : Enum [NONE,       │
│                    APPLIED,         │
│                    APPROVED,        │
│                    REJECTED]        │
│ isBlacklisted   : Boolean           │
│ blacklistReason : String            │
│ totalBookings   : Integer           │
│ lastBookingDate : DateTime          │
│ tier            : Enum [BRONZE,     │
│                    SILVER,          │
│                    GOLD,            │
│                    PLATINUM]        │
│ notes           : String            │
│ createdAt       : DateTime          │
│ updatedAt       : DateTime          │
└─────────────────────────────────────┘
```

---

## 🔄 Entity Relationships

### Database Relationship Diagram

```
┌──────────────┐
│    USERS     │
├──────────────┤
│ id (PK)      │
│ username ◄───┼──────┐
│ role         │      │
│ agencyId◄────┼──┐   │
│ corporateId◄─┼─┼┐  │
│ features     │  │└──┼─┐
└──────────────┘  │   │ │
       │          │   │ │
       │     ┌────▼───┼─┼│
       │     │ AGENCIES│ │
       │     ├─────────┤ │
       │     │ id (PK) │ │
       │     │ name    │ │
       │     │features │ │
       │     └────┬────┘ │
       │          │       │
       │     ┌────▼────┐  │
       │     │ PNRs    │  │
       │     ├─────────┤  │
       │     │ id (PK) │  │
       │     │ pnr     │  │
       │     │agencyId◄┼──┘
       │     │corporateId◄┐
       │     │customerId │
       │     │passengers◄┼─┘
       │     │segments   │
       │     │status     │
       └─────┴─────┬─────┘
             │
        ┌────▼──────┐
        │ CUSTOMERS │
        ├───────────┤
        │ id (PK)   │
        │ email     │
        │ agencyId  │
        └───────────┘
```

### Entity Relationships Table

| From | To | Type | Condition |
|------|----|----|-----------|
| USER | AGENCY | M:1 | user.agencyId = agency.id (AGENCY role) |
| USER | CORPORATE | M:1 | user.corporateId = corp.id (CORPORATE role) |
| AGENCY | PNR | 1:N | pnr.agencyId = agency.id |
| CORPORATE | PNR | 1:N | pnr.corporateId = corp.id |
| AGENCY | CUSTOMER | 1:N | customer.agencyId = agency.id |
| CUSTOMER | PNR | 1:N | pnr.customerId = customer.id |
| PNR | PNR | 1:N (optional, added 2026-09-22) | childPnr.parentPnr = parentPnr.pnr — set only when the child was spawned by an "Add Flight" cart checkout |

---

## 🛒 Cart & Checkout Data Model (Added 2026-09-22)

A shopping-cart-driven checkout flow was added on top of the PNR model above. It introduces one new piece of client-side state (`CartContext`) and extends the PNR record with `bookingId`/`parentPnr`, without changing any of the entities documented above.

### CartContext (Client-Side, `src/contexts/CartContext.jsx`)

```
┌─────────────────────────────────────────────┐
│           CartContext (React Context)        │
├─────────────────────────────────────────────┤
│ cartItems        : Array [                   │
│   ├── id           : String (unique)         │
│   ├── pnrCode      : String                  │
│   ├── kind         : Enum [FARE, ANCILLARY,  │
│   │                  SSR, REFUND, REROUTE,   │
│   │                  ANCILLARY_REFUND,       │
│   │                  SSR_REMOVE, SPLIT,      │
│   │                  ADD_FLIGHT]             │
│   ├── amount       : Decimal                 │
│   └── raw          : Object (kind-specific   │
│                       source data)           │
│ ]                                             │
│ activePnrCode    : String (optional)         │
│ pendingBookingId : String (e.g. "BK012345")  │
│                    minted as soon as the      │
│                    cart has any item, shown   │
│                    everywhere as "Booking ID" │
│ cartTotal        : Decimal (derived)          │
│                                                │
│ addToCart(item) / removeFromCart(id)         │
│ clearCartForPnr(pnrCode)                     │
│ refreshPendingBookingId()                    │
└─────────────────────────────────────────────┘

Persistence (localStorage, survives reloads):
  pss_cart              → JSON.stringify(cartItems)
  pss_cart_booking_id   → pendingBookingId
```

Unlike `AuthContext`, `CartContext` is not scoped to one PNR or one tenant — a single cart instance can hold items across many different `pnrCode`s at once (a global checkout basket), which is why `CartPage.jsx` exposes both a `GlobalCartView` (all PNRs with cart items) and a `PnrCartView` (one PNR's cart).

### PNR Sub-Record Extensions

Every record a checkout creates or touches is stamped with the same `bookingId` for that checkout, so a completed order can be reconstructed later purely by scanning a PNR's own data:

```
PNR
 ├─ bookingId                 ← most recent checkout only
 ├─ parentPnr                 ← set only for an Add-Flight-spawned PNR
 ├─ eticket.bookingId
 ├─ ancillaries[].bookingId   (one entry per paid ancillary)
 ├─ emdRecords[].bookingId    (one EMD per paid ancillary)
 ├─ ssrs[].bookingId          (one entry per paid free SSR)
 ├─ refund.bookingId
 └─ bookingHistory[].details['Booking ID']
```

`getPnrBookingIds(pnr)` (in `src/utils/cartHelpers.js`, duplicated in `src/SearchPage.jsx`) unions all of these into the full, de-duplicated set of Booking/Order IDs a PNR has ever been part of.

### Shared Checkout Computation (Pure Functions)

`src/utils/cartHelpers.js` centralizes the checkout math so `CartPage.jsx`'s `GlobalCartView`, its `PnrCartView`, and `BookingManagement.jsx` never compute a checkout differently:

- `computeTicketAndAddFlightCheckout({ pnrData, currentSegments, cartItems, paymentForm, bookingId })` — issues/reissues the ticket for `FARE`/`REROUTE` cart items on the original PNR, and builds one brand-new sibling PNR (via `buildAddFlightChildPnr`) per `ADD_FLIGHT` item.
- `computeAncillarySsrRefundPatch({ pnrData, cartItems, paymentForm, bookingId })` — expands `ANCILLARY`/`SSR` additions and applies `REFUND`/`ANCILLARY_REFUND`/`SSR_REMOVE` items, returning one merged patch object.

Both are pure (no API calls); the caller persists the returned patch/new-PNR objects via `updatePnr`/`createPnr`. Because they take an explicit `cartItems` array instead of reading `CartContext` directly, any subset of the cart (tracked as a `selectedItemIds` Set in `CartPage.jsx`) can be checked out independently — enabling partial/selective checkout.

---

## 🏗️ Complete System Architecture

### Multi-Layer Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                    PRESENTATION LAYER                               │
│                          (React)                                     │
│  ┌──────────────┬──────────────┬──────────────┬──────────────┐     │
│  │   Login GUI  │   Admin Dash │ Sales Dash   │Agency Portal │     │
│  │              │              │              │              │     │
│  │ • Login Form │ •User Mgmt   │ •Dashboard   │ •PNRs View   │     │
│  │ • Auth Page  │ •Agency Mgmt │ •Booking Mgmt│ •Stats       │     │
│  │              │ •Reports     │ •Customer Mgmt│ •New Booking │     │
│  └──────────────┴──────────────┴──────────────┴──────────────┘     │
└──────────────────────────┬─────────────────────────────────────────┘
                           │
┌──────────────────────────▼─────────────────────────────────────────┐
│                 COMPONENT LAYER (React)                             │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │ • Booking Widgets                                            │  │
│  │ • Customer Modals                                            │  │
│  │ • Stepper Component                                          │  │
│  │ • Header/Navigation                                          │  │
│  │ • Search Components                                          │  │
│  │ • Forms & Inputs                                             │  │
│  └──────────────────────────────────────────────────────────────┘  │
└──────────────────────────┬─────────────────────────────────────────┘
                           │
┌──────────────────────────▼─────────────────────────────────────────┐
│              STATE MANAGEMENT LAYER (React Context)                 │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │ AuthContext                                                  │  │
│  │ ├── user object                                              │  │
│  │ ├── isAuthenticated boolean                                  │  │
│  │ ├── login() function                                         │  │
│  │ ├── logout() function                                         │  │
│  │ └── features array                                            │  │
│  ├──────────────────────────────────────────────────────────────┤  │
│  │ CartContext (Added 2026-09-22)                               │  │
│  │ ├── cartItems array (localStorage: pss_cart)                 │  │
│  │ ├── pendingBookingId (localStorage: pss_cart_booking_id)     │  │
│  │ ├── addToCart() / removeFromCart() / clearCartForPnr()       │  │
│  │ └── refreshPendingBookingId()                                │  │
│  │ Cross-cutting: one cart instance spans MULTIPLE PNRs at once,│  │
│  │ unlike AuthContext which is tenant-scoped only                │  │
│  └──────────────────────────────────────────────────────────────┘  │
└──────────────────────────┬─────────────────────────────────────────┘
                           │
┌──────────────────────────▼─────────────────────────────────────────┐
│           AUTHENTICATION & AUTHORIZATION LAYER                      │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │ RBAC Engine (auth.js)                                        │  │
│  │ ├── Role Definitions (4 roles: ADMIN, SALES, AGENCY, CORP)   │  │
│  │ ├── Permission Definitions (13+ permissions)                 │  │
│  │ ├── Feature Access Control                                   │  │
│  │ ├── Data Filtering Functions                                 │  │
│  │ │   ├── filterPnrsByAccess()                                 │  │
│  │ │   ├── filterCustomersByAccess()                            │  │
│  │ │   └── canManagePnr()                                       │  │
│  │ └── Feature Checking Functions                               │  │
│  │     ├── hasPermission()                                      │  │
│  │     ├── hasFeatureAccess()                                   │  │
│  │     └── isAdmin() / isSales() / isAgencyOrCorporate()        │  │
│  └──────────────────────────────────────────────────────────────┘  │
└──────────────────────────┬─────────────────────────────────────────┘
                           │
┌──────────────────────────▼─────────────────────────────────────────┐
│                    API LAYER (services/api.js)                      │
│  ┌──────────────┬──────────────┬──────────────┬──────────────┐     │
│  │ PNR Methods  │ Booking Ops  │Customer Ops  │Agency/Corp   │     │
│  │              │              │              │Ops            │     │
│  │ •getPnrs()   │ •checkAvail()│ •getCustomers│ •getAgencies()│    │
│  │ •getPnrById()│ •searchFlights│ •addCustomer│ •getCorporates│    │
│  │ •createPnr() │ •bookFlight()│ •updateCust. │ •getAgencyInfo│    │
│  │ •updatePnr() │ •addTicket() │ •deleteCustom│              │    │
│  │ •searchPnrs()│ •modifyBooking│•getHistory() │              │    │
│  └──────────────┴──────────────┴──────────────┴──────────────┘     │
└──────────────────────────┬─────────────────────────────────────────┘
                           │
┌──────────────────────────▼─────────────────────────────────────────┐
│                    BACKEND LAYER (JSON-Server)                      │
│                  http://localhost:3000                              │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │ REST API Endpoints:                                          │  │
│  │ • GET/POST   /users                                          │  │
│  │ • GET/POST   /agencies                                       │  │
│  │ • GET/POST   /corporates                                     │  │
│  │ • GET/POST   /pnrs                                           │  │
│  │ • GET/POST   /customers                                      │  │
│  │ • GET/POST   /clients                                        │  │
│  └──────────────────────────────────────────────────────────────┘  │
└──────────────────────────┬─────────────────────────────────────────┘
                           │
┌──────────────────────────▼─────────────────────────────────────────┐
│                    DATABASE LAYER (db.json)                         │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │ Collections:                                                 │  │
│  │ • users (array)         - 5 test accounts                    │  │
│  │ • agencies (array)      - 4 active agencies                  │  │
│  │ • corporates (array)    - 2 active corporates                │  │
│  │ • pnrs (array)          - Booking records                    │  │
│  │ • customers (array)     - Customer profiles                  │  │
│  │ • clients (array)       - Alternative customer store         │  │
│  └──────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 🔐 Security Architecture

### Authentication Flow Diagram

```
START
  │
  ├─ User Visits App
  │  └─ Check localStorage for 'auth_token'
  │
  ├─ Token Exists?
  │  ├─ YES: Validate token
  │  │  ├─ Valid? → Load dashboard
  │  │  └─ Invalid? → Clear & show login
  │  │
  │  └─ NO: Show login form
  │
  ├─ User Enters Credentials
  │  └─ Submit username + password
  │
  ├─ Backend Validates (loginUser)
  │  ├─ Search users table
  │  │  └─ Match by username?
  │  ├─ Search agencies table
  │  │  └─ username field matches?
  │  └─ Search corporates table
  │     └─ username field matches?
  │
  ├─ Credential Found?
  │  ├─ NO: Return error → Show message
  │  │
  │  └─ YES: Verify password
  │     ├─ Password match?
  │     │  ├─ NO: Return error → Show message
  │     │  │
  │     │  └─ YES: Continue
  │     │
  │     ├─ Get Features
  │     │  └─ Load features array from user or org
  │     │
  │     ├─ Create Token
  │     │  └─ Generate JWT or session token
  │     │
  │     └─ Store & Return User
  │        ├─ Save token to localStorage
  │        ├─ Save user object to context
  │        └─ Determine role-based dashboard
  │
  ├─ Show Role-Specific Dashboard
  │  ├─ ADMIN → AdminDashboard
  │  ├─ SALES → Sales Dashboard
  │  ├─ AGENCY → AgencyPortal
  │  └─ CORPORATE → AgencyPortal (same component)
  │
  └─ User Can Now Access System
     └─ All data filtered by permissions
```

### Authorization Flow

```
User Takes Action
  │
  ├─ Action: View PNR
  │  ├─ Step 1: Check user exists
  │  ├─ Step 2: Check role (ADMIN/SALES see all, others filtered)
  │  ├─ Step 3: Check agencyId/corporateId match
  │  ├─ Step 4: Check hasPermission(user, VIEW_PNRS)
  │  └─ Result: Allowed/Denied
  │
  ├─ Action: Edit Customer
  │  ├─ Step 1: Check hasPermission(user, UPDATE_CUSTOMER)
  │  ├─ Step 2: Check customer.agencyId === user.agencyId
  │  ├─ Step 3: Check role (CORPORATE cannot update customers)
  │  └─ Result: Allowed/Denied
  │
  ├─ Action: Access Cashbox
  │  ├─ Step 1: Check hasFeatureAccess(user, MANAGE_CASHBOX)
  │  ├─ Step 2: For agencies, check features array includes feature
  │  └─ Result: Allowed/Denied
  │
  └─ Action: Create Group PNR
     ├─ Step 1: Check canCreateGroupPnr(user)
     ├─ Step 2: For agencies, check features explicitly
     └─ Result: Allowed/Denied
```

---

## 📱 Component Dependency Graph

```
App.jsx (Main Router)
│
├── LoginPage
│   └── API: loginUser()
│
├── Dashboard
│   ├── SearchPage
│   ├── FlightSelection
│   ├── CustomerDetails
│   ├── PassengerDetails
│   ├── BookingManagement
│   ├── QuickSaleTerminal
│   ├── CashboxManagement
│   ├── CustomerProfiles
│   │   ├── AddCustomerModal
│   │   ├── BlacklistModal
│   │   ├── BookingHistoryModal
│   │   └── MessageContentModal
│   └── CRMTracking
│
├── AdminDashboard
│   ├── User Management
│   ├── Agency Management
│   ├── Corporate Management
│   └── Reports
│
├── AgencyPortal ← FOCUS
│   ├── Handle logout
│   ├── Display statistics
│   ├── List PNRs (filtered)
│   ├── Show agency info
│   ├── API: getPnrs()
│   ├── API: getAgencies() / getCorporates()
│   └── Auth: filterPnrsByAccess()
│
└── AuthProvider (Global)
    └── AuthContext
        ├── user state
        ├── isAuthenticated state
        ├── login() function
        └── logout() function
```

---

## 🔗 API Call Flow

### Getting Agency Portal Data

```
AgencyPortal Component Mounts
  │
  ├─ useEffect → loadData()
  │  │
  │  ├─ setPnrs(loading) + setStatsLoading()
  │  │
  │  ├─ API Call: getPnrs()
  │  │  └─ GET http://localhost:3000/pnrs
  │  │     └─ Returns: [{pnr, agencyId, status, ...}, ...]
  │  │
  │  ├─ In Memory: filterPnrsByAccess(pnrsData, user)
  │  │  └─ Check: user.role & PERMISSIONS.VIEW_OWN_PNRS?
  │  │
  │  ├─ In Memory: Filter by agencyId/corporateId
  │  │  └─ Visual Check: pnr.agencyId === user.agencyId?
  │  │
  │  ├─ State: setPnrs(accessiblePnrs)
  │  │  └─ Triggers re-render with filtered data
  │  │
  │  ├─ API Call: getAgencies() or getCorporates()
  │  │  └─ GET http://localhost:3000/agencies
  │  │     └─ Returns: [{name, email, phone, ...}, ...]
  │  │
  │  ├─ In Memory: Find matching organization
  │  │  └─ organizations.find(a => a.id === user.agencyId)
  │  │
  │  ├─ State: setAgencyInfo(organization)
  │  │  └─ Triggers re-render with org details
  │  │
  │  └─ setLoading(false) + setStatsLoading(false)
  │
  ├─ Render:
  │  ├─ Header with organization name
  │  ├─ Stats cards calculated in-memory
  │  ├─ PNRs table from state
  │  └─ Organization info from state
  │
  └─ User Interaction:
     ├─ Click "Create New Booking" → navigate to booking form
     ├─ Click "View Details" on PNR → navigate to PNR details
     └─ Click "Logout" → logout() + navigate('/login')
```

---

## 📊 Data Isolation Visualization

### Agency View

```
Database (All PNRs)
┌─────────────────────────────────┐
│ PNR 1  │ agencyId: agency_001    │
│ PNR 2  │ agencyId: agency_002    │
│ PNR 3  │ agencyId: agency_001    │
│ PNR 4  │ agencyId: agency_003    │
│ PNR 5  │ agencyId: agency_001    │
└─────────────────────────────────┘
              ▼
      After Filtering
         (Secure)
┌─────────────────────────────────┐
│ User Login: agency_001 manager  │
│ Filtered View:                  │
│ ├─ PNR 1 ✅                      │
│ ├─ PNR 2 ❌ (different agency)  │
│ ├─ PNR 3 ✅                      │
│ ├─ PNR 4 ❌ (different agency)  │
│ └─ PNR 5 ✅                      │
│                                 │
│ Rendered in Portal:             │
│ ├─ PNR 1 (shown)                │
│ ├─ PNR 3 (shown)                │
│ └─ PNR 5 (shown)                │
└─────────────────────────────────┘
```

### Simultaneous Access

```
System State: 3 Agencies + 2 Corporates

Agency 1 Manager (browser 1)
├─ Can see: PNRs with agencyId: agency_001
├─ Can edit: PNRs with agencyId: agency_001
└─ Cannot see: other agency data

Agency 2 Manager (browser 2)
├─ Can see: PNRs with agencyId: agency_002
├─ Can edit: PNRs with agencyId: agency_002
└─ Cannot see: other agency data

Corporate 1 Manager (browser 3)
├─ Can see: PNRs with corporateId: corp_001
├─ Can edit: PNRs with corporateId: corp_001
└─ Cannot see: agencies' data

All operating simultaneously ✅
No data leakage between organizations ✅
```

---

## 🎯 Request/Response Examples

### Login Request

```json
Request:
POST /api/login
{
  "username": "agency1",
  "password": "agency123"
}

Response (Success):
{
  "success": true,
  "user": {
    "id": "user_agency_001",
    "username": "agency1",
    "name": "Agency 1 Manager",
    "email": "manager@agency1.com",
    "role": "AGENCY",
    "agencyId": "agency_001",
    "features": [
      "CREATE_BOOKING",
      "VIEW_BOOKINGS",
      "MANAGE_BOOKINGS",
      "CREATE_CUSTOMER",
      "VIEW_CUSTOMERS",
      "VIEW_REPORTS"
    ]
  },
  "token": "eyJhbGciOiJIUzI1NiIs..."
}

Response (Failure):
{
  "success": false,
  "message": "Invalid credentials"
}
```

### Get PNRs Request

```json
Request:
GET /pnrs

Response:
[
  {
    "id": 1,
    "pnr": "ABC123",
    "agencyId": "agency_001",
    "corporateId": null,
    "customerId": 1,
    "passengers": [
      {
        "firstName": "John",
        "lastName": "Doe",
        "dateOfBirth": "1990-01-15",
        "nationality": "US",
        "passport": "A12345678",
        "seatNumber": "12A",
        "status": "ACTIVE"
      }
    ],
    "route": "DAC-JFK",
    "date": "2026-03-15",
    "travelType": "ONEWAY",
    "segments": [
      {
        "airline": "BA",
        "flightNumber": "BA112",
        "departure": "DAC",
        "arrival": "JFK",
        "depTime": "2026-03-15T14:00:00Z",
        "arvTime": "2026-03-15T22:00:00Z",
        "class": "ECONOMY",
        "status": "CONFIRMED"
      }
    ],
    "status": "TICKETED",
    "fare": 450.00,
    "tax": 50.00,
    "totalAmount": 500.00,
    "paymentStatus": "PAID",
    "ticketNumber": "00112233445",
    "createdAt": "2026-02-28T10:30:00Z",
    "updatedAt": "2026-03-01T15:45:00Z"
  }
]
```

---

## 🔧 Database Schema (db.json)

```json
{
  "users": [/*...*/],
  "agencies": [/*...*/],
  "corporates": [/*...*/],
  "pnrs": [/*...*/],
  "customers": [/*...*/],
  "clients": [/*...*/]
}
```

Each collection follows REST principles:
- Unique ID for each record
- Timestamps (createdAt, updatedAt)
- Foreign key references where needed
- Status enums where applicable

---

## 📈 Scalability Considerations

### Current Limitations

```
JSON-Server (File-based):
├── Max ~10,000 records
├── No concurrent writes
├── No transactions
├── Memory stored in file
└── Single process only

DB.json Size: ~50KB (current)
```

### Migration Path to Production

```
Phase 1: Development
└── JSON-Server + db.json ✅ (Current)

Phase 2: Testing
├── PostgreSQL + Node.js API
├── Proper ORM (Sequelize/TypeORM)
└── Authentication (JWT)

Phase 3: Production
├── Distributed Database (PostgreSQL/MongoDB)
├── Caching Layer (Redis)
├── Load Balancer (Nginx)
├── CDN for static assets
└── Monitoring & Logging
```

---

## 🎓 Conclusion

The PSS Sales Portal uses a well-structured multi-layer architecture with:

**Strengths:**
- Clear separation of concerns ✅
- Secure data isolation at multiple levels ✅
- Scalable from MVP to enterprise ✅
- Flexible permission model ✅
- Easy to understand data flow ✅

**For Production, Requires:**
- Real database backend (PostgreSQL)
- Advanced caching strategy
- API rate limiting
- Request validation layer
- Comprehensive logging/monitoring
- SSL/TLS encryption
- Automated backups
- Disaster recovery plan

