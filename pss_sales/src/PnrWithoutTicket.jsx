import React, { useState } from 'react';
import Header from './components/Header';
import { Search, User, UserPlus, CheckCircle2 } from 'lucide-react';
import { createClient, createPnr, searchClients } from './services/api';

const PnrWithoutTicket = ({ onBack, onCreateComplete, onSearchClick, onBookingClick, onCashboxClick }) => {
    const [activeTab, setActiveTab] = useState('existing');
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [isSearching, setIsSearching] = useState(false);
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [newCustomer, setNewCustomer] = useState({
        title: 'Mr',
        firstName: '',
        lastName: '',
        idType: 'Driving licence',
        idNumber: '',
        email: '',
        dob: '',
        phoneHome: '',
        phoneWork: '',
        phoneMobile: '',
        fax: '',
        address: '',
        postcode: '',
        city: '',
        country: '',
        username: '',
        password: '',
        passwordConfirm: '',
    });

    const generatePNR = () => {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let pnr = '';
        for (let i = 0; i < 6; i++) {
            pnr += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return pnr;
    };

    const handleSearch = async () => {
        setIsSearching(true);
        try {
            const results = await searchClients(searchQuery);
            setSearchResults(results);
        } catch (error) {
            console.error(error);
        } finally {
            setIsSearching(false);
        }
    };

    const handleCreate = async () => {
        if (activeTab === 'existing' && !selectedCustomer) return;
        if (activeTab === 'new') {
            const hasPhone = newCustomer.phoneHome || newCustomer.phoneWork || newCustomer.phoneMobile || newCustomer.fax;
            if (!newCustomer.firstName || !newCustomer.lastName || !hasPhone) return;
            if (newCustomer.password && newCustomer.password !== newCustomer.passwordConfirm) return;
        }

        setIsSubmitting(true);
        try {
            let customer = selectedCustomer;
            if (activeTab === 'new') {
                customer = await createClient({
                    id: String(Date.now()).slice(-8),
                    firstName: newCustomer.firstName.toUpperCase(),
                    lastName: newCustomer.lastName.toUpperCase(),
                    email: newCustomer.email,
                    phone: newCustomer.phoneMobile || newCustomer.phoneHome || newCustomer.phoneWork || newCustomer.fax,
                    dob: newCustomer.dob,
                    doc: newCustomer.idType,
                    idNumber: newCustomer.idNumber,
                    address: newCustomer.address,
                    postcode: newCustomer.postcode,
                    city: newCustomer.city,
                    country: newCustomer.country,
                    username: newCustomer.username,
                });
            }

            const pnr = generatePNR();
            const createdByUserId =
                (typeof window !== 'undefined' && window.localStorage?.getItem('currentUserId')) ||
                'JB';
            const pnrData = {
                pnr,
                status: 'OPTION',
                createdByUserId,
                passengers: [
                    {
                        firstName: customer?.firstName || 'CLIENT',
                        lastName: customer?.lastName || 'NAME',
                        type: 'Adult',
                    },
                ],
                route: 'N/A',
                date: new Date().toISOString().split('T')[0],
                totalAmount: '0',
                currency: 'BDT',
                createdAt: new Date().toISOString(),
                customerId: customer?.id,
            };

            await createPnr(pnrData);
            onCreateComplete?.(pnr);
        } catch (error) {
            console.error(error);
            alert('Failed to create PNR without ticket.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-[var(--bg-page)]">
            <Header activeTab="booking" onSearchClick={onSearchClick} onBookingClick={onBookingClick} onCashboxClick={onCashboxClick} />

            <main className="container mt-8">
                <div className="mb-6">
                    <h1 className="text-xl font-bold text-gray-900">PNR Without Ticket</h1>
                    <p className="text-secondary text-sm">Create a PNR for a registered or new customer without ticketing.</p>
                </div>

                <div className="card p-6">
                    <div className="flex gap-2 mb-6">
                        <button
                            onClick={() => setActiveTab('existing')}
                            className={`px-4 py-2 rounded text-xs font-bold flex items-center gap-2 ${activeTab === 'existing' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'}`}
                        >
                            <User size={14} /> Registered Customer
                        </button>
                        <button
                            onClick={() => setActiveTab('new')}
                            className={`px-4 py-2 rounded text-xs font-bold flex items-center gap-2 ${activeTab === 'new' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'}`}
                        >
                            <UserPlus size={14} /> New Customer
                        </button>
                    </div>

                    {activeTab === 'existing' && (
                        <div className="space-y-4">
                            <div className="flex gap-3">
                                <div className="flex-1">
                                    <label className="text-xs font-semibold text-gray-700 mb-1 block">Search Registered Customer</label>
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                                        placeholder="Search by name or ID"
                                        className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                    />
                                </div>
                                <button
                                    onClick={handleSearch}
                                    className="h-10 px-4 bg-blue-600 text-white rounded text-sm font-bold flex items-center gap-2"
                                >
                                    <Search size={14} /> Search
                                </button>
                            </div>

                            <div className="border rounded overflow-hidden">
                                <table className="w-full text-sm text-left">
                                    <thead className="bg-gray-50 text-gray-500 font-medium text-xs uppercase border-b">
                                        <tr>
                                            <th className="px-4 py-3">ID</th>
                                            <th className="px-4 py-3">Name</th>
                                            <th className="px-4 py-3">Email</th>
                                            <th className="px-4 py-3">Phone</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {searchResults.length > 0 ? (
                                            searchResults.map((customer) => (
                                                <tr
                                                    key={customer.id}
                                                    onClick={() => setSelectedCustomer(customer)}
                                                    className={`cursor-pointer ${selectedCustomer?.id === customer.id ? 'bg-blue-50' : 'hover:bg-gray-50'}`}
                                                >
                                                    <td className="px-4 py-3 font-medium text-gray-900">{customer.id}</td>
                                                    <td className="px-4 py-3">{customer.firstName} {customer.lastName}</td>
                                                    <td className="px-4 py-3">{customer.email}</td>
                                                    <td className="px-4 py-3">{customer.phone}</td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan="4" className="px-4 py-6 text-center text-gray-500">
                                                    {isSearching ? 'Searching...' : 'No results yet.'}
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {selectedCustomer && (
                                <div className="flex items-center gap-2 text-green-600 text-sm font-medium">
                                    <CheckCircle2 size={16} /> Selected: {selectedCustomer.firstName} {selectedCustomer.lastName}
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'new' && (
                        <div className="space-y-6">
                            <div>
                                <div className="text-xs font-bold text-blue-600 mb-3 flex items-center gap-2">
                                    <User size={14} /> Personal Information
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Title*</label>
                                        <select
                                            value={newCustomer.title}
                                            onChange={(e) => setNewCustomer({ ...newCustomer, title: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm bg-white"
                                        >
                                            <option>Mr</option>
                                            <option>Mrs</option>
                                            <option>Ms</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Last Name*</label>
                                        <input
                                            type="text"
                                            value={newCustomer.lastName}
                                            onChange={(e) => setNewCustomer({ ...newCustomer, lastName: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">First Name*</label>
                                        <input
                                            type="text"
                                            value={newCustomer.firstName}
                                            onChange={(e) => setNewCustomer({ ...newCustomer, firstName: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Form of ID</label>
                                        <select
                                            value={newCustomer.idType}
                                            onChange={(e) => setNewCustomer({ ...newCustomer, idType: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm bg-white"
                                        >
                                            <option>Driving licence</option>
                                            <option>Passport</option>
                                            <option>National ID</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">No.</label>
                                        <input
                                            type="text"
                                            value={newCustomer.idNumber}
                                            onChange={(e) => setNewCustomer({ ...newCustomer, idNumber: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Email</label>
                                        <input
                                            type="email"
                                            value={newCustomer.email}
                                            onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Date of Birth</label>
                                        <input
                                            type="date"
                                            value={newCustomer.dob}
                                            onChange={(e) => setNewCustomer({ ...newCustomer, dob: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div>
                                <div className="text-xs font-bold text-blue-600 mb-3">Phone Numbers (at least one)</div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Home Phone</label>
                                        <input
                                            type="text"
                                            value={newCustomer.phoneHome}
                                            onChange={(e) => setNewCustomer({ ...newCustomer, phoneHome: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Work Phone</label>
                                        <input
                                            type="text"
                                            value={newCustomer.phoneWork}
                                            onChange={(e) => setNewCustomer({ ...newCustomer, phoneWork: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Mobile</label>
                                        <input
                                            type="text"
                                            value={newCustomer.phoneMobile}
                                            onChange={(e) => setNewCustomer({ ...newCustomer, phoneMobile: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Fax</label>
                                        <input
                                            type="text"
                                            value={newCustomer.fax}
                                            onChange={(e) => setNewCustomer({ ...newCustomer, fax: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div>
                                <div className="text-xs font-bold text-blue-600 mb-3">Home Address (optional)</div>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div className="md:col-span-3">
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Address</label>
                                        <input
                                            type="text"
                                            value={newCustomer.address}
                                            onChange={(e) => setNewCustomer({ ...newCustomer, address: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Postcode</label>
                                        <input
                                            type="text"
                                            value={newCustomer.postcode}
                                            onChange={(e) => setNewCustomer({ ...newCustomer, postcode: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">City</label>
                                        <input
                                            type="text"
                                            value={newCustomer.city}
                                            onChange={(e) => setNewCustomer({ ...newCustomer, city: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Country</label>
                                        <input
                                            type="text"
                                            value={newCustomer.country}
                                            onChange={(e) => setNewCustomer({ ...newCustomer, country: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div>
                                <div className="text-xs font-bold text-blue-600 mb-3">Login Details (optional)</div>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Username</label>
                                        <input
                                            type="text"
                                            value={newCustomer.username}
                                            onChange={(e) => setNewCustomer({ ...newCustomer, username: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Password</label>
                                        <input
                                            type="password"
                                            value={newCustomer.password}
                                            onChange={(e) => setNewCustomer({ ...newCustomer, password: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Password Confirmation</label>
                                        <input
                                            type="password"
                                            value={newCustomer.passwordConfirm}
                                            onChange={(e) => setNewCustomer({ ...newCustomer, passwordConfirm: e.target.value })}
                                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="flex justify-between items-center mt-6">
                        <button
                            onClick={onBack}
                            className="px-4 py-2 border border-gray-300 rounded text-sm font-medium text-gray-600 hover:bg-gray-50"
                        >
                            Back to Dashboard
                        </button>
                        <button
                            onClick={handleCreate}
                            disabled={isSubmitting}
                            className="px-5 py-2 bg-blue-600 text-white rounded text-sm font-bold hover:bg-blue-700 disabled:opacity-50"
                        >
                            Create PNR (No Ticket)
                        </button>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default PnrWithoutTicket;
