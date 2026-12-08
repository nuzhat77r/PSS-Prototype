/**
 * RBAC Integration Examples - Modify Existing Components
 */

// ============================================================================
// EXAMPLE 1: Modifying Dashboard.jsx to show/hide features based on role
// ============================================================================

/*
import React from 'react';
import { useAuth } from './utils/AuthContext';
import { hasPermission, PERMISSIONS } from './utils/auth';

const DashboardWithRBAC = ({ ... }) => {
  const { user } = useAuth();
  
  return (
    <div>
      // Dashboard Header - show role badge
      <div className="flex justify-between items-center">
        <h1>Sales Dashboard</h1>
        <span className="bg-blue-100 text-blue-700 px-3 py-1 rounded">
          {user?.role}
        </span>
      </div>

      // Quick Actions - only show if user has permission
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {hasPermission(user, PERMISSIONS.CREATE_PNR) && (
          <button className="card p-4">
            <div className="text-lg font-bold">New PNR</div>
            <div className="text-sm text-gray-600">Start a new booking</div>
          </button>
        )}
        
        {hasPermission(user, PERMISSIONS.CREATE_GROUP_PNR) && (
          <button className="card p-4">
            <div className="text-lg font-bold">Group PNR</div>
            <div className="text-sm text-gray-600">Create group booking</div>
          </button>
        )}
        
        {hasPermission(user, PERMISSIONS.MANAGE_CASHBOX) && (
          <button className="card p-4">
            <div className="text-lg font-bold">Cashbox</div>
            <div className="text-sm text-gray-600">Manage payments</div>
          </button>
        )}
      </div>
    </div>
  );
};
*/

// ============================================================================
// EXAMPLE 2: Modifying BookingManagement to control visibility of sections
// ============================================================================

/*
import { useAuth } from './utils/AuthContext';
import { hasPermission, PERMISSIONS, canManagePnr } from './utils/auth';

const BookingManagementWithRBAC = ({ pnrData, ... }) => {
  const { user } = useAuth();
  const canEdit = canManagePnr(user, pnrData);
  
  return (
    <div>
      // Payment/Financial Section - Only for admins/sales
      {hasPermission(user, PERMISSIONS.MANAGE_CASHBOX) && (
        <section className="card p-4 mb-4">
          <h3 className="font-bold mb-2">Payment Information</h3>
          // Payment UI
        </section>
      )}
      
      // Edit controls - Only if user can manage this PNR
      {canEdit ? (
        <button className="btn-primary">Edit Booking</button>
      ) : (
        <button className="btn-disabled" disabled>View Only</button>
      )}
      
      // Group operations - Only for sales/admin
      {hasPermission(user, PERMISSIONS.CREATE_GROUP_PNR) && (
        <button className="btn-secondary">
          Add to Group
        </button>
      )}
    </div>
  );
};
*/

// ============================================================================
// EXAMPLE 3: Modifying SearchPage to filter results by user access
// ============================================================================

/*
import { useAuth } from './utils/AuthContext';
import { filterPnrsByAccess } from './utils/auth';
import { getPnrs } from './services/api';

const SearchPageWithRBAC = () => {
  const { user } = useAuth();
  const [allPnrs, setAllPnrs] = useState([]);
  
  useEffect(() => {
    const loadPnrs = async () => {
      const pnrs = await getPnrs();
      // Automatically filter based on user's access
      const accessiblePnrs = filterPnrsByAccess(pnrs, user);
      setAllPnrs(accessiblePnrs);
    };
    loadPnrs();
  }, [user]);
  
  // Display results
  return (
    <div>
      <table>
        <tbody>
          {allPnrs.map(pnr => (
            <tr key={pnr.id}>
              <td>{pnr.pnr}</td>
              <td>{pnr.status}</td>
              // Only show edit if user can manage this PNR
              <td>
                {canManagePnr(user, pnr) && (
                  <button>Edit</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
*/

// ============================================================================
// EXAMPLE 4: Creating a permission-aware component wrapper
// ============================================================================

