# SOFTWARE REQUIREMENTS SPECIFICATION (SRS)

## Passenger Service System (PSS)

### SAL - Sales & Reservations Module

**Date:** 5th April, 2026
**Version:** draft
**Standard:** IEEE 830 / ISO/IEC/IEEE 29148
**Client:** US-Bangla Airlines

---

## Document Control

| Field | Detail |
|---|---|
| Product | PSS (Passenger Service System) |
| Module Name | SAL - Sales & Reservations |
| Document Version | 1.0 |
| Date | 5th April, 2026 |
| Status | Requirements Analysis Phase |
| Confidentiality | Internal — US-Bangla Airlines |

---

## Requirement Gathering and Documentation

| Role | Name | Designation | Date |
|---|---|---|---|
| Project Manager | | | |
| Prepared By | | | |
| Reviewed By | | | |
| Approved By | | | |

---

## Review Details

| Reviewer Name | Designation | Review Date | Comments |
|---|---|---|---|
| | | | |
| | | | |

---

## Approval Details

| Approver Name | Designation | Approval Date | Signature |
|---|---|---|---|
| | | | |
| | | | |

---

## Revision History

| Version | Date | Author | Change Description |
|---|---|---|---|
| 1.0 | 5th April, 2026 | | Initial draft |
| 1.1 | 22nd September, 2026 | | Added Shopping Cart & Checkout requirement group (SRS-SAL-16.1–16.11) documenting the multi-PNR shopping cart, independent Add-Flight sibling-PNR creation, single combined payment across PNRs, partial/selective checkout, and the Booking ID → Order ID lifecycle. Updated Section 2 sub-module list, Section 3.1 Booking Workflow, and Section 3.4 PNR Lifecycle to reflect the cart-driven, multi-PNR checkout model. Updated Section 4 Summary Table accordingly. |
| | | | |

---

## Release Details

| Version | Release Date | Environment | Released By |
|---|---|---|---|
| | | | |
| | | | |

---

## Table of Contents

