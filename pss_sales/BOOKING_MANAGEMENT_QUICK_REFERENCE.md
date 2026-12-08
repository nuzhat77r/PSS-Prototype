# Booking Management - Quick Reference & Issue Summary

## 🎯 Project Analysis Complete

**Date:** June 4, 2026 (Cart subsystem addendum: September 22, 2026)  
**Focus:** PSS Sales Portal - Booking Management System  
**Status:** ✅ ISSUES FIXED

---

## 🛒 Shopping Cart & Checkout (Added — read this first)

Fares, ancillaries, SSRs, refunds, and flight changes are staged in a shared **cart** (`CartContext` + `src/CartPage.jsx`) rather than acted on immediately. Booking Management still has its own cart panel/checkout, but the standalone Cart page (`GlobalCartView` for all PNRs, `PnrCartView` for one PNR) is now the primary place to manage all of this.

- **Booking ID → Order ID:** the same id is called "Booking ID" while pending, and "Order ID" once paid. It can span the original PNR **plus** any sibling PNR created by Add Flight, all checked out together.
- **Add Flight = a new PNR, not a merge:** picking "Add Flight" targets any subset of the booking's existing passengers plus optional brand-new passengers. At checkout it becomes its **own separate PNR** (linked via `parentPnr`) — it does **not** get spliced into the current PNR's itinerary, and it carries no change penalty.
- **Reshop vs. Add/Remove:** reshopping an existing segment still replaces it in place (fare difference + penalty, same PNR). Beyond that, flights can now be freely **added and removed** from the cart — it's no longer a locked 1-for-1 "Reshop Flight" swap.
- **Passenger completeness gate:** name + DOB are required at **checkout/payment**, not at the moment something is added to the cart.
- **Complete Payment (global cart):** one click settles every selected item across every PNR in the cart, under one Booking ID.
- **NEW — per-item checkboxes / partial checkout:** every cart item (global cart and per-PNR cart) has its own checkbox. Only checked items are paid; anything left unchecked stays in the cart under a **freshly generated new Booking ID** so it never collides with the batch that just became an Order ID.
- **Order History spans siblings:** a PNR's Order History now lists every sibling PNR sharing its Booking ID too, with remove/refund controls correctly scoped to whichever PNR the item actually belongs to.
- **Split PNR stays Booking-Management-only** and must be checked out on its own — it isn't offered from the standalone Cart page and can't be combined with other pending cart items.

---

## 📋 Issues Identified & Resolved

### Issue #1: Incorrect Airline Code in Remarks ✅ FIXED

**Problem Description:**
Remarks were automatically generating with "EK" (Emirates Airlines code) instead of "BS" (US-Bangla Airlines code). This inconsistency appeared in:
1. Default remarks string
2. Flight number fallback values

**Root Cause:**
Hard-coded airline codes left from template/development.

**Files Modified:**
- `src/BookingManagement.jsx` (Lines 251 & 3400)

**Changes Made:**
```diff
# DEFAULT REMARKS
- 'Customer advised of EK terms and conditions.'
+ 'Customer advised of BS terms and conditions.'

# FLIGHT NUMBER DEFAULT
- seg.flightNumber || `EK0${idx + 1}0`
+ seg.flightNumber || `BS0${idx + 1}0`
```

**Impact:**
- ✅ All new bookings will show correct airline code
- ✅ Booking management display shows BS flights
- ✅ Remarks now match US-Bangla branding

**Verification:**
```
Line 251: const defaultRemarks = ['Customer advised of BS terms and conditions.'];
Line 3400: {seg.flightNumber || `BS0${idx + 1}0`}
```

---

## 📊 Project Structure Overview

### 1. Booking Flow (3 Phases)

```
PRE-BOOKING (Search → Passenger Entry)
    ↓
BOOKING CREATION (PNR Generated)
    ↓
POST-BOOKING MANAGEMENT (Operations & Services)
```

### 2. Main Components

| Component | Purpose | Location |
|-----------|---------|----------|
| `OneWayPassengerDetails` | One-way booking passenger entry | src/ |
| `RoundTripPassengerDetails` | Round-trip passenger entry | src/ |
| `MultiCityPassengerDetails` | Multi-city passenger entry | src/ |
| `BookingManagement` | Main PNR management (4000+ lines) | src/ |
| `AgencyPortal` | Agency dashboard | src/agency/ |

### 3. Database Structure

**PNR Fields (Key):**
```
id, pnr, status, customer, contactInfo, route, date,
passengers, segments, remarks, ssrs, ancillaries,
timeLimits, eticket, emd, fareBreakdown, createdAt
```

**Default Remarks:**
- Generated automatically on booking creation
- Now correctly shows: "Customer advised of BS terms and conditions."
- Can be edited by sales staff in Booking Management

---

## 🔧 Technical Details

### Booking Creation Workflow

```javascript
handleBook() in PassengerDetails
    ├─> Validate passengers (no unlinked infants)
    ├─> Generate PNR (6-char: A-Z, 2-9)
    ├─> Build segments array
    ├─> Calculate fares & taxes
    ├─> Build PNR object:
    │   └─> remarks: undefined (uses default)
    └─> POST /pnrs (API) → Store in db.json
```

### Remarks Management

```javascript
// When PNR is first created (no remarks field):
setRemarks(pnrData?.remarks?.length ? pnrData.remarks : defaultRemarks);

// Default Applied:
'Customer advised of BS terms and conditions.'

// Can be edited in BookingManagement:
- Add new remarks
- Delete existing remarks
- Tracked in booking history
```