/*
// A reusable component that renders conditionally based on permissions
import { hasPermission } from './utils/auth';
import { useAuth } from './utils/AuthContext';

const RestrictedFeature = ({ permission, fallback, children }) => {
  const { user } = useAuth();
  
  if (!hasPermission(user, permission)) {
    return fallback ? (
      <div className="p-4 bg-yellow-50 border border-yellow-200 rounded">
        {fallback}
      </div>
    ) : null;
  }
  
  return <>{children}</>;
};

// Usage:
<RestrictedFeature 
  permission={PERMISSIONS.MANAGE_CASHBOX}
  fallback={<p>You don't have access to cashbox management</p>}
>
  <CashboxManagement />
</RestrictedFeature>
*/

// ============================================================================
// EXAMPLE 5: Creating permission-dependent data in tables
// ============================================================================

/*
const PnrTableRow = ({ pnr, user }) => {
  const canView = hasPermission(user, PERMISSIONS.VIEW_ALL_PNRS) || 
                 hasPermission(user, PERMISSIONS.VIEW_OWN_PNRS);
  const canUpdate = canManagePnr(user, pnr);
  
  if (!canView) return null;  // Don't render if can't view
  
  return (
    <tr>
      <td>{pnr.pnr}</td>
      <td>{pnr.route}</td>
      <td>{pnr.status}</td>
      <td>
        <div className="flex gap-2">
          <button className="btn-info">View</button>
          {canUpdate && <button className="btn-edit">Edit</button>}
          {canUpdate && <button className="btn-delete">Delete</button>}
        </div>
      </td>
    </tr>
  );
};
*/

// ============================================================================
// EXAMPLE 6: Adding RBAC to a new component
// ============================================================================

/*
import React, { useState, useEffect } from 'react';
import { useAuth } from './utils/AuthContext';
import { hasPermission, filterPnrsByAccess, PERMISSIONS } from './utils/auth';
import { getPnrs } from './services/api';

const MyComponent = () => {
  const { user, loading } = useAuth();
  const [data, setData] = useState([]);
  
  // Check authentication
  if (loading) return <div>Loading...</div>;
  if (!user) return <div>Not authenticated</div>;
  
  // Load data
  useEffect(() => {
    const loadData = async () => {
      if (hasPermission(user, PERMISSIONS.VIEW_ALL_PNRS)) {
        // User can see all - fetch all
        const allPnrs = await getPnrs();
        setData(allPnrs);
      } else if (hasPermission(user, PERMISSIONS.VIEW_OWN_PNRS)) {
        // User can only see own - filter
        const allPnrs = await getPnrs();
        const filtered = filterPnrsByAccess(allPnrs, user);
        setData(filtered);
      }
    };
    loadData();
  }, [user]);
  
  return (
    <div>
      <h1>My Component</h1>
      <p>Role: {user.role}</p>
      // Render filtered data
      <ul>
        {data.map(item => (
          <li key={item.id}>{item.name}</li>
        ))}
      </ul>
    </div>
  );
};

export default MyComponent;
*/

// ============================================================================
// EXAMPLE 7: Dynamic Features Based on Role
// ============================================================================

/*
const FeatureMatrix = ({ user }) => {
  const features = {
    viewAllPnrs: hasPermission(user, PERMISSIONS.VIEW_ALL_PNRS),
    viewOwnPnrs: hasPermission(user, PERMISSIONS.VIEW_OWN_PNRS),
    createPnr: hasPermission(user, PERMISSIONS.CREATE_PNR),
    manageCashbox: hasPermission(user, PERMISSIONS.MANAGE_CASHBOX),
    createGroupPnr: hasPermission(user, PERMISSIONS.CREATE_GROUP_PNR),
    manageAgencies: hasPermission(user, PERMISSIONS.MANAGE_AGENCIES),
  };
  
  return (
    <div className="grid grid-cols-2 gap-2">
      {Object.entries(features).map(([feature, enabled]) => (
        <div key={feature} className={enabled ? 'text-green-600' : 'text-red-600'}>
          <strong>{feature}</strong>: {enabled ? '✓' : '✗'}
        </div>
      ))}
    </div>
  );
};
*/

