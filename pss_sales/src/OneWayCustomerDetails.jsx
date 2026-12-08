import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import Stepper from './components/Stepper';
import { ArrowLeft, Plane, ChevronDown, User, Check, X, Calendar, Search, Info, ShieldAlert, Zap } from 'lucide-react';

import { searchClients } from './services/api';
import { formatMoney, useSelectionQuote } from './services/pricing';
import IndicativeFareBadge from './components/IndicativeFareBadge';

const OneWayCustomerDetails = ({ onBack, onContinue, searchData, flightSelectionData, onBookingClick, onSearchClick, onCashboxClick, initialData }) => {
    // The selected itinerary priced by Pricing as one (round trip / multi-city included); amounts are in `price.currency`.
    const price = useSelectionQuote(searchData, flightSelectionData);
    const currencyCode = price.currency || searchData?.options?.currency || 'BDT';
    const getPrice = (amount) => formatMoney(amount, currencyCode);
    const perType = (ptc) => price.perType?.[ptc] || { base: 0, tax: 0 };
    const fares = { adult: perType('ADT').base, child: perType('CHD').base, tax: perType('ADT').tax, childTax: perType('CHD').tax };

    // Flight Context sidebar — shown from the flight actually picked on the selection screen.
    const contextSegments = flightSelectionData?.selectedSegments || [];
    const contextFirst = contextSegments[0];
    const contextLast = contextSegments[contextSegments.length - 1];
    const contextDate = contextFirst?.departDate || searchData?.date || '';
    const contextDateLabel = /^\d{4}-\d{2}-\d{2}$/.test(contextDate) ? contextDate.split('-').reverse().join('/') : contextDate;
    const contextFlightNumber = flightSelectionData?.selectedFlight?.flightNumber || contextFirst?.flightNumber || '—';
    const contextDuration = flightSelectionData?.selectedFlight?.duration || contextFirst?.duration || '';

    const passengerCounts = searchData?.passengers || { adults: 1, children: 0, infants: 0 };
    const totalPassengers = passengerCounts.adults + passengerCounts.children + passengerCounts.infants;

    // Totals (Pricing's quote of the whole itinerary)
    const totalBaseFare = price.base;
    const totalTaxes = price.taxes;
    const displayTotal = getPrice(price.total);

    // Tab State
    const [activeTab, setActiveTab] = useState(initialData ? 'new' : 'new'); // 'new' | 'search'

    // Search State
    const [showResults, setShowResults] = useState(false);
    const [searchResults, setSearchResults] = useState([]);
    const [isSearching, setIsSearching] = useState(false);
    const [selectedCustomer, setSelectedCustomer] = useState(initialData || null);
    const [showLoginModal, setShowLoginModal] = useState(false);
    const [loggedInUser, setLoggedInUser] = useState(initialData || null);
    const [searchQuery, setSearchQuery] = useState('');
    const [showBlacklistWarning, setShowBlacklistWarning] = useState(false);

    useEffect(() => {
        if (initialData) {
            if (initialData.isBlacklisted) {
                setShowBlacklistWarning(true);
            }
            const fullPhone = initialData.mobilePhone || initialData.phone || '';
            let mobile = fullPhone;
            let mobilePrefix = '+880';

            if (fullPhone.startsWith('+880')) {
                mobile = fullPhone.substring(4);
                mobilePrefix = '+880';
            } else if (fullPhone.startsWith('+')) {
                // Generic handler for other prefixes
                mobilePrefix = fullPhone.substring(0, 4);
                mobile = fullPhone.substring(4);
            }

            setFormData(prev => ({
                ...prev,
                title: initialData.title || 'Mr',
                firstName: initialData.firstName || '',
                lastName: initialData.lastName || '',
                dob: initialData.dob || '',
                email: initialData.email || 'customer@email.com',
                mobile: mobile,
                mobilePrefix: mobilePrefix
            }));

            setActiveTab('new');
            setSelectedCustomer(initialData);
            setLoggedInUser(initialData);
        }
    }, [initialData]);

    // Form State (Basic)
    const [formData, setFormData] = useState({
        title: 'Mr',
        firstName: '',
        lastName: '',
        dob: '',
        email: 'customer@email.com',
        mobilePrefix: '+880',
        mobile: '',
        homePrefix: '+880',
        home: '',
        officePrefix: '+880',
        office: '',
        username: '',
        password: '',
        confirmPassword: ''
    });

    const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

    const handleSearch = async () => {
        setIsSearching(true);
        try {
            const results = await searchClients(searchQuery);
            setSearchResults(results);
            setShowResults(true);
        } catch (err) {
            console.error(err);
        } finally {
            setIsSearching(false);
        }
    };

    const buildCustomerPayload = () => {
        if (activeTab === 'search' && loggedInUser) {
            return {
                source: 'existing',
                customerId: loggedInUser.id,
                id: loggedInUser.id,
                firstName: loggedInUser.firstName,
                lastName: loggedInUser.lastName,
                ffp: loggedInUser.ffp,
                dob: loggedInUser.dob,
                doc: loggedInUser.doc,
                email: loggedInUser.email,
                mobile: loggedInUser.phone || '',
                phone: loggedInUser.phone || '',
            };
        }

        const mobile = formData.mobile ? `${formData.mobilePrefix}${formData.mobile}` : '';
        return {
            source: 'new',
            title: formData.title,
            firstName: formData.firstName,
            lastName: formData.lastName,
            dob: formData.dob,
            email: formData.email,
            mobile,
            phone: mobile,
            id: initialData?.id || null
        };
    };

    const handleSelectCustomer = (customer) => {
        setSelectedCustomer(customer);
        setShowLoginModal(true);
    };

    const handleLogin = (event) => {
        event.preventDefault();
        if (!selectedCustomer) return;
        setLoggedInUser(selectedCustomer);
        setShowLoginModal(false);
    };

    return (
        <div className="min-h-screen bg-fixed-sky theme-container relative overflow-hidden" style={{ fontFamily: '"Segoe UI", Inter, sans-serif' }}>
            <div className="theme-ambient"><span></span><span></span><span></span></div>
            <Header activeTab="booking" onBookingClick={onBookingClick} onSearchClick={onSearchClick} onCashboxClick={onCashboxClick} />

            {/* Login Modal */}
            {showLoginModal && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-lg shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in duration-200">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-lg font-bold text-gray-800">Login to Continue</h3>
                            <button onClick={() => setShowLoginModal(false)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
                        </div>

                        <div className="bg-blue-50 p-3 rounded mb-6 flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold">
                                {selectedCustomer?.firstName[0]}
                            </div>
                            <div>
                                <div className="font-bold text-sm text-gray-800">{selectedCustomer?.firstName} {selectedCustomer?.lastName}</div>
                                <div className="text-xs text-gray-500">ID: {selectedCustomer?.id}</div>
                            </div>
                        </div>

                        <form onSubmit={handleLogin} className="space-y-4">
                            <div>
                                <label className="text-xs font-semibold text-gray-700 mb-1 block">Password</label>
                                <input type="password" placeholder="Enter your password" className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none" required autoFocus />
                            </div>
                            <button type="submit" className="w-full py-3 bg-blue-600 text-white rounded font-bold hover:bg-blue-700 transition">
                                Login & Continue
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Blacklist Warning Modal */}
            {showBlacklistWarning && (
                <div className="fixed inset-0 bg-red-900/40 z-[60] flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="bg-red-600 p-6 text-white text-center">
                            <div className="size-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4 border-2 border-white/30">
                                <ShieldAlert size={32} className="text-white fill-red-600" />
                            </div>
                            <h3 className="text-xl font-black uppercase tracking-tight">Security Alert</h3>
                            <p className="text-red-100 text-sm mt-1">This customer profile is currently blacklisted</p>
                        </div>
                        
                        <div className="p-8">
                            <div className="flex gap-4 mb-6">
                                <div className="size-12 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 shrink-0 border border-slate-100 font-bold">
                                    {initialData?.firstName?.[0]}{initialData?.lastName?.[0]}
                                </div>
                                <div>
                                    <div className="font-bold text-slate-900">{initialData?.firstName} {initialData?.lastName}</div>
                                    <div className="text-xs text-slate-500 font-medium uppercase tracking-wider">ID: {initialData?.id}</div>
                                </div>
                            </div>

                            <p className="text-sm text-slate-600 leading-relaxed mb-8">
                                This individual has been flagged in the system. Please verify the reason for blacklisting before creating any new bookings. 
                                <span className="block mt-2 font-bold text-slate-900 italic">Do you wish to proceed with this booking?</span>
                            </p>

                            <div className="flex flex-col gap-3">
                                <button 
                                    onClick={() => setShowBlacklistWarning(false)}
                                    className="w-full py-3 bg-blue-700 text-white rounded-xl font-bold hover:bg-blue-800 transition-all shadow-lg active:scale-[0.98]"
                                >
                                    Proceed with Caution
                                </button>
                                <button 
                                    onClick={() => onBack()}
                                    className="w-full py-3 bg-white text-slate-500 rounded-xl font-bold hover:bg-slate-50 transition-all border border-slate-200 active:scale-[0.98]"
                                >
                                    Cancel & Go Back
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <main className="container relative z-10 pb-28 pt-16">

                <div className="mb-8">
                    <Stepper currentStep={2} /> {/* Step 2: Client */}
                </div>

                <div className="grid grid-cols-12 gap-6">
                    {/* Left Column: Customer Form */}
                    <div className="col-span-12 lg:col-span-8 space-y-6">
                        <div className="card p-0 overflow-hidden min-h-[600px]">
                            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                                <h2 className="text-lg font-bold text-gray-800">Customer Information</h2>
                                <p className="text-xs text-gray-500">Create new customer profile or search existing records</p>
                            </div>

                            <div className="p-6">
                                {/* Tabs */}
                                <div className="flex bg-gray-50 p-1 rounded mb-6 w-max">
                                    <button
                                        onClick={() => setActiveTab('new')}
                                        className={`px-4 py-2 rounded text-xs font-bold flex items-center gap-2 transition-all ${activeTab === 'new' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                                    >
                                        <User size={14} /> Create New Client
                                    </button>
                                    <button
                                        onClick={() => setActiveTab('search')}
                                        className={`px-4 py-2 rounded text-xs font-bold flex items-center gap-2 transition-all ${activeTab === 'search' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                                    >
                                        <Search size={14} /> Search Existing Client
                                    </button>
                                </div>

                                {/* Create New Client Form */}
                                {activeTab === 'new' && (
                                    <div className="space-y-6 animate-in fade-in slide-in-from-left-4 duration-300">
                                        <div>
                                            <h3 className="text-xs font-bold text-blue-600 flex items-center gap-2 mb-4">
                                                <User size={14} /> Personal Information
                                            </h3>
                                            <div className="grid grid-cols-4 gap-4">
                                                <div className="col-span-1">
                                                    <label className="text-xs font-semibold text-gray-700 mb-1 block">Title*</label>
                                                    <div className="relative">
                                                    <select
                                                        name="title"
                                                        value={formData.title}
                                                        onChange={handleChange}
                                                        className="w-full h-10 border rounded px-3 text-sm appearance-none bg-white"
                                                    >
                                                            <option>Mr</option>
                                                            <option>Mrs</option>
                                                            <option>Ms</option>
                                                        </select>
                                                        <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                                    </div>
                                                </div>
                                                <div className="col-span-1">
                                                    <label className="text-xs font-semibold text-gray-700 mb-1 block">First Name*</label>
                                                    <input
                                                        name="firstName"
                                                        value={formData.firstName}
                                                        onChange={handleChange}
                                                        type="text"
                                                        placeholder="Enter first name"
                                                        className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                                    />
                                                </div>
                                                <div className="col-span-1">
                                                    <label className="text-xs font-semibold text-gray-700 mb-1 block">Last Name*</label>
                                                    <input
                                                        name="lastName"
                                                        value={formData.lastName}
                                                        onChange={handleChange}
                                                        type="text"
                                                        placeholder="Enter last name"
                                                        className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                                    />
                                                </div>
                                                <div className="col-span-1">
                                                    <label className="text-xs font-semibold text-gray-700 mb-1 block">Date of Birth*</label>
                                                    <div className="relative">
                                                        <input
                                                            name="dob"
                                                            value={formData.dob}
                                                            onChange={handleChange}
                                                            type="date"
                                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                                        />
                                                        <Calendar size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Contact Numbers */}
                                        <div>
                                            <h3 className="text-xs font-bold text-blue-600 flex items-center gap-2 mb-4">
                                                Contact Numbers
                                            </h3>
                                            <div className="grid grid-cols-4 gap-4">
                                                <div className="col-span-1">
                                                    <label className="text-xs font-semibold text-gray-700 mb-1 block">Email Address*</label>
                                                    <input
                                                        name="email"
                                                        value={formData.email}
                                                        onChange={handleChange}
                                                        type="email"
                                                        className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                                    />
                                                </div>
                                                <div className="col-span-1">
                                                    <label className="text-xs font-semibold text-gray-700 mb-1 block">Mobile (Primary)*</label>
                                                    <div className="flex">
                                                        <span className="h-10 px-2 bg-gray-50 border border-r-0 rounded-l flex items-center text-xs text-gray-500">+880 <ChevronDown size={10} className="ml-1" /></span>
                                                        <input
                                                            name="mobile"
                                                            value={formData.mobile}
                                                            onChange={handleChange}
                                                            type="text"
                                                            placeholder="Enter number"
                                                            className="w-full h-10 border rounded-r px-3 text-sm focus:border-blue-500 outline-none"
                                                        />
                                                    </div>
                                                </div>
                                                <div className="col-span-1">
                                                    <label className="text-xs font-semibold text-gray-700 mb-1 block">Home*</label>
                                                    <div className="flex">
                                                        <span className="h-10 px-2 bg-gray-50 border border-r-0 rounded-l flex items-center text-xs text-gray-500">+880 <ChevronDown size={10} className="ml-1" /></span>
                                                        <input
                                                            name="home"
                                                            value={formData.home}
                                                            onChange={handleChange}
                                                            type="text"
                                                            placeholder="Enter number"
                                                            className="w-full h-10 border rounded-r px-3 text-sm focus:border-blue-500 outline-none"
                                                        />
                                                    </div>
                                                </div>
                                                <div className="col-span-1">
                                                    <label className="text-xs font-semibold text-gray-700 mb-1 block">Office*</label>
                                                    <div className="flex">
                                                        <span className="h-10 px-2 bg-gray-50 border border-r-0 rounded-l flex items-center text-xs text-gray-500">+880 <ChevronDown size={10} className="ml-1" /></span>
                                                        <input
                                                            name="office"
                                                            value={formData.office}
                                                            onChange={handleChange}
                                                            type="text"
                                                            placeholder="Enter number"
                                                            className="w-full h-10 border rounded-r px-3 text-sm focus:border-blue-500 outline-none"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Login Details */}
                                        <div>
                                            <h3 className="text-xs font-bold text-blue-600 flex items-center gap-2 mb-4">
                                                Login Details
                                            </h3>
                                            <div className="grid grid-cols-3 gap-6">
                                                <div className="col-span-1">
                                                    <label className="text-xs font-semibold text-gray-700 mb-1 block">Username*</label>
                                                    <input
                                                        name="username"
                                                        value={formData.username}
                                                        onChange={handleChange}
                                                        type="text"
                                                        placeholder="Choose a username"
                                                        className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                                    />
                                                </div>
                                                <div className="col-span-1">
                                                    <label className="text-xs font-semibold text-gray-700 mb-1 block">Password*</label>
                                                    <input
                                                        name="password"
                                                        value={formData.password}
                                                        onChange={handleChange}
                                                        type="password"
                                                        placeholder="Enter password"
                                                        className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                                    />
                                                </div>
                                                <div className="col-span-1">
                                                    <label className="text-xs font-semibold text-gray-700 mb-1 block">Confirm Password*</label>
                                                    <input
                                                        name="confirmPassword"
                                                        value={formData.confirmPassword}
                                                        onChange={handleChange}
                                                        type="password"
                                                        placeholder="Confirm password"
                                                        className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Search Existing Client */}
                                {activeTab === 'search' && (
                                    <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                                        <div className="grid grid-cols-4 gap-4 mb-6">
                                            <div className="col-span-1">
                                                <label className="text-xs font-semibold text-gray-700 mb-1 block">Client Name</label>
                                                <input
                                                    type="text"
                                                    value={searchQuery}
                                                    onChange={(e) => setSearchQuery(e.target.value)}
                                                    placeholder="Enter first or last name"
                                                    className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                                />
                                            </div>
                                            <div className="col-span-1">
                                                <label className="text-xs font-semibold text-gray-700 mb-1 block">Client Number</label>
                                                <input type="text" placeholder="Enter client number" className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none" />
                                            </div>
                                            <div className="col-span-1">
                                                <label className="text-xs font-semibold text-gray-700 mb-1 block">Email Address*</label>
                                                <input type="email" placeholder="customer@email.com" className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none" />
                                            </div>
                                            <div className="col-span-1">
                                                <label className="text-xs font-semibold text-gray-700 mb-1 block">Phone</label>
                                                <div className="flex">
                                                    <span className="h-10 px-2 bg-gray-50 border border-r-0 rounded-l flex items-center text-xs text-gray-500">+880 <ChevronDown size={10} className="ml-1" /></span>
                                                    <input type="text" placeholder="Enter number" className="w-full h-10 border rounded-r px-3 text-sm focus:border-blue-500 outline-none" />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex justify-end mb-8">
                                            <button
                                                onClick={handleSearch}
                                                className="bg-blue-800 text-white px-6 py-2 rounded text-sm font-bold shadow hover:bg-blue-900 flex items-center gap-2"
                                            >
                                                <Search size={16} /> Find Customer
                                            </button>
                                        </div>

                                        {/* Search Results */}
                                        {showResults && (
                                            <div>
                                                <div className="flex justify-between items-center mb-4">
                                                    <h3 className="font-bold text-gray-800 flex items-center gap-2">
                                                        Customer Lists <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full text-xs font-medium">{searchResults.length} Customers Found</span>
                                                    </h3>
                                                    <button onClick={handleSearch} className="text-xs text-blue-600 font-bold flex items-center gap-1 hover:underline">
                                                        <span className={`transition-transform ${isSearching ? 'animate-spin' : ''}`}>Reload</span> Results
                                                    </button>
                                                </div>

                                                <div className="border rounded overflow-hidden">
                                                    <table className="w-full text-sm text-left">
                                                        <thead className="bg-gray-50 text-gray-500 font-medium text-xs uppercase border-b">
                                                            <tr>
                                                                <th className="px-4 py-3">ID</th>
                                                                <th className="px-4 py-3">First Name</th>
                                                                <th className="px-4 py-3">Last Name</th>
                                                                <th className="px-4 py-3">FFP Level</th>
                                                                <th className="px-4 py-3">eCoupons</th>
                                                                <th className="px-4 py-3">Date of Birth</th>
                                                                <th className="px-4 py-3">Doc</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-gray-100">
                                                            {searchResults.length > 0 ? (
                                                                searchResults.map((customer) => (
                                                                    <tr
                                                                        key={customer.id}
                                                                        onClick={() => handleSelectCustomer(customer)}
                                                                        className="hover:bg-blue-50 cursor-pointer transition-colors"
                                                                    >
                                                                        <td className="px-4 py-3 font-medium text-gray-900 flex items-center gap-1">
                                                                            {customer.id} <Info size={12} className="text-gray-400" />
                                                                        </td>
                                                                        <td className="px-4 py-3">{customer.firstName}</td>
                                                                        <td className="px-4 py-3">{customer.lastName}</td>
                                                                        <td className="px-4 py-3">
                                                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${customer.ffp === 'Platinum' ? 'bg-indigo-50 text-indigo-600 border-indigo-100' :
                                                                                customer.ffp === 'Gold' ? 'bg-yellow-50 text-yellow-600 border-yellow-100' :
                                                                                    customer.ffp === 'Silver' ? 'bg-gray-50 text-gray-600 border-gray-200' :
                                                                                        'bg-gray-50 text-gray-400 border-gray-100'
                                                                                }`}>
                                                                                {customer.ffp || 'None'}
                                                                            </span>
                                                                        </td>
                                                                        <td className="px-4 py-3 text-green-600 font-bold flex items-center gap-1">
                                                                            <div className="w-4 h-3 bg-green-100 rounded-[2px] border border-green-200"></div> {customer.coupons}
                                                                        </td>
                                                                        <td className="px-4 py-3 text-gray-600">{customer.dob}</td>
                                                                        <td className="px-4 py-3 text-gray-500">{customer.doc}</td>
                                                                    </tr>
                                                                ))
                                                            ) : (
                                                                <tr>
                                                                    <td colSpan="7" className="px-4 py-8 text-center text-gray-500">
                                                                        No customers found matching your criteria.
                                                                    </td>
                                                                </tr>
                                                            )}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex justify-between items-center pt-4">
                            <button
                                onClick={onBack}
                                className="px-6 py-2.5 border border-gray-300 rounded text-sm font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                            >
                                <ArrowLeft size={16} /> Back to Flight Selection
                            </button>
                            <div className="flex gap-4">
                                <button className="px-6 py-2.5 border border-gray-300 rounded text-sm font-medium text-gray-700 hover:bg-gray-50">
                                    Save as Draft
                                </button>
                                <button
                                    onClick={() => onContinue(buildCustomerPayload())}
                                    disabled={activeTab === 'search' && !loggedInUser}
                                    className={`px-6 py-2.5 rounded text-sm font-medium shadow flex items-center gap-2 transition-all ${(activeTab === 'new' || loggedInUser)
                                        ? 'bg-blue-600 text-white hover:bg-blue-700'
                                        : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                        }`}
                                >
                                    {loggedInUser ? `Continue as ${loggedInUser.firstName}` : 'Continue to Passenger'} <ArrowLeft size={16} className="rotate-180" />
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Sidebar */}
                    <div className="col-span-12 lg:col-span-4 space-y-4">
                        {/* Flight Context */}
                        <div className="card p-0 overflow-hidden border border-blue-100">
                            <div className="bg-blue-600 p-3 text-white flex items-center gap-2 font-bold text-xs uppercase tracking-wider">
                                <Plane size={16} className="rotate-90" /> Flight Context
                            </div>
                            <div className="p-4 bg-white">
                                <div className="flex items-center justify-between mb-4">
                                    <div className="text-left">
                                        <div className="text-2xl font-bold text-gray-800">{contextFlightNumber}</div>
                                        <div className="text-xs text-gray-500">{contextDateLabel}</div>
                                    </div>
                                    <div className="text-center">
                                        <div className="text-2xl font-bold text-gray-800">{contextFirst?.depart || '--:--'}</div>
                                        <div className="text-xs text-gray-500">{contextFirst?.origin || searchData?.route?.origin || ''}</div>
                                    </div>
                                    <div className="flex flex-col items-center px-2">
                                        <div className="text-[10px] text-gray-400">{contextDuration}</div>
                                        <Plane size={14} className="text-green-500 rotate-90 my-1" />
                                        <div className="text-[10px] text-green-600 font-bold">Economy Class</div>
                                    </div>
                                    <div className="text-center">
                                        <div className="text-2xl font-bold text-gray-800">{contextLast?.arrive || '--:--'}</div>
                                        <div className="text-xs text-gray-500">{contextLast?.destination || searchData?.route?.destination || ''}</div>
                                    </div>
                                </div>

                                <div className="space-y-2 border-t border-dashed border-gray-200 pt-4 mb-4">
                                    <div className="flex justify-between text-xs text-gray-600">
                                        <span>Total Base Fare</span>
                                        <span className="font-bold text-blue-600">{currencyCode} {getPrice(totalBaseFare)}</span>
                                    </div>
                                    <div className="flex justify-between text-xs text-gray-600">
                                        <span>Total Taxes & Fees</span>
                                        <span className="font-bold text-orange-500">{currencyCode} {getPrice(totalTaxes)}</span>
                                    </div>
                                    {(price.indicative || price.loading) && (
                                        <div className="flex items-center justify-between text-[10px] text-amber-700">
                                            <IndicativeFareBadge show={price.indicative} unavailable={price.pricingUnavailable} note={price.note} compact />
                                            {price.loading && <span className="text-gray-400">Pricing the itinerary…</span>}
                                        </div>
                                    )}
                                </div>

                                <div className="border-t border-gray-100 pt-3 flex justify-between items-center">
                                    <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Total Amount</span>
                                    <span className="text-xl font-bold text-gray-900">{currencyCode} {displayTotal}</span>
                                </div>
                            </div>
                        </div>

                        {/* Detailed Fare Breakdown — first-leg per-passenger rate */}
                        <div className="card p-4">
                            <div className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-4 flex items-center gap-2">
                                <span className="text-blue-500">#</span> Detailed Fare Breakdown
                            </div>

                            <div className="space-y-4">
                                {/* Adult Breakdown */}
                                {passengerCounts.adults > 0 && (
                                    <div className="border rounded bg-white p-3">
                                        <div className="flex justify-between items-center mb-2">
                                            <span className="text-sm font-semibold text-gray-700">Adult (x{passengerCounts.adults})</span>
                                            <ChevronDown size={14} className="text-gray-400 rotate-180" />
                                        </div>
                                        <div className="flex gap-2 mb-2">
                                            <span className="px-2 py-0.5 bg-blue-50 text-blue-600 text-[10px] rounded font-medium border border-blue-100">
                                                FARE {currencyCode} {getPrice(passengerCounts.adults * fares.adult)}
                                            </span>
                                            <span className="px-2 py-0.5 bg-orange-50 text-orange-600 text-[10px] rounded font-medium border border-orange-100">
                                                TAX {currencyCode} {getPrice(passengerCounts.adults * fares.tax)}
                                            </span>
                                        </div>
                                        <div className="text-right text-sm font-bold text-gray-800">
                                            {currencyCode} {getPrice((fares.adult + fares.tax) * passengerCounts.adults)}
                                        </div>
                                    </div>
                                )}

                                {/* Child Breakdown */}
                                {passengerCounts.children > 0 && (
                                    <div className="border rounded bg-white p-3">
                                        <div className="flex justify-between items-center mb-2">
                                            <span className="text-sm font-semibold text-gray-700">Child (x{passengerCounts.children})</span>
                                            <ChevronDown size={14} className="text-gray-400 rotate-180" />
                                        </div>
                                        <div className="flex gap-2 mb-2">
                                            <span className="px-2 py-0.5 bg-blue-50 text-blue-600 text-[10px] rounded font-medium border border-blue-100">
                                                FARE {currencyCode} {getPrice(passengerCounts.children * fares.child)}
                                            </span>
                                            <span className="px-2 py-0.5 bg-orange-50 text-orange-600 text-[10px] rounded font-medium border border-orange-100">
                                                TAX {currencyCode} {getPrice(passengerCounts.children * fares.childTax)}
                                            </span>
                                        </div>
                                        <div className="text-right text-sm font-bold text-gray-800">
                                            {currencyCode} {getPrice((fares.child + fares.childTax) * passengerCounts.children)}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default OneWayCustomerDetails;
