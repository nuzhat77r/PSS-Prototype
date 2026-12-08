# PSS Sales Portal - Booking Management Complete Analysis

**Date:** June 4, 2026 (Cart subsystem update: September 22, 2026)  
**Project:** US-Bangla Airlines - Passenger Service System (PSS) Sales Module  
**Status:** Active Development

> **Update (2026-09-22):** A shopping-cart-driven checkout flow was added since the original analysis below. Fares, ancillaries, SSRs, refunds, and flight changes are now largely staged in a shared cart (`CartContext`, `src/CartPage.jsx`) rather than executed as one-off actions inside `BookingManagement.jsx`. See the new **Section 2.4 – Shopping Cart Subsystem** for the corrected model; sections below that still describe the older direct-action behavior have been annotated inline where they now differ.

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
- **Size:** ~7000+ lines (largest component; grew substantially with the cart subsystem)
- **Responsibilities:**
  - Itinerary display & management
  - Fare breakdown & summary
  - SSR (Special Service Request) management — now staged via the cart, see 2.4
  - Ancillary services (baggage, meals, seats) — now staged via the cart, see 2.4
  - Remarks & notes
  - E-ticket & EMD management
  - Time limits
  - Seat assignments
  - Refunds — now staged via the cart, see 2.4
  - Split bookings (its own `handleCartCheckout`, still exclusive to this component — not available from the standalone Cart page)
  - Booking transfer
  - Its own `handleCartCheckout`, embedded Cart Items panel, and "Manage Cart" banner linking out to the standalone Cart page for the rest

#### **CartPage.jsx** (NEW — standalone Cart page)
- **Purpose:** The primary place fares, ancillaries, SSRs, refunds, flight adds/removes, and payment now happen, outside of `BookingManagement.jsx`
- **Two views:**
  - `GlobalCartView` — no PNR in context (opened from the header cart icon); shows every PNR with pending cart items, grouped by PNR, with one combined "Complete Payment" that settles every selected item across every PNR under one Booking ID
  - `PnrCartView` — opened for one PNR (from a Booking ID search result, a "Manage Cart"/"Manage Item" link, or from Booking Management); is self-sufficient for that one booking — view/remove/refund items, add ancillaries/SSRs, reshop or add flights, and pay — without needing to open Booking Management at all
- Both views render a per-item checkbox so only the checked subset is included in the next payment (see 2.4)

#### **CartContext.jsx** (`src/contexts/CartContext.jsx`)
- Persists `cartItems` (localStorage-backed, shared app-wide) and a `pendingBookingId` (generated the moment the cart has anything in it, not at payment time)
- `refreshPendingBookingId()` mints a new pending id after a *partial* checkout, so items left behind never share an id with the batch that just graduated to an Order ID

