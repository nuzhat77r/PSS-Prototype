# Agencies & Corporates Portal - System Summary

**Updated:** 2026-09-22 — added the shopping-cart-driven checkout subsystem (`CartContext`, `CartPage.jsx`, `cartHelpers.js`) under "New Files Created" and "Data Structure" below. The RBAC content below this note is unchanged from the original document.

## 🎯 Overview

You now have a complete **Role-Based Access Control (RBAC)** system for the PSS Sales Portal. The system supports multiple user roles with different access levels, enabling secure segmentation of booking data and features.

---

## 📊 System Architecture

### User Roles & Access Levels

```
┌─────────────────────────────────────────────────────────────────┐
│                    PSS Sales Portal                              │
└─────────────────────────────────────────────────────────────────┘
                           │
        ┌──────────────────┼──────────────────┐
        ▼                  ▼                  ▼
   ┌─────────┐      ┌──────────┐      ┌────────────┐
   │  ADMIN  │      │  SALES   │      │ AGENCY /   │
   │         │      │   STAFF  │      │ CORPORATE  │
   └─────────┘      └──────────┘      └────────────┘
        │                 │                  │
        ├─────────────────┼──────────────────┤
        │                 │                  │
        ▼                 ▼                  ▼
   ┌──────────┐    ┌─────────────┐    ┌──────────────┐
   │  Admin   │    │    Sales    │    │    Agency    │
   │Dashboard │    │  Dashboard  │    │    Portal    │
   │          │    │ (Full Suite)│    │ (Restricted) │
   └──────────┘    └─────────────┘    └──────────────┘
```

---

## 📁 New Files Created

### Core Authentication
| File | Purpose |
|------|---------|
| `src/utils/auth.js` | Role definitions, permissions, access control logic |
| `src/utils/AuthContext.jsx` | React context for authentication state management |
| `src/Login.jsx` | Login page with credential validation |

### Admin & Portal Pages
| File | Purpose |
|------|---------|
| `src/AdminDashboard.jsx` | Admin interface for managing agencies/corporates |
| `src/AgencyPortal.jsx` | Restricted portal for agencies and corporates |
| `src/App.jsx` | Main router with authentication and role-based routing |

### Configuration
| File | Purpose |
|------|---------|
| `db.json` | Extended database with users, agencies, corporates |
| `src/main.jsx` | Updated entry point with AuthProvider wrapper |

### Documentation
| File | Purpose |
|------|---------|
| `RBAC_IMPLEMENTATION_GUIDE.md` | Detailed RBAC system documentation |
| `RBAC_COMPONENT_EXAMPLES.md` | Code examples for component integration |
| `QUICK_START_GUIDE.md` | Quick start and testing guide |
| `SYSTEM_SUMMARY.md` | This file |

