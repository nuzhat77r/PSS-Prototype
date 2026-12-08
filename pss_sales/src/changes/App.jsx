import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Palette, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useAuth } from './utils/AuthContext';
import { PERMISSIONS, hasPermission, filterPnrsByAccess } from './utils/auth';

// Auth Pages
import Login from './Login';
import AdminDashboard from './AdminDashboard';
import AgencyPortal from './agency/AgencyPortal';
import AgentSetupWizard from './agency/AgentSetupWizard';
import AgencyDashboard from './agencyBO/AgencyDashboard';
import TopUpRequests from './agencyBO/TopUpRequests';
import AgenciesList from './agencyBO/AgenciesList';
import CreateAgency from './agencyBO/CreateAgency';
import CommissionConfig from './agencyBO/CommissionConfig';
import AgencyDocumentManagement from './agencyBO/AgencyDocumentManagement';
import AllAgenciesDocumentManagement from './agencyBO/AllAgenciesDocumentManagement';

// Booking Pages
import OneWayFlightSearch from './OneWayFlightSearch';
import OneWayFlightSelection from './OneWayFlightSelection';
import OneWayCustomerDetails from './OneWayCustomerDetails';
import OneWayPassengerDetails from './OneWayPassengerDetails';
import BookingManagement from './BookingManagement';
import RoundTripFlightSelection from './RoundTripFlightSelection';
import MultiCityFlightSelection from './MultiCityFlightSelection';
import AgencyOneWayFlightSelection from './agency/AgencyOneWayFlightSelection';
import AgencyRoundTripFlightSelection from './agency/AgencyRoundTripFlightSelection';
import AgencyMultiCityFlightSelection from './agency/AgencyMultiCityFlightSelection';
import AgentTopUp from './agency/AgentTopUp';
import AgentProfile from './agency/AgentProfile';
import QuickSaleTerminal from './QuickSaleTerminal';
import SearchPage from './SearchPage';
import Dashboard from './Dashboard';
import PnrWithoutTicket from './PnrWithoutTicket';
import CashboxManagement from './CashboxManagement';
import CustomerProfiles from './customer/CustomerProfiles';
import CRMTracking from './customer/CRMTracking';

