# SRS – Booking Management Module

---

## SRS 2.0 – Booking Management Home

| Field | Detail |
|---|---|
| **SRS ID** | SRS2.0 |
| **SRS Title** | Booking Management – Home Dashboard |
| **Priority** | High |
| **Requirement Collection Method** | Document Analysis, Existing System Analysis, Requirements Gathering Session, Stakeholders Meeting |

### Proposed Requirement
Users shall be able to access a consolidated Booking Management dashboard that surfaces all PNR records accessible under their RBAC scope. The dashboard enables contextual search, filtering, and navigation into individual booking lifecycle actions (Issue, Reissue, Modify, Refund, Split, Ancillaries, SSR).

### Precondition
The user holds valid RBAC credentials (ADMIN, SALES, AGENCY, or CORPORATE) and has navigated to the Booking Management module from the main portal navigation.

### Business Rules

| Sl No | Field Name | Is Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | PNR Search | Yes | Text Input | Alphanumeric, 6-character standard PNR format. Triggers a direct record lookup on submit. Must be paired with the issuing GDS/PSS identifier if multi-system environment is active. |
| 2 | Ticket Number Search | No | Text Input | 13-digit numeric. Resolves to the parent PNR if a match is found. Hidden for AGENCY role if cross-agency ticket lookup is disabled by system policy. |
| 3 | Passenger Name Search | No | Text Input | Searches by surname or full name (Last/First). Returns a paginated list of matched PNRs within the user's scope. |
| 4 | Booking Date Range | No | Date Range Picker | Filters results by booking creation date. Defaults to last 30 days on initial load. |
| 5 | Travel Date Range | No | Date Range Picker | Filters results by departure date of the first flight segment. |
| 6 | Booking Status Filter | No | Multi-Select Dropdown | Values: All, Pending Issuance, Ticketed, Partially Ticketed, Cancelled, Refunded, Voided, On Hold. Defaults to All. |
| 7 | Airline Filter | No | Dropdown | Filters by operating or marketing carrier IATA code. |
| 8 | Route Filter | No | Text Input | Formatted as [IATA Origin]-[IATA Destination]. Supports partial segment match for multi-city records. |
| 9 | Agent/User Filter | No | Dropdown | Visible to ADMIN and SALES roles only. Filters bookings by the creating agent's user ID. |
| 10 | Office/Branch Filter | No | Dropdown | Visible to ADMIN role only. Filters by issuing office or branch entity. |
| 11 | Booking Results Grid | Yes | Data Grid | Displays columns: PNR, Passenger Name(s), Route Summary, Travel Date, Status, Ticket Number(s), Fare Amount, Currency, Creating Agent, Actions. Paginated at 25 records per page. Sortable by all columns. |
| 12 | Quick Action Menu | Yes | Context Menu / Button Set | Per-row inline actions rendered conditionally based on booking status and user RBAC. Available actions: View, Issue, Reissue, Modify, Refund, Split, Add Ancillary, Manage SSR, Void, Cancel. |
| 13 | Export | No | Button | Exports current filtered result set as CSV or PDF. Hidden for AGENCY role unless explicitly permitted by system policy. |
| 14 | Booking Detail Drawer | Yes | Side Panel / Modal | Clicking a PNR row expands a read-only summary: itinerary segments, passenger list, fare breakdown, ticket numbers, history log, and status timeline. |

### Post-Condition
The system renders a filtered PNR list based on applied search/filter parameters. Clicking an action from the Quick Action Menu or Booking Detail Drawer transitions the user to the corresponding operational sub-module (Issue, Reissue, Modify, etc.) with the PNR context pre-loaded.

---

## SRS 2.1 – Ticket Issuance

| Field | Detail |
|---|---|
| **SRS ID** | SRS2.1 |
| **SRS Title** | Booking Management – Ticket Issuance |
| **Priority** | High |
| **Requirement Collection Method** | Document Analysis, Existing System Analysis, Requirements Gathering Session, Stakeholders Meeting |

