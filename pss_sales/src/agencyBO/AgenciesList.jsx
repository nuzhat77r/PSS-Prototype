import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { 
    Search, 
    Filter, 
    Plus, 
    MoreVertical, 
    Edit, 
    Eye, 
    Ban, 
    CheckCircle2, 
    ArrowUpDown,
    Building2,
    Briefcase,
    ShieldCheck,
    Download,
    Trash2,
    Settings,
    AlertTriangle
} from 'lucide-react';

const AgenciesList = ({ onBookingClick, onSearchClick, onCashboxClick }) => {
    const navigate = useNavigate();
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedType, setSelectedType] = useState('All');
    const [selectedStatus, setSelectedStatus] = useState('All');

    const [agencies, setAgencies] = useState([]);

    React.useEffect(() => {
        const initialMockData = [
            { 
                id: 'AGT-7842', 
                name: 'SkyLink Airlines', 
                code: 'SKYLINK01', 
                type: 'Retail', 
                balance: '৳ 850,000', 
                status: 'Active', 
                region: 'Dhaka', 
                city: 'Banani', 
                createdDate: '2024-03-01',
                email: 'alex.johnson@skylink.com',
                phone: '+880 1711-223344',
                address: 'House 12, Road 8, Block C, Banani, Dhaka 1213',
                owner: 'Alex Johnson',
                airport: 'DAC - Dhaka',
                defaultLeg: 'International',
                currency: 'USD - US Dollar',
                authorizedCurrencies: ['USD', 'BDT'],
                paymentMode: 'On account',
                billingChannel: 'API'
            },
            { 
                id: 'AGN-001', 
                name: 'Global Travels Ltd', 
                code: 'GTBD01', 
                type: 'Retail', 
                balance: '৳ 450,000', 
                status: 'Active', 
                region: 'Dhaka', 
                city: 'Gulshan', 
                createdDate: '2023-10-15',
                email: 'info@globaltravels.com',
                phone: '+880 1711-223344',
                mobilePhone: '1711223344',
                address: 'Plot 12, Road 4, Block B, Niketan, Gulshan 1',
                owner: 'Rahat Chowdhury',
                airport: 'DAC - Dhaka',
                defaultLeg: 'International',
                currency: 'BDT - Bangladeshi Taka',
                authorizedCurrencies: ['USD', 'EUR', 'BDT'],
                iataNumber: '7654321',
                registrationNumber: 'REG-9988-X',
                fiscal1: 'FIS-101',
                fiscal2: 'FIS-102',
                accountingCode: 'ACC-GBL-01',
                paymentMode: 'On account',
                billingChannel: 'GDS',
                insuranceCompany: 'Reliance Insurance',
                insuranceAmount: '500000',
                publicClassStart: "0",
                publicClassEnd: "90",
                itClassLevel: 'IT-PREM-1'
            },
            { 
                id: 'AGN-002', 
                name: 'Sky High Agency', 
                code: 'SHBD02', 
                type: 'Corporate', 
                balance: '৳ 1,200,000', 
                status: 'Active', 
                region: 'Chittagong', 
                city: 'Agrabad', 
                createdDate: '2023-11-20',
                email: 'skyhigh@agency.com',
                phone: '+880 1811-998877',
                address: 'CDA Avenue, Agrabad C/A',
                owner: 'Sultana Ahmed',
                airport: 'CGP - Chittagong',
                defaultLeg: 'International',
                currency: 'USD - US Dollar',
                authorizedCurrencies: ['USD', 'BDT']
            },
            { 
                id: 'AGN-003', 
                name: 'Dream Fly BD', 
                code: 'DFBD03', 
                type: 'GSA', 
                balance: '৳ 25,000', 
                status: 'Suspended', 
                region: 'Sylhet', 
                city: 'Zindabazar', 
                createdDate: '2023-12-05',
                email: 'contact@dreamfly.bd',
                phone: '+880 1611-556677',
                address: 'Laldighi, Sylhet Sadar',
                owner: 'Kamal Hasan',
                airport: 'ZYL - Sylhet',
                defaultLeg: 'Domestic',
                currency: 'BDT - Bangladeshi Taka',
                authorizedCurrencies: ['BDT']
            },
            { 
                id: 'AGN-004', 
                name: 'Blue Sky Tours', 
                code: 'BSBD04', 
                type: 'Retail', 
                balance: '৳ 15,200', 
                status: 'Inactive', 
                region: 'Dhaka', 
                city: 'Uttara', 
                createdDate: '2024-01-10',
                email: 'hello@blueskytours.com',
                phone: '+880 1511-334422',
                address: 'Sector 7, Uttara',
                owner: 'Arifur Rahman',
                airport: 'DAC - Dhaka',
                defaultLeg: 'International',
                currency: 'BDT - Bangladeshi Taka',
                authorizedCurrencies: ['BDT', 'USD'],
                paymentMode: 'Cash down',
                billingChannel: 'Direct Web',
                publicClassStart: "10",
                publicClassEnd: "90"
            },
            { 
                id: 'AGN-005', 
                name: 'JetSetters BD', 
                code: 'JSBD05', 
                type: 'Retail', 
                balance: '৳ 890,000', 
                status: 'Active', 
                region: 'Dhaka', 
                city: 'Banani', 
                createdDate: '2024-02-15',
                email: 'bookings@jetsetters.com',
                phone: '+880 1311-445566',
                address: 'Banani Road 11, H-45',
                owner: 'Tanvir Hossain',
                airport: 'DAC - Dhaka',
                defaultLeg: 'International',
                currency: 'USD - US Dollar',
                authorizedCurrencies: ['USD', 'EUR', 'BDT'],
                paymentMode: 'On account',
                billingChannel: 'API',
                publicClassStart: "5",
                publicClassEnd: "95"
            },
            { 
                id: 'AGN-006', 
                name: 'Travel Port Ltd', 
                code: 'TPBD06', 
                type: 'Wholesale', 
                balance: '৳ 2,500,000', 
                status: 'Active', 
                region: 'Dhaka', 
                city: 'Motijheel', 
                createdDate: '2023-08-01',
                email: 'ops@travelport.bd',
                phone: '+880 1911-778899',
                address: 'City Center, Motijheel C/A',
                owner: 'M.A. Rashid',
                airport: 'DAC - Dhaka',
                defaultLeg: 'Mixed',
                currency: 'BDT - Bangladeshi Taka',
                authorizedCurrencies: ['BDT', 'USD', 'GBP', 'SAR'],
                paymentMode: 'On account',
                billingChannel: 'GDS',
                publicClassStart: "0",
                publicClassEnd: "100"
            }
        ];

        const localAgencies = JSON.parse(localStorage.getItem('pss_agencies') || '[]');
        // Combine initial mock data with local storage data
        // Filter out any duplicates if necessary, or just put local ones first
        const combined = [...localAgencies, ...initialMockData.filter(m => !localAgencies.find(l => l.id === m.id))];
        setAgencies(combined);
    }, []);

    const handleEdit = (agency) => {
        navigate('/agencies/create', { state: { editData: agency } });
    };

    const handleConfigure = (agency) => {
        navigate('/agencies/create', { state: { editData: agency, configMode: true } });
    };

    const handleDelete = (id) => {
        if (window.confirm('Are you sure you want to delete this agency?')) {
            setAgencies(prev => prev.filter(a => a.id !== id));
        }
    };

    const getStatusStyle = (status) => {
        switch (status) {
            case 'Active': return 'bg-emerald-50 text-emerald-700 border-emerald-100';
            case 'Suspended': return 'bg-amber-50 text-amber-700 border-amber-100';
            case 'Inactive': return 'bg-gray-50 text-gray-700 border-gray-100';
            case 'KYC Pending': return 'bg-rose-50 text-rose-700 border-rose-100';
            case 'Under Review': return 'bg-rose-50 text-rose-700 border-rose-100';
            default: return 'bg-gray-50 text-gray-700 border-gray-100';
        }
    };

    const getTypeIcon = (type) => {
        const isGsa = type === 'GSA' || type === 'gsa';
        if (isGsa) return <ShieldCheck size={12} className="text-emerald-500" />;
        return <Building2 size={12} className="text-blue-500" />;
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

            <main className="container mt-8 pb-12">
                {/* Page Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Agencies List</h1>
                        <p className="text-secondary text-sm mt-1 flex items-center gap-2">
                           Manage all registered partner agencies and their accounts
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <button 
                            onClick={() => navigate('/agencies/all-document-management')}
                            className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50 transition-all shadow-sm"
                        >
                            <ShieldCheck size={16} /> Global Docs
                        </button>
                        <button className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 transition-all shadow-sm">
                            <Download size={16} className="text-gray-400" /> Export
                        </button>
                        <button 
                            onClick={() => navigate('/agencies/create')}
                            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 active:scale-95"
                        >
                            <Plus size={18} /> Create Agency
                        </button>
                    </div>
                </div>

                {/* Filters Section */}
                <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 mb-6 flex flex-wrap items-center gap-4">
                    <div className="flex-1 min-w-[300px] relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                        <input 
                            type="text" 
                            placeholder="Search by Agency Name or Code..." 
                            className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-blue-500 text-sm transition-all"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    
                    <div className="flex items-center gap-3">
                        <select 
                            className="bg-gray-50 border-none rounded-xl px-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-blue-500 outline-none"
                            value={selectedType}
                            onChange={(e) => setSelectedType(e.target.value)}
                        >
                            <option value="All">All Types</option>
                            <option value="Agency">Agency</option>
                            <option value="GSA">GSA</option>
                        </select>

                        <select 
                            className="bg-gray-50 border-none rounded-xl px-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-blue-500 outline-none"
                            value={selectedStatus}
                            onChange={(e) => setSelectedStatus(e.target.value)}
                        >
                            <option value="All">All Status</option>
                            <option value="Active">Active Only</option>
                            <option value="Suspended">Suspended Only</option>
                            <option value="Inactive">Inactive Only</option>
                        </select>

                        <button className="p-2.5 bg-gray-50 text-gray-500 hover:bg-gray-100 rounded-xl transition-colors">
                            <Filter size={20} />
                        </button>
                    </div>
                </div>

                {/* Table Section */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-gray-50/50 text-[9px] uppercase tracking-widest font-bold text-gray-500 border-b border-gray-100">
                                <tr>
                                    <th className="px-3 py-2.5">
                                        <div className="flex items-center gap-2 cursor-pointer hover:text-gray-900 transition-colors">
                                            Agency Info <ArrowUpDown size={10} />
                                        </div>
                                    </th>
                                    <th className="px-3 py-2.5">Type</th>
                                    <th className="px-3 py-2.5">Region/City</th>
                                    <th className="px-3 py-2.5">
                                        <div className="flex items-center gap-2 cursor-pointer hover:text-gray-900 transition-colors">
                                            Balance <ArrowUpDown size={10} />
                                        </div>
                                    </th>
                                    <th className="px-3 py-2.5">Status</th>
                                    <th className="px-3 py-2.5">Joined</th>
                                    <th className="px-3 py-2.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {agencies.map((agency) => (
                                <tr key={agency.id} className="hover:bg-gray-50/50 transition-colors group">
                                        <td className="px-3 py-1.5">
                                            <div className="flex items-center gap-2">
                                                <div className="w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center text-[10px] text-gray-500 font-bold group-hover:bg-blue-600 group-hover:text-white transition-all shrink-0">
                                                    {agency.name.charAt(0)}
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="text-[13px] font-bold text-gray-900 truncate">{agency.name}</div>
                                                    <div className="text-[9px] font-mono text-gray-400 tracking-wider uppercase font-bold">{agency.code}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-3 py-1.5">
                                            <div className="flex items-center gap-1.5">
                                                {getTypeIcon(agency.type)}
                                                <span className="text-[11px] font-semibold text-gray-700">{agency.type === 'GSA' ? 'GSA' : 'Agency'}</span>
                                            </div>
                                        </td>
                                        <td className="px-3 py-1.5">
                                            <div className="text-[11px] font-semibold text-gray-700">{agency.city}</div>
                                            <div className="text-[9px] text-gray-400 font-medium">{agency.region}</div>
                                        </td>
                                        <td className="px-3 py-1.5">
                                            <div className="text-[12px] font-black text-gray-900">{agency.balance}</div>
                                        </td>
                                        <td className="px-3 py-1.5">
                                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold border ${getStatusStyle(agency.status)} uppercase tracking-wider`}>
                                                {agency.status === 'Active' && <CheckCircle2 size={10} className="mr-1" />}
                                                {agency.status === 'Suspended' && <Ban size={10} className="mr-1" />}
                                                {agency.status === 'KYC Pending' && <AlertTriangle size={10} className="mr-1" />}
                                                {agency.status === 'Under Review' && <AlertTriangle size={10} className="mr-1 animate-pulse" />}
                                                {agency.status}
                                            </span>
                                        </td>
                                        <td className="px-3 py-1.5">
                                            <div className="text-[11px] text-gray-500 font-medium">{agency.createdDate}</div>
                                        </td>
                                        <td className="px-3 py-1.5 text-right">
                                            <div className="flex items-center justify-end gap-1">
                                                <button 
                                                    onClick={() => navigate(`/agencies/document-management/${agency.id}`)}
                                                    className="p-1.5 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all" 
                                                    title="Documents"
                                                >
                                                    <ShieldCheck size={15} />
                                                </button>
                                                <button 
                                                    onClick={() => handleEdit(agency)}
                                                    className="p-1.5 text-gray-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-all" 
                                                    title="Edit"
                                                >
                                                    <Edit size={15} />
                                                </button>
                                                <button 
                                                    onClick={() => handleConfigure(agency)}
                                                    className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all" 
                                                    title="Configure"
                                                >
                                                    <Settings size={15} />
                                                </button>
                                                <button 
                                                    onClick={() => handleDelete(agency.id)}
                                                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all" 
                                                    title="Delete"
                                                >
                                                    <Trash2 size={15} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Pagination (Visual Placeholder) */}
                <div className="mt-6 flex items-center justify-between">
                    <div className="text-xs text-secondary font-medium">
                        Showing 1 to 6 of 124 agencies
                    </div>
                    <div className="flex items-center gap-2">
                        <button className="px-4 py-2 border border-gray-200 rounded-lg text-xs font-bold text-gray-400 cursor-not-allowed">Previous</button>
                        <button className="px-4 py-2 border border-gray-200 rounded-lg text-xs font-bold text-gray-700 hover:bg-white hover:shadow-sm">Next</button>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default AgenciesList;
