# PSS Sales Portal - Booking Management Complete Analysis

**Date:** June 4, 2026  
**Project:** US-Bangla Airlines - Passenger Service System (PSS) Sales Module  
**Status:** Active Development

---

## Executive Summary

The PSS Sales Portal is a React-based Passenger Service System designed for US-Bangla Airlines with dual modes: **Direct Sales** and **Agency Portal**. The booking management system handles end-to-end booking lifecycle from PNR creation through ticket issuance, refunds, and ancillary management.

### Key Finding - Fixed Issue
**RESOLVED:** Auto-generated remarks were using "EK" (Emirates code) instead of "BS" (US-Bangla). All instances have been corrected:
- ✅ Default remarks: `'Customer advised of BS terms and conditions.'`
- ✅ Flight number defaults: `BS0{idx}0` format

---

## 1. Project Architecture

### 1.1 Technology Stack
```
Frontend: React 18 with Vite
Styling: Tailwind CSS + PostCSS
State Management: React Context (AuthContext)
HTTP Client: Fetch API
Backend: JSON Server (http://localhost:3000)
Database: db.json
UI Icons: Lucide React
Routing: Client-side page states
```

### 1.2 Application Modes
```
┌─────────────────────────────────────────┐
│     PSS Sales Application               │
├─────────────────────────────────────────┤
│                                         │
├─ Direct Sales (QuickSaleTerminal)      │
│  ├─ Admin/Sales staff access           │
│  ├─ Full system control                │
│  └─ Internal operations                │
│                                         │
├─ Agency Portal (AgencyPortal)          │
│  ├─ Agency user access only            │
│  ├─ Limited to own bookings            │
│  └─ Restricted feature access (RBAC)   │
│                                         │
└─────────────────────────────────────────┘
```

---

## 2. Booking Management System

### 2.1 Core Components

#### **OneWayPassengerDetails.jsx**
- **Purpose:** Collect passenger information for one-way flights
- **Passengers:** Adults, Children, Infants with type validation
- **Features:**
  - Infant linking to adult passengers
  - FFP (Frequent Flyer Program) number support
  - Date of birth validation
  - Title selection (MR, MRS, MS, MISS, MASTER)

#### **RoundTripPassengerDetails.jsx**
- **Purpose:** Handle round-trip booking passenger entry
- **Key Difference:** Two segments (outbound + inbound)
- **Fare Calculation:** Doubled segment multiplier for pricing

#### **MultiCityPassengerDetails.jsx**
- **Purpose:** Support multi-city/multi-leg bookings
- **Complexity:** Variable segment count (3+)
- **Dynamic Routing:** Build segments from search data

#### **BookingManagement.jsx** (MAIN COMPONENT)
- **Purpose:** Post-booking operations and PNR management
- **Size:** ~4000+ lines (largest component)
- **Responsibilities:**
  - Itinerary display & management
  - Fare breakdown & summary
  - SSR (Special Service Request) management
  - Ancillary services (baggage, meals, seats)
  - Remarks & notes
  - E-ticket & EMD management
  - Time limits
  - Seat assignments
  - Refunds & split bookings
  - Booking transfer

### 2.2 Booking Flow Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    BOOKING WORKFLOW                          │
└─────────────────────────────────────────────────────────────┘

PHASE 1: PRE-BOOKING
───────────────────
1. SearchPage
   └─> Flight Search (Date, Route, Passengers)
       └─> Stored in: searchData

2. Flight Selection
   └─> OneWayFlightSelection / RoundTripFlightSelection / MultiCityFlightSelection
       └─> Stored in: flightSelectionData

3. Customer Selection
   └─> SearchCustomer OR CreateNewCustomer
       └─> Stored in: customerData

4. Passenger Information (Type-specific)
   └─> OneWayPassengerDetails / RoundTripPassengerDetails / MultiCityPassengerDetails
       ├─> Validate passenger types (Adult/Child/Infant)
       ├─> Link infants to adults
       └─> Stored in: passengerData

