import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Palette, ChevronLeft, ChevronRight, X, HelpCircle } from 'lucide-react';
import { useAuth } from './utils/AuthContext';
import Header from './components/Header';
import Help from './components/Help';
import QueueWidget from './components/QueueWidget';
import WaitlistQueue from './WaitlistQueue';
import CartPage from './CartPage';
import { PERMISSIONS, hasPermission, filterPnrsByAccess } from './utils/auth';

// Auth Pages
import Login from './Login';
import AdminDashboard from './AdminDashboard';
import AgencyPortal from './agency/AgencyPortal';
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
import CashboxClosing from './cashbox/CashboxClosing';
import CustomerProfiles from './customer/CustomerProfiles';
import FlightsBoard from './FlightsBoard';
import CRMTracking from './customer/CRMTracking';
import Documentation from './Documentation';
import SupportPage from './SupportPage';
import CreateCustomerGuide from './docs/customer-profile/CreateCustomerGuide';
import BlacklistCustomerGuide from './docs/customer-profile/BlacklistCustomerGuide';
import BookingHistoryGuide from './docs/customer-profile/BookingHistoryGuide';

// Main Sales Module - Only accessible to ADMIN and SALES
const SalesModule = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  // For AGENCY/CORPORATE users, start with booking search page direct
  // For SALES users, start with dashboard
  // Initialize page based on URL
  const getInitialPage = () => {
    if (location.pathname === '/customer-profiles') return 'customerProfiles';
    if (location.pathname === '/flights') return 'flights';
    if (location.pathname === '/crm-tracking') return 'crmTracking';
    if (location.pathname === '/agency-portal') return 'agencyPortal';
    if (location.pathname === '/agent-top-up') return 'agentTopUp';
    if (location.pathname === '/agent-profile') return 'agentProfile';
    return (user?.role === 'AGENCY' || user?.role === 'CORPORATE') ? 'search' : 'dashboard';
  };

  const [currentPage, setCurrentPage] = useState(getInitialPage());
  const [searchData, setSearchData] = useState(null);
  const [showTerminal, setShowTerminal] = useState(false);
  const [terminalHeight, setTerminalHeight] = useState(0);
  const [generatedPNR, setGeneratedPNR] = useState(null);
  const [focusBookingId, setFocusBookingId] = useState(null);
  const [cartOpenSection, setCartOpenSection] = useState(null);
  const [addTicketContext, setAddTicketContext] = useState(null);
  const [rerouteContext, setRerouteContext] = useState(null);
  const [flightSelectionData, setFlightSelectionData] = useState(null);
  const [customerData, setCustomerData] = useState(null);
  const [passengerData, setPassengerData] = useState(null);
  const [selectedCustomerForBooking, setSelectedCustomerForBooking] = useState(null);
  const [theme, setTheme] = useState(() => localStorage.getItem('app-theme') || 'teal');
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  const helpOptionsMap = {
    customerProfiles: [
      { id: 'create', label: 'How to create a customer', path: '/#/support?guide=srs-sal-32-customer-selection---create-new-customer' },
      { id: 'blacklist', label: 'How to blacklist a customer', path: '/#/support?guide=srs-sal-141-crm---communication-event-log' },
      { id: 'history', label: 'How to view booking history', path: '/#/support?guide=srs-sal-31-customer-selection---search-existing-customer' },
    ],
    search: [
      { id: 'search-flow', label: 'How to search for flights' },
      { id: 'filters', label: 'Applying search filters' },
    ],
    management: [
      { id: 'issue', label: 'How to issue a ticket' },
      { id: 'refund', label: 'How to process a refund' },
      { id: 'ancillary', label: 'Adding ancillaries' },
    ],
    dashboard: [
      { id: 'stats', label: 'Understanding dashboard stats' },
      { id: 'quick', label: 'Using quick actions' },
    ],
    documentation: [
      { id: 'download', label: 'How to download SRS' },
      { id: 'viewer', label: 'Using the PDF viewer' },
    ],
    default: [
      { id: 'overview', label: 'General System Overview' },
      { id: 'support', label: 'Contacting Support' },
    ]
  };

  const currentHelpOptions = helpOptionsMap[currentPage] || helpOptionsMap.default;

  const prevPageRef = useRef(currentPage);
  // The last page value applied FROM a location change (a navigate() call, or the browser's own
  // back/forward) — lets the "push a history entry" effect below tell a genuinely new forward
  // step apart from a page change that already has a history entry, without relying on a
  // one-shot flag that could go stale across renders that don't touch `currentPage`.
  const lastSyncedPageRef = useRef(currentPage);
  const isFirstPageEffectRunRef = useRef(true);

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
    // Every page set here is mirroring a location change (a navigate() call, or the browser's
    // own back/forward) — not a brand-new forward step — so record it as already-synced, telling
    // the "push a history entry" effect below to skip pushing another one for it.
    const applyPage = (page) => {
      lastSyncedPageRef.current = page;
      setCurrentPage(page);
    };

    // If location state has a target page, use that
    if (location.state?.targetPage) {
      if (location.state.targetPage === 'cart') {
        // Opening the header cart icon (no specific PNR) should show the global multi-PNR
        // view, not whatever PNR happened to be open last — clear it unless one was passed.
        setGeneratedPNR(location.state.pnrCode || null);
        setFocusBookingId(location.state.focusBookingId || null);
        setCartOpenSection(location.state.openSection || null);
      }
      applyPage(location.state.targetPage);
      return;
    }

    if (location.pathname === '/customer-profiles') {
      applyPage('customerProfiles');
    } else if (location.pathname === '/crm-tracking') {
      applyPage('crmTracking');
    } else if (location.pathname === '/flights') {
      applyPage('flights');
    } else if (location.pathname === '/admin-dashboard') {
      // Only SALES users can access admin dashboard
      if (user.role === 'SALES') {
        applyPage('adminDashboard');
      } else {
        // Agency and Corporate users cannot access admin dashboard
        applyPage('search');
        navigate('/', { replace: true });
      }
    } else if (location.pathname === '/agency-dashboard') {
      if (user.role === 'SALES') {
        applyPage('agencyDashboard');
      } else {
        applyPage('search');
        navigate('/', { replace: true });
      }
    } else if (location.pathname === '/agencies/top-up') {
      if (user.role === 'SALES') {
        applyPage('topUpRequests');
      } else {
        applyPage('search');
        navigate('/', { replace: true });
      }
    } else if (location.pathname === '/agencies/list') {
      if (user.role === 'SALES') {
        applyPage('agenciesList');
      } else {
        applyPage('search');
        navigate('/', { replace: true });
      }
    } else if (location.pathname === '/agencies/create') {
      if (user.role === 'SALES') {
        applyPage('createAgency');
      } else {
        applyPage('search');
        navigate('/', { replace: true });
      }
    } else if (location.pathname === '/agencies/commission-config') {
      if (user.role === 'SALES') {
        applyPage('commissionConfig');
      } else {
        applyPage('search');
        navigate('/', { replace: true });
      }
    } else if (location.pathname.startsWith('/agencies/document-management/')) {
      if (user.role === 'SALES') {
        applyPage('agencyDocManagement');
      } else {
        applyPage('search');
        navigate('/', { replace: true });
      }
    } else if (location.pathname === '/agencies/all-documents') {
      if (user.role === 'SALES') {
        applyPage('allAgenciesDocs');
      } else {
        applyPage('search');
        navigate('/', { replace: true });
      }
    } else if (location.pathname === '/agency-portal') {
      applyPage('agencyPortal');
    } else if (location.pathname === '/agent-top-up') {
      applyPage('agentTopUp');
    } else if (location.pathname === '/agent-profile') {
      applyPage('agentProfile');
    } else if (location.pathname === '/' || location.pathname === '') {
      // SALES users → dashboard, AGENCY/CORPORATE users → booking search
      const targetPage = (user?.role === 'AGENCY' || user?.role === 'CORPORATE') ? 'search' : 'dashboard';
      applyPage(targetPage);
    }
  }, [location, user.role, navigate]);

  // Most internal page transitions (search → selection → customer → passenger → management/
  // cart, etc.) only ever call `setCurrentPage` directly, with no matching `navigate()` — so the
  // browser's history never gained an entry for them, and pressing Back skipped straight past
  // the whole flow to whatever real page was there before. Pushing one history entry per
  // forward page change (skipping changes that came FROM a location sync, i.e. this same
  // mechanism firing on the way back) makes every step in these flows a real, poppable entry.
  useEffect(() => {
    if (isFirstPageEffectRunRef.current) {
      isFirstPageEffectRunRef.current = false;
      lastSyncedPageRef.current = currentPage;
      return;
    }
    if (lastSyncedPageRef.current === currentPage) {
      // This change already came from (and has a history entry via) a location sync — nothing
      // new to push.
      return;
    }
    lastSyncedPageRef.current = currentPage;
    // The location-sync effect above resets generatedPNR/focusBookingId to whatever this pushed
    // state carries whenever the target is 'cart' (so opening the header's cart icon shows the
    // global view, not a stale PNR) — so a same-page push landing on 'cart' must carry forward
    // the PNR that was just set (e.g. by "Book"), or that reset would immediately null it out.
    navigate('/', {
      state: {
        targetPage: currentPage,
        ...(currentPage === 'cart' ? { pnrCode: generatedPNR, focusBookingId, openSection: cartOpenSection } : {}),
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage]);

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
      // Reshopping from the standalone Cart page returns there; Booking Management's own
      // Modify button (no `returnTo`) keeps returning to Booking Management as before.
      setCurrentPage(rerouteContext.returnTo === 'cart' ? 'cart' : 'management');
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
    // "Book" lands directly in the Cart page (its fare line is auto-queued there) — that's
    // where adding ancillaries/SSRs/flights and settling payment all actually live now.
    setFocusBookingId(null);
    setCartOpenSection(null);
    setCurrentPage('cart');
  };

  const handleBackToSelection = () => {
    setCurrentPage('selection');
  };

  const handleBackToCustomer = () => {
    setCurrentPage('customer');
  };

  const toggleTerminal = () => {
    setShowTerminal(prev => {
      if (prev) setTerminalHeight(0);
      return !prev;
    });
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

  const handleGoToCustomerProfiles = () => {
    navigate('/customer-profiles');
  };

  const handleGoToCrmTracking = () => {
    navigate('/crm-tracking');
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
    setFocusBookingId(typeof pnrData === 'string' ? null : (pnrData?.focusBookingId || null));
    setCartOpenSection(null);
    setCurrentPage('management');
  };

  // Opens the standalone Cart page scoped to one PNR — the primary place to view/remove/add
  // items and settle payment for that booking, without needing Booking Management at all.
  const handleOpenCart = (pnrData) => {
    setSearchData(null);
    setFlightSelectionData(null);
    setCustomerData(null);
    setPassengerData(null);

    const nextPnr =
      typeof pnrData === 'string'
        ? pnrData
        : (pnrData?.pnr || pnrData?.code || pnrData?.pnrCode || '');

    if (!nextPnr) {
      console.warn('handleOpenCart called without a valid PNR payload:', pnrData);
      return;
    }

    setGeneratedPNR(nextPnr);
    setFocusBookingId(typeof pnrData === 'string' ? null : (pnrData?.focusBookingId || null));
    setCartOpenSection(typeof pnrData === 'string' ? null : (pnrData?.openSection || null));
    setCurrentPage('cart');
  };

  const isRoundTrip = searchData?.type === 'Round Trip';
  const isMultiCity = searchData?.type === 'Multi-City';

  return (
    <div style={{ paddingBottom: showTerminal ? `${terminalHeight}px` : 0, transition: 'padding-bottom 0.25s ease', minHeight: '100vh' }}>
      <Header
        onQuickSale={toggleTerminal}
        onSearchClick={handleGoToSearch}
        onBookingClick={handleBackToBooking}
        onCashboxClick={handleGoToCashbox}
        activeTab={
          currentPage === 'dashboard' ? 'dashboard' :
            currentPage === 'search' || currentPage === 'selection' || currentPage === 'customer' || currentPage === 'passenger' || currentPage === 'management' ? 'booking' :
              currentPage === 'customerProfiles' || currentPage === 'crmTracking' ? 'customers' :
                currentPage === 'flights' ? 'flights' :
                currentPage === 'cashbox' ? 'cashbox' : 'booking'
        }
        showSalesActions={['search', 'selection', 'customer', 'passenger', 'management'].includes(currentPage)}
      />
      {/* Contextual Help Modal */}
      <Help currentPage={currentPage} />
      {/* Collapsible Vintage Theme Selector */}
      <div
        className={`fixed bottom-6 right-6 z-[200] flex flex-row-reverse items-end gap-3 no-print group transition-all`}
        style={{ pointerEvents: isThemeMenuOpen ? 'auto' : 'none' }}
      >
        <button
          onClick={() => setIsThemeMenuOpen(!isThemeMenuOpen)}
          className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-500 shadow-xl border-2 ${isThemeMenuOpen ? 'bg-slate-900 border-white text-white rotate-90' : 'bg-white/80 border-slate-200 text-slate-500 hover:scale-110'}`}
          aria-label="Toggle Theme Menu"
          style={{ pointerEvents: 'auto' }}
        >
          {isThemeMenuOpen ? <X size={18} /> : <Palette size={18} />}
        </button>

        <div className={`flex flex-row-reverse items-center gap-2 p-2 bg-white/90 backdrop-blur-xl border border-slate-200 rounded-full shadow-2xl transition-all duration-500 origin-right ${isThemeMenuOpen ? 'opacity-100 scale-100 translate-x-0 pointer-events-auto' : 'opacity-0 scale-50 translate-x-10 pointer-events-none'}`}>
          {[
            { id: 'sky', color: '#0369a1', label: 'Sky High' },
            { id: 'forest', color: '#10b981', label: 'USBA Green' },
            { id: 'teal', color: '#0369a1', label: 'Ocean Blue' },
            { id: 'ocean', color: '#1a2a44', label: 'Royal Navy' },
            { id: 'midnight', color: '#5c1b1b', label: 'Burgundy' },
            { id: 'sunrise', color: '#ea580c', label: 'Sunrise' },
            { id: 'mono', color: '#111827', label: 'Monochrome' },
            { id: 'amethyst', color: '#ffffff', label: 'White & Purple' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setTheme(t.id);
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

      {showTerminal && (
        <QuickSaleTerminal
          onClose={() => { setShowTerminal(false); setTerminalHeight(0); }}
          onTerminalSync={handleTerminalSync}
          onHeightChange={(h) => setTerminalHeight(h)}
        />
      )}

      {currentPage === 'dashboard' && (
        <Dashboard
          onNewPnr={handleBackToSearch}
          onQuickSale={toggleTerminal}
          onPnrWithoutTicket={handleGoToPnrWithoutTicket}
          onSearchClick={handleGoToSearch}
          onBookingClick={handleBackToBooking}
          onCashboxClick={handleGoToCashbox}
          onCustomerProfilesClick={handleGoToCustomerProfiles}
          onCrmTrackingClick={handleGoToCrmTracking}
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

      {currentPage === 'globalSearch' && <SearchPage onQuickSale={toggleTerminal} onBookingClick={handleBackToBooking} onSearchClick={handleGoToSearch} onCashboxClick={handleGoToCashbox} onViewPNR={handleViewPNR} onOpenCart={handleOpenCart} />}

      {currentPage === 'cashbox' && (
        <CashboxClosing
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
        <OneWayCustomerDetails initialData={selectedCustomerForBooking} onBack={handleBackToSelection} onContinue={(data) => { setCustomerData(data); handleContinueToPassenger(); }} searchData={searchData} flightSelectionData={flightSelectionData} onBookingClick={handleBackToBooking} onSearchClick={handleGoToSearch} onCashboxClick={handleGoToCashbox} />
      )}

      {currentPage === 'passenger' && (
        <OneWayPassengerDetails onBack={handleBackToCustomer} onBook={handleContinueToManagement} searchData={searchData} flightSelectionData={flightSelectionData} customerData={customerData} onBookingClick={handleBackToBooking} onSearchClick={handleGoToSearch} onCashboxClick={handleGoToCashbox} />
      )}

      {currentPage === 'management' && (
        <BookingManagement searchData={searchData} flightSelectionData={flightSelectionData} customerData={customerData} passengerData={passengerData} onHome={handleBackToSearch} generatedPNR={generatedPNR} onBookingClick={handleBackToBooking} onSearchClick={handleGoToSearch} onCashboxClick={handleGoToCashbox} onAddTicket={handleAddTicket} onViewPNR={handleViewPNR} onOpenCart={handleOpenCart} onReroute={handleReroute} rerouteContext={rerouteContext} onClearReroute={clearReroute} />
      )}

      {currentPage === 'waitlistQueue' && (
        <WaitlistQueue onBookingClick={handleBackToBooking} onSearchClick={handleGoToSearch} onCashboxClick={handleGoToCashbox} onViewPNR={handleViewPNR} />
      )}

      {currentPage === 'cart' && (
        <CartPage
          onQuickSale={toggleTerminal}
          onBookingClick={handleBackToBooking}
          onSearchClick={handleGoToSearch}
          onCashboxClick={handleGoToCashbox}
          onViewPNR={handleViewPNR}
          onOpenCart={handleOpenCart}
          pnrCode={generatedPNR}
          focusBookingId={focusBookingId}
          openSection={cartOpenSection}
          searchData={searchData}
          flightSelectionData={flightSelectionData}
          onReroute={handleReroute}
          rerouteContext={rerouteContext}
          onClearReroute={clearReroute}
        />
      )}

      {currentPage === 'flights' && <FlightsBoard onViewPNR={handleViewPNR} />}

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

      {currentPage === 'allAgenciesDocs' && (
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
      {currentPage === 'documentation' && (
        <Documentation
          onBookingClick={handleBackToBooking}
          onSearchClick={handleGoToSearch}
          onCashboxClick={handleGoToCashbox}
        />
      )}
    </div>
  );
};

// Main App Component with Auth and Routing
function App() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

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

  const showQueue = user && (user.role === 'ADMIN' || user.role === 'SALES');

  const getAppContent = () => {
    if (!user) return <Login />;

    const handleGoToSearch = () => navigate('/', { state: { targetPage: 'search' } });
    const handleBackToBooking = () => navigate('/', { state: { targetPage: (user?.role === 'AGENCY' || user?.role === 'CORPORATE') ? 'search' : 'dashboard' } });
    const handleGoToCashbox = () => navigate('/', { state: { targetPage: 'cashbox' } });

    const commonProps = {
        onSearchClick: handleGoToSearch,
        onBookingClick: handleBackToBooking,
        onCashboxClick: handleGoToCashbox
    };

    if (location.pathname === '/documentation') return <Documentation {...commonProps} />;
    if (location.pathname === '/docs/customer-profile/create') return <CreateCustomerGuide {...commonProps} />;
    if (location.pathname === '/docs/customer-profile/blacklist') return <BlacklistCustomerGuide {...commonProps} />;
    if (location.pathname === '/docs/customer-profile/history') return <BookingHistoryGuide {...commonProps} />;
    if (location.pathname === '/support') return <SupportPage {...commonProps} />;

    if (user.role === 'ADMIN') return <AdminDashboard />;
    if (user.role === 'AGENCY' || user.role === 'CORPORATE' || user.role === 'SALES') return <SalesModule />;

    return <Login />;
  };

  return (
    <>
      {getAppContent()}
      {showQueue && <QueueWidget onOpenWaitlist={() => navigate('/', { state: { targetPage: 'waitlistQueue' } })} />}
    </>
  );
}

export default App;