1. [Purpose](#1-purpose)
2. [Overview of the Module](#2-overview-of-the-module)
3. [Operational Concepts](#3-operational-concepts)
4. [Functional Requirements Identification](#4-functional-requirements-identification)
5. [Functional Requirements Details](#5-functional-requirements-details)
6. [Non-Functional Requirements](#6-non-functional-requirements)
7. [Missing Requirements / Information or Outstanding Issues](#7-missing-requirements--information-or-outstanding-issues)
8. [Requirement Elicitation Technique and Requirement Provider](#8-requirement-elicitation-technique-and-requirement-provider)
9. [Appendix](#9-appendix)

---

## 1. Purpose

The SAL (Sales & Reservations) module is the core commercial transaction engine of the US-Bangla Airlines Passenger Service System (PSS). It provides end-to-end functionality for flight search, booking creation, passenger management, seat assignment, ancillary services, payment processing, ticketing, refunds, and post-booking PNR management.

This document defines the complete functional and non-functional software requirements for the SAL module. It serves as the authoritative reference for:

- Development teams building the SAL module frontend and backend
- QA teams designing test cases and acceptance criteria
- Product stakeholders validating business rule coverage
- Operations teams at US-Bangla Airlines ensuring workflow alignment

The SAL module supports two interaction modes:

1. **GUI Mode** — A React-based web application with structured forms, seat maps, and dashboards
2. **Terminal Mode** — A command-line interface (PSS Quick Sale Terminal v2.0) for rapid booking operations using airline-standard commands (AV, HE, FOP, etc.)

The module integrates with INV (Inventory), PRI (Pricing), DCS (Departure Control), FFP (Frequent Flyer), and ADM (Administration) modules within the PSS ecosystem.

---

## 2. Overview of the Module

The SAL module encompasses 16 sub-modules that collectively handle the airline sales lifecycle from flight availability search through post-sale management:

| # | Sub-Module | Code | Description |
|---|---|---|---|
| 1 | Flight Search | SAL-FS | Search available flights by route, date, passengers, cabin class, trip type |
| 2 | Flight Selection | SAL-FL | Display and select flights with fare breakdowns per booking class |
| 3 | Customer Selection | SAL-CS | Search existing or create new customer profiles |
| 4 | Passenger Information | SAL-PI | Capture passenger details, types, contact information |
| 5 | Booking Confirmation | SAL-BC | PNR generation, e-ticket issuance, confirmation delivery |
| 6 | Ancillaries | SAL-AN | Interactive seat map, baggage, meals, special service requests, EMD generation |
| 7 | Payment Processing | SAL-PP | Multi-method payment with fare breakdown and currency handling |
| 8 | Booking Management Page | SAL-PM | Central hub for Issue, Print, Refund, Split, Reissue, Update, and Delete Itinerary |
| 9 | Ticketing | SAL-TK | E-ticket issuance, reissuance, exchange, coupon tracking |
| 10 | Refund Processing | SAL-RF | Segment/coupon refund with penalty calculation |
| 11 | Cashbox Management | SAL-CB | Cash operations, deposits, reconciliation, ledger export |
| 12 | Agency Management | SAL-AG | Agency CRUD, commission configuration, credit management |
| 13 | CRM Tracking | SAL-CR | Customer communication events and interaction history |
| 14 | Reports | SAL-RP | Sales, commission, booking, refund, and reconciliation reports |
| 15 | Quick Sale Terminal | SAL-QS | Command-line interface for rapid booking operations |
| 16 | Shopping Cart & Checkout | SAL-CO | Cross-PNR shopping cart, independent Add-Flight, combined and partial checkout, Booking ID/Order ID lifecycle |

### Key Business Entities

- **PNR (Passenger Name Record):** The core booking record containing itinerary, passenger, payment, and service data
- **E-Ticket:** Electronic ticket document issued against a confirmed and paid PNR
- **EMD (Electronic Miscellaneous Document):** Document for ancillary services purchased separately
- **FOP (Form of Payment):** Payment instrument used for a transaction
- **RBD (Reservation Booking Designator):** Single-letter code mapping to a fare class and cabin
- **Booking ID:** A cart-wide identifier (not tied to a single PNR) generated the moment the shopping cart holds any item; shown wherever the pending cart or checkout is referenced prior to payment
- **Order ID:** The same identifier as the Booking ID, relabeled at the moment payment is confirmed; the value never changes, only its label/status does. One Booking ID / Order ID may be shared by several PNRs settled together in one checkout

### Cabin Classes

| RBD | Class Name | Baggage Allowance | Refundability |
|---|---|---|---|
| Y | Economy Flex | 20 kg | Refundable |
| N | Saver | 10 kg | Non-refundable |
| H | Value | 15 kg | Partially Refundable |
| D | Business Flex | 25 kg | Refundable |
| J | Business | 25 kg | Refundable |
| F | First | 30 kg | Refundable |

### Supported Routes

| Route Code | Origin | Destination |
|---|---|---|
| DAC-DXB | Dhaka | Dubai |
| DAC-CXB | Dhaka | Cox's Bazar |
| DAC-JSR | Dhaka | Jessore |
| DAC-SIN | Dhaka | Singapore |
| DAC-ZYL | Dhaka | Sylhet |
| DEL-DAC | Delhi | Dhaka |

---

## 3. Operational Concepts

### 3.1 Booking Workflow

The standard pre-booking workflow follows a pipeline:

```
Flight Search → Flight Selection → Customer Selection → Passenger Information → PNR Generation (Book)
```

After adding the passenger information and clicking the "Book" button, the PNR is generated with a `BOOKED` status, and the **Booking Management Page** appears. 

From then on, the booking management operations are performed sequentially from top to bottom:

```
Booking Management Hub (Top to Bottom):
1. Ancillaries (incorporating Seat Selection, Bags, Meals, SSR)
2. Payment Processing (E-Ticket Issuance)
3. Post-Ticketing Modifications (Issue, Print, Refund, Split, Reissues, Update Itinerary, Delete Itinerary)
```

This top-to-bottom approach ensures flexibility, allowing agents to hold a booking and handle all lifecycle management tasks directly from the central PNR Management view.

Rather than applying each Booking Management action immediately, Ancillaries, SSR add/remove, refunds, reroutes, PNR splits, and newly added flights are queued as Shopping Cart items (SRS-SAL-16.x) and settled at checkout:

```
[Booking Management actions] → added as Cart Items (any mix of PNRs, any mix of item kinds)
        → Cart (Global View across all PNRs, or single-PNR View)
        → agent selects which cart items to pay now (all, or a subset)
        → Complete Payment (one Booking ID settles every selected item,
          across every PNR involved, in a single action)
        → Booking ID is relabeled Order ID; unselected items remain in the
          cart under a freshly generated Booking ID
```

A single checkout can therefore confirm changes to the original PNR and simultaneously create one or more brand-new sibling PNRs (see SRS-SAL-16.4, Add Flight), all sharing one Order ID.

### 3.2 Actor Definitions

| Actor | Description | Access Level |
|---|---|---|
| Sales Agent | US-Bangla Airlines internal sales staff operating the PSS | Full SAL module access |
| Agency User (GSA) | External General Sales Agent booking on behalf of the airline | Booking, ticketing, limited PNR management; no cashbox or agency admin |
| Finance Officer | Internal finance staff managing cashbox, refunds, reconciliation | Cashbox, refund approval, reports, agency deposit management |

### 3.3 Dual-Mode Operation

- **GUI Mode:** React web application with form-based workflows, seat map visualization, dashboards, and report views. Built with React Router v7, Tailwind CSS, and Lucide icons.
- **Terminal Mode (Quick Sale Terminal):** Text-based command interface for experienced agents. Supports AV (availability search), HE (help), CLS (clear screen), EXIT/QUIT commands with Tab autocomplete.

### 3.4 PNR Lifecycle

```
[Created] → [Pending] → [Confirmed] → [Ticketed]
                ↓              ↓              ↓
           [Cancelled]    [Cancelled]    [Refund Requested]
                                              ↓
                                     [Refunded / Partially Refunded]
```

A PNR is not necessarily settled in isolation: any number of PNRs (the original PNR plus every Add-Flight sibling PNR spawned from its cart, see SRS-SAL-16.4) can be ticketed together under one shared Booking ID / Order ID. A given PNR's own record may therefore carry several distinct Booking IDs over its lifetime — one per checkout it was ever part of (its own fare, plus later ancillary/SSR/refund checkouts) — with only its most recent one reflected as the PNR's top-level Booking ID; the full history is reconstructable per SRS-SAL-16.7 and surfaces in PNR Management's Order History (SRS-SAL-16.10) and in Global Search (SRS-SAL-16.11).

### 3.5 Currency and Pricing

- Primary currency: BDT (Bangladeshi Taka)
- Multi-currency support for international routes
- Fare breakdown structure: Base Fare + Taxes (Adult/Child/Infant) + Gateway Fees (1.5%) = Grand Total
- All monetary values stored with 2 decimal precision

---

## 4. Functional Requirements Identification

### Summary Table

| Module Name | Sub Module Name | SRS ID | UI Name |
|---|---|---|---|
| SAL | Flight Search | SRS-SAL-1.1 | Flight Search - Route & Date Input |
| SAL | Flight Search | SRS-SAL-1.2 | Flight Search - Passenger Count Selection |
| SAL | Flight Search | SRS-SAL-1.3 | Flight Search - Cabin Class & Trip Type |
| SAL | Flight Search | SRS-SAL-1.4 | Flight Search - Non-Stop Filter |
| SAL | Flight Search | SRS-SAL-1.5 | Flight Search - Terminal AV Command |
| SAL | Flight Search | SRS-SAL-1.6 | Flight Search - Multi-City Input |
| SAL | Flight Search | SRS-SAL-1.6 | Flight Search - Multi-City Input |
| SAL | Flight Selection | SRS-SAL-2.1 | Flight Selection - Outbound Flight List |
| SAL | Flight Selection | SRS-SAL-2.2 | Flight Selection - Return Flight List |
| SAL | Flight Selection | SRS-SAL-2.3 | Flight Selection - Fare Breakdown per Class |
| SAL | Flight Selection | SRS-SAL-2.4 | Flight Selection - Flight Detail View |
| SAL | Flight Selection | SRS-SAL-2.5 | Flight Selection - Multi-City Selection |
| SAL | Flight Selection | SRS-SAL-2.5 | Flight Selection - Multi-City Selection |
| SAL | Customer Selection | SRS-SAL-3.1 | Customer Selection - Search Existing Customer |
| SAL | Customer Selection | SRS-SAL-3.2 | Customer Selection - Create New Customer |
| SAL | Customer Selection | SRS-SAL-3.3 | Customer Selection - Profile Confirmation |
| SAL | Passenger Information | SRS-SAL-4.1 | Passenger Information - Add Passenger |
| SAL | Passenger Information | SRS-SAL-4.2 | Passenger Information - Passenger Type Assignment |
| SAL | Passenger Information | SRS-SAL-4.3 | Passenger Information - Infant Linking |
| SAL | Passenger Information | SRS-SAL-4.4 | Passenger Information - Contact Details |
| SAL | Ancillaries | SRS-SAL-6.1 | Seat Selection - Interactive Seat Map |
| SAL | Ancillaries | SRS-SAL-6.2 | Seat Selection - Assign Seat to Passenger |
| SAL | Ancillaries | SRS-SAL-6.3 | Seat Selection - Block/Unblock Seat |
| SAL | Ancillaries | SRS-SAL-6.4 | Seat Selection - Reassign Seat |
| SAL | Ancillaries | SRS-SAL-6.5 | Ancillary - Baggage Selection |
| SAL | Ancillaries | SRS-SAL-6.6 | Ancillary - Meal Selection |
| SAL | Ancillaries | SRS-SAL-6.7 | Ancillary - SSR Code Entry |
| SAL | Ancillaries | SRS-SAL-6.8 | Ancillary - Add/Update/Delete Service |
| SAL | Ancillaries | SRS-SAL-6.9 | Ancillary - Separate Payment |
| SAL | Ancillaries | SRS-SAL-6.10 | Ancillary - EMD Generation |
| SAL | Payment Processing | SRS-SAL-7.1 | Payment - Method Selection |
| SAL | Payment Processing | SRS-SAL-7.2 | Payment - Cash Payment |
| SAL | Payment Processing | SRS-SAL-7.3 | Payment - Credit Card Payment |
| SAL | Payment Processing | SRS-SAL-7.4 | Payment - Bank Transfer Payment |
| SAL | Payment Processing | SRS-SAL-7.5 | Payment - Cheque Payment |
| SAL | Payment Processing | SRS-SAL-7.6 | Payment - Fare Breakdown Display |
| SAL | Payment Processing | SRS-SAL-7.7 | Payment - Multi-Currency Handling |
| SAL | Payment Processing | SRS-SAL-7.8 | Payment - FOP Terminal Command |
| SAL | Booking Confirmation | SRS-SAL-5.1 | Booking Confirmation - PNR Generation |
| SAL | Booking Confirmation | SRS-SAL-5.2 | Booking Confirmation - Confirmation Display |
| SAL | Booking Confirmation | SRS-SAL-5.3 | Booking Confirmation - E-Ticket Option |
| SAL | Booking Confirmation | SRS-SAL-5.4 | Booking Confirmation - Print/Download |
| SAL | Booking Confirmation | SRS-SAL-5.5 | Booking Confirmation - Email Delivery |
| SAL | PNR Management | SRS-SAL-8.1 | PNR Management - Global Search |
| SAL | PNR Management | SRS-SAL-8.2 | PNR Management - PNR Status Management |
| SAL | PNR Management | SRS-SAL-8.3 | PNR Management - Modify Passengers |
| SAL | PNR Management | SRS-SAL-8.4 | PNR Management - Modify Seats |
| SAL | PNR Management | SRS-SAL-8.5 | PNR Management - Modify SSR |
| SAL | PNR Management | SRS-SAL-8.6 | PNR Management - PNR Splitting |
| SAL | PNR Management | SRS-SAL-8.7 | PNR Management - PNR Details View |
| SAL | PNR Management | SRS-SAL-8.8 | PNR Management - Create PNR No Ticket |
| SAL | PNR Management | SRS-SAL-8.9 | PNR Management - Group PNR |
| SAL | PNR Management | SRS-SAL-8.10 | PNR Management - Update Itinerary (Reroute) |
| SAL | PNR Management | SRS-SAL-8.11 | PNR Management - Delete Itinerary |
| SAL | PNR Management | SRS-SAL-8.12 | PNR Management - Multi-City Customer Details |
| SAL | PNR Management | SRS-SAL-8.13 | PNR Management - Multi-City Passenger Details |
| SAL | PNR Management | SRS-SAL-8.14 | PNR Management - Multi-City Booking Management |
| SAL | Ticketing | SRS-SAL-9.1 | Ticketing - E-Ticket Issuance |
| SAL | Ticketing | SRS-SAL-9.2 | Ticketing - Ticket Reissuance |
| SAL | Ticketing | SRS-SAL-9.3 | Ticketing - Ticket Exchange |
| SAL | Ticketing | SRS-SAL-9.4 | Ticketing - Coupon Status Tracking |
| SAL | Ticketing | SRS-SAL-9.5 | Ticketing - Ticket Printing |
| SAL | Refund Processing | SRS-SAL-10.1 | Refund - Segment/Coupon Selection |
| SAL | Refund Processing | SRS-SAL-10.2 | Refund - Penalty Calculation |
| SAL | Refund Processing | SRS-SAL-10.3 | Refund - Refund Summary |
| SAL | Refund Processing | SRS-SAL-10.4 | Refund - Confirm and Process |
| SAL | Refund Processing | SRS-SAL-10.5 | Refund - Refundability Rules |
| SAL | Cashbox Management | SRS-SAL-11.1 | Cashbox - Open/Close |
| SAL | Cashbox Management | SRS-SAL-11.2 | Cashbox - Cash In/Out |
| SAL | Cashbox Management | SRS-SAL-11.3 | Cashbox - Deposit with Proof |
| SAL | Cashbox Management | SRS-SAL-11.4 | Cashbox - Transaction Reconciliation |
| SAL | Cashbox Management | SRS-SAL-11.5 | Cashbox - Ledger View & Export |
| SAL | Agency Management | SRS-SAL-12.1 | Agency - Create/Read/Update/Delete |
| SAL | Agency Management | SRS-SAL-12.2 | Agency - Commission Configuration |
| SAL | Agency Management | SRS-SAL-12.3 | Agency - Credit Limit Management |
| SAL | Agency Management | SRS-SAL-12.4 | Agency - Top-Up/Deposit Management |
| SAL | Agency Management | SRS-SAL-12.5 | Agency - Document Management |
| SAL | Agency Management | SRS-SAL-12.6 | Agency - Currency Permissions |
| SAL | CRM Tracking | SRS-SAL-13.1 | CRM - Communication Event Log |
| SAL | CRM Tracking | SRS-SAL-13.2 | CRM - Message Delivery Status |
| SAL | CRM Tracking | SRS-SAL-13.3 | CRM - Interaction History |
| SAL | Reports | SRS-SAL-14.1 | Reports - Sales Report |
| SAL | Reports | SRS-SAL-14.2 | Reports - Commission Report |
| SAL | Reports | SRS-SAL-14.3 | Reports - Booking Statistics |
| SAL | Reports | SRS-SAL-14.4 | Reports - Refund Report |
| SAL | Reports | SRS-SAL-14.5 | Reports - Payment Reconciliation |
| SAL | Reports | SRS-SAL-14.6 | Reports - Export (CSV/Excel/PDF) |
| SAL | Quick Sale Terminal | SRS-SAL-15.1 | Terminal - AV Command (Search) |
| SAL | Quick Sale Terminal | SRS-SAL-15.2 | Terminal - HE Command (Help) |
| SAL | Quick Sale Terminal | SRS-SAL-15.3 | Terminal - CLS Command (Clear) |
| SAL | Quick Sale Terminal | SRS-SAL-15.4 | Terminal - EXIT/QUIT Command |
| SAL | Quick Sale Terminal | SRS-SAL-15.5 | Terminal - Tab Autocomplete |
| SAL | Shopping Cart & Checkout | SRS-SAL-16.1 | Cart - Add Item to Cart |
| SAL | Shopping Cart & Checkout | SRS-SAL-16.2 | Cart - Global Cart View |
| SAL | Shopping Cart & Checkout | SRS-SAL-16.3 | Cart - Single-PNR Cart View |
| SAL | Shopping Cart & Checkout | SRS-SAL-16.4 | Cart - Add Flight (Independent Sibling PNR) |
| SAL | Shopping Cart & Checkout | SRS-SAL-16.5 | Cart - Reshop / Remove Segment |
| SAL | Shopping Cart & Checkout | SRS-SAL-16.6 | Cart - Passenger Completeness Gate |
| SAL | Shopping Cart & Checkout | SRS-SAL-16.7 | Cart - Booking ID / Order ID Lifecycle |
| SAL | Shopping Cart & Checkout | SRS-SAL-16.8 | Cart - Combined Payment Across PNRs |
| SAL | Shopping Cart & Checkout | SRS-SAL-16.9 | Cart - Partial / Selective Checkout |
| SAL | Shopping Cart & Checkout | SRS-SAL-16.10 | Cart - Order History Cross-Linking |
| SAL | Shopping Cart & Checkout | SRS-SAL-16.11 | Global Search - Booking ID / Order ID Lookup |

---

## 5. Functional Requirements Details

---

### SRS-SAL-1.1: Flight Search - Route & Date Input

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-1.1 |
| **SRS Title** | Flight Search - Route & Date Input |
| **Proposed Requirement and Purpose** | The system shall provide origin and destination airport selection fields with autocomplete, and a date picker for departure date (and return date for round-trip). Origin and destination fields shall accept IATA 3-letter airport codes or city names and filter matching results as the user types. The date picker shall not allow selection of past dates. Supported routes: DAC-DXB, DAC-CXB, DAC-JSR, DAC-SIN, DAC-ZYL, DEL-DAC and their reverses. |
| **Acceptance Criteria** | 1. Origin field displays autocomplete suggestions after 1 character typed. 2. Destination field displays autocomplete suggestions after 1 character typed. 3. Selecting an origin auto-focuses the destination field. 4. Date picker defaults to today's date. 5. Past dates are disabled and not selectable. 6. Round-trip selection shows a return date picker. 7. Swap button exchanges origin and destination values. 8. Validation error shown if origin equals destination. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | User is authenticated and has SAL module access. Route master data is loaded. |
| **Business Rules** | BR-1.1.1: Only routes configured in the INV module route master are available for selection. BR-1.1.2: Return date must be equal to or after the departure date. BR-1.1.3: Maximum advance booking period is 361 days from current date. |
| **Post-Conditions** | Origin, destination, and travel date(s) are stored in the booking session. |
| **UI Components** | ComboBox (origin), ComboBox (destination), DatePicker (departure), DatePicker (return), SwapButton, SearchButton |
| **Design Link** | — |
| **Priority** | High |

**Flight Search - Route & Date Input — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Origin | Yes | ComboBox (autocomplete) | IATA airport code or city name with autocomplete suggestions. |
| 2 | Destination | Yes | ComboBox (autocomplete) | IATA airport code or city name with autocomplete suggestions. |
| 3 | Departure Date | Yes | Date Picker | Departure date; must be today or future. |
| 4 | Return Date | No | Date Picker | Return date; required for round-trip. Must be after departure date. |
| 5 | Swap Button | No | Button (icon) | Swaps origin and destination values. |
| 6 | Search Button | Yes | Button | Initiates flight availability search. |

---

### SRS-SAL-1.2: Flight Search - Passenger Count Selection

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-1.2 |
| **SRS Title** | Flight Search - Passenger Count Selection |
| **Proposed Requirement and Purpose** | The system shall provide numeric selectors for adult, child, and infant passenger counts. These counts determine the fare calculation basis and seat availability check. |
| **Acceptance Criteria** | 1. Adult count defaults to 1 and has a minimum of 1 and maximum of 9. 2. Child count defaults to 0 with range 0-8. 3. Infant count defaults to 0 with range 0 to current adult count. 4. Total passengers (adults + children) shall not exceed 9 per booking. 5. Infant count shall not exceed adult count (1 infant per adult). 6. Changing adult count downward auto-reduces infant count if it exceeds new adult count. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Route and date have been entered or the user is on the search form. |
| **Business Rules** | BR-1.2.1: At least 1 adult is required per booking. BR-1.2.2: Each infant must be linked to exactly one adult. BR-1.2.3: Children are aged 2-11; infants are aged 0-1. |
| **Post-Conditions** | Passenger counts are stored in the booking session. |
| **UI Components** | NumberStepper (adults), NumberStepper (children), NumberStepper (infants), PassengerSummaryLabel |
| **Design Link** | — |
| **Priority** | High |

**Flight Search - Passenger Count Selection — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Adults | Yes | Number Stepper | Adult count (12+ years). Minimum 1, maximum 9. |
| 2 | Children | No | Number Stepper | Child count (2–11 years). Maximum 9. |
| 3 | Infants | No | Number Stepper | Infant count (under 2 years). Cannot exceed adult count. |
| 4 | Passenger Summary | Yes | Display (label) | Shows total passenger summary (e.g., "2 Adults, 1 Child"). |

---

### SRS-SAL-1.3: Flight Search - Cabin Class & Trip Type

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-1.3 |
| **SRS Title** | Flight Search - Cabin Class & Trip Type Selection |
| **Proposed Requirement and Purpose** | The system shall allow the user to select a cabin class (Economy, Business, First, Premium Economy) and a trip type (One-Way, Round-Trip). The selected cabin class filters the availability results to matching RBDs. |
| **Acceptance Criteria** | 1. Cabin class dropdown displays: Economy, Business, First, Premium Economy. 2. Default cabin class is Economy. 3. Trip type toggle displays: One-Way, Round-Trip. 4. Default trip type is One-Way. 5. Selecting Round-Trip enables the return date picker. 6. Selecting One-Way hides the return date picker and clears any return date value. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Search form is displayed. |
| **Business Rules** | BR-1.3.1: Economy maps to RBDs Y, N, H. Business maps to D, J. First maps to F. BR-1.3.2: Premium Economy availability depends on aircraft configuration in INV module. |
| **Post-Conditions** | Cabin class and trip type are stored in the booking session. |
| **UI Components** | Select (cabin class), RadioGroup (trip type) |
| **Design Link** | — |
| **Priority** | High |

**Flight Search - Cabin Class & Trip Type — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Cabin Class | Yes | Dropdown | Options: Economy, Premium Economy, Business, First. |
| 2 | Trip Type | Yes | Radio Group | Options: One-Way, Round Trip, Multi-City. |

---

### SRS-SAL-1.4: Flight Search - Non-Stop Filter

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-1.4 |
| **SRS Title** | Flight Search - Non-Stop Filter |
| **Proposed Requirement and Purpose** | The system shall provide a toggle to filter search results to only display direct (non-stop) flights. When enabled, connecting flights are excluded from results. |
| **Acceptance Criteria** | 1. Non-stop filter is displayed as a checkbox/toggle. 2. Default state is unchecked (show all flights). 3. When checked, only flights with 0 stops are displayed. 4. When unchecked, all flights (direct and connecting) are displayed. 5. Filter applies immediately without requiring a new search submission. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Search results are displayed. |
| **Business Rules** | BR-1.4.1: Non-stop is defined as a flight with exactly 0 intermediate stops. |
| **Post-Conditions** | Flight result list is filtered accordingly. |
| **UI Components** | Toggle (non-stop filter) |
| **Design Link** | — |
| **Priority** | Medium |

**Flight Search - Non-Stop Filter — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Non-Stop Filter | No | Toggle | Filters results to show only direct/non-stop flights. |

---

### SRS-SAL-1.5: Flight Search - Terminal AV Command

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-1.5 |
| **SRS Title** | Flight Search - Terminal AV Command |
| **Proposed Requirement and Purpose** | The Quick Sale Terminal shall support the AV command for flight availability search. Format: `AV DAC DXB 15APR Y` (origin, destination, date, class). The system parses the command, queries availability from INV, and displays results in a tabular text format. |
| **Acceptance Criteria** | 1. `AV` followed by valid origin, destination, date, and optional class returns availability. 2. Date format accepted: DDMMM (e.g., 15APR). 3. If class is omitted, all classes are returned. 4. Invalid airport code returns error: "INVALID CITY PAIR". 5. Past date returns error: "INVALID DATE". 6. Results display: flight number, departure time, arrival time, aircraft type, available seats per class. 7. "NO FLIGHTS AVAILABLE" message when no results match. |
| **Actors** | Sales Agent |
| **Pre-Conditions** | Quick Sale Terminal is open. User is authenticated. |
| **Business Rules** | BR-1.5.1: AV command queries real-time inventory from the INV module. BR-1.5.2: Results are sorted by departure time ascending. |
| **Post-Conditions** | Availability results are displayed in the terminal output area. |
| **UI Components** | TerminalInput, TerminalOutput (monospace text display) |
| **Design Link** | — |
| **Priority** | High |

**Flight Search - Terminal AV Command — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Terminal Input | Yes | Text Input (monospace) | Command-line input for AV (availability) commands. |
| 2 | Terminal Output | Yes | Display (monospace) | Formatted response output from the AV command. |

---


### SRS-SAL-1.6: Flight Search - Multi-City Input

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-1.6 |
| **SRS Title** | Flight Search - Multi-City Input |
| **Proposed Requirement and Purpose** | The system shall support a multi-city search option allowing users to sequentially add up to 4 consecutive segments with different origins and destinations per segment. |
| **Acceptance Criteria** | 1. Selecting Multi-City unhides the multi-segment input form. 2. A default of 2 segments is shown. 3. User can "Add Segment" up to 4 segments. 4. Validation: Each segment date must be strictly >= previous segment date. 5. Search executes across all legs simultaneously. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Trip type is selected as Multi-City. |
| **Business Rules** | BR-1.6.1: Multi-City is limited to a maximum of 4 legs due to INV module constraints. |
| **Post-Conditions** | Multi-segment route is requested and cached. |
| **UI Components** | MultiCityForm, AddSegmentButton, RemoveSegmentButton |
| **Design Link** | — |
| **Priority** | High |

**Flight Search - Multi-City Input — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Segment N Origin | Yes | ComboBox | Origin for leg N. |
| 2 | Segment N Dest | Yes | ComboBox | Dest for leg N. |
| 3 | Segment Date | Yes | DatePicker | Date for leg N. |

---


### SRS-SAL-1.6: Flight Search - Multi-City Input

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-1.6 |
| **SRS Title** | Flight Search - Multi-City Input |
| **Proposed Requirement and Purpose** | The system shall support a multi-city search option allowing users to sequentially add up to 4 consecutive segments with different origins and destinations per segment. |
| **Acceptance Criteria** | 1. Selecting Multi-City unhides the multi-segment input form. 2. A default of 2 segments is shown. 3. User can "Add Segment" up to 4 segments. 4. Validation: Each segment date must be strictly >= previous segment date. 5. Search executes across all legs simultaneously. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Trip type is selected as Multi-City. |
| **Business Rules** | BR-1.6.1: Multi-City is limited to a maximum of 4 legs due to INV module constraints. |
| **Post-Conditions** | Multi-segment route is requested and cached. |
| **UI Components** | MultiCityForm, AddSegmentButton, RemoveSegmentButton |
| **Design Link** | — |
| **Priority** | High |

**Flight Search - Multi-City Input — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Segment N Origin | Yes | ComboBox | Origin for leg N. |
| 2 | Segment N Dest | Yes | ComboBox | Dest for leg N. |
| 3 | Segment Date | Yes | DatePicker | Date for leg N. |

---

### SRS-SAL-2.1: Flight Selection - Outbound Flight List

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-2.1 |
| **SRS Title** | Flight Selection - Outbound Flight List |
| **Proposed Requirement and Purpose** | The system shall display a list of available outbound flights based on the search criteria. Each flight card shows flight number, airline logo, departure/arrival times, flight duration, number of stops, and available fare classes with prices. The user selects one outbound flight to proceed. |
| **Acceptance Criteria** | 1. Flight list displays all matching outbound flights from the search. 2. Each flight card shows: flight number, departure time, arrival time, duration, stops count, aircraft type. 3. Fare classes are displayed as selectable options within each flight card. 4. Sold-out classes are shown as disabled with "Sold Out" label. 5. Selecting a fare class highlights it and updates the fare summary. 6. Flights are sorted by departure time ascending by default. 7. User can re-sort by price (lowest first) or duration (shortest first). |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Flight search has been executed with valid parameters. INV module has returned availability data. |
| **Business Rules** | BR-2.1.1: Only flights with at least 1 available seat in any class are displayed. BR-2.1.2: Fare prices are retrieved from the PRI module based on route, class, and date. BR-2.1.3: If no outbound flights are available, display "No flights available for the selected route and date." |
| **Post-Conditions** | Selected outbound flight and fare class are stored in the booking session. |
| **UI Components** | FlightCard (repeating), FareClassSelector, SortDropdown, NoResultsMessage |
| **Design Link** | — |
| **Priority** | High |

**Flight Selection - Outbound Flight List — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Flight Card | Yes | Display (repeating card) | One per available flight showing: flight number, departure/arrival time, duration, stops, aircraft type. |
| 2 | Fare Class Selector | Yes | Radio/Button Group (per card) | Selectable fare classes with price per passenger type. |
| 3 | Sort Dropdown | No | Dropdown | Sort by: Price, Departure Time, Duration. |
| 4 | No Results Message | No | Display (empty state) | Shown when no flights match the search criteria. |

---

### SRS-SAL-2.2: Flight Selection - Return Flight List

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-2.2 |
| **SRS Title** | Flight Selection - Return Flight List |
| **Proposed Requirement and Purpose** | For round-trip bookings, the system shall display a list of available return flights after the user selects an outbound flight. The return flight list behaves identically to the outbound list but filters to the return date and reversed route. |
| **Acceptance Criteria** | 1. Return flight list is displayed only for round-trip bookings. 2. Return flights are filtered to the return date and reverse route (destination → origin). 3. All outbound flight card features apply to return flights. 4. User must select a return flight before proceeding. 5. Return flight departure time must be after outbound flight arrival time if same-day. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Trip type is round-trip. Outbound flight has been selected. |
| **Business Rules** | BR-2.2.1: Return route is automatically the reverse of the outbound route. BR-2.2.2: Minimum connection time between outbound arrival and return departure is validated. |
| **Post-Conditions** | Selected return flight and fare class are stored in the booking session. |
| **UI Components** | FlightCard (repeating), FareClassSelector, SortDropdown |
| **Design Link** | — |
| **Priority** | High |

**Flight Selection - Return Flight List — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Flight Card | Yes | Display (repeating card) | Same format as outbound; one per available return flight. |
| 2 | Fare Class Selector | Yes | Radio/Button Group (per card) | Selectable fare classes with price per passenger type. |
| 3 | Sort Dropdown | No | Dropdown | Sort by: Price, Departure Time, Duration. |

---

### SRS-SAL-2.3: Flight Selection - Fare Breakdown per Class

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-2.3 |
| **SRS Title** | Flight Selection - Fare Breakdown per Class |
| **Proposed Requirement and Purpose** | The system shall display a detailed fare breakdown when a user selects a fare class. The breakdown includes base fare, taxes per passenger type, gateway fees, and total fare. This enables the agent to communicate the full cost to the customer before proceeding. |
| **Acceptance Criteria** | 1. Clicking a fare class expands a fare breakdown panel. 2. Breakdown shows: Base Fare (per adult), Base Fare (per child), Base Fare (per infant). 3. Tax breakdown shows per-passenger-type taxes. 4. Gateway fee of 1.5% is calculated and displayed. 5. Net Total (before gateway fee) and Grand Total (after gateway fee) are displayed. 6. Fare breakdown updates dynamically when passenger counts change. 7. Currency symbol (BDT or applicable currency) is displayed with all amounts. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | At least one fare class has been selected on a flight. |
| **Business Rules** | BR-2.3.1: Child fare is a percentage of adult fare as defined in PRI module. BR-2.3.2: Infant (lap) fare is a percentage of adult fare as defined in PRI module. BR-2.3.3: Gateway fee = 1.5% of (Base Fare + Taxes). BR-2.3.4: All monetary values are rounded to 2 decimal places. |
| **Post-Conditions** | Fare breakdown is visible to the user. Total fare is stored in the booking session. |
| **UI Components** | FareBreakdownPanel, CurrencyDisplay, TotalSummary |
| **Design Link** | — |
| **Priority** | High |

**Flight Selection - Fare Breakdown per Class — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Fare Breakdown Panel | Yes | Display (panel) | Shows base fare, taxes, fees per passenger type. |
| 2 | Currency Display | Yes | Display (text) | Active currency code and symbol. |
| 3 | Total Summary | Yes | Display (highlight) | Grand total for all passengers across all segments. |

---

### SRS-SAL-2.4: Flight Selection - Flight Detail View

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-2.4 |
| **SRS Title** | Flight Selection - Flight Detail View |
| **Proposed Requirement and Purpose** | The system shall provide a detail view for each flight showing full flight information including departure/arrival airports with terminal info, flight duration, number of stops with stop details, aircraft type, and operating airline. |
| **Acceptance Criteria** | 1. Detail view is accessible via an expand/info button on each flight card. 2. Displays: departure airport name and code, arrival airport name and code, scheduled departure time, scheduled arrival time, total flight duration, aircraft type (e.g., Dash 8-Q400, Boeing 737-800). 3. For connecting flights: shows stop airport, layover duration, and connection flight number. 4. Operating airline is displayed when different from marketing airline. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Flight list is displayed. |
| **Business Rules** | BR-2.4.1: Flight details are sourced from the INV module schedule data. |
| **Post-Conditions** | No state change; informational display only. |
| **UI Components** | FlightDetailPanel, AirportDisplay, AircraftBadge, TimelineView |
| **Design Link** | — |
| **Priority** | Medium |

**Flight Selection - Flight Detail View — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Flight Number | Yes | Display (text) | Flight identifier. |
| 2 | Departure Airport | Yes | Display (text) | Origin airport name and code. |
| 3 | Arrival Airport | Yes | Display (text) | Destination airport name and code. |
| 4 | Departure Time | Yes | Display (text) | Scheduled departure time. |
| 5 | Arrival Time | Yes | Display (text) | Scheduled arrival time. |
| 6 | Duration | Yes | Display (text) | Total flight duration. |
| 7 | Aircraft Type | Yes | Display (badge) | Aircraft type code. |
| 8 | Stops | Yes | Display (text) | Number of stops and layover details. |

---


### SRS-SAL-2.5: Flight Selection - Multi-City Selection

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-2.5 |
| **SRS Title** | Flight Selection - Multi-City Selection |
| **Proposed Requirement and Purpose** | The system shall present flight results segment-by-segment for a multi-city search, storing the selected flight for each leg before evaluating total fare. |
| **Acceptance Criteria** | 1. Multi-City results show "Segment 1 of N" selection flow. 2. Agent must select a flight and class for Leg 1 to proceed to Leg 2. 3. Total fare breakdown updates dynamically, combining the multi-leg fare calculations. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Multi-City search initiated. |
| **Business Rules** | BR-2.5.1: Fare combination logic uses PRI multi-sector point-to-point addition rules. |
| **Post-Conditions** | All legs are selected and added to booking. |
| **UI Components** | SegmentTabs, CombinedFareSummary Panel |
| **Design Link** | — |
| **Priority** | High |

---


### SRS-SAL-2.5: Flight Selection - Multi-City Selection

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-2.5 |
| **SRS Title** | Flight Selection - Multi-City Selection |
| **Proposed Requirement and Purpose** | The system shall present flight results segment-by-segment for a multi-city search, storing the selected flight for each leg before evaluating total fare. |
| **Acceptance Criteria** | 1. Multi-City results show "Segment 1 of N" selection flow. 2. Agent must select a flight and class for Leg 1 to proceed to Leg 2. 3. Total fare breakdown updates dynamically, combining the multi-leg fare calculations. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Multi-City search initiated. |
| **Business Rules** | BR-2.5.1: Fare combination logic uses PRI multi-sector point-to-point addition rules. |
| **Post-Conditions** | All legs are selected and added to booking. |
| **UI Components** | SegmentTabs, CombinedFareSummary Panel |
| **Design Link** | — |
| **Priority** | High |

---

### SRS-SAL-3.1: Customer Selection - Search Existing Customer

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-3.1 |
| **SRS Title** | Customer Selection - Search Existing Customer |
| **Proposed Requirement and Purpose** | The system shall allow the agent to search for an existing customer by name, phone number, email, or customer ID. Search results display matching customer profiles for selection. This avoids duplicate customer records and links bookings to existing profiles. |
| **Acceptance Criteria** | 1. Search field accepts: full name, partial name, phone number, email address, customer ID. 2. Search executes on button click or Enter key press. 3. Results display in a table: Customer ID, Name, Phone, Email, Loyalty Tier. 4. Clicking a result selects that customer for the booking. 5. "No results found" message displayed when no match exists. 6. Minimum 2 characters required before search executes. 7. Results are paginated if more than 20 matches. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Flight selection is complete. |
| **Business Rules** | BR-3.1.1: Search is case-insensitive. BR-3.1.2: Phone number search matches with or without country code prefix. |
| **Post-Conditions** | Selected customer profile is linked to the booking session. |
| **UI Components** | SearchInput, CustomerResultsTable, Pagination |
| **Design Link** | — |
| **Priority** | High |

**Customer Selection - Search Existing Customer — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Search Input | Yes | Text Input | Search by name, email, phone, or customer ID. |
| 2 | Customer Results Table | Yes | Display (data table) | Columns: Name, Email, Phone, Customer ID, Loyalty Status. |
| 3 | Pagination Controls | No | Display (pagination) | Page navigation for large result sets. |

---

### SRS-SAL-3.2: Customer Selection - Create New Customer

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-3.2 |
| **SRS Title** | Customer Selection - Create New Customer |
| **Proposed Requirement and Purpose** | The system shall allow the agent to create a new customer profile if no existing match is found. The form captures: first name, last name, date of birth, gender, nationality, phone number, email address, and passport/ID details. |
| **Acceptance Criteria** | 1. "Create New Customer" button is available on the customer search screen. 2. Form fields: First Name (required), Last Name (required), Date of Birth (required), Gender (required), Nationality, Phone (required), Email, Passport Number, Passport Expiry Date, Country of Issue. 3. Phone number validates format (country code + number). 4. Email validates standard email format. 5. Passport expiry date must be at least 6 months from the travel date for international routes. 6. Form submit creates the customer record and auto-selects it for the booking. 7. Duplicate detection: warn if phone or email already exists in the system. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Customer search returned no suitable results or agent chose to create new. |
| **Business Rules** | BR-3.2.1: Customer ID is auto-generated in format CUS-XXXXXXXX. BR-3.2.2: For international routes (DAC-DXB, DAC-SIN, DEL-DAC), passport details are mandatory. BR-3.2.3: Duplicate phone/email triggers a warning, not a block. |
| **Post-Conditions** | New customer record is persisted. Customer is linked to the booking session. |
| **UI Components** | CustomerForm, FormField (various types), DuplicateWarningDialog, SubmitButton |
| **Design Link** | — |
| **Priority** | High |

**Customer Selection - Create New Customer — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | First Name | Yes | Text Input | Customer first name. |
| 2 | Last Name | Yes | Text Input | Customer last name. |
| 3 | Email | Yes | Text Input | Email address; validated for format. Duplicate warning if exists. |
| 4 | Phone | Yes | Text Input | Primary phone number. |
| 5 | Gender | No | Dropdown | Options: Male, Female, Other. |
| 6 | Date of Birth | No | Date Picker | Customer date of birth. |
| 7 | Address | No | Text Area | Full address. |
| 8 | Nationality | No | Dropdown | Country of nationality. |
| 9 | Submit Button | Yes | Button | Creates the customer record after validation. |
| 10 | Duplicate Warning | No | Display (dialog) | Shown if a matching customer already exists. |

---

### SRS-SAL-3.3: Customer Selection - Profile Confirmation

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-3.3 |
| **SRS Title** | Customer Selection - Profile Confirmation |
| **Proposed Requirement and Purpose** | The system shall display the selected customer's profile summary for agent confirmation before proceeding. This ensures the correct customer is linked to the booking. |
| **Acceptance Criteria** | 1. Profile summary card displays: Customer ID, Full Name, Date of Birth, Phone, Email, Loyalty Tier (if applicable), Past Booking Count. 2. "Confirm" button proceeds to passenger information step. 3. "Change" button returns to customer search. 4. If the customer has an FFP membership, the tier and points balance are displayed. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | A customer has been selected (existing or newly created). |
| **Business Rules** | BR-3.3.1: FFP data is fetched from the FFP module if membership exists. |
| **Post-Conditions** | Customer is confirmed for the booking session. Workflow proceeds to passenger information. |
| **UI Components** | CustomerProfileCard, ConfirmButton, ChangeButton, LoyaltyBadge |
| **Design Link** | — |
| **Priority** | Medium |

**Customer Selection - Profile Confirmation — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Customer Name | Yes | Display (text) | Full name of the selected customer. |
| 2 | Contact Details | Yes | Display (text) | Email and phone. |
| 3 | Loyalty Badge | No | Display (badge) | FFP tier badge if the customer is a loyalty member. |
| 4 | Confirm Button | Yes | Button | Confirms the selected customer and proceeds. |
| 5 | Change Button | Yes | Button | Returns to customer search to select a different customer. |

---

### SRS-SAL-4.1: Passenger Information - Add Passenger

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-4.1 |
| **SRS Title** | Passenger Information - Add Passenger |
| **Proposed Requirement and Purpose** | The system shall allow the agent to add passenger details in the format: `-1LASTNAME/FIRSTNAME TITLE`. Each passenger entry captures surname, given name, and title (MR, MRS, MS, MSTR, MISS). The number of passenger entries must match the counts specified in the search. |
| **Acceptance Criteria** | 1. Passenger entry form displays one row per passenger based on the counts from search (adults + children + infants). 2. Each row has fields: Last Name (required), First Name (required), Title (required, dropdown: MR/MRS/MS/MSTR/MISS). 3. Typing format `-1LASTNAME/FIRSTNAME TITLE` in a quick-entry field auto-populates the structured fields. 4. Validation: Last name and first name must contain only alphabetic characters, hyphens, and spaces. 5. All passenger rows must be completed before proceeding. 6. Passenger order matches: adults first, then children, then infants. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Customer selection is confirmed. Passenger counts are defined. |
| **Business Rules** | BR-4.1.1: Names must match travel document (passport/NID) exactly. BR-4.1.2: Maximum name length: 50 characters per field. BR-4.1.3: The quick-entry format `-1LASTNAME/FIRSTNAME TITLE` is supported for terminal-experienced agents. |
| **Post-Conditions** | Passenger records are created in the booking session. |
| **UI Components** | PassengerForm (repeating), QuickEntryInput, NameField, TitleSelect |
| **Design Link** | — |
| **Priority** | High |

**Passenger Information - Add Passenger — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Title | Yes | Dropdown | Options: Mr, Mrs, Ms, Mstr, Miss. |
| 2 | First Name | Yes | Text Input | Passenger given name. |
| 3 | Last Name | Yes | Text Input | Passenger surname. |
| 4 | Quick Entry Input | No | Text Input | Rapid entry format (e.g., "KHAN/RAHIM MR") that auto-populates name and title fields. |

---

### SRS-SAL-4.2: Passenger Information - Passenger Type Assignment

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-4.2 |
| **SRS Title** | Passenger Information - Passenger Type Assignment |
| **Proposed Requirement and Purpose** | The system shall assign a passenger type to each passenger. Types: Adult (ADT), Child Female (CHD-F), Child Male (CHD-M), Infant Lap (INF-L), Infant Seat (INF-S). The type determines fare calculation, seat requirements, and service eligibility. |
| **Acceptance Criteria** | 1. Each passenger row displays a type selector pre-filled based on the search count allocation. 2. Adult type is automatically assigned to the first N passengers (where N = adult count). 3. Child passengers show gender selection (Female/Male). 4. Infant passengers show sub-type selection (Lap/Seat). 5. Infant Lap does not consume a seat; Infant Seat does. 6. Date of birth is validated against the type: Adult >= 12 years, Child 2-11 years, Infant 0-1 year at date of travel. 7. Type change is allowed before booking confirmation. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Passenger names have been entered. |
| **Business Rules** | BR-4.2.1: Fare calculation uses the assigned passenger type. BR-4.2.2: Age validation is computed against the departure date, not current date. BR-4.2.3: Infant Seat counts as a regular seat for availability purposes. |
| **Post-Conditions** | Each passenger has an assigned and validated type. |
| **UI Components** | PassengerTypeSelect, GenderRadio (child), InfantSubTypeRadio, DateOfBirthPicker |
| **Design Link** | — |
| **Priority** | High |

**Passenger Information - Passenger Type Assignment — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Passenger Type | Yes | Dropdown | Options: Adult, Child, Infant. |
| 2 | Gender | Yes | Radio Group | Options: Male, Female. Required for children. |
| 3 | Date of Birth | Yes | Date Picker | Required for child and infant passengers; validates age against type. |
| 4 | Infant Sub-Type | No | Radio Group | Options: Infant with Seat, Infant on Lap. Shown only for infant type. |

---

### SRS-SAL-4.3: Passenger Information - Infant Linking

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-4.3 |
| **SRS Title** | Passenger Information - Infant Linking |
| **Proposed Requirement and Purpose** | The system shall require each infant to be linked to exactly one adult passenger. Infant Lap passengers share the adult's seat; Infant Seat passengers get their own seat. The linking determines the associated adult for safety and service purposes. |
| **Acceptance Criteria** | 1. Each infant row displays a dropdown of available adult passengers for linking. 2. An adult can be linked to at most 1 infant. 3. The system prevents proceeding if any infant is unlinked. 4. Linked adult name is displayed next to the infant's name. 5. Re-linking (changing the adult) is allowed before confirmation. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | At least one infant and one adult passenger exist in the booking. |
| **Business Rules** | BR-4.3.1: One adult may be linked to at most one infant. BR-4.3.2: Infant Lap passengers do not require a separate seat assignment. BR-4.3.3: If an adult is removed from the booking, any linked infant must be re-linked or removed. |
| **Post-Conditions** | All infants are linked to their respective adults. |
| **UI Components** | InfantLinkDropdown, LinkedAdultLabel |
| **Design Link** | — |
| **Priority** | High |

**Passenger Information - Infant Linking — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Linked Adult | Yes | Dropdown | Lists adults in the booking; selects which adult the infant is associated with. |
| 2 | Linked Adult Label | Yes | Display (text) | Shows the currently linked adult's name on the infant row. |

---

### SRS-SAL-4.4: Passenger Information - Contact Details

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-4.4 |
| **SRS Title** | Passenger Information - Contact Details |
| **Proposed Requirement and Purpose** | The system shall capture contact details for the booking: primary contact phone number and email address. These are used for booking notifications, schedule changes, and disruption alerts. |
| **Acceptance Criteria** | 1. Contact email field is required and validates standard email format. 2. Contact phone field is required and accepts international format with country code. 3. Contact details default to the selected customer's phone and email but can be overridden. 4. At least one phone number is mandatory. 5. Multiple phone numbers can be added (up to 3). |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | At least one passenger has been added. |
| **Business Rules** | BR-4.4.1: Contact details are stored at the PNR level, not per passenger. BR-4.4.2: The primary contact receives all booking-related communications. |
| **Post-Conditions** | Contact details are stored in the booking session. |
| **UI Components** | EmailInput, PhoneInput (repeating, max 3), AddPhoneButton |
| **Design Link** | — |
| **Priority** | High |

**Passenger Information - Contact Details — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Email | Yes | Text Input | Contact email address for the booking. |
| 2 | Phone Numbers | Yes | Text Input (repeating, max 3) | Contact phone numbers; at least one required. |
| 3 | Add Phone Button | No | Button | Adds an additional phone number field (up to 3). |

---

### SRS-SAL-5.1: Booking Confirmation - PNR Generation

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-5.1 |
| **SRS Title** | Booking Confirmation - PNR Generation |
| **Proposed Requirement and Purpose** | The system shall automatically generate a unique PNR (Passenger Name Record) after entering passenger details and clicking 'Book', placing the itinerary on hold. The PNR is a 6-character alphanumeric code that serves as the booking reference. |
| **Acceptance Criteria** | 1. PNR is auto-generated immediately after passenger details are saved. 2. PNR format: 6 uppercase alphanumeric characters (e.g., A1B2C3). 3. PNR is unique across the entire system. 4. PNR is prominently displayed on the confirmation screen. 5. PNR is included in all booking-related communications. 6. PNR generation takes less than 2 seconds. |
| **Actors** | System (automated upon payment) |
| **Pre-Conditions** | Passenger details have been saved from the search flow. |
| **Business Rules** | BR-8.1.1: PNR codes exclude ambiguous characters (0/O, 1/I/L) to avoid confusion. BR-8.1.2: PNR is immutable once generated; it does not change through the booking lifecycle. BR-8.1.3: PNR data is stored with all booking details: itinerary, passengers, payments, services. |
| **Post-Conditions** | PNR record is created and persisted. Booking status is set to "Confirmed" (or "Pending" if payment verification required). |
| **UI Components** | PNRDisplayBadge (large, copyable) |
| **Design Link** | — |
| **Priority** | High |

**Booking Confirmation - PNR Generation — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | PNR Display | Yes | Display (large badge, copyable) | Generated PNR code displayed prominently with copy-to-clipboard action. |

---

### SRS-SAL-5.2: Booking Confirmation - Confirmation Display

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-5.2 |
| **SRS Title** | Booking Confirmation - Confirmation Display |
| **Proposed Requirement and Purpose** | The system shall display a comprehensive booking confirmation screen summarizing all booking details: PNR, itinerary, passenger list, seat assignments, ancillary services, payment summary, and booking status. |
| **Acceptance Criteria** | 1. Confirmation screen shows: PNR (prominently), Booking Status, Booking Date/Time. 2. Itinerary section: flight number, route, date, departure/arrival times, class, per segment. 3. Passenger section: name, type, seat, SSR codes per passenger. 4. Payment section: method, amount, transaction reference, currency. 5. Services section: baggage, meals, SSR per passenger. 6. Contact section: email, phone number(s). 7. All sections are collapsible/expandable. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | PNR has been generated. |
| **Business Rules** | BR-8.2.1: Confirmation display is read-only; modifications go through PNR Management. |
| **Post-Conditions** | None; display only. |
| **UI Components** | ConfirmationPage, ItineraryCard, PassengerTable, PaymentSummaryCard, ServicesCard, ContactCard |
| **Design Link** | — |
| **Priority** | High |

**Booking Confirmation - Confirmation Display — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Itinerary Card | Yes | Display (card) | Flight details for all segments. |
| 2 | Passenger Table | Yes | Display (table) | All passengers with type, seat, and SSR. |
| 3 | Payment Summary Card | Yes | Display (card) | Payment method, amount, and status. |
| 4 | Services Card | Yes | Display (card) | Ancillary services booked (baggage, meals, SSR). |
| 5 | Contact Card | Yes | Display (card) | Booking contact email and phone. |

---

### SRS-SAL-5.3: Booking Confirmation - E-Ticket Option

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-5.3 |
| **SRS Title** | Booking Confirmation - E-Ticket Option |
| **Proposed Requirement and Purpose** | The system shall provide an option to immediately issue an e-ticket from the booking confirmation screen. If the payment is fully confirmed, the agent can issue the e-ticket with one click. |
| **Acceptance Criteria** | 1. "Issue E-Ticket" button is displayed on the confirmation screen. 2. Button is enabled only when payment status is "Confirmed" or "Cleared". 3. Button is disabled with tooltip "Payment pending verification" for unverified payments. 4. Clicking issues e-tickets for all passengers (SRS-SAL-9.1). 5. After issuance, button changes to "View E-Ticket". |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | PNR is confirmed. Payment is verified/cleared. |
| **Business Rules** | BR-8.3.1: E-ticket issuance is only allowed for fully paid bookings. BR-8.3.2: Issuing e-ticket transitions PNR status to "Ticketed". |
| **Post-Conditions** | E-tickets are issued for all passengers. PNR status changes to "Ticketed". |
| **UI Components** | IssueETicketButton, ViewETicketButton, PendingPaymentTooltip |
| **Design Link** | — |
| **Priority** | High |

**Booking Confirmation - E-Ticket Option — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Issue E-Ticket Button | Yes | Button | Issues electronic ticket(s) for the booking. |
| 2 | View E-Ticket Button | No | Button | Opens the e-ticket document for viewing. |
| 3 | Pending Payment Tooltip | No | Display (tooltip) | Shown when ticketing is blocked due to pending payment. |

---

### SRS-SAL-5.4: Booking Confirmation - Print/Download

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-5.4 |
| **SRS Title** | Booking Confirmation - Print/Download |
| **Proposed Requirement and Purpose** | The system shall allow the agent to print or download the booking confirmation and/or e-ticket as a PDF document. The PDF contains all booking details in a formatted layout with the US-Bangla Airlines branding. |
| **Acceptance Criteria** | 1. "Print" button opens the browser print dialog with a print-optimized view. 2. "Download PDF" button generates and downloads a PDF file. 3. PDF filename format: `USBG_[PNR]_Confirmation.pdf` or `USBG_[PNR]_ETicket.pdf`. 4. PDF includes: airline logo, PNR, itinerary, passenger details, payment summary, terms & conditions. 5. PDF generation completes within 5 seconds. 6. Both options are available for confirmation and e-ticket views. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Booking confirmation or e-ticket screen is displayed. |
| **Business Rules** | BR-8.4.1: PDF template is configured in the ADM module. BR-8.4.2: Print/download actions are logged for audit. |
| **Post-Conditions** | PDF is generated and delivered to the agent (print or download). |
| **UI Components** | PrintButton, DownloadPDFButton |
| **Design Link** | — |
| **Priority** | Medium |

**Booking Confirmation - Print/Download — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Print Button | Yes | Button (Printer icon) | Prints the booking confirmation / itinerary receipt. |
| 2 | Download PDF Button | Yes | Button | Downloads the confirmation as a PDF file. |

---

### SRS-SAL-5.5: Booking Confirmation - Email Delivery

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-5.5 |
| **SRS Title** | Booking Confirmation - Email Delivery |
| **Proposed Requirement and Purpose** | The system shall send a booking confirmation email to the contact email address. The email contains itinerary details, PNR, passenger names, and payment summary. If an e-ticket is issued, the e-ticket is attached as a PDF. |
| **Acceptance Criteria** | 1. "Send Confirmation Email" button is displayed on the confirmation screen. 2. Email is sent to the contact email from the booking. 3. Agent can optionally add additional email recipients (CC). 4. Email contains: PNR, itinerary summary, passenger list, payment amount. 5. If e-ticket is issued, PDF attachment is included. 6. Email delivery status is tracked (Sent, Delivered, Failed) in CRM (SRS-SAL-13.2). 7. Success toast notification: "Confirmation email sent to [email]". |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | PNR has been generated. Contact email exists. |
| **Business Rules** | BR-8.5.1: Email template is configured in the ADM module. BR-8.5.2: Emails are queued and sent asynchronously; delivery is not guaranteed synchronous. BR-8.5.3: Failed emails can be retried from the CRM tracking view. |
| **Post-Conditions** | Email is queued for delivery. CRM event is logged. |
| **UI Components** | SendEmailButton, CCEmailInput, EmailStatusToast |
| **Design Link** | — |
| **Priority** | High |

**Booking Confirmation - Email Delivery — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Send Email Button | Yes | Button (Mail icon) | Sends confirmation email to the booking contact. |
| 2 | CC Email Input | No | Text Input | Additional email address to CC. |
| 3 | Email Status Toast | No | Display (toast) | Success/failure notification after sending. |

---

### SRS-SAL-6.1: Seat Selection - Interactive Seat Map

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-6.1 |
| **SRS Title** | Seat Selection - Interactive Seat Map |
| **Proposed Requirement and Purpose** | The system shall display an interactive graphical seat map of the selected aircraft. The map shows seat layout by row and column with visual indicators for seat status: available (green), occupied (gray), blocked (red), selected (blue), premium (gold). The map is rendered based on the aircraft configuration from the INV module. |
| **Acceptance Criteria** | 1. Seat map renders based on the aircraft type assigned to the flight. 2. Seats are arranged in rows and columns matching the physical aircraft layout. 3. Color coding: Available = green, Occupied = gray, Blocked = red, Selected = blue, Premium/Extra Legroom = gold. 4. Hovering over a seat shows a tooltip: seat number, class, status, price (if premium). 5. Cabin class sections are visually separated (Economy, Business, First). 6. Emergency exit rows are marked. 7. Seat map is scrollable for large aircraft. 8. Legend is displayed explaining each color/icon. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | PNR is created and active in Booking Management. |
| **Business Rules** | BR-5.1.1: Seat map reflects real-time availability from the INV module. BR-5.1.2: Blocked seats are not selectable by standard agents. BR-5.1.3: Premium seats may carry an additional charge sourced from PRI module. |
| **Post-Conditions** | Seat map is displayed for user interaction. |
| **UI Components** | SeatMap, SeatCell, SeatTooltip, CabinDivider, SeatLegend, ExitRowMarker |
| **Design Link** | — |
| **Priority** | High |

**Seat Selection - Interactive Seat Map — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Seat Grid | Yes | Interactive Grid (SVG/HTML) | Renders seats by cabin class with correct layout pattern (e.g., 3-3). |
| 2 | Seat Cell | Yes | Display (clickable cell) | Color-coded per status: available (green), occupied (blue), blocked (gray), selected (highlighted). |
| 3 | Seat Tooltip | No | Display (tooltip) | Shows seat details on hover (seat number, class, status, price if applicable). |
| 4 | Cabin Divider | Yes | Display (separator) | Visual separator between cabin classes. |
| 5 | Seat Legend | Yes | Display (panel) | Key showing color-to-status mappings. |
| 6 | Exit Row Marker | No | Display (label) | Labels exit rows with restrictions. |

---

### SRS-SAL-6.2: Seat Selection - Assign Seat to Passenger

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-6.2 |
| **SRS Title** | Seat Selection - Assign Seat to Passenger |
| **Proposed Requirement and Purpose** | The system shall allow the agent to assign a specific seat to each passenger by clicking on an available seat on the map. The passenger list is displayed alongside the seat map, and the agent selects a passenger then clicks a seat. |
| **Acceptance Criteria** | 1. Passenger list panel shows all passengers requiring seat assignment (excludes Infant Lap). 2. Clicking a passenger name highlights them as the active selection target. 3. Clicking an available seat assigns it to the active passenger. 4. Assigned seat number appears next to the passenger name. 5. The seat on the map changes to "selected" status (blue). 6. Auto-advance: after assigning a seat, the next unassigned passenger becomes active. 7. A "Skip Seat Selection" option allows proceeding without selecting seats (auto-assign). |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Seat map is displayed. Passenger information is complete. |
| **Business Rules** | BR-5.2.1: Seat assignment is optional; system can auto-assign at check-in if skipped. BR-5.2.2: A seat can only be assigned to one passenger. BR-5.2.3: Infant Lap passengers do not receive seat assignments. |
| **Post-Conditions** | Selected passengers have seat assignments stored in the booking session. |
| **UI Components** | PassengerListPanel, ActivePassengerHighlight, SeatAssignmentLabel, SkipButton |
| **Design Link** | — |
| **Priority** | High |

**Seat Selection - Assign Seat to Passenger — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Passenger List Panel | Yes | Display (sidebar list) | Lists all passengers with their current seat assignment (or "No Seat"). |
| 2 | Active Passenger Highlight | Yes | Display (visual) | Highlights the currently selected passenger for seat assignment. |
| 3 | Seat Assignment Label | Yes | Display (text on seat cell) | Shows assigned passenger initials on the seat cell. |
| 4 | Skip Button | No | Button | Skips seat selection for the current passenger. |

---

### SRS-SAL-6.3: Seat Selection - Block/Unblock Seat

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-6.3 |
| **SRS Title** | Seat Selection - Block/Unblock Seat |
| **Proposed Requirement and Purpose** | The system shall allow authorized users (Sales Agents with elevated permissions) to block or unblock specific seats. Blocked seats cannot be selected by agents or passengers during booking. This supports operational needs such as crew seats, VIP holds, and maintenance blocks. |
| **Acceptance Criteria** | 1. Right-clicking a seat opens a context menu with "Block Seat" / "Unblock Seat" option. 2. Blocking requires a reason selection: Crew, VIP Hold, Maintenance, Other. 3. Blocked seats display as red on the seat map with a block icon. 4. Unblocking reverts the seat to available (green). 5. Block/unblock actions are logged with timestamp, user, and reason. 6. Only users with seat management permission can block/unblock. 7. Occupied seats cannot be blocked. |
| **Actors** | Sales Agent (with elevated permissions) |
| **Pre-Conditions** | Seat map is displayed. User has seat block/unblock permission. |
| **Business Rules** | BR-5.3.1: Blocked seat inventory is reflected in the INV module. BR-5.3.2: Blocking a seat does not affect existing assignments; it prevents future assignments. BR-5.3.3: Block reason is mandatory for audit trail. |
| **Post-Conditions** | Seat status is updated in INV module. Audit log entry is created. |
| **UI Components** | SeatContextMenu, BlockReasonSelect, BlockConfirmDialog |
| **Design Link** | — |
| **Priority** | Medium |

**Seat Selection - Block/Unblock Seat — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Seat Context Menu | Yes | Right-click Menu | Context menu on seat cell with block/unblock options. |
| 2 | Block Reason | No | Dropdown | Options for block reason (e.g., Mechanical, VIP Reservation, Crew). |
| 3 | Block Confirm Dialog | Yes | Dialog | Confirms the block action before execution. |

---

### SRS-SAL-6.4: Seat Selection - Reassign Seat

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-6.4 |
| **SRS Title** | Seat Selection - Reassign Seat |
| **Proposed Requirement and Purpose** | The system shall allow the agent to change a passenger's assigned seat. The previous seat is released back to available status, and the new seat is assigned. |
| **Acceptance Criteria** | 1. Clicking an already-assigned passenger in the passenger list allows re-selection. 2. The currently assigned seat is highlighted with a distinct indicator. 3. Clicking a different available seat reassigns the passenger. 4. The previously assigned seat reverts to available (green). 5. Confirmation dialog: "Reassign [Passenger Name] from [Old Seat] to [New Seat]?" 6. Reassignment updates the booking session immediately. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Passenger has an existing seat assignment. |
| **Business Rules** | BR-5.4.1: Seat reassignment is allowed before ticketing without charge. BR-5.4.2: Post-ticketing reassignment may incur a fee per PRI module rules. |
| **Post-Conditions** | Passenger has the new seat assignment. Previous seat is available. |
| **UI Components** | ReassignIndicator, ConfirmReassignDialog |
| **Design Link** | — |
| **Priority** | Medium |

**Seat Selection - Reassign Seat — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Reassign Indicator | Yes | Display (visual) | Visual indicator showing the seat being vacated and the new seat being assigned. |
| 2 | Confirm Reassign Dialog | Yes | Dialog | Confirmation dialog showing old seat → new seat before executing. |

---

### SRS-SAL-6.5: Ancillary - Baggage Selection

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-6.5 |
| **SRS Title** | Ancillary - Baggage Selection |
| **Proposed Requirement and Purpose** | The system shall allow the agent to select additional baggage allowance for each passenger. Options: 10 kg, 15 kg, 20 kg, 25 kg. The included baggage from the fare class is displayed, and extra baggage is purchasable. |
| **Acceptance Criteria** | 1. Each passenger row shows their included baggage allowance based on fare class (Y=20kg, N=10kg, H=15kg, D=25kg, J=25kg, F=30kg). 2. Additional baggage options are displayed with prices per weight tier. 3. Agent can select one extra baggage option per passenger. 4. Total extra baggage cost is calculated and added to the fare. 5. Baggage selection is optional. 6. Selected baggage is displayed in the booking summary. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | PNR is created and active in Booking Management. |
| **Business Rules** | BR-6.1.1: Extra baggage prices are sourced from the PRI module. BR-6.1.2: Maximum total baggage per passenger is 40 kg. BR-6.1.3: Infant Lap passengers have no separate baggage allowance. |
| **Post-Conditions** | Extra baggage selections are stored in the booking session with costs. |
| **UI Components** | BaggageSelector (per passenger), IncludedBaggageLabel, ExtraBaggagePriceTable |
| **Design Link** | — |
| **Priority** | High |

**Ancillary - Baggage Selection — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Baggage Selector | Yes | Stepper/Dropdown (per passenger) | Select extra baggage pieces or weight tier. |
| 2 | Included Baggage Label | Yes | Display (text) | Shows the free baggage allowance included in the fare. |
| 3 | Extra Baggage Price Table | Yes | Display (table) | Price per additional bag or weight tier. |

---

### SRS-SAL-6.6: Ancillary - Meal Selection

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-6.6 |
| **SRS Title** | Ancillary - Meal Selection |
| **Proposed Requirement and Purpose** | The system shall allow the agent to pre-order meals for each passenger per flight segment. Meal codes follow IATA standard: VGML (Vegetarian), AVML (Asian Vegetarian), HNML (Hindu Non-Veg), DBML (Diabetic), BBML (Baby Meal), CHML (Child Meal), KSML (Kosher), MOML (Muslim), GFML (Gluten Free), SPML (Special Meal). |
| **Acceptance Criteria** | 1. Meal selection is displayed per passenger per segment. 2. Dropdown lists available meal codes with descriptions. 3. Default is "Standard Meal" (no code). 4. Selected meals appear in the booking summary with the meal code. 5. Meal selection is optional. 6. Meals can be different for outbound and return segments. 7. BBML is only available for infant passengers; CHML for child passengers. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Passenger and flight information is complete. |
| **Business Rules** | BR-6.2.1: Meal availability per route/aircraft is defined in the INV module catering configuration. BR-6.2.2: Meal requests are submitted to catering at least 24 hours before departure. BR-6.2.3: Some meals may carry an additional charge per PRI module. |
| **Post-Conditions** | Meal selections (SSR codes) are stored in the booking session. |
| **UI Components** | MealSelect (per passenger per segment), MealCodeBadge, MealDescriptionTooltip |
| **Design Link** | — |
| **Priority** | Medium |

**Ancillary - Meal Selection — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Meal Select | No | Dropdown (per passenger per segment) | Meal code options: AVML, DBML, BBML, MOML, etc. |
| 2 | Meal Code Badge | Yes | Display (badge) | Shows the selected meal code on the passenger row. |
| 3 | Meal Description Tooltip | No | Display (tooltip) | Full meal name shown on hover over the badge. |

---

### SRS-SAL-6.7: Ancillary - SSR Code Entry

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-6.7 |
| **SRS Title** | Ancillary - SSR Code Entry |
| **Proposed Requirement and Purpose** | The system shall allow the agent to add Special Service Request (SSR) codes to a passenger's booking. SSR codes include: WCHR (Wheelchair - Ramp), WCHC (Wheelchair - Cabin), BLND (Blind Passenger), DEAF (Deaf Passenger), MAAS (Meet and Assist), UMNR (Unaccompanied Minor), CBBG (Cabin Baggage), PETC (Pet in Cabin), AVIH (Animal in Hold), EXST (Extra Seat), MEDA (Medical Case). |
| **Acceptance Criteria** | 1. SSR section displays an "Add SSR" button per passenger. 2. Clicking opens a searchable list of SSR codes with descriptions. 3. Multiple SSR codes can be added per passenger. 4. Each added SSR shows: code, description, segment applicability, free-text remark field. 5. SSR codes can be removed before confirmation. 6. UMNR requires additional guardian contact details. 7. MEDA requires medical clearance document upload. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Passenger information is complete. |
| **Business Rules** | BR-6.3.1: UMNR is only applicable for passengers aged 5-11 travelling alone. BR-6.3.2: EXST requires purchase of an additional seat. BR-6.3.3: PETC/AVIH availability depends on aircraft type and route regulations. BR-6.3.4: SSR codes are transmitted to DCS at check-in. |
| **Post-Conditions** | SSR codes are stored against the passenger in the booking session. |
| **UI Components** | SSRSearchSelect, SSRTag (removable), SSRRemarkInput, UMNRGuardianForm, MEDAUpload |
| **Design Link** | — |
| **Priority** | High |

**Ancillary - SSR Code Entry — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | SSR Search Select | Yes | ComboBox (searchable) | Searchable dropdown of available SSR codes. |
| 2 | SSR Tag | Yes | Display (removable tag) | Each added SSR shown as a tag with X to remove. |
| 3 | SSR Remark Input | No | Text Input | Free-text remark for the SSR. |
| 4 | UMNR Guardian Form | No | Form (conditional) | Guardian details form shown when UMNR SSR is selected. |
| 5 | MEDA Upload | No | File Upload | Medical clearance upload shown when MEDA SSR is selected. |

---

### SRS-SAL-6.8: Ancillary - Add/Update/Delete Service

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-6.8 |
| **SRS Title** | Ancillary - Add/Update/Delete Service |
| **Proposed Requirement and Purpose** | The system shall allow the agent to add, update, or delete ancillary services (baggage, meals, SSR) at any point before final ticketing and, with restrictions, after ticketing. This provides flexibility to modify ancillary selections. |
| **Acceptance Criteria** | 1. Each ancillary item in the booking summary has Edit and Delete icons. 2. Edit opens the selection interface pre-populated with current values. 3. Delete removes the item after confirmation. 4. Adding a new service opens the respective selection interface. 5. Pre-ticketing: all add/update/delete operations are unrestricted. 6. Post-ticketing: modifications trigger a fare recalculation and possible EMD reissuance. 7. All modifications are logged in the PNR history. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Booking exists with at least one passenger. |
| **Business Rules** | BR-6.4.1: Deleting a paid ancillary post-ticketing may trigger a refund per PRI rules. BR-6.4.2: All service changes are timestamped with the agent's user ID. |
| **Post-Conditions** | Ancillary services are updated in the booking. Fare is recalculated if applicable. |
| **UI Components** | ServiceListItem (with edit/delete), ConfirmDeleteDialog, AuditLogEntry |
| **Design Link** | — |
| **Priority** | High |

**Ancillary - Add/Update/Delete Service — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Service List Item | Yes | Display (list row) | Each ancillary service with edit and delete actions. |
| 2 | Edit Button | No | Button (per service) | Opens edit mode for the selected service. |
| 3 | Delete Button | No | Button (per service) | Removes the service after confirmation. |
| 4 | Confirm Delete Dialog | Yes | Dialog | Confirmation before deleting a service. |

---

### SRS-SAL-6.9: Ancillary - Separate Payment

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-6.9 |
| **SRS Title** | Ancillary - Separate Payment |
| **Proposed Requirement and Purpose** | The system shall support separate payment for ancillary services independent of the main ticket fare. This allows post-booking ancillary purchases to be processed as standalone transactions. |
| **Acceptance Criteria** | 1. "Pay Separately" option is available for each ancillary added post-booking. 2. Separate payment opens the standard payment processing flow (SRS-SAL-7.x) scoped to ancillary charges only. 3. Payment receipt is generated for the ancillary transaction. 4. Ancillary payment status is tracked independently from ticket payment. 5. Supported payment methods are the same as main ticket payment (Cash, Credit Card, Bank Transfer, Cheque). |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | A confirmed booking exists. Ancillary services have been added post-booking. |
| **Business Rules** | BR-6.5.1: Separate ancillary payment generates a distinct transaction ID. BR-6.5.2: Ancillary payment amount is recorded in the cashbox if cash. |
| **Post-Conditions** | Ancillary services are paid. EMD is generated (SRS-SAL-6.10). |
| **UI Components** | PaySeparatelyButton, AncillaryPaymentSummary, PaymentMethodSelector |
| **Design Link** | — |
| **Priority** | Medium |

**Ancillary - Separate Payment — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Pay Separately Button | Yes | Button | Initiates separate payment flow for ancillary services only. |
| 2 | Ancillary Payment Summary | Yes | Display (panel) | Summary of ancillary charges to be paid. |
| 3 | Payment Method Selector | Yes | Radio/Card Group | Payment method selection (Cash, Card, Bank Transfer, Cheque). |

---

### SRS-SAL-6.10: Ancillary - EMD Generation

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-6.10 |
| **SRS Title** | Ancillary - EMD Generation |
| **Proposed Requirement and Purpose** | The system shall generate an Electronic Miscellaneous Document (EMD) for paid ancillary services. The EMD serves as the electronic record for non-ticket charges (extra baggage, premium seats, special services). |
| **Acceptance Criteria** | 1. EMD is auto-generated upon successful ancillary payment. 2. EMD number follows format: EMD-XXXXXXXXXXXXX (13-digit). 3. EMD contains: passenger name, service description, amount, payment method, date, associated PNR. 4. EMD is viewable from the PNR details screen. 5. EMD can be printed or emailed. 6. EMD status tracks: Issued, Used, Refunded, Void. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Ancillary service payment has been completed. |
| **Business Rules** | BR-6.6.1: One EMD is generated per ancillary transaction (may cover multiple services). BR-6.6.2: EMD refund follows the same refund rules as the associated service. BR-6.6.3: EMD data is synchronized with the ADM module for financial reconciliation. |
| **Post-Conditions** | EMD record is created and linked to the PNR. |
| **UI Components** | EMDCard, EMDPrintButton, EMDEmailButton, EMDStatusBadge |
| **Design Link** | — |
| **Priority** | Medium |

**Ancillary - EMD Generation — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | EMD Card | Yes | Display (card) | Shows EMD details: number, associated SSR, amount, status. |
| 2 | EMD Print Button | No | Button (Printer icon) | Prints the EMD document. |
| 3 | EMD Email Button | No | Button (Mail icon) | Emails the EMD to the passenger. |
| 4 | EMD Status Badge | Yes | Display (badge) | Status: Issued, Void, Used, Refunded. |

---

### SRS-SAL-7.1: Payment - Method Selection

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-7.1 |
| **SRS Title** | Payment - Method Selection |
| **Proposed Requirement and Purpose** | The system shall present available payment methods: Cash, Credit Card, Bank Transfer, and Cheque. The agent selects the applicable payment method which determines the required fields and processing flow. |
| **Acceptance Criteria** | 1. Payment method options are displayed as selectable cards or radio buttons. 2. Options: Cash, Credit Card, Bank Transfer, Cheque. 3. Selecting a method reveals the corresponding payment form. 4. Only one primary payment method per transaction. 5. Selected method is highlighted. 6. The fare summary (SRS-SAL-7.6) is always visible alongside the payment form. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | PNR is created and active in Booking Management. Fare has been calculated. |
| **Business Rules** | BR-7.1.1: Available methods may be restricted by agency configuration (SRS-SAL-12.1). BR-7.1.2: Agency users may be limited to credit balance payment only. |
| **Post-Conditions** | Payment method is selected. Corresponding form is displayed. |
| **UI Components** | PaymentMethodCard (4x), FareSummaryPanel |
| **Design Link** | — |
| **Priority** | High |

**Payment - Method Selection — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Cash Card | Yes | Display (selectable card) | Payment method option: Cash. |
| 2 | Credit Card | Yes | Display (selectable card) | Payment method option: Credit/Debit Card. |
| 3 | Bank Transfer Card | Yes | Display (selectable card) | Payment method option: Bank Transfer. |
| 4 | Cheque Card | Yes | Display (selectable card) | Payment method option: Cheque. |
| 5 | Fare Summary Panel | Yes | Display (panel) | Total fare breakdown visible during method selection. |

---

### SRS-SAL-7.2: Payment - Cash Payment

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-7.2 |
| **SRS Title** | Payment - Cash Payment |
| **Proposed Requirement and Purpose** | The system shall process cash payments by recording the received amount and calculating change. Cash transactions are linked to the agent's active cashbox. |
| **Acceptance Criteria** | 1. Cash payment form shows: Amount Due (read-only), Amount Received (input), Change Due (auto-calculated). 2. Amount Received must be >= Amount Due. 3. Change Due = Amount Received - Amount Due. 4. "Confirm Payment" button processes the transaction. 5. Transaction is recorded in the agent's active cashbox (SRS-SAL-12.x). 6. Payment receipt is generated with transaction details. |
| **Actors** | Sales Agent |
| **Pre-Conditions** | Cash payment method is selected. Agent has an active (open) cashbox. |
| **Business Rules** | BR-7.2.1: Cash payment requires an open cashbox session. BR-7.2.2: Cash payment is not available for Agency Users; only for Sales Agents. |
| **Post-Conditions** | Payment is recorded. Cashbox balance is updated. Booking proceeds to confirmation. |
| **UI Components** | CashPaymentForm, AmountDueDisplay, AmountReceivedInput, ChangeDueDisplay, ConfirmPaymentButton |
| **Design Link** | — |
| **Priority** | High |

**Payment - Cash Payment — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Amount Due | Yes | Display (text) | Total amount due in the selected currency. |
| 2 | Amount Received | Yes | Number Input | Cash amount received from the customer. |
| 3 | Change Due | Yes | Display (calculated) | Automatically calculated: Amount Received − Amount Due. |
| 4 | Confirm Payment Button | Yes | Button | Confirms the cash payment. |

---

### SRS-SAL-7.3: Payment - Credit Card Payment

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-7.3 |
| **SRS Title** | Payment - Credit Card Payment |
| **Proposed Requirement and Purpose** | The system shall process credit card payments by capturing the external transaction ID from the payment gateway. The system does not process card details directly but records the gateway transaction reference for reconciliation. |
| **Acceptance Criteria** | 1. Credit card form shows: Amount Due (read-only), Transaction ID (input, required). 2. Transaction ID validates as non-empty alphanumeric string (min 6 characters). 3. Card type selector: Visa, MasterCard, AMEX. 4. Last 4 digits of card number (for reference only). 5. "Confirm Payment" button records the transaction. 6. Gateway fee of 1.5% is automatically applied and shown. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Credit card method is selected. External payment has been processed via gateway. |
| **Business Rules** | BR-7.3.1: Gateway fee of 1.5% applies to all credit card transactions. BR-7.3.2: Transaction ID must be unique across the system. BR-7.3.3: Credit card payment records are reconciled with the payment gateway daily. |
| **Post-Conditions** | Payment is recorded with transaction ID reference. Booking proceeds to confirmation. |
| **UI Components** | CreditCardForm, TransactionIDInput, CardTypeSelect, Last4Input, GatewayFeeDisplay |
| **Design Link** | — |
| **Priority** | High |

**Payment - Credit Card Payment — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Card Type | Yes | Dropdown | Options: Visa, MasterCard, AMEX, etc. |
| 2 | Last 4 Digits | Yes | Text Input | Last 4 digits of the card number for reference. |
| 3 | Transaction ID | Yes | Text Input | Payment gateway transaction reference ID. |
| 4 | Gateway Fee | No | Display (text) | Gateway processing fee if applicable. |

---

### SRS-SAL-7.4: Payment - Bank Transfer Payment

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-7.4 |
| **SRS Title** | Payment - Bank Transfer Payment |
| **Proposed Requirement and Purpose** | The system shall process bank transfer payments by capturing bank name, account number, and transfer reference. This payment method supports offline bank transfers where proof is provided to the agent. |
| **Acceptance Criteria** | 1. Bank transfer form shows: Amount Due (read-only), Bank Name (input, required), Account Number (input, required), Transfer Reference (input, required), Transfer Date (date picker, required). 2. All fields are mandatory. 3. "Confirm Payment" button records the transaction. 4. Payment status is initially "Pending Verification" for bank transfers. 5. Finance Officer can verify and confirm the transfer from the cashbox module. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Bank transfer method is selected. |
| **Business Rules** | BR-7.4.1: Bank transfer payments require Finance Officer verification before ticket issuance. BR-7.4.2: Unverified bank transfers expire after 48 hours, releasing the booking hold. |
| **Post-Conditions** | Payment is recorded with pending verification status. |
| **UI Components** | BankTransferForm, BankNameInput, AccountNumberInput, TransferRefInput, TransferDatePicker |
| **Design Link** | — |
| **Priority** | High |

**Payment - Bank Transfer Payment — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Bank Name | Yes | Text Input | Name of the bank. |
| 2 | Account Number | Yes | Text Input | Bank account number. |
| 3 | Transfer Reference | Yes | Text Input | Wire transfer reference number. |
| 4 | Transfer Date | Yes | Date Picker | Date the transfer was made. |

---

### SRS-SAL-7.5: Payment - Cheque Payment

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-7.5 |
| **SRS Title** | Payment - Cheque Payment |
| **Proposed Requirement and Purpose** | The system shall process cheque payments by capturing bank name, cheque number, cheque date, and amount. Cheque payments require clearance verification before ticket issuance. |
| **Acceptance Criteria** | 1. Cheque form shows: Amount Due (read-only), Bank Name (input, required), Cheque Number (input, required), Cheque Date (date picker, required). 2. Cheque number validates as numeric, 6-10 digits. 3. Cheque date must not be more than 6 months in the future (post-dated limit). 4. "Confirm Payment" button records the transaction. 5. Payment status is "Pending Clearance" for cheque payments. 6. Finance Officer verifies cheque clearance from the cashbox module. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Cheque payment method is selected. |
| **Business Rules** | BR-7.5.1: Cheque clearance typically takes 3-5 business days. BR-7.5.2: Booking is held until cheque clears; uncleared cheques after 7 days trigger auto-cancellation. BR-7.5.3: Bounced cheques are flagged and reported in the finance dashboard. |
| **Post-Conditions** | Payment is recorded with pending clearance status. |
| **UI Components** | ChequeForm, BankNameInput, ChequeNumberInput, ChequeDatePicker |
| **Design Link** | — |
| **Priority** | Medium |

**Payment - Cheque Payment — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Bank Name | Yes | Text Input | Cheque issuing bank. |
| 2 | Cheque Number | Yes | Text Input | Cheque serial number. |
| 3 | Cheque Date | Yes | Date Picker | Date on the cheque. |

---

### SRS-SAL-7.6: Payment - Fare Breakdown Display

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-7.6 |
| **SRS Title** | Payment - Fare Breakdown Display |
| **Proposed Requirement and Purpose** | The system shall display a comprehensive fare breakdown on the payment screen. The breakdown itemizes: Base Fare, Adult Taxes, Child Taxes, Infant Taxes, Gateway Fees (1.5%), Extra Baggage, Ancillary Charges, Net Total, and Grand Total. |
| **Acceptance Criteria** | 1. Fare breakdown panel is permanently visible on the payment screen. 2. Line items: Base Fare (per pax type x count), Taxes - Adult (per adult x count), Taxes - Child (per child x count), Taxes - Infant (per infant x count), Gateway Fee (1.5%), Extra Baggage (if any), Ancillary Services (if any). 3. Net Total = sum of all items excluding gateway fee. 4. Grand Total = Net Total + Gateway Fee. 5. Each line shows unit price and total. 6. Currency code is displayed (e.g., BDT 25,000.00). 7. Breakdown auto-updates if ancillary selections change. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Fare has been calculated based on flight, class, and passenger selections. |
| **Business Rules** | BR-7.6.1: Gateway Fee = 1.5% of (Base Fare + Taxes + Ancillary). BR-7.6.2: All amounts displayed with 2 decimal places. BR-7.6.3: Breakdown must reconcile: Grand Total = sum of all displayed line items. |
| **Post-Conditions** | None; display only. |
| **UI Components** | FareBreakdownTable, LineItemRow, TotalRow, CurrencyLabel |
| **Design Link** | — |
| **Priority** | High |

**Payment - Fare Breakdown Display — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Line Item Row | Yes | Display (repeating row) | Base fare, taxes, surcharges, fees per passenger type. |
| 2 | Total Row | Yes | Display (footer) | Grand total across all line items. |
| 3 | Currency Label | Yes | Display (text) | Active currency code. |

---

### SRS-SAL-7.7: Payment - Multi-Currency Handling

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-7.7 |
| **SRS Title** | Payment - Multi-Currency Handling |
| **Proposed Requirement and Purpose** | The system shall support multi-currency fare display and payment. Primary currency is BDT. For international routes, fares may be quoted in USD, AED, SGD, or INR. The system displays the exchange rate and converted amounts. |
| **Acceptance Criteria** | 1. Currency selector displays available currencies for the route. 2. Fare breakdown shows amounts in the selected currency. 3. Exchange rate is displayed with the conversion date. 4. BDT equivalent is always shown alongside foreign currency amounts. 5. Payment must be in the same currency as the fare quotation. 6. Exchange rates are updated daily from the ADM module configuration. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Route is international. Multi-currency is configured for the route. |
| **Business Rules** | BR-7.7.1: Exchange rates are sourced from ADM module and updated daily. BR-7.7.2: Agency currency permissions (SRS-SAL-12.6) restrict which currencies an agency can transact in. BR-7.7.3: Rounding differences up to 1 unit of the smallest denomination are absorbed. |
| **Post-Conditions** | Fare is displayed and payment is accepted in the selected currency. |
| **UI Components** | CurrencySelector, ExchangeRateDisplay, DualCurrencyAmount |
| **Design Link** | — |
| **Priority** | Medium |

**Payment - Multi-Currency Handling — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Currency Selector | Yes | Dropdown | Select the payment currency. |
| 2 | Exchange Rate | Yes | Display (text) | Current exchange rate applied. |
| 3 | Dual Currency Amount | Yes | Display (text) | Shows the amount in both base and selected currencies. |

---

### SRS-SAL-7.8: Payment - FOP Terminal Command

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-7.8 |
| **SRS Title** | Payment - FOP Terminal Command |
| **Proposed Requirement and Purpose** | The Quick Sale Terminal shall support FOP (Form of Payment) commands for recording payment. Format: `FOP CA` (cash), `FOP CC/VISA/TXNID123456` (credit card), `FOP BT/BANKNAME/ACCT123/REF456` (bank transfer), `FOP CK/BANKNAME/CHQ789` (cheque). |
| **Acceptance Criteria** | 1. `FOP CA` records a cash payment for the current booking in context. 2. `FOP CC/<CardType>/<TransactionID>` records a credit card payment. 3. `FOP BT/<BankName>/<AccountNumber>/<Reference>` records a bank transfer. 4. `FOP CK/<BankName>/<ChequeNumber>` records a cheque payment. 5. Invalid format returns: "INVALID FOP FORMAT - USE: FOP CA|CC|BT|CK [PARAMS]". 6. Successful entry returns: "FOP RECORDED - [METHOD] - [AMOUNT] [CURRENCY]". 7. No active booking returns: "NO ACTIVE BOOKING - CREATE PNR FIRST". |
| **Actors** | Sales Agent |
| **Pre-Conditions** | Quick Sale Terminal is open. An active booking exists in the terminal session. |
| **Business Rules** | BR-7.8.1: FOP commands follow the same validation rules as GUI payment forms. BR-7.8.2: Terminal session must have an active PNR context. |
| **Post-Conditions** | Payment is recorded for the active booking. |
| **UI Components** | TerminalInput, TerminalOutput |
| **Design Link** | — |
| **Priority** | Medium |

**Payment - FOP Terminal Command — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Terminal Input | Yes | Text Input (monospace) | FOP command entry field. |
| 2 | Terminal Output | Yes | Display (monospace) | FOP command result display. |

---

### SRS-SAL-8.1: PNR Management - Global Search

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-8.1 |
| **SRS Title** | PNR Management - Global Search |
| **Proposed Requirement and Purpose** | The system shall provide a global search function that searches across PNRs, customer names, passenger names, ticket numbers, and payment references. Results are displayed in a unified list with result type indicators. |
| **Acceptance Criteria** | 1. Single search input accepts: PNR code, customer name, passenger name, ticket number, phone number, email, payment transaction ID. 2. Results display in a table: Result Type (PNR/Customer/Ticket), PNR Code, Passenger Name, Route, Travel Date, Status. 3. Results are sortable by date, status, and name. 4. Clicking a result navigates to the PNR details view (SRS-SAL-8.7). 5. Advanced filter options: date range, status, route, booking channel. 6. Search executes within 3 seconds for up to 10,000 results. 7. Results are paginated (20 per page). |
| **Actors** | Sales Agent, Agency User (GSA), Finance Officer |
| **Pre-Conditions** | User has SAL module access. |
| **Business Rules** | BR-9.1.1: Agency Users can only search PNRs created by their agency. BR-9.1.2: Partial name search matches from the beginning of the name. BR-9.1.3: PNR search is exact match (6 characters). |
| **Post-Conditions** | Search results are displayed. |
| **UI Components** | GlobalSearchInput, SearchResultsTable, FilterPanel, PaginationControls, ResultTypeBadge |
| **Design Link** | — |
| **Priority** | High |

**PNR Management - Global Search — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Search Input | Yes | Text Input | Search by PNR, passenger name, ticket number, email, or phone. |
| 2 | Search Results Table | Yes | Display (data table) | Columns: PNR, Passenger Name, Route, Travel Date, Status, Booking Date. |
| 3 | Filter Panel | No | Display (panel) | Filters: date range, status, route, booking channel. |
| 4 | Pagination Controls | No | Display (pagination) | Page navigation for large result sets. |
| 5 | Result Type Badge | Yes | Display (badge) | Indicates match type: PNR, Name, Ticket, etc. |

---

### SRS-SAL-8.2: PNR Management - PNR Status Management

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-8.2 |
| **SRS Title** | PNR Management - PNR Status Management |
| **Proposed Requirement and Purpose** | The system shall track and manage PNR statuses through their lifecycle. Statuses: Pending, Confirmed, Cancelled, Refunded, Partially Refunded. Status transitions are controlled by business rules and user actions. |
| **Acceptance Criteria** | 1. PNR status is displayed as a colored badge on all PNR views. 2. Status colors: Pending = yellow, Confirmed = green, Cancelled = red, Refunded = blue, Partially Refunded = purple. 3. Valid transitions: Pending → Confirmed (on payment verification), Confirmed → Cancelled (on cancellation), Confirmed → Refunded (on full refund), Confirmed → Partially Refunded (on partial refund). 4. Invalid transitions are blocked by the system. 5. Status change is logged with timestamp, user, and reason. 6. Cancel action requires a cancellation reason. |
| **Actors** | Sales Agent, Finance Officer |
| **Pre-Conditions** | PNR exists. |
| **Business Rules** | BR-9.2.1: Pending PNRs auto-cancel after the time limit defined per payment method. BR-9.2.2: Cancelled PNRs release inventory back to the INV module. BR-9.2.3: Only Finance Officer or Admin can revert a cancellation. |
| **Post-Conditions** | PNR status is updated. Inventory is adjusted if applicable. Audit log is updated. |
| **UI Components** | StatusBadge, CancelDialog (with reason), StatusHistoryTimeline |
| **Design Link** | — |
| **Priority** | High |

**PNR Management - PNR Status Management — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Status Badge | Yes | Display (badge) | Current PNR status: Confirmed, Held, Cancelled, Ticketed, Flown. |
| 2 | Cancel Button | No | Button | Opens cancellation dialog. |
| 3 | Cancel Reason | Yes | Dropdown (in dialog) | Reason for cancellation. |
| 4 | Status History Timeline | Yes | Display (timeline) | Chronological list of status changes with timestamps and user. |

---

### SRS-SAL-8.3: PNR Management - Modify Passengers

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-8.3 |
| **SRS Title** | PNR Management - Modify Passengers |
| **Proposed Requirement and Purpose** | The system shall allow modification of passenger details on an existing PNR. Modifiable fields: passenger name (spelling correction), title, date of birth, passport details, contact information. Name changes beyond spelling corrections may require ticket reissuance. |
| **Acceptance Criteria** | 1. "Edit Passenger" button on the PNR details view opens the passenger form. 2. Fields editable: Title, First Name, Last Name, Date of Birth, Passport Number, Passport Expiry. 3. Name change flag: if more than 3 characters differ from original, system flags as "Name Change" requiring supervisor approval. 4. Minor spelling corrections (1-3 character difference) are auto-approved. 5. All modifications are logged in PNR history. 6. If ticket is issued, name change triggers ticket reissuance workflow. |
| **Actors** | Sales Agent |
| **Pre-Conditions** | PNR exists and is not cancelled or fully refunded. |
| **Business Rules** | BR-9.3.1: Name changes on ticketed PNRs require ticket reissuance. BR-9.3.2: Date of birth changes that alter passenger type (e.g., child to adult) trigger fare recalculation. BR-9.3.3: Maximum 2 name corrections per PNR without supervisor approval. |
| **Post-Conditions** | Passenger details are updated. PNR history is updated. Reissuance workflow triggered if applicable. |
| **UI Components** | PassengerEditForm, NameChangeFlagAlert, SupervisorApprovalDialog, ChangeLogEntry |
| **Design Link** | — |
| **Priority** | High |

**PNR Management - Modify Passengers — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Name (First/Last) | Yes | Text Input | Editable passenger name fields. |
| 2 | Title | Yes | Dropdown | Passenger title. |
| 3 | Gender | Yes | Radio Group | Male/Female. |
| 4 | Date of Birth | No | Date Picker | Passenger DOB. |
| 5 | Document Number | No | Text Input | Travel document reference. |
| 6 | Name Change Alert | No | Display (warning) | Alert flagging name change for supervisor approval. |
| 7 | Supervisor Approval Dialog | No | Modal | Required for name changes after ticketing. |

---

### SRS-SAL-8.4: PNR Management - Modify Seats

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-8.4 |
| **SRS Title** | PNR Management - Modify Seats |
| **Proposed Requirement and Purpose** | The system shall allow seat reassignment on an existing PNR. The agent can change seat assignments for any passenger on any segment using the seat map interface. |
| **Acceptance Criteria** | 1. "Change Seats" button on PNR details opens the seat map for the selected segment. 2. Current seat assignments are highlighted. 3. Agent can reassign any passenger to a different available seat. 4. Previous seat is released immediately. 5. Seat change is logged in PNR history. 6. If a premium seat is selected, the fare difference is calculated and payment required. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | PNR exists. Flight has available seats. Departure has not occurred. |
| **Business Rules** | BR-9.4.1: Seat changes within the same class are free pre-departure. BR-9.4.2: Seat upgrade to a premium seat requires additional payment. BR-9.4.3: Seat changes are not allowed within 1 hour of departure. |
| **Post-Conditions** | Seat assignments are updated. Previous seats are released to inventory. |
| **UI Components** | SeatMapModal, CurrentSeatHighlight, SeatChangeConfirmDialog |
| **Design Link** | — |
| **Priority** | Medium |

**PNR Management - Modify Seats — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Seat Map Modal | Yes | Modal (interactive grid) | Full seat map for the selected segment. |
| 2 | Current Seat Highlight | Yes | Display (visual) | Highlights the passenger's current seat. |
| 3 | Seat Change Confirm Dialog | Yes | Dialog | Confirms old seat → new seat before executing. |

---

### SRS-SAL-8.5: PNR Management - Modify SSR

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-8.5 |
| **SRS Title** | PNR Management - Modify SSR |
| **Proposed Requirement and Purpose** | The system shall allow adding, updating, or removing SSR codes on an existing PNR. This supports post-booking service modifications such as adding wheelchair assistance or changing meal preferences. |
| **Acceptance Criteria** | 1. SSR section on PNR details shows all current SSR codes per passenger. 2. "Add SSR" opens the SSR selection interface (same as SRS-SAL-6.7). 3. Existing SSR codes have Edit and Remove buttons. 4. Removing a paid SSR triggers a refund workflow for the SSR charge. 5. Adding a chargeable SSR triggers payment (SRS-SAL-6.9). 6. All SSR changes are logged in PNR history. 7. SSR changes are transmitted to DCS module for operational handling. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | PNR exists and is not cancelled. |
| **Business Rules** | BR-9.5.1: Meal changes must be made at least 24 hours before departure. BR-9.5.2: WCHR/WCHC requests are transmitted to ground handling. BR-9.5.3: SSR additions after check-in require DCS module coordination. |
| **Post-Conditions** | SSR codes are updated on the PNR. DCS module is notified. |
| **UI Components** | SSRListPanel, AddSSRButton, EditSSRButton, RemoveSSRButton, SSRChangeLog |
| **Design Link** | — |
| **Priority** | Medium |

**PNR Management - Modify SSR — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | SSR List Panel | Yes | Display (list) | Lists all current SSRs for the passenger. |
| 2 | Add SSR Button | Yes | Button | Opens SSR search/selection interface. |
| 3 | Edit SSR Button | No | Button (per SSR) | Edits the remark or details of an existing SSR. |
| 4 | Remove SSR Button | No | Button (per SSR) | Removes the SSR after confirmation. |
| 5 | SSR Change Log | Yes | Display (list) | Audit trail of SSR modifications. |

---

### SRS-SAL-8.6: PNR Management - PNR Splitting

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-8.6 |
| **SRS Title** | PNR Management - PNR Splitting |
| **Proposed Requirement and Purpose** | The system shall allow splitting a PNR by moving one or more passengers from an existing PNR to a newly created PNR. This is used when passengers in a group booking need different itinerary changes or separate management. |
| **Acceptance Criteria** | 1. "Split PNR" button is available on PNR details for PNRs with 2+ passengers. 2. Agent selects which passengers to move to the new PNR. 3. At least 1 passenger must remain in the original PNR. 4. The new PNR inherits: itinerary, seat assignments, SSR codes, and contact details of the moved passengers. 5. Payment is split proportionally or as specified by the agent. 6. New PNR is generated with a new 6-character code. 7. Both PNRs are cross-referenced (original PNR linked to new PNR and vice versa). 8. Confirmation dialog shows before/after passenger distribution. |
| **Actors** | Sales Agent |
| **Pre-Conditions** | PNR has at least 2 passengers. PNR is not cancelled. |
| **Business Rules** | BR-9.6.1: Infant passengers must be split together with their linked adult. BR-9.6.2: PNR split is logged in the history of both PNRs. BR-9.6.3: Ticket reissuance is required for moved passengers if tickets were issued. BR-9.6.4: Group PNR pricing may change after split if passenger count thresholds are no longer met. |
| **Post-Conditions** | Original PNR is updated. New PNR is created. Cross-references are established. |
| **UI Components** | SplitPNRDialog, PassengerCheckboxList, SplitPreviewPanel, ConfirmSplitButton |
| **Design Link** | — |
| **Priority** | Medium |

**PNR Management - PNR Splitting — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Passenger Checkbox List | Yes | Checkbox (per passenger) | Select passengers to split into a new PNR. |
| 2 | Split Preview Panel | Yes | Display (panel) | Shows resulting PNR compositions before confirming. |
| 3 | Confirm Split Button | Yes | Button | Executes the split operation. |

---

### SRS-SAL-8.7: Booking Management Page (Central Hub)

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-8.7 |
| **SRS Title** | PNR Management - PNR Details View |
| **Proposed Requirement and Purpose** | The system shall provide a centralized **Booking Management Page** appearing immediately post-booking or upon PNR retrieval. This serves as the master dashboard consolidating all operational tasks required for a PNR.
| **Acceptance Criteria** | 1. Page Header shows PNR code, status, and alerts. 2. Contains primary action buttons mapping directly to core functionalities: **Issue Ticket** (SRS-10.1), **Print Ticket/Itinerary** (SRS-10.5), **Refund** (SRS-11.1), **Split PNR** (SRS-9.6), **Reissue Ticket** (SRS-10.2). 3. **Update Itinerary** button allows re-routing or date changes prior to ticketing. 4. **Delete Itinerary / Cancel** permanently cancels un-ticketed segments or initiates penalty logic if ticketed. 5. Any action clicked here opens its respective dedicated wizard/modal while keeping the Booking Management view in the background. |
| **Actors** | Sales Agent, Agency User (GSA), Finance Officer |
| **Pre-Conditions** | PNR exists and user has access. |
| **Business Rules** | BR-9.7.1: Agency Users see only PNRs from their agency. BR-9.7.2: Finance Officers see all tabs but have action restrictions to payment and refund operations. |
| **Post-Conditions** | None; display only (actions trigger respective workflows). |
| **UI Components** | PNRHeader, TabContainer, ItineraryTab, PassengersTab, PaymentsTab, ServicesTab, HistoryTab, CrossRefLink |
| **Design Link** | — |
| **Priority** | High |

**PNR Management - PNR Details View — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | PNR Header | Yes | Display (header) | PNR code, status badge, creation date. |
| 2 | Itinerary Tab | Yes | Tab (display) | Flight segments with dates, times, status. |
| 3 | Passengers Tab | Yes | Tab (display) | Passenger list with types, seats, SSRs. |
| 4 | Payments Tab | Yes | Tab (display) | Payment history with amounts, methods, dates. |
| 5 | Services Tab | Yes | Tab (display) | Ancillary services (baggage, meals, SSR). |
| 6 | History Tab | Yes | Tab (display) | Full audit trail of PNR modifications. |
| 7 | Cross-Reference Link | No | Display (link) | Links to related PNRs (split, child, group). |

---

### SRS-SAL-8.8: PNR Management - Create PNR No Ticket

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-8.8 |
| **SRS Title** | PNR Management - Create PNR No Ticket |
| **Proposed Requirement and Purpose** | The system shall allow creating a PNR without immediate ticketing. This "hold" booking reserves inventory and captures passenger details while payment is arranged separately. The PNR has a time-limited hold period. |
| **Acceptance Criteria** | 1. "Create PNR (Hold)" option is available at the payment step. 2. Skips payment processing and generates a PNR with status "Pending". 3. PNR hold expiration time is displayed (configurable, default 24 hours). 4. Countdown timer shows remaining hold time on the PNR details. 5. Payment can be added later through PNR Management. 6. System auto-cancels the PNR and releases inventory when hold expires. 7. Hold time can be extended once by a supervisor. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Booking details (flight, passengers) are complete. |
| **Business Rules** | BR-9.8.1: Default hold period is 24 hours, configurable in ADM module. BR-9.8.2: Held inventory is deducted from available seats in INV module. BR-9.8.3: Maximum 1 hold extension of 24 additional hours, requiring supervisor approval. BR-9.8.4: Auto-cancellation sends a notification to the agent. |
| **Post-Conditions** | PNR is created with Pending status. Inventory is held. Expiration timer starts. |
| **UI Components** | CreateHoldButton, HoldTimerDisplay, ExtendHoldButton, ExpirationWarning |
| **Design Link** | — |
| **Priority** | High |

**PNR Management - Create PNR No Ticket — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Create Hold Button | Yes | Button | Creates the PNR without issuing a ticket. |
| 2 | Hold Timer Display | Yes | Display (countdown) | Countdown showing time remaining before expiration. |
| 3 | Extend Hold Button | No | Button | Extends the hold period (subject to rules). |
| 4 | Expiration Warning | No | Display (alert) | Warning shown when hold is nearing expiry. |

---

### SRS-SAL-8.9: PNR Management - Group PNR

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-8.9 |
| **SRS Title** | PNR Management - Group PNR |
| **Proposed Requirement and Purpose** | The system shall support Group PNR creation and management for bookings of 10 or more passengers. Group PNRs have special pricing, extended hold periods, and name-later functionality where passenger names can be added closer to departure. |
| **Acceptance Criteria** | 1. "Group Booking" option is available when passenger count is 10+. 2. Group PNR creation requires: group name, group size, contact person, deposit amount. 3. Passenger names can be added incrementally (name-later). 4. Names must be finalized at least 72 hours before departure. 5. Group PNR holds inventory for the specified group size. 6. Group fare is applied (different from individual fares, sourced from PRI). 7. Deposit payment (minimum percentage) is required to confirm the group PNR. 8. Partial cancellation (reducing group size) is supported with penalty per PRI rules. 9. Group PNR dashboard shows: total size, names provided, names remaining, deposit status. |
| **Actors** | Sales Agent |
| **Pre-Conditions** | Group size is 10 or more passengers. Group fare is configured for the route/class in PRI. |
| **Business Rules** | BR-9.9.1: Minimum group size is 10 passengers. BR-9.9.2: Group deposit is minimum 10% of total fare, configurable per route. BR-9.9.3: Names must be submitted at least 72 hours before departure. BR-9.9.4: Reducing group size below 10 may revert to individual pricing. BR-9.9.5: Extended hold period for groups: up to 30 days before departure. |
| **Post-Conditions** | Group PNR is created. Group inventory block is held. Deposit is recorded. |
| **UI Components** | GroupBookingForm, GroupDashboard, NameLaterList, DepositStatusBar, GroupSizeSelector |
| **Design Link** | — |
| **Priority** | Medium |

**PNR Management - Group PNR — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Group Name | Yes | Text Input | Name or reference for the group booking. |
| 2 | Group Size | Yes | Number Input | Total number of passengers in the group. |
| 3 | Name Later List | Yes | Display (list) | Unnamed passenger slots to be filled later. |
| 4 | Deposit Status Bar | Yes | Display (progress bar) | Shows deposit paid vs. total required. |
| 5 | Deposit Amount | Yes | Number Input | Deposit amount to collect. |

---

### SRS-SAL-8.10: PNR Management - Update Itinerary (Reroute)

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-8.10 |
| **SRS Title** | PNR Management - Update Itinerary (Reroute) |
| **Proposed Requirement and Purpose** | The system shall allow authorized sales agents to modify an existing itinerary by changing flights on one or multiple segments. This invokes the Reroute flow which replaces the selected segment(s) while retaining the PNR. |
| **Acceptance Criteria** | 1. "Reroute" action is available for Confirmed/Ticketed segments. 2. Agent is redirected to flight search pre-filled with reroute context. 3. New flight is selected and appended to the PNR replacing the old segment. 4. A penalty fee (default: BDT 2500) applies per segment changed if post-ticketing. 5. Fare difference is calculated and outstanding balance is generated. |
| **Actors** | Sales Agent |
| **Pre-Conditions** | PNR exists and is confirmed or ticketed. |
| **Business Rules** | BR-9.10.1: Rerouting after ticketing requires issuing a new ticket (Reissuance). BR-9.10.2: Changed segments maintain passenger assignments but may require new seat selections. |
| **Post-Conditions** | Itinerary is updated, penalty applied, new payment may be required. |
| **UI Components** | RerouteButton, FlightSearch (Reroute Mode), PenaltySummaryPanel |
| **Priority** | High |

---

### SRS-SAL-8.11: PNR Management - Delete Itinerary

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-8.11 |
| **SRS Title** | PNR Management - Delete Itinerary (Segment Deletion) |
| **Proposed Requirement and Purpose** | The system shall allow agents to delete specific segments from a multi-segment or round-trip itinerary without cancelling the entire PNR. |
| **Acceptance Criteria** | 1. "Delete" action on an individual segment removes it from the PNR directly in Booking Management. 2. A confirmation dialog warns about segment deletion. 3. Deleting triggers fare recalculation for remaining segments. 4. If ticketed, deletion triggers a refund or credit shell for the deleted segment value minus penalties. |
| **Actors** | Sales Agent, Finance Officer |
| **Pre-Conditions** | PNR contains at least one segment. |
| **Business Rules** | BR-9.11.1: If the last segment is deleted, the PNR is effectively Cancelled. |
| **Post-Conditions** | Segment removed, fare recalculated, refund generated if applicable. |
| **UI Components** | DeleteSegmentIcon, RefundSummaryModal |
| **Priority** | Medium |

---

### SRS-SAL-8.12: PNR Management - Multi-City Customer Details

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-8.12 |
| **SRS Title** | Multi-City Customer Details |
| **Proposed Requirement and Purpose** | The system shall support capturing customer details specifically adapted for multi-city workflows ensuring consistency across segmented journeys. |
| **Acceptance Criteria** | 1. Customer profile persists across all selected legs of the multi-city trip. 2. Allows selection of existing or creation of new customers. |
| **Actors** | Sales Agent |
| **Pre-Conditions** | Multi-City flight selection completed. |
| **Business Rules** | BR-9.12.1: Single customer profile used for all segments in Multi-City. |
| **Post-Conditions** | Customer linked. |
| **UI Components** | MultiCityCustomerForm |
| **Priority** | High |

---

### SRS-SAL-8.13: PNR Management - Multi-City Passenger Details

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-8.13 |
| **SRS Title** | Multi-City Passenger Details |
| **Proposed Requirement and Purpose** | The system shall aggregate passenger details for multi-city segments, accurately associating passengers to all segments. |
| **Acceptance Criteria** | 1. Captures passenger info ensuring segments inherit passenger linkages automatically. 2. Creates the PNR directly upon completion, bypassing seat/ancillary. |
| **Actors** | Sales Agent |
| **Pre-Conditions** | Multi-City Customer selected. |
| **Business Rules** | BR-9.13.1: Passengers are added to PNR with status BOOKED covering all multi-city segments. |
| **Post-Conditions** | PNR Created. |
| **UI Components** | MultiCityPassengerForm |
| **Priority** | High |

---

### SRS-SAL-8.14: PNR Management - Multi-City Booking Management

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-8.14 |
| **SRS Title** | Multi-City Booking Management |
| **Proposed Requirement and Purpose** | The system shall display complex multi-city itineraries in Booking Management, grouping them segment by segment and allowing independent service addition. |
| **Acceptance Criteria** | 1. Displays sequential leg summaries. 2. Seats and meals can be selected independently per segment. |
| **Actors** | Sales Agent |
| **Pre-Conditions** | Multi-City PNR Created. |
| **Business Rules** | BR-9.14.1: Fare breakdown totals across all segments. |
| **Post-Conditions** | Booking confirmed. |
| **UI Components** | SegmentTabs, MultiCityDetailsView |
| **Priority** | High |


## 6. Non-Functional Requirements

### 6.1 Security

| ID | Requirement |
|---|---|
| NFR-SAL-SEC-01 | All SAL module pages shall require authentication via the PSS authentication system (managed by ADM module). Unauthenticated access shall redirect to the login page. |
| NFR-SAL-SEC-02 | Role-based access control (RBAC) shall restrict functionality per actor role. Sales Agents, Agency Users, and Finance Officers have distinct permission sets. |
| NFR-SAL-SEC-03 | All API requests shall include a valid JWT token with a maximum expiry of 8 hours. |
| NFR-SAL-SEC-04 | Payment data (credit card transaction IDs, bank account numbers) shall be encrypted at rest using AES-256. |
| NFR-SAL-SEC-05 | All user actions on PNR data (create, modify, cancel, refund) shall be logged in an immutable audit trail with user ID, timestamp, IP address, and action details. |
| NFR-SAL-SEC-06 | Session timeout shall occur after 30 minutes of inactivity with a 5-minute warning prompt. |
| NFR-SAL-SEC-07 | Cross-Site Request Forgery (CSRF) protection shall be enabled on all form submissions. |
| NFR-SAL-SEC-08 | Input validation shall be enforced on all user inputs to prevent SQL injection, XSS, and command injection attacks. |
| NFR-SAL-SEC-09 | PII (Personally Identifiable Information) such as passport numbers and phone numbers shall be masked in logs and non-essential displays. |

### 6.2 Performance

| ID | Requirement |
|---|---|
| NFR-SAL-PERF-01 | Flight search results shall load within 3 seconds for 95% of requests under normal load. |
| NFR-SAL-PERF-02 | Seat map rendering shall complete within 2 seconds including real-time availability fetch. |
| NFR-SAL-PERF-03 | PNR creation (including payment recording) shall complete within 5 seconds. |
| NFR-SAL-PERF-04 | Global PNR search shall return results within 3 seconds for up to 10,000 matching records. |
| NFR-SAL-PERF-05 | The system shall support 200 concurrent Sales Agent sessions without degradation. |
| NFR-SAL-PERF-06 | Report generation shall complete within 10 seconds for date ranges up to 1 year. |
| NFR-SAL-PERF-07 | PDF generation (confirmation/ticket) shall complete within 5 seconds. |
| NFR-SAL-PERF-08 | Terminal command execution (AV, FOP) shall return results within 2 seconds. |
| NFR-SAL-PERF-09 | The application shall maintain a Largest Contentful Paint (LCP) under 2.5 seconds on standard broadband. |

### 6.3 Accessibility

| ID | Requirement |
|---|---|
| NFR-SAL-A11Y-01 | The application shall conform to WCAG 2.1 Level AA standards. |
| NFR-SAL-A11Y-02 | All interactive elements shall be keyboard-navigable (Tab, Shift+Tab, Enter, Escape). |
| NFR-SAL-A11Y-03 | All form inputs shall have associated `<label>` elements or `aria-label` attributes. |
| NFR-SAL-A11Y-04 | Color shall not be the sole indicator of status; icons and text labels shall supplement color coding. |
| NFR-SAL-A11Y-05 | The seat map shall have an alternative table/list view for screen reader accessibility. |
| NFR-SAL-A11Y-06 | Minimum color contrast ratio of 4.5:1 for normal text and 3:1 for large text. |

### 6.4 Language

| ID | Requirement |
|---|---|
| NFR-SAL-LANG-01 | The primary UI language shall be English. |
| NFR-SAL-LANG-02 | The system shall support Bengali (Bangla) as a secondary language for customer-facing outputs (confirmation emails, e-tickets). |
| NFR-SAL-LANG-03 | Date formats shall follow: DD MMM YYYY (e.g., 05 Apr 2026) for display, ISO 8601 (YYYY-MM-DD) for data exchange. |
| NFR-SAL-LANG-04 | Number formatting: comma separator for thousands (e.g., 25,000.00). Currency prefix (e.g., BDT 25,000.00). |

### 6.5 Others

| ID | Requirement |
|---|---|
| NFR-SAL-OTH-01 | The application shall be responsive and functional on desktop browsers (Chrome, Firefox, Edge, Safari latest 2 versions) at minimum resolution 1280x720. |
| NFR-SAL-OTH-02 | The frontend shall be built with React 19, React Router v7, Tailwind CSS, and Lucide icons. |
| NFR-SAL-OTH-03 | The application shall provide graceful error handling with user-friendly error messages; no raw stack traces shall be shown to users. |
| NFR-SAL-OTH-04 | The system shall support browser back/forward navigation without data loss within the booking flow. |
| NFR-SAL-OTH-05 | All date/time values shall be stored and transmitted in UTC and displayed in the user's local timezone (default: Asia/Dhaka, UTC+6). |
| NFR-SAL-OTH-06 | The system shall implement optimistic UI updates for seat selection and ancillary operations with server reconciliation. |
| NFR-SAL-OTH-07 | API responses shall follow a consistent JSON structure: `{ success: boolean, data: T, error: { code: string, message: string } }`. |
| NFR-SAL-OTH-08 | The system shall implement auto-save for booking flow sessions, persisting state every 30 seconds to prevent data loss on browser crash. |

---

## 7. Resolved Requirements / Clarifications

All previously outstanding issues have been resolved by the product and commercial teams as detailed below:

| # | Item | Resolution Details |
|---|---|---|
| 1 | Exact penalty amounts/percentages per fare class for refund processing (SRS-SAL-10.2) | Y: 0%, N: 100% (Non-refundable base), H: 25% of base, D: BDT 0, J: BDT 1500 flat fee, F: BDT 0. |
| 2 | Agency credit deposit minimum threshold amount (SRS-SAL-12.4) | Minimum deposit allowed for top-up is BDT 50,000 for domestic agencies, USD 1,000 for international. |
| 3 | Group PNR deposit percentage per route (SRS-SAL-8.9) | 10% non-refundable deposit for domestic routes; 20% non-refundable deposit for international routes. |
| 4 | Premium seat pricing matrix by aircraft type (SRS-SAL-6.1) | Extra Legroom / Exit Row: +BDT 1500 per seat on Boeing 737; +BDT 1000 per seat on Dash 8-Q400. |
| 5 | Child and infant fare percentages relative to adult fare (SRS-SAL-2.3) | Child fare is 75% of adult base fare. Infant (Lap) fare is 10% of adult base fare. |
| 6 | Exchange fee structure per fare class (SRS-SAL-9.3) | Y: BDT 1000, N: BDT 3000, H: BDT 2000, Business (D/J): BDT 1500. Fare difference applies separately. |
| 7 | Email/SMS template designs for customer communications (SRS-SAL-5.5, SRS-SAL-13.1) | Standard HTML templates defined in ADM module. Layout: USBG Logo Header -> PNR -> Name -> Itinerary table -> FOP Summary. |
| 8 | Multi-currency exchange rate source and update frequency (SRS-SAL-7.7) | Sourced daily from Bangladesh Bank API at 00:01 UTC. Admin override available via ADM module. |
| 9 | Quick Sale Terminal full command set beyond AV, HE, CLS, EXIT, FOP | Added commands: `IG` (Ignore/Clear), `IR` (Ignore & Retrieve current), `RT [PNR]` (Retrieve), `SP` (Split), `RF [TKT]` (Refund). |
| 10 | Integration API contracts with INV, PRI, DCS, FFP, ADM modules | All inter-module communication is mapped to standard RESTful JSON APIs structured under `/api/v1/[module]/`. JWT authorization. |
| 11 | Maximum number of simultaneous Group PNR holds per agency | An agency can hold a maximum of 3 active (un-ticketed) Group PNRs simultaneously. |
| 12 | Void window duration for e-tickets | Exactly 24 hours from the exact timestamp of issuance (ticket creation), strictly enforced. |

---

## 8. Requirement Elicitation Technique and Requirement Provider

| Technique | Description | Provider / Source |
|---|---|---|
| Stakeholder Interviews | Structured interviews with sales operations team, finance team, and agency partners | US-Bangla Airlines Sales Department, Finance Department |
| Document Analysis | Review of existing booking procedures, fare rules, and agency agreements | US-Bangla Airlines Operations Manual, Agency Contracts |
| System Analysis | Analysis of current reservation system (if any) and workflow mapping | IT Department, Legacy System Documentation |
| Observation | Observation of sales agents performing bookings at ticket counters | Sales Counter Staff, Airport Operations |
| Prototyping | Interactive UI prototypes for booking flow, seat map, and terminal interface | UI/UX Design Team |
| Workshop | Joint requirement workshops with cross-functional teams (Sales, Finance, IT, Operations) | All stakeholders |
| Benchmarking | Analysis of industry-standard PSS systems (Amadeus, Sabre, Travelport) for feature parity | Industry Research, IATA Standards |

---

## 9. Appendix

### 9.1 Acronyms

| Acronym | Full Form |
|---|---|
| A11y | Accessibility |
| ADM | Administration Module |
| ADT | Adult Passenger Type |
| AED | United Arab Emirates Dirham |
| API | Application Programming Interface |
| AVML | Asian Vegetarian Meal |
| AVIH | Animal in Hold |
| AV | Availability (terminal command) |
| BBML | Baby Meal |
| BDT | Bangladeshi Taka |
| BLND | Blind Passenger |
| CBBG | Cabin Baggage |
| CC | Client Component |
| CHD | Child Passenger Type |
| CHML | Child Meal |
| CLS | Clear Screen (terminal command) |
| CRM | Customer Relationship Management |
| CRUD | Create, Read, Update, Delete |
| CSRF | Cross-Site Request Forgery |
| CSV | Comma-Separated Values |
| DAC | Dhaka (Hazrat Shahjalal International Airport) |
| DBML | Diabetic Meal |
| DCS | Departure Control System |
| DEAF | Deaf Passenger |
| DEL | Delhi (Indira Gandhi International Airport) |
| DXB | Dubai (Dubai International Airport) |
| EMD | Electronic Miscellaneous Document |
| EXST | Extra Seat |
| FFP | Frequent Flyer Program |
| FOP | Form of Payment |
| GFML | Gluten Free Meal |
| GSA | General Sales Agent |
| HE | Help (terminal command) |
| HNML | Hindu Non-Vegetarian Meal |
| IATA | International Air Transport Association |
| INF | Infant Passenger Type |
| INR | Indian Rupee |
| INV | Inventory Module |
| JSR | Jessore (Jessore Airport) |
| JWT | JSON Web Token |
| KSML | Kosher Meal |
| LCP | Largest Contentful Paint |
| MAAS | Meet and Assist |
| MEDA | Medical Case |
| MOML | Muslim Meal |
| NFR | Non-Functional Requirement |
| NID | National Identity Document |
| PDF | Portable Document Format |
| PETC | Pet in Cabin |
| PII | Personally Identifiable Information |
| PNR | Passenger Name Record |
| POS | Point of Sale |
| PRI | Pricing Module |
| PSS | Passenger Service System |
| RBAC | Role-Based Access Control |
| RBD | Reservation Booking Designator |
| RQ | React Query (TanStack Query) |
| RSC | React Server Component |
| SA | Server Action |
| SAL | Sales & Reservations Module |
| SGD | Singapore Dollar |
| SIN | Singapore (Changi Airport) |
| SPML | Special Meal |
| SRS | Software Requirements Specification |
| SSR | Special Service Request |
| UMNR | Unaccompanied Minor |
| USD | United States Dollar |
| UTC | Coordinated Universal Time |
| VGML | Vegetarian Meal |
| WCAG | Web Content Accessibility Guidelines |
| WCHC | Wheelchair - Cabin Seat |
| WCHR | Wheelchair - Ramp |
| XSS | Cross-Site Scripting |
| ZYL | Sylhet (Osmani International Airport) |

### 9.2 Referenced Documents

| Document | Description |
|---|---|
| SRS_Airline_Modules.md | Master SRS document covering all PSS modules |
| IEEE 830-1998 | Recommended Practice for Software Requirements Specifications |
| ISO/IEC/IEEE 29148:2018 | Systems and software engineering — Requirements engineering |
| IATA Resolution 722f | Electronic Miscellaneous Document standards |
| IATA Resolution 792 | Interline Electronic Ticketing |
| IATA SSIM (Standard Schedules Information Manual) | Flight schedule data format standards |

---

*End of Document — SRS-SAL v1.0 — 5th April, 2026*

### SRS-SAL-9.1: Ticketing - E-Ticket Issuance

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-9.1 |
| **SRS Title** | Ticketing - E-Ticket Issuance |
| **Proposed Requirement and Purpose** | The system shall issue electronic tickets for confirmed and fully paid PNRs. Each passenger receives a unique e-ticket number. The e-ticket contains itinerary, passenger details, fare, taxes, and coupon data per segment. |
| **Acceptance Criteria** | 1. E-ticket issuance is triggered from the booking confirmation or PNR details view. 2. One e-ticket is generated per passenger. 3. E-ticket number format: 997-XXXXXXXXXX (13 digits, 997 = US-Bangla airline code prefix). 4. E-ticket contains: ticket number, passenger name, itinerary segments, fare breakdown, FOP, issue date, issuing agent. 5. Each segment generates a coupon with status "Open for Use". 6. E-ticket PDF is generated automatically. 7. PNR status transitions to "Ticketed". 8. E-ticket data is synchronized with the DCS module. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | PNR status is "Confirmed". Payment is fully verified. |
| **Business Rules** | BR-10.1.1: E-ticket issuance requires full payment. No partial ticketing. BR-10.1.2: E-ticket number is unique and never reused. BR-10.1.3: E-ticket issuance is irreversible; corrections require reissuance or void. BR-10.1.4: Agency users can issue tickets only within their credit/deposit balance. |
| **Post-Conditions** | E-tickets are issued. PNR status is "Ticketed". Coupons are "Open for Use". |
| **UI Components** | IssueTicketButton, TicketConfirmationDialog, TicketNumberDisplay |
| **Design Link** | — |
| **Priority** | High |

**Ticketing - E-Ticket Issuance — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Issue Ticket Button | Yes | Button | Issues e-tickets for all eligible passengers. |
| 2 | Ticket Confirmation Dialog | Yes | Dialog | Shows ticket number(s) generated. |
| 3 | Ticket Number Display | Yes | Display (text) | Generated 13-digit e-ticket number. |

---

### SRS-SAL-9.2: Ticketing - Ticket Reissuance

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-9.2 |
| **SRS Title** | Ticketing - Ticket Reissuance |
| **Proposed Requirement and Purpose** | The system shall support ticket reissuance for changes to an existing ticket such as name corrections, date changes, route changes, or class upgrades. The old ticket is voided and a new ticket is issued with updated details and any fare/tax differences collected or refunded. |
| **Acceptance Criteria** | 1. "Reissue Ticket" button is available on ticketed PNR details. 2. Reissuance wizard shows: original ticket details, proposed changes, fare difference calculation. 3. Fare difference = New Fare - Original Fare. Positive difference requires additional payment; negative may qualify for refund. 4. Penalty/fee for reissuance is calculated per fare rules from PRI. 5. New ticket number is generated; old ticket is marked "Exchanged". 6. Reissuance reason is captured. 7. All changes are logged in PNR history with old and new ticket numbers. |
| **Actors** | Sales Agent |
| **Pre-Conditions** | E-ticket exists. At least one coupon is in "Open for Use" status. |
| **Business Rules** | BR-10.2.1: Reissuance fees depend on fare class refundability rules. BR-10.2.2: Non-refundable tickets (RBD N) allow date change with fee only, not refund of fare difference. BR-10.2.3: Maximum 3 reissuances per original ticket. |
| **Post-Conditions** | Old ticket is voided/exchanged. New ticket is issued. Fare difference is collected/refunded. |
| **UI Components** | ReissueWizard, FareDifferencePanel, ReissueReasonSelect, NewTicketConfirmation |
| **Design Link** | — |
| **Priority** | High |

**Ticketing - Ticket Reissuance — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Reissue Reason | Yes | Dropdown | Reason for reissuance (schedule change, name correction, etc.). |
| 2 | Fare Difference Panel | Yes | Display (panel) | Shows fare difference: additional collect or refund. |
| 3 | New Ticket Confirmation | Yes | Display (dialog) | Shows new ticket number and fare adjustment. |

---

### SRS-SAL-9.3: Ticketing - Ticket Exchange

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-9.3 |
| **SRS Title** | Ticketing - Ticket Exchange |
| **Proposed Requirement and Purpose** | The system shall support exchanging a ticket for a completely different itinerary. Unlike reissuance (which modifies existing itinerary), exchange allows changing to a different route or significantly different schedule. The exchange calculates residual value of the original ticket and applies it to the new booking. |
| **Acceptance Criteria** | 1. "Exchange Ticket" option is available from ticketed PNR details. 2. Agent selects the new itinerary through the standard flight search/selection flow. 3. System calculates: Original Ticket Value, New Itinerary Fare, Exchange Fee, Amount Due/Refund. 4. Residual value of unused coupons is applied to the new ticket. 5. Additional collection required if new fare exceeds residual value + exchange fee. 6. Old ticket coupons are marked "Exchanged". 7. New ticket is issued against the new itinerary. |
| **Actors** | Sales Agent |
| **Pre-Conditions** | E-ticket exists with unused coupons. Exchange is permitted by fare rules. |
| **Business Rules** | BR-10.3.1: Exchange fee is defined per fare class in PRI module. BR-10.3.2: Non-refundable tickets (RBD N) lose residual value on exchange unless within free date change window. BR-10.3.3: Exchange creates a chain: original ticket → exchanged ticket(s). |
| **Post-Conditions** | Original ticket coupons are exchanged. New ticket is issued. Payment difference is settled. |
| **UI Components** | ExchangeWizard, ResidualValueDisplay, NewItinerarySearch, ExchangeSummaryPanel |
| **Design Link** | — |
| **Priority** | Medium |

**Ticketing - Ticket Exchange — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | New Itinerary Search | Yes | Search (form) | Search for new flights to exchange to. |
| 2 | Residual Value Display | Yes | Display (text) | Value remaining from the original ticket. |
| 3 | Exchange Summary Panel | Yes | Display (panel) | Shows original ticket, new itinerary, fare difference, penalties. |

---

### SRS-SAL-9.4: Ticketing - Coupon Status Tracking

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-9.4 |
| **SRS Title** | Ticketing - Coupon Status Tracking |
| **Proposed Requirement and Purpose** | The system shall track the status of each coupon (segment) within an e-ticket. Coupon statuses: Open (available for use), Issued (ticket issued but not yet checked in), Used (flown), Refunded (refund processed), Void (cancelled), Exchanged (exchanged to new ticket). |
| **Acceptance Criteria** | 1. Each e-ticket displays coupons with segment details and current status. 2. Coupon statuses are color-coded: Open = blue, Issued = green, Used = gray, Refunded = purple, Void = red, Exchanged = orange. 3. Status transitions are automated: Open → Issued (on ticket issuance), Issued → Used (on boarding via DCS), Issued → Refunded (on refund). 4. Manual void is available for Sales Agents (within void window). 5. Coupon status history is viewable. |
| **Actors** | Sales Agent, Agency User (GSA), Finance Officer |
| **Pre-Conditions** | E-ticket has been issued. |
| **Business Rules** | BR-10.4.1: Void is allowed within 24 hours of issuance (configurable in ADM). BR-10.4.2: Used coupons cannot be refunded or exchanged. BR-10.4.3: DCS module automatically updates coupon status to "Used" upon boarding. |
| **Post-Conditions** | Coupon statuses reflect current state. |
| **UI Components** | CouponStatusTable, CouponStatusBadge, CouponHistoryPopover |
| **Design Link** | — |
| **Priority** | High |

**Ticketing - Coupon Status Tracking — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Coupon Number | Yes | Display (column) | Coupon sequence number within the ticket. |
| 2 | Segment | Yes | Display (column) | Flight segment the coupon applies to. |
| 3 | Status | Yes | Display (badge) | Coupon status: Open, Used, Exchanged, Refunded, Void, Flown. |
| 4 | Coupon History Popover | No | Display (popover) | Detailed history of status changes on hover/click. |

---

### SRS-SAL-9.5: Ticketing - Ticket Printing

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-9.5 |
| **SRS Title** | Ticketing - Ticket Printing |
| **Proposed Requirement and Purpose** | The system shall generate a printable e-ticket document in IATA standard format. The document includes ticket number, passenger name, itinerary, fare details, FOP, baggage allowance, and terms & conditions. |
| **Acceptance Criteria** | 1. "Print Ticket" button generates a print-ready view. 2. Ticket layout follows IATA e-ticket receipt standard format. 3. Includes: airline name/logo, ticket number, PNR, passenger name, itinerary (per segment: flight, date, class, status), fare/tax breakdown, FOP, baggage allowance, booking reference. 4. Barcode/QR code is generated for the ticket number. 5. Print dialog opens with correct paper size (A4). 6. Multiple tickets can be batch-printed for a PNR. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | E-ticket has been issued. |
| **Business Rules** | BR-10.5.1: Ticket print template is managed in ADM module. |
| **Post-Conditions** | Ticket is printed or PDF downloaded. |
| **UI Components** | PrintTicketButton, TicketPrintPreview, BatchPrintOption, QRCodeGenerator |
| **Design Link** | — |
| **Priority** | Medium |

**Ticketing - Ticket Printing — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Print Ticket Button | Yes | Button (Printer icon) | Prints the e-ticket receipt. |
| 2 | Ticket Print Preview | No | Display (modal) | Preview of the printed ticket layout. |
| 3 | Batch Print Option | No | Checkbox | Select multiple tickets for batch printing. |
| 4 | QR Code | Yes | Display (on ticket) | QR code for digital verification. |

---

### SRS-SAL-10.1: Refund - Segment/Coupon Selection

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-10.1 |
| **SRS Title** | Refund - Segment/Coupon Selection |
| **Proposed Requirement and Purpose** | The system shall allow the agent to select specific segments (coupons) for refund. The agent can choose to refund individual segments (partial refund) or all segments (full refund). Only unused coupons (status: Open or Issued) are eligible for refund. |
| **Acceptance Criteria** | 1. "Initiate Refund" button is available on ticketed PNR details. 2. Refund screen displays all coupons with checkboxes. 3. Used, Void, and Exchanged coupons are disabled (not selectable). 4. Agent selects one or more coupons for refund. 5. "Select All" option selects all eligible coupons. 6. Selected coupons are highlighted. 7. "Next" button proceeds to penalty calculation. |
| **Actors** | Sales Agent, Finance Officer |
| **Pre-Conditions** | E-ticket exists with at least one unused coupon. PNR is not already fully refunded. |
| **Business Rules** | BR-11.1.1: Only coupons with status "Open" or "Issued" are refundable. BR-11.1.2: If all coupons are selected, it is a full refund. If partial, it is a partial refund. |
| **Post-Conditions** | Selected coupons are marked for refund processing. |
| **UI Components** | CouponCheckboxList, SelectAllButton, CouponStatusIndicator, NextButton |
| **Design Link** | — |
| **Priority** | High |

**Refund - Segment/Coupon Selection — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Coupon Checkbox List | Yes | Checkbox (per coupon) | Select coupons/segments to refund. |
| 2 | Select All Button | No | Button | Selects all eligible coupons. |
| 3 | Coupon Status Indicator | Yes | Display (badge per coupon) | Shows current status; only "Open" coupons are refundable. |
| 4 | Next Button | Yes | Button | Proceeds to penalty calculation step. |

---

### SRS-SAL-10.2: Refund - Penalty Calculation

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-10.2 |
| **SRS Title** | Refund - Penalty Calculation |
| **Proposed Requirement and Purpose** | The system shall calculate the refund penalty based on the fare rules associated with the ticket's fare class. The penalty is deducted from the refundable amount. Different fare classes have different penalty structures as defined in the PRI module. |
| **Acceptance Criteria** | 1. Penalty is auto-calculated based on the fare class rules from PRI. 2. Penalty calculation shows: fare class, penalty rule name, penalty amount (fixed or percentage). 3. For refundable classes (Y, D, J, F): penalty may be zero or a flat fee. 4. For non-refundable classes (N): refund amount is zero (only taxes may be refunded). 5. For partially refundable classes (H): penalty is a percentage of the base fare. 6. Penalty can be overridden by a Finance Officer with documented reason. 7. Penalty breakdown is displayed before confirmation. |
| **Actors** | Sales Agent, Finance Officer |
| **Pre-Conditions** | Segments have been selected for refund. Fare rules are available from PRI. |
| **Business Rules** | BR-11.2.1: Refundability by RBD: Y = Refundable, N = Non-refundable (taxes only), H = Partially Refundable, D/J/F = Refundable. BR-11.2.2: Penalty override requires Finance Officer role and documented justification. BR-11.2.3: No-show penalty (if applicable) is applied in addition to cancellation penalty. |
| **Post-Conditions** | Penalty amount is calculated and displayed. |
| **UI Components** | PenaltyCalculationPanel, FareRuleDisplay, PenaltyOverrideForm, PenaltyBreakdownTable |
| **Design Link** | — |
| **Priority** | High |

**Refund - Penalty Calculation — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Penalty Amount | Yes | Display (text) | Calculated penalty based on fare rules. |
| 2 | Fare Rule Display | Yes | Display (panel) | Shows applicable fare rules governing the refund. |
| 3 | Penalty Override | No | Number Input (with authorization) | Manual penalty override; requires supervisor approval. |
| 4 | Penalty Breakdown Table | Yes | Display (table) | Per-coupon penalty details. |

---

### SRS-SAL-10.3: Refund - Refund Summary

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-10.3 |
| **SRS Title** | Refund - Refund Summary |
| **Proposed Requirement and Purpose** | The system shall display a comprehensive refund summary before the agent confirms the refund. The summary shows the original fare, taxes, penalty, and the net refund amount to be returned. |
| **Acceptance Criteria** | 1. Summary displays: Original Base Fare, Original Taxes, Penalty Amount, Refundable Base Fare, Refundable Taxes, Net Refund Amount. 2. Net Refund = (Refundable Fare + Refundable Taxes) - Penalty. 3. If net refund is zero or negative, a warning is displayed: "No refundable amount for this transaction." 4. Refund currency matches the original payment currency. 5. FOP for refund is displayed (same as original payment method by default). 6. Summary is printable. |
| **Actors** | Sales Agent, Finance Officer |
| **Pre-Conditions** | Penalty has been calculated. |
| **Business Rules** | BR-11.3.1: Gateway fees are non-refundable. BR-11.3.2: Refund is processed to the original form of payment. BR-11.3.3: If original payment was cash, refund is cash (from cashbox). |
| **Post-Conditions** | Refund summary is displayed for confirmation. |
| **UI Components** | RefundSummaryTable, NetRefundHighlight, RefundWarning, PrintSummaryButton |
| **Design Link** | — |
| **Priority** | High |

**Refund - Refund Summary — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Refund Summary Table | Yes | Display (table) | Line items: original fare, taxes, penalties, net refund per coupon. |
| 2 | Net Refund Amount | Yes | Display (highlighted text) | Total refund amount prominently displayed. |
| 3 | Refund Warning | No | Display (alert) | Warnings about non-refundable components. |
| 4 | Print Summary Button | No | Button | Prints the refund summary. |

---

### SRS-SAL-10.4: Refund - Confirm and Process

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-10.4 |
| **SRS Title** | Refund - Confirm and Process |
| **Proposed Requirement and Purpose** | The system shall process the refund upon agent confirmation. The refund updates the coupon statuses to "Refunded", updates the PNR status, records the refund transaction, and triggers the financial reversal. |
| **Acceptance Criteria** | 1. "Confirm Refund" button is displayed after summary review. 2. Confirmation dialog: "Process refund of [Amount] [Currency] for PNR [PNR]? This action cannot be undone." 3. Upon confirmation: coupon statuses change to "Refunded", refund transaction is created, PNR status updates to "Refunded" (full) or "Partially Refunded" (partial). 4. Refund reference number is generated: RFD-XXXXXXXX. 5. Refund amount is recorded in the cashbox (if cash) or noted for bank reversal. 6. Refund confirmation receipt is generated. 7. Refund notification email is sent to the customer. |
| **Actors** | Sales Agent, Finance Officer |
| **Pre-Conditions** | Refund summary has been reviewed. Agent has refund processing permission. |
| **Business Rules** | BR-11.4.1: Refunds above a configurable threshold require Finance Officer approval. BR-11.4.2: Cash refunds debit the agent's cashbox. BR-11.4.3: Credit card refunds generate a reversal request to the payment gateway. BR-11.4.4: Refund processing is atomic; partial failures result in rollback. |
| **Post-Conditions** | Refund is processed. Coupons are refunded. PNR status is updated. Financial records are updated. |
| **UI Components** | ConfirmRefundButton, RefundConfirmationDialog, RefundReceiptView, RefundRefNumber |
| **Design Link** | — |
| **Priority** | High |

**Refund - Confirm and Process — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Confirm Refund Button | Yes | Button | Processes the refund after final confirmation. |
| 2 | Confirmation Dialog | Yes | Dialog | Final confirmation showing net refund amount. |
| 3 | Refund Receipt View | Yes | Display (panel) | Shows refund receipt with reference number. |
| 4 | Refund Reference Number | Yes | Display (text) | Unique refund transaction reference. |

---

### SRS-SAL-10.5: Refund - Refundability Rules

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-10.5 |
| **SRS Title** | Refund - Refundability Rules |
| **Proposed Requirement and Purpose** | The system shall enforce refundability rules based on the fare class. Rules: Refundable (full refund minus penalty), Non-refundable (taxes only), Partially Refundable (percentage of fare), Free Date Change (no refund but free date change), Date Change with Fee (no refund but date change with fee). These rules are sourced from the PRI module and displayed to the agent. |
| **Acceptance Criteria** | 1. Refundability rule is displayed on the ticket and PNR details for each segment. 2. Rules by RBD: Y = Refundable, N = Non-refundable, H = Partially Refundable, D = Refundable, J = Refundable, F = Refundable. 3. Non-refundable tickets show "Non-refundable" badge; only taxes appear in the refund calculation. 4. "Free Date Change" and "Date Change with Fee" options are presented as alternatives to refund for applicable classes. 5. Rules are enforced programmatically; the system blocks refund attempts that violate rules (unless overridden by Finance Officer). |
| **Actors** | Sales Agent, Finance Officer |
| **Pre-Conditions** | PNR/ticket exists with fare class data. |
| **Business Rules** | BR-11.5.1: Refundability is determined by the fare class at the time of original ticketing, not current class. BR-11.5.2: Date change options (free or with fee) trigger reissuance workflow instead of refund. BR-11.5.3: Finance Officer override of non-refundable rule requires documented exceptional circumstance. |
| **Post-Conditions** | Refundability rules are enforced and displayed. |
| **UI Components** | RefundabilityBadge, RefundRuleInfoPanel, DateChangeOption, FinanceOverrideButton |
| **Design Link** | — |
| **Priority** | High |

**Refund - Refundability Rules — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Refundability Badge | Yes | Display (badge) | Refundable (green) / Non-Refundable (red) / Partial (amber). |
| 2 | Refund Rule Info Panel | Yes | Display (panel) | Detailed fare rule explanation. |
| 3 | Date Change Option | No | Button | Alternative to refund: change travel dates instead. |
| 4 | Finance Override Button | No | Button | Finance team override for non-refundable tickets (special authorization). |

---

### SRS-SAL-11.1: Cashbox - Open/Close

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-11.1 |
| **SRS Title** | Cashbox - Open/Close |
| **Proposed Requirement and Purpose** | The system shall allow a Sales Agent to open a cashbox session at the start of their shift and close it at the end. Opening records the starting balance; closing records the ending balance and generates a reconciliation summary. |
| **Acceptance Criteria** | 1. "Open Cashbox" button is available when no cashbox is active. 2. Opening requires: starting cash balance (numeric input), opening remarks (optional). 3. Only one cashbox can be active per agent at a time. 4. "Close Cashbox" button is available when a cashbox is open. 5. Closing displays: starting balance, total cash in, total cash out, expected closing balance, actual closing balance (agent input), difference. 6. If difference exceeds a threshold, a warning is shown and Finance Officer notification is triggered. 7. Cashbox session is timestamped (open time, close time). |
| **Actors** | Sales Agent |
| **Pre-Conditions** | Agent is authenticated with cashbox permission. |
| **Business Rules** | BR-12.1.1: An agent cannot process cash payments without an open cashbox. BR-12.1.2: Cashbox discrepancy threshold is configurable (default: BDT 500). BR-12.1.3: Unclosed cashboxes at end of day generate an alert to the supervisor. |
| **Post-Conditions** | Cashbox session is created (open) or completed (close). |
| **UI Components** | OpenCashboxForm, CloseCashboxSummary, BalanceInput, DiscrepancyWarning |
| **Design Link** | — |
| **Priority** | High |

**Cashbox - Open/Close — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Opening Balance | Yes | Number Input | Cash amount in the register at opening. |
| 2 | Currency | Yes | Dropdown | Currency for the cashbox session. |
| 3 | Close Cashbox Button | Yes | Button | Closes the cashbox session. |
| 4 | Closing Summary | Yes | Display (panel) | Shows expected vs. actual balance, discrepancy. |
| 5 | Discrepancy Warning | No | Display (alert) | Shown if actual balance differs from expected. |

---

### SRS-SAL-11.2: Cashbox - Cash In/Out

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-11.2 |
| **SRS Title** | Cashbox - Cash In/Out |
| **Proposed Requirement and Purpose** | The system shall track all cash-in and cash-out transactions within a cashbox session. Cash-in includes: ticket sales, ancillary payments, agency deposits. Cash-out includes: refunds, petty cash, deposits to bank. Each transaction is categorized and recorded. |
| **Acceptance Criteria** | 1. Cash-in transactions are auto-recorded when a cash payment is processed. 2. Manual cash-in entry is available for non-booking receipts (e.g., agency deposit). 3. Cash-out transactions are auto-recorded when a cash refund is processed. 4. Manual cash-out entry is available for petty cash and bank deposits. 5. Each transaction shows: type (in/out), amount, category, reference, timestamp, remarks. 6. Running balance is updated after each transaction. 7. Transaction list is filterable by type and date range. |
| **Actors** | Sales Agent, Finance Officer |
| **Pre-Conditions** | Cashbox is open. |
| **Business Rules** | BR-12.2.1: Cash-out requires reason and reference. BR-12.2.2: Running balance cannot go negative; system blocks cash-out that would result in negative balance. BR-12.2.3: All transactions are immutable once recorded; corrections require a new reversal entry. |
| **Post-Conditions** | Transaction is recorded. Running balance is updated. |
| **UI Components** | CashInOutForm, TransactionList, RunningBalanceDisplay, CategorySelect, FilterPanel |
| **Design Link** | — |
| **Priority** | High |

**Cashbox - Cash In/Out — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Amount | Yes | Number Input | Cash-in or cash-out amount. |
| 2 | Category | Yes | Dropdown | Transaction category (e.g., Ticket Sale, Refund, Petty Cash, Float). |
| 3 | Remarks | No | Text Input | Free-text description of the transaction. |
| 4 | Transaction List | Yes | Display (table) | Chronological list of all cash-in/out transactions. |
| 5 | Running Balance | Yes | Display (text) | Current running balance of the cashbox. |
| 6 | Filter Panel | No | Display (panel) | Filter transactions by category, date range. |

---

### SRS-SAL-11.3: Cashbox - Deposit with Proof

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-11.3 |
| **SRS Title** | Cashbox - Deposit with Proof |
| **Proposed Requirement and Purpose** | The system shall allow agents to record bank deposit transactions with proof of deposit. The agent enters the deposit amount, bank name, and uploads a photo/scan of the deposit slip as proof. Finance Officer verifies the deposit. |
| **Acceptance Criteria** | 1. "Record Deposit" form shows: Amount (required), Bank Name (required), Deposit Date (required), Reference Number (required). 2. File upload for deposit proof: accepted formats JPG, PNG, PDF; max size 5 MB. 3. Deposit proof thumbnail is displayed after upload. 4. Deposit status: Submitted → Verified → Confirmed (by Finance Officer). 5. Unverified deposits are flagged in the Finance Officer's dashboard. 6. Finance Officer can approve or reject with comments. |
| **Actors** | Sales Agent (creates), Finance Officer (verifies) |
| **Pre-Conditions** | Cashbox is open. Deposit has been physically made at the bank. |
| **Business Rules** | BR-12.3.1: Deposits without proof cannot be marked as verified. BR-12.3.2: Deposit verification must occur within 48 hours. BR-12.3.3: Rejected deposits require agent explanation and re-submission. |
| **Post-Conditions** | Deposit is recorded as cash-out in the cashbox. Verification workflow is initiated. |
| **UI Components** | DepositForm, FileUpload, DepositProofThumbnail, VerificationStatusBadge, ApproveRejectButtons |
| **Design Link** | — |
| **Priority** | Medium |

**Cashbox - Deposit with Proof — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Deposit Amount | Yes | Number Input | Amount being deposited. |
| 2 | Bank Reference | Yes | Text Input | Bank deposit slip reference number. |
| 3 | Proof Upload | Yes | File Upload | Upload deposit slip image/PDF as proof. |
| 4 | Proof Thumbnail | No | Display (image thumbnail) | Preview of the uploaded proof document. |
| 5 | Verification Status Badge | Yes | Display (badge) | Pending, Verified, Rejected. |
| 6 | Approve/Reject Buttons | No | Button Group | Supervisor actions to approve or reject the deposit. |

---

### SRS-SAL-11.4: Cashbox - Transaction Reconciliation

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-11.4 |
| **SRS Title** | Cashbox - Transaction Reconciliation |
| **Proposed Requirement and Purpose** | The system shall provide a reconciliation view that compares expected cashbox balance (computed from all transactions) against the actual balance reported by the agent. Discrepancies are highlighted and require explanation. |
| **Acceptance Criteria** | 1. Reconciliation view shows: opening balance, total receipts, total disbursements, expected closing balance, actual closing balance, variance. 2. Variance = Actual - Expected. Positive = overage, Negative = shortage. 3. Variance within threshold (configurable, default BDT 500) shows green indicator. 4. Variance exceeding threshold shows red indicator and requires agent explanation. 5. Reconciliation is generated when closing cashbox or on-demand. 6. Finance Officer can review all agent reconciliation reports. 7. Historical reconciliation data is retained for 2 years. |
| **Actors** | Sales Agent (at close), Finance Officer (review) |
| **Pre-Conditions** | Cashbox has transactions. |
| **Business Rules** | BR-12.4.1: Agents must reconcile before closing cashbox. BR-12.4.2: Repeated discrepancies trigger escalation to management. BR-12.4.3: All reconciliation records are tamper-proof (immutable). |
| **Post-Conditions** | Reconciliation record is created and available for review. |
| **UI Components** | ReconciliationSummary, VarianceIndicator, ExplanationTextarea, HistoryTable |
| **Design Link** | — |
| **Priority** | High |

**Cashbox - Transaction Reconciliation — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Reconciliation Summary | Yes | Display (panel) | Expected balance, actual balance, variance. |
| 2 | Variance Indicator | Yes | Display (badge) | Green (balanced), Red (discrepancy) indicator. |
| 3 | Explanation Textarea | No | Text Area | Agent explanation for any discrepancy. |
| 4 | History Table | Yes | Display (table) | Historical reconciliation records. |

---

### SRS-SAL-11.5: Cashbox - Ledger View & Export

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-11.5 |
| **SRS Title** | Cashbox - Ledger View & Export |
| **Proposed Requirement and Purpose** | The system shall provide a ledger view showing all cashbox transactions in chronological order with running balance. The ledger is exportable to CSV, Excel, and PDF formats for financial reporting. |
| **Acceptance Criteria** | 1. Ledger displays: Date/Time, Transaction Type, Category, Reference, Debit, Credit, Balance. 2. Filterable by: date range, transaction type, category, agent. 3. Sortable by date (ascending/descending). 4. Export buttons: CSV, Excel, PDF. 5. Export includes all filtered transactions with totals. 6. PDF export includes US-Bangla Airlines header and generation timestamp. 7. Ledger loads within 5 seconds for up to 10,000 transactions. |
| **Actors** | Sales Agent (own cashbox), Finance Officer (all cashboxes) |
| **Pre-Conditions** | Cashbox transactions exist. |
| **Business Rules** | BR-12.5.1: Sales Agents can only view their own cashbox ledger. BR-12.5.2: Finance Officers can view and export all cashbox ledgers. BR-12.5.3: Exported data matches the on-screen view exactly. |
| **Post-Conditions** | Ledger is displayed or exported. |
| **UI Components** | LedgerTable, FilterPanel, ExportCSVButton, ExportExcelButton, ExportPDFButton, RunningBalanceColumn |
| **Design Link** | — |
| **Priority** | Medium |

**Cashbox - Ledger View & Export — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Ledger Table | Yes | Display (data table) | Full transaction ledger with columns: Date, Type, Category, Amount, Running Balance, User. |
| 2 | Filter Panel | No | Display (panel) | Filters: date range, category, transaction type. |
| 3 | Export CSV Button | No | Button | Exports ledger as CSV. |
| 4 | Export Excel Button | No | Button | Exports ledger as Excel. |
| 5 | Export PDF Button | No | Button | Exports ledger as PDF. |
| 6 | Running Balance Column | Yes | Display (column) | Running balance after each transaction. |

---

### SRS-SAL-12.1: Agency - Create/Read/Update/Delete

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-12.1 |
| **SRS Title** | Agency - Create/Read/Update/Delete |
| **Proposed Requirement and Purpose** | The system shall provide full CRUD operations for agency management. Agency fields: agency code, agency name, GSA flag (yes/no), address, contact person, phone, email, agreement details, commission rate, credit limit, currency permissions, document status (Active/Suspended/Terminated). |
| **Acceptance Criteria** | 1. "Create Agency" form captures: Agency Code (unique, auto-generated or manual), Agency Name (required), GSA Flag (checkbox), Address (required), City, Country, Contact Person Name (required), Phone (required), Email (required), Agreement Start Date, Agreement End Date, Commission Rate (%), Credit Limit (numeric), Currency Permissions (multi-select), Status (Active by default). 2. Agency list view with search and filter by status, GSA flag, city. 3. Edit agency opens pre-populated form. 4. Delete (soft delete) sets status to "Terminated" after confirmation. 5. Agency code is unique and immutable after creation. 6. Audit trail for all agency changes. |
| **Actors** | Sales Agent (with agency management permission), Finance Officer |
| **Pre-Conditions** | User has agency management permission. |
| **Business Rules** | BR-13.1.1: Agency code format: AG-XXXX (4 alphanumeric). BR-13.1.2: GSA agencies have extended booking privileges. BR-13.1.3: Terminated agencies cannot create new bookings but existing bookings remain active. BR-13.1.4: Credit limit of zero means cash-only transactions. |
| **Post-Conditions** | Agency record is created/updated/terminated. |
| **UI Components** | AgencyForm, AgencyListTable, AgencySearchInput, StatusSelect, GSAToggle, AuditLogPanel |
| **Design Link** | — |
| **Priority** | High |

**Agency - Create/Read/Update/Delete — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Agency Name | Yes | Text Input | Legal name of the agency. |
| 2 | IATA Code | No | Text Input | IATA agency code if applicable. |
| 3 | Contact Person | Yes | Text Input | Primary contact name. |
| 4 | Email | Yes | Text Input | Agency email address. |
| 5 | Phone | Yes | Text Input | Agency phone number. |
| 6 | Address | No | Text Area | Agency physical address. |
| 7 | Status | Yes | Dropdown | Options: Active, Suspended, Terminated. |
| 8 | GSA Toggle | No | Toggle | Designates the agency as a General Sales Agent. |
| 9 | Agency List Table | Yes | Display (data table) | Lists all agencies with search and filter. |
| 10 | Search Input | No | Text Input | Filters agencies by name, code, or contact. |

---

### SRS-SAL-12.2: Agency - Commission Configuration

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-12.2 |
| **SRS Title** | Agency - Commission Configuration |
| **Proposed Requirement and Purpose** | The system shall support flexible commission configuration: global default rate, per-agency rate, city-pair based rate, fare-class based rate, and multi-salesman commission splitting. Commissions are calculated automatically on each booking. |
| **Acceptance Criteria** | 1. Global commission rate is configurable (applies to all agencies by default). 2. Per-agency override rate can be set on the agency profile. 3. City-pair commission rules: specific commission rates for specific routes (e.g., DAC-DXB = 7%, DAC-CXB = 5%). 4. Class-based commission: different rates per fare class (e.g., Y = 5%, D = 8%). 5. Commission priority: city-pair+class > per-agency > global default. 6. Multi-salesman: commission can be split between multiple salesmen with configurable percentages. 7. Commission is auto-calculated on ticket issuance and displayed on the booking. 8. Global modification: bulk update commission rates across all or selected agencies. |
| **Actors** | Sales Agent (with commission config permission), Finance Officer |
| **Pre-Conditions** | Agency exists. |
| **Business Rules** | BR-13.2.1: Commission is calculated on the base fare, excluding taxes and fees. BR-13.2.2: Commission rate changes apply to new bookings only, not retroactively. BR-13.2.3: Multi-salesman split must total 100%. |
| **Post-Conditions** | Commission configuration is saved. Future bookings use updated rates. |
| **UI Components** | CommissionConfigPanel, GlobalRateInput, PerAgencyRateInput, CityPairRuleTable, ClassRateTable, SalesmanSplitForm |
| **Design Link** | — |
| **Priority** | High |

**Agency - Commission Configuration — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Global Commission Rate | Yes | Number Input (%) | Default commission percentage applied to all agencies. |
| 2 | Per-Agency Rate | No | Number Input (%, per agency) | Override commission rate for a specific agency. |
| 3 | City Pair Rule Table | No | Display (editable table) | Commission rates per city-pair route. |
| 4 | Class Rate Table | No | Display (editable table) | Commission rates per booking class. |
| 5 | Salesman Split Form | No | Form (fields) | Split commission between salesman and agency. |

---

### SRS-SAL-12.3: Agency - Credit Limit Management

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-12.3 |
| **SRS Title** | Agency - Credit Limit Management |
| **Proposed Requirement and Purpose** | The system shall manage credit limits for agencies. Agencies book against their credit balance. The system tracks available credit, used credit, and blocks bookings when credit is exhausted. |
| **Acceptance Criteria** | 1. Agency profile shows: Credit Limit (max), Used Credit, Available Credit (= Limit - Used). 2. Each agency booking deducts the ticket value from available credit. 3. Refunds restore credit to the agency. 4. Booking is blocked when available credit is insufficient for the fare with error: "Insufficient agency credit. Available: [Amount]. Required: [Amount]." 5. Credit limit can be adjusted by Finance Officer. 6. Credit usage history is viewable. 7. Low credit alert at configurable threshold (e.g., 20% remaining). |
| **Actors** | Finance Officer (manages), Agency User (views) |
| **Pre-Conditions** | Agency exists with a credit limit > 0. |
| **Business Rules** | BR-13.3.1: Credit is consumed at ticket issuance, not at booking creation. BR-13.3.2: Held (un-ticketed) PNRs do not consume credit. BR-13.3.3: Credit limit increase requires Finance Officer approval. |
| **Post-Conditions** | Credit balance is updated. |
| **UI Components** | CreditDashboard, CreditBarChart, CreditHistoryTable, AdjustCreditForm, LowCreditAlert |
| **Design Link** | — |
| **Priority** | High |

**Agency - Credit Limit Management — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Credit Limit | Yes | Number Input | Maximum credit amount for the agency. |
| 2 | Available Credit | Yes | Display (text) | Current available credit (limit minus outstanding). |
| 3 | Credit Bar Chart | Yes | Display (chart) | Visual bar showing used vs. available credit. |
| 4 | Credit History Table | Yes | Display (table) | Transaction history affecting credit. |
| 5 | Adjust Credit Form | No | Form (modal) | Fields: new limit, reason, effective date. |
| 6 | Low Credit Alert | No | Display (alert) | Warning when available credit falls below threshold. |

---

### SRS-SAL-12.4: Agency - Top-Up/Deposit Management

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-12.4 |
| **SRS Title** | Agency - Top-Up/Deposit Management |
| **Proposed Requirement and Purpose** | The system shall manage agency deposits (top-ups) that replenish agency credit. Agencies submit deposit requests which are verified by Finance Officers. Processing time is 15-30 minutes after verification. |
| **Acceptance Criteria** | 1. Agency can request a deposit top-up: amount, payment method, reference, proof upload. 2. Deposit request status: Submitted → Under Review → Verified → Credited. 3. Finance Officer reviews and verifies the deposit. 4. Upon verification, credit is added after 15-30 minute processing window. 5. Processing status shows estimated completion time. 6. Deposit history is viewable with all statuses. 7. Rejected deposits show reason and allow re-submission. |
| **Actors** | Agency User (requests), Finance Officer (verifies) |
| **Pre-Conditions** | Agency exists and is active. |
| **Business Rules** | BR-13.4.1: Deposit processing time is 15-30 minutes after verification. BR-13.4.2: Deposits below minimum threshold (configurable) are rejected. BR-13.4.3: Multiple pending deposits are processed in order of submission. |
| **Post-Conditions** | Agency credit balance is increased after processing. |
| **UI Components** | DepositRequestForm, DepositStatusTracker, VerificationForm, ProcessingTimer, DepositHistoryTable |
| **Design Link** | — |
| **Priority** | Medium |

**Agency - Top-Up/Deposit Management — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Deposit Amount | Yes | Number Input | Amount of the deposit/top-up. |
| 2 | Payment Method | Yes | Dropdown | Options: Bank Transfer, Cheque, Cash. |
| 3 | Reference Number | Yes | Text Input | Payment reference or receipt number. |
| 4 | Deposit Status Tracker | Yes | Display (badge) | Status: Pending, Verified, Credited, Rejected. |
| 5 | Processing Timer | No | Display (countdown) | Expected processing time countdown. |
| 6 | Deposit History Table | Yes | Display (table) | Historical deposit records with status. |

---

### SRS-SAL-12.5: Agency - Document Management

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-12.5 |
| **SRS Title** | Agency - Document Management |
| **Proposed Requirement and Purpose** | The system shall manage agency-related documents: agreements, licenses, certificates, and correspondence. Documents are uploaded, categorized, and tracked for expiry. |
| **Acceptance Criteria** | 1. Document upload: file (PDF/JPG/PNG, max 10 MB), document type (Agreement/License/Certificate/Other), title, issue date, expiry date. 2. Document list shows: title, type, issue date, expiry date, status (Valid/Expired/Expiring Soon). 3. "Expiring Soon" flag triggers 30 days before expiry. 4. Expired documents trigger an alert and optional agency status suspension. 5. Documents are downloadable. 6. Document status affects agency status (SRS-SAL-12.1). |
| **Actors** | Sales Agent (with agency management permission), Finance Officer |
| **Pre-Conditions** | Agency exists. |
| **Business Rules** | BR-13.5.1: IATA license expiry suspends agency ticketing capability. BR-13.5.2: Agreement expiry requires renewal before new bookings. BR-13.5.3: Document expiry notifications are sent 30, 14, and 7 days before expiry. |
| **Post-Conditions** | Document is stored and tracked. Expiry alerts are scheduled. |
| **UI Components** | DocumentUploadForm, DocumentListTable, ExpiryBadge, ExpiryAlertBanner, DownloadButton |
| **Design Link** | — |
| **Priority** | Low |

**Agency - Document Management — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Document Type | Yes | Dropdown | Options: Trade License, IATA Certificate, Tax Certificate, etc. |
| 2 | Document File | Yes | File Upload | Upload the document (PDF, image). |
| 3 | Expiry Date | No | Date Picker | Document expiration date. |
| 4 | Document List Table | Yes | Display (table) | All uploaded documents with type, upload date, expiry, status. |
| 5 | Expiry Badge | Yes | Display (badge) | Green (valid), Amber (expiring soon), Red (expired). |
| 6 | Expiry Alert Banner | No | Display (banner) | Warning banner for documents nearing expiry. |
| 7 | Download Button | No | Button (per document) | Downloads the document. |

---

### SRS-SAL-12.6: Agency - Currency Permissions

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-12.6 |
| **SRS Title** | Agency - Currency Permissions |
| **Proposed Requirement and Purpose** | The system shall manage which currencies an agency is authorized to transact in. Currency permissions determine which currencies are available in the fare display and payment for bookings made by the agency. |
| **Acceptance Criteria** | 1. Agency profile has a "Currency Permissions" section. 2. Multi-select of available currencies: BDT, USD, AED, SGD, INR. 3. Default currency for the agency is configurable. 4. At least one currency must be assigned. 5. Bookings by the agency only show fares in permitted currencies. 6. Payment can only be accepted in permitted currencies. |
| **Actors** | Finance Officer |
| **Pre-Conditions** | Agency exists. |
| **Business Rules** | BR-13.6.1: BDT is mandatory for all domestic route agencies. BR-13.6.2: Currency permissions are applied at the booking/payment step. |
| **Post-Conditions** | Currency permissions are saved to the agency profile. |
| **UI Components** | CurrencyMultiSelect, DefaultCurrencySelect |
| **Design Link** | — |
| **Priority** | Low |

**Agency - Currency Permissions — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Currency Multi-Select | Yes | Multi-select Dropdown | Selects which currencies the agency can transact in. |
| 2 | Default Currency Select | Yes | Dropdown | Sets the agency's default operating currency. |

---

### SRS-SAL-13.1: CRM - Communication Event Log

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-13.1 |
| **SRS Title** | CRM - Communication Event Log |
| **Proposed Requirement and Purpose** | The system shall log all customer communication events: booking confirmations, schedule change notifications, cancellation notices, refund confirmations, and marketing messages. Each event records the channel (email/SMS), content summary, recipient, and timestamp. |
| **Acceptance Criteria** | 1. Every system-generated communication creates a CRM event log entry. 2. Log entry contains: Event ID, Timestamp, Customer ID, PNR (if applicable), Channel (Email/SMS), Event Type (Confirmation/Change/Cancellation/Refund/Marketing), Subject/Summary, Recipient Address. 3. Log is viewable per customer from the customer profile. 4. Log is viewable per PNR from PNR details. 5. Log is searchable by customer, date range, and event type. |
| **Actors** | Sales Agent, Finance Officer |
| **Pre-Conditions** | Communications are generated by the system. |
| **Business Rules** | BR-14.1.1: All communications are logged regardless of delivery success. BR-14.1.2: Event logs are retained for 3 years. |
| **Post-Conditions** | Communication event is logged. |
| **UI Components** | EventLogTable, EventTypeFilter, ChannelBadge, EventDetailPopover |
| **Design Link** | — |
| **Priority** | Medium |

**CRM - Communication Event Log — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Event Type | Yes | Display (column) | Type of communication event (booking confirmation, schedule change, etc.). |
| 2 | Channel | Yes | Display (badge) | Communication channel: Email, SMS, Push. |
| 3 | Timestamp | Yes | Display (column) | Date and time of the event. |
| 4 | Recipient | Yes | Display (column) | Recipient email or phone. |
| 5 | Event Detail Popover | No | Display (popover) | Full event details on click. |
| 6 | Event Type Filter | No | Dropdown | Filters by event type. |

---

### SRS-SAL-13.2: CRM - Message Delivery Status

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-13.2 |
| **SRS Title** | CRM - Message Delivery Status |
| **Proposed Requirement and Purpose** | The system shall track the delivery status of each communication message: Queued, Sent, Delivered, Failed, Bounced. This enables agents to verify that customers received important booking communications. |
| **Acceptance Criteria** | 1. Each communication event shows delivery status. 2. Statuses: Queued (in send queue), Sent (dispatched to provider), Delivered (confirmed receipt), Failed (send error), Bounced (invalid recipient). 3. Status is updated asynchronously as delivery events are received. 4. Failed/Bounced messages show error reason. 5. "Retry" button is available for Failed messages. 6. Delivery status is color-coded: Queued = gray, Sent = blue, Delivered = green, Failed = red, Bounced = orange. |
| **Actors** | Sales Agent, Finance Officer |
| **Pre-Conditions** | Communication event exists. |
| **Business Rules** | BR-14.2.1: Retry is limited to 3 attempts per message. BR-14.2.2: Bounced email addresses are flagged on the customer profile. |
| **Post-Conditions** | Delivery status is updated and displayed. |
| **UI Components** | DeliveryStatusBadge, RetryButton, ErrorReasonTooltip |
| **Design Link** | — |
| **Priority** | Low |

**CRM - Message Delivery Status — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Delivery Status Badge | Yes | Display (badge) | Status: Sent, Delivered, Failed, Bounced. |
| 2 | Retry Button | No | Button | Retries failed message delivery. |
| 3 | Error Reason Tooltip | No | Display (tooltip) | Shows failure reason on hover. |

---

### SRS-SAL-13.3: CRM - Interaction History

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-13.3 |
| **SRS Title** | CRM - Interaction History |
| **Proposed Requirement and Purpose** | The system shall maintain a chronological interaction history per customer showing all touchpoints: bookings, modifications, payments, refunds, communications, and support interactions. This provides a 360-degree view of the customer relationship. |
| **Acceptance Criteria** | 1. Interaction history is viewable from the customer profile. 2. Timeline displays: date/time, interaction type (Booking/Modification/Payment/Refund/Communication/Support), summary, agent name, PNR reference. 3. Timeline is sorted newest-first by default with option to reverse. 4. Interaction types are filterable via checkboxes. 5. Clicking an interaction navigates to the relevant detail view (PNR, payment, etc.). 6. Timeline loads incrementally (infinite scroll or pagination). |
| **Actors** | Sales Agent, Finance Officer |
| **Pre-Conditions** | Customer exists with at least one interaction. |
| **Business Rules** | BR-14.3.1: Interaction history aggregates data from SAL, PRI, and DCS modules. BR-14.3.2: History is read-only; entries are system-generated. |
| **Post-Conditions** | None; display only. |
| **UI Components** | InteractionTimeline, TimelineFilterCheckboxes, InteractionCard, NavigationLink |
| **Design Link** | — |
| **Priority** | Low |

**CRM - Interaction History — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Interaction Timeline | Yes | Display (vertical timeline) | Chronological list of all customer interactions. |
| 2 | Timeline Filter Checkboxes | No | Checkbox Group | Filter by type: Calls, Emails, Bookings, Refunds, SSR Changes. |
| 3 | Interaction Card | Yes | Display (card per event) | Summary of each interaction with timestamp, type, details. |
| 4 | Navigation Link | No | Display (link) | Links to related PNR or ticket from the interaction. |

---

### SRS-SAL-14.1: Reports - Sales Report

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-14.1 |
| **SRS Title** | Reports - Sales Report |
| **Proposed Requirement and Purpose** | The system shall generate sales reports filterable by: date range, agency, salesman, route, fare class. The report shows: number of bookings, number of tickets, total revenue, average ticket value, breakdown by route and class. |
| **Acceptance Criteria** | 1. Report filters: Date Range (required), Agency (optional, multi-select), Salesman (optional), Route (optional, multi-select), Fare Class (optional, multi-select). 2. Summary metrics: Total Bookings, Total Tickets Issued, Total Revenue, Average Ticket Value. 3. Breakdown table: Route, Class, Ticket Count, Revenue, Percentage of Total. 4. Chart visualization: bar chart of revenue by route, pie chart by class. 5. Report generates within 10 seconds. 6. Exportable (SRS-SAL-14.6). |
| **Actors** | Sales Agent (own sales), Finance Officer (all sales) |
| **Pre-Conditions** | Sales data exists for the selected period. |
| **Business Rules** | BR-15.1.1: Sales Agents see only their own or their team's sales. BR-15.1.2: Revenue is calculated at ticket issuance date, not booking date. |
| **Post-Conditions** | Report is displayed. |
| **UI Components** | ReportFilterPanel, SummaryMetricsCards, BreakdownTable, RevenueBarChart, ClassPieChart |
| **Design Link** | — |
| **Priority** | Medium |

**Reports - Sales Report — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Date Range Filter | Yes | Date Range Picker | Start and end dates for the report. |
| 2 | Route Filter | No | Dropdown | Filter by specific route. |
| 3 | Channel Filter | No | Dropdown | Filter by booking channel. |
| 4 | Summary Metrics Cards | Yes | Display (card row) | Total bookings, revenue, average fare. |
| 5 | Breakdown Table | Yes | Display (data table) | Detailed breakdown by route, class, date. |
| 6 | Revenue Bar Chart | No | Display (chart) | Revenue visualization. |
| 7 | Class Pie Chart | No | Display (chart) | Booking distribution by class. |

---

### SRS-SAL-14.2: Reports - Commission Report

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-14.2 |
| **SRS Title** | Reports - Commission Report |
| **Proposed Requirement and Purpose** | The system shall generate commission reports showing commission earned by agencies and salesmen. Filterable by: date range, agency, salesman. Shows: booking count, total fare, commission rate, commission amount, net payable. |
| **Acceptance Criteria** | 1. Report filters: Date Range (required), Agency (optional), Salesman (optional). 2. Table columns: Agency Name, Salesman, Booking Count, Total Base Fare, Commission Rate, Commission Amount, Adjustments, Net Payable. 3. Summary row at bottom with totals. 4. Drill-down: clicking an agency row shows individual booking-level commission details. 5. Commission reconciliation status: Calculated, Verified, Paid. 6. Exportable (SRS-SAL-14.6). |
| **Actors** | Finance Officer |
| **Pre-Conditions** | Bookings with commission data exist. |
| **Business Rules** | BR-15.2.1: Commission is computed on base fare only. BR-15.2.2: Refunded bookings reduce commission proportionally. |
| **Post-Conditions** | Report is displayed. |
| **UI Components** | CommissionReportTable, DrillDownPanel, ReconciliationStatusBadge, SummaryRow |
| **Design Link** | — |
| **Priority** | Medium |

**Reports - Commission Report — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Commission Report Table | Yes | Display (data table) | Agency, bookings, gross fare, commission rate, commission amount. |
| 2 | Drill-Down Panel | No | Display (panel) | Detailed view per agency on row click. |
| 3 | Reconciliation Status Badge | Yes | Display (badge) | Paid, Pending, Overdue. |
| 4 | Summary Row | Yes | Display (footer row) | Totals across all agencies. |

---

### SRS-SAL-14.3: Reports - Booking Statistics

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-14.3 |
| **SRS Title** | Reports - Booking Statistics |
| **Proposed Requirement and Purpose** | The system shall generate booking statistics showing booking trends, conversion rates, and channel performance. Metrics include: bookings per day/week/month, confirmed vs cancelled ratio, average booking lead time, top routes, and peak booking times. |
| **Acceptance Criteria** | 1. Filters: Date Range, Route, Channel (Direct/Agency). 2. Metrics: Total Bookings, Confirmed Count, Cancelled Count, Confirmation Rate (%), Average Lead Time (days between booking and departure). 3. Trend chart: line graph of daily bookings over selected period. 4. Top 5 routes by booking volume. 5. Peak booking hours (heatmap by day of week and hour). 6. Channel distribution: Direct vs Agency percentage. 7. Exportable (SRS-SAL-14.6). |
| **Actors** | Sales Agent (limited), Finance Officer (full) |
| **Pre-Conditions** | Booking data exists. |
| **Business Rules** | BR-15.3.1: Lead time is calculated as departure date minus booking date. |
| **Post-Conditions** | Statistics are displayed. |
| **UI Components** | StatisticsCards, TrendLineChart, TopRoutesTable, BookingHeatmap, ChannelPieChart |
| **Design Link** | — |
| **Priority** | Low |

**Reports - Booking Statistics — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Total Bookings Card | Yes | Display (card) | Total booking count for the period. |
| 2 | Revenue Card | Yes | Display (card) | Total revenue. |
| 3 | Trend Line Chart | Yes | Display (chart) | Booking trends over time. |
| 4 | Top Routes Table | Yes | Display (table) | Top performing routes by bookings or revenue. |
| 5 | Booking Heatmap | No | Display (heatmap) | Day-of-week and time-of-day booking patterns. |
| 6 | Channel Pie Chart | No | Display (chart) | Bookings by channel. |

---

### SRS-SAL-14.4: Reports - Refund Report

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-14.4 |
| **SRS Title** | Reports - Refund Report |
| **Proposed Requirement and Purpose** | The system shall generate refund reports showing all refund transactions with: PNR, passenger, original fare, penalty, refund amount, refund date, refund method, agent, and reason. |
| **Acceptance Criteria** | 1. Filters: Date Range (required), Agency (optional), Route (optional), Refund Status (Processed/Pending). 2. Table columns: Refund Ref, PNR, Passenger Name, Original Fare, Penalty, Refund Amount, Refund Date, Method, Agent, Reason. 3. Summary: Total Refunds Count, Total Refund Amount, Total Penalties Collected, Net Refund Outflow. 4. Breakdown by reason (voluntary cancellation, involuntary, schedule change, etc.). 5. Exportable (SRS-SAL-14.6). |
| **Actors** | Finance Officer |
| **Pre-Conditions** | Refund data exists. |
| **Business Rules** | BR-15.4.1: Pending refunds are shown separately from processed. BR-15.4.2: Involuntary refunds (airline-initiated) are distinguished from voluntary. |
| **Post-Conditions** | Report is displayed. |
| **UI Components** | RefundReportTable, RefundSummaryCards, ReasonBreakdownChart |
| **Design Link** | — |
| **Priority** | Medium |

**Reports - Refund Report — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Refund Report Table | Yes | Display (data table) | PNR, passenger, ticket, refund amount, penalty, net refund, date. |
| 2 | Refund Summary Cards | Yes | Display (card row) | Total refunds, total penalties, net refunded. |
| 3 | Reason Breakdown Chart | No | Display (chart) | Refund reasons distribution. |

---

### SRS-SAL-14.5: Reports - Payment Reconciliation

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-14.5 |
| **SRS Title** | Reports - Payment Reconciliation |
| **Proposed Requirement and Purpose** | The system shall generate payment reconciliation reports comparing recorded payments against bank statements, gateway reports, and cashbox records. Discrepancies are flagged for investigation. |
| **Acceptance Criteria** | 1. Filters: Date Range (required), Payment Method (optional), Agent (optional). 2. Table columns: Transaction ID, Date, Method, Amount, PNR Reference, Cashbox Match (Y/N), Gateway Match (Y/N), Reconciliation Status (Matched/Unmatched/Discrepant). 3. Summary: Total Transactions, Matched Count, Unmatched Count, Discrepant Count, Total Amount Processed. 4. Discrepant transactions are highlighted in red. 5. Drill-down on discrepancy shows: expected vs actual amounts. 6. Exportable (SRS-SAL-14.6). |
| **Actors** | Finance Officer |
| **Pre-Conditions** | Payment data exists. |
| **Business Rules** | BR-15.5.1: Reconciliation runs nightly as a batch process; on-demand is also supported. BR-15.5.2: Unmatched transactions older than 7 days escalate to management. |
| **Post-Conditions** | Reconciliation report is generated. Discrepancies are flagged. |
| **UI Components** | ReconciliationTable, MatchStatusBadge, DiscrepancyHighlight, DrillDownPanel, SummaryCards |
| **Design Link** | — |
| **Priority** | Medium |

**Reports - Payment Reconciliation — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Reconciliation Table | Yes | Display (data table) | PNR, ticket, payment method, amount, match status. |
| 2 | Match Status Badge | Yes | Display (badge) | Matched (green), Unmatched (red), Partial (amber). |
| 3 | Discrepancy Highlight | Yes | Display (visual) | Row highlighting for unmatched entries. |
| 4 | Drill-Down Panel | No | Display (panel) | Details per transaction on click. |
| 5 | Summary Cards | Yes | Display (card row) | Total matched, unmatched, partial counts. |

---

### SRS-SAL-14.6: Reports - Export (CSV/Excel/PDF)

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-14.6 |
| **SRS Title** | Reports - Export (CSV/Excel/PDF) |
| **Proposed Requirement and Purpose** | The system shall provide export functionality for all reports in three formats: CSV, Excel (.xlsx), and PDF. Exports include the same data as the on-screen report with applied filters. |
| **Acceptance Criteria** | 1. Export buttons (CSV, Excel, PDF) are displayed on every report view. 2. CSV export: comma-separated, UTF-8 encoded, header row included. 3. Excel export: formatted table with headers, column widths auto-adjusted, summary row. 4. PDF export: US-Bangla Airlines letterhead, report title, date range, filters applied, table data, page numbers, generation timestamp. 5. Filename format: `[ReportName]_[DateRange]_[Timestamp].[ext]`. 6. Export includes all data matching current filters (not just current page). 7. Export starts download within 10 seconds for reports up to 50,000 rows. |
| **Actors** | Sales Agent, Finance Officer |
| **Pre-Conditions** | Report has been generated with data. |
| **Business Rules** | BR-15.6.1: PDF reports are branded with US-Bangla Airlines identity. BR-15.6.2: Exports exceeding 50,000 rows show a progress indicator. |
| **Post-Conditions** | File is downloaded to the user's device. |
| **UI Components** | ExportCSVButton, ExportExcelButton, ExportPDFButton, ExportProgressIndicator |
| **Design Link** | — |
| **Priority** | Medium |

**Reports - Export (CSV/Excel/PDF) — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Export CSV Button | Yes | Button | Exports the current report as CSV. |
| 2 | Export Excel Button | Yes | Button | Exports the current report as Excel. |
| 3 | Export PDF Button | Yes | Button | Exports the current report as PDF. |
| 4 | Export Progress Indicator | No | Display (spinner) | Shown during export generation. |

---

### SRS-SAL-15.1: Terminal - AV Command (Search)

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-15.1 |
| **SRS Title** | Terminal - AV Command (Search) |
| **Proposed Requirement and Purpose** | The Quick Sale Terminal (PSS Quick Sale Terminal v2.0) shall provide the AV command for real-time flight availability search. This is the same functionality as SRS-SAL-1.5 but described in the context of the terminal UI component. |
| **Acceptance Criteria** | 1. Terminal window has a monospace font input area with blinking cursor. 2. Terminal header displays: "PSS Quick Sale Terminal v2.0". 3. Prompt shows: `PSS>`. 4. Typing `AV DAC DXB 15APR` and pressing Enter returns availability results. 5. Results format: `FL# | DEP  | ARR  | ACFT | Y  N  H  D  J  F`. 6. Each flight on a separate line with available seats per class. 7. "0" indicates sold out for a class. 8. Command history is navigable with up/down arrows. |
| **Actors** | Sales Agent |
| **Pre-Conditions** | Terminal view is active. Agent is authenticated. |
| **Business Rules** | BR-16.1.1: Same business rules as SRS-SAL-1.5. |
| **Post-Conditions** | Results are displayed in the terminal output. |
| **UI Components** | TerminalWindow, TerminalPrompt, TerminalOutput, CommandHistory |
| **Design Link** | — |
| **Priority** | High |

**Terminal - AV Command (Search) — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Terminal Window | Yes | Display (container) | Monospace terminal interface container. |
| 2 | Terminal Prompt | Yes | Text Input (monospace) | Command input line with ">" prompt. |
| 3 | Terminal Output | Yes | Display (monospace) | Formatted flight availability results. |
| 4 | Command History | No | Action (Up/Down keys) | Navigate previous commands with arrow keys. |

---

### SRS-SAL-15.2: Terminal - HE Command (Help)

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-15.2 |
| **SRS Title** | Terminal - HE Command (Help) |
| **Proposed Requirement and Purpose** | The Quick Sale Terminal shall support the HE (Help) command that displays all available terminal commands with syntax and description. |
| **Acceptance Criteria** | 1. `HE` displays the full command reference list. 2. Each command shows: command name, syntax, brief description. 3. `HE [COMMAND]` displays detailed help for a specific command (e.g., `HE AV`). 4. Help output is formatted with consistent spacing. 5. Unknown command in `HE [COMMAND]` returns: "NO HELP AVAILABLE FOR [COMMAND]". |
| **Actors** | Sales Agent |
| **Pre-Conditions** | Terminal is active. |
| **Business Rules** | None. |
| **Post-Conditions** | Help text is displayed. |
| **UI Components** | TerminalOutput (formatted help text) |
| **Design Link** | — |
| **Priority** | Medium |

**Terminal - HE Command (Help) — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Terminal Output | Yes | Display (monospace) | Formatted help text showing available commands, syntax, and examples. |

---

### SRS-SAL-15.3: Terminal - CLS Command (Clear)

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-15.3 |
| **SRS Title** | Terminal - CLS Command (Clear) |
| **Proposed Requirement and Purpose** | The Quick Sale Terminal shall support the CLS command to clear the terminal output area, providing a clean workspace. |
| **Acceptance Criteria** | 1. `CLS` clears all text from the terminal output area. 2. Terminal prompt is reset to the first line. 3. Command history is preserved (navigable with up/down arrows). 4. No confirmation required. |
| **Actors** | Sales Agent |
| **Pre-Conditions** | Terminal is active. |
| **Business Rules** | None. |
| **Post-Conditions** | Terminal output is cleared. |
| **UI Components** | TerminalOutput (cleared) |
| **Design Link** | — |
| **Priority** | Low |

**Terminal - CLS Command (Clear) — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Terminal Output | Yes | Action (clear) | Clears all previous terminal output; resets to empty state. |

---

### SRS-SAL-15.4: Terminal - EXIT/QUIT Command

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-15.4 |
| **SRS Title** | Terminal - EXIT/QUIT Command |
| **Proposed Requirement and Purpose** | The Quick Sale Terminal shall support EXIT and QUIT commands to close the terminal session and return to the main GUI view. |
| **Acceptance Criteria** | 1. `EXIT` or `QUIT` (case-insensitive) closes the terminal window. 2. If an active booking session exists in the terminal, confirmation dialog: "Active booking in progress. Exit will discard unsaved changes. Continue?" 3. On confirm, terminal closes and user returns to the SAL dashboard. 4. On cancel, terminal remains open. 5. Completed bookings (with PNR) are not affected by exit. |
| **Actors** | Sales Agent |
| **Pre-Conditions** | Terminal is active. |
| **Business Rules** | BR-16.4.1: Unsaved booking data in the terminal session is discarded on exit. |
| **Post-Conditions** | Terminal is closed. User returns to GUI. |
| **UI Components** | ExitConfirmDialog |
| **Design Link** | — |
| **Priority** | Low |

**Terminal - EXIT/QUIT Command — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Exit Confirm Dialog | Yes | Dialog | Confirmation dialog before closing the terminal session. |

---

### SRS-SAL-15.5: Terminal - Tab Autocomplete

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-15.5 |
| **SRS Title** | Terminal - Tab Autocomplete |
| **Proposed Requirement and Purpose** | The Quick Sale Terminal shall support Tab key autocomplete for commands and airport codes. Pressing Tab after partial input completes the command or shows matching options. |
| **Acceptance Criteria** | 1. Typing `AV` + Tab completes to `AV ` (with trailing space) if unique. 2. Typing `A` + Tab shows all commands starting with "A": AV. 3. Typing `AV DA` + Tab shows matching airport codes: DAC. 4. If multiple matches exist, Tab displays all options below the prompt. 5. Double-Tab shows all available commands when input is empty. 6. Airport code autocomplete uses IATA codes and city names. 7. Autocomplete is case-insensitive. |
| **Actors** | Sales Agent |
| **Pre-Conditions** | Terminal is active. |
| **Business Rules** | BR-16.5.1: Autocomplete data includes all configured commands and all airport codes in the route master. |
| **Post-Conditions** | Input is completed or suggestions are displayed. |
| **UI Components** | AutocompleteSuggestionList |
| **Design Link** | — |
| **Priority** | Medium |

**Terminal - Tab Autocomplete — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Autocomplete Suggestion List | No | Display (dropdown) | List of matching commands shown as the user types. |

---

### SRS-SAL-16.1: Cart - Add Item to Cart

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-16.1 |
| **SRS Title** | Cart - Add Item to Cart |
| **Proposed Requirement and Purpose** | The system shall maintain a single shopping cart shared across every PNR the agent is currently working on, persisted client-side so it survives a page reload. Fare changes, ancillaries, SSR add/remove, refunds, reroutes, PNR splits, and newly added flights are all added to this cart as cart items rather than being applied immediately. |
| **Acceptance Criteria** | 1. Cart items are held in a single cart (not one cart per PNR) and persist across page reloads via browser storage. 2. Each cart item has a `kind` of FARE, ANCILLARY, SSR, REFUND, REROUTE, ANCILLARY_REFUND, SSR_REMOVE, SPLIT, or ADD_FLIGHT, and is tagged with the PNR code it belongs to (except ADD_FLIGHT, which is not yet tied to any existing PNR's ticketed segments). 3. Adding an item with the same identity as an item already in the cart updates that item in place (e.g. a PNR's FARE line stays in sync as its total changes) rather than creating a duplicate. 4. A cart-item count/indicator is visible from Booking Management so the agent always knows the cart is non-empty. 5. An item can be removed from the cart individually before checkout. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | Agent has initiated a change (fare, ancillary, SSR, refund, reroute, split, or add-flight) that is not yet paid. |
| **Business Rules** | BR-16.1.1: A cart item added with incomplete passenger details is still accepted into the cart; completeness is enforced at checkout (SRS-SAL-16.6), not at add-time. BR-16.1.2: The cart survives navigation between PNRs and between the GUI's other modules. BR-16.1.3: Removing every item belonging to a PNR from the cart does not affect that PNR's already-confirmed data. |
| **Post-Conditions** | Cart item is added, updated, or removed. Cart total reflects the change. |
| **UI Components** | CartIndicatorBadge, AddToCartAction, CartItemRow, RemoveFromCartButton |
| **Design Link** | — |
| **Priority** | High |

**Cart - Add Item to Cart — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Cart Item Kind | Yes | Enum (FARE, ANCILLARY, SSR, REFUND, REROUTE, ANCILLARY_REFUND, SSR_REMOVE, SPLIT, ADD_FLIGHT) | Determines how the item is rendered and how it is settled at checkout. |
| 2 | Cart Item Amount | Yes | Number (currency) | Contributes to the cart/PNR/selected-items total; negative for refund-type kinds. |
| 3 | PNR Code (owning) | Conditional | Text | Present on every kind except ADD_FLIGHT; groups the item under its PNR in the Global Cart View. |

---

### SRS-SAL-16.2: Cart - Global Cart View

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-16.2 |
| **SRS Title** | Cart - Global Cart View |
| **Proposed Requirement and Purpose** | The system shall provide a standalone Cart page that, when opened without reference to a specific PNR, lists every PNR that currently has items in the cart, grouped by PNR, with a route and fare/tax breakdown per item and a bottom panel to pay for the entire cart in one action. |
| **Acceptance Criteria** | 1. Cart items are grouped by owning PNR code; each group header shows the PNR code and its route. 2. Each item within a group shows its actual route and fare/tax split (not a generic "Base Fare" label) sourced from that PNR's real segment and fare-breakdown data. 3. Each PNR group offers quick-action buttons: "+ Ancillary", "+ SSR", "Booking Management", and "Manage Item". 4. A bottom summary panel totals the cart and offers a single "Complete Payment" action covering every PNR group present. 5. If the cart is empty, the view shows an empty state directing the agent back to Booking Management or Flight Search. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | The Cart page is opened without an active/selected PNR. |
| **Business Rules** | BR-16.2.1: A PNR group's items always reflect that PNR's live segment/fare data, not a cached snapshot. BR-16.2.2: "Booking Management" navigates to that PNR's full management view; "Manage Item" opens that specific cart item for editing. |
| **Post-Conditions** | None; display and navigation only until Complete Payment is used (SRS-SAL-16.8). |
| **UI Components** | GlobalCartView, PnrGroupCard, RouteFareBreakdownRow, QuickAncillaryButton, QuickSsrButton, BookingManagementLink, ManageItemButton, CompletePaymentPanel |
| **Design Link** | — |
| **Priority** | High |

**Cart - Global Cart View — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | PNR Group Header | Yes | Display (header) | PNR code and route for the group. |
| 2 | Item Route/Fare-Tax Row | Yes | Display (row) | Per-item route and fare/tax breakdown, not a flat label. |
| 3 | Quick Action Buttons | Yes | Button group | + Ancillary, + SSR, Booking Management, Manage Item. |
| 4 | Complete Payment Panel | Yes | Display + Button | Combined total and single checkout action across all groups. |

---

### SRS-SAL-16.3: Cart - Single-PNR Cart View

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-16.3 |
| **SRS Title** | Cart - Single-PNR Cart View |
| **Proposed Requirement and Purpose** | The system shall provide a single-PNR cart view opened from a specific PNR, presenting an order header with a copyable PNR code, a sticky price-summary sidebar, and a payment form, so the agent can review and pay for one PNR's queued changes without leaving that PNR's context. |
| **Acceptance Criteria** | 1. Order header displays the PNR code with a one-click copy control. 2. A sticky sidebar shows the running Total, a Fare vs. Taxes breakdown, and a "Show more" control that expands full itemization. 3. Each FARE or ADD_FLIGHT cart item renders as an expandable drawer offering action pills: Choose seats, Add bags, Add SSR, Change flight, Cancel flight. 4. Each drawer includes a "Guests" column listing passengers as avatar-initial rows with Complete/Incomplete badges and inline editing, and a "Flight details" column showing a timeline of depart/arrive/terminal/duration; when the item covers multiple legs, the flight-details column is tabbed per leg. 5. Each drawer's "Add SSR"/"Add bags"/passenger-edit controls open that item's own scoped mini-form; they do not share one bottom-of-page form with other items. 6. A "Proceed to Payment" (or "Pay Selected", see SRS-SAL-16.9) button is offered once at least one item is selected. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | The Cart page is opened for a specific PNR that has at least one cart item. |
| **Business Rules** | BR-16.3.1: Editing a passenger or adding an ancillary/SSR from one item's drawer affects only that item's own scoped state until saved to the cart. BR-16.3.2: The sidebar total always reflects only the currently selected items (SRS-SAL-16.9). |
| **Post-Conditions** | None; display and in-drawer editing only until payment is completed. |
| **UI Components** | PnrCartView, OrderHeader, CopyPnrButton, StickyPriceSummary, ShowMoreToggle, CartItemDrawer, ActionPill, GuestsColumn, PassengerAvatarRow, CompleteIncompleteBadge, FlightDetailsColumn, LegTabs, ItemScopedMiniForm, ProceedToPaymentButton |
| **Design Link** | — |
| **Priority** | High |

**Cart - Single-PNR Cart View — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Copyable PNR Code | Yes | Display + Button | One-click copy of the PNR code. |
| 2 | Price Summary Sidebar | Yes | Display (sticky panel) | Total, Fare, Taxes, expandable itemization. |
| 3 | Cart Item Drawer | Yes | Display (expandable) | One per FARE/ADD_FLIGHT item, with its own action pills. |
| 4 | Guests Column | Yes | Display (list) | Avatar-initial rows, Complete/Incomplete badge, inline edit. |
| 5 | Flight Details Column | Yes | Display (timeline) | Depart/arrive/terminal/duration; tabbed per leg when multiple legs exist. |
| 6 | Item-Scoped Mini-Form | Yes | Form (per item) | Adds ancillaries/SSRs or edits passengers for that item only. |

---

### SRS-SAL-16.4: Cart - Add Flight (Independent Sibling PNR)

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-16.4 |
| **SRS Title** | Cart - Add Flight (Independent Sibling PNR) |
| **Proposed Requirement and Purpose** | The system shall allow an agent to add an additional flight to the cart as an independent shopping-cart purchase — covering any subset of the PNR's existing passengers, brand-new passengers never on the PNR, or a mix of both — which, at checkout, is issued as its own brand-new sibling PNR rather than being merged as a segment into the original PNR. |
| **Acceptance Criteria** | 1. "Add Flight" is offered from a PNR's cart/management view as a distinct action from Update Itinerary (Reroute)/Reissue. 2. The agent selects, per added flight, which of the PNR's existing passengers to include (any subset) and/or defines brand-new passengers to travel on it. 3. Any number of Add-Flight items may be queued in the same checkout, each with its own independent passenger set. 4. At checkout, each ADD_FLIGHT cart item produces a new PNR with a freshly generated 6-character code, its own e-ticket, coupons, and fare breakdown, containing only the passengers chosen for it. 5. The new PNR records the originating PNR as its parent (`parentPnr`) and is stamped with the same Booking ID as the rest of that checkout. 6. The original PNR's own segments and passenger list are unaffected by an Add-Flight checkout. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | An existing PNR is open; at least one flight is available to add. |
| **Business Rules** | BR-16.4.1: An Add-Flight item is never merged into the original PNR's segments under any circumstance — it always becomes a separate PNR at checkout. BR-16.4.2: There is no limit on the number of independent Add-Flight items per checkout beyond normal cart limits; this mirrors ordinary retail shopping-cart behavior, by explicit product decision. BR-16.4.3: A brand-new passenger added only for an Add-Flight item does not appear on the original PNR's passenger list. BR-16.4.4: The child PNR's own passenger-completeness is evaluated independently (SRS-SAL-16.6) before checkout can proceed. |
| **Post-Conditions** | One new sibling PNR exists per ADD_FLIGHT item checked out, each linked to its parent PNR and sharing the checkout's Booking ID. |
| **UI Components** | AddFlightButton, AddFlightPassengerPicker, NewPassengerForm, AddFlightCartItemRow |
| **Design Link** | — |
| **Priority** | High |

**Cart - Add Flight (Independent Sibling PNR) — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Passenger Source Picker | Yes | Selector (existing / new, per passenger) | Chooses whether each traveler on the added flight is an existing PNR passenger or a brand-new one. |
| 2 | New Passenger Fields | Conditional | Text/Select (first name, last name, title, type) | Required when a brand-new passenger is added to the flight. |
| 3 | Parent PNR Reference | Yes (system-set) | Text (read-only) | The originating PNR's code, stamped on the new sibling PNR. |

---

### SRS-SAL-16.5: Cart - Reshop / Remove Segment

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-16.5 |
| **SRS Title** | Cart - Reshop / Remove Segment |
| **Proposed Requirement and Purpose** | The system shall allow the agent to freely add and remove flights from a PNR's itinerary through the cart, rather than being limited to a strict one-for-one Update Itinerary (Reroute) replacement. |
| **Acceptance Criteria** | 1. Each row in Trip Details offers a standalone remove control that queues that segment's removal in the cart independently of adding a replacement. 2. A replacement flight can be added (via Update Itinerary or Add Flight) without requiring a segment to be removed in the same action, and a segment can be removed without requiring an immediate replacement. 3. Removing a segment that has already been ticketed queues the corresponding refund/penalty calculation as part of the same checkout. |
| **Actors** | Sales Agent |
| **Pre-Conditions** | PNR has at least one segment. |
| **Business Rules** | BR-16.5.1: Segment removal is queued to the cart, not applied immediately; it takes effect only at checkout. BR-16.5.2: A removed, ticketed segment's refund follows the same penalty rules as SRS-SAL-10.2. |
| **Post-Conditions** | Segment removal (and, where applicable, its replacement/refund) is queued in the cart pending checkout. |
| **UI Components** | RemoveSegmentButton, TripDetailsRow |
| **Design Link** | — |
| **Priority** | Medium |

**Cart - Reshop / Remove Segment — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Remove Segment Button | Yes | Button (per row) | Queues that segment's removal independently of any replacement. |

---

### SRS-SAL-16.6: Cart - Passenger Completeness Gate

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-16.6 |
| **SRS Title** | Cart - Passenger Completeness Gate |
| **Proposed Requirement and Purpose** | The system shall permit a cart item to be added even with incomplete passenger details, but shall block checkout until every passenger who would actually be ticketed by that checkout has a first name, last name, and date of birth on file. |
| **Acceptance Criteria** | 1. A cart item (including ADD_FLIGHT) can be added to the cart with placeholder or missing passenger fields. 2. The checkout action ("Complete Payment" / "Proceed to Payment" / "Pay Selected") is disabled whenever any passenger who would be ticketed by the currently selected items is missing first name, last name, or date of birth. 3. The blocking reason is surfaced to the agent (e.g. a list of incomplete passenger names) rather than a generic disabled button. 4. This rule is enforced identically whether checkout is initiated from the Cart page or from Booking Management. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | At least one item is selected for checkout. |
| **Business Rules** | BR-16.6.1: A passenger is "complete" only if first name, last name, and date of birth are all present and non-blank. BR-16.6.2: Only passengers who would actually be ticketed by the items currently selected for payment are evaluated; a passenger tied only to an unselected item does not block checkout. |
| **Post-Conditions** | Checkout proceeds only once the gate is satisfied. |
| **UI Components** | IncompletePassengerWarning, CheckoutButton (disabled state) |
| **Design Link** | — |
| **Priority** | High |

**Cart - Passenger Completeness Gate — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Completeness Check | Yes (system) | Validation (first name + last name + DOB) | Evaluated per passenger who would be ticketed by the selected items. |
| 2 | Incomplete Passenger List | Yes | Display (list) | Names blocking checkout, shown to the agent. |

---

### SRS-SAL-16.7: Cart - Booking ID / Order ID Lifecycle

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-16.7 |
| **SRS Title** | Cart - Booking ID / Order ID Lifecycle |
| **Proposed Requirement and Purpose** | The system shall generate a single Booking ID the moment the cart holds any item, distinct from any individual PNR code, and shall relabel that same identifier as the Order ID the moment payment is confirmed, without ever changing its value. |
| **Acceptance Criteria** | 1. A Booking ID is generated as soon as the cart transitions from empty to non-empty, and is shown wherever the pending cart/checkout is referenced. 2. The Booking ID persists across a page reload for as long as the cart remains non-empty. 3. Upon successful payment, the same identifier is shown as the "Order ID" everywhere the completed transaction is referenced; no new value is generated at that point. 4. When the cart returns to empty (full checkout, or all items removed), the pending Booking ID is cleared so the next cart gets a freshly generated one. 5. A PNR may accumulate several distinct Booking IDs across its lifetime, one per checkout it participated in; each is retrievable from the records (ticket, ancillaries, EMDs, SSRs, refund) that checkout produced. |
| **Actors** | Sales Agent, Agency User (GSA), Finance Officer |
| **Pre-Conditions** | None; applies whenever the cart is used. |
| **Business Rules** | BR-16.7.1: Booking ID and Order ID are the same value; only the label/status differs before vs. after payment confirmation. BR-16.7.2: A Booking ID is never reused across two distinct checkouts (see SRS-SAL-16.9 for the partial-checkout case). |
| **Post-Conditions** | A Booking ID exists for any non-empty cart; it becomes the Order ID once that cart is paid. |
| **UI Components** | PendingBookingIdBadge, OrderIdBadge |
| **Design Link** | — |
| **Priority** | High |

**Cart - Booking ID / Order ID Lifecycle — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Booking ID / Order ID | Yes (system-generated) | Text (e.g. BK123456) | Generated on first cart item; relabeled Order ID at payment; value never changes. |

---

### SRS-SAL-16.8: Cart - Combined Payment Across PNRs

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-16.8 |
| **SRS Title** | Cart - Combined Payment Across PNRs |
| **Proposed Requirement and Purpose** | The system shall allow "Complete Payment" from the Global Cart View to settle every PNR currently represented in the cart in a single action, under one shared Booking ID, rather than requiring the agent to pay PNR by PNR. |
| **Acceptance Criteria** | 1. "Complete Payment" in the Global Cart View processes every included PNR group's items in one submission. 2. All PNRs paid in that action are stamped with the same Booking ID/Order ID. 3. Each PNR's own patch (ticketing, ancillaries, SSRs, refund) is applied to that PNR's own record; no cross-PNR data is merged. 4. A single payment record/confirmation is presented summarizing all PNRs and their combined total. |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | The cart contains items for one or more PNRs. |
| **Business Rules** | BR-16.8.1: Combined payment is atomic per PNR group — a failure while settling one PNR group does not corrupt another PNR's already-applied changes, but leaves the failed group's items in the cart. BR-16.8.2: Combined payment respects the passenger-completeness gate (SRS-SAL-16.6) across all included PNRs. |
| **Post-Conditions** | Every included PNR is updated (ticketed/ancillaries/SSRs/refund as applicable) and stamped with the shared Order ID. |
| **UI Components** | CompletePaymentButton, CombinedPaymentSummary |
| **Design Link** | — |
| **Priority** | High |

**Cart - Combined Payment Across PNRs — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Complete Payment Button | Yes | Button | Settles all included PNR groups' selected items in one action. |
| 2 | Combined Payment Summary | Yes | Display | Lists every PNR settled and the shared Order ID. |

---

### SRS-SAL-16.9: Cart - Partial / Selective Checkout

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-16.9 |
| **SRS Title** | Cart - Partial / Selective Checkout |
| **Proposed Requirement and Purpose** | The system shall let the agent check or uncheck individual cart items before paying, in both the Global Cart View and a single PNR's Cart View, so that only checked items are paid and removed from the cart while unchecked items remain queued under a freshly generated Booking ID. |
| **Acceptance Criteria** | 1. Every cart item row carries a checkbox; all items default to selected. 2. Only checked items contribute to the payable total and are settled when checkout is confirmed. 3. Checked items are removed from the cart once paid; unchecked items remain in the cart afterward. 4. When any item remains in the cart after a checkout (i.e. the checkout was partial), the system assigns a brand-new pending Booking ID to the remaining items so it never collides with the Order ID that was just completed. 5. When every item is checked (a full checkout), the cart empties entirely and no new pending Booking ID is generated until the cart is used again. 6. The checkout button's label reflects the selection state (e.g. "Complete Payment" for all items selected vs. "Pay Selected (n)" for a subset). |
| **Actors** | Sales Agent, Agency User (GSA) |
| **Pre-Conditions** | The cart (global or single-PNR) contains at least one item. |
| **Business Rules** | BR-16.9.1: At least one item must be selected to enable checkout. BR-16.9.2: A freshly generated Booking ID is issued to the remaining cart contents immediately after any partial checkout completes. BR-16.9.3: Selection state is independent per view (global vs. single-PNR) but operates on the same underlying cart items. |
| **Post-Conditions** | Selected items are paid and removed from the cart; any remaining items stay in the cart under a new Booking ID. |
| **UI Components** | CartItemCheckbox, SelectedTotalDisplay, PaySelectedButton |
| **Design Link** | — |
| **Priority** | High |

**Cart - Partial / Selective Checkout — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Item Selection Checkbox | Yes | Checkbox (per item, default checked) | Determines whether that item is included in the next checkout. |
| 2 | Selected Total | Yes | Display (currency) | Total of only the currently checked items. |
| 3 | Refreshed Booking ID | Yes (system-set) | Text | New Booking ID assigned to items left in the cart after a partial checkout. |

---

### SRS-SAL-16.10: Cart - Order History Cross-Linking

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-16.10 |
| **SRS Title** | Cart - Order History Cross-Linking |
| **Proposed Requirement and Purpose** | The system shall show, within a PNR's Order History, every sibling PNR that shares its Booking ID (not only that PNR's own history), with each listed item's remove/refund control scoped correctly to whichever PNR it actually belongs to. |
| **Acceptance Criteria** | 1. Order History for a given Booking ID lists items from every PNR that shares that Booking ID, not just the PNR currently open. 2. Each item is labeled with the PNR it belongs to when that differs from the PNR currently open. 3. Remove/refund actions on a cross-linked item operate against that item's own owning PNR, not the PNR currently open. 4. The ticket portion of the order is listed per flight/segment (not a single lump line) so one leg can be removed/refunded independently of others. |
| **Actors** | Sales Agent, Agency User (GSA), Finance Officer |
| **Pre-Conditions** | The open PNR's Booking ID is shared with at least one other PNR (e.g. via Add Flight). |
| **Business Rules** | BR-16.10.1: A cross-linked item's action is always applied to its true owning PNR record, never to the PNR currently open, even though it is displayed there. BR-16.10.2: Items already reversed (refunded/voided) are shown with their reversed status rather than being removed from the list. |
| **Post-Conditions** | None for display; a remove/refund action updates the correct owning PNR. |
| **UI Components** | OrderHistoryPanel, CrossLinkedItemRow, OwningPnrLabel, ItemRemoveRefundButton |
| **Design Link** | — |
| **Priority** | Medium |

**Cart - Order History Cross-Linking — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Owning PNR Label | Yes | Display (text) | Identifies which PNR a cross-linked item actually belongs to. |
| 2 | Per-Segment Ticket Line | Yes | Display (list) | One row per flight/segment rather than one lump ticket line. |

---

### SRS-SAL-16.11: Global Search - Booking ID / Order ID Lookup

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-16.11 |
| **SRS Title** | Global Search - Booking ID / Order ID Lookup |
| **Proposed Requirement and Purpose** | The Quick Search "Search Type" dropdown shall include both "Booking ID" and "Order ID" options, both searching the same underlying field, since a PNR can carry multiple historical Booking IDs stamped across its e-ticket, ancillaries, EMDs, SSRs, refund, and booking history. The dropdown shall default to "Booking ID". |
| **Acceptance Criteria** | 1. Search Type dropdown offers a "Booking ID" option and a separate "Order ID" option. 2. Both options search the identical set of Booking ID values collected from a PNR's eticket, ancillaries, EMD records, SSRs, refund, and booking history. 3. The Search Type dropdown defaults to "Booking ID" when the search page is opened (previously defaulted to "PNR Number"). 4. Search results display the matched value under the column label matching the option chosen ("Booking ID" or "Order ID"). 5. Leaving the search value blank while "Booking ID"/"Order ID" is selected returns/filters results consistent with the other quick-search defaults. |
| **Actors** | Sales Agent, Agency User (GSA), Finance Officer |
| **Pre-Conditions** | Global Search / Quick Search is accessible to the user. |
| **Business Rules** | BR-16.11.1: A PNR's collected Booking ID set includes every distinct value found on its eticket, ancillaries, EMD records, SSRs, refund, and booking history — not only its current top-level Booking ID. BR-16.11.2: "Booking ID" and "Order ID" are alternate labels for the same search, never two different fields. |
| **Post-Conditions** | Matching PNR(s) are returned/displayed. |
| **UI Components** | SearchTypeDropdown, BookingIdOrderIdInput, ResultsList |
| **Design Link** | — |
| **Priority** | High |

**Global Search - Booking ID / Order ID Lookup — Field Specification:**

| Sl No | Field Name | Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Search Type | Yes | Dropdown (includes Booking ID, Order ID; defaults to Booking ID) | Determines which field the query is matched against. |
| 2 | Booking ID / Order ID Value | No | Text Input | Optional filter value; blank returns the default result set for the type. |

---