### Proposed Requirement
Users shall be able to initiate and complete ticket issuance for one or more passengers within a confirmed PNR. The issuance workflow validates fare conditions, form of payment, ticketing time limits, and agent authority before committing the transaction to the PSS/GDS.

### Precondition
The PNR must exist in a confirmed (HK) or waitlisted (HL) status. The user must hold ISSUE authority under their RBAC role. The ticketing time limit (TTL) must not have expired. The fare must be stored or re-priced before issuance is permitted.

### Business Rules

| Sl No | Field Name | Is Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | PNR Reference | Yes | Read-Only Text | Auto-populated from the selected booking context. Displays PNR locator and GDS/PSS source system identifier. |
| 2 | Passenger Selection | Yes | Checkbox Array | Lists all passengers in the PNR. Allows selective issuance (issue for one or subset of passengers). At least one passenger must be selected. |
| 3 | Fare Basis / Stored Fare | Yes | Read-Only Display | Renders the stored fare component per passenger: fare basis, fare amount, taxes, total. Shows a "Re-price" trigger if the stored fare is older than system-defined threshold (default: 30 minutes). |
| 4 | Ticketing Time Limit | Yes | Read-Only Display | Displays the TTL timestamp in the user's local timezone. System blocks issuance if TTL is breached; shows a warning banner if within 2 hours of TTL. |
| 5 | Form of Payment | Yes | Dropdown + Conditional Fields | Values: Cash, Credit Card, BSP/ARC, Account Credit, Voucher. Selecting Credit Card reveals: Card Type, Card Number (masked), Expiry, CVV (masked), Billing Name, Billing Address. BSP/ARC auto-populates agency billing details. |
| 6 | Credit Card Surcharge Override | No | Boolean Checkbox | Visible to ADMIN and SALES roles. Allows manual override of auto-calculated surcharge percentage. |
| 7 | Tour Code | No | Text Input | Alphanumeric. Applied to ticket for private fare validation. Hidden for AGENCY role unless IT/AT fare type is in use. |
| 8 | Endorsement Box | No | Text Input | Free-text endorsement applied to ticket. Max 70 characters. Pre-populated from fare conditions if endorsement is mandatory. |
| 9 | Commission Override | No | Numeric | Visible to ADMIN and SALES roles. Allows manual percentage or flat-amount commission entry, subject to upper bound defined by system policy. |
| 10 | Ticket Validity Override | No | Date Input | Visible to ADMIN role only. Overrides standard ticket validity end date where permitted by fare rules. |
| 11 | Send Itinerary/E-ticket | No | Boolean + Text Input | Checkbox to trigger post-issuance email dispatch. Email address pre-populated from PNR contact field; editable before confirmation. |
| 12 | Queue on Issue | No | Dropdown | Visible to ADMIN and SALES roles. Sends the PNR to a specified queue post-issuance (e.g., accounts queue, document delivery queue). |
| 13 | Issue Button | Yes | Button | Submits the issuance request to the PSS/GDS. Disabled until all required fields are valid. Displays a confirmation modal summarizing total charge before final commit. |
| 14 | Void Window Indicator | Yes | Read-Only Display | Post-issuance, displays the void eligibility window (typically same calendar day or T+24h based on airline/BSP rules). |

### Post-Condition
On successful issuance, the system assigns ticket number(s) to each passenger, updates the PNR status to "Ticketed," records the transaction in the audit log with agent ID and timestamp, and optionally dispatches the e-ticket email. The booking record in the home grid is updated accordingly.

---

## SRS 2.2 – Reissue

| Field | Detail |
|---|---|
| **SRS ID** | SRS2.2 |
| **SRS Title** | Booking Management – Ticket Reissue |
| **Priority** | High |
| **Requirement Collection Method** | Document Analysis, Existing System Analysis, Requirements Gathering Session, Stakeholders Meeting |

