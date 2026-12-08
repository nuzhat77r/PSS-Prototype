# 01 — Pricing Module Overview, Fare Classes (Create / List / Edit)

Scope of this part: SRS §1.1–1.4 (system overview), §2.1 Create Fare Class (UC-CFC-01), §2.2 List of Fare Classes (UC-CFC-02), plus the glossary and business rules they depend on (§6, §7.2, §7.3, §7.4.2).

**Sources and how they are cited**
- `SRS pN` = PDF page index N in `pricing_srs.txt`. The printed "Page N" header matches the PDF index; the TOC's page numbers do not.
- `Proto:Create` = `pricing_design_correct/CreateNewFareClass.html`. `Proto:List` = `ListOfFareClass.html`, the newer list and the one the sidebar links to. `Proto:ListOld` = `FareClassList.html`, an older variant.
- `ERD`, `ClassDiag`, `SeqDiag`, `AD`, `DFD` and `PFD` are the diagrams in `Desktop/Pricing Diagrams_Class Management/` (ERD of Fare Management.png, classDiagram/sequenceDiagram .docx, Classes_Management_*.pdf).
- `INV` = PSS Inventory backend. `SALES` = pss_sales.

Terminology: the SRS uses **Fare Class** and **Fare Basis** as synonyms (SRS p195, p203). The diagrams call the entity `FARE_BASIS`. This spec calls it **FareClass** and keeps `fare_basis` as the persistence and API alias where it helps alignment with the ERD.

---

## 1. Module overview

### 1.1 Scope and objectives (SRS p12–13)
- Authorised users create, maintain and publish fare prices.
- The same configured prices are published to every channel: the public website/IBE, agents (GDS, Back Office, Extranet, Agency) and DCS.
- Fares are created by fare basis, season/period, leg (O&D) and passenger type.
- Fares can be updated quickly through edit, duplicate and global modification.
- Configured fares can be viewed and exported.
- Every change is traceable (history). NFR 3.2 (p192) makes every create, edit and delete on fare, tax, penalty and exchange-rate records attributable to a user and timestamped.
- Supported actions across the module (p13): search, create, edit, duplicate, delete, view details/history, import/export, global modifications, copies, checks and simulations.

### 1.2 Actors and roles (SRS p13, p193)
| Actor | Role |
|---|---|
| **Pricing Admin** (called "Pricing Analyst" in the diagrams) | The only role. Full create/edit/publish/delete on every Pricing screen. There is no maker-checker step and no sub-roles (Assumptions, p193). |
| Public Website / IBE (Front Office) | Read-only consumer of published fares, web classes (brand fares) and ancillaries. |
| Travel Agents (GDS, Back Office, Extranet, Agency) | Read-only consumers of published fares, rules, taxes and penalties. |
| DCS | Read-only consumer of fare and ancillary data for check-in. |
| ATPCO | Receives fare filings through Generate ATPCO (2.22) and ATPCO Export (2.23). |
| External systems in the diagrams | Inventory PRBD (validates the PRBD link), FFP system, Travel Agency directory, Promotion system (AD/DFD/UCD). |

The flow is one-way: the Pricing Admin configures, and the channels consume. No channel writes back (p194). The Sales/IBE flow must not be modified unless explicitly requested (p193). The integration in §5 is therefore additive: Sales swaps its price source and keeps its flows.

### 1.3 Menu structure
The top navigation in every prototype reads Inventory | **Pricing** | Sales | DCS | FFP | Reports | Administration.

Pricing sidebar, as the prototypes implement it, with the SRS section for each item:

| Sidebar group | Screen (prototype file) | SRS § | Menu path in SRS |
|---|---|---|---|
| **Classes Management** | List of Rules (ListOfRules.html) | 2.4 | Classes Management > List of Rules |
| | Create Rules (CreateRules.html) | 2.3 | Classes Management > Create Rules |
| | **List of Fare Class** (ListOfFareClass.html) | **2.2** | Classes Management > List of Fare Class |
| | **Create New Fare Class** (CreateNewFareClass.html) | **2.1** | Classes Management > Create New Fare Class |
| | Time Limit Management | 2.5 | |
| | Web Classes | 2.6 | |
| **Fares Management** | Fares Setup | 2.7 | Fares Management > Fares Setup |
| | View Fares | 2.8 | |
| | Export Fares | 2.9 | |
| | Fares Global Modification | 2.10 | |
| | Fares Check (FaresCheck.html is linked but **missing** from the folder) | 2.11 | (no menu path in SRS) |
| **Taxes & Penalties** | Taxes Setup | 2.12 | |
| | Taxes Global Modification | 2.13 | |
| | Exemption of Taxes on Fareclass (ExemptionOfTaxesOnFarebasis.html) | 2.14 | |
| | Taxes Simulation | 2.15 | |
| | Penalty Setup | 2.16 | |
| | Penalty Waiver Setup | 2.17 | |
| | Copy Penalty from Fare Class (PenaltyCopy.html) | 2.18 | |
| **Other Settings** | Exchange Rate | 2.19 | |
| | Currency Conversion Restrictions | 2.20 | |
| | Passenger Types | 2.21 | |
| | Generate ATPCO | 2.22 | |
| | ATPCO Export | 2.23 | |
| | Other Services (links `OtherServices.html`, but the file is named `OthersServices.html`) | 2.24 | |
| **Other Services** (SRS) / still under Other Settings in the prototype sidebar | Ancillaries | 2.25 | Other Services > Ancillaries |
| | Tour Code | 2.26 | Other Services > Tour Code |

SRS §1.4 (p14) lists five sidebar groups and puts Ancillaries and Tour Code under a separate "Other Services" group. The prototype puts them under Other Settings. §1.1 also names "Fare Seasons" and "Fares Duplication", but neither has a use case. Both points are in §6.