// ============================================================================
// EXAMPLE 8: Real usage — canManagePnr inside the multi-PNR cart checkout
// (src/CartPage.jsx, GlobalCartView) — added 2026-09-22
// ============================================================================

/*
// The global cart can hold items from several different PNRs at once and settle
// them all with a single "Complete Payment" click. Rather than gating the whole
// batch on one permission check, canManagePnr is called separately for EACH
// PNR group in the batch — a PNR the current user isn't allowed to manage is
// skipped (and reported back to the user), while every other PNR in the same
// checkout still goes through:

import { canManagePnr } from './utils/auth';

const handleCompletePayment = async () => {
  const processedCodes = [];
  const skippedCodes = [];

  for (const code of selectedGroupCodes) {
    const groupPnrData = pnrDataByCode[code];

    if (!groupPnrData) { skippedCodes.push(`${code} (still loading)`); continue; }

    // Same canManagePnr(user, pnr) function used everywhere else in the app —
    // just called once per PNR group instead of once for the whole cart.
    if (!canManagePnr(user, groupPnrData)) {
      skippedCodes.push(`${code} (no permission)`);
      continue; // <-- skip this PNR only; the loop keeps going for the rest
    }

    // ...apply ticket/ancillary patch, save PNR, create any Add-Flight child PNRs...
    processedCodes.push(code);
  }

  // Reported to the user so a partially-authorized batch is never silent:
  // "PNRs paid (N): ...", "Skipped: CODE1 (no permission), CODE2 (still loading)"
};

// Takeaway for anywhere you add a batch/bulk operation over multiple PNRs:
// don't let one canManagePnr(user, pnr) === false short-circuit the whole
// operation. Check permission per-record inside the loop, collect the ones
// that failed, and surface that list to the user instead of failing silently
// or rejecting records the user DID have permission for.
*/

// ============================================================================
// MODIFYING api.js FOR RBAC
// ============================================================================

/*
// Enhanced API call with automatic RBAC filtering

export const getPnrsWithRbac = async (user) => {
  try {
    const allPnrs = await getPnrs();
    // Automatically apply RBAC filtering
    return filterPnrsByAccess(allPnrs, user);
  } catch (error) {
    console.error('Error:', error);
    return [];
  }
};

// Wrapper for create operations ensuring proper ownership

export const createPnrWithOwnership = async (pnrData, user) => {
  // Add ownership fields automatically
  const enrichedData = {
    ...pnrData,
    agencyId: user?.agencyId || null,
    corporateId: user?.corporateId || null,
  };
  
  return await createPnr(enrichedData);
};
*/

// ============================================================================
// NEXT STEPS FOR FULL RBAC IMPLEMENTATION
// ============================================================================

/*
 * 1. Modify existing components:
 *    - Dashboard: Check permissions for quick actions
 *    - BookingManagement: Control edit/delete based on access
 *    - SearchPage: Auto-filter results based on user role
 *    - CashboxManagement: Only show to ADMIN/SALES
 *    - CustomerProfiles: Filter customers by access
 *    - QuickSaleTerminal: Restrict features by role
 * 
 * 2. Add RBAC to API layer:
 *    - Create wrapper functions that filter data
 *    - Add ownership fields to PNR create operations
 *    - Validate user access in create/update operations
 * 
 * 3. Update Header component:
 *    - Show user role badge
 *    - Conditionally show navigation items
 *    - Add role switcher (for demo purposes)
 * 
 * 4. Implement audit logging:
 *    - Log all create/update/delete operations
 *    - Track who changed what and when
 *    - Create audit reports
 * 
 * 5. Add additional features:
 *    - User suspension/deactivation
 *    - Password reset flow
 *    - Session management
 *    - Two-factor authentication
 *    - Permission audit trail
 */