### Proposed Requirement
Users shall be able to reissue an existing e-ticket against a new itinerary or fare, calculating penalty fees, residual value, and additional collection (ADC) or residual credit (EMD) in conformance with the original fare rules and airline change fee schema.

### Precondition
At least one ticketed coupon must be in "Open" status. The user must hold REISSUE authority under their RBAC role. The original ticket number must be resolvable in the PSS. Airline change window must not have expired.

### Business Rules

| Sl No | Field Name | Is Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Original Ticket Number | Yes | Read-Only Text | Auto-populated from selected PNR context. Displays all ticket numbers in the booking with status per coupon. |
| 2 | Passenger Selection | Yes | Checkbox Array | Lists ticketed passengers. Selective reissue is permitted only where airline policy allows split-party changes. |
| 3 | New Itinerary Input | Yes | Segment Builder | Mirrors the Flight Search segment structure (Origin, Destination, Date, Class). Validates that the new itinerary does not produce a lower cabin class unless explicitly permitted by fare rules. |
| 4 | New Fare Retrieval | Yes | Read-Only Display + Trigger | System auto-prices the new itinerary against applicable fare rules. Displays: New Fare Amount, Taxes, Fee, Total New Value. A manual re-price trigger is available. |
| 5 | Original Fare Summary | Yes | Read-Only Display | Shows the original ticket value components: Base Fare, Taxes, Fuel Surcharge, Total Paid. Used as the residual value baseline. |
| 6 | Penalty Fee | Yes | Read-Only Display + Override | System resolves the change penalty from the fare rules. Displays: Penalty Amount, Currency, Waiver Code field (visible to ADMIN/SALES). |
| 7 | Penalty Waiver Code | No | Text Input | Visible to ADMIN and SALES roles. Alphanumeric waiver code submitted to the airline to suppress or reduce the penalty charge. |
| 8 | Additional Collection (ADC) | Yes | Read-Only Display | Calculated as: (New Total) + Penalty − (Original Total Paid). Displayed prominently. Negative ADC triggers the Residual / EMD pathway. |
| 9 | Residual / EMD Issuance | Conditional | Boolean + Display | If ADC is negative (refund owed), system offers to issue an EMD-S for the residual value or apply it as a future travel credit. Visible and actionable only when ADC is negative. |
| 10 | Form of Payment | Yes | Dropdown + Conditional Fields | Same structure as SRS2.1 Form of Payment. Original form of payment is pre-selected and locked unless ADMIN overrides. |
| 11 | Endorsement / Restriction Carry-Over | Yes | Read-Only + Editable | System carries over all endorsements from the original ticket. ADMIN may edit if new fare permits relaxed restrictions. |
| 12 | Tour Code (New) | No | Text Input | Overrides the tour code on the reissued ticket where applicable. |
| 13 | Send Updated Itinerary | No | Boolean + Text Input | Checkbox and email field, pre-populated from PNR contact. |
| 14 | Reissue Confirmation Button | Yes | Button | Locks changes and submits to PSS/GDS. Displays a confirmation modal with a full cost breakdown (Original Value, ADC, Penalty, New Ticket Total) before final commit. |

### Post-Condition
On successful reissue, the original ticket coupon(s) are marked "Used/Exchanged," new ticket number(s) are generated and associated to the PNR, the ADC or EMD is recorded in the financial ledger, and the audit log is updated with agent ID, timestamp, and change reason.

---

## SRS 2.3 – Booking Modification

| Field | Detail |
|---|---|
| **SRS ID** | SRS2.3 |
| **SRS Title** | Booking Management – Modify Booking |
| **Priority** | High |
| **Requirement Collection Method** | Document Analysis, Existing System Analysis, Requirements Gathering Session, Stakeholders Meeting |

### Proposed Requirement
Users shall be able to modify one or more editable elements of an existing PNR — including passenger name corrections, contact details, segment changes, seat reassignments, and special remarks — without necessarily triggering a full reissue, subject to airline and fare-rule constraints.