### 1.4 Bird's-eye data flow
```
INVENTORY (master data, read by Pricing)            PRICING (configured by Pricing Admin)                     CONSUMERS (read-only)
-----------------------------------------           -------------------------------------------------         ----------------------------
Aircraft cabins (F/J/Y/W) ----------------------->  Rule (rule code + 18 rule categories)                     IBE / Sales (Front Office)
RBDs (A–Z, level, status, GDS, TL bands) -------->  FareClass (code, RBD, cabin, rule code, flags) -------->  Agents / BO / Extranet
Offer templates (cabin→group→RBD seats) --------->    ├─ Fares (route × season × pax × currency: OW/RT/YQ/YR)   GDS (via ATPCO filings)
Operating airports, City pairs, Metro cities ---->    ├─ Time limits (fare basis × PRBD × channel)              DCS
Flight schedules / dated flights / availability ->    ├─ Taxes (+ exemptions by fare class), Penalties,
                                                      │   Waivers, Penalty copy
                                                      ├─ Web Classes (brand) ↔ fare classes
                                                      └─ Passenger types, Exchange rates, Tour codes, Ancillaries
                                                    Pricing Engine (quote): itinerary + RBD + pax + channel/POS
                                                       → eligible fare class → fare + surcharges + taxes = total
SALES booking flow: Inventory availability (which RBDs are open) → Pricing quote per segment/pax → PNR.fareBreakdown
```
The pricing workflow (SRS §7.4.2, p207–209) runs 30 steps in a fixed order:
1. City pair validation
2. Flight number validation
3. Flight restriction validation
4. Origin validation
5. Destination validation
6. Day, time and seasonality validation
7. Journey type (OW/RT/CT)
8. Stopover and transfer evaluation
9. Point of sale
10. **RBD and fare basis validation**
11. Sales restriction validation
12. Passenger type validation (ADT/CHD/INF)
13. Minimum stay and travel restriction validation
14. Maximum stay validation
15. Fare combination validation
16. Blackout validation
17. Surcharges
18. Accompanied travel validation
19. Change penalty
20. Refund penalty
21. HIP and mileage checks
22. Child discount
23. Tour code validation
24. Agent discount
25. Other discounts
26. Fare selection, shown with its currency
27. Total = fare + surcharges + taxes
28. Tax calculation
29. Surcharge calculation
30. Sales report

---

## 2. Entities

Conventions:
- API names are camelCase. Storage names are snake_case, as in the ERD.
- Every entity carries the audit fields `createdAt`, `createdBy`, `updatedAt` and `updatedBy` (NFR 3.2, p192; ERD `created_at`/`updated_at`).
- Error contract, following Inventory: `400 {field: message}` for field errors and `409` for clashes or blocked deletes.

### 2.1 FareClass (`fare_basis`)
Sources:
- SRS field table p26–27 (Create) and p35 (List/Edit).
- UC-CFC-01 p16–17 and UC-CFC-02 p30–31.
- Proto:Create row model and validation, Proto:List.
- ERD FARE_BASIS, ClassDiag FareBasis.
- Glossary p195 and p203: "identifier (up to eight characters)… consists of a code, explanation text, and booking code (RBD)".

| Field (API) | Type | Req. | Allowed values / enum | Default | Validation | Source |
|---|---|---|---|---|---|---|
| `id` | UUID | sys | — | generated | — | ERD |
| `carrierCode` | string(2) | Yes | Airline designator. Single value `BS` (US-Bangla) | `BS` (read-only) | `^[A-Z0-9]{2}$`. Must equal the configured operating carrier | SRS p26 (Dropdown, "e.g., BD"); Proto:Create (readonly text `BS`) |
| `code` | string(1–8) | Yes | Fare basis code, e.g. `Y`, `B`, `M`, `BBD02UO` | Auto-suggested when an RBD is picked and the code is empty: `{RBD}{ruleCode}UO` (Proto) | Trim, then upper-case. `^[A-Z0-9]{1,8}$`. **Unique per carrier, case-insensitive**, across the DB and within the batch being saved. Recommended: first character = RBD (warning only, ATPCO convention) | SRS p26 ("Unique identifier"); p17 AF-2; p203 (≤ 8 chars); Proto placeholder `e.g. BBD02UO` |
| `name` (shown as "Class Description" on the form and "Fare Class Name" in the list) | string(1–100) | Yes (see §6 G3) | Free text, e.g. `B - Economy Flex \| BD02`, `B - Economy Flex \| CCUCGP SITI OW` | Auto-suggested when an RBD is picked and the field is empty: `{RBD} - {RBD name} \| {ruleCode}` | Trim. Not blank. ≤ 100 | SRS p26 (Text, **No**); Proto:Create (**required**: "Class Description is required…"); ERD `name` + `description` |
| `description` | text | No | Long explanation text | empty | ≤ 500 | ERD `description`; glossary p203 "explanation text". Not on any screen |
| `rbdCode` | string(1) | Yes | An Inventory RBD code A–Z with `status = active` | none (`-- RBD --`) | Must exist in Inventory `/rbds` and be active at create time (§5.1). Single letter (Inventory `code` is String(1); see G6 for the 2-character case in the glossary) | SRS p26 ("single letter booking class code"); p17 AF-1; Proto rbdOptions |
| `cabinCode` | enum/FK | Yes | Inventory aircraft cabins. SRS lists Economy, Business, First (codes `Y`, `J`, `F`); Inventory also has `W` Premium Economy (currently inactive) | `Economy` (Y) | Must be an active Inventory cabin. Warning if the Inventory offer templates allocate this RBD under a different cabin (§4.1) | SRS p26; Proto cabinOptions (default `Economy`) |
| `level` | integer | Yes (see G3) | 1–99. Fare class hierarchy/priority (lower = higher in the hierarchy; see G9) | empty | Whole number, 1 ≤ n ≤ 99 | SRS p26 (Numeric, **No**); Proto:Create ("Level *", min 1 max 99); ERD `level` (string; store it as an int) |
| `ruleCode` | string, FK → Rule.code | Yes | An existing rule code (dropdown), or a new code typed in | Prototype preselects `BD02` (demo only; real default empty) | Exactly one of the dropdown or the manual entry is used. Choosing one clears the other. Format `^[A-Z0-9]{2,10}$`, upper-cased (examples: BD01–BD06, BIZ01, CORP01, GRP01, PROMO01, STU01, WEB01). NFR 3.3: "a fare class cannot be saved without its required Rule Code" | SRS p26, p192; Proto |
| `broadcastToGds` | bool | No | — | **true** (Proto) | — | SRS p26 ("published to GDS distribution") |
| `staffTravel` | bool | No | — | false | — | SRS p26 ("eligible for staff travel") |
| `upgradeFareClassId` | UUID, FK → FareClass (self) | No | Target fare class for upgrade eligibility | null | Cannot be self. Target must exist, should be active, and should be in the same or a higher cabin. The form shows a checkbox (Proto) plus the target dropdown (SRS). See G4 | SRS p27 (Dropdown); Proto "Upgrade" checkbox `upgradeClass` |
| `directional` | bool | No | — | false | — | SRS p27 ("class is directional (applies to one leg only)"). Interpretation in G8 |
| `derived` | bool | No | — | false | When true, `derivedFromId` is required (recommended) | SRS p27 ("derived from another base fare") |
| `derivedFromId` | UUID, FK → FareClass (self) | Cond. | A base fare class | null | Required when `derived`. Not self. No cycles (walk the chain). Base must exist | ERD `derived_from_id` self-reference; ClassDiag `derivedFrom?` |
| `prbdCode` | string(1), FK → Inventory RBD code (ERD PRBD) | No | An Inventory RBD code (see G5) | null (or = `rbdCode`, recommended) | Validated against Inventory RBDs ("Validate PRBD link", SeqDiag/AD C7) | SRS p27 (Text, No); ERD `prbd_link` → PRBD(code, description). The Proto:Create table has **no PRBD column** |
| `status` | enum | sys | `ACTIVE`, `INACTIVE`, `DRAFT` | `ACTIVE` if the rule code is configured, `DRAFT` if it is new/unconfigured (recommended; G2) | Activation guard in §3.5 | SRS p35 (Active/Inactive badge); ERD (Active/Inactive/Draft); SeqDiag "Success (Draft/Active)" |
| `createdAt` / `updatedAt` | datetime | sys | — | now | `updatedAt` is set on every save (UC-CFC-02 step 7.4). The list shows them as "Created Date" / "Modified Date", formatted `dd MMM yyyy` (en-GB) | SRS p31, p35; Proto:List `formatDate` |
| `createdBy` / `updatedBy` | string | sys | user id | current user | — | NFR 3.2 |
| `version` | int | sys | — | 1 | Optimistic locking ("Saved (id, version)") | SeqDiag |

