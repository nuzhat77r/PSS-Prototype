# Agency Booking Access Implementation - Complete Guide

## 🎯 What Was Fixed

Agencies and Corporates can now **directly access the Sales Module** with **customizable feature-based permissions** instead of being restricted to a limited portal view.

---

## ✅ Changes Made

### 1. **Feature-Based Access Control** 
- ✅ Created `FEATURES` enum in `auth.js` (13 granular permissions)
- ✅ Added `hasFeatureAccess()` function to check feature permissions
- ✅ Added `canCreateGroupPnr()` to control group bookings

### 2. **Database Schema Updates**
- ✅ Added `features` array to agencies in `db.json`
- ✅ Added `features` array to corporates in `db.json`
- ✅ Default features that agencies get:
  - CREATE_BOOKING ✅
  - VIEW_BOOKINGS ✅
  - MANAGE_BOOKINGS ✅
  - CREATE_CUSTOMER ✅
  - VIEW_CUSTOMERS ✅
  - VIEW_REPORTS ✅

### 3. **Admin Dashboard Enhancement**
- ✅ Added feature selector UI when creating/editing agencies & corporates
- ✅ Shows feature description for each permission
- ✅ Visual checkboxes for easy feature assignment
- ✅ Features table displays assigned features

### 4. **Routing Updates**
- ✅ Changed `App.jsx` to route ALL user roles to appropriate modules:
  - ADMIN → Admin Dashboard
  - SALES → Sales Module
  - AGENCY → **Sales Module** (with feature restrictions)
  - CORPORATE → **Sales Module** (with feature restrictions)

### 5. **Component Updates**
- ✅ Updated `Dashboard.jsx` to check both permissions AND features
- ✅ Updated `Header.jsx` to hide admin menus from non-admin users
- ✅ Updated `OneWayPassengerDetails.jsx` - Group PNR hidden for agencies
- ✅ Updated `RoundTripPassengerDetails.jsx` - Group PNR hidden for agencies
- ✅ Updated `MultiCityPassengerDetails.jsx` - Group PNR hidden for agencies
- ✅ Updated `RestrictedFeature.jsx` - Now supports feature-based checks

### 6. **API Enhancement**
- ✅ Updated `loginUser()` in `api.js` to load user's features from agency/corporate

---

## 📊 Feature Access Hierarchy

### Default Features by Role:

| Feature | Admin | Sales | Agency* | Corporate* |
|---------|-------|-------|---------|-----------|
| CREATE_BOOKING | ✅ | ✅ | ✅ | ✅ |
| VIEW_BOOKINGS | ✅ | ✅ | ✅ | ✅ |
| MANAGE_BOOKINGS | ✅ | ✅ | ✅ | ✅ |
| ADD_TICKET | ✅ | ✅ | ❌ | ❌ |
| CREATE_CUSTOMER | ✅ | ✅ | ✅ | ❌ |
| VIEW_CUSTOMERS | ✅ | ✅ | ✅ | ✅ |
| MANAGE_CUSTOMERS | ✅ | ✅ | ❌ | ❌ |
| CRM_TRACKING | ✅ | ✅ | ❌ | ❌ |
| VIEW_REPORTS | ✅ | ✅ | ✅ | ✅ |
| MANAGE_CASHBOX | ✅ | ✅ | ❌ | ❌ |
| QUICK_SALE_TERMINAL | ✅ | ✅ | ❌ | ❌ |
| CREATE_GROUP_PNR | ✅ | ✅ | ❌ | ❌ |
| GLOBAL_SEARCH | ✅ | ✅ | ❌ | ❌ |

*Can be customized during agency/corporate creation

---

## 🚀 How to Test

### Step 1: Login as Agency
```
Username: agency1
Password: agency123
```

### Step 2: You Should See
- ✅ Sales Dashboard with "New PNR" button visible
- ✅ "New PNR" button (CREATE_BOOKING feature)
- ✅ "PNR Without Ticket" button (CREATE_BOOKING feature)
- ❌ "Cashbox" button is hidden (not in default features)
- ❌ "Quick Sales" button is hidden

### Step 3: Try Creating a Booking
1. Click "New PNR"
2. Search for flights
3. Select flight
4. Enter customer details
5. When you see "Group PNR" option:
   - ✅ You see it disabled with lock icon (CREATE_GROUP_PNR not allowed)
   - ✅ Message says "Not available for your account"

### Step 4: Try Search
1. Click "Search" in the header
2. Search for existing bookings
3. ✅ You can see ONLY your agency's PNRs (data filtering enforced)
4. ✅ Cannot see other agencies' bookings

---

## 🎛 How to Customize Agency Features

### For Admin Users:

1. **Login as Admin**
   ```
   Username: admin
   Password: admin123
   ```

2. **Navigate to Admin Dashboard**
   - Click the gear icon or use navigation

3. **Switch to "Agencies" Tab**

4. **Create New Agency OR Edit Existing**
   - Fill basic info (name, email, phone, etc.)
   - Scroll to **"🎯 Feature Access"** section
   - **Check/Uncheck boxes** to grant/revoke features
   - Example configurations:

#### Configuration 1: Basic Booking Only
```
✅ CREATE_BOOKING
✅ VIEW_BOOKINGS
✅ MANAGE_BOOKINGS
❌ All others
```
→ Agency can only create and manage bookings, no customers or reports

