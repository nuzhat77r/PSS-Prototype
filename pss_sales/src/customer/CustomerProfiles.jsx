import React, { useState, useEffect } from 'react';
import Header from '../components/Header';
import { useAuth } from '../utils/AuthContext';
import { hasPermission, filterCustomersByAccess } from '../utils/auth';
import { PERMISSIONS } from '../utils/auth';
import { 
  Pencil, Trash2, AlertCircle, Search, UserPlus, Mail, Phone, 
  Calendar, CheckCircle2, MoreHorizontal, PlusCircle, Ticket, 
  Users, GitMerge, Database, List, ExternalLink, Filter, ChevronUp, ChevronDown, ShieldAlert, Info
} from 'lucide-react';
import AddCustomerModal from './AddCustomerModal';
import BookingHistoryModal from './BookingHistoryModal';
import BlacklistModal from './BlacklistModal';
import { getCustomers, createCustomer, updateCustomer, deleteCustomer } from '../services/api';

// Comprehensive Search State
const initialFilters = {
  customerId: '', login: '', fullName: '', surname: '', firstName: '',
  idType: '', idNumber: '', fiscalNumber: '', phone: '', email: '',
  createdFrom: '', createdTo: '', modifiedFrom: '', modifiedTo: '',
  onlyMyClients: false, status: 'all', country: '', anotherCountry: '',
  state: '', anotherState: '', city: '', anotherCity: '', address: '',
  zipCode: '', language: '', contactType: '', paymentMode: '',
  companyAccountCode: '', detailsType: ''
};