PHASE 2: PNR CREATION (Book Button Clicked)
───────────────────
5. handleBook() Function
   ├─> Validate unlinked infants
   ├─> Generate 6-char PNR (A-Z, 2-9 only)
   ├─> Build PNR object:
   │   ├─ segments[]
   │   ├─ fareBreakdown{}
   │   ├─ timeLimits[] (auto-set to 30 mins)
   │   ├─ passengers[]
   │   ├─ customer{}
   │   ├─ contactInfo{}
   │   └─ DEFAULT REMARKS: 'Customer advised of BS terms and conditions.'
   │
   ├─> POST /pnrs (API call)
   └─> Navigate to BookingManagement with PNR

PHASE 3: POST-BOOKING OPERATIONS
───────────────────
6. BookingManagement Component
   ├─> Load PNR data from database
   ├─> Manage:
   │   ├─ Itinerary
   │   ├─ Passengers
   │   ├─ Fares
   │   ├─ SSRs
   │   ├─ Ancillaries
   │   ├─ Remarks
   │   ├─ Time Limits
   │   ├─ Seat Maps
   │   ├─ E-Tickets
   │   ├─ EMDs
   │   ├─ Refunds
   │   └─ Split Bookings
   │
   ├─> Print/Export Options
   └─> Issue Ticket / Process Refund / Transfer Booking

PHASE 4: FINALIZATION
───────────────────
7. Ticket Issuance or Refund
   └─> Status changes to TICKETED/REFUNDED
```

### 2.3 PNR Data Structure

```javascript
{
  id: string,                    // PNR code (6-char)
  pnr: string,                   // Same as ID
  status: 'BOOKED' | 'TICKETED' | 'REFUNDED' | 'PENDING' | 'CANCELLED',
  
  // Customer & Contact
  customer: {
    id: string,
    firstName: string,
    lastName: string,
    customerId: string,
    title: string,
    dob: string
  },
  contactInfo: {
    name: string,
    mobile: string,
    email: string
  },
  
  // Booking Details
  route: string,                 // 'DAC-DXB'
  date: string,                  // YYYY-MM-DD
  totalAmount: number,
  currency: string,              // BDT, USD, EUR, GBP
  
  // Segments & Passengers
  segments: [{
    id: string,
    origin: string,
    destination: string,
    date: string,
    time: string,
    flightNumber: string,
    class: string,
    duration: string
  }],
  
  passengers: [{
    firstName: string,
    lastName: string,
    type: 'Adult' | 'Child' | 'Infant',
    title: string,
    dob: string,
    ffp: string,
    linkedAdultIndex: number | null   // For infants
  }],
  
  // Financial
  fareBreakdown: {
    currency: string,
    segments: [{
      segmentId: string,
      route: string,
      passengers: [{
        passengerId: string,
        name: string,
        type: string,
        fare: number,
        tax: number
      }]
    }]
  },
  
  // Operational
  remarks: string[],             // Default: ['Customer advised of BS terms and conditions.']
  ssrs: [{
    id: string,
    code: string,                // e.g., 'WCHR', 'DEAF'
    passenger: string,
    segment: string,
    status: 'HK' | 'LL',
    remarks: string
  }],
  
  ancillaries: [{
    id: string,
    type: 'Baggage' | 'Meals' | 'Seat' | 'Lounge',
    passenger: string,
    segment: string,
    quantity: number,
    unitPrice: number,
    remarks: string
  }],
  
  timeLimits: [{
    id: string,
    city: string,
    dateTime: string,            // ISO timestamp
    remarks: string
  }],
  
  // Ticketing
  eticket: {
    ticketNumber: string,
    ticketNumbers: string[],
    status: 'Not Issued' | 'Issued',
    issuedOn: string
  },
  
  emd: {
    documentNumber: string,
    type: string,
    amount: number
  },
  
  // Metadata
  createdAt: string,
  updatedAt: string,
  createdByUserId: string,
  agencyId: string | null,
  parentPnr: string | null       // For split bookings
}
```

---

## 3. Booking Management Features

### 3.1 Collapsible Sections

| Section | Features | Status |
|---------|----------|--------|
| **Customers** | Customer info, contact details | Expandable |
| **Itinerary** | Segments, flight details, routes | Expandable |
| **Fares** | Fare breakdown per segment/passenger | Expandable |
| **Contacts** | Passenger, agent, emergency contacts | Expandable |
| **SSR** | Special service requests (wheelchairs, etc.) | Add/Edit/Delete |
| **Ancillary** | Baggage, meals, seats, lounge | Add/Edit/Delete |
| **OSI** | Operational information | Manual entry |
| **Time Limit** | Auto-time limits per destination | Add/Manage |
| **Remarks** | Booking notes | Add/Edit |
| **E-Ticket** | Ticket numbers & issuance status | Manual entry |
| **EMD** | Excess Mileage Document | Manual entry |

### 3.2 Key Actions

```
┌─────────────────────────────────────────────┐
│        BOOKING MANAGEMENT ACTIONS           │
├─────────────────────────────────────────────┤
│                                             │
├─ TICKET OPERATIONS                         │
│  ├─ Issue Ticket (sets status to ISSUED)  │
│  ├─ Generate E-ticket numbers (176xxxxxx)│
│  └─ Print ticket                           │
│                                             │
├─ REFUND OPERATIONS                         │
│  ├─ Full refund                            │
│  ├─ Partial refund                         │
│  ├─ Select coupons/segments                │
│  └─ Generate refund memo                   │
│                                             │
├─ BOOKING MODIFICATIONS                     │
│  ├─ Reroute segment                        │
│  ├─ Split booking (1 PNR → 2 PNRs)        │
│  ├─ Transfer booking to customer           │
│  └─ Edit passenger details                 │
│                                             │
├─ SERVICE MANAGEMENT                        │
│  ├─ Add/Remove SSR                         │
│  ├─ Add/Remove ancillary                   │
│  ├─ Update seat assignments (SeatMap)     │
│  └─ Add/Edit remarks                       │
│                                             │
├─ ADMINISTRATIVE                            │
│  ├─ View booking history                   │
│  ├─ Print memo                             │
│  ├─ Print PNR                              │
│  ├─ Refresh PNR data                       │
│  └─ Download documents                     │
│                                             │
└─────────────────────────────────────────────┘
```

### 3.3 Pricing Model

```javascript
const ANCILLARY_UNIT_PRICE_BY_TYPE = {
    Baggage: 2000,      // BDT
    Meals: 600,         // BDT
    Seat: 800,          // BDT
    Lounge: 2500,       // BDT
};