### Precondition
The PNR must be in an active, non-cancelled status. The user must hold MODIFY authority under their RBAC role. Segment changes on a ticketed booking automatically redirect to the Reissue workflow (SRS2.2) if fare impact is detected.

### Business Rules

| Sl No | Field Name | Is Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | PNR Reference | Yes | Read-Only Text | Auto-populated. Displays PNR, GDS source, last modified timestamp, and current status. |
| 2 | Name Correction | No | Text Input Array | Allows edit of title, first name, last name per passenger. System enforces airline-specific name correction rules: minor corrections (≤3 characters changed) are permitted inline; major corrections display a warning and require ADMIN confirmation. Ticket reissue is flagged as required if the airline mandates it for name changes. |
| 3 | Contact Details Update | No | Text + Phone + Email Fields | Updates phone number and email address stored in the PNR contact element. Supports multiple contact entries (primary, secondary). |
| 4 | Date/Flight Change | No | Segment Builder | Allows date or flight number change on one or more segments. System performs instant fare impact check: if fare difference is detected, user is warned and redirected to the Reissue module with pre-loaded context. If no fare impact (free change per airline waiver), modification proceeds inline. |
| 5 | Cabin / Class Change | No | Dropdown per Segment | Allows change of booking class (RBD) within the same cabin or across cabins. Triggers fare impact check. Upgrade via miles pathway is presented as an option where airline loyalty API is integrated. |
| 6 | Seat Reassignment | No | Seat Map Component | Renders an interactive seat map fetched from the airline seat inventory API. Displays available, occupied, and chargeable seats. Selected seats are stored as SSR RQST or SM elements in the PNR. |
| 7 | Meal Preference Update | No | Dropdown per Passenger per Segment | Standard IATA meal codes (VGML, KSML, BLML, etc.). Sends SSR MLML to the airline. Changes are subject to airline meal request cut-off windows. |
| 8 | Frequent Flyer Number Update | No | Text Input per Passenger | Validates the FFP number format against the operating carrier's prefix rules before storing in the PNR FOID/OSI element. |
| 9 | Remarks / OSI Edit | No | Text Area | Free-text OSI or general remarks. Added as PNR remark elements. Visible to ADMIN and SALES roles for internal operational notes. |
| 10 | Ticketing Time Limit Update | No | Date-Time Input | Visible to ADMIN and SALES roles. Extends or modifies the TTL element within the PNR. Subject to GDS/PSS permission levels. |
| 11 | Change Reason | Yes | Dropdown | Required before saving any modification. Values: Customer Request, Agent Error Correction, Schedule Change, Involuntary Re-accommodation, System Correction. Recorded in the audit log. |
| 12 | Save Modification Button | Yes | Button | Commits all staged changes to the PNR in the PSS/GDS. Displays a diff-summary confirmation modal before final save. Changes that trigger reissue are clearly flagged and redirect accordingly. |

### Post-Condition
On save, all modified elements are committed to the PNR, the audit log records the agent, change type, and timestamp. If a fare-impacted segment change was detected and confirmed for reissue, the user is transitioned to the Reissue module with full context pre-loaded.

---

## SRS 2.4 – Refund

| Field | Detail |
|---|---|
| **SRS ID** | SRS2.4 |
| **SRS Title** | Booking Management – Refund Processing |
| **Priority** | High |
| **Requirement Collection Method** | Document Analysis, Existing System Analysis, Requirements Gathering Session, Stakeholders Meeting |

### Proposed Requirement
Users shall be able to initiate and process full or partial refunds on voided or unused/partially-used ticket coupons, computing applicable cancellation penalties, tax refundability (YQ/YR handling), and net refund amounts before submission to the airline or BSP/ARC settlement layer.

### Precondition
The ticket must have at least one coupon in "Open" or "Refundable" status. The void window must have closed (for same-day void, use the void action). The user must hold REFUND authority under their RBAC role. Refund requests on BSP/ARC-settled tickets follow the applicable ADM/ACM policy.