#### **cartHelpers.js** (`src/utils/cartHelpers.js`)
- Shared, pure helper functions used by both `BookingManagement.jsx` and `CartPage.jsx` so the two never drift: `isPassengerComplete`, `computeTicketAndAddFlightCheckout`, `computeAncillarySsrRefundPatch`, `computeRefundForCoupons`, `buildAddFlightChildPnr`, `getPnrBookingIds`, `getOrderItemsForBookingId`, etc.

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
  parentPnr: string | null,      // Set for a split-created child PNR, AND for a sibling PNR
                                  // spawned by an "Add Flight" cart checkout (see 2.4)
  bookingId: string              // Most recent checkout's Booking ID/Order ID. Earlier ones only
                                  // survive on the items they created (ancillaries/EMDs/SSRs) or
                                  // the eticket/refund records — see getPnrBookingIds() in 2.4.
}
```

---

### 2.4 Shopping Cart Subsystem (Added September 2026)

This is the most significant architectural change since the original analysis above. Ticket issuance, ancillary purchase, SSR add/removal, flight reshopping/addition, and refunds are no longer one-off actions committed the moment a form is submitted — they are staged as **cart items** and only take effect together, at a single checkout.

#### 2.4.1 Where it lives
- `src/contexts/CartContext.jsx` — app-wide, localStorage-persisted `cartItems` array plus a `pendingBookingId`.
- `src/CartPage.jsx` — the standalone Cart page (`GlobalCartView` for all PNRs, `PnrCartView` for one PNR). This is now the primary place to manage a booking's fares/ancillaries/SSRs/refunds/flights/payment.
- `src/BookingManagement.jsx` — keeps its own embedded "Cart Items" panel and `handleCartCheckout`, plus a "Manage Cart" banner that deep-links out to `CartPage.jsx`'s `PnrCartView` for the same PNR. **Split PNR remains exclusive to Booking Management** — it is not offered from the standalone Cart page, and it must be checked out on its own (it cannot be combined with other pending items in the same checkout, since it rewrites the whole PNR's passenger/fare/SSR/coupon shape).
- `src/utils/cartHelpers.js` — the pure logic shared by both surfaces (`computeTicketAndAddFlightCheckout`, `computeAncillarySsrRefundPatch`, `buildAddFlightChildPnr`, `computeRefundForCoupons`, `getPnrBookingIds`, `getOrderItemsForBookingId`, `isPassengerComplete`, etc.).

#### 2.4.2 Cart item kinds
`FARE`, `REROUTE`, `ADD_FLIGHT`, `ANCILLARY`, `SSR`, `REFUND`, `ANCILLARY_REFUND`, `SSR_REMOVE`, `SPLIT` — each priced independently and rendered with its own badge (`CART_KIND_LABELS`/`CART_KIND_BADGE_CLASS` in `cartHelpers.js`).

#### 2.4.3 Add Flight is a new-PNR purchase, not a reissue merge
"Add Flight" opens a passenger picker that can target **any subset of the booking's existing passengers plus brand-new passengers**. Once queued and checked out, it does **not** get spliced into the current PNR's segments — `computeTicketAndAddFlightCheckout()` / `buildAddFlightChildPnr()` build it into a **brand-new, separate PNR**, linked back to the original via `parentPnr`, sharing the same checkout's Booking ID. It carries no change penalty, since it is an independent purchase rather than a reissue. (Any older documentation describing "reroute/reissue merges the new flight into this PNR's segments" is out of date — that description only still applies to *reshopping an existing segment*, which does replace that one segment in place.)

Reshopping/removing an existing segment is likewise no longer a strict 1-for-1 swap: a segment can be reshopped (replacement + fare difference + penalty, same PNR) or removed (refund queued if ticketed, or simply deleted if not) independently of adding anything else.

#### 2.4.4 Booking ID vs Order ID
The same identifier is labeled **"Booking ID"** while a checkout is pending (assigned the instant the cart has anything in it — see `CartContext`'s effect that calls `generateBookingId()`) and **"Order ID"** once payment completes. It can span multiple PNRs — the original plus any Add-Flight-spawned siblings — that were checked out together in one payment.

#### 2.4.5 Complete Payment (global cart) — one action, every PNR
`GlobalCartView`'s "Complete Payment" settles every selected item across every PNR currently represented in the cart in a single user action, under one Booking ID. Under the hood each PNR (and each Add-Flight child PNR) is still saved as its own record via `updatePnr`/`createPnr`, but the agent only clicks once.

#### 2.4.6 NEW: per-item selection / partial checkout
Both `GlobalCartView` and `PnrCartView` now render a **checkbox on every cart item**. Only checked items are included in the next "Complete Payment" / "Pay Selected" action — a newly-added item defaults to checked, but the agent can deselect anything to hold it back. Whatever stays unchecked remains in the cart afterward, and is assigned a **freshly generated new pending Booking ID** (via `refreshPendingBookingId()`) so it never collides with the batch that just graduated from Booking ID to Order ID. This is available in both the global cart and a single PNR's cart.

#### 2.4.7 Passenger completeness gate
Checkout (payment) is blocked — not cart addition — until every passenger who would actually be ticketed by a *selected* item has a first name, last name, and date of birth (`isPassengerComplete()`). For a Fare item this is the whole PNR party; for an Add Flight item it's only that item's own (existing + new) passengers. Incomplete names are listed inline so the agent knows who still needs details.

#### 2.4.8 Order History spans sibling PNRs
Within a PNR's cart view, Order History (`getOrderItemsForBookingId`) now shows every past checkout for every Booking ID that PNR has ever carried, **plus every sibling PNR sharing that Booking ID** (e.g., an Add-Flight child). Remove/refund actions on a sibling's line item are correctly scoped to that sibling PNR's own record, not the page's PNR — the UI surfaces an explicit note ("settle it from that PNR's own cart...") when this happens.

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
├─ CART / CHECKOUT (see 2.4)                 │
│  ├─ Add fare/ancillary/SSR/refund/flight  │
│  │   items to the shared cart              │
│  ├─ Select which items to pay now         │
│  │   (checkbox per item)                   │
│  ├─ Complete Payment / Pay Selected        │
│  │   (single Booking ID → Order ID)        │
│  └─ Manage Cart (deep-link to CartPage)   │
│                                             │
├─ REFUND OPERATIONS (staged via cart)       │
│  ├─ Full refund                            │
│  ├─ Partial refund                         │
│  ├─ Select coupons/segments                │
│  └─ Generate refund memo                   │
│                                             │
├─ BOOKING MODIFICATIONS                     │
│  ├─ Reshop Flight (replace one segment,   │
│  │   same PNR, fare diff + penalty)        │
│  ├─ Remove Flight (refund or delete)      │
│  ├─ Add Flight (new, separate PNR linked  │
│  │   via parentPnr — any subset of         │
│  │   passengers + new ones, no penalty)   │
│  ├─ Split booking (1 PNR → 2 PNRs,        │
│  │   Booking-Management-only)             │
│  ├─ Transfer booking to customer           │
│  └─ Edit passenger details                 │
│                                             │
├─ SERVICE MANAGEMENT (staged via cart)      │
│  ├─ Add/Remove SSR                         │
│  ├─ Add/Remove ancillary                   │
│  ├─ Update seat assignments (SeatMap)     │
│  └─ Add/Edit remarks                       │
│                                             │
├─ ADMINISTRATIVE                            │
│  ├─ View booking history                   │
│  ├─ View Order History (spans sibling     │
│  │   PNRs sharing a Booking ID)            │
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
├── CartPage.jsx                        (NEW: Standalone Cart — GlobalCartView + PnrCartView)
├── contexts/
│   └── CartContext.jsx                 (NEW: shared cartItems + pendingBookingId, localStorage)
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
    ├── cartHelpers.js                  (NEW: shared cart/checkout logic — see 2.4)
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

**Document Version:** 1.1  
**Last Updated:** 2026-09-22 (added Section 2.4 – Shopping Cart Subsystem, and corrected the PNR data structure / Key Actions to reflect the cart-driven checkout flow; original analysis body otherwise dated June 4, 2026)  
**Prepared By:** PSS Development  
**Classification:** Internal - US-Bangla Airlines
