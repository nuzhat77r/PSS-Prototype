import React, { useState, useMemo } from 'react';
import Header from '../components/Header';
import { 
  Search, 
  Download, 
  ChevronDown, 
  Plus, 
  Check, 
  Filter,
  Settings,
  ChevronRight,
  Info,
  Calendar,
  MapPin,
  CreditCard,
  X,
  ChevronUp,
  Plane,
  Clock
} from 'lucide-react';

const CommissionConfig = ({ onBookingClick, onSearchClick, onCashboxClick }) => {
  const [hasSearched, setHasSearched] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedAgencies, setSelectedAgencies] = useState([]);
  const [selectedFares, setSelectedFares] = useState([]);
  const [secondarySearch, setSecondarySearch] = useState('');
  const [modValue, setModValue] = useState("0");
  const [modMode, setModMode]   = useState("percentage"); // 'percentage' | 'fixed'
  
  // Filter panel states (checkboxes from image)
  const [isTravelEntityActive, setIsTravelEntityActive] = useState(true);
  const [activeSecondaryTab, setActiveSecondaryTab]   = useState('fare-basis'); // 'fare-basis' | 'country' | 'pos' | 'city-pair'
  const [isSecondaryFilterCollapsed, setIsSecondaryFilterCollapsed] = useState(true);

  // Filter value states
  const [fareTypeFilter, setFareTypeFilter] = useState('Y');

  // Agency / GSA filter state
  const [addedAgencies, setAddedAgencies] = useState([]);
  const [addedGSAs, setAddedGSAs]         = useState([]);

  // Modal state
  const [modalType, setModalType] = useState(null); // 'agency' | 'gsa' | null
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  // Schedule state
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('09:00');
  const [isScheduling, setIsScheduling] = useState(false);
  const [scheduleSuccess, setScheduleSuccess] = useState(false);

  // Dummy data pools
  const agencyPool = [
    { name: 'Global Travels Ltd',       code: 'GTBD01', city: 'Dhaka',      gsaCode: 'GSA-58' },
    { name: 'Sky High Agency',           code: 'SHBD02', city: 'Chittagong', gsaCode: 'GSA-58' },
    { name: 'JetSetters BD',             code: 'JSBD05', city: 'Dhaka',      gsaCode: 'GSA-61' },
    { name: 'Travel Port Ltd',           code: 'TPBD06', city: 'Dhaka',      gsaCode: 'GSA-74' },
    { name: 'AirLink Solutions',         code: 'ALBD07', city: 'Sylhet'      },
    { name: 'Horizon Travel Co.',        code: 'HTBD08', city: 'Rajshahi'    },
    { name: 'Blue Sky Tours',            code: 'BSBD04', city: 'Dhaka',      gsaCode: 'GSA-61' },
    { name: 'Eagle Wings Travel',        code: 'EWTD09', city: 'Comilla'     },
    { name: 'NextGen Travels',           code: 'NGTD10', city: 'Khulna',     gsaCode: 'GSA-74' },
    { name: 'Pacific Air Services',      code: 'PASD11', city: 'Barishal'    },
    { name: 'Dream Destination BD',      code: 'DDBD12', city: 'Dhaka'       },
    { name: 'Falcon Travel House',       code: 'FTHD13', city: 'Mymensingh'  },
  ];

  const gsaPool = [
    { name: 'TakeOff GSA',              code: 'GSA-58', city: 'Dhaka'       },
    { name: 'AeroGroup GSA',            code: 'GSA-61', city: 'Chittagong'  },
    { name: 'SkyNet GSA',               code: 'GSA-74', city: 'Sylhet'      },
    { name: 'BDTravel GSA',             code: 'GSA-89', city: 'Dhaka'       },
    { name: 'National Air GSA',         code: 'GSA-92', city: 'Rajshahi'    },
    { name: 'InterAsia GSA',            code: 'GSA-95', city: 'Khulna'      },
    { name: 'PrimeFlight GSA',          code: 'GSA-101', city: 'Comilla'    },
  ];

  const openModal  = (type) => setModalType(type);
  const closeModal = ()     => setModalType(null);

  const handleSelectFromModal = (item) => {
    if (modalType === 'agency') {
      setAddedAgencies([item]); // single-select: replace
    } else {
      setAddedGSAs([item]);     // single-select: replace
    }
  };

  const removeAgency = (code) => setAddedAgencies(prev => prev.filter(a => a.code !== code));
  const removeGSA    = (code) => setAddedGSAs(prev    => prev.filter(g => g.code !== code));


  const handleSearch = () => {
    setIsLoading(true);
    setSelectedAgencies([]);
    setSelectedFares([]);
    
    setTimeout(() => {
      setIsLoading(false);
      setHasSearched(true);
    }, 800);
  };

  const toggleAgency = (code) => {
    setSelectedAgencies(prev => 
      prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code]
    );
  };

  const toggleFare = (code) => {
    setSelectedFares(prev => 
      prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code]
    );
  };

  // Derive the results table from the filter selections above
  const agencyResults = useMemo(() => {
    let finalGsaCodes = new Set(addedGSAs.map(g => g.code));
    let standaloneAgencies = [];

    addedAgencies.forEach(agency => {
      if (agency.gsaCode) {
        finalGsaCodes.add(agency.gsaCode);
      } else {
        standaloneAgencies.push(agency);
      }
    });

    let results = [];
    
    // Resolve all GSAs and their child agencies
    Array.from(finalGsaCodes).forEach(code => {
      const gsa = gsaPool.find(g => g.code === code);
      if (gsa) {
        results.push({ ...gsa, type: 'GSA', isParent: true });
        const children = agencyPool.filter(a => a.gsaCode === gsa.code);
        children.forEach(child => {
          results.push({ ...child, type: 'Agency', isChild: true });
        });
      }
    });

    // Add standalone agencies
    standaloneAgencies.forEach(agency => {
      if (!results.some(r => r.code === agency.code)) {
        results.push({ ...agency, type: 'Agency', isStandalone: true });
      }
    });

    return results;
  }, [addedAgencies, addedGSAs, agencyPool, gsaPool]);

  const allFareResults = [
    { 
      code: 'DDOMO', 
      name: 'D - Business Saver | Domestic OW', 
      type: 'D', 
      validPairs: ['DAC-CGP', 'DAC-ZYL', 'DAC-CXB'],
      level: 'B2',
      refund: 'Chargeable',
      baggage: '40KG'
    },
    { 
      code: 'DBIZX', 
      name: 'D - Business Flex | Domestic RT', 
      type: 'D', 
      validPairs: ['DAC-CGP', 'DAC-ZYL'],
      level: 'B1',
      refund: 'Free',
      baggage: '40KG'
    },
    { 
      code: 'YDOMO', 
      name: 'Y - Economy Flex | Domestic OW', 
      type: 'Y', 
      validPairs: ['DAC-CGP', 'DAC-ZYL', 'DAC-CXB', 'DAC-JSR'],
      level: 'E1',
      refund: 'Free',
      baggage: '20KG'
    },
    { 
      code: 'HDOMO', 
      name: 'H - Economy Value | Domestic OW', 
      type: 'Y', 
      validPairs: ['DAC-CGP', 'DAC-CXB'],
      level: 'E2',
      refund: 'Chargeable',
      baggage: '20KG'
    },
    { 
      code: 'RDOMO', 
      name: 'R - Economy Value | Domestic OW', 
      type: 'Y', 
      validPairs: ['DAC-ZYL', 'DAC-JSR'],
      level: 'E3',
      refund: 'Chargeable',
      baggage: '15KG'
    },
    { 
      code: 'NDOMO', 
      name: 'N - Economy Saver | Domestic OW', 
      type: 'Y', 
      validPairs: ['DAC-CGP', 'DAC-ZYL'],
      level: 'E4',
      refund: 'Non-Refundable',
      baggage: '15KG'
    },
    { 
      code: 'VDOMO', 
      name: 'V - Economy Saver | Domestic OW', 
      type: 'Y', 
      validPairs: ['DAC-CXB', 'DAC-JSR'],
      level: 'E5',
      refund: 'Non-Refundable',
      baggage: '15KG'
    },
  ];

  const filteredFareResults = allFareResults.filter(fare => fare.type === fareTypeFilter);

  const countryResults = [
    { code: 'BD', name: 'Bangladesh' },
    { code: 'IN', name: 'India' },
    { code: 'SG', name: 'Singapore' },
    { code: 'TH', name: 'Thailand' },
  ];

  const posResults = [
    { code: 'DAC', name: 'Dhaka Airport' },
    { code: 'DEL', name: 'Delhi Airport' },
    { code: 'BKK', name: 'Bangkok Airport' },
    { code: 'SIN', name: 'Changi Airport' },
  ];

  const cityPairResults = [
    { code: 'DAC-DXB', name: 'Dhaka to Dubai' },
    { code: 'DAC-SIN', name: 'Dhaka to Singapore' },
    { code: 'DEL-DAC', name: 'Delhi to Dhaka' },
    { code: 'JFK-LHR', name: 'New York to London' },
  ];

  const getSecondaryResults = () => {
    let base = [];
    switch(activeSecondaryTab) {
      case 'country':   base = countryResults; break;
      case 'pos':       base = posResults; break;
      case 'city-pair': base = cityPairResults; break;
      default:          base = filteredFareResults; break;
    }
    if (!secondarySearch) return base;
    return base.filter(item => 
      item.code.toLowerCase().includes(secondarySearch.toLowerCase()) ||
      item.name.toLowerCase().includes(secondarySearch.toLowerCase())
    );
  };

  const handleSelectAllSecondary = () => {
    const currentResults = getSecondaryResults();
    const allCodes = currentResults.map(i => i.code);
    const allSelected = allCodes.every(code => selectedFares.includes(code));

    if (allSelected) {
      // Unselect only the ones in current view
      setSelectedFares(prev => prev.filter(code => !allCodes.includes(code)));
    } else {
      // Add all from current view
      setSelectedFares(prev => {
        const newSet = new Set([...prev, ...allCodes]);
        return Array.from(newSet);
      });
    }
  };

  const getSecondaryHeaders = () => {
    switch(activeSecondaryTab) {
      case 'country':   return { code: 'Country Code', desc: 'Country Name' };
      case 'pos':       return { code: 'POS Code',     desc: 'Location Name'    };
      case 'city-pair': return { code: 'Route',        desc: 'Description'      };
      default:          return { code: 'Code',         desc: 'Description'      };
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-page)] theme-container relative overflow-hidden font-sans">
      <div className="theme-ambient"><span /><span /><span /></div>
      <Header
        onSearchClick={onSearchClick}
        onBookingClick={onBookingClick}
        onCashboxClick={onCashboxClick}
        activeTab="agencies"
      />

      <main className="container mt-8 pb-32 text-slate-800">
        <div className="space-y-6">
        
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Commission Global Modification</h1>
            <p className="text-slate-500 text-sm italic">Efficiently update commission rates for your travel network.</p>
          </div>
          <div className="flex gap-3">
            <button className="flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors">
              <Download size={16} />
              Export history by agency/GSA
            </button>
          </div>
        </div>

        {/* Filter Section (Side by Side as per image_8f31d8.png) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Travel Entity Filter Card */}
          <div className={`lg:col-span-8 bg-white rounded-2xl shadow-sm border ${isTravelEntityActive ? 'border-blue-500 ring-4 ring-blue-500/5' : 'border-slate-200'} overflow-hidden transition-all duration-300`}>
            <div className="px-6 py-4 bg-slate-50/50 border-b border-slate-200 flex items-center gap-3">
              <div 
                onClick={() => setIsTravelEntityActive(!isTravelEntityActive)}
                className={`w-6 h-6 rounded flex items-center justify-center cursor-pointer transition-colors ${isTravelEntityActive ? 'bg-blue-600' : 'bg-slate-200'}`}
              >
                {isTravelEntityActive && <Check size={14} className="text-white" />}
              </div>
              <span className="font-bold text-slate-700">Travel Entity Filter</span>
            </div>
            
            <div className="p-6 space-y-4">

              {/* Row 1: Agency & GSA Selection — side by side */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                {/* Agency Selection */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Agency Selection</label>
                  <div className="flex gap-2">
                    <div className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-500 min-h-[42px] flex flex-wrap gap-1.5 items-center">
                      {addedAgencies.length === 0
                        ? <span className="text-slate-400">Click + to select agencies...</span>
                        : addedAgencies.map(a => (
                            <span key={a.code} className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-full text-xs font-semibold">
                              <span className="font-mono font-black text-emerald-600">{a.code}</span>
                              <span>{a.name}</span>
                              <button onClick={() => removeAgency(a.code)} className="w-3.5 h-3.5 rounded-full bg-emerald-200 hover:bg-emerald-300 text-emerald-700 flex items-center justify-center text-[9px] font-black transition-colors">×</button>
                            </span>
                          ))
                      }
                    </div>
                    <button
                      onClick={() => openModal('agency')}
                      className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl hover:bg-emerald-100 transition-colors shrink-0"
                      title="Browse Agencies"
                    >
                      <Plus size={20} />
                    </button>
                  </div>
                </div>

                {/* GSA Selection */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">GSA Selection</label>
                  <div className="flex gap-2">
                    <div className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-500 min-h-[42px] flex flex-wrap gap-1.5 items-center">
                      {addedGSAs.length === 0
                        ? <span className="text-slate-400">Click + to select GSAs...</span>
                        : addedGSAs.map(g => (
                            <span key={g.code} className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-0.5 bg-blue-50 border border-blue-200 text-blue-800 rounded-full text-xs font-semibold">
                              <span className="font-mono font-black text-blue-600">{g.code}</span>
                              <span>{g.name}</span>
                              <button onClick={() => removeGSA(g.code)} className="w-3.5 h-3.5 rounded-full bg-blue-200 hover:bg-blue-300 text-blue-700 flex items-center justify-center text-[9px] font-black transition-colors">×</button>
                            </span>
                          ))
                      }
                    </div>
                    <button
                      onClick={() => openModal('gsa')}
                      className="p-2.5 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-100 transition-colors shrink-0"
                      title="Browse GSAs"
                    >
                      <Plus size={20} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Row 2: Airport, BSP Market, Payment Type — all in one row */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-x-8 gap-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Airport</label>
                  <div className="relative">
                    <select className="w-full appearance-none bg-white border border-slate-200 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-blue-500/10 outline-none">
                      <option>DAC-Dhaka</option>
                    </select>
                    <ChevronDown className="absolute right-3 top-3 text-slate-400" size={18} />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">BSP Market</label>
                  <select className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 outline-none">
                    <option>BSP INDIA</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Payment Type</label>
                  <select className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 outline-none">
                    <option>On account</option>
                  </select>
                </div>
              </div>

            </div>
          </div>

          {/* Secondary Filter Card (Mode Selection Only) */}
          <div className="lg:col-span-4 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden transition-all duration-300">
             <div className="bg-slate-50/50 border-b border-slate-200 h-full flex flex-col">
               <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-3">
                 <div className="w-6 h-6 rounded-lg bg-blue-100 flex items-center justify-center">
                   <Settings size={14} className="text-blue-600" />
                 </div>
                 <span className="font-bold text-sm uppercase tracking-wider text-slate-700">Filter Mode</span>
               </div>
               <div className="flex-1 flex flex-col divide-y divide-slate-100">
                 {[
                   { id: 'fare-basis', label: 'Fare Basis', icon: <CreditCard size={14} /> },
                   { id: 'country',    label: 'Country', icon: <MapPin size={14} />    },
                   { id: 'pos',        label: 'Point of Sale', icon: <MapPin size={14} />        },
                   { id: 'city-pair',  label: 'City Pair', icon: <MapPin size={14} />  },
                 ].map((tab) => (
                   <button
                     key={tab.id}
                     onClick={() => setActiveSecondaryTab(tab.id)}
                     className={`flex items-center gap-3 px-6 py-4 text-[11px] font-bold uppercase tracking-widest transition-all ${
                       activeSecondaryTab === tab.id 
                         ? 'bg-blue-50/50 text-blue-600 border-r-4 border-blue-600' 
                         : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'
                     }`}
                   >
                     <span className={activeSecondaryTab === tab.id ? 'text-blue-600' : 'text-slate-300'}>{tab.icon}</span>
                     {tab.label}
                   </button>
                 ))}
               </div>
            </div>
          </div>
        </div>
        </div>

        {/* Action Button */}
        <div className="flex justify-center mt-10">
          <button 
            onClick={handleSearch}
            className={`flex items-center justify-center gap-2 px-12 h-[54px] rounded-2xl font-bold transition-all transform active:scale-95 ${
              isLoading ? 'bg-slate-400' : 'bg-slate-800 hover:bg-slate-900'
            } text-white shadow-2xl shadow-slate-800/20`}
          >
            {isLoading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> : <Search size={20} />}
            {isLoading ? 'Processing...' : 'Search Inventory'}
          </button>
        </div>

        {/* Results Area (Revealed after search) */}
        {hasSearched && (
          <div className="animate-in fade-in slide-in-from-bottom-8 duration-700 space-y-6">
            <div className="flex items-center gap-3 py-2">
               <div className="h-px bg-slate-200 flex-1"></div>
               <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-slate-400 px-4 italic">Search Results</h2>
               <div className="h-px bg-slate-200 flex-1"></div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* Step 1: Select Entities */}
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col h-[450px]">
                <div className="p-4 bg-slate-50/50 border-b border-slate-200 flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 text-[10px] flex items-center justify-center font-black">1</span>
                    <span className="font-bold text-sm uppercase tracking-wider text-slate-700">Select GSA / Travel Agency</span>
                  </div>
                </div>
                <div className="flex-1 overflow-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50 sticky top-0 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      <tr>
                        <th className="p-4 w-12 text-center">Select</th>
                        <th className="p-4">Code</th>
                        <th className="p-4">Name</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {agencyResults.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="p-8 text-center">
                            <div className="flex flex-col items-center gap-2 text-slate-400">
                              <Filter size={28} className="opacity-30" />
                              <p className="text-xs font-semibold">No filter selected</p>
                              <p className="text-[11px]">Select an Agency or GSA above, then click Search Inventory.</p>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        agencyResults.map((item) => (
                          <tr 
                            key={item.code} 
                            onClick={() => !item.isChild && toggleAgency(item.code)}
                            className={`transition-colors ${
                              item.isChild 
                                ? 'bg-slate-50/30 cursor-default' 
                                : `cursor-pointer ${selectedAgencies.includes(item.code) ? 'bg-blue-50/50' : 'hover:bg-slate-50'} group`
                            }`}
                          >
                            <td className="p-4 text-center">
                              {!item.isChild && (
                                <div className={`mx-auto w-5 h-5 rounded border flex items-center justify-center transition-all ${
                                  selectedAgencies.includes(item.code) ? 'bg-blue-600 border-blue-600' : 'border-slate-300 bg-white group-hover:border-blue-400'
                                }`}>
                                  {selectedAgencies.includes(item.code) && <Check size={12} className="text-white" />}
                                </div>
                              )}
                            </td>
                            <td className={`p-4 font-mono font-bold text-sm ${item.isParent ? 'text-slate-900' : item.isChild ? 'text-slate-400 pl-8' : 'text-slate-600'}`}>
                              {item.isChild && <span className="mr-2 text-slate-300">└</span>}
                              {item.code}
                            </td>
                            <td className={`p-4 text-sm font-medium ${item.isParent ? 'text-slate-900 font-black uppercase tracking-tight' : item.isChild ? 'text-slate-500 pl-8 italic' : 'text-slate-600'}`}>
                              {item.name}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

               {/* Step 2: Dynamic Secondary Result - Horizontal Layout with Sidebar */}
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col h-[450px]">
                <div className="p-4 bg-slate-50/50 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={() => setIsSecondaryFilterCollapsed(!isSecondaryFilterCollapsed)}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-300 ${
                        !isSecondaryFilterCollapsed 
                          ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-md' 
                          : 'bg-white border border-slate-200 text-slate-400 hover:text-blue-600 hover:border-blue-200'
                      }`}
                      title={isSecondaryFilterCollapsed ? "Show Filters" : "Hide Filters"}
                    >
                      <Filter size={14} className={`transition-all duration-300 ${!isSecondaryFilterCollapsed ? 'scale-110' : 'scale-100'}`} />
                    </button>
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 text-[10px] flex items-center justify-center font-bold">2</span>
                      <span className="font-bold text-sm uppercase tracking-wider text-slate-700">{activeSecondaryTab.replace('-', ' ')} Selection</span>
                    </div>
                  </div>
                  <div className="relative group">
                    <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
                    <input 
                      type="text"
                      placeholder="Quick find..."
                      value={secondarySearch}
                      onChange={(e) => setSecondarySearch(e.target.value)}
                      className="w-48 bg-white border border-slate-200 rounded-lg pl-9 pr-4 py-2 text-xs focus:ring-2 focus:ring-blue-500/10 outline-none transition-all"
                    />
                  </div>
                </div>

                <div className="flex-1 flex overflow-hidden">
                  {/* Left Sidebar for Filter Config */}
                  <div className={`border-r border-slate-100 bg-slate-50/30 transition-all duration-300 ease-in-out ${
                    isSecondaryFilterCollapsed ? 'w-0 opacity-0 p-0 pointer-events-none overflow-hidden' : 'w-64 p-4 opacity-100 overflow-auto'
                  } space-y-6`}>
                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Configure {activeSecondaryTab.split('-')[0]}</label>
                        <div className="h-px bg-slate-200 w-8"></div>
                      </div>

                      {activeSecondaryTab === 'fare-basis' && (
                        <div className="space-y-4 animate-in fade-in slide-in-from-left-2 duration-300">
                           <div className="space-y-1.5">
                              <label className="text-[10px] font-bold text-slate-500">Fare Type</label>
                              <select 
                                value={fareTypeFilter}
                                onChange={(e) => setFareTypeFilter(e.target.value)}
                                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:border-blue-300 shadow-sm"
                              >
                                <option value="Y">Economy Flex</option>
                                <option value="D">Business Saver</option>
                              </select>
                           </div>
                           <div className="space-y-1.5">
                              <label className="text-[10px] font-bold text-slate-500">Level Range</label>
                              <div className="grid grid-cols-2 gap-2">
                                <div className="relative">
                                  <span className="absolute left-2 top-2.5 text-[9px] font-bold text-slate-300">Min</span>
                                  <input type="number" defaultValue="0" className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-2 py-2 text-xs font-bold outline-none focus:border-blue-300" />
                                </div>
                                <div className="relative">
                                  <span className="absolute left-2 top-2.5 text-[9px] font-bold text-slate-300">Max</span>
                                  <input type="number" defaultValue="85" className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-2 py-2 text-xs font-bold outline-none focus:border-blue-300" />
                                </div>
                              </div>
                           </div>
                        </div>
                      )}

                      {activeSecondaryTab === 'country' && (
                        <div className="space-y-1.5 animate-in fade-in slide-in-from-left-2 duration-300">
                          <label className="text-[10px] font-bold text-slate-500">Target Country</label>
                          <select className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:border-blue-300 shadow-sm">
                            <option>All Countries</option>
                            <option>Bangladesh (BD)</option>
                            <option>India (IN)</option>
                          </select>
                        </div>
                      )}

                      {activeSecondaryTab === 'pos' && (
                        <div className="space-y-1.5 animate-in fade-in slide-in-from-left-2 duration-300">
                          <label className="text-[10px] font-bold text-slate-500">Point of Sale</label>
                          <select className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:border-blue-300 shadow-sm">
                            <option>All Locations</option>
                            <option>DAC - Dhaka</option>
                            <option>CGP - Chittagong</option>
                          </select>
                        </div>
                      )}

                      {activeSecondaryTab === 'city-pair' && (
                        <div className="space-y-4 animate-in fade-in slide-in-from-left-2 duration-300">
                           <div className="space-y-1.5">
                              <label className="text-[10px] font-bold text-slate-500">Origin</label>
                              <input type="text" placeholder="DAC" className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-bold outline-none uppercase" />
                           </div>
                           <div className="space-y-1.5">
                              <label className="text-[10px] font-bold text-slate-500">Destination</label>
                              <input type="text" placeholder="DXB" className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-bold outline-none uppercase" />
                           </div>
                        </div>
                      )}

                      <div className="pt-4 mt-4 border-t border-slate-100">
                        <p className="text-[9px] text-slate-400 italic leading-relaxed">Adjust parameters to refine the pool of available items for modification.</p>
                      </div>
                  </div>

                  {/* Main Table Area */}
                  <div className="flex-1 overflow-auto">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-slate-50 sticky top-0 text-[10px] font-bold uppercase tracking-widest text-slate-600 z-10">
                        <tr>
                          <th className="p-4 w-12 text-center">
                            <div 
                              onClick={handleSelectAllSecondary}
                              className={`mx-auto w-5 h-5 rounded border flex items-center justify-center cursor-pointer transition-all ${
                                getSecondaryResults().length > 0 && getSecondaryResults().every(i => selectedFares.includes(i.code))
                                  ? 'bg-blue-600 border-blue-600' 
                                  : 'border-slate-300 bg-white hover:border-blue-400'
                              }`}
                            >
                              {getSecondaryResults().length > 0 && getSecondaryResults().every(i => selectedFares.includes(i.code)) && <Check size={12} className="text-white" />}
                            </div>
                          </th>
                          <th className="p-4">{getSecondaryHeaders().code}</th>
                          <th className="p-4">{getSecondaryHeaders().desc}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {getSecondaryResults().length === 0 ? (
                          <tr>
                            <td colSpan={3} className="p-10 text-center text-slate-400 italic text-sm">No results match your search</td>
                          </tr>
                        ) : (
                          getSecondaryResults().map((item) => (
                            <tr 
                              key={item.code} 
                              onClick={() => toggleFare(item.code)}
                              className={`group/row cursor-pointer transition-colors relative ${selectedFares.includes(item.code) ? 'bg-blue-50/50' : 'hover:bg-slate-50'}`}
                            >
                              <td className="p-4 text-center">
                                <div className={`mx-auto w-5 h-5 rounded border flex items-center justify-center transition-all ${
                                  selectedFares.includes(item.code) ? 'bg-blue-600 border-blue-600' : 'border-slate-300 bg-white group-hover/row:border-blue-400'
                                }`}>
                                  {selectedFares.includes(item.code) && <Check size={12} className="text-white" />}
                                </div>
                              </td>
                              <td className="p-4 font-mono font-bold text-sm text-blue-600 relative">
                                {item.code}
                                
                                {/* Hover Details (City Pairs) */}
                                {activeSecondaryTab === 'fare-basis' && (
                                  <div className="absolute left-4 top-full mt-1 z-[110] w-64 p-3 bg-white border border-blue-100 rounded-xl shadow-[0_10px_30px_rgba(0,0,0,0.1)] opacity-0 invisible group-hover/row:opacity-100 group-hover/row:visible transition-all duration-300 pointer-events-none">
                                    <div className="space-y-2">
                                      <div className="flex items-center gap-2 pb-1.5 border-b border-slate-50">
                                        <Plane size={12} className="text-blue-500" />
                                        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Acting City Pairs</span>
                                      </div>
                                      <div className="flex flex-wrap gap-1.5">
                                        {item.validPairs?.map(pair => (
                                          <span key={pair} className="px-2 py-0.5 bg-blue-50 border border-blue-100 text-blue-700 rounded text-[10px] font-bold">
                                            {pair}
                                          </span>
                                        ))}
                                      </div>
                                    </div>
                                    {/* Tooltip Arrow */}
                                    <div className="absolute -top-1.5 left-6 w-3 h-3 bg-white border-l border-t border-blue-100 rotate-45"></div>
                                  </div>
                                )}
                              </td>
                              <td className="p-4 text-sm text-slate-600 font-medium">{item.name}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            {/* Global Modification Bar */}
            <div
              className="fixed bottom-6 w-[min(95%,76rem)] bg-white border border-slate-200 rounded-[2.5rem] shadow-[0_20px_50px_rgba(0,0,0,0.1)] p-2 animate-in slide-in-from-bottom-10"
              style={{ left: 'calc(var(--drawer-width, 72px) + (100vw - var(--drawer-width, 72px)) / 2)', transform: 'translateX(-50%)' }}
            >
              <div className="flex flex-col md:flex-row items-center gap-4 px-8 py-3">
                
                <div className="hidden lg:flex items-center gap-4 pr-6 border-r border-slate-100">
                   <div className="bg-blue-50 p-3 rounded-2xl text-blue-600">
                     <Settings size={20} />
                   </div>
                   <div>
                     <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Targeting</p>
                     <p className="text-sm font-bold text-slate-900">{selectedAgencies.length} Ent. / {selectedFares.length} {activeSecondaryTab.split('-')[0].toUpperCase()}</p>
                   </div>
                </div>

                <div className="flex-1 flex items-center gap-6">
                  <div className="flex bg-slate-100 p-1.5 rounded-2xl">
                    <button 
                      onClick={() => setModMode('percentage')}
                      className={`px-5 py-2 text-xs font-bold uppercase rounded-xl transition-all ${
                        modMode === 'percentage' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      Percentage
                    </button>
                    <button 
                      onClick={() => setModMode('fixed')}
                      className={`px-5 py-2 text-xs font-bold uppercase rounded-xl transition-all ${
                        modMode === 'fixed' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      Fixed Value
                    </button>
                  </div>
                  <div className="relative w-28">
                    <input 
                      type="text" 
                      value={modValue} 
                      onChange={(e) => setModValue(e.target.value)}
                      className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-4 py-3 text-center font-bold text-xl text-blue-600 focus:border-blue-500 outline-none"
                    />
                    <span className="absolute -right-6 top-4 font-bold text-slate-300">
                      {modMode === 'percentage' ? '%' : ''}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => setIsPreviewOpen(true)}
                    className="px-6 py-3 text-sm font-bold uppercase tracking-widest text-slate-400 hover:text-blue-600 transition-colors"
                  >
                    Preview
                  </button>
                  <button 
                    onClick={() => {
                      if (selectedAgencies.length === 0 || selectedFares.length === 0) return;
                      const tomorrow = new Date();
                      tomorrow.setDate(tomorrow.getDate() + 1);
                      setScheduleDate(tomorrow.toISOString().split('T')[0]);
                      setScheduleTime('09:00');
                      setScheduleSuccess(false);
                      setShowScheduleModal(true);
                    }}
                    disabled={selectedAgencies.length === 0 || selectedFares.length === 0}
                    className="flex items-center gap-2 px-6 py-4 bg-amber-500 hover:bg-amber-600 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed rounded-2xl font-black text-xs uppercase tracking-[0.15em] text-white transition-all active:scale-95 shadow-xl shadow-amber-500/20"
                  >
                    <Clock size={16} />
                    Schedule
                  </button>
                  <button 
                    disabled={selectedAgencies.length === 0 || selectedFares.length === 0}
                    className="flex items-center gap-3 px-10 py-4 bg-emerald-500 hover:bg-emerald-600 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed rounded-2xl font-black text-xs uppercase tracking-[0.2em] text-white transition-all active:scale-95 shadow-xl shadow-emerald-500/20"
                  >
                    Set Global Default
                    <ChevronRight size={18} />
                  </button>
                </div>
            </div>
          </div>
        </div>
      )}

        {/* Start State */}
        {!hasSearched && !isLoading && (
          <div className="bg-white rounded-[2rem] border-2 border-dashed border-slate-200 p-20 flex flex-col items-center justify-center text-center space-y-6">
            <div className="w-24 h-24 bg-blue-50 rounded-[2rem] flex items-center justify-center text-blue-500">
              <Filter size={40} />
            </div>
            <div className="max-w-md">
              <h3 className="text-xl font-bold text-slate-800">Configure Global Filter</h3>
              <p className="text-slate-500 text-sm mt-2 leading-relaxed">
                Check the filter panels above to activate them. Once configured, click the search button to load the travel entity and fare basis inventory.
              </p>
            </div>
          </div>
        )}
      </main>
      {/* Entity Picker Modal */}
      {modalType && (
        <EntityPickerModal
          type={modalType}
          data={modalType === 'agency' ? agencyPool : gsaPool}
          selected={modalType === 'agency' ? addedAgencies : addedGSAs}
          onSelect={handleSelectFromModal}
          onClose={closeModal}
        />
      )}

      {/* Preview Modal */}
      {isPreviewOpen && (
        <PreviewModal 
          selectedSecondary={selectedFares}
          secondaryPool={getSecondaryResults()}
          selectedEntities={agencyResults.filter(a => selectedAgencies.includes(a.code))}
          activeSecondaryTab={activeSecondaryTab}
          onClose={() => setIsPreviewOpen(false)}
          modValue={modValue}
          modMode={modMode}
        />
      )}

      {/* Schedule Modal */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-100">
            {scheduleSuccess ? (
              <div className="p-8 text-center space-y-4">
                <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto shadow-inner animate-bounce">
                  <Clock size={32} />
                </div>
                <h3 className="text-lg font-bold text-slate-900">Scheduled!</h3>
                <p className="text-slate-500 text-sm">
                  Commission modification scheduled for <span className="font-bold text-slate-800">{scheduleDate}</span> at <span className="font-bold text-slate-800">{scheduleTime}</span>.
                </p>
                <p className="text-2xs text-slate-400">Targeting {selectedAgencies.length} entities &middot; {selectedFares.length} {activeSecondaryTab}s</p>
              </div>
            ) : (
              <>
                <div className="px-6 py-5 bg-amber-50 border-b border-amber-100 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-amber-900 uppercase tracking-wider flex items-center gap-2">
                    <Clock size={16} className="text-amber-600" />
                    Schedule Commission Change
                  </h3>
                  <button
                    onClick={() => setShowScheduleModal(false)}
                    className="text-amber-400 hover:text-amber-700 transition-colors"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="p-6 space-y-5">
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Schedule the current modification (<span className="font-bold text-slate-900">{modMode === 'percentage' ? `+${modValue}%` : `=${parseFloat(modValue || 0).toFixed(2)}%`}</span>) for <span className="font-bold text-slate-900">{selectedAgencies.length} entities</span> across <span className="font-bold text-slate-900">{selectedFares.length} {activeSecondaryTab}s</span>.
                  </p>

                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-center">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Modification to apply</span>
                    <span className="text-2xl font-black text-blue-600">
                      {modMode === 'percentage' ? `+${modValue}%` : `=${parseFloat(modValue || 0).toFixed(2)}%`}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Apply Date</label>
                      <input
                        type="date"
                        value={scheduleDate}
                        onChange={(e) => setScheduleDate(e.target.value)}
                        min={new Date().toISOString().split('T')[0]}
                        className="w-full bg-white border-2 border-slate-200 focus:border-amber-400 focus:ring-2 focus:ring-amber-100 rounded-xl px-3 py-2.5 text-sm font-bold text-slate-800 outline-none transition-all"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Apply Time</label>
                      <input
                        type="time"
                        value={scheduleTime}
                        onChange={(e) => setScheduleTime(e.target.value)}
                        className="w-full bg-white border-2 border-slate-200 focus:border-amber-400 focus:ring-2 focus:ring-amber-100 rounded-xl px-3 py-2.5 text-sm font-bold text-slate-800 outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Targeted entities</span>
                    <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto p-2 bg-slate-50/50 rounded-lg border border-slate-100 custom-scrollbar">
                      {selectedAgencies.map(code => (
                        <span key={code} className="px-2 py-0.5 bg-white text-slate-700 rounded text-[10px] font-mono font-bold border border-slate-200 shadow-sm">
                          {code}
                        </span>
                      ))}
                    </div>
                  </div>

                  <p className="text-2xs text-amber-700 font-semibold bg-amber-50 p-3 rounded-lg border border-amber-100 leading-normal flex items-start gap-2">
                    <Clock size={12} className="shrink-0 mt-0.5" />
                    The modification will be automatically applied at the scheduled date and time. You can cancel it before execution.
                  </p>
                </div>

                <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3">
                  <button
                    onClick={() => setShowScheduleModal(false)}
                    disabled={isScheduling}
                    className="px-4 py-2.5 text-xs font-bold text-slate-500 hover:text-slate-800 uppercase tracking-wider transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      if (!scheduleDate || !scheduleTime) return;
                      setIsScheduling(true);
                      setTimeout(() => {
                        setIsScheduling(false);
                        setScheduleSuccess(true);
                        setTimeout(() => {
                          setScheduleSuccess(false);
                          setShowScheduleModal(false);
                        }, 2000);
                      }, 1200);
                    }}
                    disabled={isScheduling || !scheduleDate || !scheduleTime}
                    className="px-6 py-2.5 bg-amber-500 hover:bg-amber-600 disabled:bg-slate-400 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-lg shadow-amber-200/20 active:scale-95 transition-all flex items-center gap-2 min-w-[140px] justify-center"
                  >
                    {isScheduling ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        Scheduling...
                      </>
                    ) : (
                      <>
                        <Clock size={14} />
                        Confirm Schedule
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Entity Picker Modal ─────────────────────────────────────────────────────
const EntityPickerModal = ({ type, data, selected, onSelect, onClose }) => {
  const isAgency   = type === 'agency';
  const accentCls  = isAgency ? 'text-emerald-600' : 'text-blue-600';
  const chipCls    = isAgency
    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
    : 'bg-blue-50 border-blue-200 text-blue-800';
  const checkCls   = isAgency ? 'bg-emerald-600' : 'bg-blue-600';
  const btnCls     = isAgency
    ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200'
    : 'bg-blue-600 hover:bg-blue-700 shadow-blue-200';

  const [filters, setFilters] = useState({ name: '', code: '', city: '' });
  const [sortKey, setSortKey] = useState('name');
  const [sortDir, setSortDir] = useState(1); // 1 = asc, -1 = desc

  const handleSort = (key) => {
    if (sortKey === key) setSortDir(d => d * -1);
    else { setSortKey(key); setSortDir(1); }
  };

  const filtered = useMemo(() => {
    return data
      .filter(row =>
        row.name.toLowerCase().includes(filters.name.toLowerCase()) &&
        row.code.toLowerCase().includes(filters.code.toLowerCase()) &&
        row.city.toLowerCase().includes(filters.city.toLowerCase())
      )
      .sort((a, b) => sortDir * a[sortKey].localeCompare(b[sortKey]));
  }, [data, filters, sortKey, sortDir]);

  const isSelected = (code) => selected.some(s => s.code === code);

  const SortBtn = ({ col }) => (
    <button
      onClick={() => handleSort(col)}
      className="flex flex-col items-center justify-center w-5 h-5 gap-0"
    >
      <ChevronUp  size={10} className={sortKey === col && sortDir ===  1 ? accentCls : 'text-slate-400'} />
      <ChevronDown size={10} className={sortKey === col && sortDir === -1 ? accentCls : 'text-slate-400'} />
    </button>
  );

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-300" style={{ maxHeight: '85vh' }}>

        {/* Modal Header */}
        <div className={`px-6 py-4 flex items-center justify-between border-b border-slate-100 ${isAgency ? 'bg-emerald-600' : 'bg-blue-600'}`}>
          <h2 className="text-base font-bold text-white tracking-tight">
            {isAgency ? 'List of Agencies' : 'List of GSAs'}
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Table */}
        <div className="overflow-auto flex-1">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10">
              {/* Column headers with sort */}
              <tr className={`text-white text-xs font-bold uppercase tracking-wider ${isAgency ? 'bg-emerald-500' : 'bg-blue-500'}`}>
                <th className="px-4 py-3 w-8"></th>
                <th className="px-4 py-3">
                  <div className="flex items-center gap-2">Name <SortBtn col="name" /></div>
                </th>
                <th className="px-4 py-3">
                  <div className="flex items-center gap-2">Code <SortBtn col="code" /></div>
                </th>
                <th className="px-4 py-3">
                  <div className="flex items-center gap-2">City / Town <SortBtn col="city" /></div>
                </th>
              </tr>
              {/* Filter inputs */}
              <tr className={`${isAgency ? 'bg-emerald-50' : 'bg-blue-50'} border-b border-slate-200`}>
                <td className="px-4 py-2"></td>
                <td className="px-3 py-2">
                  <input
                    value={filters.name}
                    onChange={e => setFilters(f => ({ ...f, name: e.target.value }))}
                    placeholder="Filter name..."
                    className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-blue-400/20 bg-white"
                  />
                </td>
                <td className="px-3 py-2">
                  <input
                    value={filters.code}
                    onChange={e => setFilters(f => ({ ...f, code: e.target.value }))}
                    placeholder="Filter code..."
                    className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-blue-400/20 bg-white"
                  />
                </td>
                <td className="px-3 py-2">
                  <input
                    value={filters.city}
                    onChange={e => setFilters(f => ({ ...f, city: e.target.value }))}
                    placeholder="Filter city..."
                    className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-blue-400/20 bg-white"
                  />
                </td>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-10 text-center text-sm text-slate-400">No results found</td>
                </tr>
              )}
              {filtered.map((row, i) => {
                const sel = isSelected(row.code);
                return (
                  <tr
                    key={row.code}
                    onClick={() => onSelect(row)}
                    className={`cursor-pointer transition-colors select-none ${
                      sel
                        ? (isAgency ? 'bg-emerald-50' : 'bg-blue-50')
                        : i % 2 === 0 ? 'bg-white hover:bg-slate-50' : 'bg-slate-50/50 hover:bg-slate-100/60'
                    }`}
                  >
                    <td className="px-4 py-3 text-center">
                      <div className={`w-4 h-4 rounded-full border-2 mx-auto flex items-center justify-center transition-all ${
                        sel ? `${checkCls} border-transparent` : 'border-slate-300 bg-white'
                      }`}>
                        {sel && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm font-semibold text-slate-800">{row.name}</td>
                    <td className={`px-4 py-3 text-xs font-mono font-black ${accentCls}`}>{row.code}</td>
                    <td className="px-4 py-3 text-sm text-slate-500">{row.city}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
          <span className="text-xs text-slate-400">
            {filtered.length} {filtered.length === 1 ? 'result' : 'results'} shown
          </span>
          <button
            onClick={onClose}
            className={`px-6 py-2.5 ${btnCls} text-white rounded-xl text-sm font-bold shadow-lg transition-all active:scale-95`}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
// ─── Preview Modal ──────────────────────────────────────────────────────────
const PreviewModal = ({ selectedSecondary, secondaryPool, selectedEntities, activeSecondaryTab, onClose, modValue, modMode }) => {
  const isPercentage = modMode === 'percentage';
  
  // Create combinations of selected entities and selected secondary items
  const tableData = [];
  selectedEntities.forEach(entity => {
    selectedSecondary.forEach(code => {
      const secondaryItem = secondaryPool.find(f => f.code === code);
      if (secondaryItem) {
        tableData.push({
          entity,
          secondaryItem
        });
      }
    });
  });

  const getSecondaryHeaders = () => {
    switch(activeSecondaryTab) {
      case 'country':   return { code: 'Country Code', desc: 'Country Name' };
      case 'pos':       return { code: 'POS Code',     desc: 'Location Name'    };
      case 'city-pair': return { code: 'Route',        desc: 'Description'      };
      default:          return { code: 'Fare Code',    desc: 'Fare Name'        };
    }
  };

  const headers = getSecondaryHeaders();

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-800/60 backdrop-blur-md animate-in fade-in duration-300">
      <div className="bg-white rounded-[2.5rem] shadow-2xl w-[95vw] max-w-7xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-300 border border-slate-200" style={{ maxHeight: '90vh' }}>
        
        {/* Modal Header */}
        <div className="px-10 py-8 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Modification Preview</h2>
            <p className="text-slate-500 text-sm mt-1 font-medium italic">Reviewing {tableData.length} total entity-{activeSecondaryTab} combinations</p>
          </div>
          <button 
            onClick={onClose}
            className="w-12 h-12 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-400 hover:text-slate-900 flex items-center justify-center transition-all"
          >
            <X size={24} />
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-auto p-8">
          <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-sm">
            <table className="w-full text-left border-collapse table-fixed select-none">
              <thead className="sticky top-0 z-10 shadow-sm">
                <tr className="bg-white border-b border-slate-200">
                  <th className="px-4 py-5 text-[10px] font-bold uppercase tracking-widest text-slate-600 w-[8%]">Gsa Code</th>
                  <th className="px-4 py-5 text-[10px] font-bold uppercase tracking-widest text-slate-600 w-[13%]">Gsa Name</th>
                  <th className="px-4 py-5 text-[10px] font-bold uppercase tracking-widest text-slate-600 w-[8%]">Agency Code</th>
                  <th className="px-4 py-5 text-[10px] font-bold uppercase tracking-widest text-slate-600 w-[13%]">Agency Name</th>
                  <th className="px-4 py-5 text-[10px] font-bold uppercase tracking-widest text-slate-600 w-[11%]">{headers.code}</th>
                  <th className="px-4 py-5 text-[10px] font-bold uppercase tracking-widest text-slate-600 w-[18%]">{headers.desc}</th>
                  <th className="px-4 py-5 text-[10px] font-bold uppercase tracking-widest text-slate-600 w-[9%] text-center">Comm. Default</th>
                  <th className="px-4 py-5 text-[10px] font-bold uppercase tracking-widest text-slate-600 w-[8%] text-center">Commission</th>
                  <th className="px-4 py-5 text-[10px] font-bold uppercase tracking-widest text-slate-600 w-[12%] text-right pr-10">Comm. Preview</th>
                </tr>
                {/* Header Bulk Row */}
                <tr className="bg-blue-500">
                   <td colSpan={6} className="px-4 py-3 italic text-xs text-white font-semibold opacity-90 uppercase tracking-widest pl-10 border-r border-white/10">Global Bulk Application ({activeSecondaryTab}):</td>
                   <td className="px-4 py-3 border-r border-white/10"></td>
                  <td className="px-4 py-3 text-center border-r border-white/10">
                    <span className="font-mono font-bold text-white bg-blue-400 px-3 py-1 rounded-lg text-xs">
                       {isPercentage ? `+${modValue}%` : `=${parseFloat(modValue || 0).toFixed(2)}%`}
                    </span>
                  </td>
                   <td className="px-4 py-3 text-right pr-10">
                     <div className="w-full h-8 bg-blue-400/30 rounded-lg opacity-40"></div>
                   </td>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tableData.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-10 py-20 text-center">
                      <div className="flex flex-col items-center gap-3">
                        <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-300">
                          <Filter size={32} />
                        </div>
                        <p className="text-slate-400 font-bold uppercase tracking-widest text-xs italic">No data to preview, ensure all filters are selected</p>
                      </div>
                    </td>
                  </tr>
                )}
                {tableData.map(({ entity, secondaryItem }, i) => {
                  const isGsa = entity.type === 'GSA';
                  const currentComm = 3.00; // Placeholder
                  const previewComm = isPercentage 
                    ? (currentComm + parseFloat(modValue || 0)).toFixed(2)
                    : parseFloat(modValue || 0).toFixed(2);
                  
                  return (
                    <tr key={`${entity.code}-${secondaryItem.code}-${i}`} className="hover:bg-slate-50 transition-colors">
                      {/* GSA info */}
                      <td className={`px-4 py-5 font-mono text-xs font-bold ${isGsa ? 'text-blue-600 bg-blue-50/20' : 'text-slate-500 italic opacity-40'}`}>
                        {isGsa ? entity.code : '-'}
                      </td>
                      <td className={`px-4 py-5 text-xs font-semibold ${isGsa ? 'text-slate-900 bg-blue-50/20' : 'text-slate-500 italic opacity-40'}`}>
                        {isGsa ? entity.name : '-'}
                      </td>
                      
                      {/* Agency info */}
                      <td className={`px-4 py-5 font-mono text-xs font-bold ${!isGsa ? 'text-emerald-600 bg-emerald-50/20' : 'text-slate-500 italic opacity-40'}`}>
                        {!isGsa ? entity.code : '-'}
                      </td>
                      <td className={`px-4 py-5 text-xs font-semibold ${!isGsa ? 'text-slate-900 bg-emerald-50/20' : 'text-slate-500 italic opacity-40'}`}>
                        {!isGsa ? entity.name : '-'}
                      </td>

                      {/* Dynamic Secondary Item Info */}
                      <td className="px-4 py-5 font-mono font-bold text-xs text-slate-900 border-l border-slate-100">{secondaryItem.code}</td>
                      <td className="px-4 py-5 text-[11px] text-slate-600 font-medium truncate">{secondaryItem.name}</td>
                      
                      {/* Comm Default */}
                      <td className="px-4 py-5 text-center font-mono font-bold text-slate-700 text-xs border-l border-slate-100">{currentComm.toFixed(2)}%</td>
                      
                      {/* Commission (Modification) */}
                      <td className="px-4 py-5 text-center bg-slate-50/50">
                         <div className={`inline-flex items-center gap-1.5 font-bold text-xs ${isPercentage ? 'text-blue-600' : 'text-emerald-600'}`}>
                          {isPercentage ? <Plus size={10} /> : <Check size={10} />}
                          {modValue}%
                        </div>
                      </td>

                      {/* Commission Preview */}
                      <td className="px-4 py-5 text-right pr-10 border-l border-slate-100 bg-slate-50/30">
                        <span className="text-sm font-bold text-slate-900 tracking-tight">{previewComm}%</span>
                        <div className="flex items-center gap-1 justify-end opacity-40">
                             <span className="text-[10px] font-medium text-slate-400 line-through italic">{currentComm.toFixed(2)}%</span>
                             <ChevronRight size={8} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer Area */}
        <div className="px-10 py-8 border-t border-slate-100 bg-slate-50 flex items-center justify-between shadow-[0_-10px_40px_rgba(0,0,0,0.03)] z-10">
           <button 
             onClick={onClose}
             className="px-8 py-3 text-sm font-black uppercase tracking-widest text-slate-600 hover:text-slate-900 transition-colors"
           >
             Go Back
           </button>
           <div className="flex items-center gap-4">
              <p className="text-right flex flex-col items-end">
                <span className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">Modification Summary</span>
                <span className="text-xs font-bold text-slate-600 italic">Targeting {tableData.length} active mappings</span>
              </p>
              <button 
                onClick={onClose}
                className="px-12 py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold text-xs uppercase tracking-[0.2em] shadow-xl shadow-blue-500/10 active:scale-95 transition-all flex items-center gap-2"
              >
                Apply All Configuration
                <ChevronRight size={18} />
              </button>
           </div>
        </div>

      </div>
    </div>
  );
};

export default CommissionConfig;