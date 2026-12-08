/**
 * RBAC Protected Component
 * Shows different UI based on user permissions
 */

import React from 'react';
import { AlertCircle, Lock } from 'lucide-react';
import { useAuth } from '../utils/AuthContext';
import { hasPermission, hasFeatureAccess } from '../utils/auth';

export const RestrictedFeature = ({ 
  permission, 
  feature,
  fallback = null, 
  children,
  message = "You don't have access to this feature"
}) => {
  const { user } = useAuth();
  
  // Check permission-based access
  if (permission && !hasPermission(user, permission)) {
    if (fallback) return fallback;
    
    return (
      <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg flex items-start gap-3 my-4">
        <Lock size={18} className="text-yellow-600 flex-shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-yellow-800">Access Restricted</p>
          <p className="text-sm text-yellow-700 mt-1">{message}</p>
        </div>
      </div>
    );
  }
  
  // Check feature-based access
  if (feature && !hasFeatureAccess(user, feature)) {
    if (fallback) return fallback;
    
    return (
      <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg flex items-start gap-3 my-4">
        <Lock size={18} className="text-yellow-600 flex-shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-yellow-800">Access Restricted</p>
          <p className="text-sm text-yellow-700 mt-1">{message}</p>
        </div>
      </div>
    );
  }
  
  return <>{children}</>;
};

export const AccessNotice = ({ user, message = null }) => {
  if (!user) return null;

  const defaultMessages = {
    AGENCY: "You can only view and manage your own bookings and customers",
    CORPORATE: "You can only view and manage your organization's bookings",
    SALES: "You have full access to all bookings and customers",
    ADMIN: "You have administrative access to the system"
  };

  return (
    <div className={`p-4 border rounded-lg flex items-start gap-3 mb-4 ${
      user.role === 'AGENCY' || user.role === 'CORPORATE'
        ? 'bg-blue-50 border-blue-200'
        : 'bg-gray-50 border-gray-200'
    }`}>
      <AlertCircle size={18} className={
        user.role === 'AGENCY' || user.role === 'CORPORATE'
          ? 'text-blue-600'
          : 'text-gray-600'
      } />
      <div>
        <p className={`font-semibold ${
          user.role === 'AGENCY' || user.role === 'CORPORATE'
            ? 'text-blue-800'
            : 'text-gray-800'
        }`}>
          {user.role === 'AGENCY' ? '🏢 Agency Portal' : 
           user.role === 'CORPORATE' ? '🏭 Corporate Portal' :
           user.role === 'SALES' ? '👤 Sales Staff' :
           '👨‍💼 Admin Access'}
        </p>
        <p className={`text-sm mt-1 ${
          user.role === 'AGENCY' || user.role === 'CORPORATE'
            ? 'text-blue-700'
            : 'text-gray-700'
        }`}>
          {message || defaultMessages[user.role]}
        </p>
      </div>
    </div>
  );
};

export const PermissionBadge = ({ user }) => {
  if (!user) return null;

  const roleColors = {
    ADMIN: 'bg-red-100 text-red-700',
    SALES: 'bg-blue-100 text-blue-700',
    AGENCY: 'bg-purple-100 text-purple-700',
    CORPORATE: 'bg-indigo-100 text-indigo-700'
  };

  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${roleColors[user.role] || 'bg-gray-100 text-gray-700'}`}>
      {user.role}
    </span>
  );
};

export const ConditionalFeature = ({ 
  show = true, 
  fallbackMessage = null,
  children 
}) => {
  if (!show) {
    if (fallbackMessage) {
      return (
        <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-600">
          {fallbackMessage}
        </div>
      );
    }
    return null;
  }

  return <>{children}</>;
};
