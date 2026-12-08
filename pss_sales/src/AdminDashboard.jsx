import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from './components/Header';
import { Trash2, Edit3, Plus, LogOut, Users, Building2, CheckCircle, XCircle, AlertCircle, Eye, EyeOff, ArrowLeft, Check } from 'lucide-react';
import { getAgencies, getCorporates, createAgency, createCorporate, updateAgency, updateCorporate, deleteAgency, deleteCorporate } from './services/api';
import { useAuth } from './utils/AuthContext';
import { FEATURES } from './utils/auth';

const AdminDashboard = ({ onBack }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('agencies');
  const [agencies, setAgencies] = useState([]);
  const [corporates, setCorporates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [formTab, setFormTab] = useState(1); // Multi-tab form state

  // Feature descriptions
  const featureDescriptions = {
    [FEATURES.CREATE_BOOKING]: { label: 'Create Booking', description: 'Can create new flight bookings' },
    [FEATURES.CREATE_GROUP_PNR]: { label: 'Create Group PNR', description: 'Can create group bookings (admin/sales only by default)' },
    [FEATURES.VIEW_BOOKINGS]: { label: 'View Bookings', description: 'Can view booking list and details' },
    [FEATURES.MANAGE_BOOKINGS]: { label: 'Manage Bookings', description: 'Can modify and update existing bookings' },
    [FEATURES.ADD_TICKET]: { label: 'Add Ticket', description: 'Can add tickets to existing PNRs' },
    [FEATURES.VIEW_CUSTOMERS]: { label: 'View Customers', description: 'Can view customer list' },
    [FEATURES.CREATE_CUSTOMER]: { label: 'Create Customer', description: 'Can create new customer records' },
    [FEATURES.MANAGE_CUSTOMERS]: { label: 'Manage Customers', description: 'Can edit customer details' },
    [FEATURES.CRM_TRACKING]: { label: 'CRM Tracking', description: 'Can access CRM tracking features' },
    [FEATURES.VIEW_REPORTS]: { label: 'View Reports', description: 'Can generate and view reports' },
    [FEATURES.MANAGE_CASHBOX]: { label: 'Manage Cashbox', description: 'Can manage payments and cashbox' },
    [FEATURES.QUICK_SALE_TERMINAL]: { label: 'Quick Sale Terminal', description: 'Can access quick sale features' },
    [FEATURES.GLOBAL_SEARCH]: { label: 'Global Search', description: 'Can search across all bookings' },
  };

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    country: '',
    iataCode: '',
    contactPerson: '',
    username: '',
    password: '',
    status: 'ACTIVE',
    features: [],
  });

  // Load data
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [agenciesData, corporatesData] = await Promise.all([
        getAgencies(),
        getCorporates(),
      ]);
      setAgencies(agenciesData || []);
      setCorporates(corporatesData || []);
    } catch (err) {
      console.error('Error loading data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddNew = () => {
    // Default features for agencies/corporates
    const defaultFeatures = [
      FEATURES.CREATE_BOOKING,
      FEATURES.VIEW_BOOKINGS,
      FEATURES.MANAGE_BOOKINGS,
      FEATURES.CREATE_CUSTOMER,
      FEATURES.VIEW_CUSTOMERS,
      FEATURES.VIEW_REPORTS,
    ];

    setFormData({
      name: '',
      email: '',
      phone: '',
      address: '',
      city: '',
      country: '',
      iataCode: '',
      contactPerson: '',
      username: '',
      password: '',
      status: 'ACTIVE',
      features: defaultFeatures,
    });
    setEditingId(null);
    setFormTab(1);
    setShowForm(true);
  };

  const handleEdit = (item) => {
    setFormData({
      ...item,
      features: item.features || [],
    });
    setEditingId(item.id);
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      if (activeTab === 'agencies') {
        if (editingId) {
          await updateAgency(editingId, formData);
        } else {
          await createAgency(formData);
        }
        await loadData();
      } else {
        if (editingId) {
          await updateCorporate(editingId, formData);
        } else {
          await createCorporate(formData);
        }
        await loadData();
      }

      setShowForm(false);
      setFormData({});
    } catch (err) {
      console.error('Error saving:', err);
      alert('Error: ' + err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this?')) return;

    try {
      if (activeTab === 'agencies') {
        await deleteAgency(id);
      } else {
        await deleteCorporate(id);
      }
      await loadData();
    } catch (err) {
      console.error('Error deleting:', err);
      alert('Error: ' + err.message);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const data = activeTab === 'agencies' ? agencies : corporates;
  const itemLabel = activeTab === 'agencies' ? 'Agency' : 'Corporate';

  return (
    <div className="min-h-screen bg-gray-50 theme-container relative overflow-hidden">
      <div className="theme-ambient"><span /><span /><span /></div>
      <div className="bg-white/80 backdrop-blur-md border-b border-gray-200 sticky top-0 z-40">
        <div className="container mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            {onBack && (
              <button
                onClick={onBack}
                className="flex items-center gap-2 px-3 py-1.5 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                title="Back to Sales Dashboard"
              >
                <ArrowLeft size={18} />
                <span className="text-sm font-medium">Back</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs text-gray-500">
              Welcome, <span className="font-semibold text-gray-900">{user?.name}</span>
            </span>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg transition-colors text-sm font-medium"
            >
              <LogOut size={16} />
              Logout
            </button>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-6 py-8 relative z-10">
        {/* Page header - Redesigned to match Dashboard theme */}
        <div className="mb-7 rounded-2xl overflow-hidden relative header-wave-container" style={{ background: 'var(--dash-header)' }}>
          <div className="px-8 py-10 relative z-10">
            <div className="flex items-center gap-2 mb-3">
              <div className="flex items-center bg-white/20 backdrop-blur-md py-1 px-3 gap-1.5 rounded-full border border-white/30">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse"></div>
                <span className="text-white/90 text-[10px] font-bold uppercase tracking-wider">
                  Admin Control
                </span>
              </div>
            </div>
            <h1 className="text-3xl font-black text-white">Agency & Corporate Management</h1>
            <p className="text-white/70 text-sm mt-1 max-w-lg">
              Manage agencies, corporates, and their access levels across the system.
            </p>
          </div>
        </div>
        {/* Tabs */}
        <div className="flex gap-4 mb-8 border-b border-gray-200">
          <button
            onClick={() => setActiveTab('agencies')}
            className={`px-4 py-3 font-medium border-b-2 transition-colors ${activeTab === 'agencies'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-600 hover:text-gray-900'
              }`}
          >
            <div className="flex items-center gap-2">
              <Building2 size={18} />
              Agencies ({agencies.length})
            </div>
          </button>
          <button
            onClick={() => setActiveTab('corporates')}
            className={`px-4 py-3 font-medium border-b-2 transition-colors ${activeTab === 'corporates'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-600 hover:text-gray-900'
              }`}
          >
            <div className="flex items-center gap-2">
              <Users size={18} />
              Corporates ({corporates.length})
            </div>
          </button>
        </div>

        {/* Action Button */}
        <div className="mb-6">
          <button
            onClick={handleAddNew}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded-lg transition-colors"
          >
            <Plus size={18} />
            Create New {itemLabel}
          </button>
        </div>

        {/* Form Modal - Tabbed Interface */}
        {showForm && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg max-w-3xl w-full max-h-[95vh] overflow-hidden flex flex-col">
              {/* Header */}
              <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                <h3 className="text-lg font-bold text-gray-900">
                  {editingId ? `Edit ${itemLabel}` : `Create New ${itemLabel}`}
                </h3>
                <button
                  onClick={() => setShowForm(false)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  ✕
                </button>
              </div>

              {/* Tabs Navigation */}
              <div className="border-b border-gray-200 px-6 flex gap-2 bg-gray-50 overflow-x-auto">
                {[1, 2, 3, 4, 5, 6].map((tab) => {
                  const tabLabels = {
                    1: '📋 Main Information',
                    2: '👤 Contact Info',
                    3: '🏠 Address',
                    4: '💼 Management',
                    5: '🔐 Login',
                    6: '🎯 Access Permissions',
                  };
                  return (
                    <button
                      key={tab}
                      onClick={() => setFormTab(tab)}
                      className={`px-4 py-3 whitespace-nowrap text-sm font-medium border-b-2 transition-colors ${formTab === tab
                          ? 'border-blue-500 text-blue-600 bg-white'
                          : 'border-transparent text-gray-600 hover:text-gray-900'
                        }`}
                    >
                      {tabLabels[tab]}
                    </button>
                  );
                })}
              </div>

              {/* Form Content */}
              <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 p-4">
                {/* Tab 1: Main Information */}
                {formTab === 1 && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-bold text-gray-900 mb-2">📋 Main Company Information</h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Agency Name *</label>
                        <input
                          type="text"
                          required
                          value={formData.name}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="Your company name"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">IATA Code {activeTab === 'agencies' && '(if applicable)'}</label>
                        <input
                          type="text"
                          value={formData.iataCode}
                          onChange={(e) => setFormData({ ...formData, iataCode: e.target.value.toUpperCase() })}
                          className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="e.g., ABC123"
                          maxLength="6"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">E-mail *</label>
                        <input
                          type="email"
                          required
                          value={formData.email}
                          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                          className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="contact@company.com"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Office Phone Number</label>
                        <input
                          type="tel"
                          value={formData.phone}
                          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                          className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="+880..."
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">City</label>
                        <input
                          type="text"
                          value={formData.city}
                          onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                          className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="Dhaka"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Country</label>
                        <input
                          type="text"
                          value={formData.country}
                          onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                          className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="Bangladesh"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Tab 2: Contact Information */}
                {formTab === 2 && (
                  <div className="space-y-4">
                    <h4 className="text-sm font-bold text-gray-900 mb-4">👤 Main Contact</h4>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Contact Person *</label>
                        <input
                          type="text"
                          required
                          value={formData.contactPerson}
                          onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="Primary contact name"
                        />
                      </div>
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                        <p className="text-sm text-blue-700">
                          <strong>Note:</strong> Additional contact fields can be added here for better communication and support management.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Tab 3: Address Information */}
                {formTab === 3 && (
                  <div className="space-y-4">
                    <h4 className="text-sm font-bold text-gray-900 mb-4">🏠 Address Information</h4>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Full Address</label>
                        <textarea
                          value={formData.address}
                          onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="Complete address"
                          rows="3"
                        />
                      </div>
                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                        <p className="text-sm text-gray-600">
                          <strong>City:</strong> {formData.city || '(not set)'}
                        </p>
                        <p className="text-sm text-gray-600">
                          <strong>Country:</strong> {formData.country || '(not set)'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Tab 4: Management Information */}
                {formTab === 4 && (
                  <div className="space-y-4">
                    <h4 className="text-sm font-bold text-gray-900 mb-4">💼 Management Information</h4>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                        <select
                          value={formData.status}
                          onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          <option value="ACTIVE">Active</option>
                          <option value="INACTIVE">Inactive</option>
                          <option value="SUSPENDED">Suspended</option>
                        </select>
                      </div>
                      <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                        <p className="text-sm text-green-700">
                          <strong>Active Status:</strong> The {itemLabel.toLowerCase()} will be able to create bookings and access all features.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Tab 5: Login Credentials */}
                {formTab === 5 && (
                  <div className="space-y-4">
                    <h4 className="text-sm font-bold text-gray-900 mb-4">🔐 Login Credentials</h4>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Username *</label>
                        <input
                          type="text"
                          required
                          value={formData.username}
                          onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="Unique username"
                          disabled={!!editingId}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Password *</label>
                        <div className="relative">
                          <input
                            type={showPassword ? 'text' : 'password'}
                            required={!editingId}
                            value={formData.password}
                            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Secure password"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-2.5 text-gray-500"
                          >
                            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                          </button>
                        </div>
                      </div>
                      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                        <p className="text-sm text-yellow-700">
                          <strong>Security Tip:</strong> Use a strong password with at least 8 characters including numbers and symbols.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Tab 6: Access Permissions */}
                {formTab === 6 && (
                  <div className="space-y-4">
                    <h4 className="text-sm font-bold text-gray-900 mb-4">🎯 Access Permissions</h4>
                    <p className="text-sm text-gray-600 mb-4">
                      Select which features this {itemLabel.toLowerCase()} can use:
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-96 overflow-y-auto">
                      {Object.values(FEATURES).map((feature) => {
                        const desc = featureDescriptions[feature];
                        const isEnabled = formData.features?.includes(feature);

                        return (
                          <div
                            key={feature}
                            onClick={() => {
                              if (formData.features?.includes(feature)) {
                                setFormData({
                                  ...formData,
                                  features: formData.features.filter(f => f !== feature)
                                });
                              } else {
                                setFormData({
                                  ...formData,
                                  features: [...(formData.features || []), feature]
                                });
                              }
                            }}
                            className={`p-3 border-2 rounded-lg cursor-pointer transition-all ${isEnabled
                                ? 'border-blue-500 bg-blue-50'
                                : 'border-gray-200 bg-white hover:border-gray-300'
                              }`}
                          >
                            <div className="flex items-start gap-2">
                              <div className={`mt-1 w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 ${isEnabled
                                  ? 'bg-blue-500 border-blue-500'
                                  : 'border-gray-300'
                                }`}>
                                {isEnabled && <Check size={14} className="text-white" />}
                              </div>
                              <div>
                                <p className="text-sm font-semibold text-gray-900">{desc.label}</p>
                                <p className="text-xs text-gray-600 mt-0.5">{desc.description}</p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </form>

              {/* Footer Navigation & Buttons */}
              <div className="border-t border-gray-200 bg-gray-50 px-6 py-4 flex gap-3 justify-between items-center">
                <div className="flex gap-2">
                  {formTab > 1 && (
                    <button
                      type="button"
                      onClick={() => setFormTab(formTab - 1)}
                      className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100"
                    >
                      ← Previous
                    </button>
                  )}
                  {formTab < 6 && (
                    <button
                      type="button"
                      onClick={() => setFormTab(formTab + 1)}
                      className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100"
                    >
                      Next →
                    </button>
                  )}
                </div>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSubmit}
                    type="button"
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
                  >
                    {editingId ? 'Update' : 'Create'} {itemLabel}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Loading...</div>
          ) : data.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              No {itemLabel.toLowerCase()}s created yet. Click "Create New {itemLabel}" to get started.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3 text-left font-semibold text-gray-700">Name</th>
                    <th className="px-6 py-3 text-left font-semibold text-gray-700">Email</th>
                    <th className="px-6 py-3 text-left font-semibold text-gray-700">Phone</th>
                    <th className="px-6 py-3 text-left font-semibold text-gray-700">City</th>
                    <th className="px-6 py-3 text-left font-semibold text-gray-700">Features</th>
                    <th className="px-6 py-3 text-left font-semibold text-gray-700">Status</th>
                    <th className="px-6 py-3 text-left font-semibold text-gray-700">Created</th>
                    <th className="px-6 py-3 text-left font-semibold text-gray-700">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {data.map((item) => (
                    <tr key={item.id} className="hover:bg-gray-50">
                      <td className="px-6 py-3 font-medium text-gray-900">{item.name}</td>
                      <td className="px-6 py-3 text-gray-600">{item.email}</td>
                      <td className="px-6 py-3 text-gray-600">{item.phone}</td>
                      <td className="px-6 py-3 text-gray-600">{item.city}</td>
                      <td className="px-6 py-3">
                        <div className="flex flex-wrap gap-1">
                          {item.features && item.features.length > 0 ? (
                            item.features.slice(0, 3).map(f => (
                              <span key={f} className="inline-block px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded">
                                {featureDescriptions[f]?.label || f}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-gray-500">No features</span>
                          )}
                          {item.features && item.features.length > 3 && (
                            <span className="inline-block px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded">
                              +{item.features.length - 3} more
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-3">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${item.status === 'ACTIVE'
                            ? 'bg-green-50 text-green-700'
                            : item.status === 'INACTIVE'
                              ? 'bg-gray-50 text-gray-700'
                              : 'bg-red-50 text-red-700'
                          }`}>
                          {item.status === 'ACTIVE' && <CheckCircle size={14} />}
                          {item.status === 'INACTIVE' && <AlertCircle size={14} />}
                          {item.status === 'SUSPENDED' && <XCircle size={14} />}
                          {item.status}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-gray-600 text-xs">
                        {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '-'}
                      </td>
                      <td className="px-6 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleEdit(item)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded"
                          >
                            <Edit3 size={16} />
                          </button>
                          <button
                            onClick={() => handleDelete(item.id)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
