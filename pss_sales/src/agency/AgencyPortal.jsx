import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Plane, CheckCircle, Clock, AlertCircle, TrendingUp, FileText, Plus, ArrowLeft } from 'lucide-react';
import { useAuth } from '../utils/AuthContext';
import { getPnrs, getAgencies, getCorporates } from '../services/api';
import { filterPnrsByAccess, canManagePnr } from '../utils/auth';

const AgencyPortal = ({ onBack, onNewBooking, onViewPnr }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [pnrs, setPnrs] = useState([]);
  const [agencyInfo, setAgencyInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [showSetupModal, setShowSetupModal] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      setStatsLoading(true);

      // Get all PNRs
      const pnrsData = await getPnrs();

      // Filter to only agency's PNRs with double-check for security
      let accessiblePnrs = filterPnrsByAccess(pnrsData, user);

      // Additional security filter: Ensure agencies only see their own bookings
      if (user?.role === 'AGENCY' && user?.agencyId) {
        accessiblePnrs = accessiblePnrs.filter(pnr => pnr.agencyId === user.agencyId);
      } else if (user?.role === 'CORPORATE' && user?.corporateId) {
        accessiblePnrs = accessiblePnrs.filter(pnr => pnr.corporateId === user.corporateId);
      }

      setPnrs(accessiblePnrs);

      // Get agency/corporate info
      if (user?.role === 'AGENCY') {
        const agencies = JSON.parse(localStorage.getItem('pss_agencies') || '[]');
        let agency = agencies.find(a => a.id === user.agencyId);
        
        // If not found in localStorage, try API
        if (!agency) {
          const allAgencies = await getAgencies();
          agency = allAgencies.find(a => a.id === user.agencyId);
        }
        
        setAgencyInfo(agency);
        
        // Check if setup is incomplete for AGENTS
        if (user.isAgent && agency?.setupStatus && !agency.setupStatus.all_completed) {
          setShowSetupModal(true);
        }
      } else if (user?.role === 'CORPORATE') {
        const corporates = await getCorporates();
        const corporate = corporates.find(c => c.id === user.corporateId);
        setAgencyInfo(corporate);
      }
    } catch (err) {
      console.error('Error loading data:', err);
    } finally {
      setLoading(false);
      setStatsLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleViewPnr = (pnrCode) => {
    // Use onViewPnr prop if provided, otherwise navigate
    if (onViewPnr) {
      onViewPnr({ pnr: pnrCode });
    } else {
      navigate('/', { state: { viewPnr: pnrCode } });
    }
  };

  const handleNewBooking = () => {
    // Use onNewBooking prop if provided, otherwise navigate
    if (onNewBooking) {
      onNewBooking();
    } else {
      navigate('/');
    }
  };

  // Calculate stats
  const totalBookings = pnrs.length;
  const ticketedBookings = pnrs.filter(p => p.status === 'TICKETED').length;
  const pendingBookings = pnrs.filter(p => p.status === 'PENDING' || !p.status).length;
  const totalPassengers = pnrs.reduce((sum, p) => sum + (p.passengers?.length || 1), 0);

  const stats = [
    { label: 'Total PNRs', value: totalBookings, icon: FileText, color: 'blue' },
    { label: 'Ticketed', value: ticketedBookings, icon: CheckCircle, color: 'green' },
    { label: 'Pending', value: pendingBookings, icon: Clock, color: 'yellow' },
    { label: 'Passengers', value: totalPassengers, icon: Plane, color: 'purple' },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 bg-blue-100 rounded-full animate-spin mb-4">
            <div className="w-8 h-8 bg-blue-500 rounded-full"></div>
          </div>
          <p className="text-gray-600">Loading your portal...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 theme-container relative overflow-hidden">
      <div className="theme-ambient"><span /><span /><span /></div>
      {/* Setup Incomplete Modal */}
      {showSetupModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md mx-auto p-8 text-center">
            <div className="mb-4 inline-flex items-center justify-center w-12 h-12 bg-yellow-100 rounded-full">
              <AlertCircle size={24} className="text-yellow-600" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Setup Incomplete</h2>
            <p className="text-gray-600 mb-6">
              Welcome! To access the portal, please complete your profile setup first. This includes providing your details, address information, and submitting required documents for verification.
            </p>
            <div className="space-y-3">
              <button
                onClick={() => navigate('/agent-profile')}
                className="w-full px-6 py-3 bg-blue-600 text-white hover:bg-blue-700 rounded-lg transition-colors font-medium"
              >
                Complete Profile Setup
              </button>
              <button
                onClick={() => setShowSetupModal(false)}
                className="w-full px-6 py-3 bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-lg transition-colors font-medium"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white/80 backdrop-blur-md border-b border-gray-200 sticky top-0 z-40">
        <div className="container mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            {onBack && (
              <button
                onClick={onBack}
                className="flex items-center gap-2 px-3 py-1.5 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ArrowLeft size={18} />
                <span className="text-sm font-medium">Back</span>
              </button>
            )}
            <div className="h-6 w-[1px] bg-gray-200 mx-2"></div>
            <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">Portal Navigation</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs text-gray-500">
              Agent: <span className="font-bold text-blue-600">{user?.name}</span>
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

      {/* Main Content */}
      <div className="container mx-auto px-6 py-8 relative z-10">
        {/* Page header - Redesigned to match Dashboard theme */}
        <div className="mb-7 rounded-2xl overflow-hidden relative header-wave-container" style={{ background: 'var(--dash-header)' }}>
          <div className="px-8 py-10 relative z-10">
            <div className="flex items-center gap-2 mb-3">
              <div className="flex items-center bg-white/20 backdrop-blur-md py-1 px-3 gap-1.5 rounded-full border border-white/30">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse"></div>
                <span className="text-white/90 text-[10px] font-bold uppercase tracking-wider">
                  B2B Agent Portal
                </span>
              </div>
            </div>
            <h1 className="text-3xl font-black text-white">Welcome, {user?.name?.split(' ')[0]}</h1>
            <p className="text-white/70 text-sm mt-1 max-w-lg">
              Manage your bookings, view financial stats, and handle customer records.
            </p>
          </div>
        </div>

        {/* Permission Notice */}
        <div className="mb-8 p-4 bg-blue-50 border border-blue-200 rounded-lg flex items-start gap-3">
          <AlertCircle size={18} className="text-blue-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-blue-800">
            <p className="font-semibold mb-1">Portal Access Notice</p>
            <p>You can view and manage only your own bookings. You have access to:</p>
            <ul className="mt-2 space-y-1 text-xs">
              <li>✓ Create new PNR bookings</li>
              <li>✓ View your own bookings</li>
              <li>✓ Update your bookings</li>
              <li>✓ Search customers and passengers</li>
              <li>✗ Cannot access other agencies/corporates bookings</li>
              <li>✗ Cannot create group PNRs</li>
            </ul>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {stats.map((stat) => {
            const Icon = stat.icon;
            const colorMap = {
              blue: 'bg-blue-50 text-blue-600',
              green: 'bg-green-50 text-green-600',
              yellow: 'bg-yellow-50 text-yellow-600',
              purple: 'bg-purple-50 text-purple-600',
            };
            return (
              <div key={stat.label} className="bg-white rounded-lg border border-gray-200 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-600 text-sm font-medium">{stat.label}</p>
                    <p className="text-3xl font-bold text-gray-900 mt-2">{stat.value}</p>
                  </div>
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center ${colorMap[stat.color]}`}>
                    <Icon size={24} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-4 mb-8">
          <button
            onClick={handleNewBooking}
            className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white hover:bg-blue-700 rounded-lg transition-colors font-medium"
          >
            <Plus size={20} />
            Create New Booking
          </button>
        </div>

        {/* PNRs Table */}
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-bold text-gray-900">Your Bookings</h2>
          </div>

          {pnrs.length === 0 ? (
            <div className="p-12 text-center">
              <Plane size={48} className="mx-auto text-gray-300 mb-4" />
              <p className="text-gray-600 text-lg mb-4">No bookings yet</p>
              <button
                onClick={handleNewBooking}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded-lg"
              >
                <Plus size={18} />
                Create your first booking
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3 text-left font-semibold text-gray-700">PNR</th>
                    <th className="px-6 py-3 text-left font-semibold text-gray-700">Passenger</th>
                    <th className="px-6 py-3 text-left font-semibold text-gray-700">Route</th>
                    <th className="px-6 py-3 text-left font-semibold text-gray-700">Date</th>
                    <th className="px-6 py-3 text-left font-semibold text-gray-700">Status</th>
                    <th className="px-6 py-3 text-left font-semibold text-gray-700">Segments</th>
                    <th className="px-6 py-3 text-left font-semibold text-gray-700">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {pnrs.map((pnr) => (
                    <tr key={pnr.id} className="hover:bg-gray-50">
                      <td className="px-6 py-3 font-mono font-bold text-blue-600">{pnr.pnr}</td>
                      <td className="px-6 py-3">
                        <div className="text-gray-900 font-medium">
                          {pnr.passengers?.[0]?.firstName} {pnr.passengers?.[0]?.lastName}
                        </div>
                        <div className="text-gray-500 text-xs">
                          +{pnr.passengers?.length - 1 || 0} more
                        </div>
                      </td>
                      <td className="px-6 py-3 text-gray-900 font-medium">{pnr.route}</td>
                      <td className="px-6 py-3 text-gray-600">{pnr.date}</td>
                      <td className="px-6 py-3">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${pnr.status === 'TICKETED'
                            ? 'bg-green-50 text-green-700'
                            : pnr.status === 'PENDING'
                              ? 'bg-yellow-50 text-yellow-700'
                              : 'bg-gray-50 text-gray-700'
                          }`}>
                          {pnr.status === 'TICKETED' && <CheckCircle size={14} />}
                          {pnr.status === 'PENDING' && <Clock size={14} />}
                          {pnr.status || 'NEW'}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-gray-600 text-xs">
                        {pnr.segments?.length || 1} segment(s)
                      </td>
                      <td className="px-6 py-3">
                        <button
                          onClick={() => handleViewPnr(pnr.pnr)}
                          className="px-3 py-1 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded text-xs font-medium transition-colors"
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Info Section */}
        {agencyInfo && (
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Agency Information</h3>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-600">Name:</span>
                  <span className="font-medium">{agencyInfo.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Email:</span>
                  <span className="font-medium">{agencyInfo.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Phone:</span>
                  <span className="font-medium">{agencyInfo.phone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">City:</span>
                  <span className="font-medium">{agencyInfo.city}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Country:</span>
                  <span className="font-medium">{agencyInfo.country}</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Quick Stats</h3>
              <div className="space-y-3">
                <div className="p-3 bg-blue-50 rounded-lg">
                  <p className="text-xs text-blue-600 uppercase font-semibold">This Month</p>
                  <p className="text-2xl font-bold text-blue-900">{ticketedBookings}</p>
                  <p className="text-xs text-blue-700 mt-1">Ticketed PNRs</p>
                </div>
                <div className="p-3 bg-green-50 rounded-lg">
                  <p className="text-xs text-green-600 uppercase font-semibold">Total Passengers</p>
                  <p className="text-2xl font-bold text-green-900">{totalPassengers}</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AgencyPortal;
