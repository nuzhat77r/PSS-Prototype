# PSS Sales Portal - Visual Architecture & Flows
## Diagrams & Flow Charts

---

## 1. System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           PSS Sales Portal                                   │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │                        Frontend (React)                                 │ │
│  │                                                                        │ │
│  │  ┌─────────────┬──────────────┬──────────────┬────────────────┐       │ │
│  │  │   Login     │     Admin     │    Sales     │    Agency      │       │ │
│  │  │   Pages     │   Dashboard   │  Dashboard   │    Portal      │       │ │
│  │  └─────────────┴──────────────┴──────────────┴────────────────┘       │ │
│  │                           │                                            │ │
│  │  ┌──────────────────────────▼───────────────────────────────┐         │ │
│  │  │         Authentication & Authorization Layer             │         │ │
│  │  │  ┌─────────────────────────────────────────────────┐    │         │ │
│  │  │  │ • AuthContext (React Context)                   │    │         │ │
│  │  │  │ • RBAC Engine (auth.js)                         │    │         │ │
│  │  │  │ • Feature Access Control                        │    │         │ │
│  │  │  │ • Data Filtering & Access Rules                 │    │         │ │
│  │  │  └─────────────────────────────────────────────────┘    │         │ │
│  │  └──────────────────────────────────────────────────────────┘         │ │
│  │                           │                                            │ │
│  └───────────────────────────┼────────────────────────────────────────────┘ │
│                              │                                               │
│                              ▼                                               │
│  ┌─────────────────────────────────────────────────────────────────────────┐ │
│  │                       API Layer (api.js)                                 │ │
│  │                                                                          │ │
│  │  ┌──────────────┬──────────────┬──────────────┬──────────────┐         │ │
│  │  │     PNR      │   Booking    │   Customer   │   Agency     │         │ │
│  │  │   Methods    │   Methods    │   Methods    │   Methods    │         │ │
│  │  └──────────────┴──────────────┴──────────────┴──────────────┘         │ │
│  └──────────────────────────┬────────────────────────────────────────────┘ │
│                              │                                               │
└──────────────────────────────┼───────────────────────────────────────────────┘
                                │
                    ┌───────────▼──────────────┐
                    │   JSON-Server (3000)    │
                    │   - db.json file        │
                    │   - REST API            │
                    │   - Data Persistence    │
                    └───────────┬──────────────┘
                                │
                    ┌───────────▼──────────────┐
                    │    Database (db.json)    │
                    │                          │
                    │ • users                  │
                    │ • agencies              │
                    │ • corporates            │
                    │ • pnrs                  │
                    │ • customers             │
                    │ • clients               │
                    └──────────────────────────┘
```

---

## 2. Authentication & Authorization Flow

```
START
  │
  ▼
┌──────────────────┐
│   User visits    │
│   login page     │
└────────┬─────────┘
         │
         ▼
┌───────────────────────────┐
│  Enter Username/Password  │
└────────┬──────────────────┘
         │
         ▼
┌──────────────────────────────────────┐
│  loginUser() in API [Three checks]   │
├──────────────────────────────────────┤
│  1. Search users table               │
│  2. Search agencies table            │
│  3. Search corporates table          │
└────────┬──────────────────┬──────────┘
         │                  │
    YES  │                  │  NO
         ▼                  ▼
   ┌─────────────┐    ┌──────────┐
   │ Validate    │    │ Show     │
   │ Password    │    │ Error    │
   └──┬──────┬───┘    └──────────┘
      │      │
   NO │      │ YES
      ▼      ▼
   Error  ┌─────────────────────────┐
          │ Load Features Array      │
          │ from agency/corporate    │
          └────┬────────────────────┘
               │
               ▼
          ┌─────────────────────────┐
          │ Create User Object      │
          │ with features loaded    │
          └────┬────────────────────┘
               │
               ▼
          ┌─────────────────────────┐
          │ Store in localStorage   │
          │ (AuthContext)           │
          └────┬────────────────────┘
               │
               ▼
          ┌─────────────────────────┐
          │ Route based on Role     │
          ├─────────────────────────┤
          │ ADMIN → Admin Dashboard │
          │ SALES → Sales Dashboard │
          │ AGENCY → /              │
          │ CORP → /                │
          └─────────────────────────┘
               │
               ▼
            SUCCESS
