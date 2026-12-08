import re

with open("d:/Sales_Final/pss_sales/Sales_srs.md", "r", encoding="utf-8") as f:
    content = f.read()

# 1. Update Workflow
old_workflow = """### 3.1 Booking Workflow

The standard booking workflow follows a linear pipeline:

```
Flight Search → Flight Selection → Customer Selection → Passenger Information
→ Seat Selection → Ancillary & SSR → Payment Processing → Booking Confirmation
```

Each step must be completed before proceeding to the next. The system preserves session state so users can navigate backward without data loss."""

new_workflow = """### 3.1 Booking Workflow

The standard pre-booking workflow follows a pipeline:

```
Flight Search → Flight Selection → Customer Selection → Passenger Information → PNR Creation (Book)
```

Once the "Book" action is executed after entering Passenger Information, a PNR is immediately generated with a `BOOKED` status, and the user is redirected to the **Booking Management Page**. From there, the post-booking operations occur:

```
Booking Management Hub → Seat Assignment → Ancillary & SSR → Payment Processing (E-Ticket Issuance) → Post-Ticketing Modifications
```

This split ensures flexibility, allowing agents to hold a booking (create a PNR without immediate payment or seat selection) and manage the lifecycle directly from the central PNR Management view."""

content = content.replace(old_workflow, new_workflow)

# 2. Add table rows for missing items
table_rows_to_add = """| SAL | PNR Management | SRS-SAL-9.10 | PNR Management - Update Itinerary (Reroute) |
| SAL | PNR Management | SRS-SAL-9.11 | PNR Management - Delete Itinerary |
| SAL | PNR Management | SRS-SAL-9.12 | PNR Management - Multi-City Customer Details |
| SAL | PNR Management | SRS-SAL-9.13 | PNR Management - Multi-City Passenger Details |
| SAL | PNR Management | SRS-SAL-9.14 | PNR Management - Multi-City Booking Management |"""

# Insert rows into table after SRS-SAL-9.9
content = content.replace("| SAL | PNR Management | SRS-SAL-9.9 | PNR Management - Group PNR |", 
                           "| SAL | PNR Management | SRS-SAL-9.9 | PNR Management - Group PNR |\n" + table_rows_to_add)

# 3. Add functional specs text at the end of section 5
new_specs = """
---

### SRS-SAL-9.10: PNR Management - Update Itinerary (Reroute)

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-9.10 |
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

### SRS-SAL-9.11: PNR Management - Delete Itinerary

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-9.11 |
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

### SRS-SAL-9.12: PNR Management - Multi-City Customer Details

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-9.12 |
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

### SRS-SAL-9.13: PNR Management - Multi-City Passenger Details

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-9.13 |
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

### SRS-SAL-9.14: PNR Management - Multi-City Booking Management

| Field | Detail |
|---|---|
| **SRS ID** | SRS-SAL-9.14 |
| **SRS Title** | Multi-City Booking Management |
| **Proposed Requirement and Purpose** | The system shall display complex multi-city itineraries in Booking Management, grouping them segment by segment and allowing independent service addition. |
| **Acceptance Criteria** | 1. Displays sequential leg summaries. 2. Seats and meals can be selected independently per segment. |
| **Actors** | Sales Agent |
| **Pre-Conditions** | Multi-City PNR Created. |
| **Business Rules** | BR-9.14.1: Fare breakdown totals across all segments. |
| **Post-Conditions** | Booking confirmed. |
| **UI Components** | SegmentTabs, MultiCityDetailsView |
| **Priority** | High |

"""

# Insert at the end before section 6
content = content.replace("## 6. Non-Functional Requirements", new_specs + "\n## 6. Non-Functional Requirements")

# 4. Update Preconditions
content = content.replace("| **Pre-Conditions** | A flight has been selected. Aircraft configuration data is available from INV. |", "| **Pre-Conditions** | PNR is created and active in Booking Management. |")
content = content.replace("| **Pre-Conditions** | Passenger information is complete. Fare class has been selected. |", "| **Pre-Conditions** | PNR is created and active in Booking Management. |")
content = content.replace("| **Pre-Conditions** | All booking steps through ancillary are complete. Fare has been calculated. |", "| **Pre-Conditions** | PNR is created and active in Booking Management. Fare has been calculated. |")

# Fix Booking Confirmation - PNR Generation
content = content.replace("The system shall generate a unique PNR (Passenger Name Record) upon successful payment.", "The system shall automatically generate a unique PNR (Passenger Name Record) after entering passenger details and clicking 'Book', placing the itinerary on hold.")
content = content.replace("PNR is auto-generated immediately after payment confirmation.", "PNR is auto-generated immediately after passenger details are saved.")
content = content.replace("| **Pre-Conditions** | Payment has been successfully recorded (any method). |", "| **Pre-Conditions** | Passenger details have been saved from the search flow. |")

with open("d:/Sales_Final/pss_sales/Sales_srs.md", "w", encoding="utf-8") as f:
    f.write(content)

print("Updated successfully.")
