# Business Requirements Document
# PSS Sales Portal — Passenger Sales System

---

<div align="center">

| | |
|---|---|
| **Document Title** | Business Requirements Document — PSS Sales Portal |
| **Document ID** | PSS-BRD-001 |
| **Version** | 1.0 |
| **Date** | June 30, 2026 |
| **Status** | FINAL DRAFT |
| **Prepared By** | Technical Analysis Team |
| **Project Code** | PSS-SALES |
| **Confidentiality** | Internal Use Only |

</div>

---

## Revision History

| Version | Date | Author | Description |
|---|---|---|---|
| 0.1 | 2026-06-30 | Technical Analysis Team | Initial draft |
| 1.0 | 2026-06-30 | Technical Analysis Team | Full project analysis incorporated |
| 1.1 | 2026-09-22 | Technical Analysis Team | Added Section 7.16 (Shopping Cart and Unified Checkout) documenting the new cart-driven sales/servicing model, independent "Add Flight" purchases, the Booking ID / Order ID lifecycle, and combined/partial checkout; extended Section 7.14 (Reporting and Search) with Booking ID / Order ID search requirements; added Business Objective BO-08, Scope item 21, and related Glossary entries |

---

## Table of Contents

- [1. Executive Summary](#1-executive-summary)
- [2. Project Overview](#2-project-overview)
  - [2.1 Project Identity](#21-project-identity)
  - [2.2 Project File Structure](#22-project-file-structure)
  - [2.3 Source Directory Breakdown](#23-source-directory-breakdown)
- [3. Business Context and Objectives](#3-business-context-and-objectives)
  - [3.1 Business Problem](#31-business-problem)
  - [3.2 Business Objectives](#32-business-objectives)
  - [3.3 Success Metrics](#33-success-metrics)
- [4. Stakeholders](#4-stakeholders)
  - [4.1 Internal Stakeholders](#41-internal-stakeholders)
  - [4.2 External Stakeholders](#42-external-stakeholders)
- [5. Scope](#5-scope)
  - [5.1 In Scope](#51-in-scope)
  - [5.2 Out of Scope](#52-out-of-scope)
- [6. User Roles and Access Control](#6-user-roles-and-access-control)
  - [6.1 Role Definitions](#61-role-definitions)
    - [6.1.1 ADMIN Role](#611-admin-role)
    - [6.1.2 SALES Role](#612-sales-role)
    - [6.1.3 AGENCY Role](#613-agency-role)
    - [6.1.4 CORPORATE Role](#614-corporate-role)
  - [6.2 Feature Permission Matrix](#62-feature-permission-matrix)
  - [6.3 Data Isolation Rules](#63-data-isolation-rules)
  - [6.4 RBAC Helper Functions](#64-rbac-helper-functions)
  - [6.5 Role-Based Routing](#65-role-based-routing)
- [7. Functional Requirements](#7-functional-requirements)
  - [7.1 Authentication and Authorization](#71-authentication-and-authorization)
  - [7.2 Dashboard](#72-dashboard)
  - [7.3 Flight Search and Booking](#73-flight-search-and-booking)
    - [7.3.1 Booking Types](#731-booking-types)
    - [7.3.2 Search Form Requirements](#732-search-form-requirements)
    - [7.3.3 Passenger Types](#733-passenger-types)
    - [7.3.4 Flight Selection](#734-flight-selection)
    - [7.3.5 Customer Details](#735-customer-details)
    - [7.3.6 Passenger Details](#736-passenger-details)
    - [7.3.7 PNR Generation](#737-pnr-generation)
    - [7.3.8 Agency and Corporate Attribution](#738-agency-and-corporate-attribution)
  - [7.4 Booking Management](#74-booking-management)
    - [7.4.1 View Booking](#741-view-booking)
    - [7.4.2 PNR Status Lifecycle](#742-pnr-status-lifecycle)
    - [7.4.3 Ticket Issuance](#743-ticket-issuance)
    - [7.4.4 Ancillary Services](#744-ancillary-services)
    - [7.4.5 Refund Processing](#745-refund-processing)
    - [7.4.6 Special Service Requests](#746-special-service-requests)
    - [7.4.7 Time Limits](#747-time-limits)
    - [7.4.8 Booking History Audit Trail](#748-booking-history-audit-trail)
    - [7.4.9 Contact Details](#749-contact-details)
  - [7.5 Customer Management](#75-customer-management)
    - [7.5.1 Customer List](#751-customer-list)
    - [7.5.2 Customer Profile Fields](#752-customer-profile-fields)
    - [7.5.3 Add and Edit Customer](#753-add-and-edit-customer)
    - [7.5.4 Customer Blacklist](#754-customer-blacklist)
    - [7.5.5 Customer Booking History](#755-customer-booking-history)
  - [7.6 CRM and Communication Tracking](#76-crm-and-communication-tracking)
  - [7.7 Agency Management](#77-agency-management)
    - [7.7.1 Agency Portal](#771-agency-portal)
    - [7.7.2 Agent Profile](#772-agent-profile)
    - [7.7.3 Agency-Specific Booking Flows](#773-agency-specific-booking-flows)
    - [7.7.4 Agent Setup Wizard](#774-agent-setup-wizard)
  - [7.8 Agency Back-Office Operations](#78-agency-back-office-operations)
  - [7.9 Top-Up and Wallet System](#79-top-up-and-wallet-system)
  - [7.10 Cashbox and Payment Management](#710-cashbox-and-payment-management)
  - [7.11 Quick Sale Terminal](#711-quick-sale-terminal)
  - [7.12 Seat Map](#712-seat-map)
  - [7.13 Document Management](#713-document-management)
  - [7.14 Reporting and Search](#714-reporting-and-search)
  - [7.15 System Documentation and Support](#715-system-documentation-and-support)
  - [7.16 Shopping Cart and Unified Checkout](#716-shopping-cart-and-unified-checkout)
    - [7.16.1 Cart Model](#7161-cart-model)
    - [7.16.2 Add Flight as an Independent Purchase](#7162-add-flight-as-an-independent-purchase)
    - [7.16.3 Booking ID and Order ID Lifecycle](#7163-booking-id-and-order-id-lifecycle)
    - [7.16.4 Combined and Partial Checkout](#7164-combined-and-partial-checkout)
    - [7.16.5 Data Completeness at Payment](#7165-data-completeness-at-payment)
- [8. Data Models](#8-data-models)
  - [8.1 PNR — Passenger Name Record](#81-pnr--passenger-name-record)
  - [8.2 User](#82-user)
  - [8.3 Agency](#83-agency)
  - [8.4 Corporate](#84-corporate)
  - [8.5 Customer](#85-customer)
  - [8.6 Cashbox](#86-cashbox)
  - [8.7 Cashbox Transaction](#87-cashbox-transaction)
  - [8.8 Message](#88-message)
  - [8.9 Database Collections Summary](#89-database-collections-summary)
- [9. Non-Functional Requirements](#9-non-functional-requirements)
  - [9.1 Performance](#91-performance)
  - [9.2 Reliability](#92-reliability)
  - [9.3 Usability](#93-usability)
  - [9.4 Maintainability](#94-maintainability)
  - [9.5 Scalability](#95-scalability)
- [10. UI/UX Requirements](#10-uiux-requirements)
  - [10.1 Color Themes](#101-color-themes)
  - [10.2 Layout and Structure](#102-layout-and-structure)
  - [10.3 Navigation](#103-navigation)
  - [10.4 Shared UI Components](#104-shared-ui-components)
- [11. Integration Requirements](#11-integration-requirements)
  - [11.1 Current Integration — Mock Backend](#111-current-integration--mock-backend)
  - [11.2 Future Integration Requirements](#112-future-integration-requirements)
- [12. Technical Architecture](#12-technical-architecture)
  - [12.1 Technology Stack](#121-technology-stack)
  - [12.2 Context Providers](#122-context-providers)
  - [12.3 NPM Scripts](#123-npm-scripts)
  - [12.4 Build Configuration](#124-build-configuration)
  - [12.5 Build Output](#125-build-output)
- [13. API Specification](#13-api-specification)
  - [13.1 Base URLs](#131-base-urls)
  - [13.2 Users Endpoints](#132-users-endpoints)
  - [13.3 Agencies Endpoints](#133-agencies-endpoints)
  - [13.4 Corporates Endpoints](#134-corporates-endpoints)
  - [13.5 PNRs Endpoints](#135-pnrs-endpoints)
  - [13.6 Customers Endpoints](#136-customers-endpoints)
  - [13.7 Clients Endpoints (Legacy)](#137-clients-endpoints-legacy)
  - [13.8 Cashbox Endpoints](#138-cashbox-endpoints)
  - [13.9 Messages Endpoints](#139-messages-endpoints)
- [14. Security Requirements](#14-security-requirements)
  - [14.1 Current State](#141-current-state)
  - [14.2 Production Security Checklist](#142-production-security-checklist)
- [15. Deployment and Infrastructure](#15-deployment-and-infrastructure)
  - [15.1 Development Environment](#151-development-environment)
  - [15.2 Production Environment (Recommended)](#152-production-environment-recommended)
  - [15.3 Windows Startup Script](#153-windows-startup-script)
  - [15.4 Production Build Steps](#154-production-build-steps)
- [16. Demo and Test Accounts](#16-demo-and-test-accounts)
- [17. Constraints and Assumptions](#17-constraints-and-assumptions)
  - [17.1 Constraints](#171-constraints)
  - [17.2 Assumptions](#172-assumptions)
- [18. Risks and Mitigation](#18-risks-and-mitigation)
- [19. Glossary](#19-glossary)
- [20. Appendix](#20-appendix)
  - [20.1 File Inventory — Complete](#201-file-inventory--complete)
  - [20.2 Sample PNR Codes in Database](#202-sample-pnr-codes-in-database)
  - [20.3 Sample Agencies in Database](#203-sample-agencies-in-database)

---

## 1. Executive Summary

The **PSS Sales Portal** (Passenger Sales System) is a multi-tenant, role-based flight booking and sales management platform designed for airline ticket offices, travel agencies, and corporate travel desks.

The system enables end-to-end management of passenger flight bookings — from initial flight search through passenger ticketing, ancillary sales, refund processing, agency administration, cashbox management, and CRM tracking — all under a unified, permission-controlled interface.

The platform is built as a **Single Page Application (SPA)** using React 18, Tailwind CSS, and Vite, backed by a JSON Server mock REST API. It supports **four distinct user roles** (Admin, Sales, Agency, Corporate), **13 granular feature permission flags**, **three booking types** (One-Way, Round-Trip, Multi-City), and a complete financial workflow covering cashbox management, agency top-up wallets, and payment tracking.

The system is currently a **fully functional MVP** ready for production backend integration. Core capabilities include:

- Full PNR lifecycle: search → book → ticket → ancillary → refund
- Multi-tenant data isolation: each agency and corporate sees only their own records
- Admin-configurable feature access per agency or corporate account
- Complete audit trail for every booking action
- Agency onboarding via a guided 4-step setup wizard
- A CLI-style Quick Sale Terminal for power users
- 8 selectable color themes

This BRD is the authoritative reference document for the system as implemented, providing the complete specification for production hardening, backend integration, and future feature development.

---

## 2. Project Overview

### 2.1 Project Identity

| Attribute | Detail |
|---|---|
| **System Name** | PSS Sales Portal |
| **System Abbreviation** | PSS-SALES |
| **Application Type** | Multi-tenant Web Application — Single Page Application (SPA) |
| **Primary Domain** | Airline Ticket Sales and Booking Management |
| **Current State** | Fully Functional MVP |
| **Primary Language** | JavaScript (JSX / ES2022) |
| **Frontend Dev Port** | 5173 (Vite Development Server) |
| **Backend Mock Port** | 3000 (JSON Server) |
| **Working Directory** | `pss_sales/` |
| **Application Entry Point** | `src/main.jsx` |
| **Root Routing Component** | `src/App.jsx` |
| **Production Build Output** | `dist/` |
| **Windows Startup Script** | `start.bat` |

---

### 2.2 Project File Structure

```
pss_sales/
│
├── src/                                  ← All application source code
│   ├── App.jsx
│   ├── main.jsx
│   ├── index.css
│   ├── Login.jsx
│   ├── Dashboard.jsx
│   ├── AdminDashboard.jsx
│   ├── BookingManagement.jsx
│   ├── SearchPage.jsx
│   ├── CashboxManagement.jsx
│   ├── PnrWithoutTicket.jsx
│   ├── QuickSaleTerminal.jsx
│   ├── Documentation.jsx
│   ├── SupportPage.jsx
│   ├── SeatMap.jsx
│   │
│   ├── OneWayFlightSearch.jsx
│   ├── OneWayFlightSelection.jsx
│   ├── OneWayCustomerDetails.jsx
│   ├── OneWayPassengerDetails.jsx
│   │
│   ├── RoundTripFlightSelection.jsx
│   ├── RoundTripBookingManagement.jsx
│   ├── RoundTripCustomerDetails.jsx
│   ├── RoundTripPassengerDetails.jsx
│   │
│   ├── MultiCityFlightSelection.jsx
│   ├── MultiCityBookingManagement.jsx
│   ├── MultiCityCustomerDetails.jsx
│   ├── MultiCityPassengerDetails.jsx
│   │
│   ├── components/                       ← Shared UI components
│   │   ├── Header.jsx
│   │   ├── Help.jsx
│   │   ├── SearchForm.jsx
│   │   ├── Stepper.jsx
│   │   ├── TravelerSelector.jsx
│   │   ├── AvailabilityOptions.jsx
│   │   ├── QueueWidget.jsx
│   │   ├── BookingHistoryModal.jsx
│   │   ├── IssueModal.jsx
│   │   └── RestrictedFeature.jsx
│   │
│   ├── agency/                           ← Agency user features
│   │   ├── AgencyPortal.jsx
│   │   ├── AgentProfile.jsx
│   │   ├── AgentSetupWizard.jsx
│   │   ├── AgentTopUp.jsx
│   │   ├── AgencyOneWayFlightSelection.jsx
│   │   ├── AgencyRoundTripFlightSelection.jsx
│   │   └── AgencyMultiCityFlightSelection.jsx
│   │
│   ├── agencyBO/                         ← Agency back-office (Admin/Sales view)
│   │   ├── AgencyDashboard.jsx
│   │   ├── AgenciesList.jsx
│   │   ├── CreateAgency.jsx
│   │   ├── CommissionConfig.jsx
│   │   ├── TopUpRequests.jsx
│   │   ├── TopUpLogTable.jsx
│   │   ├── AgencyDocumentManagement.jsx
│   │   └── AllAgenciesDocumentManagement.jsx
│   │
│   ├── customer/                         ← Customer management
│   │   ├── CustomerProfiles.jsx
│   │   ├── AddCustomerModal.jsx
│   │   ├── CRMTracking.jsx
│   │   ├── BookingHistoryModal.jsx
│   │   ├── BlacklistModal.jsx
│   │   └── MessageContentModal.jsx
│   │
│   ├── cashbox/                          ← Cashbox and payment
│   │   ├── CashboxClosing.jsx
│   │   ├── ClosingTabContent.jsx
│   │   └── PaymentStatement.jsx
│   │
│   ├── contexts/                         ← React Context providers
│   │   └── TopUpContext.jsx
│   │
│   ├── utils/                            ← Utilities and helpers
│   │   ├── AuthContext.jsx
│   │   ├── auth.js
│   │   └── BookingHistoryTracker.js
│   │
│   ├── services/                         ← API client
│   │   └── api.js
│   │
│   └── docs/                             ← Inline documentation pages
│       └── customer-profile/
│           ├── CreateCustomerGuide.jsx
│           ├── BlacklistCustomerGuide.jsx
│           └── BookingHistoryGuide.jsx
│
├── public/                               ← Static assets served as-is
│   ├── docs/
│   │   └── SRS-SAL.md
│   └── srs-sal.pdf
│
├── dist/                                 ← Production build output
│   ├── index.html
│   └── assets/
│
├── db.json                               ← JSON Server database (~8,500 lines / 79 KB)
├── db.json.bak_2026-02-23               ← Database backup
├── start.bat                             ← Windows dual-server startup
├── package.json                          ← NPM metadata and scripts
├── vite.config.js                        ← Vite build and proxy config
├── tailwind.config.js                    ← Tailwind CSS configuration
└── postcss.config.js                     ← PostCSS plugin configuration
```

---

### 2.3 Source Directory Breakdown

| Directory | Purpose | Key Files |
|---|---|---|
| `src/` (root) | Top-level pages and routing | App.jsx, Login.jsx, Dashboard.jsx, BookingManagement.jsx |
| `src/components/` | Shared, reusable UI components | Header.jsx, Stepper.jsx, IssueModal.jsx |
| `src/agency/` | Agency user portal pages | AgencyPortal.jsx, AgentSetupWizard.jsx, AgentTopUp.jsx |
| `src/agencyBO/` | Agency back-office admin pages | AgenciesList.jsx, CreateAgency.jsx, TopUpRequests.jsx |
| `src/customer/` | Customer management pages | CustomerProfiles.jsx, CRMTracking.jsx, BlacklistModal.jsx |
| `src/cashbox/` | Cashbox and payment operations | CashboxClosing.jsx, PaymentStatement.jsx |
| `src/contexts/` | React Context state providers | TopUpContext.jsx |
| `src/utils/` | Auth context, RBAC logic, utilities | AuthContext.jsx, auth.js |
| `src/services/` | All API client functions | api.js |
| `src/docs/` | Embedded help guide components | CreateCustomerGuide.jsx |

---

## 3. Business Context and Objectives

### 3.1 Business Problem

Airline sales offices, travel agencies, and corporate travel desks face the following operational challenges:

- **Fragmented tooling**: Separate tools for bookings, customer records, financial management, and agency administration
- **Access control gaps**: Inability to precisely control which agents can access which features
- **Audit deficiency**: No structured record of who did what to a booking and when
- **Multi-tenancy complexity**: Managing multiple agencies and corporates under a single platform without data leakage
- **Financial visibility**: Difficulty tracking payments, cashbox balances, and agency wallet top-ups in one place

The PSS Sales Portal addresses all of these by providing a single, role-aware system that covers the full sales lifecycle.

---

### 3.2 Business Objectives

| # | Objective |
|---|---|
| **BO-01** | Provide a single portal for all flight sales operations across Sales, Agency, and Corporate users |
| **BO-02** | Enforce strict role-based access control to prevent unauthorized operations at both feature and data levels |
| **BO-03** | Maintain a complete, tamper-evident, auditable history of all booking actions |
| **BO-04** | Enable agencies to manage their own bookings and finances in full isolation from other tenants |
| **BO-05** | Support the full ticketing lifecycle: booking → confirmation → ticket issuance → ancillaries → refund |
| **BO-06** | Provide administrators with controls for user management, agency onboarding, feature configuration, and commission management |
| **BO-07** | Support multi-currency transactions and multiple payment methods through a structured cashbox system |
| **BO-08** | Enable a shopping-cart-driven sales and servicing model so agents can accumulate multiple pending actions — new fares, ancillaries, SSRs, refunds, added flights, and flight changes — across one or more bookings and settle them together under a single combined payment, in the same manner as ordinary retail shopping |

---

### 3.3 Success Metrics

| Metric | Target |
|---|---|
| Unauthorized data access across roles | Zero incidents |
| Audit trail coverage | 100% of PNR state changes logged |
| Passengers per booking | 1 to 9 |
| Booking types supported | One-Way, Round-Trip, Multi-City |
| Agency onboarding | Completable via guided 4-step wizard |
| Color themes | 8 pre-configured options |
| Feature flags | 13 per-agency/per-corporate toggles |

---

## 4. Stakeholders

### 4.1 Internal Stakeholders

| Role | Description | System Access Role |
|---|---|---|
| **System Administrator** | Manages users, agencies, corporates, and global feature flags | ADMIN |
| **Sales Agent** | Creates and manages bookings, customers, and cashbox operations | SALES |
| **IT / Dev Team** | Maintains, extends, and deploys the system | Infrastructure |
| **Finance / Operations** | Reviews cashbox statements and payment reconciliation | SALES / ADMIN |

### 4.2 External Stakeholders

| Role | Description | System Access Role |
|---|---|---|
| **Travel Agency** | External agency managing their own clients and bookings | AGENCY |
| **Agency Manager / Zone Manager** | Approves top-up requests for agencies in assigned zone | ADMIN / SALES (internal) |
| **Corporate Client** | Corporate entity booking travel for employees | CORPORATE |
| **End Passengers** | Travelers — not direct system users, represented as PNR passengers | None (data subjects) |

---

## 5. Scope

### 5.1 In Scope

| # | Feature Area |
|---|---|
| 1 | Multi-role authentication and session management |
| 2 | Flight search, selection, and PNR creation for all three booking types |
| 3 | Passenger and customer profile management |
| 4 | Complete PNR lifecycle management |
| 5 | Ticket issuance and e-ticket generation |
| 6 | Ancillary sales — Baggage, Meals, Seat, Lounge |
| 7 | Partial and full refund processing |
| 8 | EMD (Electronic Miscellaneous Document) generation |
| 9 | Agency management, onboarding, document handling |
| 10 | Agency top-up wallet request and approval workflow |
| 11 | Cashbox management and daily closing |
| 12 | CRM communication tracking |
| 13 | Quick Sale Terminal — CLI-style booking mode |
| 14 | Seat map visualization and selection |
| 15 | 8-theme UI customization |
| 16 | System documentation viewer and support pages |
| 17 | Admin dashboard with feature flag configuration |
| 18 | SSR management (Special Service Requests) |
| 19 | Booking history audit trail per PNR |
| 20 | Customer blacklist management |
| 21 | Shopping-cart-driven checkout: multi-item, multi-booking carts; independent "Add Flight" purchases; combined and partial (split) checkout; Booking ID / Order ID retrieval |

### 5.2 Out of Scope

| # | Item | Notes |
|---|---|---|
| 1 | Real GDS integration (Amadeus, Sabre, Travelport) | All flights are mock/hardcoded |
| 2 | Live flight inventory and real-time pricing | Mock data only |
| 3 | Email notification delivery | Not implemented |
| 4 | SMS notifications or OTP | Not implemented |
| 5 | Real payment gateway integration | No PSP/gateway connected |
| 6 | Mobile native applications (iOS / Android) | Web-only |
| 7 | Two-factor authentication | Not implemented |
| 8 | Automated data export (CSV, Excel, PDF) | Not implemented |
| 9 | Offline mode / PWA functionality | No service worker |
| 10 | Automated test suite (unit, integration, E2E) | Not present |
| 11 | CI/CD pipeline | Not configured |
| 12 | Server-side session management / JWT | Not implemented |

---

## 6. User Roles and Access Control

### 6.1 Role Definitions

#### 6.1.1 ADMIN Role

- Full, unrestricted access to all features and all data records
- Can manage all agencies, corporates, and system users
- Can view all PNRs and customer records regardless of origin agency/corporate
- Can configure per-agency and per-corporate feature flags
- All 13 features enabled by default
- **Demo credentials:** `admin / admin123`

#### 6.1.2 SALES Role

- Full sales operational access equivalent to ADMIN for day-to-day operations
- Can create, edit, and manage all PNRs
- Can manage all customers
- Can manage agencies and corporates
- Can manage cashbox operations and payment statements
- All 13 features enabled by default
- **Demo credentials:** `sales1 / sales123`

#### 6.1.3 AGENCY Role

- Access is scoped to own bookings and customers only (filtered by `agencyId`)
- Can create and view their own PNRs
- Can create and view their own customers
- Optional access, configurable per agency: manage customers, add tickets, CRM tracking
- Cannot: create group PNRs, manage cashbox, perform global search
- Default: **6 of 13 features enabled**
- Agency data isolation enforced via `agencyId` on all records
- **Demo credentials:** `agency1 / agency123`

#### 6.1.4 CORPORATE Role

- Access is scoped to own bookings only (filtered by `corporateId`)
- Can create and view their own PNRs
- Can view (but not create) customers
- Cannot: create customers, manage customers, create group PNRs, manage cashbox
- Default: **5 of 13 features enabled**
- Corporate data isolation enforced via `corporateId` on all records
- **Demo credentials:** `corporate1 / corp123`

---

### 6.2 Feature Permission Matrix

| Feature Key | Feature Name | ADMIN | SALES | AGENCY | CORPORATE |
|---|---|---|---|---|---|
| `CREATE_BOOKING` | Create new flight bookings | ✅ | ✅ | ✅ | ✅ |
| `VIEW_BOOKINGS` | View booking list and details | ✅ | ✅ | ✅ | ✅ |
| `MANAGE_BOOKINGS` | Modify existing bookings | ✅ | ✅ | ✅ | ✅ |
| `CREATE_CUSTOMER` | Create new customer profiles | ✅ | ✅ | ✅ | ❌ |
| `VIEW_CUSTOMERS` | Access customer list | ✅ | ✅ | ✅ | ✅ |
| `MANAGE_CUSTOMERS` | Edit customer details | ✅ | ✅ | Optional | ❌ |
| `ADD_TICKET` | Add tickets to existing PNRs | ✅ | ✅ | Optional | ✅ |
| `CREATE_GROUP_PNR` | Create group bookings | ✅ | ✅ | ❌ | ❌ |
| `CRM_TRACKING` | Access CRM tracking features | ✅ | ✅ | Optional | ❌ |
| `VIEW_REPORTS` | Generate and view reports | ✅ | ✅ | ❌ | ❌ |
| `MANAGE_CASHBOX` | Handle payments and cashbox ops | ✅ | ✅ | ❌ | ❌ |
| `QUICK_SALE_TERMINAL` | Access CLI booking terminal | ✅ | ✅ | ❌ | ❌ |
| `GLOBAL_SEARCH` | Search across all bookings | ✅ | ✅ | ❌ | ❌ |

> **Optional** = feature can be enabled or disabled per agency by an administrator

---

### 6.3 Data Isolation Rules

| Role | PNR Visibility | Customer Visibility |
|---|---|---|
| ADMIN | All PNRs in the system | All customers in the system |
| SALES | All PNRs in the system | All customers in the system |
| AGENCY | Only PNRs where `pnr.agencyId === user.id` | Only customers where `customer.agencyId === user.id` |
| CORPORATE | Only PNRs where `pnr.corporateId === user.id` | Only customers where `customer.corporateId === user.id` |

---

### 6.4 RBAC Helper Functions

All authorization logic is centralized in `src/utils/auth.js`.

| Function | Signature | Purpose |
|---|---|---|
| `hasPermission` | `(user, permission) → boolean` | Check if the user's role grants a named permission |
| `hasFeatureAccess` | `(user, feature) → boolean` | Check per-user feature toggle |
| `canManagePnr` | `(user, pnr) → boolean` | Verify PNR ownership for AGENCY / CORPORATE users |
| `filterPnrsByAccess` | `(pnrs[], user) → pnrs[]` | Return only PNRs the user is allowed to see |
| `filterCustomersByAccess` | `(customers[], user) → customers[]` | Return only customers the user is allowed to see |

---

### 6.5 Role-Based Routing

After successful login, users are redirected based on their role:

| Role | Landing Page | Component |
|---|---|---|
| ADMIN | Admin Dashboard | `AdminDashboard.jsx` |
| SALES | Sales Dashboard | `Dashboard.jsx` |
| AGENCY | Agency Portal | `AgencyPortal.jsx` |
| CORPORATE | Booking Search / Flight Search | `OneWayFlightSearch.jsx` |

---

## 7. Functional Requirements

### 7.1 Authentication and Authorization

#### FR-AUTH-01 — Login Page
- The system shall provide a login page with username and password input fields
- The system shall validate credentials against three collections: `users`, `agencies`, and `corporates`
- On successful authentication, the user object shall be stored in `localStorage`
- On failed authentication, the system shall display a clear error message
- The system shall redirect the authenticated user to the appropriate dashboard based on their role (see Section 6.5)

#### FR-AUTH-02 — Session Management
- Session state shall be maintained via `localStorage` across page refreshes
- `AuthContext` (defined in `src/utils/AuthContext.jsx`) shall provide the current user object to the entire component tree via React Context
- The system shall clear `localStorage` on logout and redirect to the login page
- Unauthenticated users attempting to access any protected route shall be redirected to the login page

#### FR-AUTH-03 — Feature Gating
- Before rendering any feature-restricted UI element, the system shall call `hasFeatureAccess(user, feature)`
- If access is denied, the `RestrictedFeature` component shall be rendered in place of the feature UI
- Feature gating must be applied to all 13 defined feature keys

#### FR-AUTH-04 — Route Protection
- All application routes except `/login` must require an authenticated session
- Route-level role checks must prevent navigation to dashboards or pages the user's role cannot access

---

### 7.2 Dashboard

#### FR-DASH-01 — Sales Dashboard
- Display KPI cards showing key sales metrics for the current period
- Provide quick-action buttons for common workflows (new booking, search PNR, add customer)
- Accessible to ADMIN and SALES roles
- Component: `Dashboard.jsx`

#### FR-DASH-02 — Admin Dashboard
- Display overview panels for agencies, corporates, and users
- Allow administrators to toggle feature flags per agency or corporate account
- Allow creation and management of user accounts, agency accounts, and corporate accounts
- Display system health and activity summaries
- Component: `AdminDashboard.jsx`

---

### 7.3 Flight Search and Booking

#### 7.3.1 Booking Types

| Type | Description | Segments |
|---|---|---|
| **One-Way** | Single outbound segment from origin to destination | 1 |
| **Round-Trip** | Outbound segment plus a return segment | 2 |
| **Multi-City** | Three or more segments with different routes | 3+ |

#### 7.3.2 Search Form Requirements

**FR-SEARCH-01** — The system shall provide a search form (`SearchForm.jsx`) that accepts:
- Booking type selection (One-Way / Round-Trip / Multi-City)
- Origin airport (IATA code or city name)
- Destination airport (IATA code or city name)
- Outbound travel date
- Return date (for Round-Trip)
- Passenger count by type via the `TravelerSelector` component

**FR-SEARCH-02** — The search form shall validate that:
- Origin and destination are not the same
- Travel dates are not in the past
- At least one Adult passenger is specified
- Infant count does not exceed Adult count

#### 7.3.3 Passenger Types

| Type | Age Range | Fare Category | Constraint |
|---|---|---|---|
| **Adult** | 12 years and above | Full adult fare | None |
| **Child** | 2 to 11 years | Reduced child fare | None |
| **Infant** | Under 2 years | Infant fare | Must be linked to an Adult passenger by index |

#### 7.3.4 Flight Selection

**FR-SEARCH-03** — For One-Way bookings, the system shall display a list of available flights. The user shall select one outbound flight.

**FR-SEARCH-04** — For Round-Trip bookings, the system shall first present outbound flight selection, then return flight selection on the following screen.

**FR-SEARCH-05** — For Multi-City bookings, the system shall present segment-by-segment flight selection for each leg of the itinerary.

**FR-SEARCH-06** — Flight results shall be rendered via the `AvailabilityOptions` component.

**FR-SEARCH-07** — A `Stepper` component shall display the user's current position in the multi-step booking flow at all times.

The booking steps are:

```
[1] Search  →  [2] Select Flights  →  [3] Customer Details  →  [4] Passenger Details  →  [5] Booking Management
```

#### 7.3.5 Customer Details

**FR-SEARCH-08** — The Customer Details step shall collect:
- Customer name (first, last)
- Contact phone number
- Nationality
- Optional lookup / link to an existing customer profile

**FR-SEARCH-09** — Customer details shall be stored on the PNR record under `contactDetails`.

#### 7.3.6 Passenger Details

**FR-SEARCH-10** — A separate Passenger Details form shall be presented for each passenger in the booking.

**FR-SEARCH-11** — Each passenger record shall collect:

| Field | Required | Notes |
|---|---|---|
| Title | Yes | Mr / Mrs / Ms / Mstr / Miss |
| First Name | Yes | |
| Last Name | Yes | |
| Passenger Type | Yes | Adult / Child / Infant |
| Date of Birth | Yes | `YYYY-MM-DD` |
| Frequent Flyer Number (FFP) | No | |
| Coupon Number | No | |
| Linked Adult Index | Yes (Infants) | Index of associated Adult passenger |

#### 7.3.7 PNR Generation

**FR-SEARCH-12** — On booking confirmation, the system shall:
1. Generate a unique 6-character alphanumeric PNR code
2. Create a PNR record in the database with status `BOOKED`
3. Record a `PNR_CREATED` entry in `bookingHistory` with: type, action, timestamp, performedBy, role, userId

#### 7.3.8 Agency and Corporate Attribution

**FR-SEARCH-13** — PNRs created by AGENCY users shall carry `agencyId = user.id`.

**FR-SEARCH-14** — PNRs created by CORPORATE users shall carry `corporateId = user.id`.

**FR-SEARCH-15** — PNRs created by ADMIN or SALES carry no agency/corporate attribution and are visible to all privileged users.

---

### 7.4 Booking Management

#### 7.4.1 View Booking

**FR-BM-01** — The Booking Management page (`BookingManagement.jsx`) shall display the full PNR record, including:
- PNR code, status badge, and creation date
- All passenger records with titles and types
- All flight segments with date, time, flight number, class, and aircraft type
- Fare breakdown per segment per passenger (fare amount + tax amount)
- E-ticket numbers and associated coupon numbers per passenger
- Ancillary services added (type, segment, passenger, amount, payment method)
- EMD records (code, type, passenger, segment, amount)
- Time limits with city, date/time, and remarks
- SSR records with code, segment, passenger, and status
- Contact details for passenger, agent, and emergency contact
- Full booking history audit trail in chronological order

#### 7.4.2 PNR Status Lifecycle

PNR status transitions follow this model:

```
           BOOKED
             │
             ▼
         CONFIRMED
             │
             ▼
         TICKETED ─────────────────► PARTIALLY_REFUNDED
             │
             ▼
         CANCELLED
```

| Status | Meaning |
|---|---|
| `BOOKED` | PNR created, not yet confirmed or ticketed |
| `CONFIRMED` | Booking confirmed with the airline |
| `TICKETED` | E-ticket issued; full payment collected |
| `PARTIALLY_REFUNDED` | One or more coupons refunded; ticket still active |
| `CANCELLED` | All coupons voided or fully refunded; booking inactive |

#### 7.4.3 Ticket Issuance

**FR-BM-02** — Ticket issuance is performed via the `IssueModal` component.

**FR-BM-03** — On ticket issuance, the system shall:
1. Generate a ticket number for each passenger
2. Generate coupon numbers per passenger per segment
3. Populate the `eticket` object with `ticketNumber`, `status: ISSUED`, and `issuedOn` timestamp
4. Populate `eticket.ticketNumbers[]` and `eticket.couponNumbers[]`
5. Change PNR status from `BOOKED` / `CONFIRMED` to `TICKETED`
6. Record a `TICKET_ISSUED` entry in `bookingHistory`

#### 7.4.4 Ancillary Services

**FR-BM-04** — The system shall allow adding ancillary services to a ticketed PNR.

**FR-BM-05** — Supported ancillary types and default unit prices (BDT):

| Type | Default Unit Price |
|---|---|
| Baggage | 2,000 BDT |
| Seat | 800 BDT |
| Meals | 600 BDT |
| Lounge | 2,500 BDT |

**FR-BM-06** — Each ancillary record shall contain: type, segment, passenger name, quantity, unit price, total amount, payment method, and `paidAt` timestamp.

**FR-BM-07** — On ancillary addition, the system shall generate a corresponding EMD (Electronic Miscellaneous Document) with a unique code in the format `EMD######`, linked to the ancillary's passenger and segment.

#### 7.4.5 Refund Processing

**FR-BM-08** — The refund workflow is handled within the `IssueModal` component.

**FR-BM-09** — The user shall be able to select one or more ticket coupons for refund.

**FR-BM-10** — The system shall calculate the refundable amount as:

```
Refundable Amount = (Fare + Tax) − (Penalty + Charges)
```

**FR-BM-11** — On refund confirmation:
1. Selected coupon status shall change to `REFUNDED`
2. PNR status shall change to:
   - `PARTIALLY_REFUNDED` — if any coupons remain in an active state
   - `CANCELLED` — if all coupons are refunded
3. A `REFUNDED` entry shall be recorded in `bookingHistory` with coupon details and refund amount

#### 7.4.6 Special Service Requests

**FR-BM-12** — The system shall allow adding SSR (Special Service Request) records to a PNR.

**FR-BM-13** — Supported SSR codes (non-exhaustive):

| Code | Meaning |
|---|---|
| `WCHR` | Wheelchair required |
| `BLND` | Blind passenger |
| `DEAF` | Deaf / hearing impaired |

**FR-BM-14** — Each SSR record shall contain: code, linked segment, linked passenger name, status (`REQUESTED` / `CONFIRMED` / `DENIED`), and remarks.

#### 7.4.7 Time Limits

**FR-BM-15** — The system shall allow adding time limit entries to a PNR.

**FR-BM-16** — Each time limit shall contain: city, date/time, and remarks.

**FR-BM-17** — Auto-generated time limits shall be calculated as 48–72 hours before the departure date, based on destination.

#### 7.4.8 Booking History Audit Trail

**FR-BM-18** — Every PNR state change shall produce a `bookingHistory` entry.

**FR-BM-19** — Each history entry shall contain the following fields:

| Field | Type | Description |
|---|---|---|
| `type` | Enum | PNR_CREATED / TICKET_ISSUED / REFUNDED / ANCILLARY_ADDED / etc. |
| `action` | String | Human-readable description of the action |
| `timestamp` | ISO 8601 | Exact date and time of the action |
| `performedBy` | String | Name of the user who performed the action |
| `role` | Enum | ADMIN / SALES / AGENCY / CORPORATE |
| `userId` | String | ID of the user who performed the action |
| `details` | Object | Additional context specific to the action type |

#### 7.4.9 Contact Details

**FR-BM-20** — Each PNR shall store three categories of contacts:

| Category | Fields |
|---|---|
| `passengerContacts` | name, phone, email |
| `agentContacts` | name, phone, email |
| `emergencyContacts` | name, phone, email |

---

### 7.5 Customer Management

#### 7.5.1 Customer List

**FR-CUS-01** — The Customer Profiles page (`CustomerProfiles.jsx`) shall display a searchable and filterable list of customers.

**FR-CUS-02** — Data isolation applies:
- AGENCY / CORPORATE users see only customers linked to their account
- ADMIN / SALES users see all customers

#### 7.5.2 Customer Profile Fields

| Field | Type | Notes |
|---|---|---|
| `name` / `firstName` / `lastName` | String | Full name |
| `title` | String | Mr / Mrs / Ms / Mstr / Miss |
| `mobilePhone` / `phone` | String | Primary and secondary phone |
| `email` | String | Email address |
| `dob` | Date | Date of birth (`YYYY-MM-DD`) |
| `nationality` | String | Country of citizenship |
| `idType` | String | Passport / NID / Driving License |
| `idNumber` | String | ID document number |
| `fiscalNumber` | String | Tax or fiscal identification number |
| `address` | String | Street address |
| `city` / `state` / `country` / `zipCode` | String | Geographical data |
| `language` | String | Preferred language |
| `contactType` | String | Customer category/type |
| `paymentMode` | String | Preferred payment method |
| `activated` | Boolean | Whether the account is active |
| `status` | Enum | NEW / ACTIVE / BLACKLISTED |
| `agencyId` | String | Owner agency (nullable) |
| `corporateId` | String | Owner corporate (nullable) |
| `createdAt` / `updatedAt` | ISO 8601 | Record timestamps |

#### 7.5.3 Add and Edit Customer

**FR-CUS-03** — The `AddCustomerModal` component shall provide a form covering all customer profile fields.

**FR-CUS-04** — The same modal shall operate in both **create** and **edit** modes depending on whether an existing customer record is passed.

#### 7.5.4 Customer Blacklist

**FR-CUS-05** — Users with the `MANAGE_CUSTOMERS` feature may blacklist a customer.

**FR-CUS-06** — The `BlacklistModal` component shall capture a blacklist reason and require confirmation before proceeding.

**FR-CUS-07** — Blacklisted customers shall have their `status` set to `BLACKLISTED` and be visually distinguished in all customer lists.

#### 7.5.5 Customer Booking History

**FR-CUS-08** — From the customer profile, users shall be able to open a `BookingHistoryModal` showing all PNRs associated with that customer.

---

### 7.6 CRM and Communication Tracking

**FR-CRM-01** — The `CRMTracking` page shall display a chronological log of all communication events associated with customers.

**FR-CRM-02** — Communication event types include: calls, emails, messages, and follow-ups.

**FR-CRM-03** — The `MessageContentModal` shall display the full content of a selected communication event.

**FR-CRM-04** — Access to CRM features requires the `CRM_TRACKING` feature flag to be enabled.

**FR-CRM-05** — Agency users may have CRM access enabled by an administrator as an optional feature.

---

### 7.7 Agency Management

#### 7.7.1 Agency Portal

**FR-AGY-01** — AGENCY users shall land on the `AgencyPortal.jsx` dashboard after login.

**FR-AGY-02** — The portal shall provide navigation to the agency's bookings, customers, profile, and top-up sections.

#### 7.7.2 Agent Profile

**FR-AGY-03** — `AgentProfile.jsx` shall allow agents to view and update their profile information including name, contact details, and login credentials.

#### 7.7.3 Agency-Specific Booking Flows

**FR-AGY-04** — Agency users have dedicated flight selection pages that apply agency-specific visibility and access rules:

| Booking Type | Component |
|---|---|
| One-Way | `AgencyOneWayFlightSelection.jsx` |
| Round-Trip | `AgencyRoundTripFlightSelection.jsx` |
| Multi-City | `AgencyMultiCityFlightSelection.jsx` |

#### 7.7.4 Agent Setup Wizard

**FR-AGY-05** — `AgentSetupWizard.jsx` shall guide new agencies through a 4-step onboarding process:

| Step | Name | Description |
|---|---|---|
| 1 | Profile Setup | Enter basic agency information |
| 2 | Documents Submitted | Upload KYC and business documents |
| 3 | Commission Configured | Set applicable commission rates |
| 4 | All Completed | Full booking access unlocked |

**FR-AGY-06** — The `setupStatus` object on the agency record tracks completion:

```json
{
  "all_completed": false,
  "profile_setup": false,
  "documents_submitted": false,
  "commission_configured": false
}
```

**FR-AGY-07** — Booking features shall be gated behind `all_completed: true`. Agencies that have not completed setup shall see restricted access until onboarding is finished.

---

### 7.8 Agency Back-Office Operations

**FR-ABO-01** — `AgencyDashboard.jsx` shall provide ADMIN/SALES users with an operational overview of all registered agencies.

**FR-ABO-02** — `AgenciesList.jsx` shall display all agencies with name, status, IATA code, and summary information. Search and filtering shall be supported.

**FR-ABO-03** — `CreateAgency.jsx` shall provide a form for ADMIN/SALES users to register a new agency with: name, email, phone, address, city, country, IATA code, contact person, and initial status.

**FR-ABO-04** — `CommissionConfig.jsx` shall allow setting per-agency commission rates applicable to ticket issuance.

**FR-ABO-05** — Administrators shall be able to enable or disable any of the 13 feature flags per agency. Changes shall take effect immediately on the agency's next login.

**FR-ABO-06** — Document management components shall provide:
- `AgencyDocumentManagement.jsx` — View documents for a single agency
- `AllAgenciesDocumentManagement.jsx` — Global document overview across all agencies
- Supported document types: KYC, business license, IATA accreditation, bank details

---

### 7.9 Top-Up and Wallet System

**FR-TUP-01** — `AgentTopUp.jsx` shall allow agency agents to submit a top-up request specifying:
- Requested amount
- Deposit method (see list in Section 7.10.2)
- Deposit reference number

**FR-TUP-02** — `TopUpRequests.jsx` shall display all pending top-up requests to ADMIN/SALES users for review.

**FR-TUP-03** — Each top-up request shall be approvable or rejectable by an authorized manager.

**FR-TUP-04** — Top-up request status transitions: `Requested` → `Approved` or `Rejected`

**FR-TUP-05** — `TopUpLogTable.jsx` shall display the complete history of top-up transactions including: date, agency name, amount, deposit method, status, and approving manager.

**FR-TUP-06** — Each agency may be assigned to a geographic zone managed by a designated zone manager. The zones include: Dhaka, Chittagong, Sylhet, and others.

**FR-TUP-07** — `TopUpContext.jsx` shall provide top-up request state globally so both agent-facing and admin-facing components stay synchronized.

---

### 7.10 Cashbox and Payment Management

**FR-CBX-01** — `CashboxManagement.jsx` shall provide the primary cashbox management interface for recording and reviewing payment transactions.

**FR-CBX-02** — Supported payment methods:

| Method | Category |
|---|---|
| Cash | Cash |
| Credit Card (FOP CA) | Card |
| Bank Transfer / Deposit | Bank |
| BKash | Mobile Money |
| Nagad | Mobile Money |
| Rocket | Mobile Money |
| City Bank | Bank-specific |
| Dutch Bangla Bank | Bank-specific |
| BRAC Bank | Bank-specific |

**FR-CBX-03** — `CashboxClosing.jsx` shall guide the user through daily cashbox reconciliation. `ClosingTabContent.jsx` renders per-method summaries.

**FR-CBX-04** — `PaymentStatement.jsx` shall generate a statement for a selected date range, summarizing transactions by payment method and type.

**FR-CBX-05** — Each cashbox transaction linked to a PNR shall carry the `pnrId` reference for traceability.

---

### 7.11 Quick Sale Terminal

**FR-QST-01** — `QuickSaleTerminal.jsx` shall provide a command-line interface-style booking terminal for power users.

**FR-QST-02** — The terminal shall only be accessible to users with the `QUICK_SALE_TERMINAL` feature flag enabled.

**FR-QST-03** — Full command set:

| Command | Purpose |
|---|---|
| `AV` / `AC` | Availability search — returns a list of available flights |
| `FDI` | Fare display — shows pricing by booking class (RBD) |
| `0[LINE][CLASS][PAX]` | Sell seats on a specific flight line |
| `PA` / `-NAME` | Add a passenger name to the active PNR |
| `CT` / `CTE` / `CTF` | Add contact — phone, email, or full details |
| `PRD` / `PRS` | Display pricing / store pricing to PNR |
| `TKT` | Issue ticket for the active PNR |
| `RO` | Recall an existing PNR by code |
| `RC` | Create a new PNR |
| `HE` / `HELP` | Display all available commands |

**FR-QST-04** — Terminal UX requirements:
- Dynamically resizable — minimizable to a header-only state
- Command auto-completion for recognized commands
- Pricing tables displayed by RBD (Revenue Basis Designation)
- Booking state created in the terminal must synchronize with the main booking system

---

### 7.12 Seat Map

**FR-SM-01** — `SeatMap.jsx` shall render a visual aircraft seat map.

**FR-SM-02** — Seats shall be color-coded to indicate availability status (available, occupied, selected).

**FR-SM-03** — Users shall be able to select available seats by clicking on them in the visual map.

**FR-SM-04** — Each seat selection shall be linked to a specific passenger on the PNR.

**FR-SM-05** — Seat selections shall update the corresponding ancillary record on the PNR.

---

### 7.13 Document Management

**FR-DOC-01** — `Documentation.jsx` shall render Markdown files embedded in the application using `react-markdown` with `remark-gfm` and `rehype-slug` plugins.

**FR-DOC-02** — The primary document rendered shall be the SRS at `public/docs/SRS-SAL.md`.

**FR-DOC-03** — Embedded help guides in `src/docs/customer-profile/` shall cover:
- Creating a customer (`CreateCustomerGuide.jsx`)
- Blacklisting a customer (`BlacklistCustomerGuide.jsx`)
- Viewing booking history (`BookingHistoryGuide.jsx`)

**FR-DOC-04** — `SupportPage.jsx` shall provide help articles and troubleshooting guidance, accessible to all authenticated users.

---

### 7.14 Reporting and Search

**FR-RPT-01** — `SearchPage.jsx` shall provide a system-wide booking search interface.

**FR-RPT-02** — Search shall support: PNR code (exact), and passenger name (partial match / full-text search).

**FR-RPT-03** — Full-text search shall be implemented via the JSON Server `?q=` query parameter.

**FR-RPT-04** — The Global Search feature requires the `GLOBAL_SEARCH` feature flag; AGENCY and CORPORATE users do not have access.

**FR-RPT-05** — The search interface shall offer "Booking ID" and "Order ID" as their own explicitly labeled search options, in addition to PNR Number, customer, passenger name, ticket, coupon, and payment reference search.

**FR-RPT-06** — "Booking ID" shall be the default search type presented to staff, replacing PNR Number as the previous default, since it is the reference most likely to be quoted by a customer or shown on a receipt once a checkout involves a shopping cart (see Section 7.16.3).

**FR-RPT-07** — A search by Order ID shall return the same underlying booking record(s) as a search by the equivalent Booking ID, since an Order ID is the same identifier presented at a later point in its lifecycle (see Section 7.16.3).

---

### 7.15 System Documentation and Support

**FR-SUP-01** — The `Help.jsx` component shall provide a slide-in modal with contextual help content tailored to the current page.

**FR-SUP-02** — The `QueueWidget.jsx` component shall display background task status and system notifications as a floating overlay accessible from the application header.

---

### 7.16 Shopping Cart and Unified Checkout

The system supports a shopping-cart-driven model for sales and servicing actions. Rather than completing one action at a time (issue a fare, then separately collect payment for an ancillary, then separately process a refund), an agent accumulates a cart of pending actions and settles them together — the same pattern a customer would expect from ordinary e-commerce shopping, applied to the airline sales and servicing workflow.

#### 7.16.1 Cart Model

**FR-CART-01** — The system shall allow an agent to add any of the following action types to a shopping cart prior to payment: new fare (ticket issuance), ancillary service, Special Service Request (SSR) addition or removal, refund, added flight, and flight change (reroute).

**FR-CART-02** — A single cart shall be able to hold items belonging to more than one booking (PNR) at the same time, so an agent can build a combined shopping session spanning multiple bookings before checking out.

**FR-CART-03** — Cart contents shall persist for the duration of the shopping session (including across page reloads), so an agent does not lose in-progress work by navigating away before checkout.

#### 7.16.2 Add Flight as an Independent Purchase

**FR-CART-04** — "Add Flight" shall be treated as an independent retail purchase of a new flight, not as a modification of the customer's existing booking.

**FR-CART-05** — An agent shall be able to add any number of additional flights to the cart, each with its own independently chosen set of passengers — any subset of the original booking's passengers, brand-new passengers not on the original booking, or a mix of both.

**FR-CART-06** — Once paid, each added flight shall be issued as its own, separate booking (PNR), linked back to the original booking, rather than being merged into the original booking's itinerary. This preserves the retail behavior the business requires — add anything, any number of times, with its own passenger list — rather than treating the addition as a reissue or reroute of the existing ticket.

**FR-CART-07** — Agents shall be able to add and remove flights from a booking's cart freely, without being restricted to a strict one-for-one "swap this flight for that flight" exchange.

#### 7.16.3 Booking ID and Order ID Lifecycle

**FR-CART-08** — As soon as a cart contains at least one item, the system shall assign and display a Booking ID that serves as a placeholder/hold reference for everything currently pending payment in that cart, potentially spanning several bookings (for example, an original flight plus newly added ones).

**FR-CART-09** — Upon successful payment, the same identifier previously shown as the Booking ID shall be presented to the agent and customer as the Order ID — the confirmed transaction reference — so both parties can track "what's pending vs. what's confirmed" using one consistent number rather than two disconnected ones.

#### 7.16.4 Combined and Partial Checkout

**FR-CART-10** — The system shall provide a single checkout action that settles every booking currently in an agent's cart in one combined payment, under one Booking ID/Order ID, instead of requiring a separate payment per booking.

**FR-CART-11** — The system shall allow an agent or customer to select only some of the items currently in the cart for the current payment, leaving the remainder in the cart to be settled as a later, separate transaction (partial / split checkout).

**FR-CART-12** — Whatever is left unpaid after a partial checkout shall be assigned a new Booking ID, since the original identifier has already been "spent" as a confirmed Order ID for the items that were paid — ensuring no two distinct confirmed orders ever share the same reference number.

```
 Add items to cart (fare / ancillary / SSR / refund / add flight / reroute)
             │   — potentially across several bookings —
             ▼
      Review combined cart
             │
             ▼
  Select item(s) to pay now ──────────► Leave remainder in cart
             │                                    │
             ▼                                    ▼
   Single combined payment              New Booking ID assigned
             │                          to the remaining items
             ▼
 Booking ID is presented as the
        confirmed Order ID
```

#### 7.16.5 Data Completeness at Payment

**FR-CART-13** — An item shall be permitted to enter the cart before all of its passengers' details are finalized.

**FR-CART-14** — The system shall require complete passenger identity — first name, last name, and date of birth — for every passenger being ticketed before checkout/payment may proceed for that item. Incomplete passenger data shall block payment, not entry into the cart.

---

## 8. Data Models

### 8.1 PNR — Passenger Name Record

```json
{
  "id": "string (database ID)",
  "pnr": "ABCDE1 (6-character alphanumeric)",
  "status": "BOOKED | CONFIRMED | TICKETED | CANCELLED | PARTIALLY_REFUNDED",

  "passengers": [
    {
      "firstName": "string",
      "lastName": "string",
      "type": "Adult | Child | Infant",
      "title": "Mr | Mrs | Ms | Mstr | Miss",
      "dob": "YYYY-MM-DD",
      "ffp": "string (optional)",
      "couponNumber": "string (optional)",
      "linkedAdultIndex": "number (Infants only)"
    }
  ],

  "segments": [
    {
      "origin": "DAC",
      "destination": "DXB",
      "date": "YYYY-MM-DD",
      "time": "HH:MM",
      "flightNumber": "BG001",
      "class": "Y | C | F | ...",
      "aircraftType": "B737 | A320 | ..."
    }
  ],

  "fareBreakdown": {
    "currency": "BDT",
    "segments": [
      {
        "route": "DAC-DXB",
        "passengers": [
          {
            "name": "string",
            "type": "Adult | Child | Infant",
            "fare": 25000,
            "tax": 5000
          }
        ]
      }
    ]
  },

  "eticket": {
    "ticketNumber": "string",
    "status": "ISSUED | VOID | REFUNDED",
    "issuedOn": "ISO8601",
    "ticketNumbers": ["string"],
    "couponNumbers": ["string"]
  },

  "ancillaries": [
    {
      "type": "Baggage | Meals | Seat | Lounge",
      "segment": "string",
      "passenger": "string",
      "quantity": 1,
      "unitPrice": 2000,
      "amount": 2000,
      "paymentMethod": "Cash | Credit Card | BKash | ...",
      "paidAt": "ISO8601"
    }
  ],

  "emdRecords": [
    {
      "code": "EMD######",
      "type": "string",
      "passenger": "string",
      "segment": "string",
      "amount": 2000,
      "paymentMethod": "string"
    }
  ],

  "coupons": [
    {
      "ticketNumber": "string",
      "couponNumber": "string",
      "passengerName": "string",
      "segmentKey": "string",
      "status": "OPEN | USED | REFUNDED | VOID"
    }
  ],

  "timeLimits": [
    {
      "city": "string",
      "dateTime": "ISO8601",
      "remarks": "string"
    }
  ],

  "ssrs": [
    {
      "code": "WCHR | BLND | DEAF | ...",
      "segment": "string",
      "passenger": "string",
      "status": "REQUESTED | CONFIRMED | DENIED",
      "remarks": "string"
    }
  ],

  "contactDetails": {
    "passengerContacts": [{"name": "string", "phone": "string", "email": "string"}],
    "agentContacts":     [{"name": "string", "phone": "string", "email": "string"}],
    "emergencyContacts": [{"name": "string", "phone": "string", "email": "string"}]
  },

  "bookingHistory": [
    {
      "type": "PNR_CREATED | TICKET_ISSUED | REFUNDED | ANCILLARY_ADDED | ...",
      "action": "string",
      "timestamp": "ISO8601",
      "performedBy": "string",
      "role": "ADMIN | SALES | AGENCY | CORPORATE",
      "userId": "string",
      "details": {}
    }
  ],

  "createdAt": "ISO8601",
  "updatedAt": "ISO8601",
  "agencyId": "string (null for ADMIN/SALES bookings)",
  "corporateId": "string (null for ADMIN/SALES/AGENCY bookings)"
}
```

---

### 8.2 User

```json
{
  "id": "string",
  "username": "string",
  "password": "string (plaintext — development only)",
  "name": "string",
  "email": "string",
  "role": "admin | sales | agency | corporate",
  "features": ["CREATE_BOOKING", "VIEW_BOOKINGS", "..."],
  "agencyId": "string (null unless role is agency)",
  "corporateId": "string (null unless role is corporate)"
}
```

---

### 8.3 Agency

```json
{
  "id": "AGT-XXXX | agency_<timestamp>",
  "name": "string",
  "email": "string",
  "phone": "string",
  "address": "string",
  "city": "string",
  "country": "string",
  "iataCode": "string",
  "contactPerson": "string",
  "status": "ACTIVE | INACTIVE | KYC_PENDING",
  "username": "string",
  "password": "string",
  "agentUsername": "string",
  "agentPassword": "string",
  "agentEmail": "string",
  "setupStatus": {
    "all_completed": false,
    "profile_setup": false,
    "documents_submitted": false,
    "commission_configured": false
  },
  "features": ["CREATE_BOOKING", "VIEW_BOOKINGS", "..."],
  "createdAt": "ISO8601",
  "updatedAt": "ISO8601"
}
```

---

### 8.4 Corporate

```json
{
  "id": "string",
  "name": "string",
  "email": "string",
  "phone": "string",
  "address": "string",
  "contactPerson": "string",
  "status": "ACTIVE | INACTIVE",
  "username": "string",
  "password": "string",
  "features": ["CREATE_BOOKING", "VIEW_BOOKINGS", "..."],
  "createdAt": "ISO8601",
  "updatedAt": "ISO8601"
}
```

---

### 8.5 Customer

```json
{
  "id": "string",
  "name": "string",
  "firstName": "string",
  "lastName": "string",
  "title": "Mr | Mrs | Ms | Mstr | Miss",
  "mobilePhone": "string",
  "phone": "string",
  "email": "string",
  "dob": "YYYY-MM-DD",
  "nationality": "string",
  "idType": "Passport | NID | Driving License",
  "idNumber": "string",
  "fiscalNumber": "string",
  "address": "string",
  "city": "string",
  "state": "string",
  "country": "string",
  "zipCode": "string",
  "language": "string",
  "contactType": "string",
  "paymentMode": "string",
  "activated": true,
  "status": "NEW | ACTIVE | BLACKLISTED",
  "agencyId": "string (null for ADMIN/SALES customers)",
  "corporateId": "string (null unless corporate customer)",
  "createdAt": "ISO8601",
  "updatedAt": "ISO8601"
}
```

---

### 8.6 Cashbox

```json
{
  "id": "string",
  "name": "string",
  "balance": 0,
  "currency": "BDT",
  "status": "OPEN | CLOSED"
}
```

---

### 8.7 Cashbox Transaction

```json
{
  "id": "string",
  "cashboxId": "string",
  "type": "debit | credit",
  "amount": 0,
  "method": "Cash | Credit Card | BKash | ...",
  "reference": "string",
  "pnrId": "string (nullable)",
  "description": "string",
  "timestamp": "ISO8601"
}
```

---

### 8.8 Message

```json
{
  "id": "string",
  "customerId": "string",
  "type": "call | email | message | followup",
  "content": "string",
  "sentBy": "string",
  "timestamp": "ISO8601"
}
```

---

### 8.9 Database Collections Summary

| Collection | Description | Approx. Records |
|---|---|---|
| `users` | All system users (all roles) | 5 |
| `agencies` | Travel agency accounts | 4 |
| `corporates` | Corporate entity accounts | 2 |
| `clients` | Legacy customer records | 5 |
| `customers` | Current customer profiles | Variable |
| `pnrs` | Booking records | 20+ |
| `cashboxes` | Cashbox accounts | Variable |
| `cashboxTransactions` | Payment transaction log | Variable |
| `messages` | CRM communication events | Variable |

---

## 9. Non-Functional Requirements

### 9.1 Performance

| Requirement | Target |
|---|---|
| Initial page load | Under 2 seconds on standard broadband |
| Search results response | Under 500 milliseconds |
| Booking creation (PNR save) | Under 1 second |
| Concurrent users (production backend) | 50+ without degradation |

### 9.2 Reliability

| Requirement | Description |
|---|---|
| Stateless frontend | Application state must be recoverable after page reload via `localStorage` |
| Data persistence | `localStorage` session must survive browser refresh |
| Backend recovery | JSON Server must recover from restart without data loss |
| No silent errors | All API failures must surface a user-facing error message |

### 9.3 Usability

| Requirement | Description |
|---|---|
| Discoverability | All core workflows must be completable without reading system documentation |
| Progress visibility | The Stepper component must always indicate the user's position in multi-step flows |
| Feature clarity | Role-restricted features must be visually indicated via `RestrictedFeature`, never silently hidden |
| Accessibility | All 8 color themes must maintain WCAG AA contrast ratios |

### 9.4 Maintainability

| Requirement | Description |
|---|---|
| API centralization | All API calls must be made through `src/services/api.js` |
| RBAC isolation | All authorization logic must reside in `src/utils/auth.js` |
| Auth centralization | Authentication state must be managed only via `AuthContext` |
| No direct DOM manipulation | No `document.querySelector` or `document.getElementById` outside React lifecycle |

### 9.5 Scalability

| Requirement | Description |
|---|---|
| Backend replaceability | Component architecture must support replacement of JSON Server with a production REST API or GraphQL backend without UI changes |
| Feature extensibility | The feature flag system must support adding features beyond the current 13 without breaking existing configurations |
| Multi-tenancy | The data model must support adding new agency or corporate tenants without schema changes |

---

## 10. UI/UX Requirements

### 10.1 Color Themes

The system provides 8 pre-configured color themes selectable by the user:

| # | Theme Name | Key | Primary Hex |
|---|---|---|---|
| 1 | Oxford Green (Default) | `teal` | `#2d4a3e` |
| 2 | USBA Green | `forest` | `#047857` |
| 3 | Royal Navy | `ocean` | `#0c4a6e` |
| 4 | Sky High | `sky` | `#0369a1` |
| 5 | Monochrome | `mono` | `#111827` |
| 6 | Sunrise | `sunrise` | `#ea580c` |
| 7 | Burgundy | `midnight` | `#5c1b1b` |
| 8 | White and Purple | `amethyst` | `#ffffff` |

All themes are defined as CSS custom properties in `src/index.css` and applied via Tailwind CSS utility classes.

### 10.2 Layout and Structure

| Element | Description |
|---|---|
| **Header** | Fixed top navigation bar (`Header.jsx`) — contains role badge, theme selector, user menu |
| **Sidebar** | Left-aligned navigation sidebar — items filtered by role and feature access |
| **Content Area** | Card-based layout with elevation shadows |
| **Grid System** | Tailwind responsive grid: `sm` / `md` / `lg` / `xl` breakpoints |
| **Transitions** | Smooth CSS transitions on all interactive elements |

### 10.3 Navigation

- Sidebar navigation items are filtered based on the user's role and active feature flags
- The currently active route is highlighted in the sidebar
- Multi-step booking flows display a persistent `Stepper` progress indicator
- Back navigation is available at each step of multi-step flows

### 10.4 Shared UI Components

| Component | File | Purpose |
|---|---|---|
| `Header` | `components/Header.jsx` | Global navigation, user menu, theme selector |
| `Stepper` | `components/Stepper.jsx` | Step progress indicator for booking flows |
| `SearchForm` | `components/SearchForm.jsx` | Reusable flight search form |
| `TravelerSelector` | `components/TravelerSelector.jsx` | Passenger type and count selector |
| `AvailabilityOptions` | `components/AvailabilityOptions.jsx` | Flight availability display |
| `SeatMap` | `SeatMap.jsx` | Visual seat map and selection |
| `QueueWidget` | `components/QueueWidget.jsx` | Floating background task/notification widget |
| `Help` | `components/Help.jsx` | Contextual help modal |
| `IssueModal` | `components/IssueModal.jsx` | Ticket issuance and refund operations |
| `BookingHistoryModal` | `components/BookingHistoryModal.jsx` | PNR audit trail viewer |
| `RestrictedFeature` | `components/RestrictedFeature.jsx` | Placeholder for disabled features |

---

## 11. Integration Requirements

### 11.1 Current Integration — Mock Backend

| Element | Detail |
|---|---|
| Backend | JSON Server 0.17.4 at `http://localhost:3000` |
| Proxy | Vite dev server proxies all `/api/*` requests to `http://localhost:3000`, stripping the `/api` prefix |
| Data | Static `db.json` file acts as the full database |
| Persistence | JSON Server writes changes back to `db.json` on every mutation |

Vite proxy configuration in `vite.config.js`:
```javascript
proxy: {
  '/api': {
    target: 'http://localhost:3000',
    rewrite: (path) => path.replace(/^\/api/, '')
  }
}
```

### 11.2 Future Integration Requirements

| System | Integration Type | Purpose |
|---|---|---|
| **GDS** (Amadeus / Sabre / Travelport) | REST / NDC API | Live flight inventory and real-time pricing |
| **Payment Gateway** | REST API | Card payments, BKash, Nagad integration |
| **Email Service** | SMTP / Transactional API | Booking confirmations, ticket delivery |
| **SMS Gateway** | REST API | OTP, booking alerts, reminders |
| **Document / File Storage** | S3 / Object Storage | Agency KYC document uploads |
| **Identity Provider** | OAuth2 / SAML | SSO for enterprise corporate clients |
| **Reporting Engine** | REST / Embedded | Advanced reporting and data export |

---

## 12. Technical Architecture

### 12.1 Technology Stack

| Layer | Technology | Version |
|---|---|---|
| UI Framework | React | 18.2.0 |
| Routing | React Router | 7.13.0 |
| CSS Framework | Tailwind CSS | 3.4.0 |
| CSS Processing | PostCSS + Autoprefixer | 8.4.32 |
| Icons | Lucide React | 0.309.0 |
| Charts | Recharts | 3.8.1 |
| Markdown | react-markdown | 10.1.0 |
| Markdown Plugins | remark-gfm + rehype-slug | 4.0.1 / 6.0.0 |
| Build Tool | Vite | 5.0.8 |
| React Vite Plugin | @vitejs/plugin-react | 4.2.1 |
| Linting | ESLint | 8.55.0 |
| Mock Backend | JSON Server | 0.17.4 |
| State Management | React Context API + localStorage | — |

### 12.2 Context Providers

| Context | File | Wraps | Purpose |
|---|---|---|---|
| `AuthContext` | `src/utils/AuthContext.jsx` | Entire app | Provides current authenticated user state |
| `TopUpContext` | `src/contexts/TopUpContext.jsx` | Top-up-related pages | Provides top-up request state |

### 12.3 NPM Scripts

| Script | Command | Purpose |
|---|---|---|
| `dev` | `vite` | Start Vite development server on port 5173 |
| `build` | `vite build` | Create optimized production build in `dist/` |
| `preview` | `vite preview` | Serve the production build locally for testing |
| `server` | `json-server db.json --port 3000` | Start mock REST backend |
| `start` | `start.bat` | Launch both dev server and JSON Server (Windows) |
| `lint` | `eslint . --ext js,jsx` | Run ESLint code quality check |

### 12.4 Build Configuration

| File | Purpose |
|---|---|
| `vite.config.js` | Vite build settings, dev server proxy configuration |
| `tailwind.config.js` | Tailwind CSS content paths and theme extensions |
| `postcss.config.js` | PostCSS plugin chain (Tailwind CSS + Autoprefixer) |
| `package.json` | Project metadata, dependency versions, NPM scripts |

### 12.5 Build Output

| Item | Description |
|---|---|
| Location | `dist/` |
| Entry | `dist/index.html` |
| Assets | Minified and tree-shaken JS bundles, optimized CSS |
| Filenames | Content-hashed for browser cache busting |
| Static Docs | `dist/docs/` — SRS Markdown and PDF |

---

## 13. API Specification

### 13.1 Base URLs

| Environment | Base URL |
|---|---|
| Direct to JSON Server | `http://localhost:3000` |
| Via Vite Dev Proxy | `/api` → `http://localhost:3000` |

All resources support JSON request and response bodies. JSON Server supports filtering with `?field=value`, full-text search with `?q=term`, and pagination with `?_page=1&_limit=10`.

---

### 13.2 Users Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/users` | List all users |
| `GET` | `/users/{id}` | Get user by database ID |
| `GET` | `/users?username={u}` | Filter users by username |
| `POST` | `/users` | Create a new user |
| `PUT` | `/users/{id}` | Replace user record |
| `PATCH` | `/users/{id}` | Partially update user record |
| `DELETE` | `/users/{id}` | Delete user |

---

### 13.3 Agencies Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/agencies` | List all agencies |
| `GET` | `/agencies/{id}` | Get agency by ID |
| `GET` | `/agencies?username={u}` | Filter by agency username |
| `GET` | `/agencies?agentUsername={u}` | Filter by agent username |
| `POST` | `/agencies` | Create a new agency |
| `PUT` | `/agencies/{id}` | Replace agency record |
| `PATCH` | `/agencies/{id}` | Partially update agency |
| `DELETE` | `/agencies/{id}` | Delete agency |

---

### 13.4 Corporates Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/corporates` | List all corporates |
| `GET` | `/corporates/{id}` | Get corporate by ID |
| `GET` | `/corporates?username={u}` | Filter by username |
| `POST` | `/corporates` | Create a new corporate |
| `PUT` | `/corporates/{id}` | Replace corporate record |
| `PATCH` | `/corporates/{id}` | Partially update corporate |
| `DELETE` | `/corporates/{id}` | Delete corporate |

---

### 13.5 PNRs Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/pnrs` | List all PNRs |
| `GET` | `/pnrs/{id}` | Get PNR by database ID |
| `GET` | `/pnrs?pnr={code}` | Search by PNR code |
| `GET` | `/pnrs?agencyId={id}` | Filter PNRs by agency |
| `GET` | `/pnrs?corporateId={id}` | Filter PNRs by corporate |
| `GET` | `/pnrs?q={term}` | Full-text search across PNR fields |
| `POST` | `/pnrs` | Create a new PNR |
| `PUT` | `/pnrs/{id}` | Replace PNR record |
| `PATCH` | `/pnrs/{id}` | Partially update PNR |
| `DELETE` | `/pnrs/{id}` | Delete PNR |

---

### 13.6 Customers Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/customers` | List all customers |
| `GET` | `/customers/{id}` | Get customer by ID |
| `GET` | `/customers?agencyId={id}` | Filter by agency |
| `GET` | `/customers?corporateId={id}` | Filter by corporate |
| `GET` | `/customers?q={term}` | Full-text search |
| `POST` | `/customers` | Create a new customer |
| `PUT` | `/customers/{id}` | Replace customer record |
| `PATCH` | `/customers/{id}` | Partially update customer |
| `DELETE` | `/customers/{id}` | Delete customer |

---

### 13.7 Clients Endpoints (Legacy)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/clients` | List all legacy clients |
| `GET` | `/clients?q={term}` | Full-text search across client records |

---

### 13.8 Cashbox Endpoints

**Cashboxes:**

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/cashboxes` | List all cashboxes |
| `GET` | `/cashboxes/{id}` | Get cashbox by ID |
| `POST` | `/cashboxes` | Create a cashbox |
| `PUT` | `/cashboxes/{id}` | Update cashbox |

**Cashbox Transactions:**

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/cashboxTransactions` | List all transactions |
| `GET` | `/cashboxTransactions?cashboxId={id}` | Filter by cashbox |
| `GET` | `/cashboxTransactions?pnrId={id}` | Filter by PNR |
| `POST` | `/cashboxTransactions` | Record a transaction |

---

### 13.9 Messages Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/messages` | List all messages |
| `GET` | `/messages?customerId={id}` | Filter by customer |
| `POST` | `/messages` | Create a new message |

---

## 14. Security Requirements

### 14.1 Current State

The following are known security limitations in the current MVP that must be addressed before production deployment:

| Issue | Risk Level | Notes |
|---|---|---|
| Plaintext passwords in `db.json` | Critical | Passwords stored and compared as cleartext |
| Session in `localStorage` | High | Susceptible to XSS token theft |
| No token expiry | High | Sessions do not expire |
| Frontend-only authorization | High | API endpoints are unprotected; any client can call them directly |
| No rate limiting | Medium | Brute-force attacks possible on login |
| No CORS configuration | Medium | Same-origin dev setup only |
| No input validation | Medium | Minimal sanitization on form fields |

### 14.2 Production Security Checklist

| # | Requirement | Priority |
|---|---|---|
| 1 | Bcrypt password hashing with minimum cost factor 12 | Critical |
| 2 | JWT access tokens with 15-minute expiry | Critical |
| 3 | Refresh token rotation stored in HttpOnly secure cookies | Critical |
| 4 | Server-side permission enforcement on all API endpoints | Critical |
| 5 | HTTPS / TLS for all traffic | Critical |
| 6 | CORS: restrict to trusted origins only | High |
| 7 | Content Security Policy (CSP) response headers | High |
| 8 | Rate limiting on login endpoint (e.g., 5 attempts per 15 minutes) | High |
| 9 | Rate limiting on all API endpoints | High |
| 10 | Comprehensive server-side input validation and sanitization | High |
| 11 | HSTS header (HTTP Strict Transport Security) | Medium |
| 12 | Audit logging for all admin and financial actions | Medium |
| 13 | TOTP-based two-factor authentication | Medium |
| 14 | API request signing or HMAC for sensitive operations | Medium |
| 15 | Regular dependency vulnerability scanning (npm audit) | Low |

---

## 15. Deployment and Infrastructure

### 15.1 Development Environment

```
Browser
  └── Vite Dev Server (port 5173)
        ├── Serves React SPA
        └── /api/* proxy
              └── JSON Server (port 3000)
                    └── db.json (flat-file database)
```

### 15.2 Production Environment (Recommended)

```
Browser
  └── CDN / Nginx (HTTPS)
        ├── Serves dist/ (React SPA — static files)
        └── API requests
              └── Backend API Server (Node.js / Django / etc.)
                    ├── PostgreSQL / MongoDB
                    ├── File Storage (AWS S3 / equivalent)
                    ├── Email Service (SendGrid / SES)
                    ├── SMS Gateway
                    └── GDS Connector (Amadeus / Sabre)
```

### 15.3 Windows Startup Script

`start.bat` launches both servers simultaneously on Windows:

```bat
start npm run dev
start npm run server
```

### 15.4 Production Build Steps

```bash
# Install dependencies
npm install

# Build the optimized production bundle
npm run build

# Preview the production build locally (optional)
npm run preview
```

Build artifacts are placed in `dist/`. Deploy the contents of `dist/` to any static web host, CDN, or Nginx server.

---

## 16. Demo and Test Accounts

### System Users (Pre-loaded in db.json)

| Username | Password | Role | Features |
|---|---|---|---|
| `admin` | `admin123` | ADMIN | All 13 enabled |
| `sales1` | `sales123` | SALES | All 13 enabled |
| `agency1` | `agency123` | AGENCY | 6 of 13 enabled |
| `corporate1` | `corp123` | CORPORATE | 5 of 13 enabled |

### Pre-loaded Agencies

| Agency Name | ID | Status |
|---|---|---|
| SkyLink Airlines | `AGT-7842` | ACTIVE |
| Express Tours BD | `agency_002` | ACTIVE |
| Triplover | `agency_1772095051728` | ACTIVE |
| Niaz Travels | `agency_1772346311631` | ACTIVE |

### Sample Booking Data

| Type | Detail |
|---|---|
| Total PNRs | 20+ sample records |
| Statuses covered | BOOKED, CONFIRMED, TICKETED, CANCELLED, PARTIALLY_REFUNDED |
| Routes | DAC-DXB, DAC-DXB-LHR, DAC-CXB, and others |
| Passengers | Adults, Children, and Infants represented |
| Ancillaries | Baggage, Meals, Seat, Lounge records |
| Refund examples | Partial and full refunds demonstrated |
| Booking histories | Complete audit trails per PNR |

---

## 17. Constraints and Assumptions

### 17.1 Constraints

| # | Constraint |
|---|---|
| 1 | JSON Server is a development mock — it is not suitable for production use |
| 2 | No real flight inventory; all flights are hardcoded mock data |
| 3 | No external system integrations exist in the current version |
| 4 | The Windows startup script (`start.bat`) is platform-specific |
| 5 | Passwords are stored and compared as plaintext in the current database |
| 6 | Authorization enforcement is frontend-only; the mock API has no access controls |
| 7 | The application requires both servers (port 5173 and port 3000) to be running simultaneously in development |

### 17.2 Assumptions

| # | Assumption |
|---|---|
| 1 | All users are pre-provisioned by an administrator — there is no self-registration workflow |
| 2 | The default operating currency is BDT (Bangladeshi Taka) |
| 3 | Flights primarily originate from Bangladeshi airports (DAC, CXB, CGP, etc.) |
| 4 | Each agency and each corporate has a unique system ID used for data isolation |
| 5 | Agency agents inherit the feature flag configuration of their parent agency |
| 6 | The ancillary default prices (Baggage: 2,000 BDT, Seat: 800 BDT, Meals: 600 BDT, Lounge: 2,500 BDT) are acceptable starting values |
| 7 | Zone assignments for top-up management are: Dhaka, Chittagong, Sylhet, and others |

---

## 18. Risks and Mitigation

| # | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R-01 | Frontend-only auth bypassed via direct API call | High | High | Implement server-side permission checks before production launch |
| R-02 | Plaintext passwords exposed in database breach | High | Critical | Replace with bcrypt hashing and secure credential storage |
| R-03 | Session token stolen via XSS | Medium | High | Move tokens from `localStorage` to `HttpOnly` cookies |
| R-04 | Data leakage between tenants | Medium | High | Add server-side `agencyId`/`corporateId` filtering on all queries |
| R-05 | JSON Server `db.json` data loss on crash | Medium | Medium | Use a real database with transactions and backups in production |
| R-06 | No flight inventory leads to stale mock data | High | Medium | Integrate GDS API before production launch |
| R-07 | No email delivery for booking confirmations | High | Medium | Integrate transactional email service |
| R-08 | Payment reconciliation errors with no gateway | High | Medium | Integrate real payment gateway and reconciliation logic |

---

## 19. Glossary

| Term | Definition |
|---|---|
| **API** | Application Programming Interface |
| **BRAC** | BRAC Bank — one of the supported payment methods |
| **BDT** | Bangladeshi Taka — the default operating currency |
| **Booking ID** | The reference assigned to a shopping cart as soon as it holds at least one item — a placeholder/hold reference spanning everything currently pending payment in that cart, potentially across several PNRs. Becomes the Order ID for that same identifier once payment is completed (see **Order ID**) |
| **Cart** | The shopping-cart-driven collection of pending sales/servicing actions — new fares, ancillaries, SSRs, refunds, added flights, and flight changes — that an agent assembles before checkout; a single cart may span more than one PNR (see Section 7.16) |
| **CDN** | Content Delivery Network |
| **CRM** | Customer Relationship Management |
| **CRUD** | Create, Read, Update, Delete |
| **CSP** | Content Security Policy |
| **DAC** | Dhaka Hazrat Shahjalal International Airport (IATA code) |
| **CXB** | Cox's Bazar Airport (IATA code) |
| **DXB** | Dubai International Airport (IATA code) |
| **LHR** | London Heathrow Airport (IATA code) |
| **EMD** | Electronic Miscellaneous Document — generated for ancillary service payments |
| **FFP** | Frequent Flyer Program number |
| **FOP** | Form of Payment |
| **GDS** | Global Distribution System — e.g., Amadeus, Sabre, Travelport |
| **HSTS** | HTTP Strict Transport Security |
| **IATA** | International Air Transport Association |
| **JWT** | JSON Web Token |
| **KYC** | Know Your Customer — identity verification and document collection |
| **MVP** | Minimum Viable Product |
| **NDC** | New Distribution Capability — IATA standard for airline content distribution |
| **Order ID** | The confirmed transaction reference shown once a cart's combined payment is completed — the same underlying identifier as the cart's Booking ID, presented under a different label once payment succeeds (see **Booking ID**) |
| **OTP** | One-Time Password |
| **PNR** | Passenger Name Record — the core booking record |
| **PSP** | Payment Service Provider |
| **PWA** | Progressive Web Application |
| **RBAC** | Role-Based Access Control |
| **RBD** | Revenue Basis Designation — booking class code (e.g., Y, C, F) |
| **SPA** | Single Page Application |
| **SRS** | System Requirements Specification |
| **SSR** | Special Service Request — e.g., WCHR (wheelchair), BLND (blind passenger) |
| **SSO** | Single Sign-On |
| **TLS** | Transport Layer Security |
| **TOTP** | Time-Based One-Time Password (2FA standard) |
| **WCAG** | Web Content Accessibility Guidelines |
| **XSS** | Cross-Site Scripting |

---

## 20. Appendix

### 20.1 File Inventory — Complete

#### Root Level Files

| File | Purpose |
|---|---|
| `package.json` | NPM project metadata, dependency versions, scripts |
| `vite.config.js` | Vite development server and build configuration |
| `tailwind.config.js` | Tailwind CSS content paths and customizations |
| `postcss.config.js` | PostCSS plugin configuration |
| `db.json` | JSON Server database (~8,500 lines, 79 KB) |
| `db.json.bak_2026-02-23` | Database snapshot backup from Feb 23, 2026 |
| `start.bat` | Windows script to start both Vite and JSON Server |
| `BRD.md` | This document |

#### src/ Root Pages

| File | Role | Description |
|---|---|---|
| `main.jsx` | Entry | React DOM root, wraps app in context providers |
| `App.jsx` | Routing | Root component defining all application routes |
| `index.css` | Styling | Global styles, CSS custom properties for all 8 themes |
| `Login.jsx` | Auth | Login form and credential validation |
| `Dashboard.jsx` | ADMIN/SALES | Sales KPI dashboard |
| `AdminDashboard.jsx` | ADMIN | Admin management panel |
| `BookingManagement.jsx` | All | PNR detail, ticketing, ancillaries, refunds |
| `SearchPage.jsx` | ADMIN/SALES | Global PNR and booking search |
| `CashboxManagement.jsx` | ADMIN/SALES | Cashbox operations interface |
| `PnrWithoutTicket.jsx` | All | Create an unticketed PNR |
| `QuickSaleTerminal.jsx` | ADMIN/SALES | CLI-style booking terminal |
| `Documentation.jsx` | All | Markdown documentation viewer |
| `SupportPage.jsx` | All | Help and support page |
| `SeatMap.jsx` | All | Seat map visualization |

#### One-Way Booking Flow

| File | Step |
|---|---|
| `OneWayFlightSearch.jsx` | Step 1 — Search form |
| `OneWayFlightSelection.jsx` | Step 2 — Flight picker |
| `OneWayCustomerDetails.jsx` | Step 3 — Customer details form |
| `OneWayPassengerDetails.jsx` | Step 4 — Passenger details forms |

#### Round-Trip Booking Flow

| File | Step |
|---|---|
| `RoundTripFlightSelection.jsx` | Step 2 — Outbound + return flight picker |
| `RoundTripCustomerDetails.jsx` | Step 3 — Customer details form |
| `RoundTripPassengerDetails.jsx` | Step 4 — Passenger details forms |
| `RoundTripBookingManagement.jsx` | Step 5 — Round-trip PNR management |

#### Multi-City Booking Flow

| File | Step |
|---|---|
| `MultiCityFlightSelection.jsx` | Step 2 — Segment-by-segment flight picker |
| `MultiCityCustomerDetails.jsx` | Step 3 — Customer details form |
| `MultiCityPassengerDetails.jsx` | Step 4 — Passenger details forms |
| `MultiCityBookingManagement.jsx` | Step 5 — Multi-city PNR management |

#### src/components/

| File | Description |
|---|---|
| `Header.jsx` | Global navigation header with sidebar and user menu |
| `Help.jsx` | Contextual help slide-in modal |
| `SearchForm.jsx` | Reusable flight search form widget |
| `Stepper.jsx` | Horizontal multi-step progress indicator |
| `TravelerSelector.jsx` | Adult / Child / Infant count selector |
| `AvailabilityOptions.jsx` | Flight availability results display |
| `QueueWidget.jsx` | Floating task/notification widget |
| `BookingHistoryModal.jsx` | PNR audit trail modal |
| `IssueModal.jsx` | Ticket issuance and refund modal |
| `RestrictedFeature.jsx` | Placeholder for role-gated features |

#### src/agency/

| File | Description |
|---|---|
| `AgencyPortal.jsx` | Agency user dashboard |
| `AgentProfile.jsx` | Agent profile management |
| `AgentSetupWizard.jsx` | 4-step agency onboarding wizard |
| `AgentTopUp.jsx` | Top-up request submission |
| `AgencyOneWayFlightSelection.jsx` | Agency one-way flight picker |
| `AgencyRoundTripFlightSelection.jsx` | Agency round-trip flight picker |
| `AgencyMultiCityFlightSelection.jsx` | Agency multi-city flight picker |

#### src/agencyBO/

| File | Description |
|---|---|
| `AgencyDashboard.jsx` | Agency back-office overview dashboard |
| `AgenciesList.jsx` | All agencies list with search |
| `CreateAgency.jsx` | New agency creation form |
| `CommissionConfig.jsx` | Per-agency commission rate configuration |
| `TopUpRequests.jsx` | Top-up approval queue |
| `TopUpLogTable.jsx` | Top-up transaction history table |
| `AgencyDocumentManagement.jsx` | Documents for a single agency |
| `AllAgenciesDocumentManagement.jsx` | Global document view across all agencies |

#### src/customer/

| File | Description |
|---|---|
| `CustomerProfiles.jsx` | Customer list and search page |
| `AddCustomerModal.jsx` | Add or edit customer modal |
| `CRMTracking.jsx` | CRM communication event log |
| `BookingHistoryModal.jsx` | Per-customer booking history |
| `BlacklistModal.jsx` | Customer blacklist management |
| `MessageContentModal.jsx` | Full communication message viewer |

#### src/cashbox/

| File | Description |
|---|---|
| `CashboxClosing.jsx` | Daily cashbox closing workflow |
| `ClosingTabContent.jsx` | Per-payment-method closing tab content |
| `PaymentStatement.jsx` | Payment statement report viewer |

#### src/contexts/

| File | Description |
|---|---|
| `TopUpContext.jsx` | React Context provider for top-up state |

#### src/utils/

| File | Description |
|---|---|
| `AuthContext.jsx` | React Context provider for authentication state |
| `auth.js` | RBAC helper functions: hasPermission, hasFeatureAccess, filterPnrsByAccess, etc. |
| `BookingHistoryTracker.js` | Utilities for building and appending booking history entries |

#### src/services/

| File | Description |
|---|---|
| `api.js` | All API client functions for every backend resource |

#### src/docs/customer-profile/

| File | Description |
|---|---|
| `CreateCustomerGuide.jsx` | Embedded guide for creating a customer |
| `BlacklistCustomerGuide.jsx` | Embedded guide for blacklisting a customer |
| `BookingHistoryGuide.jsx` | Embedded guide for viewing booking history |

#### public/

| File | Description |
|---|---|
| `docs/SRS-SAL.md` | System Requirements Specification in Markdown |
| `srs-sal.pdf` | System Requirements Specification as PDF |

---

### 20.2 Sample PNR Codes in Database

The `db.json` file contains 20+ pre-loaded PNR records covering all status types:

| Status | Example PNRs |
|---|---|
| TICKETED | Multiple with complete e-ticket and coupon records |
| CONFIRMED | Multiple with booking history |
| BOOKED | Multiple new bookings |
| PARTIALLY_REFUNDED | Examples with mixed coupon statuses |
| CANCELLED | Fully cancelled records |

---

### 20.3 Sample Agencies in Database

| Agency | ID | IATA Code | Status |
|---|---|---|---|
| SkyLink Airlines | `AGT-7842` | — | ACTIVE |
| Express Tours BD | `agency_002` | — | ACTIVE |
| Triplover | `agency_1772095051728` | — | ACTIVE |
| Niaz Travels | `agency_1772346311631` | — | ACTIVE |

---

*End of Document*

---

**Document Control**

| Field | Value |
|---|---|
| Document ID | PSS-BRD-001 |
| Version | 1.0 |
| Date | June 30, 2026 |
| Total Sections | 20 |
| Total Pages (estimated) | 60+ |
| Status | Final Draft |