```

---

## 3. Role-Based Access Control Hierarchy

```
                    ┌──────────────────┐
                    │   System User    │
                    │   (Unauthenticated)
                    └────────┬─────────┘
                             │
                             ▼
          ┌──────────────────────────────────────┐
          │   LOGIN                              │
          └──────────────┬───────────────────────┘
                         │
        ┌────────────────┼────────────────┐
        │                │                │
        ▼                ▼                ▼
    ┌────────┐      ┌─────────┐     ┌──────────────┐
    │ ADMIN  │      │  SALES  │     │  AGENCY /    │
    │        │      │         │     │  CORPORATE   │
    └────┬───┘      └────┬────┘     └──────┬───────┘
         │               │                 │
         │               │                 ▼
         │               │         ┌─────────────────┐
         │               │         │ Load Features   │
         │               │         │ from Record     │
         │               │         └────────┬────────┘
         │               │                  │
         ▼               ▼                  ▼
    ┌────────────────────────────────────────────────┐
    │       Feature Access Check                     │
    ├────────────────────────────────────────────────┤
    │  hasFeatureAccess(user, feature)               │
    │                                                │
    │  If ADMIN/SALES → true (all features)         │
    │  If AGENCY/CORP → check user.features array   │
    └────────────────────────────────────────────────┘
         │
         ▼
    ┌─────────────────────────┐
    │  Feature Enabled?       │
    ├─────────────────────────┤
    │ YES → Show UI / Allow   │
    │ NO  → Hide UI / Deny    │
    └─────────────────────────┘
```

---

## 4. Agency Booking Creation Process

```
AGENCY USER LOGIN
    │
    ▼
┌──────────────────────────┐
│  Load Dashboard          │
│  • Features loaded       │
│  • User context ready    │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────────────────┐
│ Check hasFeatureAccess(CREATE_BOOKING)
└────────┬─────────────────┬───────────┘
         │                 │
      YES│                 │NO
         │                 │
         ▼                 ▼
    ┌─────────────┐   ┌──────────────────┐
    │"New PNR"    │   │ Hide "New PNR"   │
    │Button shown │   │ Show message     │
    └────┬────────┘   │ "Not available"  │
         │            └──────────────────┘
         ▼
┌─────────────────────────────────────────┐
│ PHASE 1: Flight Search & Selection      │
│ • User enters route, dates, passengers   │
│ • System searches available flights      │
│ • User selects flight(s)                │
└────┬────────────────────────────────────┘
     │
     ▼
┌─────────────────────────────────────────┐
│ PHASE 2: Customer Details               │
├─────────────────────────────────────────┤
│ Check CREATE_CUSTOMER feature:          │
│                                         │
│ If YES ✅:                             │
│ • Option to create new customer        │
│ • Option to select existing            │
│                                        │
│ If NO ❌:                              │
│ • Can only select existing             │
│ • Or enter customer manually           │
└────┬──────────────────────────────────┘
     │
     ▼
┌─────────────────────────────────────────┐
│ PHASE 3: Passenger Information          │
├─────────────────────────────────────────┤
│ • Enter passenger details               │
│ • Can add multiple passengers           │
│                                         │
│ Check canCreateGroupPnr(user):         │
│                                         │
│ If YES ✅:                             │
│ • "Group PNR" checkbox shown           │
│ • Can create group booking             │
│                                        │
│ If NO ❌:                              │
│ • "Group PNR" hidden or disabled       │
│ • Must create individual passengers    │
└────┬──────────────────────────────────┘
     │
     ▼
┌─────────────────────────────────────────┐
│ PHASE 4: Review & Confirm               │
│ • Show booking summary                  │
│ • Review all details                    │
│ • Click "Confirm Booking"               │
└────┬──────────────────────────────────┘
     │
     ▼