ERD/ClassDiag fields with **no** SRS screen: `combinability`, `refund_condition`, `modified_condition`, `booking_from/to` (bookingPeriod), `operation_from/to` (operationPeriod). The prototypes capture this information as **rule categories** of the fare class's rule code:

| ERD field | Rule category |
|---|---|
| combinability | Combinations |
| booking period | Sales Restriction – booking periods |
| operation period | Travel Restriction – operation periods |
| refund condition | Penalty Setup (refund) |
| modified condition | Penalty Setup (change) |

Recommendation: do **not** add these as editable fare-class columns. Resolve them through `ruleCode` (and through Penalties for refund/change). Optional nullable override columns may be added later if Revenue Management asks for per-fare-class exceptions (§6 G1).

Derived (non-persisted) read fields for the list and the API:
- `ruleConfigured: bool`: the rule exists and has at least one configured category. The list shows it as a green "configured" or amber "unconfigured" badge.
- `rbdName`, `cabinName`: from Inventory.
- `hasFares: bool`, `inUse: {...}`: used for the guards in §3.6.

### 2.2 Create-batch request (screen payload, UC-CFC-01)
| Field | Type | Req. | Notes |
|---|---|---|---|
| `carrierCode` | string | Yes | `BS` |
| `ruleCode` | string | Yes | From the dropdown or the manual entry |
| `ruleIsNew` | bool | sys | True when typed manually and not found in Rules |
| `fareClasses[]` | array of FareClass (fields in §2.1 without the system fields) | ≥ 1 | Only **filled rows** are sent. A row is filled when any of code, RBD, description or level is non-empty. Empty rows are ignored |

Form behaviour (Proto:Create):
- The form starts with **10 empty rows**.
- "Add Rows" takes a "How many rows?" number input (default 1, min 1, max 100). Invalid input falls back to 1, and anything above 100 is clamped to 100.
- Each row has a remove (trash) icon.
- Row columns, in order: `#`, Code (Fare Class)\*, RBD\*, Class Description\*, Level\*, Cabin, GDS, Staff, Upgrade, Directional, Derived, delete.

### 2.3 Rule (reference only; owned by spec §2.3/2.4)
The fare class needs these Rule fields: `code` (unique), `carrierCode`, `name`/description, `status`, and `categories[]`.

`categories[]` holds a subset of 18 category ids, which the Applied Rules Preview displays in this order (SRS p27–28; Proto `fareRuleCategories`):
1. `eligibility` (Passenger Type & Eligibility)
2. `day_time`
3. `seasonality` (Advance Seasonality Setup)
4. `flight_application`
5. `min_max_stay`
6. `stopover`
7. `transfer`
8. `combinations`
9. `blackouts`
10. `time_limit_management`
11. `sales_restriction`
12. `travel_restriction`
13. `point_of_sales`
14. `tickets`
15. `ticket_endorsement`
16. `additional_rules`
17. `ffp`
18. `interline`

When a fare class is saved with a **new** rule code, a **Rule stub** is created: `code` and `carrierCode` set, `categories = []`, `status = DRAFT`. The fare-class FK stays valid, and the list can show "unconfigured" (Proto:List `ruleConfigured:false` and the "Configure Rule" button).