#### Configuration 2: Full Operations + CRM
```
✅ CREATE_BOOKING
✅ VIEW_BOOKINGS
✅ MANAGE_BOOKINGS
✅ ADD_TICKET
✅ CREATE_CUSTOMER
✅ VIEW_CUSTOMERS
✅ MANAGE_CUSTOMERS
✅ CRM_TRACKING
✅ VIEW_REPORTS
❌ MANAGE_CASHBOX
❌ CREATE_GROUP_PNR
```
→ Full sales operations with customer management, no financial access

#### Configuration 3: Premium Agency (Everything except admin functions)
```
✅ All except:
❌ MANAGE_CASHBOX (financial)
❌ QUICK_SALE_TERMINAL (terminal)
❌ GLOBAL_SEARCH (admin search)
```
→ Agency gets almost everything but can't access financial management

5. **Click "Create" or "Update"**

6. **Features are applied immediately on next login**

---

## 📝 Data Flow

### When Agency User Logs In:

```
1. User enters credentials (agency1 / agency123)
   ↓
2. loginUser() fetches user from database
   ↓
3. System detects: role = "AGENCY", agencyId = "agency_001"
   ↓
4. System fetches agency_001 details
   ↓
5. System loads features[] from that agency
   ↓
6. Features stored in user object + localStorage
   ↓
7. App routes to SalesModule (not AgencyPortal)
   ↓
8. Dashboard checks: hasFeatureAccess(user, FEATURES.CREATE_BOOKING)
   ↓
9. ✅ Button shows because feature is enabled
```

### When Component Renders:

```
Dashboard.jsx:
- Check hasFeatureAccess(user, FEATURES.CREATE_BOOKING)
- If true → Show "New PNR" button
- If false → Hide button

OneWayPassengerDetails.jsx:
- Check canCreateGroupPnr(user)
- If true → Show normal checkbox
- If false → Show locked, disabled message
```

---

## 🔒 Data Isolation (Always Enforced)

Even with feature access granted, agencies see:
- ✅ Only their own bookings (filtered by agencyId)
- ✅ Only their own customers
- ✅ Cannot modify other agencies' data
- ✅ Search results filtered to own PNRs only

---

## 🧪 Test Scenarios

### Scenario 1: Basic Agency Workflow
1. Login as `agency1`
2. Click "New PNR"
3. Search flights, select one
4. Enter customer details
5. Try to create group booking → See lock icon
6. Submit booking (non-group)
7. ✅ PNR created with agencyId = "agency_001"

### Scenario 2: Limited Permission Agency
1. Admin creates agency with only CREATE_BOOKING
2. Agency login
3. "New PNR" button visible ✅
4. "Customer Profiles" hidden ❌
5. Cannot create customer in booking flow

### Scenario 3: Feature Revocation
1. Admin removes CREATE_BOOKING from agency
2. Agency logged in - features already cached
3. Agency refreshes page → Feature check fails
4. "New PNR" button disappears
5. Agency forced back to home

---

## ⚙️ Implementation Files Summary

| File | Changes |
|------|---------|
| `src/utils/auth.js` | Added FEATURES, hasFeatureAccess(), canCreateGroupPnr() |
| `src/AdminDashboard.jsx` | Added feature selector UI |
| `src/App.jsx` | Changed routing to SalesModule for agencies |
| `src/Dashboard.jsx` | Updated button checks to use features |
| `src/components/Header.jsx` | Hide admin menus from non-admins |
| `src/OneWayPassengerDetails.jsx` | Group PNR feature check |
| `src/RoundTripPassengerDetails.jsx` | Group PNR feature check |
| `src/MultiCityPassengerDetails.jsx` | Group PNR feature check |
| `src/components/RestrictedFeature.jsx` | Added feature-based checking |
| `src/services/api.js` | Load features on login |
| `db.json` | Added features arrays to agencies/corporates |

---

## 🎓 Quick Reference

### Check Feature Access in Components:
```jsx
import { hasFeatureAccess, FEATURES } from './utils/auth';

if (hasFeatureAccess(user, FEATURES.CREATE_BOOKING)) {
  // Show booking button
}
```

### Check Multiple Features:
```jsx
import { hasAllFeaturesAccess } from './utils/auth';

if (hasAllFeaturesAccess(user, [
  FEATURES.CREATE_BOOKING, 
  FEATURES.VIEW_REPORTS
])) {
  // Show reports feature
}
```

### Restrict to Group PNR Creation:
```jsx
import { canCreateGroupPnr } from './utils/auth';

if (canCreateGroupPnr(user)) {
  // Show group PNR option
}
```

---

## 🐛 Troubleshooting

**Q: Agency can't create booking?**
- A: Check if CREATE_BOOKING feature is enabled for that agency
- Admin Dashboard → Agencies → Edit → Check feature

**Q: Buttons not showing?**
- A: Check browser console for localStorage - features may not be loaded
- Try logging out and logging back in

**Q: Features not updating?**
- A: Features are loaded on login and cached
- Logout/login again to refresh

**Q: Agency sees another agency's PNRs?**
- A: This would be a data filtering bug - check filterPnrsByAccess()
- Verify agencyId is set correctly on PNR records

---

## 📚 Documentation Files

- `FEATURE_ACCESS_GUIDE.md` - Detailed feature reference
- `SYSTEM_SUMMARY.md` - Overall system architecture

---

## ✨ Summary

**Agencies now have:**
- ✅ Direct access to Sales Module
- ✅ Customizable feature permissions
- ✅ Same booking UI as sales staff
- ✅ Data isolation (can only see own bookings)
- ✅ Feature restrictions (no group PNR, no cashbox, etc by default)
- ✅ Admin can grant/revoke features anytime