┌─────────────────────────────────────────┐
│ createPnrWithOwnership(data, user)       │
├─────────────────────────────────────────┤
│ Enriched Data:                          │
│ • All booking data                      │
│ • agencyId: user.agencyId ← TAGGED      │
│ • corporateId: null                     │
│ • createdBy: user.id                    │
│ • createdAt: timestamp                  │
│ • status: "PENDING"                     │
└────┬──────────────────────────────────┘
     │
     ▼
┌─────────────────────────────────────────┐
│ Saved to Database (db.json/pnrs)        │
│ with agencyId for data isolation        │
└────┬──────────────────────────────────┘
     │
     ▼
┌─────────────────────────────────────────┐
│ SUCCESS ✅                              │
│ • PNR created and confirmed             │
│ • Only this agency can see it           │
│ • Belongs to agency_001 in database     │
└─────────────────────────────────────────┘
```

---

## 5. Data Access & Filtering Architecture

```
                    Database: 100 PNRs
        ┌────────────────────────────────────┐
        │                                    │
        │  PNR 1: agencyId=agency_001       │
        │  PNR 2: agencyId=agency_001       │
        │  PNR 3: agencyId=agency_002       │
        │  PNR 4: agencyId=agency_002       │
        │  PNR 5: corporateId=corp_001      │
        │  ...                              │
        │  PNR 100: agencyId=agency_003     │
        │                                   │
        └────────────┬──────────────────────┘
                     │
        ┌────────────▼─────────────────────┐
        │   filterPnrsByAccess(pnrs, user) │
        └────────────┬─────────────────────┘
                     │
        ┌────────────▼──────────────────────────────┐
        │  Check user.role                          │
        └─┬──────────────┬──────────────────┬───────┘
          │              │                  │
          ▼              ▼                  ▼
    ┌──────────┐  ┌──────────┐      ┌──────────────┐
    │  ADMIN   │  │  SALES   │      │ AGENCY/CORP  │
    └────┬─────┘  └────┬─────┘      └──────┬───────┘
         │             │                   │
         ▼             ▼                   ▼
    ┌──────────────────────────┐   ┌──────────────────────────────┐
    │  No filter applied       │   │ Apply filter:                │
    │  Return all 100 PNRs     │   │                              │
    │                          │   │ Return pnrs.filter(p =>      │
    │ RESULT:                  │   │   p.agencyId === user.agency │
    │ ADMIN: 100 PNRs ✅      │   │   p.corporateId === user.corp)
    │ SALES: 100 PNRs ✅      │   │                              │
    └──────────────────────────┘   │ RESULT:                      │
                                   │ Agency 1: 8 PNRs ✅         │
                                   │ Agency 2: 3 PNRs ✅         │
                                   │ Corp 1: 5 PNRs ✅           │
                                   └──────────────────────────────┘
```

---

## 6. Feature Permission Matrix

```
                    FEATURE ASSIGNMENT FLOW
                           │
                           ▼
            ┌──────────────────────────────┐
            │ Admin Dashboard              │
            │ "Create New Agency"          │
            └──────────────┬───────────────┘
                           │
                           ▼
            ┌──────────────────────────────┐
            │ Agency Creation Form         │
            │ • Name, Email, Phone, etc.   │
            │ • Status selector            │
            │ • Feature Checkboxes ←────────┐
            └──────────────┬───────────────┘ │
                           │                 │
                           ▼                 │
            ┌──────────────────────────────┐│
            │ Feature Selection Grid        ││
            │                              ││
            │ ☑ CREATE_BOOKING           ││
            │ ☑ VIEW_BOOKINGS            ││
            │ ☑ MANAGE_BOOKINGS          ││
            │ ☑ CREATE_CUSTOMER          ││
            │ ☑ VIEW_CUSTOMERS           ││
            │ ☑ VIEW_REPORTS             ││
            │ ☐ ADD_TICKET               ││
            │ ☐ CREATE_GROUP_PNR         ││
            │ ☐ MANAGE_CUSTOMERS         ││
            │ ☐ CRM_TRACKING             ││
            │ ☐ MANAGE_CASHBOX           ││
            │ ☐ QUICK_SALE_TERMINAL      ││
            │ ☐ GLOBAL_SEARCH            ││
            │                             ││
            └──────────────┬──────────────┘│
                           │               │
                        SAVE │←─────────────┘
                           │
                           ▼
            ┌──────────────────────────────┐
            │ Agency Record Updated        │
            │ {                            │
            │   "id": "agency_xxx",        │
            │   "name": "...",             │
            │   "features": [              │
            │     "CREATE_BOOKING",        │
            │     "VIEW_BOOKINGS",         │
            │     "MANAGE_BOOKINGS",       │
            │     "CREATE_CUSTOMER",       │
            │     "VIEW_CUSTOMERS",        │
            │     "VIEW_REPORTS"           │
            │   ]                          │
            │ }                            │
            └──────────────┬───────────────┘
                           │
                           ▼
            ┌──────────────────────────────┐
            │ User Login: agency / pass    │
            │ Features loaded from agency  │
            │ record                       │
            └──────────────┬───────────────┘
                           │
                           ▼
            ┌──────────────────────────────┐
            │ Dashboard Rendered:          │
            │                              │
            │ ✅ "New PNR" button          │
            │ ✅ "PNR Without Ticket"      │
            │ ✅ Customer buttons          │
            │ ✅ Reports button            │
            │                              │
            │ ❌ "Cashbox" hidden          │
            │ ❌ "CRM" hidden              │
            │ ❌ "Quick Sale" hidden       │
            │                              │
            │ Result: Only enabled         │
            │ features are shown           │
            └──────────────────────────────┘
