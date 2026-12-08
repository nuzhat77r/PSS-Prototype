# PSS Sales Portal - RBAC System Quick Start Guide

## 🚀 Getting Started

The easiest way to run the application on Windows is using the automatic launcher.

### **Option A: Use the One-Click Launcher (Recommended)**

1. Double-click the [start.bat](file:///d:/3_may_2026_pss_sales/pss_sales/start.bat) file in the root directory.
2. The launcher will:
   - Check if Node.js is installed.
   - Automatically run `npm install` if `node_modules` is missing.
   - Start the JSON backend database server in the background.
   - Start the Vite frontend development server in the current window.
3. Access the application at `http://localhost:5173`.

---

### **Option B: Manual Start (Command Line)**

If you prefer to start the servers manually, open two terminal windows:

**Terminal 1 - Start Vite Dev Server:**
```bash
npm run dev
```

**Terminal 2 - Start JSON Server (API Backend):**
```bash
npm run server
```

### 2. **Access the Application**

Open your browser and navigate to: `http://localhost:5173`

You'll be redirected to the login page automatically.

---

## 👤 Test Accounts

### Admin Account
- **Username:** `admin`
- **Password:** `admin123`
- **Role:** ADMIN
- **Access:** Admin Dashboard for managing agencies and corporates

### Sales Staff Account
- **Username:** `sales1`
- **Password:** `sales123`
- **Role:** SALES
- **Access:** Full Sales Module with all booking capabilities

### Agency Account
- **Username:** `agency1`
- **Password:** `agency123`
- **Role:** AGENCY
- **Company:** Global Travel Agency
- **Access:** Agency Portal - restricted to own bookings only

### Corporate Account
- **Username:** `corporate1`
- **Password:** `corp123`
- **Role:** CORPORATE
- **Company:** TechCorp Bangladesh
- **Access:** Corporate Portal - restricted to own bookings only

---

## 🧪 Testing Scenarios

### Scenario 1: Admin Creating a New Agency

1. **Login as Admin**
   - Username: `admin`
   - Password: `admin123`

2. **Create New Agency**
   - Click "Create New Agency" button
   - Fill in the form:
     - Name: "Your Test Agency"
     - Email: "test@agency.com"
     - Phone: "+8809876543210"
     - City: "Dhaka"
     - Country: "Bangladesh"
     - Username: "testagency1" (unique)
     - Password: "testpass123"
   - Click Create

3. **Result:**
   - Agency appears in the table
   - New user account created for the agency
   - Agency can now login with the credentials provided

4. **Test the New Agency Login**
   - Logout from admin account
   - Login with the new agency credentials
   - Verify you see the Agency Portal
   - Verify you can only see your own bookings

### Scenario 2: Sales Staff Full Access

1. **Login as Sales**
   - Username: `sales1`
   - Password: `sales123`

2. **Explore Features (All Available)**
   - ✓ Create New Booking (Click on "New PNR")
   - ✓ View All Bookings (Go to Global Search)
   - ✓ Manage Customers (Click on Customer Profiles)
   - ✓ Cashbox Management (Available in dashboard)
   - ✓ CRM Tracking (Available in navigation)

3. **Create a Test PNR**
   - Click "New Booking"
   - Select flight details
   - Complete the booking flow
   - Verify PNR is created successfully

### Scenario 3: Agency Restricted Access

1. **Login as Agency**
   - Username: `agency1`
   - Password: `agency123`

2. **Verify Restrictions**
   - You see **Agency Portal** instead of Sales Dashboard
   - Statistics show only YOUR bookings
   - View the sample PNR (XJ9KY2) that belongs to this agency
   - Try to access other features - they are not available

3. **Create a New Booking**
   - Click "Create New Booking"
   - You can create bookings
   - The booking will automatically be tagged with your agency ID

### Scenario 4: Using the Shopping Cart & Checkout

1. **Open a booking's cart**
   - Search for a PNR or a Booking ID (Global Search now defaults to "Booking ID") and open it.
   - A freshly booked (not yet ticketed) PNR automatically adds its own fare to the cart.

2. **Add items to the cart**
   - Click **+ Ancillary** or **+ SSR** to queue a bag, meal, seat, or free service request.
   - Click **Add Flight**, pick any mix of this booking's existing passengers and/or brand-new passengers, then search and select a flight. This queues as a **New Flight** cart item — it will become its own separate, linked booking at checkout, not a change to the current one.
   - Use **Reshop Flight** on an existing segment to queue a reroute, or remove a flight outright — flights can be freely added and removed from the cart.

3. **Review the cart**
   - Open the **Cart** page (header cart icon) to see everything queued.
   - With no PNR selected you see every booking currently in the cart (**all-bookings view**); opening it from a specific PNR shows just that booking's items (**single-booking view**).
   - Note the **Booking ID** shown at the top — this is the same ID that becomes the **Order ID** once you pay.

4. **Select which items to pay now**
   - Each cart item has a checkbox, checked by default. Uncheck any item you want to leave for later — only checked items are included in the total and in payment.
   - If you leave items unchecked, they remain in the cart under a **new** Booking ID once you complete payment (the current one becomes that batch's Order ID).

5. **Complete payment**
   - Fix any amber "Complete passenger details" warning first — every passenger being ticketed needs a full name and date of birth.
   - Choose a payment method, enter a transaction ID if required, and click **Complete Payment** (or **Pay Selected (N)** if you unchecked anything).
   - One click settles every booking currently selected in the cart, even if it spans multiple PNRs — each is saved individually behind the scenes, but you only pay once.

6. **Find it again later**
   - Search by **Booking ID** or **Order ID** (both search the same field) to pull up everything that was paid together.

---

### Scenario 5: Permission Differences

| Action | Admin | Sales | Agency | Corporate |
|--------|-------|-------|--------|-----------|
| View all PNRs | ✓ | ✓ | ✗ | ✗ |
| View own PNRs | ✓ | ✓ | ✓ | ✓ |
| Create PNR | ✓ | ✓ | ✓ | ✓ |
| Edit other's PNR | ✓ | ✓ | ✗ | ✗ |
| Access Cashbox | ✗ | ✓ | ✗ | ✗ |
| See all customers | ✓ | ✓ | ✗ | ✗ |
| Manage agencies | ✓ | ✗ | ✗ | ✗ |
| Dashboard access | Admin Dashboard | Sales Dashboard | Agency Portal | Corporate Portal |

---

## 📝 Sample Data

### Existing Agencies
1. **Global Travel Agency**
   - ID: agency_001
   - City: Dhaka
   - Contact: Mr. Rahman

2. **Express Tours BD**
   - ID: agency_002
   - City: Chittagong
   - Contact: Ms. Fatima

### Existing Corporates
1. **TechCorp Bangladesh**
   - ID: corp_001
   - City: Dhaka
   - Contact: Mr. Hasan

2. **Manufacturing Ltd**
   - ID: corp_002
   - City: Gazipur
   - Contact: Mr. Ahmed

### Sample PNRs
1. **XJ9KY2** (Global Travel Agency)
   - Status: TICKETED
   - Route: DAC-CXB
   - Passenger: John Doe

2. **AB1234** (TechCorp Bangladesh)
   - Status: PENDING
   - Route: DAC-DXB
   - Passengers: Ahmed Khan, Fatima Khan

---

## 🔧 Key Files

### Authentication & RBAC
- `src/utils/auth.js` - Permission system and access control
- `src/utils/AuthContext.jsx` - Authentication context and hooks
- `src/Login.jsx` - Login page

### Dashboards & Portals
- `src/AdminDashboard.jsx` - Admin dashboard for managing agencies/corporates
- `src/AgencyPortal.jsx` - Agency/Corporate portal with restricted views
- `src/App.jsx` - Main router and authentication logic

### API Integration
- `src/services/api.js` - Extended with user, agency, and corporate endpoints

### Shopping Cart & Checkout
- `src/contexts/CartContext.jsx` - Persistent, multi-booking cart state
- `src/CartPage.jsx` - Standalone Cart page (all-bookings and single-booking views)
- `src/utils/cartHelpers.js` - Shared checkout, Add Flight, and Booking ID/Order ID logic

### Documentation
- `RBAC_IMPLEMENTATION_GUIDE.md` - Comprehensive RBAC documentation
- `RBAC_COMPONENT_EXAMPLES.md` - Code examples for integration

### Database
- `db.json` - Contains users, agencies, corporates, and sample data

---

## 🎯 Key Features Implemented

### ✅ Completed
- ✓ Role-based access control (RBAC) system
- ✓ Authentication with login page
- ✓ Admin dashboard for managing agencies and corporates
- ✓ Restricted Agency/Corporate portal
- ✓ User roles: ADMIN, SALES, AGENCY, CORPORATE
- ✓ Permission-based feature access
- ✓ Data ownership and filtering
- ✓ Sample demo accounts and data

### 🔲 Next Steps to Integrate with Sales Module
Your existing Sales Module features can be enhanced with:
1. Modify dashboard to show role-based quick actions
2. Filter search results based on user access
3. Add permission checks to booking management
4. Restrict features like cashbox to appropriate roles
5. Add audit logging for all operations

---

## 📚 How to Use in Your Code

### Check User Permissions
```javascript
import { useAuth } from './utils/AuthContext';
import { hasPermission, PERMISSIONS } from './utils/auth';

function MyComponent() {
  const { user } = useAuth();
  
  if (hasPermission(user, PERMISSIONS.MANAGE_CASHBOX)) {
    // Show cashbox features
  }
}
```

### Filter Data by Access
```javascript
import { filterPnrsByAccess } from './utils/auth';
import { getPnrs } from './services/api';

const pnrs = await getPnrs();
const accessiblePnrs = filterPnrsByAccess(pnrs, user);
```

---

## 🔗 Architecture Overview

```
┌─────────────────────┐
│   Login Page        │
└──────────┬──────────┘
           │
      ┌────┴─────┐
      ▼          ▼
  ┌────────┐  ┌──────────────┐
  │ Admin  │  │ Sales/Agency │
  │ Panel  │  │  Portal      │
  └────────┘  └──────────────┘
      │              │
      ├──────┬───────┤
      ▼      ▼       ▼
   Users  Agencies Corporates
      │      │       │
      └──────┴───────┘
           │
         API/DB
```

---

## 🐛 Troubleshooting

### Login Fails
- Ensure JSON Server is running on port 3000
- Check credentials match the test accounts above
- Clear browser localStorage and try again

### Data Not Showing
- Ensure db.json is in the root directory
- Restart JSON Server
- Check browser network tab for API errors

### Features Not Visible
- Verify you're logged in with correct role
- Check permissions are set correctly in auth.js
- Look for console errors in browser DevTools

---

## 📞 Support

For questions about the RBAC system, refer to:
- `RBAC_IMPLEMENTATION_GUIDE.md` - Detailed documentation
- `RBAC_COMPONENT_EXAMPLES.md` - Code examples
- `src/utils/auth.js` - Permission definitions

---

## ✨ What's New in This Build

1. **Complete Authentication System** - Secure login with multiple roles
2. **Admin Dashboard** - Manage agencies and corporates, create user accounts
3. **Restricted Portals** - Agencies/Corporates see only their own data
4. **Permission System** - Granular permission control for all features
5. **Data Ownership** - PNRs and customers tagged with owning entity
6. **Role-Based UI** - Different UI for different user roles
7. **Shopping Cart & Checkout (2026-09-22)** - Multi-booking cart, standalone Cart page, Add Flight as its own linked booking, select-a-subset payment, and Booking ID / Order ID search — see Scenario 4 above

---

**Version:** 1.1.0  
**Last Updated:** 2026-09-22  
**Build:** RBAC System + Shopping Cart & Checkout