### Business Rules

| Sl No | Field Name | Is Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Ticket Number | Yes | Read-Only Text | Auto-populated. Displays ticket number, coupon status per segment, and original issuance date. |
| 2 | Passenger Selection | Yes | Checkbox Array | Allows selective refund per passenger in a split-party scenario. |
| 3 | Refund Type | Yes | Radio Selector | Values: Full Refund, Partial Refund (Unused Coupons Only), Involuntary Refund. Involuntary Refund suppresses penalty calculation and requires supporting reason code. |
| 4 | Cancellation Penalty | Yes | Read-Only Display + Override | System resolves penalty from fare rules. Displays: Penalty Amount, Currency. ADMIN may enter a penalty waiver code to reduce or suppress the fee. |
| 5 | Penalty Waiver Code | No | Text Input | Visible to ADMIN and SALES roles. Airline-issued waiver code or internal override code to suppress penalty on involuntary cancellations. |
| 6 | Tax Refundability Matrix | Yes | Read-Only Table | System itemizes each tax/fee component and flags it as Refundable, Non-Refundable, or Partially Refundable (YQ/YR handling per airline contract). Non-refundable taxes are excluded from the net refund calculation. |
| 7 | Net Refund Amount | Yes | Read-Only Display | Calculated as: Total Paid − Cancellation Penalty − Non-Refundable Taxes/Fees. Displayed prominently in the user's configured currency. |
| 8 | Refund Method | Yes | Dropdown | Values: Original Form of Payment, Credit Shell / Future Travel Credit, EMD-S, Manual Bank Transfer. Original FOP is pre-selected. Credit Card refunds display estimated processing timeline (5–10 business days). |
| 9 | Credit Shell Expiry | Conditional | Date Input | Required if Refund Method is Credit Shell. Defaults to 12 months from issuance. ADMIN may override expiry date. |
| 10 | Refund Reason | Yes | Dropdown | Values: Customer Cancellation, Schedule Change, Airline Cancellation, No-Show, Medical, Bereavement, Duplicate Booking, Other. Recorded in the audit log and transmitted to the airline/BSP in the refund notice. |
| 11 | Supporting Document Upload | Conditional | File Upload | Required for Medical and Bereavement reasons. Accepted formats: PDF, JPG, PNG. Maximum size: 5 MB per file. |
| 12 | Airline Refund Authorization | Conditional | Text Input | Required for involuntary refunds where airline issues an authorization code. Stored in the refund transaction record. |
| 13 | Refund Confirmation Button | Yes | Button | Submits the refund request. Displays a confirmation modal with the full refund breakdown before final commit. For BSP/ARC tickets, generates an automated refund application notice. |

### Post-Condition
On confirmation, the ticket coupon(s) are marked "Refunded," the net refund is queued to the appropriate settlement layer, and the financial ledger is updated. The audit log records the agent ID, refund reason, amount, and timestamp. The passenger is notified via email if the notification option is selected.

---

## SRS 2.5 – Split PNR

| Field | Detail |
|---|---|
| **SRS ID** | SRS2.5 |
| **SRS Title** | Booking Management – Split PNR |
| **Priority** | Medium |
| **Requirement Collection Method** | Document Analysis, Existing System Analysis, Requirements Gathering Session, Stakeholders Meeting |

### Proposed Requirement
Users shall be able to detach one or more passengers from an existing multi-passenger PNR to create a new, independent child PNR, preserving all relevant itinerary, fare, and ticketing elements for the detached passengers while maintaining the integrity of the original parent PNR.

### Precondition
The PNR must contain at least two passengers. The user must hold SPLIT authority under their RBAC role. Split operations on ticketed bookings require that the target passengers' tickets are in "Open" status. GDS/PSS split command authority must be active for the user's credentials.

### Business Rules

