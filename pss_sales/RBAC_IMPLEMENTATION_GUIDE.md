/**
 * Role-Based Access Control (RBAC) - Implementation Guide
 * 
 * This system provides a complete authentication and authorization framework
 * for the PSS Sales Portal, supporting different user roles with specific
 * permissions and restrictions.
 */

// ============================================================================
// SYSTEM OVERVIEW
// ============================================================================

/*
 * The RBAC system consists of:
 * 
 * 1. ROLES (4 levels):
 *    - ADMIN: Full system access, can manage agencies, corporates, and view all data
 *    - SALES: Sales staff with full access to all bookings and customer management
 *    - AGENCY: Limited to their own bookings and customers
 *    - CORPORATE: Limited to their own bookings and customers
 * 
 * 2. PERMISSIONS: Granular permissions for each operation
 * 3. Resources: Users, Agencies, Corporates, PNRs, Customers
 * 4. Access Control: Data filtering and feature restrictions
 */

// ============================================================================
// USER ROLES & PERMISSIONS
// ============================================================================

/*
 * ADMIN Role:
 * - Create and manage agencies
 * - Create and manage corporates
 * - Create and manage users
 * - View all PNRs across all agencies/corporates
 * - View all customers across all agencies/corporates
 * - Access cashbox management
 * - Generate all reports
 * 
 * Access:
 *   ✓ Admin Dashboard
 *   ✗ Cannot create individual PNRs (admin role)
 */

/*
 * SALES Role:
 * - Create PNRs
 * - Access all PNRs
 * - Update any PNR
 * - Create and manage customers
 * - Access all customers
 * - Cannot create group PNRs (not in current implementation)
 * 
 * Access:
 *   ✓ Sales Module (Dashboard, Search, Booking Management)
 *   ✓ Cashbox Management
 *   ✓ Customer Profiles
 *   ✓ CRM Tracking
 */

/*
 * AGENCY Role:
 * - Create PNRs (limited to their own agency)
 * - View only their own PNRs
 * - Update their own PNRs
 * - Manage their own customers
 * - Cannot access other agencies' data
 * - Cannot create group PNRs
 * - Cannot access cashbox management
 * 
 * Access:
 *   ✓ Agency Portal (restricted view of bookings)
 *   ✓ Create new booking
 *   ✗ Global search (shows only their PNRs)
 *   ✗ Cashbox Management
 *   ✗ Customer Profiles (global view)
 */

/*
 * CORPORATE Role:
 * - Same restrictions as AGENCY
 * - Create PNRs
 * - View only their own PNRs
 * - Update their own PNRs
 * - Cannot access other corporates' data
 * 
 * Access:
 *   ✓ Corporate Portal (restricted view of bookings)
 *   ✓ Create new booking
 *   ✗ Global views
 *   ✗ Cashbox Management
 */

// ============================================================================
// USER STRUCTURE
// ============================================================================

/*
 * User Object:
 * {
 *   id: "user_xxxx",
 *   username: "unique_username",
 *   password: "hashed_password", // Never store plaintext in production
 *   name: "User Full Name",
 *   email: "user@example.com",
 *   role: "ADMIN|SALES|AGENCY|CORPORATE",
 *   agencyId: "agency_xxxx" (for AGENCY users),
 *   corporateId: "corp_xxxx" (for CORPORATE users),
 *   createdAt: "2026-02-01T00:00:00Z"
 * }
 */

// ============================================================================
// AGENCY STRUCTURE
// ============================================================================

/*
 * Agency Object:
 * {
 *   id: "agency_xxxx",
 *   name: "Agency Name",
 *   email: "contact@agency.com",
 *   phone: "+880...",
 *   address: "Full address",
 *   city: "City",
 *   country: "Country",
 *   iataCode: "ABC123" (optional),
 *   contactPerson: "Name",
 *   status: "ACTIVE|INACTIVE|SUSPENDED",
 *   createdAt: "2026-02-01T00:00:00Z"
 * }
 */

// ============================================================================
// CORPORATE STRUCTURE
// ============================================================================