```

---

## 7. Multi-Tenant Data Isolation

```
DATABASE STRUCTURE:
┌─────────────────────────────────────────────────┐
│              db.json (Master Database)          │
├─────────────────────────────────────────────────┤
│                                                 │
│  ┌─────────────────────────────────────────┐  │
│  │            Agencies Table               │  │
│  ├─────────────────────────────────────────┤  │
│  │ agency_001: Global Travel Agency        │  │
│  │ agency_002: Express Tours               │  │
│  │ agency_003: Triplover                   │  │
│  │ agency_004: Niaz Travels                │  │
│  └─────────────────────────────────────────┘  │
│                                                 │
│  ┌─────────────────────────────────────────┐  │
│  │          Corporates Table               │  │
│  ├─────────────────────────────────────────┤  │
│  │ corp_001: TechCorp Bangladesh           │  │
│  │ corp_002: Manufacturing Ltd             │  │
│  └─────────────────────────────────────────┘  │
│                                                 │
│  ┌─────────────────────────────────────────┐  │
│  │             PNRs Table (SHARED)         │  │
│  ├─────────────────────────────────────────┤  │
│  │ [PNR with agencyId=agency_001] ←─┐      │  │
│  │ [PNR with agencyId=agency_001]   │      │  │
│  │ [PNR with agencyId=agency_002]   │      │  │
│  │ [PNR with corporateId=corp_001]  │      │  │
│  │ [PNR with agencyId=agency_003]   │      │  │
│  │ [PNR with agencyId=agency_002]   │      │  │
│  │ [PNR with corporateId=corp_001]  │      │  │
│  └─────────────────────────────────────────┘  │
│                                                 │
└─────────────────────────────────────────────────┘
                       │
        ┌──────────────┼──────────────┐
        │              │              │
        ▼              ▼              ▼
    ┌─────────┐  ┌─────────┐  ┌──────────┐
    │Agency 1 │  │Agency 2 │  │Corporate1│
    │  User   │  │  User   │  │  User    │
    └────┬────┘  └────┬────┘  └─────┬────┘
         │            │             │
         ▼            ▼             ▼
    ┌─────────────┐ ┌────────────┐ ┌──────────┐
    │Search Query │ │Search Query│ │Search Q. │
    │ agency_001  │ │ agency_002 │ │corp_001  │
    └────┬────────┘ └─────┬──────┘ └────┬─────┘
         │                │             │
         ▼                ▼             ▼
    ┌──────────────┐ ┌────────────┐ ┌───────────┐
    │Filter: pnrs  │ │Filter: pnrs│ │Filter:pnrs│
    │where agency= │ │where agency│ │where corp=│
    │agency_001    │ │=agency_002 │ │corp_001   │
    └────┬─────────┘ └─────┬──────┘ └─────┬─────┘
         │                │             │
         ▼                ▼             ▼
    ┌──────────────┐ ┌─────────────┐ ┌────────────┐
    │Result: 8 PNRs│ │Result: 3 PNRs│ │Result: 5PNRs│
    │(only own)    │ │(only own)   │ │(only own)  │
    └──────────────┘ └─────────────┘ └────────────┘

            RESULT: ✅ NO DATA LEAKAGE!
            Each tenant sees only their data