### Flight Number Fallback

```javascript
// Display flight number with fallback:
seg.flightNumber || `BS0${idx + 1}0`

// Examples:
// Segment 0: BS010 (if not set)
// Segment 1: BS020 (if not set)
// Segment 2: BS030 (if not set)
```

---

## 📈 Key Statistics

| Metric | Value |
|--------|-------|
| BookingManagement.jsx | ~4000 lines |
| State variables | ~30 useState hooks |
| Collapsible sections | 10 sections |
| Ancillary types | 4 types (Baggage, Meals, Seat, Lounge) |
| SSR examples | WCHR (wheelchair), DEAF (deaf passenger) |
| Passenger types | 3 (Adult, Child, Infant) |
| Supported routes | Multi-city (1+ segments) |
| Currency support | 4 types (BDT, USD, EUR, GBP) |

---

## 🚀 Booking Management Features

### Service Management
- ✅ Special Service Requests (SSR)
- ✅ Ancillary services (baggage, meals, seats)
- ✅ Seat map assignment
- ✅ Time limit management

### Financial Operations
- ✅ Fare breakdown display
- ✅ Full/partial refunds
- ✅ EMD (Excess Mileage Document) tracking
- ✅ Currency conversion

### Booking Modifications
- ✅ Reshop Flight (replace one segment in place, same PNR, fare diff + penalty)
- ✅ Remove Flight (refund if ticketed, delete if not)
- ✅ Add Flight (new, separate PNR linked via `parentPnr`; any subset of existing passengers + new ones; no penalty)
- ✅ Booking split (1 PNR → 2 PNRs, Booking-Management-only)
- ✅ Customer transfer
- ✅ Passenger editing (name + DOB required before checkout)

### Administrative
- ✅ Booking history tracking
- ✅ Print options (memo, ticket, PNR)
- ✅ E-ticket generation
- ✅ Document management

---

## 👥 RBAC & Access Control

### User Roles
- **ADMIN**: Full system access
- **SALES**: Create/manage bookings
- **AGENCY**: View own bookings only
- **CORPORATE**: Corporate booking management

### Feature Flags
```
CREATE_BOOKING      - Can create PNRs
VIEW_BOOKINGS       - Can view bookings
MANAGE_BOOKINGS     - Can modify PNRs
CREATE_CUSTOMER     - Can create customers
VIEW_CUSTOMERS      - Can view customer list
VIEW_REPORTS        - Can access reports
CREATE_GROUP_PNR    - Can create group bookings
```

---

## 🔍 Pricing Model

### Base Fares (Per Segment, USD)
```
Adult:    $312
Child:    $250
Infant:   $50
Tax/Person: $40
```

### Ancillary Pricing (BDT)
```
Baggage:  ৳2,000
Meals:    ৳600
Seat:     ৳800
Lounge:   ৳2,500
```

### Currency Support
```
BDT (৳):  1.0x multiplier
USD ($):  110x from BDT
EUR (€):  0.92x
GBP (£):  0.79x
```

---

## 📝 PNR Status Lifecycle

```
BOOKED (Initial)
    ↓
    ├─→ TICKETED (Issue E-ticket)
    │       ↓
    │       ├─→ REFUNDED (Partial/Full)
    │       └─→ PARTIALLY_REFUNDED (Partial)
    │
    ├─→ REFUNDED (Before ticketing)
    │
    ├─→ PENDING (Awaiting payment confirmation)
    │
    └─→ CANCELLED
```

---

## ✅ Verification Checklist

- [x] Fixed airline code: EK → BS
- [x] Updated default remarks string
- [x] Updated flight number fallback
- [x] Verified in BookingManagement.jsx
- [x] Created comprehensive analysis document
- [x] Documented all booking features
- [x] Listed RBAC permissions
- [x] Provided pricing reference
- [x] Created quick reference guide

---

## 📚 Related Documentation

- `BOOKING_MANAGEMENT_ANALYSIS.md` - Comprehensive analysis
- `SRS-SAL.md` - Software Requirements Specification
- `EXECUTIVE_SUMMARY.md` - Executive overview
- `db.json` - Database with sample PNRs

---

## 🔗 Quick Links

- **Booking Flow**: See Section 7 in BOOKING_MANAGEMENT_ANALYSIS.md
- **Data Structure**: See Section 2.3 in BOOKING_MANAGEMENT_ANALYSIS.md
- **Features**: See Section 3 in BOOKING_MANAGEMENT_ANALYSIS.md
- **RBAC Details**: See Section 4 in BOOKING_MANAGEMENT_ANALYSIS.md

---

## 📞 Next Steps

1. **Testing**
   - [ ] Create end-to-end booking test
   - [ ] Verify remarks auto-population
   - [ ] Test flight number display

2. **Optimization**
   - [ ] Split BookingManagement.jsx
   - [ ] Add pagination to PNR list
   - [ ] Implement error boundaries

3. **Enhancement**
   - [ ] Add real-time updates
   - [ ] Improve search/filtering
   - [ ] Create PDF export

---

**Status:** ✅ ANALYSIS COMPLETE  
**Issues Fixed:** 2/2  
**Documentation:** Complete  
**Last Updated:** 2026-09-22 (added Shopping Cart & Checkout quick reference section; corrected Booking Modifications for Add Flight = new PNR, and free add/remove of flights)