/*
 * Corporate Object:
 * {
 *   id: "corp_xxxx",
 *   name: "Corporate Name",
 *   email: "travel@corporate.com",
 *   phone: "+880...",
 *   address: "Full address",
 *   city: "City",
 *   country: "Country",
 *   contactPerson: "Name",
 *   status: "ACTIVE|INACTIVE|SUSPENDED",
 *   createdAt: "2026-02-01T00:00:00Z"
 * }
 */

// ============================================================================
// PNR DATA OWNERSHIP
// ============================================================================

/*
 * PNRs (Passenger Name Records) now include ownership fields:
 * 
 * - agencyId: Identifies which agency owns this PNR
 * - corporateId: Identifies which corporate owns this PNR
 * 
 * When filtering PNRs by user:
 * - ADMIN/SALES: See all PNRs
 * - AGENCY: See only PNRs where agencyId matches their agencyId
 * - CORPORATE: See only PNRs where corporateId matches their corporateId
 * 
 * PNR Example with ownership:
 * {
 *   "pnr": "AB1234",
 *   "agencyId": "agency_001",  // This PNR belongs to Agency 001
 *   "status": "TICKETED",
 *   "passengers": [...],
 *   ...
 * }
 */

// ============================================================================
// AUTHENTICATION FLOW
// ============================================================================

/*
 * 1. User navigates to /login
 * 2. Enters credentials
 * 3. System validates against users in db.json
 * 4. On success:
 *    - User object stored in localStorage
 *    - AuthContext updated
 *    - User routed to appropriate dashboard based on role
 * 5. On failure:
 *    - Error message displayed
 *    - User remains on login page
 */

// ============================================================================
// DEFAULT LOGIN CREDENTIALS
// ============================================================================

/*
 * ADMIN:
 *   Username: admin
 *   Password: admin123
 * 
 * SALES:
 *   Username: sales1
 *   Password: sales123
 * 
 * AGENCY:
 *   Username: agency1
 *   Password: agency123
 * 
 * CORPORATE:
 *   Username: corporate1
 *   Password: corp123
 */

// ============================================================================
// API ENDPOINTS
// ============================================================================

/*
 * Authentication:
 *   POST /users                 - Login user
 *   GET  /users                 - Get all users
 *   POST /users                 - Create new user
 *   PUT  /users/:id             - Update user
 *   DELETE /users/:id           - Delete user
 * 
 * Agencies:
 *   GET  /agencies              - Get all agencies
 *   POST /agencies              - Create new agency
 *   PUT  /agencies/:id          - Update agency
 *   DELETE /agencies/:id        - Delete agency
 * 
 * Corporates:
 *   GET  /corporates            - Get all corporates
 *   POST /corporates            - Create new corporate
 *   PUT  /corporates/:id        - Update corporate
 *   DELETE /corporates/:id      - Delete corporate
 * 
 * PNRs (with RBAC):
 *   GET  /pnrs                  - Get PNRs (filtered by user role)
 *   POST /pnrs                  - Create new PNR
 *   PUT  /pnrs/:id              - Update PNR
 *   DELETE /pnrs/:id            - Delete PNR
 * 
 * Customers (with RBAC):
 *   GET  /customers             - Get customers (filtered by user role)
 *   POST /customers             - Create new customer
 *   PUT  /customers/:id         - Update customer
 *   DELETE /customers/:id       - Delete customer
 */

// ============================================================================
// AUTHENTICATION UTILITIES
// ============================================================================

/*
 * Available utilities in src/utils/auth.js:
 * 
 * hasPermission(user, permission)
 *   - Check if user has specific permission
 * 
 * hasAnyPermission(user, permissions[])
 *   - Check if user has any of the given permissions
 * 
 * hasAllPermissions(user, permissions[])
 *   - Check if user has all given permissions
 * 
 * filterPnrsByAccess(pnrs[], user)
 *   - Return only PNRs the user has access to
 * 
 * filterCustomersByAccess(customers[], user)
 *   - Return only customers the user has access to
 * 
 * canManagePnr(user, pnr)
 *   - Check if user can edit/manage specific PNR
 * 
 * isAdmin(user), isSales(user), isAgencyOrCorporate(user)
 *   - Role checking helpers
 */