```

---

## 8. Component Hierarchy

```
App.jsx (Main Router)
    │
    ├── Login.jsx
    │   └── AuthContext
    │
    ├── AdminDashboard.jsx
    │   ├── Header
    │   ├── Agency Management
    │   └── Corporate Management
    │
    └── SalesModule (Protected)
        ├── Dashboard.jsx
        │   ├── Header.jsx
        │   └── QuickActions (Feature-based)
        │
        ├── OneWayFlightSearch.jsx
        │   └── SearchForm.jsx
        │
        ├── OneWayFlightSelection.jsx
        │   └── AvailabilityOptions.jsx
        │
        ├── OneWayCustomerDetails.jsx
        │   └── RestrictedFeature (CREATE_CUSTOMER)
        │
        ├── OneWayPassengerDetails.jsx
        │   └── RestrictedFeature (CREATE_GROUP_PNR)
        │
        ├── BookingManagement.jsx
        │   └── PNR Operations
        │
        ├── CashboxManagement.jsx
        │   └── RestrictedFeature (MANAGE_CASHBOX)
        │
        ├── CustomerProfiles.jsx
        │   └── RestrictedFeature (MANAGE_CUSTOMERS)
        │
        └── AgencyPortal.jsx
            └── Statistics & Limited View
```

---

## 9. Permission Check Decision Tree

```
                    Feature Access Check
                            │
                            ▼
                    ┌───────────────┐
                    │ User exists?  │
                    └─┬─────────┬───┘
                   NO │         │ YES
                      ▼         ▼
                    DENY   ┌──────────────┐
                          │ Is ADMIN?    │
                          └─┬─────────┬──┘
                         YES│         │ NO
                            ▼         ▼
                          ALLOW   ┌──────────────┐
                                 │ Is SALES?    │
                                 └─┬────────┬───┘
                                YES│        │ NO
                                   ▼        ▼
                                 ALLOW   ┌────────────┐
                                        │ Is AGENCY  │
                                        │ or CORP?   │
                                        └─┬───────┬──┘
                                       YES│       │ NO
                                          ▼       ▼
                                      ┌────────────────┐
                                      │ Check features │
                                      │ array for      │
                                      │ feature        │
                                      └─┬───────┬──────┘
                                       YES│      │ NO
                                          ▼      ▼
                                       ALLOW   DENY
```

---

## 10. User Login Decision Flow

```
User Enters Credentials
         │
         ▼
┌──────────────────────────────┐
│ Search in Users table        │
│ WHERE username = "input"     │
└──┬┬────────────────────────┬─┘
   ││                        │
   ││              ┌─────────▼────────┐
   ││              │ Not found in      │
   ││              │ Users table       │
   ││              └────────┬─────────┘
   ││                       │
   ││                       ▼
   │└──────────┬─────────────────────────────┬─┐
   │           │ Search in Agencies table    │ │
   │           │ WHERE username = "input"   │ │
   │           └┬──────────────────────────┬┘ │
   │            │                         │   │
   │   ┌────────▼──┐           ┌─────────▼───▼──┐
   │   │ FOUND!    │           │Not found again│
   │   │           │           │               │
   │   │ Create    │           │ Search in     │
   │   │ user obj  │           │ Corporates    │
   │   │ role:     │           │ WHERE usern..│
   │   │ AGENCY    │           │               │
   │   │           │           └┬──────────┬───┘
   │   └────┬──────┘             │        │
   │ ┌─────▼──────────────────────┼────────▼──┐
   │ │ Create user object         │ Create    │
   │ │ role: AGENCY/CORPORATE     │ Corp user │
   │ │ from user record           │ object    │
   │ │                            │           │
   │ └─────┬──────────────────────┼───────┬───┘
   │       │                      │       │
   │ ┌─────▼──────────────────────▼───────▼───┐
   │ │ Load features from agency/corporate    │
   │ │ Set user.features = agency.features   │
   │ └──────────────────┬────────────────────┘
   │                    │
   └────────┬───────────┘
            │
            ▼
    ┌──────────────────┐
    │ Validate Password│
    └──┬────────────┬──┘
       │            │
    PASS│           │FAIL
       ▼            ▼
    LOGIN      ┌────────────┐
    SUCCESS    │ Show Error │
       │       │ Message    │
       │       └────────────┘
       │
       ▼
    ┌─────────────────────┐
    │ Store in localStorage│
    │ & Context           │
    └────────┬────────────┘
             │
             ▼
    ┌─────────────────────────┐
    │ Route based on role:    │
    │ ADMIN → /admin-dash     │
    │ SALES → /               │
    │ AGENCY → / or portal    │
    │ CORP → / or portal      │
    └─────────────────────────┘
