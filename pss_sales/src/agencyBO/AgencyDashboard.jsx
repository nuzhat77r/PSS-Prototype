import React from 'react';
import Header from '../components/Header';
import { 
    Users, 
    Wallet, 
    Clock, 
    Building2, 
    PlusCircle, 
    Settings, 
    Download,
    ExternalLink
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTopUp } from '../contexts/TopUpContext';
import TopUpLogTable from './TopUpLogTable';

const AgencyDashboard = ({ onBookingClick, onSearchClick, onCashboxClick }) => {
    const navigate = useNavigate();
    const { topUpRequests: allRequests } = useTopUp();

    const stats = [
        { label: 'Total Agencies', value: '1,248', meta: '+12 this week', icon: Users, color: 'blue' },
        { label: 'Top-up Amount (MTD)', value: '৳ 5,842,000', meta: '+8.4% vs last month', icon: Wallet, color: 'green' },
        { label: 'Pending Requests', value: '14', meta: '3 urgent', icon: Clock, color: 'amber' },
        { label: 'Active Corporations', value: '56', meta: '4 onboarding', icon: Building2, color: 'indigo' },
    ];

    const recentRequests = allRequests.filter(req => req.status === 'Requested').slice(0, 5);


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
                <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold text-gray-900 tracking-tight">Agencies & Corporations</h1>
                        <p className="text-secondary text-sm mt-1">Monitor agency performance and manage top-up requests.</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <button className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-all shadow-sm">
                            <Download size={16} className="text-gray-400" /> Export Report
                        </button>
                    </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 mb-8">
                    {stats.map((item) => {
                        const Icon = item.icon;
                        const colorMap = {
                            blue: 'bg-blue-50 text-blue-600',
                            green: 'bg-green-50 text-green-600',
                            amber: 'bg-amber-50 text-amber-600',
                            indigo: 'bg-indigo-50 text-indigo-600',
                        };
                        return (
                            <div key={item.label} className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
                                <div className="flex items-center justify-between mb-4">
                                    <div className={`p-3 rounded-xl ${colorMap[item.color]}`}>
                                        <Icon size={22} />
                                    </div>
                                    <div className="text-xs font-semibold text-green-600 bg-green-50 px-2.5 py-1 rounded-full border border-green-100">
                                        {item.meta.includes('+') ? item.meta.split(' ')[0] : 'New'}
                                    </div>
                                </div>
                                <div>
                                    <div className="text-sm font-semibold text-gray-500">{item.label}</div>
                                    <div className="text-2xl font-bold text-gray-900 mt-1">{item.value}</div>
                                    <div className="text-xs text-gray-400 mt-2 flex items-center gap-1">
                                        <Clock size={12} /> {item.meta}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Quick Actions - Full Width Row */}
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-8 mt-2">
                    <h2 className="text-xs font-bold text-gray-400 mb-6 uppercase tracking-[0.2em] px-1">Management Quick Actions</h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <button 
                            onClick={() => navigate('/agencies/list')}
                            className="flex items-center justify-between p-5 rounded-2xl bg-blue-50/50 text-blue-800 hover:bg-blue-50 transition-all group border border-blue-100/50"
                        >
                            <div className="flex items-center gap-5">
                                <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-200 group-hover:scale-105 transition-transform">
                                    <Users size={24} />
                                </div>
                                <div className="text-left font-sans">
                                    <div className="text-base font-bold">Agencies List</div>
                                    <div className="text-xs text-blue-600/70 font-bold mt-0.5">Manage Active Network</div>
                                </div>
                            </div>
                            <ExternalLink size={16} className="opacity-40 group-hover:opacity-100 transition-opacity" />
                        </button>

                        <button 
                            onClick={() => navigate('/agencies/create')}
                            className="flex items-center justify-between p-5 rounded-2xl bg-emerald-50/50 text-emerald-800 hover:bg-emerald-50 transition-all group border border-emerald-100/50"
                        >
                            <div className="flex items-center gap-5">
                                <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-200 group-hover:scale-105 transition-transform">
                                    <PlusCircle size={24} />
                                </div>
                                <div className="text-left font-sans">
                                    <div className="text-base font-bold">Create Agency</div>
                                    <div className="text-xs text-emerald-600/70 font-bold mt-0.5">Register New Partner</div>
                                </div>
                            </div>
                            <ExternalLink size={16} className="opacity-40 group-hover:opacity-100 transition-opacity" />
                        </button>

                        <button 
                            onClick={() => navigate('/agencies/commission-config')}
                            className="flex items-center justify-between p-5 rounded-2xl bg-indigo-50/50 text-indigo-800 hover:bg-indigo-50 transition-all group border border-indigo-100/50"
                        >
                            <div className="flex items-center gap-5">
                                <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-200 group-hover:scale-105 transition-transform">
                                    <Settings size={24} />
                                </div>
                                <div className="text-left font-sans">
                                    <div className="text-base font-bold">Commission Config</div>
                                    <div className="text-xs text-indigo-600/70 font-bold mt-0.5">Global Rules Setup</div>
                                </div>
                            </div>
                            <ExternalLink size={16} className="opacity-40 group-hover:opacity-100 transition-opacity" />
                        </button>
                    </div>
                </div>

                <div className="w-full">
                    {/* Recent Requests Table - Full Width */}
                    <TopUpLogTable 
                        data={recentRequests} 
                        variant="dashboard" 
                        customTitle="Recent Top-up Requests" 
                        customSubtitle="Manage incoming deposit requests from agencies" 
                    />
                </div>
            </main>
        </div>
    );
};

export default AgencyDashboard;