### 2.4 Related entities from the ERD that FareClass owns or links (detail lives in other spec parts)
| Entity | Key fields | Cardinality to FareClass | Notes |
|---|---|---|---|
| `FARE` | fare_basis_id, currency, amount, effective_from, effective_to | 1 FareClass : 0..* | SRS Fares Setup (p78–81) adds leg/route, season, passenger type, OW, RT, YQ, YR, weight allowance, excess/kg, GDS OW/RT/YQ/YR. The ERD row is a simplification |
| `PASSENGER_TYPE_RULE` | fare_basis_id, passenger_type (ADT/CHD/INF…), base_fare, yq_yr, round_trip_fare | 1 : 0..* | The prototypes express this as **percentages** on the rule's Passenger Type & Eligibility category: % of base price, % of YQ/YR, RT coef. (% of 2×OW), effective/discontinue date, identity code. Defaults: Adult 100/100/100; Child 75/100/100; Infant 25/0/100; Infant with seat 75/100/100; Occupying two seats 200/200/100; all inputs 0–1000. Recommendation: keep it on the Rule. A fare class inherits it through `ruleCode` (§6 G1) |
| `MODIFICATION_HISTORY` | id, fare_basis_id, changed_at, actor, change_summary | 1 : 0..* | An entry is appended on create, edit, status change, delete and fare edits (AD; DFD) |
| `TIME_LIMIT_FOR_FB` | fare_basis_id, template_id (nullable), booking_before_flight_mins, ticketing_bo/fo/extranet/gds_mins | 1 : 0..1 (ClassDiag) | SRS 2.5 instead keys time-limit rules by fare basis × PRBD × channel with FROM/TO/AFTER BOOKING/BEFORE FLIGHT bands (p62). Owned by spec 2.5 |
| `TIME_LIMIT_TEMPLATE` | name, same minute fields | template → 0..* TL rows | 2.5 |
| `FARE_BASIS__AGENCY` → `TRAVEL_AGENCY(name, agency_type BO/FO/Extranet)` | — | M : N | "Available to" agencies. No SRS screen. Recommend treating it as the rule's Sales Restriction/POS scope (G1) |
| `FARE_BASIS__FFP` → `FFP_PROGRAM(name)` | — | M : N | "Eligible for" FFP programs. Overlaps the FFP rule category |
| `WEB_CLASS` ↔ `WEB_CLASS__FARE_BASIS_CLASS` → `FARE_BASIS_CLASS(name, display_order)` | — | M : N | SRS 2.6 (p72) selects "one or more Fare Classes" per web class. Recommendation: the mapping targets FareClass directly, with `display_order` on the join row (G10) |
| Tax exemption | fare_class_id, exempt (bool) | 1 : 0..1 | SRS 2.14 (p118–120): exempt fare classes have no IATA taxes applied. This overrides sector-level tax configuration |
| Penalty / Waiver / Penalty copy | fare class list on each rule | M : N | SRS 2.16–2.18. A penalty requires Origin, Destination, Fare Class, Passenger Type and Effective Date (p192) |

---

## 3. Business rules and processes

### 3.1 Create (UC-CFC-01, SRS p16–17; Proto:Create)
Precondition: the Admin is logged in, and rule codes exist (or the Admin intends to create one). RBD codes, cabin types and carrier codes are available. These come from Inventory.

1. Open **Classes Management > Create New Fare Class**. Page title: "Create Multiple Fare Classes". The "Back to List" button goes to List of Fare Class.
2. **Rule Selection** section:
   - Carrier (read-only `BS`).
   - Rule Code\*: a dropdown with options `-- Select Existing Rule --` and `{code} - {name}`, **or** an "Enter new rule code" text field.
   - Hint text: "Select existing rule from dropdown OR enter a new rule code manually".
3. **Existing rule selected**:
   - The manual field is cleared.
   - The **Applied Rules Preview** loads. Its header reads "N rules configured", and it shows one card per configured category in the order in §2.3.
   - Clicking a card opens a read-only "Rule Details Preview" modal with that category's settings.
   - Toast: `Rules "{rule name}" have been applied successfully!`. It auto-hides after 5 s.
   - If the code is not found: error `Rule code not found in database`.
4. **New rule code typed**:
   - The dropdown is cleared and the preview is hidden or empty.
   - The banner shows: "New Rule Code — Not Yet Configured. Rule code {X} does not exist yet and has no applied rules. The Applied Rules Preview is empty because this rule has not been set up. When you click Create All Fare Classes, the fare classes will be saved and you will be redirected to the Rule Setup page to configure this new rule."
   - If the typed code matches an existing rule (case-insensitive), treat it as selecting that rule (recommended).
5. Add rows ("Add Rows" with a count of 1–100) and fill each row.
   - **Auto-fill**: when a row's RBD changes, a rule code is set, and Code or Description is empty:
     - Code = `{RBD}{ruleCode}UO`
     - Description = `{RBD} - {RBD name} | {ruleCode}`
   - Neither ever overwrites a value the user typed.
6. Click **Create All Fare Classes**. Validation runs in this order:
   1. Rule code present, else `Please enter or select a Rule Code`.
   2. At least one filled row, else `Please fill in at least one fare class row`.
   3. For every filled row:
      - Code: `Fare Class Code is required for all filled rows`
      - RBD: `RBD is required for all filled rows`
      - Description: `Class Description is required for all filled rows`
      - Level: `Class Level must be between 1 and 99 for all filled rows`
   4. Cabin is required (SRS p17 AF-1). The prototype always defaults it to Economy.
   5. **Duplicate check** (SRS AF-2). Code already in the DB for this carrier, or repeated within the batch:
      - DB clash: `Fare Class Code "{code}" already exists` (recommended text; the SRS gives none)
      - Repeated in the batch: `Fare Class Code "{code}" is entered more than once`
      - The save is blocked.
   6. Server-side checks:
      - RBD exists and is active in Inventory: `RBD "{x}" is not an active booking class in Inventory`
      - Cabin exists and is active
      - PRBD exists, if given
      - Upgrade target and derived-from exist, are not self, and do not form a cycle
   - **AF-1 behaviour**: highlight every invalid cell and block the save. Recommendation: return all row/field errors at once, keyed as `fareClasses.{i}.{field}`. The prototype stops at the first error and shows it as a toast.
7. Save is **atomic**: all rows or none, in one transaction. A Rule stub is created when the code is new. A `MODIFICATION_HISTORY` "created" entry is written per fare class.
8. Outcome:
   - **Existing rule**:
     - Toast `Successfully created {n} fare class(es) with rule "{rule name or code}".`
     - Banner "Fare classes created successfully!"
     - Redirect to List of Fare Class after 2 s.
     - Status = `ACTIVE`.
   - **New rule**:
     - Toast `{n} fare class(es) saved. Redirecting to configure rule "{code}"...`
     - Banner `Fare class(es) created. Rule "{code}" is new and has not been configured yet. You will now be redirected to set up the rule.`
     - Redirect after 2.5 s to `Create Rules?ruleCode={code}`.
     - Status = `DRAFT` (G2).
9. **Cancel** (AF-3) discards everything and returns to List of Fare Class. Recommended: confirm first if any row is filled.

### 3.2 List / search / sort / paginate (UC-CFC-02, SRS p30–31, p35; Proto:List)
- Page title "Fare Class List". Header buttons: **Configure Rule** (to Create Rules) and **Create New Fare Class** (to UC-CFC-01).
- Precondition in the SRS: at least one fare class exists. An empty system still renders and shows the empty state.