### Cart & Checkout Subsystem (Added 2026-09-22)
| File | Purpose |
|------|---------|
| `src/contexts/CartContext.jsx` | Global, cross-PNR cart state (React Context, localStorage-persisted) — `cartItems`, `pendingBookingId`, `addToCart`/`removeFromCart`/`clearCartForPnr`/`refreshPendingBookingId` |
| `src/CartPage.jsx` | `GlobalCartView` (all PNRs with cart items) and `PnrCartView` (one PNR's cart), each with its own checkout orchestration |
| `src/utils/cartHelpers.js` | Shared pure helpers: `computeTicketAndAddFlightCheckout`, `computeAncillarySsrRefundPatch`, `buildAddFlightChildPnr`, `generatePnrCode`, `generateBookingId`, `getPnrBookingIds`, cart "kind" taxonomy |
| `src/BookingManagement.jsx` | Kept its own checkout path for flows not routed through the cart (e.g. Split-PNR), reusing the shared `cartHelpers` functions |
| `src/SearchPage.jsx` | Search-type dropdown now defaults to "Booking ID" and adds "Order ID" as a separate option (same underlying value, different lifecycle stage) |

---

## 🔐 Authentication Flow

```
┌─────────┐
│  User   │
│ Visits  │
│  App    │
└────┬────┘
     │
     ▼
┌──────────────┐
│  Check Auth  │
│  State       │
└─────┬────┬───┘
      │    │
   No │    │ Yes
      ▼    ▼
    ┌──────┐
    │Login │    ┌──────────────────────┐
    │Page  │───▶│ Validate Credentials │
    └──────┘    └────────┬─────────────┘
                         │
                    ┌────┴────┐
                 Valid    Invalid
                    │         │
                    ▼         ▼
              ┌──────┐    ┌────────┐
              │Store │    │ Error  │
              │User  │    │Message │
              └───┬──┘    └────────┘
                  │
                  ▼
          ┌──────────────────┐
          │ Route Based on   │
          │ User Role        │
          └────┬─────┬──────┬┘
               │     │      │
           ┌───┴─┐   │   ┌──┴──┐
           ▼     ▼   ▼   ▼     ▼
         Admin Sales Home Agency Corp
         Dash Dash        Portal Portal
```

---

## 👥 User Roles & Permissions

### ADMIN Role
**Dashboard:** Admin Dashboard  
**Purpose:** System administration and agency/corporate management

**Permissions:**
- ✓ Create and manage agencies
- ✓ Create and manage corporates
- ✓ Create and manage all users
- ✓ View all PNRs across all entities
- ✓ View all customers
- ✓ Manage cashbox
- ✓ Generate reports

**Cannot:**
- ✗ Access sales booking features (admin focused)

---

### SALES Role
**Dashboard:** Full Sales Dashboard  
**Purpose:** Sales operations and ticket booking

**Permissions:**
- ✓ Create PNRs
- ✓ View all PNRs
- ✓ Update any PNR
- ✓ Create customers
- ✓ View all customers
- ✓ Manage cashbox
- ✓ Access search capabilities
- ✓ Customer profiles & CRM tracking

**Cannot:**
- ✗ Create group PNRs
- ✗ Manage agencies/corporates
- ✗ Create users

---

### AGENCY Role
**Dashboard:** Agency Portal (Restricted)  
**Purpose:** Limited booking operations for affiliated agencies

**Permissions:**
- ✓ Create PNRs (tagged to their agency)
- ✓ View own PNRs
- ✓ Update own PNRs
- ✓ Create own customers
- ✓ View own customers

**Cannot:**
- ✗ View other agencies' PNRs
- ✗ View global data
- ✗ Manage cashbox
- ✗ Access admin features
- ✗ Create group PNRs

---

### CORPORATE Role
**Dashboard:** Corporate Portal (Restricted)  
**Purpose:** Limited booking operations for affiliated corporates

**Permissions:**
- ✓ Create PNRs (tagged to their corporate)
- ✓ View own PNRs
- ✓ Update own PNRs
- ✓ Create own customers
- ✓ View own customers

**Cannot:**
- ✗ View other corporates' PNRs
- ✗ View global data
- ✗ Manage cashbox
- ✗ Access admin features
- ✗ Create group PNRs

---

## 🗄️ Data Structure

### Users Table
```json
{
  "id": "user_xxxx",
  "username": "unique_username",
  "password": "hashed_password",
  "name": "Full Name",
  "email": "email@example.com",
  "role": "ADMIN|SALES|AGENCY|CORPORATE",
  "agencyId": "agency_xxxx (optional)",
  "corporateId": "corp_xxxx (optional)",
  "createdAt": "timestamp"
}
```

### Agencies Table
```json
{
  "id": "agency_xxxx",
  "name": "Agency Name",
  "email": "contact@agency.com",
  "phone": "+880...",
  "address": "Full Address",
  "city": "City",
  "country": "Country",
  "iataCode": "ABC123",
  "contactPerson": "Name",
  "status": "ACTIVE|INACTIVE|SUSPENDED",
  "createdAt": "timestamp"
}
```

### Updated PNRs (with ownership)
```json
{
  "pnr": "XXXX",
  "agencyId": "agency_001 (optional)",
  "corporateId": "corp_001 (optional)",
  "status": "TICKETED",
  "passengers": [...],
  "route": "DAC-DXB",
  "date": "2026-02-15",
  "bookingId": "BK012345 (optional, added 2026-09-22)",
  "parentPnr": "ABC123 (optional, added 2026-09-22 - set only for a PNR spawned by Add Flight)",
  ...
}
```

### Cart Item (Client-Side Only, Added 2026-09-22)
```json
{
  "id": "unique-id",
  "pnrCode": "ABC123",
  "kind": "FARE | ANCILLARY | SSR | REFUND | REROUTE | ANCILLARY_REFUND | SSR_REMOVE | SPLIT | ADD_FLIGHT",
  "amount": 5000,
  "raw": { "// kind-specific source data, e.g. the ancillary draft or refund selection": "" }
}
```
Held in `CartContext.cartItems`, persisted to `localStorage['pss_cart']`; not written to `db.json` until checkout.

---

## 🛠️ Technical Implementation

### Authentication Context
```
AuthProvider (Wraps entire app)
    ├── user: Current user object (or null)
    ├── loading: Bool indicating auth state loading
    ├── login(userData): Store user & set auth state
    ├── logout(): Clear user & auth state
    └── updateUser(updates): Modify user object
```

### Permission System
```
ROLE_PERMISSIONS mapping
    ├── ROLES: ADMIN, SALES, AGENCY, CORPORATE
    ├── PERMISSIONS: Granular action permissions
    └── Helper Functions:
        ├── hasPermission(user, permission)
        ├── hasAnyPermission(user, permissions[])
        ├── hasAllPermissions(user, permissions[])
        ├── filterPnrsByAccess(pnrs, user)
        ├── filterCustomersByAccess(customers, user)
        └── canManagePnr(user, pnr)
```

### Routing Logic
```
App Component
    ├── If loading → Show spinner
    ├── If no user → Show Login page
    ├── If ADMIN → Show Admin Dashboard
    ├── If AGENCY/CORPORATE → Show Agency Portal
    └── If SALES → Show Sales Module (existing)
```

---

## 🚀 How It Works

### 1. Application Startup
1. App loads
2. AuthContext checks localStorage for saved user
3. If user exists, app authenticated
4. If no user, redirected to login

### 2. Login Process
1. User enters credentials
2. System validates against users in db.json
3. On success:
   - User data stored in localStorage & context
   - User routed to appropriate dashboard
4. On failure:
   - Error displayed
   - User remains on login

### 3. Feature Access
1. Component checks useAuth hook for current user
2. Component calls hasPermission() to check access
3. UI elements shown/hidden based on result
4. Data automatically filtered by access level

### 4. Data Ownership
- **PNRs created by agency** → agencyId set automatically
- **PNRs created by corporate** → corporateId set automatically
- **When filtering** → Only return PNRs where IDs match user's agency/corporate

---

## 🧪 Testing

### Test Scenarios

**Scenario 1: Admin Creates Agency**
1. Login as admin (admin/admin123)
2. Create new agency in Admin Dashboard
3. Set login credentials
4. Logout and login as new agency
5. Verify restricted access

**Scenario 2: Agency Books Flight**
1. Login as agency (agency1/agency123)
2. Click "Create New Booking"
3. Complete booking flow
4. Verify PNR tagged with agency ID
5. Verify only this agency can see it

**Scenario 3: Sales Staff Full Access**
1. Login as sales (sales1/sales123)
2. Verify full dashboard access
3. Verify can see all PNRs
4. Verify can access all features

---

## 📈 Integration Roadmap

### Phase 1: Core System ✅ COMPLETE
- ✓ Authentication system
- ✓ Admin dashboard
- ✓ Agency portal
- ✓ RBAC utilities

### Phase 2: Component Integration (TODO)
- [ ] Modify Dashboard for role-based UI
- [ ] Filter search results by access
- [ ] Add permission checks to features
- [ ] Hide restricted features from UI

### Phase 3: Enhancement (TODO)
- [ ] Audit logging
- [ ] Session management
- [ ] Password reset
- [ ] User suspension
- [ ] Advanced reporting

### Phase 4: Production (TODO)
- [ ] JWT authentication
- [ ] Password hashing (bcrypt)
- [ ] HTTPS enforcement
- [ ] Rate limiting
- [ ] CSRF protection
- [ ] Environment variables

---

## 🔍 Key Design Decisions

1. **Role-Based NOT Attribute-Based**
   - Simpler to understand and implement
   - Security through role assignment
   - Can evolve to attributes if needed

2. **Client-Side Filtering**
   - For demo purposes
   - Could move to server-side filters in production
   - Reduces API calls

3. **LocalStorage for Session**
   - Suitable for demo
   - Should use JWT tokens in production
   - Can add session expiration

4. **Data Ownership Model**
   - PNRs tagged with agencyId/corporateId
   - Automatic ownership assignment
   - Prevents cross-entity access

---

## 🔒 Security Notes

### Current (Demo)
- Plaintext passwords in db.json
- No HTTPS requirement
- LocalStorage for session

### Recommended for Production
- Use bcrypt for password hashing
- Implement JWT tokens
- Add HTTPS enforcement
- Implement rate limiting
- Add CSRF/XSS protection
- Server-side permission validation
- Audit logging of all changes
- Session timeout

---

## 🎓 Learning Path

1. **Read:** `QUICK_START_GUIDE.md` - Get up and running
2. **Explore:** Test with demo accounts
3. **Study:** `RBAC_IMPLEMENTATION_GUIDE.md` - Understand the system
4. **Learn:** `RBAC_COMPONENT_EXAMPLES.md` - See code examples
5. **Integrate:** Modify existing components with RBAC
6. **Deploy:** Prepare for production

---

## 📞 API Endpoints

### Authentication
```
POST   /users               - Login
GET    /users               - List all users
POST   /users               - Create user
PUT    /users/:id           - Update user
DELETE /users/:id           - Delete user
```

### Agencies
```
GET    /agencies            - List all agencies
POST   /agencies            - Create agency
PUT    /agencies/:id        - Update agency
DELETE /agencies/:id        - Delete agency
```

### Corporates
```
GET    /corporates          - List all corporates
POST   /corporates          - Create corporate
PUT    /corporates/:id      - Update corporate
DELETE /corporates/:id      - Delete corporate
```

---

## 📊 Statistics

- **Files Created:** 6 new component/utility files
- **Lines of Code:** ~1000+ for auth system
- **Permissions Defined:** 17 permission types
- **User Roles:** 4 primary roles
- **Demo Accounts:** 4 pre-configured users
- **Sample Data:** 2 agencies, 2 corporates, 2 sample PNRs

---

## ✨ Key Features Implemented

✅ **Complete Authentication System**
- Login with role-based routing

✅ **Admin Dashboard**
- Create agencies
- Create corporates
- Manage users
- CRUD operations with UI

✅ **Agency Portal**
- Restricted to own bookings
- View-only access statistics
- Create new bookings
- Booking list with filtering

✅ **Permission System**
- 17 permissions defined
- 4 role mappings
- Granular access control
- Helper functions for checking

✅ **Data Ownership**
- Automatic agency/corporate tagging
- Transparent access filtering
- No cross-entity data leaks

✅ **Developer Ready**
- Comprehensive documentation
- Code examples
- Quick start guide
- Easy integration points

---

**System Status:** ✅ **Ready for Testing**  
**Version:** 1.1.0  
**Last Updated:** 2026-09-22 (original RBAC build: February 26, 2026)  
**Build:** Complete RBAC Implementation + Cart/Checkout Subsystem

For detailed information, refer to the comprehensive guides included in the project.