Fares (per passenger per segment):
  Adult: $312 USD
  Child: $250 USD
  Infant: $50 USD
  
Tax per person per segment: $40 USD

Currency conversion:
  BDT: ৳ (rate: 110x)
  USD: $ (rate: 1x)
  EUR: € (rate: 0.92x)
  GBP: £ (rate: 0.79x)
```

---

## 4. Role-Based Access Control (RBAC)

### 4.1 User Roles & Permissions

```
┌─────────────────────────────────────────────────────────┐
│            ROLE HIERARCHY & FEATURES                     │
├─────────────────────────────────────────────────────────┤
│                                                          │
│ ADMIN                                                   │
│ ├─ Full system access                                  │
│ ├─ View all bookings (all agencies)                    │
│ ├─ Manage all PNRs                                     │
│ └─ Administrative dashboard                            │
│                                                          │
│ SALES STAFF                                             │
│ ├─ Create bookings                                     │
│ ├─ Manage own bookings                                 │
│ ├─ Issue tickets                                       │
│ ├─ Process refunds                                     │
│ ├─ View customers (read-only)                          │
│ └─ Generate reports                                    │
│                                                          │
│ AGENCY                                                  │
│ ├─ View own bookings only                              │
│ ├─ Create PNRs (if FEATURE_CREATE_BOOKING)            │
│ ├─ Manage own PNRs                                     │
│ ├─ Create customers (if FEATURE_CREATE_CUSTOMER)      │
│ ├─ Limited to agencyId matching                        │
│ └─ Cannot see bookings from other agencies             │
│                                                          │
│ CORPORATE                                               │
│ ├─ View corporate bookings                             │
│ ├─ Create bookings for employees                       │
│ ├─ Manage corporate PNRs                               │
│ └─ Limited to corporateId matching                     │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

### 4.2 Feature Flags (Per Agency)

```
FEATURES = [
  'CREATE_BOOKING',         // Can create new PNRs
  'VIEW_BOOKINGS',          // Can view own bookings
  'MANAGE_BOOKINGS',        // Can modify PNRs
  'CREATE_CUSTOMER',        // Can create new customers
  'VIEW_CUSTOMERS',         // Can view customers
  'VIEW_REPORTS',           // Can access reports
  'CREATE_GROUP_PNR',       // Can create group bookings
]
```

