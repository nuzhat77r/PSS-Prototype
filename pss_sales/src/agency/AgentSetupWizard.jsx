import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  LogOut, CheckCircle, Clock, AlertCircle, FileText, User, MapPin, 
  CreditCard, Settings, PlusCircle, ArrowRight, ChevronLeft, Home,
  Package, Zap, BarChart3 
} from 'lucide-react';
import { useAuth } from '../utils/AuthContext';
import Header from '../components/Header';

const AgentSetupWizard = ({ onBookingClick, onSearchClick, onCashboxClick }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [agencyData, setAgencyData] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [updatedFields, setUpdatedFields] = useState({});

  useEffect(() => {
    loadAgencyData();
  }, []);

  const loadAgencyData = () => {
    try {
      setLoading(true);
      const agencies = JSON.parse(localStorage.getItem('pss_agencies') || '[]');
      const agency = agencies.find(a => a.id === user?.agencyId);
      
      if (agency) {
        setAgencyData(agency);
        // Initialize updatedFields with existing data
        setUpdatedFields({
          address: agency.address || '',
          district: agency.district || '',
          city: agency.city || '',
          zipCode: agency.zipCode || '',
          country: agency.country || '',
          accountingCode: agency.accountingCode || '',
          paymentMode: agency.paymentMode || '',
          billingChannel: agency.billingChannel || '',
          insuranceCompany: agency.insuranceCompany || '',
          insuranceAmount: agency.insuranceAmount || '',
          reportingFrequency: agency.reportingFrequency || '',
          comments: agency.comments || '',
        });
      }
    } catch (err) {
      console.error('Error loading agency data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const updateSetupStatus = (field, value) => {
    const updatedAgencies = JSON.parse(localStorage.getItem('pss_agencies') || '[]');
    const agencyIndex = updatedAgencies.findIndex(a => a.id === user?.agencyId);
    
    if (agencyIndex !== -1) {
      updatedAgencies[agencyIndex].setupStatus = {
        ...updatedAgencies[agencyIndex].setupStatus,
        [field]: value
      };
      
      // Check if all completed
      const allCompleted = Object.entries(updatedAgencies[agencyIndex].setupStatus)
        .filter(([k]) => k !== 'all_completed')
        .every(([, v]) => v === true);
      
      updatedAgencies[agencyIndex].setupStatus.all_completed = allCompleted;
      updatedAgencies[agencyIndex] = {
        ...updatedAgencies[agencyIndex],
        ...updatedFields
      };
      
      localStorage.setItem('pss_agencies', JSON.stringify(updatedAgencies));
      setAgencyData(updatedAgencies[agencyIndex]);
    }
  };

  const updateAgencyField = (field, value) => {
    setUpdatedFields(prev => ({ ...prev, [field]: value }));
    
    const updatedAgencies = JSON.parse(localStorage.getItem('pss_agencies') || '[]');
    const agencyIndex = updatedAgencies.findIndex(a => a.id === user?.agencyId);
    
    if (agencyIndex !== -1) {
      updatedAgencies[agencyIndex][field] = value;
      localStorage.setItem('pss_agencies', JSON.stringify(updatedAgencies));
      setAgencyData(updatedAgencies[agencyIndex]);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 bg-blue-100 rounded-full animate-spin mb-4">
            <div className="w-8 h-8 bg-blue-500 rounded-full"></div>
          </div>
          <p className="text-gray-600">Loading your setup portal...</p>
        </div>
      </div>
    );
  }

  if (!agencyData) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header onSearchClick={onSearchClick} onBookingClick={onBookingClick} onCashboxClick={onCashboxClick} activeTab="agency-setup" />
        <div className="container mx-auto px-6 py-12 text-center">
          <AlertCircle size={48} className="text-red-600 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Agency Not Found</h2>
          <p className="text-gray-600">Could not load your agency information.</p>
        </div>
      </div>
    );
  }

  const setupStatus = agencyData.setupStatus || {};
  const completionPercentage = Math.round(
    (Object.entries(setupStatus)
      .filter(([k]) => k !== 'all_completed')
      .filter(([, v]) => v === true).length / 6) * 100
  );

  const setupTabs = [
    { id: 'overview', label: 'Setup Overview', icon: Home },
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'documents', label: 'Documents', icon: FileText },
    { id: 'address', label: 'Address', icon: MapPin },
    { id: 'financial', label: 'Financial', icon: CreditCard },
    { id: 'management', label: 'Management', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-gray-50/60 pb-24 theme-container relative overflow-hidden">
      <div className="theme-ambient"><span /><span /><span /></div>
      <Header onSearchClick={onSearchClick} onBookingClick={onBookingClick} onCashboxClick={onCashboxClick} activeTab="agency-setup" />

      <main className="container py-8 relative z-10">
        {/* Page header - Redesigned to match Dashboard theme */}
        <div className="mb-7 rounded-2xl overflow-hidden relative header-wave-container" style={{ background: 'var(--dash-header)' }}>
          <div className="px-8 py-10 relative z-10">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center bg-white/20 backdrop-blur-md py-1 px-3 gap-1.5 rounded-full border border-white/30">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse"></div>
                <span className="text-white/90 text-[10px] font-bold uppercase tracking-wider">
                  Verification Portal
                </span>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-lg transition-colors text-sm"
              >
                <LogOut size={16} />
                Logout
              </button>
            </div>
            <h1 className="text-3xl font-black text-white">Agent Portal Setup</h1>
            <p className="text-white/70 text-sm mt-1 max-w-lg">
              Complete your agency profile, upload documents, and configure your settings to get full access.
            </p>

            {/* Progress Bar Integrated */}
            <div className="mt-8 max-w-md">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-white/80 uppercase tracking-widest">Setup Completion</span>
                <span className="text-xs font-black text-white">{completionPercentage}%</span>
              </div>
              <div className="w-full bg-white/10 rounded-full h-2 overflow-hidden border border-white/5">
                <div 
                  className={`h-full rounded-full transition-all duration-700 ${
                    completionPercentage === 100 ? 'bg-emerald-400' : 'bg-white'
                  }`}
                  style={{ width: `${completionPercentage}%`, boxShadow: '0 0 10px rgba(255,255,255,0.3)' }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="mb-8 flex items-center gap-2 overflow-x-auto pb-4 scrollbar-hide">
          {setupTabs.map((tab) => {
            const TabIcon = tab.icon;
            const isActive = activeTab === tab.id;
            const isCompleted = tab.id !== 'overview' && setupStatus[`${tab.id}_added`];
            
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl whitespace-nowrap transition-all text-sm font-bold border ${
                  isActive
                    ? 'bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-200'
                    : isCompleted
                    ? 'bg-white text-emerald-600 border-emerald-100'
                    : 'bg-white text-slate-500 border-slate-100 hover:border-slate-200 hover:bg-slate-50'
                }`}
              >
                <TabIcon size={16} />
                {tab.label}
                {isCompleted && <CheckCircle size={14} className="text-emerald-500" />}
              </button>
            );
          })}
        </div>

      {/* Main Content Area */}
      <div className="space-y-6">
        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Status Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { label: 'Profile', field: 'profile_completed', icon: User },
                { label: 'Documents', field: 'documents_submitted', icon: FileText },
                { label: 'Address', field: 'address_added', icon: MapPin },
                { label: 'Financial', field: 'financial_configured', icon: CreditCard },
                { label: 'Management', field: 'management_info', icon: Settings },
                { label: 'Additional Info', field: 'additional_info', icon: PlusCircle },
              ].map((item) => {
                const Icon = item.icon;
                const isComplete = setupStatus[item.field];
                return (
                  <div
                    key={item.field}
                    className={`p-4 rounded-lg border-2 transition-all cursor-pointer hover:shadow-md ${
                      isComplete
                        ? 'bg-green-50 border-green-200'
                        : 'bg-gray-50 border-gray-200 hover:border-blue-300'
                    }`}
                    onClick={() => {
                      if (item.field === 'profile_completed') setActiveTab('profile');
                      else if (item.field === 'documents_submitted') setActiveTab('documents');
                      else if (item.field === 'address_added') setActiveTab('address');
                      else if (item.field === 'financial_configured') setActiveTab('financial');
                      else if (item.field === 'management_info') setActiveTab('management');
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg ${isComplete ? 'bg-green-200' : 'bg-gray-200'}`}>
                          <Icon size={20} className={isComplete ? 'text-green-700' : 'text-gray-600'} />
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900">{item.label}</p>
                          <p className="text-xs text-gray-500">
                            {isComplete ? 'Completed' : 'Pending'}
                          </p>
                        </div>
                      </div>
                      {isComplete && <CheckCircle size={24} className="text-green-600" />}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Welcome Message */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
              <h3 className="font-bold text-blue-900 mb-2">Welcome to Your Agent Portal!</h3>
              <p className="text-blue-800 text-sm mb-4">
                Your agency account has been successfully created. To complete your setup and start using the portal, please fill in the information in each section below. Your sales team can track your progress in real-time.
              </p>
              <ul className="text-sm text-blue-800 space-y-2">
                <li>✓ Fill in your profile and basic information</li>
                <li>✓ Upload required documents for verification</li>
                <li>✓ Provide your business address and contact details</li>
                <li>✓ Configure financial and accounting preferences</li>
                <li>✓ Set up management and operational settings</li>
              </ul>
            </div>

            {/* Agency Info Card */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="font-bold text-gray-900 mb-4">Agency Information</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500 uppercase">Agency Name</p>
                  <p className="font-semibold text-gray-900">{agencyData.name}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase">Email</p>
                  <p className="font-semibold text-gray-900">{agencyData.email}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase">Phone</p>
                  <p className="font-semibold text-gray-900">{agencyData.phone}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase">Status</p>
                  <p className="font-semibold text-gray-900">{agencyData.status}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <div className="bg-white rounded-lg border border-gray-200 p-8 max-w-2xl">
            <div className="flex items-center gap-3 mb-6">
              <User size={24} className="text-blue-600" />
              <h2 className="text-2xl font-bold text-gray-900">Profile Information</h2>
            </div>
            
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Agency Name *</label>
                <input
                  type="text"
                  value={agencyData.name}
                  readOnly
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 font-semibold"
                />
                <p className="text-xs text-gray-500 mt-1">This is set by your sales team during agency creation</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Email</label>
                  <input
                    type="email"
                    value={agencyData.email}
                    readOnly
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Phone</label>
                  <input
                    type="text"
                    value={agencyData.phone}
                    readOnly
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-gray-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Contact Person</label>
                <input
                  type="text"
                  value={agencyData.owner || ''}
                  readOnly
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-gray-900"
                />
              </div>

              <div className="pt-4 border-t border-gray-200">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={setupStatus.profile_completed}
                    onChange={(e) => updateSetupStatus('profile_completed', e.target.checked)}
                    className="w-4 h-4 rounded"
                  />
                  <span className="text-sm font-medium text-gray-700">Mark as complete</span>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* Documents Tab */}
        {activeTab === 'documents' && (
          <AgentDocumentsTab
            agency={agencyData}
            setupStatus={setupStatus}
            onUpdateStatus={(value) => updateSetupStatus('documents_submitted', value)}
          />
        )}

        {/* Address Tab */}
        {activeTab === 'address' && (
          <AgentAddressTab
            updatedFields={updatedFields}
            updateAgencyField={updateAgencyField}
            setupStatus={setupStatus}
            onUpdateStatus={(value) => updateSetupStatus('address_added', value)}
          />
        )}

        {/* Financial Tab */}
        {activeTab === 'financial' && (
          <AgentFinancialTab
            updatedFields={updatedFields}
            updateAgencyField={updateAgencyField}
            setupStatus={setupStatus}
            onUpdateStatus={(value) => updateSetupStatus('financial_configured', value)}
          />
        )}

        {/* Management Tab */}
        {activeTab === 'management' && (
          <AgentManagementTab
            updatedFields={updatedFields}
            updateAgencyField={updateAgencyField}
            setupStatus={setupStatus}
            onUpdateStatus={(value) => updateSetupStatus('management_info', value)}
          />
        )}
      </div>
    </div>
  );
};

// Documents Tab Component
const AgentDocumentsTab = ({ agency, setupStatus, onUpdateStatus }) => {
  const requiredDocuments = agency.requiredDocuments || [];
  const submittedDocuments = agency.submittedDocuments || [];
  const [uploadedDocs, setUploadedDocs] = useState(submittedDocuments);

  const docCategories = [
    { group: 'Identity', docs: [
      { id: 'nic', title: 'National ID Card', icon: '🪪' },
      { id: 'passport', title: 'Passport', icon: '📘' },
      { id: 'agent-pic', title: 'Agent Photo', icon: '🖼' },
    ]},
    { group: 'Business', docs: [
      { id: 'trade', title: 'Trade License', icon: '🏢' },
      { id: 'tin', title: 'TIN Certificate', icon: '📄' },
      { id: 'bin', title: 'BIN Certificate', icon: '📋' },
      { id: 'dbid', title: 'DBID', icon: '💼' },
    ]},
    { group: 'Aviation', docs: [
      { id: 'cac', title: 'Civil Aviation Cert.', icon: '✈️' },
      { id: 'iata', title: 'IATA Certificate', icon: '🌐' },
    ]},
    { group: 'Agreement', docs: [
      { id: 'agreement', title: 'Agent Agreement', icon: '📝' },
      { id: 'office', title: 'Office Lease', icon: '🏠' },
      { id: 'refs', title: 'References', icon: '👥' },
    ]},
  ];

  const handleDocumentUpload = (docId) => {
    if (!uploadedDocs.includes(docId)) {
      setUploadedDocs([...uploadedDocs, docId]);
      const agencies = JSON.parse(localStorage.getItem('pss_agencies') || '[]');
      const agencyIndex = agencies.findIndex(a => a.id === agency.id);
      if (agencyIndex !== -1) {
        agencies[agencyIndex].submittedDocuments = [...uploadedDocs, docId];
        localStorage.setItem('pss_agencies', JSON.stringify(agencies));
      }
    }
  };

  const allRequiredUploaded = requiredDocuments.every(doc => uploadedDocs.includes(doc));

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-8 max-w-4xl">
      <div className="flex items-center gap-3 mb-6">
        <FileText size={24} className="text-blue-600" />
        <h2 className="text-2xl font-bold text-gray-900">Required Documents</h2>
      </div>

      <p className="text-gray-600 mb-6">Please upload all required documents below:</p>

      <div className="space-y-6">
        {docCategories.map((category) => (
          <div key={category.group}>
            <h3 className="font-semibold text-gray-900 mb-4 pb-2 border-b border-gray-200">{category.group}</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {category.docs.map((doc) => {
                const isRequired = requiredDocuments.includes(doc.id);
                const isUploaded = uploadedDocs.includes(doc.id);

                return (
                  <div key={doc.id}>
                    <button
                      onClick={() => handleDocumentUpload(doc.id)}
                      className={`w-full p-4 rounded-lg border-2 transition-all text-left ${
                        isUploaded
                          ? 'bg-green-50 border-green-300'
                          : isRequired
                          ? 'bg-orange-50 border-orange-300 hover:border-orange-500'
                          : 'bg-gray-50 border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="text-2xl mb-2">{doc.icon}</div>
                      <p className="font-medium text-gray-900 text-sm">{doc.title}</p>
                      {isRequired && !isUploaded && (
                        <p className="text-xs text-orange-600 mt-1">Required</p>
                      )}
                      {isUploaded && (
                        <p className="text-xs text-green-600 mt-1">✓ Uploaded</p>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 pt-6 border-t border-gray-200">
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={setupStatus.documents_submitted && allRequiredUploaded}
            onChange={(e) => onUpdateStatus(e.target.checked && allRequiredUploaded)}
            disabled={!allRequiredUploaded}
            className="w-4 h-4 rounded"
          />
          <span className="text-sm font-medium text-gray-700">
            {allRequiredUploaded ? 'All required documents uploaded' : `Please upload all required documents (${uploadedDocs.length}/${requiredDocuments.length})`}
          </span>
        </label>
      </div>
    </div>
  );
};

// Address Tab Component
const AgentAddressTab = ({ updatedFields, updateAgencyField, setupStatus, onUpdateStatus }) => {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-8 max-w-2xl">
      <div className="flex items-center gap-3 mb-6">
        <MapPin size={24} className="text-blue-600" />
        <h2 className="text-2xl font-bold text-gray-900">Address Information</h2>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Address *</label>
          <textarea
            rows={3}
            value={updatedFields.address}
            onChange={(e) => updateAgencyField('address', e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="Street address, house number, etc."
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">District</label>
          <input
            type="text"
            value={updatedFields.district}
            onChange={(e) => updateAgencyField('district', e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="District name"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">City</label>
            <input
              type="text"
              value={updatedFields.city}
              onChange={(e) => updateAgencyField('city', e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="City name"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">ZIP Code</label>
            <input
              type="text"
              value={updatedFields.zipCode}
              onChange={(e) => updateAgencyField('zipCode', e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="ZIP code"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Country</label>
          <input
            type="text"
            value={updatedFields.country}
            onChange={(e) => updateAgencyField('country', e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="Country"
          />
        </div>

        <div className="pt-4 border-t border-gray-200">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={setupStatus.address_added}
              onChange={(e) => onUpdateStatus(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            <span className="text-sm font-medium text-gray-700">Mark as complete</span>
          </label>
        </div>
      </div>
    </div>
  );
};

// Financial Tab Component
const AgentFinancialTab = ({ updatedFields, updateAgencyField, setupStatus, onUpdateStatus }) => {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-8 max-w-2xl">
      <div className="flex items-center gap-3 mb-6">
        <CreditCard size={24} className="text-blue-600" />
        <h2 className="text-2xl font-bold text-gray-900">Financial Configuration</h2>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Accounting Code</label>
          <input
            type="text"
            value={updatedFields.accountingCode}
            onChange={(e) => updateAgencyField('accountingCode', e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="Internal reference code"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Payment Mode</label>
          <select
            value={updatedFields.paymentMode}
            onChange={(e) => updateAgencyField('paymentMode', e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="">Select payment mode</option>
            <option value="On account">On account</option>
            <option value="Cash down">Cash down</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Billing Channel</label>
          <select
            value={updatedFields.billingChannel}
            onChange={(e) => updateAgencyField('billingChannel', e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="">Select channel</option>
            <option value="GDS">GDS</option>
            <option value="Direct Web">Direct Web</option>
            <option value="API">API</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Insurance Company</label>
            <input
              type="text"
              value={updatedFields.insuranceCompany}
              onChange={(e) => updateAgencyField('insuranceCompany', e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Insurance partner name"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Insurance Amount</label>
            <input
              type="number"
              value={updatedFields.insuranceAmount}
              onChange={(e) => updateAgencyField('insuranceAmount', e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Amount"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Reporting Frequency</label>
          <select
            value={updatedFields.reportingFrequency}
            onChange={(e) => updateAgencyField('reportingFrequency', e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="">Select frequency</option>
            <option value="Daily">Daily</option>
            <option value="Weekly">Weekly</option>
            <option value="Monthly">Monthly</option>
          </select>
        </div>

        <div className="pt-4 border-t border-gray-200">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={setupStatus.financial_configured}
              onChange={(e) => onUpdateStatus(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            <span className="text-sm font-medium text-gray-700">Mark as complete</span>
          </label>
        </div>
      </div>
    </div>
  );
};

// Management Tab Component
const AgentManagementTab = ({ updatedFields, updateAgencyField, setupStatus, onUpdateStatus }) => {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-8 max-w-2xl">
      <div className="flex items-center gap-3 mb-6">
        <Settings size={24} className="text-blue-600" />
        <h2 className="text-2xl font-bold text-gray-900">Management Settings</h2>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Additional Comments/Notes</label>
          <textarea
            rows={4}
            value={updatedFields.comments}
            onChange={(e) => updateAgencyField('comments', e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="Any additional information about your agency operations..."
          />
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h4 className="font-semibold text-blue-900 mb-2">Management Information</h4>
          <ul className="text-sm text-blue-800 space-y-2">
            <li>• Configure operational preferences</li>
            <li>• Set management policies</li>
            <li>• Add any special instructions or notes</li>
            <li>• Additional configuration details</li>
          </ul>
        </div>

        <div className="pt-4 border-t border-gray-200">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={setupStatus.management_info}
              onChange={(e) => onUpdateStatus(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            <span className="text-sm font-medium text-gray-700">Mark as complete</span>
          </label>
        </div>
      </main>
    </div>
  );
};

export default AgentSetupWizard;
