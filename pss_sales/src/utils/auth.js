/**
 * Authentication and Authorization Utilities
 * Handles user roles, permissions, and access control
 */

// Role Definitions
export const ROLES = {
  ADMIN: 'ADMIN',           // Full system access
  SALES: 'SALES',           // Original sales staff
  AGENCY: 'AGENCY',         // Agency account (limited to own bookings)
  CORPORATE: 'CORPORATE',   // Corporate account (limited to own bookings)
};

// Feature Definitions - Specific functionalities within Sales Module
export const FEATURES = {
  // Booking Features
  CREATE_BOOKING: 'CREATE_BOOKING',           // Can create new bookings
  CREATE_GROUP_PNR: 'CREATE_GROUP_PNR',       // Can create group PNRs (blocked for agencies by default)
  VIEW_BOOKINGS: 'VIEW_BOOKINGS',             // Can view bookings
  MANAGE_BOOKINGS: 'MANAGE_BOOKINGS',         // Can modify existing bookings
  ADD_TICKET: 'ADD_TICKET',                   // Can add tickets to existing PNRs
  
  // Customer Features
  VIEW_CUSTOMERS: 'VIEW_CUSTOMERS',           // Can view customer list
  CREATE_CUSTOMER: 'CREATE_CUSTOMER',         // Can create new customers
  MANAGE_CUSTOMERS: 'MANAGE_CUSTOMERS',       // Can edit customer details
  
  // CRM & Reporting
  CRM_TRACKING: 'CRM_TRACKING',               // Can access CRM tracking
  VIEW_REPORTS: 'VIEW_REPORTS',               // Can view reports
  
  // Financial
  MANAGE_CASHBOX: 'MANAGE_CASHBOX',           // Can manage cashbox/payments
  
  // Quick Sale
  QUICK_SALE_TERMINAL: 'QUICK_SALE_TERMINAL', // Can access quick sale terminal
  
  // Search
  GLOBAL_SEARCH: 'GLOBAL_SEARCH',             // Can access global PNR search
};

// Default Feature Access for Agencies/Corporates
export const DEFAULT_AGENCY_FEATURES = [
  FEATURES.CREATE_BOOKING,
  FEATURES.VIEW_BOOKINGS,
  FEATURES.MANAGE_BOOKINGS,
  FEATURES.CREATE_CUSTOMER,
  FEATURES.VIEW_CUSTOMERS,
  FEATURES.VIEW_REPORTS,
  // Note: CREATE_GROUP_PNR, MANAGE_CASHBOX, CRM_TRACKING are NOT included by default
];

// Permission Definitions
export const PERMISSIONS = {
  // PNR/Booking Operations
  CREATE_PNR: 'CREATE_PNR',
  VIEW_ALL_PNRS: 'VIEW_ALL_PNRS',
  VIEW_OWN_PNRS: 'VIEW_OWN_PNRS',
  UPDATE_PNR: 'UPDATE_PNR',
  DELETE_PNR: 'DELETE_PNR',
  CREATE_GROUP_PNR: 'CREATE_GROUP_PNR',
  
  // Customer Management
  VIEW_ALL_CUSTOMERS: 'VIEW_ALL_CUSTOMERS',
  VIEW_OWN_CUSTOMERS: 'VIEW_OWN_CUSTOMERS',
  CREATE_CUSTOMER: 'CREATE_CUSTOMER',
  UPDATE_CUSTOMER: 'UPDATE_CUSTOMER',
  DELETE_CUSTOMER: 'DELETE_CUSTOMER',
  
  // Cashbox/Financial
  MANAGE_CASHBOX: 'MANAGE_CASHBOX',
  VIEW_TRANSACTIONS: 'VIEW_TRANSACTIONS',
  
  // Agency Management (Admin only)
  MANAGE_AGENCIES: 'MANAGE_AGENCIES',
  MANAGE_CORPORATES: 'MANAGE_CORPORATES',
  MANAGE_USERS: 'MANAGE_USERS',
  
  // Reporting
  VIEW_ALL_REPORTS: 'VIEW_ALL_REPORTS',
  VIEW_OWN_REPORTS: 'VIEW_OWN_REPORTS',
};

// Role-Permission Mapping
export const ROLE_PERMISSIONS = {
  [ROLES.ADMIN]: [
    PERMISSIONS.CREATE_PNR,
    PERMISSIONS.VIEW_ALL_PNRS,
    PERMISSIONS.UPDATE_PNR,
    PERMISSIONS.DELETE_PNR,
    PERMISSIONS.CREATE_GROUP_PNR,
    PERMISSIONS.VIEW_ALL_CUSTOMERS,
    PERMISSIONS.CREATE_CUSTOMER,
    PERMISSIONS.UPDATE_CUSTOMER,
    PERMISSIONS.DELETE_CUSTOMER,
    PERMISSIONS.MANAGE_CASHBOX,
    PERMISSIONS.VIEW_TRANSACTIONS,
    PERMISSIONS.MANAGE_AGENCIES,
    PERMISSIONS.MANAGE_CORPORATES,
    PERMISSIONS.MANAGE_USERS,
    PERMISSIONS.VIEW_ALL_REPORTS,
  ],
  
  [ROLES.SALES]: [
    PERMISSIONS.CREATE_PNR,
    PERMISSIONS.VIEW_ALL_PNRS,
    PERMISSIONS.UPDATE_PNR,
    PERMISSIONS.DELETE_PNR,
    PERMISSIONS.VIEW_ALL_CUSTOMERS,
    PERMISSIONS.CREATE_CUSTOMER,
    PERMISSIONS.UPDATE_CUSTOMER,
    PERMISSIONS.MANAGE_CASHBOX,
    PERMISSIONS.VIEW_TRANSACTIONS,
    PERMISSIONS.VIEW_ALL_REPORTS,
  ],
  
  [ROLES.AGENCY]: [
    PERMISSIONS.CREATE_PNR,
    PERMISSIONS.VIEW_OWN_PNRS,
    PERMISSIONS.UPDATE_PNR,
    PERMISSIONS.VIEW_OWN_CUSTOMERS,
    PERMISSIONS.CREATE_CUSTOMER,
    PERMISSIONS.UPDATE_CUSTOMER,
    PERMISSIONS.VIEW_OWN_REPORTS,
  ],
  
  [ROLES.CORPORATE]: [
    PERMISSIONS.CREATE_PNR,
    PERMISSIONS.VIEW_OWN_PNRS,
    PERMISSIONS.UPDATE_PNR,
    PERMISSIONS.VIEW_OWN_CUSTOMERS,
    PERMISSIONS.VIEW_OWN_REPORTS,
  ],
};