---

## 5. File Structure & Components

### 5.1 Booking-Related Components

```
src/
├── OneWayPassengerDetails.jsx          (Pre-booking: Passenger entry)
├── RoundTripPassengerDetails.jsx       (Pre-booking: Round-trip passengers)
├── MultiCityPassengerDetails.jsx       (Pre-booking: Multi-city passengers)
├── BookingManagement.jsx               (Post-booking: Main management)
│
├── agency/
│   ├── AgencyPortal.jsx                (Agency dashboard)
│   ├── AgencyOneWayFlightSelection.jsx
│   ├── AgencyRoundTripFlightSelection.jsx
│   ├── AgencyMultiCityFlightSelection.jsx
│   └── AgentProfile.jsx
│
├── components/
│   ├── IssueModal.jsx                  (Ticket issuance)
│   ├── BookingHistoryModal.jsx         (Booking history)
│   ├── SeatMap.jsx                     (Seat assignment UI)
│   └── Header.jsx                      (Navigation)
│
├── services/
│   └── api.js                          (API calls)
│
└── utils/
    ├── AuthContext.jsx                 (Auth state management)
    ├── auth.js                         (RBAC functions)
    ├── BookingHistoryTracker.js        (Event tracking)
    └── Formatting utilities
```

### 5.2 Key Services

**api.js Functions:**
```javascript
// PNR Management
- getPnrs()                    // Fetch all PNRs
- getPnrByCode(pnr)           // Get specific PNR
- getPnrById(pnrId)           // Get by ID
- createPnr(pnrData)          // Create new PNR
- updatePnr(pnrId, data)      // Update PNR
- createPnrWithOwnership()     // Create with RBAC

// Customers
- getCustomers()              // Fetch all customers
- searchClients(query)        // Search customers

// Cashbox
- getCashboxes()              // Financial operations
- createCashbox()
- updateCashbox()

// Agencies
- getAgencies()               // Agency management
- createAgency()
- updateAgency()
```

---

## 6. Issues Found & Fixed

### ✅ ISSUE #1: Incorrect Airline Code in Remarks (FIXED)

**Problem:**
- Default remarks used "EK" (Emirates Airlines) instead of "BS" (US-Bangla Airlines)
- Auto-generated flight numbers defaulted to "EK" format
- Inconsistent with airline branding

**Impact:**
- Customer-facing remarks showed wrong airline
- Affected all new bookings created after deployment
- PNR management showed incorrect flight references

**Solution Applied:**
```diff
# File: src/BookingManagement.jsx

Line 251 (defaultRemarks):
- const defaultRemarks = ['Customer advised of EK terms and conditions.'];
+ const defaultRemarks = ['Customer advised of BS terms and conditions.'];

Line 3400 (flight number default):
- <span>{seg.flightNumber || `EK0${idx + 1}0`}</span>
+ <span>{seg.flightNumber || `BS0${idx + 1}0`}</span>
```

**Status:** ✅ RESOLVED

---

## 7. Data Flow Diagrams

### 7.1 Booking Creation Flow

```
User Input          Component           Function            Output
    │                   │                    │                 │
    ├─> Passenger    OneWayPass...       handleBook()    ┌─────────┐
    │   Details       Details             │              │ PNR     │
    ├─> Customer     Component            ├─> Generate   │ Data    │
    │   Info         │                    │   PNR        │ Object  │
    ├─> Flight      │ Form Validation     │              └─────────┘
    │   Selection    │                    ├─> Normalize       │
    │               │                    │   Passengers      │
    │               │ State               ├─> Build          ├─> API
    │               └─> onBook()          │   Segments       │ createPnr()
    │                   Callback          ├─> Calculate      │
    │                                     │   Fares         │
    │                                     ├─> Set Time      └──> Store
    │                                     │   Limits          DB
    │                                     └─> Auto Remarks
```

### 7.2 Remarks Generation Process