```

---

## 11. Feature Control UI Display Logic

```
                    Component Renders
                            │
                            ▼
        ┌─────────────────────────────┐
        │ Check: hasFeatureAccess()   │
        └──┬──────────────────────┬───┘
           │                      │
        TRUE│                      │FALSE
           ▼                      ▼
    ┌──────────────┐      ┌──────────────────┐
    │ Render:      │      │ Render:          │
    │ <button>...  │      │ <RestrictedMsg>  │
    │ </button>    │      │ "Not available"  │
    │              │      │ </RestrictedMsg> │
    │ User can     │      │                  │
    │ click & use  │      │ Button hidden or │
    │              │      │ greyed out       │
    └──────────────┘      └──────────────────┘
```

---

## 12. Data Flow: Create Booking to Database

```
Agency User
    │
    ▼
[Fill Booking Form]
    │
    ▼
handleSubmitBooking()
    │
    ▼
Check Permissions:
├─ hasFeatureAccess(CREATE_BOOKING) ✅
├─ canManagePnr(user, pnrData) ✅
└─ isOwnPnr(user, pnrData) ✅
    │
    ▼
createPnrWithOwnership(data, user)
    │
    ├─ Copy all booking data
    ├─ Add agencyId: user.agencyId
    ├─ Add corporateId: null
    ├─ Add createdBy: user.id
    ├─ Add createdAt: timestamp
    └─ Add status: "PENDING"
    │
    ▼
POST /pnrs [enriched data]
    │
    ▼
JSON-Server receives request
    │
    ▼
Saves to db.json/pnrs array
    │
    ▼
Database Record:
{
  "id": "generated_id",
  "pnr": "ABCDEF",
  "passengers": [...],
  "flight": {...},
  "agencyId": "agency_001",     ← ownership tag
  "corporateId": null,
  "createdBy": "user_id",
  "createdAt": "2026-03-03T...",
  "status": "PENDING"
}
    │
    ▼
Response returns with full object
    │
    ▼
UI shows success message
    │
    ▼
Booking visible only to:
├─ Admin (sees all)
├─ Sales (sees all)
├─ Agency 1 (sees only this PNR - it's theirs)
└─ Other agencies (cannot see - filterPnrsByAccess filters it out)
```

---

## Summary

These diagrams illustrate:

1. ✅ **System Architecture** - How components connect
2. ✅ **Authentication Flow** - How users log in with feature loading
3. ✅ **RBAC Hierarchy** - Role-based access levels
4. ✅ **Booking Process** - Complete flow from start to database
5. ✅ **Data Filtering** - How data isolation is maintained
6. ✅ **Feature Matrix** - Feature assignment process
7. ✅ **Multi-Tenancy** - Tenant data isolation
8. ✅ **Components** - React component tree
9. ✅ **Permission Checks** - Decision making process
10. ✅ **Login Logic** - Multi-source authentication
11. ✅ **UI Display** - Feature-based rendering
12. ✅ **Data Flow** - From form to database

All these work together to create a **secure, multi-tenant booking system** with comprehensive RBAC and feature-based access control.