Search panel ("Search Fare Classes"):

| Filter | Control | Match |
|---|---|---|
| Fare Name/Fare Code | text (placeholder `e.g. ECONOMY`) | Case-insensitive *contains* on `name` **or** `code` (SRS: "partial or exact match on name or code". The prototype only checks name, so add code) |
| RBD | text (placeholder `Enter RBD`) | Upper-cased exact match on `rbdCode` (SRS p35 says Text) |
| Cabin | select: All Cabins / Economy / Business / First | exact |
| Status | select: All Status / Active / Inactive (+ **Draft**, recommended) | exact |

Buttons:
- **Search Fare Classes** applies the filters, resets to page 1 and shows the info toast "Search completed".
- **Clear Filters** resets all four filters, reloads the full list and shows the toast "Filters cleared".

Additional filters in the AD/DFD that are not in the prototype: "Group by" and "Derived only". Optional (G11).

Table columns:
- **Fare Class Name**: a link that opens view mode (see G7).
- **RBD** (badge).
- **Cabin** (badge).
- **Status**: badge Active / Inactive (+ Draft).
- **Rule**: the rule code badge with a check icon when configured, or an alert icon when unconfigured. "No rule" in italics if absent. This column is in Proto:List only; SRS p35 does not list it, but keep it.
- **Created Date**, **Modified Date**: formatted `dd MMM yyyy`, or `-` if null.
- **Actions** (see §3.3).

Sort and paging:
- "Sort by" is one of Fare Name / RBD / Cabin / Status, Ascending or Descending. The default is name ascending. Changing the sort resets to page 1.
- Page size is 5 / 10 / 25 / 50, default 10. Previous/Next buttons and the text "Page X of Y".
- Info line: `Showing {start} to {end} of {total} fare classes`.
- Server side, use Inventory conventions: `page` and `pageSize`, plus `sort` and `dir`.

Empty state (AF-1): heading **"No Fare Classes Found"**, text "No fare classes match your search criteria. Try adjusting your search parameters or create a new fare class." Pagination is hidden.

### 3.3 Row actions
| Action | SRS (p31, p35) | Proto:List | Recommended behaviour |
|---|---|---|---|
| Create Fare Rules | Opens Create Rules for the fare class's rule code | "Configure Rule" button, shown only when the rule is unconfigured | Always available. The label is "Configure Rule" when unconfigured and "Edit Rule" otherwise. Goes to `CreateRules?ruleCode={code}` |
| Fare File | Opens the rule categories (Applied Rules Preview) for the rule code. The name link also opens the Fare File | "Fare Setup" goes to `FaresSetup?fareClassId=&fareClass=&rbd=`. Proto:ListOld labels it "Fare File" | Provide **both**: "Fare File" (read-only rule-category preview of the rule code) and "Fare Setup" (Fares Setup prefiltered to this fare class; SRS p32 shows a "Fare Setup" screenshot under this UC). See G7 |
| Edit | Opens the Edit form pre-populated | `CreateNewFareClass?fareClassId=…&edit=true` (not implemented in the prototype) | §3.4 |
| Delete | Confirm, then delete. AF-2: linked to active fares → restricted with a warning | `confirm('Are you sure you want to delete this fare class? This action cannot be undone.')`. On success: toast `Fare class {name} deleted successfully` | §3.6 |
| Activate / Deactivate | not in SRS screens | none | §3.5. Add it as a row action and as a status field on the Edit form |

### 3.4 Edit (UC-CFC-02 step 7, SRS p31, p35)
- Same fields as Create, pre-populated, in single-row mode. The Rule Selection section is shown with the current rule code.
- Save validates with the same rules as §3.1 step 6. The duplicate check excludes the record itself.
- The save sets `updatedAt` (step 7.4) and appends `MODIFICATION_HISTORY` with a field-level diff summary. It uses optimistic locking on `version` and returns `409` if the record is stale.
- Rules that apply on edit (recommended; the SRS is silent):
  - `code` is **immutable** once the fare class has any Fare row, PNR/ticket reference or ATPCO filing. Otherwise it is editable, with the uniqueness check.
  - Changing `rbdCode`, `cabinCode` or `ruleCode` when Fares exist is allowed but needs confirmation: "This fare class has fares; changing RBD/cabin/rule changes how they price." Changing to an unconfigured rule code moves the status to `DRAFT`, unless the user cancels.
  - Changing to a new rule code follows the same Rule-stub and redirect flow as Create.
- View mode (`view=true`) is the same form read-only, with an Edit button.

### 3.5 Activate / Deactivate (AD, PFD, UCD; ERD status)
- **Activate** (from Draft or Inactive). Guard "Required fields complete":
  - code, RBD (active in Inventory), cabin, level and name present;
  - the rule code exists and is configured (≥ 1 category);
  - the derived base and the upgrade target exist and are active.
  - If the guard fails: show the missing items and route to Edit ("Return to edit"). Message: `Fare class cannot be activated: {list of missing items}`.
- **Deactivate** (from Active): always allowed. A history entry is logged for every status change.
- Effects of non-active status:
  - It does not appear in Fares Setup's Fare Class dropdown (p81: "Active fare classes for the selected route").
  - Fares Check flags its fares ("Fare class must be active", p101).
  - The pricing engine never quotes it.
  - Existing PNRs/tickets keep their stored fareBreakdown.
- Date-scoped activation (NFR 3.4) applies to fares, penalties and the like, not to the fare class itself.

### 3.6 Delete guards
- Proceed after the confirmation dialog.
- The server **blocks with 409** (AD "Block deletion and show reason"; SRS AF-2) if the fare class is referenced by any of:
  - Fare rows that are current or future, i.e. `effective_to` null or ≥ today;
  - PNR/ticket segments in Sales that are not yet flown or refunded;
  - a Web Class mapping;
  - Time Limit rules;
  - a Penalty, Waiver or Tax exemption;
  - Tour Code / Other Services / Passenger-type eligibility;
  - another fare class's `upgradeFareClassId` or `derivedFromId`.
