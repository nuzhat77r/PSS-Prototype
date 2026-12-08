# Feature-Based Access Control Guide

## 📋 Overview

The PSS Sales Portal now supports **granular feature-based access control** for Agencies and Corporates. This allows administrators to customize exactly which sales features each agency/corporate can access.

---

## 🎯 Available Features

### 📋 Booking Features
- **CREATE_BOOKING** - Can create new flight bookings
- **VIEW_BOOKINGS** - Can view booking list and details  
- **MANAGE_BOOKINGS** - Can modify and update existing bookings
- **ADD_TICKET** - Can add tickets to existing PNRs
- **CREATE_GROUP_PNR** - Can create group bookings (admin/sales only by default)

### 👥 Customer Features
- **CREATE_CUSTOMER** - Can create new customer records
- **VIEW_CUSTOMERS** - Can view customer list
- **MANAGE_CUSTOMERS** - Can edit customer details

### 📊 Reporting & CRM
- **CRM_TRACKING** - Can access CRM tracking features
- **VIEW_REPORTS** - Can generate and view reports

### 💰 Financial
- **MANAGE_CASHBOX** - Can manage payments and cashbox (admin/sales only by default)

### ⚡ Advanced
- **QUICK_SALE_TERMINAL** - Can access quick sale features (admin/sales only by default)
- **GLOBAL_SEARCH** - Can search across all bookings (admin/sales only by default)

---

## 🔐 Default Feature Access by Role

### ADMIN Role
✅ **Full Access** - All features enabled

### SALES Role  
✅ **Full Access** - All features enabled

### AGENCY / CORPORATE Role
✅ **Enabled by Default:**
- CREATE_BOOKING
- VIEW_BOOKINGS
- MANAGE_BOOKINGS
- CREATE_CUSTOMER
- VIEW_CUSTOMERS
- VIEW_REPORTS

❌ **Disabled by Default:**
- CREATE_GROUP_PNR (group bookings)
- MANAGE_CASHBOX (financial management)
- CRM_TRACKING (customer relationship tracking)
- QUICK_SALE_TERMINAL (terminal access)
- GLOBAL_SEARCH (cross-agency search)

---

## 🛠 How to Configure Feature Access

### Step 1: Login as Admin
- Use admin credentials: `admin` / `admin123`

### Step 2: Navigate to Admin Dashboard
- Click "Admin Dashboard" or navigate to `/admin-dashboard`

### Step 3: Manage Agencies/Corporates
1. Switch between **Agencies** and **Corporates** tabs
2. Click **Create New Agency** or **Create New Corporate**
3. OR click **Edit** (pencil icon) on an existing entry

### Step 4: Select Features
In the creation/edit form, you'll see a **Feature Access section** with checkboxes:

```
🎯 Feature Access
☑ Create Booking        - Can create new flight bookings
☑ View Bookings         - Can view booking list and details
☑ Manage Bookings       - Can modify and update existing bookings
☑ Create Customer       - Can create new customer records
☑ View Customers        - Can view customer list
☑ View Reports          - Can generate and view reports
☐ Create Group PNR      - Can create group bookings (admin/sales only by default)
☐ Manage Cashbox        - Can manage payments and cashbox
☐ CRM Tracking          - Can access CRM tracking features
☐ Quick Sale Terminal   - Can access quick sale features
☐ Global Search         - Can search across all bookings
```

### Step 5: Save Configuration
- Check/uncheck desired features
- Click **Create** or **Update**
- Features are now applied to that agency/corporate

---

## 💡 Feature Breakdown Examples

### Example 1: Basic Agency (Limited Bookings Only)
**Selected Features:**
- ✅ CREATE_BOOKING
- ✅ VIEW_BOOKINGS
- ✅ MANAGE_BOOKINGS
- ❌ Everything else

**Result:** Agency can create and manage their own bookings but cannot:
- Create customers
- Access CRM features
- Manage payments
- Create group bookings

---