/**
 * Check if user has permission
 */
export const hasPermission = (user, permission) => {
  if (!user || !user.role) return false;
  const permissions = ROLE_PERMISSIONS[user.role] || [];
  return permissions.includes(permission);
};

/**
 * Check if user has any of the given permissions
 */
export const hasAnyPermission = (user, permissions) => {
  return permissions.some(perm => hasPermission(user, perm));
};

/**
 * Check if user has all of the given permissions
 */
export const hasAllPermissions = (user, permissions) => {
  return permissions.every(perm => hasPermission(user, perm));
};

/**
 * Get user's accessible PNRs based on role
 */
export const filterPnrsByAccess = (pnrs, user) => {
  if (!user) return [];
  
  // Admin and Sales can see all PNRs
  if (hasPermission(user, PERMISSIONS.VIEW_ALL_PNRS)) {
    return pnrs;
  }
  
  // Agency/Corporate can only see their own PNRs
  if (hasPermission(user, PERMISSIONS.VIEW_OWN_PNRS)) {
    return pnrs.filter(pnr => pnr.agencyId === user.agencyId || pnr.corporateId === user.corporateId);
  }
  
  return [];
};

/**
 * Get user's accessible customers based on role
 */
export const filterCustomersByAccess = (customers, user) => {
  if (!user) return [];
  
  // Admin and Sales can see all customers
  if (hasPermission(user, PERMISSIONS.VIEW_ALL_CUSTOMERS)) {
    return customers;
  }
  
  // Agency/Corporate can only see their own customers
  if (hasPermission(user, PERMISSIONS.VIEW_OWN_CUSTOMERS)) {
    return customers.filter(customer => 
      customer.agencyId === user.agencyId || customer.corporateId === user.corporateId
    );
  }
  
  return [];
};

/**
 * Check if user can manage/edit a specific PNR
 */
export const canManagePnr = (user, pnr) => {
  if (!user || !pnr) return false;
  
  // Admin always can
  if (user.role === ROLES.ADMIN) return true;
  
  // Sales always can
  if (user.role === ROLES.SALES) return true;
  
  // Agency/Corporate can only if it's their PNR AND have permission
  if (user.role === ROLES.AGENCY || user.role === ROLES.CORPORATE) {
    const isOwnPnr = pnr.agencyId === user.agencyId || pnr.corporateId === user.corporateId;
    return isOwnPnr && hasFeatureAccess(user, FEATURES.MANAGE_BOOKINGS);
  }
  
  return false;
};

/**
 * Check if user has access to a specific feature
 */
export const hasFeatureAccess = (user, feature) => {
  if (!user) return false;
  
  // Admin has all features
  if (user.role === ROLES.ADMIN) return true;
  
  // Sales has all features
  if (user.role === ROLES.SALES) return true;
  
  // Agency/Corporate check their assigned features
  if (user.role === ROLES.AGENCY || user.role === ROLES.CORPORATE) {
    const features = user.features || DEFAULT_AGENCY_FEATURES;
    return features.includes(feature);
  }
  
  return false;
};

/**
 * Check if user has multiple feature access
 */
export const hasAllFeaturesAccess = (user, features) => {
  return features.every(feature => hasFeatureAccess(user, feature));
};

/**
 * Check if user has any of the given features
 */
export const hasAnyFeatureAccess = (user, features) => {
  return features.some(feature => hasFeatureAccess(user, feature));
};

/**
 * Check if user is admin
 */
export const isAdmin = (user) => user?.role === ROLES.ADMIN;

/**
 * Check if user is sales staff
 */
export const isSales = (user) => user?.role === ROLES.SALES;

/**
 * Check if user is agency/corporate
 */
export const isAgencyOrCorporate = (user) => 
  user?.role === ROLES.AGENCY || user?.role === ROLES.CORPORATE;

/**
 * Check if user can create group PNR
 */
export const canCreateGroupPnr = (user) => {
  if (!user) return false;
  // Admin and Sales can create group PNRs
  if (user.role === ROLES.ADMIN || user.role === ROLES.SALES) return true;
  // Agencies/Corporates only if explicitly granted
  if (user.role === ROLES.AGENCY || user.role === ROLES.CORPORATE) {
    return hasFeatureAccess(user, FEATURES.CREATE_GROUP_PNR);
  }
  return false;
};