| Sl No | Field Name | Is Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | Source PNR | Yes | Read-Only Text | Auto-populated from the selected booking context. |
| 2 | Passenger Selection for Split | Yes | Checkbox Array | Lists all passengers in the source PNR. At least one passenger must remain in the source PNR after the split; at least one passenger must be selected for the new child PNR. |
| 3 | Itinerary Carry-Over | Yes | Read-Only Display | System displays all segments that will be duplicated into the child PNR. All segments are carried over by default. Option to remove specific segments from the child PNR is available to ADMIN only. |
| 4 | Fare Element Carry-Over | Yes | Read-Only Display | Displays the fare components attributed to the selected passengers. The fare quote in the child PNR is re-priced if the original fare was group-locked or if the split changes the passenger count materially. |
| 5 | Seat Element Handling | Yes | Radio Selector | Values: Carry Seats to Child PNR (default), Cancel Seats in Child PNR. Seat carry-over is subject to the airline allowing seat split via GDS. |
| 6 | SSR / Meal Element Handling | Yes | Radio Selector | Values: Carry All SSRs (default), Carry Selected SSRs, Drop All SSRs. System lists all SSR codes; user may selectively deselect items not applicable to the split passengers. |
| 7 | Contact Information for Child PNR | Yes | Text + Phone + Email Fields | Pre-populated from the source PNR contact element. Must be confirmed or overridden before split is executed. |
| 8 | Ticket Association | Conditional | Read-Only Display | If passengers are ticketed, displays ticket numbers that will migrate to the child PNR. Warns if the split will invalidate multi-passenger fare construction. |
| 9 | Split Reason | Yes | Dropdown | Values: Separate Travel Plans, Upgrade Divergence, Different Return Dates, Involuntary Re-accommodation, Agent Correction, Other. Recorded in the audit log for both parent and child PNR. |
| 10 | New PNR Queue Placement | No | Dropdown | Visible to ADMIN and SALES roles. Sends the newly created child PNR to a specified queue for downstream processing. |
| 11 | Execute Split Button | Yes | Button | Submits the split operation to the GDS/PSS. Displays a confirmation modal naming the passengers moving to the child PNR and those remaining in the parent, with fare impact warnings if applicable. |

### Post-Condition
On execution, a new child PNR is created with a distinct locator. The selected passengers, their itinerary segments, fares, seats, and SSRs are migrated. The source PNR retains the remaining passengers with their elements intact. Both PNRs are cross-referenced in their remarks/history elements. The audit log on both records captures the agent, timestamp, and split reason.

---

## SRS 2.6 – Ancillaries

| Field | Detail |
|---|---|
| **SRS ID** | SRS2.6 |
| **SRS Title** | Booking Management – Ancillary Services |
| **Priority** | Medium |
| **Requirement Collection Method** | Document Analysis, Existing System Analysis, Requirements Gathering Session, Stakeholders Meeting |

### Proposed Requirement
Users shall be able to browse, select, and purchase post-booking ancillary products and services — including excess baggage, seat upgrades, lounge access, travel insurance, priority boarding, and other ATPCO Optional Services — for one or more passengers within a confirmed or ticketed PNR, with pricing sourced from the airline's EMD-compatible ancillary catalog.

### Precondition
The PNR must be in a confirmed or ticketed status. The airline must support ancillary service distribution via the active GDS/NDC/direct channel. The user must hold ANCILLARY authority under their RBAC role.

### Business Rules