### Example 2: Premium Agency (Full Booking + CRM)
**Selected Features:**
- ✅ CREATE_BOOKING
- ✅ VIEW_BOOKINGS
- ✅ MANAGE_BOOKINGS
- ✅ ADD_TICKET
- ✅ CREATE_CUSTOMER
- ✅ VIEW_CUSTOMERS
- ✅ MANAGE_CUSTOMERS
- ✅ CRM_TRACKING
- ✅ VIEW_REPORTS
- ❌ MANAGE_CASHBOX (Financial not allowed)
- ❌ CREATE_GROUP_PNR (Group bookings not allowed)

**Result:** Full sales operations capability with customer management, no financial/financial access

---

### Example 3: Corporate (Employee Travel Only)
**Selected Features:**
- ✅ CREATE_BOOKING
- ✅ VIEW_BOOKINGS
- ✅ MANAGE_BOOKINGS
- ✅ VIEW_CUSTOMERS (view only, no edit)
- ✅ VIEW_REPORTS
- ❌ All others

**Result:** Employees can book travel but cannot create new customer records or access advanced features

---

## 🔄 User Login & Feature Application

### How It Works:
1. User logs in with username/password
2. System validates credentials
3. System loads user's agency/corporate data
4. System loads the agency/corporate's **features array**
5. Features are attached to user object in localStorage
6. Components check `hasFeatureAccess(user, FEATURE.*)` before rendering

### Code Example:
```javascript
import { hasFeatureAccess, FEATURES } from './utils/auth';

function BookingComponent() {
  const { user } = useAuth();
  
  // Check if user has access to create bookings
  if (!hasFeatureAccess(user, FEATURES.CREATE_BOOKING)) {
    return <AccessDenied />;
  }
  
  return <BookingForm />;
}
```

---

## 📊 Visibility Rules

### Data Visibility (Always Enforced)
- **Agencies/Corporates:** Can only see their own bookings and customers
- **Sales Staff:** Can see all bookings and customers
- **Admin:** Can see everything

### Feature Visibility (Based on Feature Access)
- **CREATE_BOOKING hidden:** User cannot start new bookings
- **MANAGE_BOOKINGS hidden:** User cannot edit bookings
- **VIEW_CUSTOMERS hidden:** Customer list not accessible
- **CRM_TRACKING hidden:** CRM panel not available
- **MANAGE_CASHBOX hidden:** Cashbox feature not accessible

---

## 🚀 Common Use Cases

### Use Case 1: Lock Down Agency (Budget Control)
Give access only to:
- CREATE_BOOKING
- VIEW_BOOKINGS
- VIEW_CUSTOMERS

**Effect:** Agency can create and view bookings but cannot modify or customize

---

### Use Case 2: Partner Agency (Full Trust)
Enable all features except:
- MANAGE_CASHBOX (for security)
- CREATE_GROUP_PNR (to prevent bulk imports)

**Effect:** Partner can manage full sales operations independently

---

### Use Case 3: Travel Department (Corporate)
Enable:
- CREATE_BOOKING
- VIEW_BOOKINGS
- MANAGE_BOOKINGS
- VIEW_CUSTOMERS
- VIEW_REPORTS

**Effect:** Corporate travel team can manage all employee bookings

---

## ✅ Testing Feature Access

### Demo Credentials with Different Features:

**Admin (Full Access):**
```
Username: admin
Password: admin123
Features: All enabled
```

**Agency 1 (Standard):**
```
Username: agency1
Password: agency123
Features: CREATE_BOOKING, VIEW_BOOKINGS, MANAGE_BOOKINGS, 
          CREATE_CUSTOMER, VIEW_CUSTOMERS, VIEW_REPORTS
```

**Corporate 1 (Standard):**
```
Username: corporate1
Password: corp123
Features: CREATE_BOOKING, VIEW_BOOKINGS, MANAGE_BOOKINGS,
          VIEW_CUSTOMERS, VIEW_REPORTS
```

### Test Scenario:
1. Login as agency1
2. Try to create a booking ✅ (should work)
3. Try to access Cashbox ❌ (should be hidden)
4. Try to access CRM Tracking ❌ (should be hidden)
5. Try to create group PNR ❌ (option should be hidden)

