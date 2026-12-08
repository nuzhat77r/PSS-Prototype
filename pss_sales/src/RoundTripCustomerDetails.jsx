import React, { useState } from 'react';
import Header from './components/Header';
import Stepper from './components/Stepper';
import { ArrowLeft, User, Search, Fingerprint, Scan, Power, ChevronRight, Check } from 'lucide-react';

const RoundTripCustomerDetails = ({ onBack, onContinue, searchData, onBookingClick, onSearchClick, onCashboxClick }) => {
    const [activeTab, setActiveTab] = useState('new'); // 'new' | 'search'
    const [searchTerm, setSearchTerm] = useState('');
    const [foundClient, setFoundClient] = useState(null);
    const [showLoginModal, setShowLoginModal] = useState(false);
    const [isLoggedIn, setIsLoggedIn] = useState(false);
    const [formData, setFormData] = useState({
        firstName: '',
        lastName: '',
        mobile: '',
        email: '',
    });

    // Mock Database
    const clients = [
        { id: '12402190', name: 'PSS PSS', mobile: '+8801700000000', email: 'pss@email.com', type: 'Corporate' },
        { id: '99887766', name: 'John Doe', mobile: '+15550199', email: 'john@email.com', type: 'Individual' },
    ];

    const handleSearch = () => {
        const client = clients.find(c => c.name.toLowerCase().includes(searchTerm.toLowerCase()) || c.id === searchTerm);
        setFoundClient(client || null);
    };

    const handleLogin = () => {
        setIsLoggedIn(true);
        setShowLoginModal(false);
        setActiveTab('search'); // Switch to search/existing view after login
        setFoundClient(clients[0]); // Auto-select PSS PSS for demo
    };

    const buildCustomerPayload = () => {
        if (activeTab === 'search' && foundClient) {
            const [firstName, ...lastParts] = foundClient.name.split(' ');
            return {
                source: 'existing',
                customerId: foundClient.id,
                id: foundClient.id,
                firstName,
                lastName: lastParts.join(' '),
                email: foundClient.email,
                mobile: foundClient.mobile,
                phone: foundClient.mobile,
            };
        }
        return {
            source: 'new',
            firstName: formData.firstName,
            lastName: formData.lastName,
            email: formData.email,
            mobile: formData.mobile ? `+880${formData.mobile}` : '',
            phone: formData.mobile ? `+880${formData.mobile}` : '',
        };
    };

    return (
        <div className="min-h-screen pb-10 bg-[var(--bg-page)] relative">
            <Header activeTab="booking" onBookingClick={onBookingClick} onSearchClick={onSearchClick} onCashboxClick={onCashboxClick} />

            {/* Login Modal */}
            {showLoginModal && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-sm relative animate-in fade-in zoom-in-95 duration-200">
                        <button onClick={() => setShowLoginModal(false)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600">
                            <ChevronRight size={20} className="rotate-45" /> {/* Close Icon */}
                        </button>

                        <div className="text-center mb-6">
                            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3 text-blue-600">
                                <Fingerprint size={24} />
                            </div>
                            <h3 className="text-lg font-bold text-gray-800">Agent Login</h3>
                            <p className="text-xs text-gray-500">Authenticate to access client database</p>
                        </div>

                        <div className="space-y-3">
                            <input type="text" placeholder="Agent ID / Email" className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none" defaultValue="agent@usba.com" />
                            <input type="password" placeholder="Password" className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none" defaultValue="password" />
                            <button onClick={handleLogin} className="w-full h-10 bg-blue-600 text-white rounded font-bold text-sm hover:bg-blue-700 transition-colors">
                                Authenticate
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <main className="container mt-8">
                <div className="mb-6 flex justify-between items-end">
                    <div>
                        <h1 className="text-xl font-bold text-gray-900">Customer Details</h1>
                        <p className="text-secondary text-sm">Select or create a customer profile for this booking</p>
                    </div>
                    {!isLoggedIn && (
                        <button
                            onClick={() => setShowLoginModal(true)}
                            className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 bg-blue-50 px-3 py-1.5 rounded-full border border-blue-100 transition-colors"
                        >
                            <Power size={12} /> Agent Login
                        </button>
                    )}
                </div>

                <div className="mb-8">
                    <Stepper currentStep={2} /> {/* Step 2: Customer */}
                </div>

                <div className="grid grid-cols-12 gap-8">
                    {/* Left Panel: Selection */}
                    <div className="col-span-12 lg:col-span-8">

                        {/* Tabs */}
                        <div className="flex gap-4 mb-6 border-b border-gray-200">
                            <button
                                onClick={() => setActiveTab('new')}
                                className={`pb-2 px-1 text-sm font-bold border-b-2 transition-colors ${activeTab === 'new' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
                            >
                                <span className="flex items-center gap-2"><User size={16} /> Create New Client</span>
                            </button>
                            <button
                                onClick={() => setActiveTab('search')}
                                className={`pb-2 px-1 text-sm font-bold border-b-2 transition-colors ${activeTab === 'search' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
                            >
                                <span className="flex items-center gap-2"><Search size={16} /> Search Existing Client</span>
                            </button>
                        </div>

                        {activeTab === 'new' && (
                            <div className="card p-6 animate-in fade-in slide-in-from-left-4 duration-300">
                                <h3 className="font-bold text-gray-800 mb-4">New Client Information</h3>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="col-span-1">
                                        <label className="text-xs font-bold text-gray-500 mb-1 block">First Name *</label>
                                        <input
                                            type="text"
                                            value={formData.firstName}
                                            onChange={(e) => setFormData((prev) => ({ ...prev, firstName: e.target.value }))}
                                            className="w-full border rounded p-2 text-sm focus:border-blue-500 outline-none"
                                            placeholder="Enter first name"
                                        />
                                    </div>
                                    <div className="col-span-1">
                                        <label className="text-xs font-bold text-gray-500 mb-1 block">Last Name *</label>
                                        <input
                                            type="text"
                                            value={formData.lastName}
                                            onChange={(e) => setFormData((prev) => ({ ...prev, lastName: e.target.value }))}
                                            className="w-full border rounded p-2 text-sm focus:border-blue-500 outline-none"
                                            placeholder="Enter last name"
                                        />
                                    </div>
                                    <div className="col-span-1">
                                        <label className="text-xs font-bold text-gray-500 mb-1 block">Mobile Number *</label>
                                        <div className="flex">
                                            <span className="bg-gray-100 border border-r-0 rounded-l px-2 flex items-center text-xs font-bold text-gray-500">+880</span>
                                            <input
                                                type="text"
                                                value={formData.mobile}
                                                onChange={(e) => setFormData((prev) => ({ ...prev, mobile: e.target.value }))}
                                                className="w-full border rounded-r p-2 text-sm focus:border-blue-500 outline-none"
                                                placeholder="1700000000"
                                            />
                                        </div>
                                    </div>
                                    <div className="col-span-1">
                                        <label className="text-xs font-bold text-gray-500 mb-1 block">Email Address (Optional)</label>
                                        <input
                                            type="email"
                                            value={formData.email}
                                            onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                                            className="w-full border rounded p-2 text-sm focus:border-blue-500 outline-none"
                                            placeholder="client@email.com"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {activeTab === 'search' && (
                            <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300">
                                <div className="card p-6">
                                    <div className="flex gap-2">
                                        <div className="relative flex-1">
                                            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                            <input
                                                type="text"
                                                className="w-full border rounded pl-9 pr-3 py-2 text-sm focus:border-blue-500 outline-none"
                                                placeholder="Search by Name, Mobile, or Client ID..."
                                                value={searchTerm}
                                                onChange={(e) => setSearchTerm(e.target.value)}
                                                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                                            />
                                        </div>
                                        <button
                                            onClick={handleSearch}
                                            className="bg-blue-600 text-white px-6 py-2 rounded text-sm font-bold hover:bg-blue-700 transition-colors"
                                        >
                                            Search
                                        </button>
                                    </div>
                                </div>

                                {foundClient && (
                                    <div className="card p-0 overflow-hidden border-blue-200 shadow-blue-100">
                                        <div className="bg-blue-50 p-3 border-b border-blue-100 flex justify-between items-center">
                                            <span className="text-xsfont-bold text-blue-700 flex items-center gap-1">
                                                <Check size={14} /> Client Found
                                            </span>
                                            <span className="text-[10px] bg-white border border-blue-200 px-2 py-0.5 rounded text-blue-600 font-bold uppercase">{foundClient.type}</span>
                                        </div>
                                        <div className="p-4 flex items-center justify-between">
                                            <div>
                                                <div className="font-bold text-gray-800 text-lg">{foundClient.name} <span className="text-gray-400 text-sm font-normal">({foundClient.id})</span></div>
                                                <div className="text-sm text-gray-600">{foundClient.mobile} • {foundClient.email}</div>
                                            </div>
                                            <button className="text-green-600 bg-green-50 hover:bg-green-100 px-4 py-2 rounded font-bold text-xs transition-colors">
                                                Selected
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                    </div>

                    {/* Right Panel: Actions */}
                    <div className="col-span-12 lg:col-span-4 space-y-4">
                        <div className="card p-4 bg-gray-50 border-gray-200">
                            <h4 className="font-bold text-sm text-gray-800 mb-2">Why do we need this?</h4>
                            <p className="text-xs text-gray-600 leading-relaxed">
                                Client profiles allow us to:
                            </p>
                            <ul className="text-xs text-gray-600 list-disc ml-4 mt-2 space-y-1">
                                <li>Automatically create invoices</li>
                                <li>Send ticket confirmations via SMS/Email</li>
                                <li>Track travel history and loyalty points</li>
                            </ul>
                        </div>

                        <div className="space-y-3 pt-4">
                            <button
                                onClick={onBack}
                                className="w-full py-2.5 border border-gray-300 rounded text-sm font-medium text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-2 transition-colors"
                            >
                                <ArrowLeft size={16} /> Back to Selection
                            </button>

                            <button
                                onClick={() => onContinue(buildCustomerPayload())}
                                className="w-full py-3 bg-blue-800 text-white rounded font-medium shadow-lg hover:bg-blue-900 transition-colors flex items-center justify-center gap-2"
                            >
                                {activeTab === 'new' ? 'Create & Continue' : 'Continue with Client'} <ChevronRight size={16} />
                            </button>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default RoundTripCustomerDetails;