| Sl No | Field Name | Is Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | PNR Reference | Yes | Read-Only Text | Auto-populated. Displays itinerary summary and passenger list for context. |
| 2 | Ancillary Catalog Fetch | Yes | Trigger / Read-Only Grid | System queries the airline's ancillary catalog (via ATPCO OC, NDC OfferPrice, or direct API). Displays available ancillaries grouped by category. Catalog is segment- and passenger-specific. Loading state is rendered during fetch. |
| 3 | Ancillary Category Filter | No | Tab / Dropdown | Values: All, Baggage, Seat, Meals, Lounge, Priority Services, Travel Insurance, Pet, Sports Equipment, Other. Filters the catalog display. |
| 4 | Baggage | No | Quantity Selector per Passenger per Segment | Displays available excess baggage bundles with weight/piece allowance, price per unit, and total. Maximum purchasable units are enforced per airline policy. |
| 5 | Seat Upgrade via Ancillary | No | Seat Map Component | Renders a chargeable seat map for premium seat selection (exit rows, extra legroom, bulkhead). Distinguishes from standard seat assignment (which is free). Pricing is per seat per segment. |
| 6 | Lounge Access | No | Checkbox per Passenger per Port | Displays available lounge access passes at origin airports in the itinerary. Includes lounge name, price, and validity window. |
| 7 | Priority Boarding | No | Checkbox per Passenger per Segment | Available where airline supports it. Displayed with segment context and price. |
| 8 | Travel Insurance | No | Plan Selector | Displays available insurance plans from integrated insurance provider(s). Shows: Plan Name, Coverage Summary, Premium. Selecting a plan reveals a beneficiary and contact details form. Hidden for certain AGENCY roles where insurance cross-sell is restricted. |
| 9 | Pet / Sports Equipment | No | Dropdown + Quantity | Allows pre-registration of pets (in-cabin or hold) and oversized sports equipment. Triggers an SSR PETC / SPEQ element in the PNR in addition to the EMD ancillary. |
| 10 | Selected Ancillary Summary | Yes | Running Total Display | Displays a real-time cart of all selected ancillaries: item name, passenger association, segment association, unit price, quantity, subtotal. |
| 11 | Form of Payment | Yes | Dropdown + Conditional Fields | Same structure as SRS2.1. Original FOP is pre-selected. |
| 12 | EMD Issuance Option | No | Boolean Checkbox | Visible to ADMIN and SALES roles. If checked, each purchased ancillary generates an EMD-S ticket in addition to the booking record update. Defaults to true for BSP-reporting agencies. |
| 13 | Confirm & Purchase Button | Yes | Button | Submits the ancillary purchase. Displays a final confirmation modal with the full cart summary and total charge before commit. |

### Post-Condition
On confirmation, selected ancillaries are booked against the PNR (and corresponding SSR/OSI elements are filed where applicable), EMD-S documents are issued if configured, the financial ledger is updated, and the audit log captures the agent, items purchased, amounts, and timestamp. An updated itinerary email is dispatched if notification is enabled.

---

## SRS 2.7 – SSR Management

| Field | Detail |
|---|---|
| **SRS ID** | SRS2.7 |
| **SRS Title** | Booking Management – Special Service Request (SSR) Management |
| **Priority** | Medium |
| **Requirement Collection Method** | Document Analysis, Existing System Analysis, Requirements Gathering Session, Stakeholders Meeting |

### Proposed Requirement
Users shall be able to add, modify, and cancel Special Service Requests (SSRs) and Other Service Information (OSI) elements on an existing PNR, covering the full range of IATA-standard service codes for passenger assistance, dietary requirements, document information, and operational annotations.

### Precondition
The PNR must be in an active status. The user must hold MODIFY authority under their RBAC role. SSR requests are subject to airline acceptance; the system displays the airline's response status (HK, KK, UN, NO) for each SSR element after transmission.

### Business Rules