---

## 📝 Implementation Details

### Files Modified:
- `src/utils/auth.js` - Added FEATURES, DEFAULT_AGENCY_FEATURES, hasFeatureAccess()
- `src/AdminDashboard.jsx` - Added feature selector in create/edit form
- `src/App.jsx` - Modified routing to allow agencies in SalesModule
- `src/services/api.js` - Updated loginUser() to load features
- `db.json` - Added features array to agencies/corporates
- `src/components/RestrictedFeature.jsx` - Added feature-based checking

### Key Functions:
```javascript
// Check if user has access to a feature
hasFeatureAccess(user, FEATURES.CREATE_BOOKING)

// Check if user has multiple features
hasAllFeaturesAccess(user, [FEATURES.CREATE_BOOKING, FEATURES.VIEW_BOOKINGS])

// Check if user has any of the features
hasAnyFeatureAccess(user, [FEATURES.MANAGE_CASHBOX, FEATURES.QUICK_SALE_TERMINAL])

// Check if user can create group PNR
canCreateGroupPnr(user)
```

---

## 🛒 Cart / Checkout Access (added 2026-09-22)

The global shopping cart (`GlobalCartView` / `PnrCartView` in `src/CartPage.jsx`) is not gated by a
`FEATURES.*` flag — any role that can reach it (via header cart icon, Search, or "Manage Cart" from
Booking Management) can open it. Instead, access is enforced per-PNR at checkout:

- Adding items to the cart and viewing the cart drawer is available to all roles.
- **Completing payment** on a PNR's items still requires `canManagePnr(user, pnr)` — the same rule
  used everywhere else (AGENCY/CORPORATE users only pass for their own organization's PNRs).
- The cart can combine items from **multiple PNRs** into a single "Complete Payment" click. Each PNR
  in that batch is checked individually: a PNR the user can't manage is **skipped** (and listed back
  to the user), not treated as a failure that blocks the rest of the batch.
- "Add Flight" items create a new sibling PNR (linked via `parentPnr`) at checkout time — that new
  PNR inherits the same ownership fields as its parent, so the same `agencyId`/`corporateId`
  filtering applies to it going forward.

**Result:** for AGENCY/CORPORATE users, feature access decides whether they can *create/manage*
bookings at all (see table below), while `canManagePnr` decides which of the PNRs sitting in a
shared/global cart they're actually allowed to pay for.

---

## 🔒 Security Considerations

1. **Backend Validation Required:** In production, always validate feature access on the backend
2. **Features in localStorage:** Do NOT rely on client-side feature checks alone
3. **Re-verification on Refresh:** Features are loaded fresh from database on every login
4. **Audit Logging:** Log all feature access changes for compliance
5. **Rate Limiting:** Implement rate limits on feature-heavy operations

---

## 🎓 Quick Reference

| Feature | Admin | Sales | Agency* | Corporate* |
|---------|-------|-------|---------|-----------|
| Create Booking | ✅ | ✅ | ✅ | ✅ |
| View Bookings | ✅ | ✅ | ✅ | ✅ |
| Manage Bookings | ✅ | ✅ | ✅ | ✅ |
| Add Ticket | ✅ | ✅ | ❌ | ❌ |
| Create Group PNR | ✅ | ✅ | ❌ | ❌ |
| Create Customer | ✅ | ✅ | ✅ | ❌ |
| View Customers | ✅ | ✅ | ✅ | ✅ |
| Manage Customers | ✅ | ✅ | ❌ | ❌ |
| CRM Tracking | ✅ | ✅ | ❌ | ❌ |
| View Reports | ✅ | ✅ | ✅ | ✅ |
| Manage Cashbox | ✅ | ✅ | ❌ | ❌ |
| Quick Sale Terminal | ✅ | ✅ | ❌ | ❌ |
| Global Search | ✅ | ✅ | ❌ | ❌ |

*Can be customized during agency/corporate creation