export default function CustomerProfiles({ onBookingClick, onSearchClick, onCashboxClick, onViewPNR, onNewBooking }) {
  const { user } = useAuth();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [activeFilterTab, setActiveFilterTab] = useState('identity'); 
  const [openMenuId, setOpenMenuId] = useState(null);
  const [filters, setFilters] = useState(initialFilters);
  const [basicSearch, setBasicSearch] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [historyContext, setHistoryContext] = useState({ isOpen: false, id: null, name: '' });
  const [blacklistData,setBlacklistData] = useState({ isOpen: false, customer: null });

  // Fetch from the dedicated customers list
  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        setLoading(true);
        const data = await getCustomers();
        
        const mappedData = (data || []).map(item => ({
          ...item,
          display_name: item.name || `${item.firstName || ''} ${item.lastName || ''}`.trim() || 'N/A',
          display_phone: item.mobilePhone || item.phone || 'N/A',
          display_email: item.email || 'N/A',
          display_dob: item.dob || 'N/A',
          display_nationality: item.nationality || 'N/A',
          display_activated: item.activated ?? true,
          display_status: item.status || 'NEW'
        }));

        setCustomers(mappedData);
      } catch (err) {
        console.error('Failed to load customers:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchCustomers();
  }, []);

  const handleFilterChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFilters(prev => ({ 
      ...prev, 
      [name]: type === 'checkbox' ? checked : value 
    }));
  };

  const handleDeleteCustomer = async (id) => {
    if (!hasPermission(user, PERMISSIONS.MANAGE_CUSTOMERS)) {
      alert('You do not have permission to delete customers.');
      return;
    }
    if (window.confirm('Are you sure you want to delete this customer? This action cannot be undone.')) {
      try {
        await deleteCustomer(id);
        setCustomers(customers.filter(c => c.id !== id));
      } catch (err) {
        console.error('Delete Error:', err);
        alert('Failed to delete customer from database.');
      }
    }
  };

  const handleEditClick = (customer) => {
    if (!hasPermission(user, PERMISSIONS.MANAGE_CUSTOMERS)) {
      alert('You do not have permission to edit customers.');
      return;
    }
    setEditingCustomer(customer);
    setIsAddModalOpen(true);
  };

  // UI Filtering logic with RBAC
  const accessibleCustomers = filterCustomersByAccess(customers, user);
  const filteredCustomers = accessibleCustomers.filter(c => {
    const searchLow = basicSearch.toLowerCase();
    const basicMatch = !basicSearch || 
      c.display_name.toLowerCase().includes(searchLow) || 
      c.id?.toString().includes(searchLow) ||
      c.pnr?.toLowerCase().includes(searchLow);

    const nameMatch = c.display_name.toLowerCase().includes(filters.fullName.toLowerCase());
    const idMatch = (c.id || '').toString().includes(filters.customerId) || (c.pnr || '').includes(filters.customerId);
    const emailMatch = (c.display_email || '').toLowerCase().includes(filters.email.toLowerCase());
    
    return basicMatch && nameMatch && idMatch && emailMatch;
  });

  const renderFilterContent = () => {
    switch(activeFilterTab) {
      case 'identity':
        return (
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4 animate-in fade-in duration-300">
            <FilterInput label="Customer ID" name="customerId" value={filters.customerId} onChange={handleFilterChange} />
            <FilterInput label="Login" name="login" value={filters.login} onChange={handleFilterChange} />
            <FilterInput label="Full Name / Company" name="fullName" value={filters.fullName} onChange={handleFilterChange} />
            <FilterInput label="Surname" name="surname" value={filters.surname} onChange={handleFilterChange} />
            <FilterInput label="First Name" name="firstName" value={filters.firstName} onChange={handleFilterChange} />
            <FilterSelect label="Identification Type" name="idType" value={filters.idType} onChange={handleFilterChange} options={['Passport', 'National ID', 'Driver License']} />
            <FilterInput label="Identification Number" name="idNumber" value={filters.idNumber} onChange={handleFilterChange} />
            <FilterInput label="Fiscal Number" name="fiscalNumber" value={filters.fiscalNumber} onChange={handleFilterChange} />
          </div>
        );
      case 'contact':
        return (
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4 animate-in fade-in duration-300">
            <FilterInput label="Phone" name="phone" value={filters.phone} onChange={handleFilterChange} />
            <FilterInput label="E-mail" name="email" value={filters.email} onChange={handleFilterChange} />
            <FilterSelect label="Spoken Language" name="language" value={filters.language} onChange={handleFilterChange} options={['English', 'Bengali', 'Arabic', 'French']} />
            <FilterSelect label="Country" name="country" value={filters.country} onChange={handleFilterChange} options={['Bangladesh', 'United Arab Emirates', 'Saudi Arabia', 'USA']} />
            <FilterInput label="Another Country" name="anotherCountry" value={filters.anotherCountry} onChange={handleFilterChange} />
            <FilterSelect label="State" name="state" value={filters.state} onChange={handleFilterChange} options={['Dhaka', 'Chittagong', 'Dubai', 'Abu Dhabi']} />
            <FilterInput label="Another State" name="anotherState" value={filters.anotherState} onChange={handleFilterChange} />
            <FilterSelect label="City" name="city" value={filters.city} onChange={handleFilterChange} options={['Dhaka', 'Dubai', 'Riyadh']} />
            <FilterInput label="Another City" name="anotherCity" value={filters.anotherCity} onChange={handleFilterChange} />
            <FilterInput label="Zip Code" name="zipCode" value={filters.zipCode} onChange={handleFilterChange} />
            <div className="lg:col-span-2">
              <FilterInput label="Address" name="address" value={filters.address} onChange={handleFilterChange} />
            </div>
          </div>
        );
      case 'system':
        return (
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4 animate-in fade-in duration-300">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-slate-400 uppercase">Created Between</label>
              <div className="flex items-center gap-2">
                <input type="date" name="createdFrom" value={filters.createdFrom} onChange={handleFilterChange} className="w-full p-2 bg-slate-50 border border-slate-200 rounded text-xs outline-none focus:ring-2 focus:ring-blue-500" />
                <span className="text-slate-400 text-xs">to</span>
                <input type="date" name="createdTo" value={filters.createdTo} onChange={handleFilterChange} className="w-full p-2 bg-slate-50 border border-slate-200 rounded text-xs outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-slate-400 uppercase">Modified Between</label>
              <div className="flex items-center gap-2">
                <input type="date" name="modifiedFrom" value={filters.modifiedFrom} onChange={handleFilterChange} className="w-full p-2 bg-slate-50 border border-slate-200 rounded text-xs outline-none focus:ring-2 focus:ring-blue-500" />
                <span className="text-slate-400 text-xs">to</span>
                <input type="date" name="modifiedTo" value={filters.modifiedTo} onChange={handleFilterChange} className="w-full p-2 bg-slate-50 border border-slate-200 rounded text-xs outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>
            <FilterSelect label="Customer Status" name="status" value={filters.status} onChange={handleFilterChange} options={['All', 'Do not display deleted', 'Only deleted']} />
            <FilterSelect label="Contact Type" name="contactType" value={filters.contactType} onChange={handleFilterChange} options={['General', 'Business', 'VIP']} />
            <FilterSelect label="Payment Mode" name="paymentMode" value={filters.paymentMode} onChange={handleFilterChange} options={['Cash', 'Credit Card', 'Invoice']} />
            <FilterInput label="Company Account Code" name="companyAccountCode" value={filters.companyAccountCode} onChange={handleFilterChange} />
            <FilterSelect label="Customer Details Type" name="detailsType" value={filters.detailsType} onChange={handleFilterChange} options={['No customer details', 'Administration', 'Final Customer', 'Travel Agency']} />
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 cursor-pointer group">
                <input 
                  type="checkbox" 
                  name="onlyMyClients" 
                  checked={filters.onlyMyClients} 
                  onChange={handleFilterChange}
                  className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-xs font-bold text-slate-600 group-hover:text-blue-600 transition-colors">Only my clients</span>
              </label>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-page)] theme-container relative overflow-hidden">
      <div className="theme-ambient"><span /><span /><span /></div>
      <Header activeTab="customers" onBookingClick={onBookingClick} onSearchClick={onSearchClick} onCashboxClick={onCashboxClick} />
      
      <main className="container py-8 relative z-10">
        {/* Page header - Redesigned to match Dashboard theme */}
        <div className="mb-7 rounded-2xl overflow-hidden relative header-wave-container" style={{ background: 'var(--dash-header)' }}>
          <div className="px-8 py-10 relative z-10">
            <div className="flex items-center gap-2 mb-3">
              <div className="flex items-center bg-white/20 backdrop-blur-md py-1 px-3 gap-1.5 rounded-full border border-white/30">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></div>
                <span className="text-white/90 text-[10px] font-bold uppercase tracking-wider">
                  CRM Module
                </span>
              </div>
            </div>
            <h1 className="text-3xl font-black text-white">Customer Profiles</h1>
            <p className="text-white/70 text-sm mt-1 max-w-lg">
              Manage and view your directory of {customers.length} registered customers and their booking history.
            </p>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-end gap-4 mb-6">
          
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 size-4" />
              <input 
                type="text" 
                placeholder="Search name or ID..." 
                value={basicSearch}
                onChange={(e) => setBasicSearch(e.target.value)}
                className="pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none w-64 shadow-sm transition-all"
              />
            </div>
            <button 
              onClick={() => setIsFilterOpen(!isFilterOpen)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all border ${isFilterOpen ? 'bg-slate-800 text-white border-slate-800 shadow-lg' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
            >
              <Filter size={18} />
              <span>{isFilterOpen ? 'Hide Filters' : 'Advanced Search'}</span>
            </button>
            <button 
              onClick={() => {
                // if (!hasPermission(user, PERMISSIONS.MANAGE_CUSTOMERS)) {
                //   alert('You do not have permission to add customers.');
                //   return;
                // }
                setIsAddModalOpen(true);
              }}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold shadow-md shadow-blue-100 transition-all active:scale-95"
            >
              <UserPlus size={18} />
              <span>Add Customer</span>
            </button>
          </div>
        </div>

        <AddCustomerModal 
          isOpen={isAddModalOpen} 
          onClose={() => {
            setIsAddModalOpen(false);
            setEditingCustomer(null);
          }} 
          initialData={editingCustomer}
          onSave={async (formData) => {
            try {
              const fullName = `${formData.firstName} ${formData.lastName}`.toUpperCase().trim();
              
              if (editingCustomer) {
                // Update existing
                const dbPacket = {
                  ...editingCustomer,
                  ...formData,
                  name: fullName,
                  email: formData.email ? formData.email.toLowerCase() : '',
                  updatedAt: new Date().toISOString()
                };

                const updated = await updateCustomer(editingCustomer.id, dbPacket);
                
                setCustomers(prev => prev.map(c => c.id === editingCustomer.id ? {
                  ...updated,
                  display_name: updated.name,
                  display_phone: updated.mobilePhone || 'N/A',
                  display_email: updated.email || 'N/A',
                  display_dob: updated.dob || 'N/A',
                  display_activated: updated.activated,
                  display_status: updated.status
                } : c));
              } else {
                // Create new
                const customerId = Math.floor(10000000 + Math.random() * 90000000).toString();
                
                const dbPacket = {
                  id: customerId,
                  type: 'Customer',
                  title: formData.title || '',
                  firstName: formData.firstName || '',
                  lastName: formData.lastName || '',
                  name: fullName,
                  login: formData.login || '',
                  email: formData.email ? formData.email.toLowerCase() : '',
                  dob: formData.dob || '',
                  idType: formData.idType || '',
                  mobilePhone: formData.mobilePhone || '',
                  phone: formData.mobilePhone || '', 
                  nationality: formData.nationality || '',
                  activated: true,
                  status: 'NEW',
                  createdAt: new Date().toISOString()
                };

                const saved = await createCustomer(dbPacket);
                
                const tableRow = {
                  ...saved,
                  display_name: saved.name,
                  display_phone: saved.mobilePhone || 'N/A',
                  display_email: saved.email || 'N/A',
                  display_dob: saved.dob || 'N/A',
                  display_activated: saved.activated,
                  display_status: saved.status
                };
                
                setCustomers(prev => [tableRow, ...prev]);
              }
            } catch (error) {
              console.error('Save Error:', error);
              alert('Critical: Failed to sync customer to database.');
            }
          }} 
        />

        <BookingHistoryModal 
            isOpen={historyContext.isOpen}
            onClose={() => setHistoryContext({ ...historyContext, isOpen: false })}
            customerId={historyContext.id}
            customerName={historyContext.name}
            onViewPNR={onViewPNR}
        />

        <BlacklistModal 
            isOpen={blacklistData.isOpen}
            onClose={() => setBlacklistData({ ...blacklistData, isOpen: false })}
            customer={blacklistData.customer}
            mode={blacklistData.mode}
            onSave={(data) => {
              // Update local state to reflect blacklist status
              const isWhitelisting = blacklistData.mode === 'whitelist';
              setCustomers(prev => prev.map(c => 
                c.id === blacklistData.customer.id 
                  ? { ...c, isBlacklisted: !isWhitelisting, blacklistReason: isWhitelisting ? null : data.title } 
                  : c
              ));
              setBlacklistData({ isOpen: false, customer: null, mode: 'blacklist' });
            }}
        />

        {isFilterOpen && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl mb-8 animate-in slide-in-from-top-4 duration-300 overflow-hidden">
            <div className="flex border-b border-slate-100 bg-slate-50/50">
              <FilterTab 
                active={activeFilterTab === 'identity'} 
                onClick={() => setActiveFilterTab('identity')}
                label="Identity"
                icon={<Database size={14} />}
                color="blue"
              />
              <FilterTab 
                active={activeFilterTab === 'contact'} 
                onClick={() => setActiveFilterTab('contact')}
                label="Contact & Location"
                icon={<Mail size={14} />}
                color="emerald"
              />
              <FilterTab 
                active={activeFilterTab === 'system'} 
                onClick={() => setActiveFilterTab('system')}
                label="System & Account"
                icon={<List size={14} />}
                color="amber"
              />
            </div>

            <div className="p-6">
              {renderFilterContent()}
              
              <div className="flex justify-end mt-8 gap-4 pt-6 border-t border-slate-100">
                <button 
                  onClick={() => setFilters(initialFilters)} 
                  className="text-xs font-bold text-slate-400 hover:text-slate-800 transition-colors px-4 py-2"
                >
                  Reset All Filters
                </button>
                <button 
                   onClick={() => setIsFilterOpen(false)}
                   className="bg-blue-600 text-white px-8 py-2 rounded-lg text-xs shadow-lg shadow-blue-100 hover:bg-blue-700 transition-all active:scale-95 font-bold">
                  Apply Filters
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-100">
                  <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Customer</th>
                  <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Contact</th>
                  <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider text-center flex items-center justify-center gap-1">
                    DOB <Calendar size={12} className="text-slate-300" />
                  </th>
                  <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider text-center">Nationality</th>
                  <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider text-center">FFP Status</th>
                  <th className="p-4 text-xs font-bold text-slate-400 uppercase tracking-wider text-right px-8">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="p-12 text-center text-slate-400 italic">
                       Fetching data from PNR database...
                    </td>
                  </tr>
                ) : filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-12 text-center text-slate-400 italic font-medium">
                       <Database className="size-8 mx-auto mb-2 opacity-20 text-slate-900" />
                       No records matching "type: Customer" were found.
                    </td>
                  </tr>
                ) : filteredCustomers.map((cust, idx) => (
                  <tr key={cust.id || idx} className="hover:bg-blue-50/80 transition-all group border-l-2 border-transparent hover:border-blue-500">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className={`size-10 rounded-xl flex items-center justify-center text-xs font-bold shadow-sm ring-2 ring-white ${idx % 2 === 0 ? 'bg-indigo-50 text-indigo-600' : 'bg-pink-50 text-pink-600'}`}>
                          {cust.display_name?.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2)}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="font-bold text-slate-800 text-sm leading-tight">{cust.display_name}</p>
                            {cust.isBlacklisted && (
                              <div className="group relative">
                                <ShieldAlert size={14} className="text-red-500 fill-red-50" />
                                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-slate-900 text-white text-[10px] font-bold rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
                                  Blacklisted
                                  <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900"></div>
                                </div>
                              </div>
                            )}
                          </div>
                          <button 
                            onClick={() => setHistoryContext({ isOpen: true, id: cust.id, name: cust.display_name })}
                            className="text-[10px] text-slate-400 hover:text-blue-600 font-mono font-bold tracking-tight mt-0.5 transition-colors cursor-pointer hover:underline"
                          >
                            #{cust.id || cust.pnr}
                          </button>
                        </div>
                      </div>
                    </td>

                    <td className="p-4">
                      <div className="text-xs text-slate-600 space-y-1 font-medium">
                        <div className="flex items-center gap-2"><Mail size={12} className="text-blue-500 shrink-0" />{cust.display_email}</div>
                        <div className="flex items-center gap-2 text-slate-400"><Phone size={12} className="shrink-0" />{cust.display_phone}</div>
                      </div>
                    </td>
                    <td className="p-4 text-center">
                      <div className="text-xs font-bold text-slate-700">
                        {cust.display_dob}
                      </div>
                    </td>
                    <td className="p-4 text-center">
                      <div className="text-xs font-medium text-slate-600">
                        {cust.display_nationality}
                      </div>
                    </td>
                    <td className="p-4 text-center">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black border transition-all ${
                        cust.display_status === 'VIP' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                        cust.display_status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                        'bg-slate-100 text-slate-400 border-slate-200'
                      }`}>
                        {cust.display_status?.toUpperCase()}
                      </span>
                    </td>
                    <td className="p-4 text-right relative pr-8">
                        <div className="flex items-center justify-end gap-1">
                            <button 
                              onClick={() => handleEditClick(cust)}
                              className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            >
                              <Pencil size={16} />
                            </button>
                            <button 
                              onClick={() => handleDeleteCustomer(cust.id)} 
                              className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 size={16} />
                            </button>
                            <button 
                              onClick={() => setOpenMenuId(openMenuId === cust.id ? null : cust.id)} 
                              className={`p-2 rounded-lg transition-all ${openMenuId === cust.id ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-100'}`}
                            >
                                <MoreHorizontal size={18} />
                            </button>
                        </div>
                        {openMenuId === cust.id && (
                          <div className="absolute right-8 mt-2 w-48 bg-white rounded-xl shadow-2xl border border-slate-100 z-50 py-2 animate-in fade-in zoom-in-95 duration-200">
                             <div className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50 mb-1">Quick Actions</div>
                             <MenuItem 
                               icon={<PlusCircle size={14} />} 
                               label="New Booking" 
                               color="text-blue-600" 
                               onClick={() => onNewBooking(cust)}
                               helpGuideId="srs-sal-81-booking-confirmation---pnr-generation"
                             />
                             <MenuItem 
                               icon={<Ticket size={14} />} 
                               label="View PNRs" 
                               onClick={() => setHistoryContext({ isOpen: true, id: cust.id, name: cust.display_name })}
                               helpGuideId="srs-sal-31-customer-selection---search-existing-customer"
                             />
                             <MenuItem 
                                icon={<Ticket size={14} />}
                                 label="Blacklist"
                                 onClick={() => setBlacklistData({ isOpen: true, customer:cust, mode: 'blacklist' })}
                                 helpGuideId="srs-sal-141-crm---communication-event-log"
                              />
                              <MenuItem 
                                icon={<Ticket size={14} />} 
                                label="Whitelist" 
                                onClick={() => setBlacklistData({ isOpen: true, customer:cust, mode: 'whitelist' })}
                                helpGuideId="srs-sal-141-crm---communication-event-log"
                              />
                             <MenuItem icon={<Users size={14} />} label="CRM" helpGuideId="srs-sal-141-crm---communication-event-log" />
                             <MenuItem icon={<GitMerge size={14} />} label="Merge Profile" helpGuideId="srs-sal-31-customer-selection---search-existing-customer" />
                             {/* <MenuItem icon={<Database size={14} />} label="Logs" /> */}
                          </div>
                        )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}

// Helper Components
function FilterTab({ active, onClick, label, icon, color }) {
  const colors = {
    blue: active ? 'text-blue-600 border-blue-600 bg-blue-50/50' : 'text-slate-400 hover:text-slate-600',
    emerald: active ? 'text-emerald-600 border-emerald-600 bg-emerald-50/50' : 'text-slate-400 hover:text-slate-600',
    amber: active ? 'text-amber-600 border-amber-600 bg-amber-50/50' : 'text-slate-400 hover:text-slate-600',
  };

  return (
    <button 
      onClick={onClick}
      className={`flex-1 flex items-center justify-center gap-2 py-3 text-xs font-bold border-b-2 transition-all ${colors[color]}`}
    >
      {icon}
      {label}
    </button>
  );
}

function FilterInput({ label, name, value, onChange, type = "text" }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[11px] font-bold text-slate-400 uppercase tracking-tight">{label}</label>
      <input 
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={label}
        className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all shadow-sm"
      />
    </div>
  );
}

function FilterSelect({ label, name, value, onChange, options }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[11px] font-bold text-slate-400 uppercase tracking-tight">{label}</label>
      <select 
        name={name}
        value={value}
        onChange={onChange}
        className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all shadow-sm"
      >
        <option value="">Select...</option>
        {options.map(opt => (
          <option key={opt} value={typeof opt === 'string' ? opt : opt.value}>
            {typeof opt === 'string' ? opt : opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function MenuItem({ icon, label, onClick, color = "text-slate-700", helpGuideId }) {
  return (
    <div className="w-full flex items-center group hover:bg-slate-50 transition-colors">
      <button 
        onClick={onClick}
        className={`flex-1 flex items-center gap-3 px-4 py-2.5 text-xs font-bold ${color}`}
      >
        {icon}
        {label}
      </button>
      {helpGuideId && (
        <button 
          onClick={(e) => {
            e.stopPropagation();
            window.open(`/#/support?guide=${helpGuideId}`, '_blank');
          }}
          className="px-3 py-2.5 text-slate-300 hover:text-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity"
          title={`View documentation for ${label}`}
        >
          <Info size={14} />
        </button>
      )}
    </div>
  );
}