// ============================================================================
// AUTHENTICATION CONTEXT
// ============================================================================

/*
 * useAuth() Hook:
 *   - user: Current logged-in user object
 *   - loading: Boolean indicating auth state is loading
 *   - login(userData): Set user as logged in
 *   - logout(): Clear user and session
 *   - updateUser(updates): Update user object
 * 
 * Usage:
 *   const { user, loading, login, logout } = useAuth();
 */

// ============================================================================
// ROUTING STRUCTURE
// ============================================================================

/*
 * /login                    - Login page (accessible when not logged in)
 * /admin-dashboard          - Admin dashboard (ADMIN only)
 * /agency-portal            - Agency/Corporate portal (AGENCY|CORPORATE only)
 * /                          - Sales module (SALES|ADMIN default)
 * 
 * Dashboard Routes:
 *   - Search
 *   - Flight Selection
 *   - Customer Details
 *   - Passenger Details
 *   - Booking Management
 *   - Cashbox Management
 *   - Customer Profiles
 *   - CRM Tracking
 */

// ============================================================================
// MODIFICATIONS TO EXISTING COMPONENTS
// ============================================================================

/*
 * To integrate RBAC into existing components:
 * 
 * 1. Import useAuth hook:
 *    const { user } = useAuth();
 * 
 * 2. Check permissions before rendering features:
 *    if (hasPermission(user, PERMISSIONS.MANAGE_CASHBOX)) {
 *      // Show cashbox UI
 *    }
 * 
 * 3. Filter data based on access:
 *    const accessiblePnrs = filterPnrsByAccess(allPnrs, user);
 * 
 * 4. Check data ownership:
 *    if (canManagePnr(user, pnr)) {
 *      // Show edit/delete buttons
 *    }
 */

// ============================================================================
// CART CHECKOUT & canManagePnr (added 2026-09-22)
// ============================================================================

/*
 * The global shopping cart (src/CartPage.jsx, src/contexts/CartContext.jsx) can
 * combine items from several different PNRs into one "Complete Payment" action,
 * including brand-new sibling PNRs spawned by an Add-Flight item at checkout.
 *
 * This does NOT bypass canManagePnr(user, pnr) — the checkout loop calls it once
 * per PNR in the batch. A PNR the current user can't manage (e.g. an
 * AGENCY/CORPORATE user hitting another organization's PNR) is skipped and
 * reported to the user; it does not fail or block the rest of the batch.
 * See RBAC_COMPONENT_EXAMPLES.md, Example 8, for the actual code.
 */

// ============================================================================
// CREATING NEW AGENCIES/CORPORATES
// ============================================================================

/*
 * Admin Dashboard provides UI for:
 * 1. Creating new agencies
 * 2. Creating new corporates
 * 3. Managing existing agencies/corporates
 * 4. Setting login credentials for each entity
 * 
 * When creating a new agency:
 * 1. Fill out agency details
 * 2. Set username and password
 * 3. System creates user record linked to the agency
 * 4. Agency user can then login with those credentials
 */

// ============================================================================
// PRODUCTION CONSIDERATIONS
// ============================================================================

/*
 * Security Best Practices (TODO for production):
 * 
 * 1. Replace mock authentication with real server validation
 * 2. Use JWT tokens instead of localStorage
 * 3. Hash passwords using bcrypt or similar
 * 4. Implement HTTPS only
 * 5. Add CSRF protection
 * 6. Implement rate limiting on login attempts
 * 7. Add session expiration
 * 8. Implement refresh tokens
 * 9. Add audit logging for sensitive operations
 * 10. Use environment variables for API endpoints
 */

// ============================================================================
// TESTING THE SYSTEM
// ============================================================================

/*
 * 1. Start the app: npm run dev
 * 2. Start JSON Server: npm run server
 * 3. Visit http://localhost:5173/
 * 4. You'll be redirected to /login
 * 5. Try logging in with different credentials:
 *    - Admin: username "admin", password "admin123"
 *    - Sales: username "sales1", password "sales123"
 *    - Agency: username "agency1", password "agency123"
 *    - Corporate: username "corporate1", password "corp123"
 * 6. Observe different UI and capabilities for each role
 */
