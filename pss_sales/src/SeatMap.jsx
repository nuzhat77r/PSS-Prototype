import React, { useState, useMemo } from 'react';
import { Ban, Accessibility, Armchair, Trash2, CheckCircle, User, Plane, ArrowUp, Crown, Users, Lock } from 'lucide-react';

// --- HELPER COMPONENTS ---

const AuthModal = ({ isOpen, onClose, onConfirm, targetSeat }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (username === 'admin' && password === 'admin123') {
      onConfirm();
      onClose();
    } else {
      setError('Invalid credentials');
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-lg shadow-2xl w-80 p-6 transform transition-all scale-100">
        <div className="flex flex-col items-center mb-4">
          <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mb-2">
            <Lock className="text-red-500" size={24} />
          </div>
          <h3 className="text-lg font-bold text-gray-800">Cabin Restricted</h3>
          <p className="text-xs text-center text-gray-500 mt-1">
            Authorization required to assign <b>{targetSeat}</b> (Business Class)
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Username</label>
            <input 
              type="text" 
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoFocus
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Password</label>
            <input 
              type="password" 
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          
          {error && <div className="text-xs text-red-500 font-bold text-center">{error}</div>}

          <div className="flex gap-2 pt-2">
            <button 
              type="button" 
              onClick={onClose}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-xs font-bold text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-md text-xs font-bold hover:bg-blue-700 transition-colors shadow-sm"
            >
              Authorize
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// --- CUSTOM ICON COMPONENTS ---

const MaleIcon = ({ size = 24, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 10 13" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <path d="M5.05575 5.2C3.57286 5.17727 2.44009 3.99687 2.43006 2.6C2.45455 1.14473 3.65578 0.010205 5.05575 0C6.53995 0.055575 7.67091 1.18051 7.68147 2.6C7.65228 4.05642 6.45716 5.19014 5.05575 5.2ZM7.17867 5.73937C9.04502 5.76094 9.99139 7.38203 10 9.00312V13H8.17036L8.17038 9.48725C8.12583 9.24441 7.95972 9.16205 7.80755 9.18587C7.66508 9.20817 7.53481 9.32346 7.52791 9.48725V13H2.44422V9.48725C2.4053 9.25613 2.25683 9.16726 2.11238 9.17623C1.9577 9.18586 1.80766 9.3077 1.80175 9.48725V13H7.74173e-05V9.00312C-0.0106442 7.27547 1.09304 5.75218 2.83515 5.73937H7.17867Z" fill="currentColor" />
  </svg>
);

const FemaleIcon = ({ size = 24, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 10 13" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <path d="M5.54167 4.74966C6.07708 4.69462 6.57083 4.59838 7 4.46973C6.86125 4.24821 6.58333 3.60594 6.58333 2.80834C6.58333 1.81184 6.58333 0.98115 5.33333 1.14695C4.70833 0.483072 2.41667 0.483072 2.41667 2.47674C2.41667 3.63937 2.20833 4.13812 2 4.47006C2.42917 4.59872 2.92292 4.69496 3.45833 4.75" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M6.56159 5.75C8.26751 5.76991 9.13253 7.2663 9.1404 8.76269V12.4521H7.46804L7.46805 9.20958C7.42733 8.98542 7.2755 8.9094 7.13641 8.93138C7.00619 8.95197 6.88712 9.05839 6.88081 9.20958V12.4521H2.23411V9.20958C2.19854 8.99624 2.06283 8.91421 1.9308 8.92249C1.78942 8.93138 1.65227 9.04384 1.64687 9.20958V12.4521H7.07625e-05V8.76269C-0.00972924 7.16794 0.999081 5.76182 2.59144 5.75H6.56159Z" fill="currentColor" />
  </svg>
);

const ChildIcon = ({ size = 24, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 80 100" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <circle cx="40" cy="30" r="16" fill="currentColor" />
    <path d="M15,90 C15,60 25,55 40,55 C55,55 65,60 65,90 L15,90 Z" fill="currentColor" />
  </svg>
);

const FemaleChildIcon = ({ size = 24, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 80 100" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <path d="M24,44 L56,44 C62,44 60,30 54,20 C48,10 32,10 26,20 C20,30 18,44 24,44 Z" fill="currentColor" />
    <path d="M15,90 C15,60 25,55 40,55 C55,55 65,60 65,90 L15,90 Z" fill="currentColor" />
  </svg>
);

// --- MATERNITY ICON (For Fariha/Adult) ---
const MaternityIcon = ({ size = 24, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <circle cx="50" cy="25" r="16" fill="currentColor" />
    <path d="M36 20 C20 20 15 32 20 40 C22 42 35 34 38 30" fill="currentColor" />
    <path fillRule="evenodd" clipRule="evenodd" d="M15 55 C15 42 28 42 50 42 C72 42 85 42 85 55 V 95 H 15 V 55 Z M 65 65 C 65 70 60 75 52 75 C 46 75 42 70 42 65 C 42 60 46 55 52 55 C 60 55 65 60 65 65 Z M 35 80 C 40 78 45 78 52 78 C 65 78 75 70 75 65 C 75 60 70 52 60 52 C 50 52 45 55 40 60 C 30 70 30 78 35 80 Z" fill="currentColor" />
  </svg>
);

// --- PREVIOUS INFANT ICON (For Zayan/Badge) ---
// This is the specific SVG you provided earlier
const InfantIcon = ({ size = 24, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <path d="M13.0709 8.94982L15.1224 6.89782C15.7603 7.06871 16.4367 7.02434 17.0468 6.7716C17.657 6.51886 18.1666 6.07186 18.4968 5.49994C18.827 4.92802 18.9592 4.26313 18.873 3.60839C18.7868 2.95365 18.487 2.34565 18.02 1.87868C17.553 1.41172 16.945 1.11188 16.2903 1.02567C15.6356 0.939468 14.9707 1.07171 14.3988 1.40189C13.8268 1.73207 13.3798 2.24174 13.1271 2.85185C12.8744 3.46196 12.83 4.13842 13.0009 4.77632L10.9499 6.82832" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M18.3744 14.2528L5.64637 1.52482L3.70187 3.46982L7.59087 9.12632L6.17687 11.2478L8.47487 13.5458L10.5964 12.1318L16.4299 16.1973L18.3744 14.2528Z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M7.40287 9.09932C6.54196 8.84778 5.62924 8.83244 4.76037 9.05492C3.89149 9.27739 3.09846 9.72949 2.46438 10.3638C0.511875 12.3163 0.511875 15.4823 2.46438 17.4348C4.41688 19.3873 7.58287 19.3873 9.53537 17.4348C10.1698 16.8008 10.622 16.0078 10.8445 15.1389C11.0671 14.27 11.0519 13.3573 10.8004 12.4963" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const VipIcon = ({ size = 24, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 16" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <text x="12" y="11.5" fontSize="10" fontWeight="900" textAnchor="middle" fill="currentColor" style={{ fontFamily: 'sans-serif' }}>VIP</text>
  </svg>
);

// --- MAIN COMPONENT ---

const SeatMap = ({ activeTool, setActiveTool, seatLabels, setSeatLabels, onSeatSelect, occupiedSeats, pendingSeats, assignTarget, passengers = [], defaultSeatStatuses = {}, inputs = {}, isAssigning = false, selectedIds = new Set(), aircraftType = 'Generic', showSidebar = true, widthClass = 'w-[400px]', minimal = false }) => {
  const [hoveredSeat, setHoveredSeat] = useState(null);
  const [hoverCardPosition, setHoverCardPosition] = useState(null);
  const [invalidSeatClick, setInvalidSeatClick] = useState(null);
  const [authPopup, setAuthPopup] = useState({ isOpen: false, seatNum: null, callback: null });

  const targetCabin = assignTarget?.cabin || null;

  // --- CONFIGURATION ---

  const BLOCK_TOOL = { id: 'Block', label: 'Block', icon: Ban, color: 'text-red-500', bg: 'bg-red-100' };

  // Status Tags (Using MaternityIcon to represent 'Infant on Lap' status conceptually in Legend)
  const STATUS_TAGS = [
    { id: 'VIP', label: 'VIP', icon: VipIcon, color: 'text-yellow-600', bg: 'bg-yellow-100' },
    { id: 'Infant', label: 'Infant', icon: InfantIcon, color: 'text-[#8D4E38]', bg: 'bg-[#F5E6E0]' },
    { id: 'WCHR', label: 'WCHR', icon: Accessibility, color: 'text-blue-500', bg: 'bg-blue-100' },
    { id: 'UM', label: 'UM', icon: User, color: 'text-purple-500', bg: 'bg-purple-100' }
  ];

  const PASSENGER_KEY = [
    { id: 'Male', label: 'Male', icon: MaleIcon, color: 'text-blue-600', bg: 'bg-blue-50' },
    { id: 'Female', label: 'Female', icon: FemaleIcon, color: 'text-purple-500', bg: 'bg-purple-50' },
    { id: 'ChildM', label: 'Child (M)', icon: ChildIcon, color: 'text-blue-500', bg: 'bg-blue-50' },
    { id: 'ChildF', label: 'Child (F)', icon: FemaleChildIcon, color: 'text-pink-500', bg: 'bg-pink-50' }
  ];

  const ALL_LEGEND_DEFS = [...STATUS_TAGS, BLOCK_TOOL];

  // --- HELPERS ---

  const getSeatStatus = (seatNum) => {
    return defaultSeatStatuses[seatNum] || 'available';
  };

  const seatOccupants = useMemo(() => {
    const map = {};
    if (passengers) {
      passengers.forEach(p => {
        if (p.type === 'I' && !p.infantWithSeat) return;
        if (p.seat) p.seat.split('+').forEach(s => map[s] = p);
      });
      Object.entries(inputs).forEach(([passengerId, data]) => {
        if (data.seat) {
          const passenger = passengers.find(p => p.id === parseInt(passengerId));
          if (passenger && !(passenger.type === 'I' && !passenger.infantWithSeat)) {
            data.seat.split('+').forEach(s => map[s] = passenger);
          }
        }
      });
    }
    return map;
  }, [passengers, inputs]);

  const hasLapInfant = (occupant) => {
    if (!occupant || !occupant.id) return false;
    return passengers.some(infant => infant.infantParentId === occupant.id && !infant.infantWithSeat);
  };

  // UPDATED BADGE LOGIC
  const getPassengerBadge = (occupant) => {
    if (!occupant) return null;

    // 1. If passenger has a lap infant (Fariha), override icon with Maternity Icon
    if (hasLapInfant(occupant)) {
      return { icon: MaternityIcon, color: 'text-[#8D4E38]', label: 'Parent & Infant' };
    }

    // 2. Standard Logic
    if (occupant.type === 'I' && occupant.infantWithSeat) return { icon: InfantIcon, color: 'text-orange-600', label: 'Infant (Seat)' };
    if (occupant.type === 'I' && !occupant.infantWithSeat) return null;

    if (occupant.type === 'C') {
      if (occupant.gender === 'Female') return { icon: FemaleChildIcon, color: 'text-pink-500', label: 'Child (F)' };
      return { icon: ChildIcon, color: 'text-blue-500', label: 'Child (M)' };
    }
    if (occupant.type === 'F') return { icon: FemaleIcon, color: 'text-purple-500', label: 'Female' };
    return { icon: MaleIcon, color: 'text-blue-600', label: 'Male' };
  };

  const handleToolSelect = (toolId) => setActiveTool(activeTool === toolId ? null : toolId);

  const handleSeatClick = (seatNum, defaultStatus, seatCabin) => {
    if (!activeTool) {
      if (assignTarget) {
        // --- 1. CABIN CHECK ---
        // Assuming 'J' = Business/First and 'Y' = Economy.
        // If passenger is 'Y' but tries to click 'J', we require auth.
        // If passenger is 'J' clicking 'Y' -> typically allowed, but could restrict too. 
        // Based on user request: "if I select a seat from other cabin"
        
        const isCabinRestricted = targetCabin && seatCabin && targetCabin !== seatCabin;
        
        // Specifically enforcing validation if target=Y and seat=J (Upgrade attempt)
        // or just general mismatch as per "other cabin" request.
        if (isCabinRestricted) {
           // Check if we need auth.
           // For simplicity, ANY cabin mismatch triggers it. 
           setAuthPopup({
             isOpen: true,
             seatNum: seatNum,
             callback: () => {
               // On success:
               checkAvailabilityAndProceed(seatNum, defaultStatus);
             }
           });
           return;
        }

        checkAvailabilityAndProceed(seatNum, defaultStatus);
        return;
      }

      // If just viewing (not assigning specific target)
      if (defaultStatus === 'occupied' && !pendingSeats.has(seatNum)) return;
      if (onSeatSelect) onSeatSelect(seatNum);
      return;
    }

    if (activeTool === 'Block') {
      setSeatLabels(prev => {
        const currentLabel = prev[seatNum];
        const newState = { ...prev };
        if (currentLabel === 'Block') {
          delete newState[seatNum];
          return newState;
        }
        if ((defaultStatus === 'blocked' || defaultStatus === 'web-checkin' || defaultStatus === 'kiosk-checkin') && !currentLabel) {
          newState[seatNum] = 'Available';
          return newState;
        }
        newState[seatNum] = 'Block';
        return newState;
      });
    }
  };

  const checkAvailabilityAndProceed = (seatNum, defaultStatus) => {
    const isAvailable = defaultStatus === 'available';
    if (!isAvailable) {
      setInvalidSeatClick(seatNum);
      setTimeout(() => setInvalidSeatClick(null), 400);
      return;
    }
    if (onSeatSelect) onSeatSelect(seatNum);
  };

  // --- SEAT RENDERER ---

  const renderSeat = (seatNum, defaultStatus = 'available', type = 'economy', isExit = false) => {
    const assignedLabelId = seatLabels[seatNum];
    const assignedLegend = ALL_LEGEND_DEFS.find(l => l.id === assignedLabelId);
    let effectiveStatus = defaultStatus;

    if (assignedLabelId === 'Block') effectiveStatus = 'blocked';
    else if (assignedLabelId === 'Available') effectiveStatus = 'available';
    if (pendingSeats.has(seatNum)) { effectiveStatus = 'pending'; }
    else if (occupiedSeats.has(seatNum)) { effectiveStatus = 'occupied'; }

    const cabinMap = { 'first': 'J', 'business': 'J', 'economy': 'Y' };
    const seatCabin = cabinMap[type] || 'Y';
    
    // Dimming Logic: Dim if cabin mismatch AND not authenticated/override?
    // User requested: "default seats from business or others are already dimmed"
    // We keep the visual dimming but allow click to trigger popup.
    const isAvailableForAssignment = effectiveStatus === 'available';
    const shouldDim = selectedIds.size > 0 && !isAssigning && !isAvailableForAssignment && effectiveStatus !== 'pending';
    const shouldDimCabin = targetCabin && targetCabin !== seatCabin && !isAssigning;
    const isInvalidClick = invalidSeatClick === seatNum;

    let bgColor = 'bg-white border-gray-300 text-gray-600';
    switch (effectiveStatus) {
      case 'pending': bgColor = 'bg-green-100 border-green-500 text-green-700 font-bold shadow-md transform scale-105'; break;
      case 'occupied': bgColor = 'bg-blue-100 border-blue-200 text-blue-400 cursor-not-allowed'; break;
      case 'blocked': bgColor = 'bg-gray-100 border-gray-200 text-gray-300'; break;
      case 'web-checkin': bgColor = 'bg-gray-200 border-gray-300 text-gray-500'; break;
      case 'kiosk-checkin': bgColor = 'bg-gray-300 border-gray-400 text-gray-600'; break;
      default:
        if (selectedIds.size > 0 && !isAssigning) bgColor = 'bg-white border-blue-400 text-gray-700 shadow-lg';
        else bgColor = 'bg-white border-gray-300 text-gray-600';
    }
    if (isExit) bgColor += ' ring-1 ring-red-200';

    const occupant = seatOccupants[seatNum];
    const hasIconLegend = assignedLegend && assignedLabelId !== 'Block' && assignedLabelId !== 'Available';

    // Get badge (This determines if we show Male, Female, or the Maternity Icon)
    const passengerBadge = (effectiveStatus === 'occupied' || effectiveStatus === 'pending') ? getPassengerBadge(occupant) : null;
    const hasPassengerBadge = passengerBadge && !hasIconLegend;
    const hasVisualContent = hasIconLegend || hasPassengerBadge;

    const sizeClass = type === 'business' ? 'w-10 h-10' : 'w-8 h-8';
    const cursor = activeTool ? 'cursor-crosshair' : (effectiveStatus === 'occupied' ? 'cursor-not-allowed' : 'cursor-pointer');

    const withLapInfant = (effectiveStatus === 'occupied' || effectiveStatus === 'pending') && hasLapInfant(occupant);

    let tooltipText = occupant ? `${occupant.name} (Seq ${occupant.seq})` : `Seat ${seatNum}`;
    if (withLapInfant) {
      const infant = passengers.find(p => p.infantParentId === occupant.id && !p.infantWithSeat);
      if (infant) tooltipText += ` + Infant: ${infant.name}`;
    }

    return (
      <div
        onClick={() => handleSeatClick(seatNum, defaultStatus, seatCabin)}
        onMouseEnter={(e) => {
          setHoveredSeat(seatNum);
          const rect = e.currentTarget.getBoundingClientRect();
          setHoverCardPosition({ top: rect.top, left: rect.right + 8 });
        }}
        onMouseLeave={() => { setHoveredSeat(null); setHoverCardPosition(null); }}
        title={tooltipText}
        className={`relative flex items-center justify-center ${sizeClass} rounded-md border ${bgColor} ${cursor} hover:shadow-md transition-all group ${shouldDim || shouldDimCabin ? 'opacity-30' : ''} ${isInvalidClick ? 'animate-shake bg-red-100 border-red-400' : ''}`}
      >
        {/* 1. SEAT NUMBER (Top-Left) */}
        <span className={`
                  transition-all duration-200 pointer-events-none
                  ${hasVisualContent
            ? 'absolute top-0.5 left-0.5 text-[7px] font-bold leading-none z-20 text-gray-500 bg-white/50 rounded px-0.5'
            : 'text-[10px] font-bold'
          }
              `}>
          {seatNum}
        </span>

        {isExit && <span className="absolute -top-1 -left-1 text-[6px] text-red-500 font-black bg-white px-0.5 rounded border border-red-100 z-10"></span>}



        {/* 3. MAIN PASSENGER ICON (Anchored Bottom-Center) */}
        {/* This will show MaternityIcon for Fariha (Adult), Male/Female for others */}
        {hasIconLegend && (
          <div className={`absolute bottom-0 inset-x-0 flex justify-center pb-0.5 ${assignedLegend.color}`}>
            <assignedLegend.icon size={type === 'business' ? 18 : 16} />
          </div>
        )}
        {hasPassengerBadge && (
          <div className={`absolute bottom-0 inset-x-0 flex justify-center pb-0.5 ${passengerBadge.color}`}>
            <passengerBadge.icon size={type === 'business' ? 18 : 16} />
          </div>
        )}
      </div>
    );
  };

  const renderRowLabel = (num) => (<div className="w-6 flex items-center justify-center text-[10px] text-gray-300 font-mono font-bold">{num}</div>);

  // --- LAYOUTS ---

const renderB737Layout = () => {

    const BUSINESS_ZONES = [
      {
        id: '1',
        start: 1,
        end: 2,
        color: 'bg-blue-400',
        labelBg: 'bg-blue-600',
        zoneBg: 'bg-blue-100/20',
        seatLayout: ['A', 'C', 'D', 'F'],
        title: 'Business Class',
        icon: Crown
      }
    ];

    const ECONOMY_ZONES = [
      {
        id: '2',
        start: 6,
        end: 16,
        color: 'bg-emerald-400',
        labelBg: 'bg-emerald-600',
        zoneBg: 'bg-emerald-100/10'
      },
      {
        id: '3',
        start: 17,
        end: 23,
        color: 'bg-amber-400',
        labelBg: 'bg-amber-600',
        zoneBg: 'bg-amber-100/10'
      },
      {
        id: '4',
        start: 24,
        end: 31,
        color: 'bg-violet-400',
        labelBg: 'bg-violet-600',
        zoneBg: 'bg-violet-100/10'
      }
    ];

    return (
      <div className={`flex flex-col items-center pb-20 relative select-none ${minimal ? 'pt-4' : 'pt-10'}`}>

        {/* FUSELAGE CONTAINER */}
        <div 
          className={`w-[270px] bg-white relative shadow-2xl overflow-visible ${minimal ? 'rounded-xl border border-gray-200 pt-10 min-h-[500px]' : 'border-x-4 border-t-4 border-gray-300 min-h-[900px] pt-48'}`}
          style={minimal ? {} : { borderTopLeftRadius: '50% 340px', borderTopRightRadius: '50% 340px' }}
        >

          {!minimal && (
            <>
              {/* COCKPIT WINDOWS - TRACED FROM IMAGE */}
              <div className="absolute top-12 left-1/2 -translate-x-1/2 z-20 w-full flex justify-center">
                 <svg width="188" height="116" viewBox="0 0 125 77" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M63.6313 21.9184V0.918373L96.1313 21.9184L91.6313 36.9184L63.6313 21.9184Z" fill="#1E293B" />
                    <path d="M93.6313 38.9184L98.6313 23.4184C104.231 29.0184 111.631 43.7517 114.631 50.4184H98.6313L93.6313 38.9184Z" fill="#334155" />
                    <path d="M114.631 53.9184H101.631C103.298 58.7517 107.031 68.9184 108.631 70.9184C110.231 72.9184 113.298 75.085 114.631 75.9184H124.131C122.531 69.1184 117.131 58.4184 114.631 53.9184Z" fill="#475569" />
                    <path d="M61.1313 21.9184V0.918373L28.6313 21.9184L33.1313 36.9184L61.1313 21.9184Z" fill="#1E293B" />
                    <path d="M31.1313 38.9184L26.1313 23.4184C20.5313 29.0184 13.1313 43.7517 10.1313 50.4184H26.1313L31.1313 38.9184Z" fill="#334155" />
                    <path d="M10.1313 53.9184H23.1313C21.4646 58.7517 17.7313 68.9184 16.1313 70.9184C14.5313 72.9184 11.4646 75.085 10.1313 75.9184H0.631302C2.2313 69.1184 7.6313 58.4184 10.1313 53.9184Z" fill="#475569" />
                 </svg>
              </div>

              {/* FRONT EXITS (Doors 1L / 1R) - Adjusted top position to sit behind the longer nose */}
              <div className="absolute top-60 -left-8 flex flex-col items-center z-50">
                <div className="w-5 h-5 bg-red-600 text-white rounded-md shadow-md flex items-center justify-center border-2 border-white">
                  <ArrowUp size={10} className="-rotate-90" strokeWidth={4} />
                </div>
                <span className="text-[6px] font-bold text-gray-400 mt-0.5">EXIT</span>
              </div>
              <div className="absolute top-60 -right-8 flex flex-col items-center z-50">
                <div className="w-5 h-5 bg-red-600 text-white rounded-md shadow-md flex items-center justify-center border-2 border-white">
                  <ArrowUp size={10} className="rotate-90" strokeWidth={4} />
                </div>
                <span className="text-[6px] font-bold text-gray-400 mt-0.5">EXIT</span>
              </div>
            </>
          )}

          {/* 2. BUSINESS CLASS (Zone 1) */}
          <div className="px-6 mb-4 relative">
            <div className={`relative z-10 text-center text-[9px] text-blue-800 uppercase tracking-widest mb-3 font-bold flex items-center justify-center gap-2 ${minimal ? '' : 'pt-2'}`}>
              <Crown size={10} /> Business Class
            </div>

            {BUSINESS_ZONES.map((zone) => (
              <div key={zone.id} className="relative mb-2">
                <div className={`absolute top-0 bottom-0 -left-1 -right-1 rounded-md z-0 ${zone.zoneBg}`}></div>
                <div className={`absolute -right-5 top-2 bottom-2 w-1.5 rounded-full opacity-80 z-10 ${zone.color}`}></div>
                <div className={`absolute -right-7 top-0 text-[9px] font-black text-white px-1.5 py-0.5 rounded shadow-sm z-30 ${zone.labelBg}`}>
                  Z{zone.id}
                </div>

                {Array.from({ length: zone.end - zone.start + 1 }).map((_, i) => {
                  const rowNum = zone.start + i;
                  return (
                    <div key={rowNum} className="flex justify-between items-center mb-4 pr-1 relative z-10">
                      <div className="flex gap-3">
                        {renderSeat(`${rowNum}${zone.seatLayout[0]}`, getSeatStatus(`${rowNum}${zone.seatLayout[0]}`), 'business')}
                        {renderSeat(`${rowNum}${zone.seatLayout[1]}`, getSeatStatus(`${rowNum}${zone.seatLayout[1]}`), 'business')}
                      </div>
                      {renderRowLabel(rowNum)}
                      <div className="flex gap-3">
                        {renderSeat(`${rowNum}${zone.seatLayout[2]}`, getSeatStatus(`${rowNum}${zone.seatLayout[2]}`), 'business')}
                        {renderSeat(`${rowNum}${zone.seatLayout[3]}`, getSeatStatus(`${rowNum}${zone.seatLayout[3]}`), 'business')}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* 3. GALLEY */}
          <div className="h-8 mx-1 bg-gray-100 border-y border-gray-300 mb-3 flex items-center justify-between px-3 shadow-inner relative z-10">
            <div className="flex items-center gap-1 opacity-40">
              <div className="w-6 h-5 border border-gray-400 rounded bg-white flex items-center justify-center text-[5px]">GAL</div>
              <div className="w-6 h-5 border border-gray-400 rounded bg-white flex items-center justify-center text-[5px]">LAV</div>
            </div>
            <div className="flex items-center gap-1 opacity-40">
              <div className="w-6 h-5 border border-gray-400 rounded bg-white flex items-center justify-center text-[5px]">LAV</div>
            </div>
          </div>

          {/* 4. ECONOMY CLASS */}
          <div className="px-3 relative">

            {/* WING INDICATORS */}
            <div className="absolute top-[180px] -left-7 w-4 h-[340px] bg-gray-200 border-r border-gray-300 rounded-l-md flex flex-col justify-center items-center shadow-sm z-0">
              <span className="-rotate-90 text-[7px] font-black text-gray-400 tracking-widest whitespace-nowrap">WING</span>
            </div>
            <div className="absolute top-[180px] -right-7 w-4 h-[340px] bg-gray-200 border-l border-gray-300 rounded-r-md flex flex-col justify-center items-center shadow-sm z-0">
              <span className="rotate-90 text-[7px] font-black text-gray-400 tracking-widest whitespace-nowrap">WING</span>
            </div>

            <div className="relative z-10 text-center text-[9px] text-gray-600 uppercase tracking-widest mb-3 font-bold flex items-center justify-center gap-2 pt-2">
              <Users size={10} /> Economy Class
            </div>

            {ECONOMY_ZONES.map((zone) => (
              <div key={zone.id} className="relative mb-2">
                <div className={`absolute top-0 bottom-0 -left-1 -right-1 rounded-md z-0 ${zone.zoneBg}`}></div>
                <div className={`absolute -right-1 top-2 bottom-2 w-1.5 rounded-full opacity-80 z-10 ${zone.color}`}></div>
                <div className={`absolute -right-3 top-0 text-[9px] font-black text-white px-1.5 py-0.5 rounded shadow-sm z-30 ${zone.labelBg}`}>
                  Z{zone.id}
                </div>

                {Array.from({ length: zone.end - zone.start + 1 }).map((_, i) => {
                  const rowNum = zone.start + i;
                  if (rowNum === 13) return null;
                  const isExit = rowNum === 14 || rowNum === 15;
                  const hasGapBelow = rowNum === 12 || rowNum === 14;
                  const marginBottom = hasGapBelow ? 40 : 8;
                  const rowStyle = hasGapBelow ? "mb-10" : "mb-2";
                  const nextRow = rowNum === 12 ? 14 : rowNum + 1;
                  const connectToNext = nextRow <= zone.end;

                  return (
                    <div key={rowNum} className={`flex justify-between items-center ${rowStyle} z-10 relative pl-1 pr-2`}>
                      <div
                        className={`absolute -right-1 top-full w-1.5 opacity-80 z-10 ${zone.color}`}
                        style={{ height: connectToNext ? `${marginBottom}px` : '0px', display: connectToNext ? 'block' : 'none' }}
                      ></div>
                      {isExit && (
                        <div className="absolute -left-9 top-1/2 -translate-y-1/2 flex flex-col items-center z-40">
                          <div className="w-4 h-4 bg-red-600 text-white rounded-full shadow-md flex items-center justify-center border-2 border-white">
                            <ArrowUp size={8} className="-rotate-90" strokeWidth={4} />
                          </div>
                        </div>
                      )}
                      <div className="flex gap-0.5">
                        {renderSeat(`${rowNum}A`, getSeatStatus(`${rowNum}A`), 'economy', isExit)}
                        {renderSeat(`${rowNum}B`, getSeatStatus(`${rowNum}B`), 'economy', isExit)}
                        {renderSeat(`${rowNum}C`, getSeatStatus(`${rowNum}C`), 'economy', isExit)}
                      </div>
                      {renderRowLabel(rowNum)}
                      <div className="flex gap-0.5">
                        {renderSeat(`${rowNum}D`, getSeatStatus(`${rowNum}D`), 'economy', isExit)}
                        {renderSeat(`${rowNum}E`, getSeatStatus(`${rowNum}E`), 'economy', isExit)}
                        {renderSeat(`${rowNum}F`, getSeatStatus(`${rowNum}F`), 'economy', isExit)}
                      </div>
                      {isExit && (
                        <div className="absolute -right-9 top-1/2 -translate-y-1/2 flex flex-col items-center z-40">
                          <div className="w-4 h-4 bg-red-600 text-white rounded-full shadow-md flex items-center justify-center border-2 border-white">
                            <ArrowUp size={8} className="rotate-90" strokeWidth={4} />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* REAR EXITS */}
          <div className="mt-4 relative w-full h-12">
            <div className="absolute top-2 -left-8 flex flex-col items-center z-50">
              <span className="text-[6px] font-bold text-gray-400 mb-0.5">EXIT</span>
              <div className="w-5 h-5 bg-red-600 text-white rounded-md shadow-md flex items-center justify-center border-2 border-white">
                <ArrowUp size={10} className="-rotate-90" strokeWidth={4} />
              </div>
            </div>
            <div className="absolute top-2 -right-8 flex flex-col items-center z-50">
              <span className="text-[6px] font-bold text-gray-400 mb-0.5">EXIT</span>
              <div className="w-5 h-5 bg-red-600 text-white rounded-md shadow-md flex items-center justify-center border-2 border-white">
                <ArrowUp size={10} className="rotate-90" strokeWidth={4} />
              </div>
            </div>
          </div>

          {/* TAIL */}
          <div className="border-t-2 border-gray-200 bg-gray-50 p-4 flex flex-col items-center gap-2 rounded-b-[40px]">
            <div className="flex justify-between w-full px-4 opacity-50">
              <div className="w-8 h-6 border border-gray-400 bg-white text-[6px] flex items-center justify-center">LAV</div>
              <div className="w-10 h-6 border border-gray-400 bg-white text-[6px] flex items-center justify-center">GAL</div>
              <div className="w-8 h-6 border border-gray-400 bg-white text-[6px] flex items-center justify-center">LAV</div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderGenericLayout = () => {
    return (
      <div className="flex flex-col items-center gap-6 pb-20">
        <div className="w-full">
          <div className="text-center text-[9px] text-gray-400 uppercase tracking-widest mb-2 font-bold">First Class</div>
          <div className="bg-white p-3 rounded-xl border border-gray-200 shadow-sm flex justify-center gap-4">
            {renderSeat('1A', getSeatStatus('1A'), 'first')}{renderRowLabel(1)}{renderSeat('1C', getSeatStatus('1C'), 'first')}
          </div>
        </div>
        <div className="w-full">
          <div className="text-center text-[9px] text-gray-400 uppercase tracking-widest mb-2 font-bold">Business</div>
          <div className="bg-white p-3 rounded-xl border border-blue-100 shadow-sm flex justify-center gap-2 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-1 h-full bg-blue-500"></div>
            <div className="flex gap-2">{renderSeat('2A', getSeatStatus('2A'), 'business')}{renderSeat('2C', getSeatStatus('2C'), 'business')}</div>
            {renderRowLabel(2)}
            <div className="flex gap-2">{renderSeat('2D', getSeatStatus('2D'), 'business')}{renderSeat('2F', getSeatStatus('2F'), 'business')}</div>
          </div>
        </div>
        <div className="w-full">
          <div className="text-center text-[9px] text-gray-400 uppercase tracking-widest mb-2 font-bold">Economy</div>
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col gap-3">
            {Array.from({ length: 10 }).map((_, i) => {
              const rowNum = 3 + i;
              return (
                <div key={rowNum} className="flex justify-center items-center gap-3">
                  <div className="flex gap-1">{renderSeat(`${rowNum}A`, getSeatStatus(`${rowNum}A`))}{renderSeat(`${rowNum}B`, getSeatStatus(`${rowNum}B`))}</div>
                  {renderRowLabel(rowNum)}
                  <div className="flex gap-1">{renderSeat(`${rowNum}C`, getSeatStatus(`${rowNum}C`))}{renderSeat(`${rowNum}D`, getSeatStatus(`${rowNum}D`))}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={`flex flex-col ${widthClass} h-full shrink-0 z-40 shadow-xl bg-white border-l border-gray-200 relative`}>
      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-4px); }
          75% { transform: translateX(4px); }
        }
        .animate-shake {
          animation: shake 0.3s ease-in-out;
        }
      `}</style>
      
      {/* AUTH MODAL */}
      <AuthModal 
        isOpen={authPopup.isOpen} 
        seatNum={authPopup.seatNum}
        targetSeat={authPopup.seatNum}
        onClose={() => setAuthPopup({ ...authPopup, isOpen: false })}
        onConfirm={() => {
          if (authPopup.callback) authPopup.callback();
        }}
      />

      {/* HEADER */}
      {!minimal && (
      <div className="h-20 shrink-0 px-4 border-b border-gray-100 bg-white z-10 flex justify-between items-center">
        {!activeTool && assignTarget ? (
          <div className="flex-1 bg-blue-50 border border-blue-100 rounded-lg p-2 flex items-center gap-3 animate-in fade-in duration-200">
            <div className="bg-blue-600 text-white rounded-full w-8 h-8 flex items-center justify-center font-bold text-xs shrink-0">{assignTarget.seq}</div>
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] uppercase text-blue-500 font-bold tracking-wider">Assigning Seat For</span>
              <span className="text-sm font-bold text-gray-800 truncate">{assignTarget.name}</span>
            </div>
          </div>
        ) : !activeTool && !assignTarget && occupiedSeats.size > 0 ? (
          <div className="flex-1 bg-green-50 border border-green-100 rounded-lg p-2 flex items-center justify-center gap-2">
            <CheckCircle size={16} className="text-green-600" />
            <span className="text-xs font-bold text-green-700">Selection Complete</span>
          </div>
        ) : (
          <div className="flex flex-col justify-center shrink-0 mr-2">
            <h3 className="font-bold text-gray-800 text-sm flex items-center gap-2">
              <Armchair size={16} className="text-blue-600" />Seat Map
            </h3>
            {activeTool && (
              <div className="flex items-center gap-2 mt-1 text-red-600 text-[9px] font-bold">
                <Ban size={10} />
                <span>Click seats to block/unblock</span>
                <button onClick={() => setActiveTool(null)} className="ml-1 hover:text-red-700 transition-colors"><Trash2 size={10} /></button>
              </div>
            )}
          </div>
        )}
      </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        {/* SIDEBAR */}
        {showSidebar && (
        <div className="w-14 flex flex-col items-center space-y-3 pt-4 border-r border-gray-100 bg-white overflow-y-auto shrink-0 select-none pb-4">

          {/* 1. BLOCK TOOL (Clickable) */}
          <div className="text-[8px] font-bold text-gray-300 uppercase tracking-wider">Edit</div>
          <div
            onClick={() => handleToolSelect(BLOCK_TOOL.id)}
            className={`flex flex-col items-center justify-center w-10 h-10 rounded-lg cursor-pointer transition-all duration-200 ${activeTool === BLOCK_TOOL.id
              ? 'bg-red-600 text-white shadow-lg scale-105 ring-2 ring-red-300'
              : 'text-gray-400 hover:bg-red-50 hover:text-red-600 hover:scale-105'
              }`}
            title="Block/Unblock Seat"
          >
            <BLOCK_TOOL.icon size={18} className={activeTool === BLOCK_TOOL.id ? 'text-white' : BLOCK_TOOL.color} />
            <span className="text-[8px] mt-0.5 font-medium">{BLOCK_TOOL.label}</span>
          </div>

          <div className="w-8 h-px bg-gray-200"></div>

          {/* 2. STATUS TAGS (Visual Only - Non Clickable) */}
          <div className="text-[8px] font-bold text-gray-300 uppercase tracking-wider">Tags</div>
          {STATUS_TAGS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                className="flex flex-col items-center justify-center w-10 h-10 opacity-70 hover:opacity-100 transition-opacity cursor-help"
                title={`Legend: ${item.label}`}
              >
                <div className={`flex items-center justify-center p-1.5 rounded-md ${item.bg}`}>
                  <Icon size={16} className={item.color} strokeWidth={2.5} />
                </div>
                <span className="text-[7px] mt-0.5 font-medium text-gray-500">
                  {item.label}
                </span>
              </div>
            );
          })}

          <div className="w-8 h-px bg-gray-200"></div>

          {/* 3. PASSENGER KEY (Visual Only - Non Clickable) */}
          <div className="text-[8px] font-bold text-gray-300 uppercase tracking-wider">Key</div>
          {PASSENGER_KEY.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.id} className="flex flex-col items-center justify-center w-10 h-10 opacity-70 hover:opacity-100 transition-opacity cursor-help" title={`Legend: ${item.label}`}>
                <div className="flex items-center justify-center">
                  <Icon size={20} className={item.color} />
                </div>
                <span className="text-[6px] text-gray-400 font-bold uppercase mt-0.5 text-center leading-tight">{item.label}</span>
              </div>
            );
          })}
        </div>
        )}

        {/* MAP AREA */}
        <div className="flex-1 overflow-y-auto bg-gray-50/50 p-4 scrollbar-thin">
          {aircraftType && (aircraftType.includes('737') || aircraftType.includes('Boeing'))
            ? renderB737Layout()
            : renderGenericLayout()
          }
        </div>
      </div>

      {/* TOOLTIP */}
      {hoveredSeat && hoverCardPosition && seatOccupants[hoveredSeat] && (
        <div
          className="fixed z-50 pointer-events-none animate-in fade-in duration-150"
          style={{ top: `${hoverCardPosition.top}px`, left: `${hoverCardPosition.left}px`, transform: 'translateY(-50%)' }}
        >
          <div className="bg-white rounded-lg shadow-2xl border-2 border-blue-200 p-3 min-w-[200px] max-w-[280px]">
            <div className="flex items-start gap-2">
              <div className="bg-blue-600 text-white rounded-md w-8 h-8 flex items-center justify-center font-bold text-xs shrink-0">{hoveredSeat}</div>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-gray-800 text-xs truncate">{seatOccupants[hoveredSeat].name}</div>
                <div className="text-[10px] text-gray-600 mt-0.5 space-y-0.5">
                  <div className="flex items-center gap-1"><span className="text-gray-400">PNR:</span><span className="font-medium text-blue-600">{seatOccupants[hoveredSeat].pnr}</span></div>
                  {seatOccupants[hoveredSeat].seq && <div className="flex items-center gap-1"><span className="text-gray-400">Seq:</span><span className="font-medium">{seatOccupants[hoveredSeat].seq}</span></div>}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {!minimal && (
      <div className="p-3 bg-gray-50 border-t border-gray-200 text-[9px] text-center text-gray-400 shrink-0">
        <div className="flex justify-center gap-4 opacity-70">
          {assignTarget ? (
            <span>Click an available seat for {assignTarget.name.split('/')[0]}</span>
          ) : hoveredSeat && !seatOccupants[hoveredSeat] ? (
            <span className="font-medium text-gray-600">{hoveredSeat} - {seatLabels[hoveredSeat] || (occupiedSeats.has(hoveredSeat) ? 'Occupied' : 'Available')}</span>
          ) : (
            <span>Hover over a seat for details</span>
          )}
        </div>
      </div>
      )}
    </div>
  );
};

export default SeatMap;