- Message: `Fare class {code} cannot be deleted: it is used by {n} fares, {n} web classes, … Deactivate it instead.` The SRS says only that delete "may be restricted — system shows a warning", so the recommendation is to block.
- When there are no blocking references:
  - delete the fare class and its owned rows (expired fares, TL links, agency/FFP mappings, exemption flag), as in the DFD "remove mappings / remove fares / remove TL link";
  - write the history entry **before** removing the record (keep the history row with `fare_basis_id` nullable, or use a soft-delete `deletedAt`). The recommendation is soft-delete, so NFR 3.2 traceability survives.
- Deleting a fare class never deletes its Rule. A rule linked to active fare classes cannot be deleted freely (SRS p58 AF-2).

### 3.7 Copy / duplicate
The SRS has no fare-class copy use case. §1.2 lists "duplicate" generically, and §1.1 "Fares Duplication" has no use case.

Recommendation (optional): a "Duplicate" row action that opens Create with one row prefilled from the source. The code is blank, the status is computed, and the rule code is the same. Penalty copy between fare classes is a separate feature (2.18).

### 3.8 Cross-cutting
- All save/publish validations are enforced server-side (NFR 3.3).
- Traceability: every create/edit/status/delete writes `MODIFICATION_HISTORY(changed_at, actor, change_summary)` (NFR 3.2; ERD). Provide `GET /fare-classes/{id}/history`.
- Codes are stored upper-case. Comparisons are case-insensitive.

---

## 4. Relationships

### 4.1 FareClass ↔ Inventory RBD
- **Many fare classes : one RBD.**
  - The glossary says a fare class "consists of a code, explanation text, and booking code (RBD)" (p203).
  - Proto:List sample data has 3–5 fare classes per RBD letter (e.g. RBD B under BD01, BIZ01 and others).
  - Each fare class has exactly one RBD.
- **The codes are different.** The fare class code is the fare basis (≤ 8 chars, e.g. `BBD02UO`). The RBD is the single Inventory letter. By convention the fare basis starts with its RBD letter.
- RBD = Inventory `rbds.code` (String(1), A–Z, unique). Pricing stores the code and resolves the name, level and status from Inventory. Do not copy them, apart from a display cache.
- **The prototype's RBD list is stale.** Its 7 hard-coded options include "C – Economy Standard" and "P – First Class". Inventory has C = Business Saver and P = Business FFP Class. Pricing must load the list from Inventory `/rbds?status=active`.
- **Cabin.**
  - Inventory RBDs have **no cabin**. Cabins (F First, J Business, Y Economy, W Premium Economy) live in `/aircraft-cabins`.
  - The RBD→cabin mapping exists only inside offer templates (`allocation.rbds[].groupKey` → `groups[].cabinCode`).
  - The fare class's `cabinCode` is therefore the authoritative pricing cabin.
  - Validate it with a warning (not a block) if any active offer template places the RBD in another cabin.
- Overlapping attributes between Inventory RBD and Pricing fare class:

| Attribute | Inventory RBD | Pricing fare class / rule |
|---|---|---|
| Broadcast to GDS | `broadcastToGds` | `broadcastToGds` |
| Level | `level` 0–200: 0–50 public, 51–85 private vendors, 86–99 private company, 100+ specific users | `level` 1–99 hierarchy |
| Combinability | `combinability` (NOT_APPLICABLE / NOT_COMBINABLE / FULLY_COMBINABLE / PARTIALLY_COMBINABLE / COMBINATION_ONLY) | Combinations rule category |
| FFP | `ffpClass` (NO_FFP / FFP_ONLY) | FFP rule category |
| Ticketing time limits | per-channel time-limit bands | Time Limit Management |

  Rules for the overlaps:
  - GDS: effective broadcast = **fareClass.broadcastToGds AND rbd.broadcastToGds**. Pricing cannot publish to GDS a fare whose RBD Inventory does not broadcast. Warn on save.
  - Level: the two scales are different and are kept separate.
- **PRBD**: also an Inventory RBD code. The Time Limit Management prototype's PRBD list is A–O letters with RBD names. Used for time limits (G5).

### 4.2 FareClass ↔ Rule
- Many fare classes : one Rule (`ruleCode` required). The rule supplies the 18 category configurations that the engine evaluates in workflow steps 3, 6, 8, 9, 11–16, 18 and 23.
- A new rule code creates a Draft rule stub (§2.3). Rule → "Go to Create Fare Class" pre-selects the rule (SRS p39 step 15, p58 6b).

### 4.3 FareClass ↔ Fares
- One fare class : many Fare rows.
- A fare row is keyed by leg (O&D), season/period, passenger type and currency, and carries effective/discontinue dates.
- Values: OW, RT (or 2×OW with the coefficient), YQ, YR, weight allowance, excess/kg, GDS OW/RT/YQ/YR (SRS p78–81).
- Fares can only be created for **active** fare classes (p81).

### 4.4 FareClass ↔ Taxes, Penalties and the rest
| Item | Relationship |
|---|---|
| Taxes | Taxes Setup can exempt by fare basis (p105, p112). 2.14 keeps a per-fare-class IATA-tax-exempt flag that overrides sector-level tax configuration (p118). Tax Simulation takes a fare basis as input (p124) |
| Penalties | Penalty Setup takes one or more fare classes per penalty rule, with origin, destination, passenger type and effective date (p126–129) |
| Waivers | Waivers by fare basis, leg and passenger type (p136) |
| Penalty copy | Copy Penalty copies from source fare bases to destination fare bases (p141–142) |
| Time limits | By fare basis × PRBD × channel (p62–66) |
| Web Classes | M:N with fare classes, at least one fare class per web class: "Please select at least one fare class" (p72) |
| Other references to fare basis | Passenger Types (p161), Generate ATPCO (p168–170), Tour Code (p186), Fares Global Modification / Export / View / Check |

### 4.5 What the pricing engine needs from a fare class at quote time
Per candidate fare class, the engine reads:
- `id`, `code`, `carrierCode`, `status = ACTIVE`
- `rbdCode` (workflow step 10: it must equal the RBD booked/available on the segment, using the letter only; Sales/Inventory NAVS strings like `K9` mean letter `K` with 9 seats)
- `cabinCode`
- `level`: ordering. Pick the lowest applicable fare. Use the level as a tie-break and for the up-sell hierarchy.
- `ruleCode`: resolved to the rule's category configs (eligibility percentages, seasonality, day/time, flight application, min/max stay, stopover, transfer, combinations, blackouts, sales and travel restrictions, POS, tickets, endorsement text, additional rules, FFP, interline)
- `directional`: only price in the fare's published O→D direction
- `staffTravel`: only quotable on staff channels or for staff passenger types
- `broadcastToGds` (AND the RBD flag): needed for GDS/ATPCO channel requests
- `derivedFromId`: resolve the base fare when the fare class has no own fare rows; the derivation formula is G4
- `upgradeFareClassId`: for upgrade quotes
- `prbdCode`: time-limit lookup
- IATA-tax-exempt flag (2.14)