| Sl No | Field Name | Is Required | Data Type | Business Rules |
|---|---|---|---|---|
| 1 | PNR Reference | Yes | Read-Only Text | Auto-populated. Displays all existing SSR and OSI elements currently filed in the PNR with their status codes. |
| 2 | SSR Code | Yes | Dropdown / Searchable | Standard IATA SSR code list. Grouped by category (see rows below). Supports free-text search by code or description. |
| 3 | Passenger Association | Yes | Dropdown | Associates the SSR with a specific passenger in the PNR. "All Passengers" is available for applicable codes. |
| 4 | Segment Association | Yes | Dropdown | Associates the SSR with a specific flight segment or "All Segments." Segment-specific SSRs are transmitted to the operating carrier for that leg. |
| 5 | Meal SSRs (AVML, BBML, BLML, DBML, FPML, GFML, HNML, KSML, LCML, LSML, MOML, NLML, ORML, PRML, RVML, SFML, VGML, VJML, VLML, VOML) | No | Dropdown | Dietary and meal preference codes. One meal code per passenger per segment. System warns if a meal cut-off time has passed for the segment. |
| 6 | Wheelchair / Mobility SSRs (WCHR, WCHS, WCHC, WCMP, WCBD, WCBL, WCBW) | No | Dropdown + Free Text | Wheelchair assistance codes differentiated by boarding capability. Free-text field for supplementary instructions (e.g., weight, dimensions of personal wheelchair). |
| 7 | Medical SSRs (MEDA, OXYG, STCR, DEAF, BLND) | No | Dropdown + Document Upload | Medical condition codes. MEDA requires a MEDIF form upload (PDF, max 5 MB). OXYG requires seating preference and oxygen quantity specification. |
| 8 | Document SSRs (DOCS, DOCO, DOCA) | Conditional | Structured Form | DOCS: Travel document details (type, country of issue, number, expiry, nationality, DOB, gender, name). DOCO: Visa/residence permit details. DOCA: Destination address details. Required for carriers mandating API (Advanced Passenger Information). |
| 9 | Infant SSRs (INFT, CBBG) | Conditional | Structured Form | INFT: Infant-in-arms data (name, DOB). Required if an infant passenger is associated to an adult in the PNR. CBBG: Carry-on bassinet request. |
| 10 | Unaccompanied Minor (UMNR) | No | Structured Form | Captures: Minor's age, escort name, contact phone, relationship, drop-off and pick-up contact details at origin and destination. Generates both an SSR UMNR element and an operational remark. |
| 11 | Frequent Flyer / Loyalty (FQTV, FQTS, FQTU) | No | Text Input per Carrier | FQTV: Accrual FFP number. FQTS: Status number. FQTU: Upgrade certificate. Carrier prefix validated against the segment's operating carrier. |
| 12 | Security / Redress SSRs (SSAN, DOCA) | No | Structured Form | Secure Flight / Advance Passenger Information: gender, DOB, redress number, known traveler number. Required for US-bound/departing segments. |
| 13 | OSI (Other Service Information) | No | Text Area per Carrier | Free-text remarks transmitted to a specific airline. Not SSR codes. Used for operational notes, loyalty tier notifications, VIP handling instructions. Max 70 characters per OSI line. |
| 14 | Custom Remark | No | Text Area | General PNR remark (RM element). Not transmitted to the airline. For internal agent notation only. Visible to all roles with PNR read access. |
| 15 | SSR Status Column | Yes | Read-Only Display | After transmission, each SSR row displays the airline's response status: HK (Confirmed), KK (Confirmed by Carrier), UN (Unable to Action), NO (No Action Taken), HL (Waitlisted). Pending responses display a spinner. |
| 16 | Cancel SSR | No | Button per SSR Row | Marks an existing SSR for cancellation and retransmits the updated element to the carrier. Displays a confirmation prompt. Cancellation of MEDA or UMNR SSRs generates an additional warning requiring ADMIN acknowledgement. |
| 17 | Save SSR Changes Button | Yes | Button | Commits all new or modified SSR/OSI elements to the PNR and transmits them to the relevant carriers. Displays a diff-summary modal before final save. |

### Post-Condition
On save, all SSR and OSI elements are committed to the PNR and transmitted to the respective operating carriers. Airline response statuses are fetched asynchronously and displayed in the SSR status column. The audit log records the agent, SSR changes, and timestamp. If any SSR returns a UN or NO status, the system surfaces an alert requiring agent follow-up.

---

*Document Version: 1.0 | Prepared for PSS Sales Portal | Priority: High across all sub-modules*