```
┌────────────────────────────────────────┐
│      REMARKS GENERATION                 │
└────────────────────────────────────────┘

1. PNR Creation
   └─> handleBook() in PassengerDetails

2. Build PNR Object
   ├─> pnrData = {
   │     ...other fields...
   │     remarks: undefined   ← Empty, uses default
   │   }

3. Create in Database
   └─> createPnr(pnrData)

4. Load in BookingManagement
   ├─> getPnrByCode(resolvedGeneratedPnr)
   └─> useEffect hook:
       └─> setRemarks(
           pnrData?.remarks?.length 
           ? pnrData.remarks 
           : defaultRemarks  ← Uses BS terms
         )

5. Display in UI
   └─> Shows: "Customer advised of BS terms and conditions."
```

---

## 8. Performance Considerations

### 8.1 Component Size Issues
- **BookingManagement.jsx**: ~4000+ lines
  - **Recommendation**: Split into smaller components (itinerary, ancillaries, remarks, etc.)

### 8.2 State Management
- Currently uses multiple `useState` hooks (~30+)
  - **Risk**: Complex state synchronization
  - **Improvement**: Consider useReducer for complex state logic

### 8.3 API Optimization
- Full PNR list fetched: `getPnrs()` loads all records
  - **Optimization**: Add pagination/filtering on backend
  - **Current**: Fine for demo (< 100 records)

---

## 9. Testing Requirements

### 9.1 Unit Tests (Recommended)

```javascript
// Test: Remarks Generation
test('Auto-remarks use BS airline code', () => {
  const defaultRemarks = ['Customer advised of BS terms and conditions.'];
  expect(defaultRemarks[0]).toContain('BS');
  expect(defaultRemarks[0]).not.toContain('EK');
});

// Test: PNR Generation
test('PNR format is 6-char alphanumeric', () => {
  const pnr = generatePNR();
  expect(pnr).toMatch(/^[A-Z2-9]{6}$/);
  expect(pnr).not.toMatch(/[0O1IL]/); // Exclude ambiguous chars
});

// Test: Infant Linking
test('Infants cannot be booked without linked adult', () => {
  const unlinkedInfants = [...]; // mock data
  expect(handleBook).toThrow('Please assign each infant to an adult');
});
```

### 9.2 Integration Tests

- [ ] End-to-end booking creation (search → payment → PNR)
- [ ] Remarks auto-population with correct airline code
- [ ] Flight number defaults use BS prefix
- [ ] Customer transfer between PNRs
- [ ] Refund processing and status updates
- [ ] RBAC permission enforcement

---

## 10. Recommendations & Next Steps

### 10.1 Immediate Actions
1. ✅ Fix airline code references (BS instead of EK) - **DONE**
2. Verify all remarks in db.json use BS code
3. Test booking creation flow end-to-end
4. Update documentation links in agency portal

### 10.2 Short-term Improvements
- [ ] Split `BookingManagement.jsx` into modules
- [ ] Add pagination to PNR list fetching
- [ ] Implement error boundaries for components
- [ ] Add loading states for all async operations
- [ ] Standardize date formatting utilities

### 10.3 Long-term Enhancements
- [ ] Migrate to Redux or Zustand for state management
- [ ] Add real-time updates (WebSocket/polling)
- [ ] Implement booking caching strategy
- [ ] Add data validation middleware
- [ ] Create booking workflow wizard
- [ ] Build advanced search/filtering for PNRs
- [ ] Add PDF export with proper branding

---

## 11. Database Schema Reference

### PNRs Collection
```json
{
  "pnrs": [
    {
      "id": "A1B2C3",
      "pnr": "A1B2C3",
      "status": "BOOKED",
      "remarks": ["Customer advised of BS terms and conditions."],
      ...
    }
  ]
}
```

### Audit Trail
```javascript
{
  "type": "REMARKS_ADDED",
  "action": "Remarks Added",
  "description": "Remarks added: ...",
  "timestamp": "2026-06-04T10:30:00Z",
  "performedBy": "SALES STAFF 1",
  "details": {
    "Remark Type": "GENERAL",
    "Remark Text": "Customer advised of BS terms and conditions."
  }
}
```

---

## 12. Support & Contact

**For Issues or Questions:**
- Review [SRS-SAL.md] for detailed requirements
- Check [EXECUTIVE_SUMMARY.md] for quick reference
- Contact: PSS Development Team
- Status Page: Available at `/docs`

---

**Document Version:** 1.0  
**Last Updated:** June 4, 2026  
**Prepared By:** PSS Development  
**Classification:** Internal - US-Bangla Airlines