// Main Sales Module - Only accessible to ADMIN and SALES
const SalesModule = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  // Verification check for agencies
  const isAgentVerified = useMemo(() => {
    if (user?.role !== 'AGENCY') return true;
    const agencies = JSON.parse(localStorage.getItem('pss_agencies') || '[]');
    const agency = agencies.find(a => a.id === user.agencyId);
    // If agency is not found, assume it's a pre-existing API agency (verified)
    return agency ? (agency.status !== 'KYC Pending' && agency.status !== 'Under Review' && agency.setupStatus?.all_completed) : true;
  }, [user]);

  // For AGENCY/CORPORATE users, start with booking search page direct
  // For SALES users, start with dashboard
  const initialPage = (user?.role === 'AGENCY' || user?.role === 'CORPORATE') 
    ? (isAgentVerified ? 'search' : 'agentProfile') 
    : 'dashboard';
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [searchData, setSearchData] = useState(null);
  const [showTerminal, setShowTerminal] = useState(false);
  const [generatedPNR, setGeneratedPNR] = useState(null);
  const [addTicketContext, setAddTicketContext] = useState(null);
  const [rerouteContext, setRerouteContext] = useState(null);
  const [flightSelectionData, setFlightSelectionData] = useState(null);
  const [customerData, setCustomerData] = useState(null);
  const [passengerData, setPassengerData] = useState(null);
  const [selectedCustomerForBooking, setSelectedCustomerForBooking] = useState(null);
  const [theme, setTheme] = useState(() => localStorage.getItem('app-theme') || 'teal');
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);

  const prevPageRef = useRef(currentPage);

  // Apply theme to root element
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('app-theme', theme);
  }, [theme]);

  // Clear context data when navigating away from BookingManagement
  useEffect(() => {
    if (prevPageRef.current === 'management' && currentPage !== 'management' && currentPage !== 'selection' && currentPage !== 'search') {
      setSearchData(null);
      setFlightSelectionData(null);
      setCustomerData(null);
      setPassengerData(null);
      setRerouteContext(null);
      if (currentPage !== 'globalSearch' && currentPage !== 'search') {
        setGeneratedPNR(null);
      }
    }
    prevPageRef.current = currentPage;
  }, [currentPage]);

  useEffect(() => {
    // If not verified agency, force to profile page
    if (!isAgentVerified && location.pathname !== '/agent-profile') {
      setCurrentPage('agentProfile');
      navigate('/agent-profile', { replace: true });
      return;
    }

    // If location state has a target page, use that
    if (location.state?.targetPage) {
      setCurrentPage(location.state.targetPage);
      return;
    }

    if (location.pathname === '/customer-profiles') {
      setCurrentPage('customerProfiles');
    } else if (location.pathname === '/crm-tracking') {
      setCurrentPage('crmTracking');
    } else if (location.pathname === '/admin-dashboard') {
      // Only SALES users can access admin dashboard
      if (user.role === 'SALES') {
        setCurrentPage('adminDashboard');
      } else {
        // Agency and Corporate users cannot access admin dashboard
        setCurrentPage('search');
        navigate('/', { replace: true });
      }
    } else if (location.pathname === '/agency-dashboard') {
      if (user.role === 'SALES') {
        setCurrentPage('agencyDashboard');
      } else {
        setCurrentPage('search');
        navigate('/', { replace: true });
      }
    } else if (location.pathname === '/agencies/top-up') {
      if (user.role === 'SALES') {
        setCurrentPage('topUpRequests');
      } else {
        setCurrentPage('search');
        navigate('/', { replace: true });
      }
    } else if (location.pathname === '/agencies/list') {
      if (user.role === 'SALES') {
        setCurrentPage('agenciesList');
      } else {
        setCurrentPage('search');
        navigate('/', { replace: true });
      }
    } else if (location.pathname === '/agencies/create') {
      if (user.role === 'SALES') {
        setCurrentPage('createAgency');
      } else {
        setCurrentPage('search');
        navigate('/', { replace: true });
      }
    } else if (location.pathname === '/agencies/commission-config') {
      if (user.role === 'SALES') {
        setCurrentPage('commissionConfig');
      } else {
        setCurrentPage('search');
        navigate('/', { replace: true });
      }
    } else if (location.pathname.startsWith('/agencies/document-management/')) {
      if (user.role === 'SALES') {
        setCurrentPage('agencyDocManagement');
      } else {
        setCurrentPage('search');
        navigate('/', { replace: true });
      }
    } else if (location.pathname === '/agencies/all-document-management') {
      if (user.role === 'SALES') {
        setCurrentPage('allAgenciesDocManagement');
      } else {
        setCurrentPage('search');
        navigate('/', { replace: true });
      }
    } else if (location.pathname === '/agency-portal') {
      setCurrentPage('agencyPortal');
    } else if (location.pathname === '/agent-top-up') {
      setCurrentPage('agentTopUp');
    } else if (location.pathname === '/agent-profile') {
      setCurrentPage('agentProfile');
    } else if (location.pathname === '/' || location.pathname === '') {
      // SALES users → dashboard, AGENCY/CORPORATE users → booking search
      const targetPage = (user?.role === 'AGENCY' || user?.role === 'CORPORATE') ? 'search' : 'dashboard';
      setCurrentPage(targetPage);
    }
  }, [location, user.role, navigate]);

  const handleSearch = (data) => {
    const enriched = addTicketContext
      ? { ...data, addTicketForPnrId: addTicketContext.pnrId, addTicketForPnrCode: addTicketContext.pnrCode }
      : data;
    setSearchData(enriched);
    setCurrentPage('selection');
  };

  const handleBackToSearch = () => {
    navigate('/', { state: { targetPage: 'search' } });
    setCurrentPage('search');
  };

  const handleContinueToCustomer = () => {
    if (rerouteContext) {
      setCurrentPage('management');
    } else {
      setCurrentPage('customer');
    }
  };

  const handleContinueToPassenger = () => {
    setCurrentPage('passenger');
  };

  const handleContinueToManagement = (passengerInfo, pnr) => {
    if (passengerInfo) {
      setPassengerData(passengerInfo);
    }
    if (pnr) {
      setGeneratedPNR(pnr);
    }
    setSelectedCustomerForBooking(null);
    setCurrentPage('management');
  };

  const handleBackToSelection = () => {
    setCurrentPage('selection');
  };

  const handleBackToCustomer = () => {
    setCurrentPage('customer');
  };

  const toggleTerminal = () => {
    setShowTerminal(prev => !prev);
  };

  const handleGoToSearch = () => {
    navigate('/', { state: { targetPage: 'globalSearch' } });
    setCurrentPage('globalSearch');
  };

  const handleBackToBooking = () => {
    setSelectedCustomerForBooking(null);
    const target = (user?.role === 'AGENCY' || user?.role === 'CORPORATE') ? 'search' : 'dashboard';
    navigate('/', { state: { targetPage: target }, replace: true });
    setCurrentPage(target);
  };

  const handleTerminalSync = ({ step, data }) => {
    console.log("Terminal Sync:", step, data);
    if (step === 'search') {
      setSearchData(data);
      setCurrentPage('selection');
    } else if (step === 'selection') {
      setFlightSelectionData(data);
      setCurrentPage('customer');
    } else if (step === 'customer') {
      setCustomerData(data);
      setCurrentPage('passenger');
    } else if (step === 'passenger') {
      setPassengerData(data);
      setCurrentPage('passenger');
    } else if (step === 'management') {
      if (data?.pnr) setGeneratedPNR(data.pnr);
      setCurrentPage('management');
    }
  };

  const handleAddTicket = (pnrData) => {
    if (!pnrData?.id) return;
    setAddTicketContext({ pnrId: pnrData.id, pnrCode: pnrData.pnr }); navigate('/', { state: { targetPage: 'search' }, replace: true }); setCurrentPage('search');
  };

  const clearAddTicketContext = () => {
    setAddTicketContext(null);
  };

  const handleReroute = (data) => {
    setRerouteContext(data);
    setCurrentPage('search');
    navigate('/', { state: { targetPage: 'search' }, replace: true });
  };

  const clearReroute = () => {
    setRerouteContext(null);
  };

  const handleGoToPnrWithoutTicket = () => {
    setCurrentPage('pnrWithoutTicket');
  };

  const handleGoToCashbox = () => {
    navigate('/', { state: { targetPage: 'cashbox' } });
    setCurrentPage('cashbox');
  };

  const handlePnrWithoutTicketCreated = (pnr) => {
    setGeneratedPNR(pnr);
    setCurrentPage('management');
  };

  const handleViewPNR = (pnrData) => {
    setSearchData(null);
    setFlightSelectionData(null);
    setCustomerData(null);
    setPassengerData(null);

    const nextPnr =
      typeof pnrData === 'string'
        ? pnrData
        : (pnrData?.pnr || pnrData?.code || pnrData?.pnrCode || '');

    if (!nextPnr) {
      console.warn('handleViewPNR called without a valid PNR payload:', pnrData);
      return;
    }

    setGeneratedPNR(nextPnr);
    setCurrentPage('management');
  };

  const isRoundTrip = searchData?.type === 'Round Trip';
  const isMultiCity = searchData?.type === 'Multi-City';

  return (
    <>
      {/* Collapsible Vintage Theme Selector */}
      <div className="fixed bottom-6 right-6 z-[200] flex flex-row-reverse items-end gap-3 no-print group">
        <button
          onClick={() => setIsThemeMenuOpen(!isThemeMenuOpen)}
          className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-500 shadow-2xl border-2 ${isThemeMenuOpen ? 'bg-slate-900 border-white text-white rotate-90' : 'bg-white border-slate-200 text-slate-700 hover:scale-110'}`}
          aria-label="Toggle Theme Menu"
        >
          {isThemeMenuOpen ? <X size={20} /> : <Palette size={20} />}
        </button>

        <div className={`flex flex-row-reverse items-center gap-2 p-2 bg-white/90 backdrop-blur-xl border border-slate-200 rounded-full shadow-2xl transition-all duration-500 origin-right ${isThemeMenuOpen ? 'opacity-100 scale-100 translate-x-0' : 'opacity-0 scale-50 translate-x-10 pointer-events-none'}`}>
          {[
            { id: 'teal', color: '#2d4a3e', label: 'Oxford Green' },
            { id: 'ocean', color: '#1a2a44', label: 'Royal Navy' },
            { id: 'midnight', color: '#5c1b1b', label: 'Burgundy' },
            { id: 'sunset', color: '#3d3b30', label: 'Heritage' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setTheme(t.id);
                // setIsThemeMenuOpen(false); // Keep open for quick switching? or close? User said "collapsable", so toggle is key.
              }}
              className={`group/item relative w-10 h-10 rounded-full border-2 transition-all hover:scale-110 flex items-center justify-center shadow-md ${theme === t.id ? 'border-slate-800 ring-2 ring-slate-400 ring-offset-2' : 'border-transparent'}`}
              title={t.label}
              style={{ backgroundColor: t.color }}
            >
              {theme === t.id && <div className="w-2.5 h-2.5 rounded-full bg-white shadow-sm animate-pulse" />}
              <span className="absolute bottom-full mb-3 right-0 px-2 py-1 bg-slate-900 text-white text-[9px] font-bold rounded opacity-0 group-hover/item:opacity-100 transition-opacity whitespace-nowrap pointer-events-none uppercase tracking-widest shadow-xl">
                {t.label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {showTerminal && <QuickSaleTerminal onClose={() => setShowTerminal(false)} onTerminalSync={handleTerminalSync} />}

      {currentPage === 'dashboard' && (
        <Dashboard
          onNewPnr={handleBackToSearch}
          onQuickSale={toggleTerminal}
          onPnrWithoutTicket={handleGoToPnrWithoutTicket}
          onSearchClick={handleGoToSearch}
          onBookingClick={handleBackToBooking}
          onCashboxClick={handleGoToCashbox}
        />
      )}

      {currentPage === 'search' && (
        <OneWayFlightSearch
          onSearch={handleSearch}
          onQuickSale={toggleTerminal}
          onSearchClick={handleGoToSearch}
          onBookingClick={handleBackToBooking}
          onCashboxClick={handleGoToCashbox}
          initialData={addTicketContext ? { type: 'One Way' } : null}
        />
      )}

      {currentPage === 'globalSearch' && <SearchPage onQuickSale={toggleTerminal} onBookingClick={handleBackToBooking} onSearchClick={handleGoToSearch} onCashboxClick={handleGoToCashbox} onViewPNR={handleViewPNR} />}

      {currentPage === 'cashbox' && (
        <CashboxManagement
          onBookingClick={handleBackToBooking}
          onSearchClick={handleGoToSearch}
          onCashboxClick={handleGoToCashbox}
        />
      )}

      {currentPage === 'pnrWithoutTicket' && (
        <PnrWithoutTicket
          onBack={handleBackToBooking}
          onCreateComplete={handlePnrWithoutTicketCreated}
          onSearchClick={handleGoToSearch}
          onBookingClick={handleBackToBooking}
          onCashboxClick={handleGoToCashbox}
        />
      )}

      {currentPage === 'selection' && (
        isMultiCity
          ? (user?.role === 'AGENCY' || user?.role === 'CORPORATE')
            ? <AgencyMultiCityFlightSelection onBack={handleBackToSearch} onContinue={(data) => { setFlightSelectionData(data); handleContinueToCustomer(); }} searchData={searchData} onBookingClick={handleBackToBooking} onSearchClick={handleGoToSearch} onCashboxClick={handleGoToCashbox} />
            : <MultiCityFlightSelection onBack={handleBackToSearch} onContinue={(data) => { setFlightSelectionData(data); handleContinueToCustomer(); }} searchData={searchData} onBookingClick={handleBackToBooking} onSearchClick={handleGoToSearch} onCashboxClick={handleGoToCashbox} />
          : isRoundTrip
            ? (user?.role === 'AGENCY' || user?.role === 'CORPORATE')
              ? <AgencyRoundTripFlightSelection onBack={handleBackToSearch} onContinue={(data) => { setFlightSelectionData(data); handleContinueToCustomer(); }} searchData={searchData} onBookingClick={handleBackToBooking} onSearchClick={handleGoToSearch} onCashboxClick={handleGoToCashbox} />
              : <RoundTripFlightSelection onBack={handleBackToSearch} onContinue={(data) => { setFlightSelectionData(data); handleContinueToCustomer(); }} searchData={searchData} onBookingClick={handleBackToBooking} onSearchClick={handleGoToSearch} onCashboxClick={handleGoToCashbox} />
            : (user?.role === 'AGENCY' || user?.role === 'CORPORATE')
              ? <AgencyOneWayFlightSelection onBack={handleBackToSearch} onContinue={(data) => { setFlightSelectionData(data); handleContinueToCustomer(); }} searchData={searchData} onBookingClick={handleBackToBooking} onSearchClick={handleGoToSearch} onCashboxClick={handleGoToCashbox} />
              : <OneWayFlightSelection onBack={handleBackToSearch} onContinue={(data) => { setFlightSelectionData(data); handleContinueToCustomer(); }} searchData={searchData} onBookingClick={handleBackToBooking} onSearchClick={handleGoToSearch} onCashboxClick={handleGoToCashbox} />
      )}

      {currentPage === 'customer' && (
        <OneWayCustomerDetails initialData={selectedCustomerForBooking} onBack={handleBackToSelection} onContinue={(data) => { setCustomerData(data); handleContinueToPassenger(); }} searchData={searchData} onBookingClick={handleBackToBooking} onSearchClick={handleGoToSearch} onCashboxClick={handleGoToCashbox} />
      )}

      {currentPage === 'passenger' && (
        <OneWayPassengerDetails onBack={handleBackToCustomer} onBook={handleContinueToManagement} searchData={searchData} flightSelectionData={flightSelectionData} customerData={customerData} onBookingClick={handleBackToBooking} onSearchClick={handleGoToSearch} onCashboxClick={handleGoToCashbox} />
      )}

      {currentPage === 'management' && (
        <BookingManagement searchData={searchData} flightSelectionData={flightSelectionData} customerData={customerData} passengerData={passengerData} onHome={handleBackToSearch} generatedPNR={generatedPNR} onBookingClick={handleBackToBooking} onSearchClick={handleGoToSearch} onCashboxClick={handleGoToCashbox} onAddTicket={handleAddTicket} onViewPNR={handleViewPNR} onReroute={handleReroute} rerouteContext={rerouteContext} onClearReroute={clearReroute} />
      )}

      {currentPage === 'customerProfiles' && (
        <CustomerProfiles
          onBookingClick={handleBackToBooking}
          onSearchClick={handleGoToSearch}
          onCashboxClick={handleGoToCashbox}
          onViewPNR={handleViewPNR}
          onNewBooking={(customer) => {
            setSelectedCustomerForBooking(customer);
            setCurrentPage('search');
          }}
        />
      )}

      {currentPage === 'crmTracking' && (
        <CRMTracking
          onBookingClick={handleBackToBooking}
          onSearchClick={handleGoToSearch}
          onCashboxClick={handleGoToCashbox}
          onViewPNR={handleViewPNR}
        />
      )}

      {currentPage === 'adminDashboard' && (
        <AdminDashboard onBack={() => setCurrentPage('dashboard')} />
      )}

      {currentPage === 'agencyDashboard' && (
        <AgencyDashboard 
          onBookingClick={handleBackToBooking}
          onSearchClick={handleGoToSearch}
          onCashboxClick={handleGoToCashbox}
        />
      )}

      {currentPage === 'topUpRequests' && (
        <TopUpRequests 
          onBookingClick={handleBackToBooking}
          onSearchClick={handleGoToSearch}
          onCashboxClick={handleGoToCashbox}
        />
      )}

      {currentPage === 'agenciesList' && (
        <AgenciesList 
          onBookingClick={handleBackToBooking}
          onSearchClick={handleGoToSearch}
          onCashboxClick={handleGoToCashbox}
        />
      )}

      {currentPage === 'createAgency' && (
        <CreateAgency 
          onBookingClick={handleBackToBooking}
          onSearchClick={handleGoToSearch}
          onCashboxClick={handleGoToCashbox}
        />
      )}

      {currentPage === 'commissionConfig' && (
        <CommissionConfig 
          onBookingClick={handleBackToBooking}
          onSearchClick={handleGoToSearch}
          onCashboxClick={handleGoToCashbox}
        />
      )}

      {currentPage === 'agencyDocManagement' && (
        <AgencyDocumentManagement 
          onBookingClick={handleBackToBooking}
          onSearchClick={handleGoToSearch}
          onCashboxClick={handleGoToCashbox}
        />
      )}

      {currentPage === 'allAgenciesDocManagement' && (
        <AllAgenciesDocumentManagement 
          onBookingClick={handleBackToBooking}
          onSearchClick={handleGoToSearch}
          onCashboxClick={handleGoToCashbox}
        />
      )}

      {currentPage === 'agentTopUp' && (
        <AgentTopUp />
      )}

      {currentPage === 'agentProfile' && (
        <AgentProfile />
      )}

      {currentPage === 'agencyPortal' && (
        <AgencyPortal
          onBack={user?.role === 'SALES' ? () => setCurrentPage('dashboard') : undefined}
          onNewBooking={() => {
            setCurrentPage('search');
            navigate('/', { state: { targetPage: 'search' } });
          }}
          onViewPnr={handleViewPNR}
        />
      )}

    </>
  );
};

// Main App Component with Auth and Routing
function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 bg-blue-100 rounded-full animate-spin mb-4">
            <div className="w-8 h-8 bg-blue-500 rounded-full"></div>
          </div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // No user - show login
  if (!user) {
    return <Login />;
  }

  // Admin - show admin dashboard
  if (user.role === 'ADMIN') {
    return <AdminDashboard />;
  }

  // Agency/Corporate/Sales - show sales module (with restricted features for agency/corporate)
  // Note: Agency and Corporate users can now access the sales module with their assigned features
  if (user.role === 'AGENCY' || user.role === 'CORPORATE' || user.role === 'SALES') {
    return <SalesModule />;
  }

  // Fallback
  return <Login />;
}

export default App;