Joined from other parts:
- fares for route × season × pax × currency × date;
- penalties and waivers;
- the time limit for fare basis × PRBD × channel (fallback: the Inventory RBD's time-limit bands);
- the web class (brand name for the IBE).

---

## 5. Integration points

### 5.1 Pricing reads from Inventory (FastAPI, camelCase, `page`/`pageSize`)
| Need | Endpoint | Fields used | When |
|---|---|---|---|
| RBD list for dropdowns and validation | `GET /rbds?status=active&sort=code` | code, name, level, status, broadcastToGds, ffpClass, combinability, maxAvailability, timeLimits | Create/Edit form, save validation, PRBD validation, list display names |
| Cabins | `GET /aircraft-cabins` | code, name, status (and showBo/showFo/showAgency) | Cabin dropdown and validation |
| RBD → cabin placement | `GET /offer-templates` (allocation.cabins/groups/rbds) | rbdCode → groupKey → cabinCode | Cabin consistency warning |
| Airports, city pairs, metro cities | `GET /operating-airports`, `/city-pairs`, `/metro-cities` | IATA codes, country, market (domestic/intl), statute miles | Fares Setup legs, taxes, the pricing engine (O&D, domestic/international, TPM/mileage) |
| Flights | `GET /flight-schedules`, `/dated-flights` | flight number, legs, dates/times, aircraft | Flight Application, Day & Time and Blackout checks at quote time |
| Live availability | `GET /availability`, `GET /dated-flights/{id}/offer` | open RBDs and seats per dated flight | Quote: only price fare classes whose RBD is open |

The RBD's time-limit bands are the fallback ticketing time limit (§4.5).

Change propagation in the other direction:
- Inventory's RBD delete or deactivate should ask Pricing `GET /fare-classes/usage?rbd={code}`. It should block deletion with `409`, as Inventory already does for RBDs used by holds and bookings, and warn on deactivation.
- Pricing marks fare classes whose RBD became inactive with an "RBD inactive" warning. The pricing engine then excludes them.

### 5.2 Sales reads from Pricing
Today `src/utils/routePricing.js` prices with a dummy formula: `getRbdPricing(rbd, o, d)` = distance tier × an RBD multiplier, with child 0.80, infant 0.10 and tax 12%. Its helpers `getFareRuleLines` and `getBaggageAllowanceKg` key by RBD letter. Pricing replaces all three with these read-only APIs:
- `GET /pricing/fare-classes?status=active` returns code, name, rbdCode, cabinCode, level, ruleCode, flags and web class. Used for display, filters and agency screens.
- `POST /pricing/quote`
  - Input:
    - `segments[{segmentId, inventoryFlightId, flightNumber, origin, destination, departureUtc, rbd (letter), cabinCode}]`
    - `passengers[{id, type ADT/CHD/INF/…}]`
    - `journeyType` OW/RT/CT/OJ
    - `channel` (FO/BO/Extranet/Agency/GDS)
    - `pointOfSale`
    - `currency`
    - `bookingDate`
    - `tourCode?`
    - `agencyId?`
  - Output: per segment and passenger:
    - `fareBasis` (FareClass.code), `rbd`, `cabin`
    - `baseFare`, `yq`, `yr`
    - `taxes[{code, label, amount}]`
    - `discounts[]`
    - `total`, `currency`
    - `fareRuleSummary` (refund/change lines from Penalties; endorsement text)
    - `baggageAllowanceKg` and `excessPerKg` (from the Fare row)
    - `ticketingTimeLimit`
    - `quoteId`, `pricedAt`
  - Errors: `NO_APPLICABLE_FARE` per segment, with a reason (which workflow step failed).
- **PNR `fareBreakdown` extension**, backward compatible. Today it is `{currency, segments[{segmentId, route, passengers[{passengerId, name, type, fare, tax}]}]}`.
  - Keep the existing fields: `fare` = baseFare and `tax` = the sum of taxes + YQ/YR, or keep YQ/YR separate (decide with Sales).
  - Add per segment `fareBasis`, `rbd` and `quoteId`.
  - Add per passenger `yq`, `yr`, `taxes[]` and `ruleCodeSnapshot`.
  - BookingManagement already reads `seg.fareBasis` for ticket display; its current fallback is `'LAZOPBD1/STG4'`.
  - A PNR stores the quoted snapshot. Later Pricing changes never re-price an existing PNR, except on reissue (SRS §7.5).
- A change to Sales' price source is "explicitly requested" scope. Under the p193 constraint, Sales screens and flows otherwise stay as they are.

---

## 6. Gaps and ambiguities (with recommendations)

**G1. Where rule-type attributes live: ERD/ClassDiag vs the SRS/prototypes.**
- The ERD/ClassDiag put combinability, refund/modified condition, booking/operation periods, passenger-type rules, agencies and FFP **on FARE_BASIS**.
- The SRS/prototypes put them on the **Rule code** (categories) and on Penalties. Fare classes inherit them by sharing a rule code.
- Recommendation: the Rule is the single source.
  - Keep the ERD junctions (`FARE_BASIS__AGENCY`, `__FFP`) only as optional per-fare-class narrowing. They can be postponed.
  - Map PASSENGER_TYPE_RULE to the rule's eligibility percentages. The ERD calls them money amounts; the prototype uses % values.

**G2. Status on create.**
- The SRS is silent. The list shows Active/Inactive only, while the ERD/SeqDiag have Draft.
- Recommendation:
  - New rule code → `DRAFT`. Existing configured rule → `ACTIVE`.
  - Add "Draft" to the status filter and badge.
  - Activation requires a configured rule (§3.5).

**G3. Mandatory fields differ.**
- The SRS makes Class Description and Class Level optional and requires code, RBD and cabin (p17, p26).
- The prototype requires Description and Level 1–99.
- Recommendation: follow the prototype (stricter). The list needs a name, and the engine needs a level for ordering. Cabin is always required.

**G4. "Fare Class for Upgrade" and "Derived Fare".**
- The SRS says a Dropdown, while the prototype has a checkbox `upgradeClass`. Recommendation: a checkbox that reveals a target fare class dropdown, stored as `upgradeFareClassId`.
- "Derived Fare" is a checkbox in the SRS and the prototype, but the ERD has `derived_from_id`. Recommendation: require the base fare class when it is checked.
- The derivation formula (a % or fixed amount off the base) is **not specified**. Until it is, a derived fare class must have its own fares, or it copies the base fares 1:1. Ask Revenue Management.

**G5. PRBD meaning and source.**
- The SRS glossary (p195) says "Pricing Basis Designation". The field tables (p27, p62) say "Passenger Reservation Booking Designator". The ERD has a PRBD table(code, description) linked from the fare basis. The Time Limit Management prototype offers single-letter RBD codes and names that match Inventory. Glossary p203 calls the RBD "the prime booking code".
- Recommendation: PRBD = **Prime RBD**, an Inventory RBD code. It defaults to the fare class's RBD and is validated against Inventory `/rbds` ("Validate PRBD link").
- The Create prototype has **no PRBD column**. Add it as an optional column (or in an advanced/edit section).

**G6. RBD length.**
- Glossary p203 says an RBD is one or two characters. Inventory stores one letter A–Z, and the SRS field table says "single letter".
- Recommendation: one letter, matching Inventory. Revisit only if Inventory changes.

**G7. List actions disagree.**
- The SRS has: Create Fare Rules, Fare File (rule categories), Edit and Delete, and the name link opens the Fare File.
- Proto:List has: Fare Setup (to Fares Setup), Configure Rule (only when unconfigured), Edit and Delete, and the name link opens view mode. Proto:ListOld has Fare File (which in fact goes to Fares Setup), Edit and Delete, with no Rule column.
- Recommendation: use Proto:List as the base and add a "Fare File" (rule preview) action. The name link opens the read-only view, which includes the rule preview. Keep "Fare Setup".

**G8. "Directional Class — applies to one leg only".**
- The wording is unclear.
- Recommendation: a directional fare class is priced only in the direction its fares are filed (origin→destination). It cannot be used on the reverse leg, and "Duplicate on Opposite Leg" in Fares Setup should warn for it.

**G9. Level semantics.**
- The SRS says only "numeric hierarchy level for fare class priority". The direction (1 = highest or lowest) is not stated.
- Recommendation: 1 = the top of the hierarchy (most expensive/flexible), matching Inventory's convention where F = 1 and J = 2. The engine uses it for up-sell ordering and tie-breaks.
- It is separate from the Inventory RBD level 0–200, which encodes public/private visibility.

**G10. Web class mapping target.**
- The ERD has a separate `FARE_BASIS_CLASS(name, display_order)`. The SRS 2.6 maps web classes to Fare Classes.
- Recommendation: the join `WEB_CLASS__FARE_CLASS(web_class_id, fare_class_id, display_order)`. Keep FARE_BASIS_CLASS only if it is meant as a grouping (e.g. "Economy Flex" family). Confirm with the owner of spec 2.6.

**G11. Search filters.**
- The SRS says the name/code filter matches name or code, but the prototype matches name only. Match both.
- The AD/UCD add "Group by" and "Derived only" filters, which no prototype has. Optional extras: `derived=true` and `groupBy=rule|rbd|cabin`.

**G12. Carrier.**
- The SRS says Dropdown "e.g., BD for US-Bangla". The prototype has a read-only `BS`, which is US-Bangla's actual IATA code; `BD` is the rule-code prefix.
- Recommendation: read-only, from configuration, value `BS`. Keep the column to allow multi-carrier later.

**G13. Duplicate fare class error text.**
- The SRS states the rule (AF-2) but gives no message, and the prototype has no duplicate check.
- Use the messages in §3.1 step 6.

**G14. AF-1 cell highlighting.**
- The SRS wants the invalid cells highlighted. The prototype shows one toast for the first error.
- Return all errors per row/field and highlight them.

**G15. Edit and view modes are not implemented in the prototype.**
- The list links to `CreateNewFareClass.html?fareClassId=…&edit=true|view=true`, but the page ignores the query.
- Implement single-row edit and view as described in §3.4.

**G16. Prototype defects to ignore.**
- The "Back to List" button points to `ListfOfFareClass.html` (typo).
- The Rule Code dropdown preselects `BD02` (demo).
- The RBD options are hard-coded and do not match Inventory.
- The sidebar links `OtherServices.html`, but the file is `OthersServices.html`. `FaresCheck.html` is missing.
- Persistence uses localStorage `fareClassesList`.

**G17. The meaning of the auto-code suffix "UO" is unknown.**
- Recommendation: make the suffix configurable (default empty, or `UO` to match the prototype). Codes are only suggestions; the user can edit them, subject to the ≤ 8 limit.
- Example: `B` + `PROMO01` + `UO` is 10 characters. The suggestion must be truncated or omitted when it exceeds 8, and the user must enter a valid code.

**G18. The Applied Rules Preview is display-only.**
- The SRS says "Display". The prototype's modals contain inputs.
- Recommendation: read-only on the fare class screen. Editing happens in Create Rules (the "Configure Rule" link).

**G19. Delete strictness.**
- The SRS says "may be restricted — warning". The AD says "Block deletion and show reason".
- Recommendation: block when references exist (§3.6) and suggest deactivation. Use soft-delete for traceability.

**G20. Sidebar grouping.**
- SRS §1.4 has five groups: a separate "Other Services" group with Ancillaries and Tour Code. The prototype has four groups.
- Follow the SRS menu paths ("Other Services > Ancillaries / Tour Code") and add the fifth sidebar group. Fare Seasons and Fares Duplication (§1.1) are open items with no use case.

**G21. Time limits in two places.**
- Inventory RBDs already carry per-channel ticketing time-limit bands. Pricing has Time Limit Management per fare basis × PRBD and a rule category.
- Recommended precedence at quote time:
  1. Pricing TL for fare basis × PRBD × channel
  2. The rule's Time Limit category
  3. The Inventory RBD bands
- Confirm with the owners of spec 2.5 and Inventory.
