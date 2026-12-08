import React, { useState } from 'react';
import Header from './components/Header';
import { FileText, Download, Eye, ArrowLeft, Search, BookOpen, Shield, Plane, Wallet, Users } from 'lucide-react';

const Documentation = ({ onBookingClick, onSearchClick, onCashboxClick }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedDoc, setSelectedDoc] = useState(null);

    const modules = [
        {
            id: 'inventory',
            title: 'Inventory Module',
            description: 'Flight schedule management, seat capacity control, and availability configurations.',
            icon: Plane,
            color: 'from-blue-500 to-blue-600',
            srsFile: '#',
            version: 'v2.1.0',
            lastUpdated: 'May 2026'
        },
        {
            id: 'pricing',
            title: 'Pricing Module',
            description: 'Fare rules, tax configurations, currency management, and promotional pricing structures.',
            icon: Wallet,
            color: 'from-emerald-500 to-emerald-600',
            srsFile: '#',
            version: 'v1.9.5',
            lastUpdated: 'April 2026'
        },
        {
            id: 'sales',
            title: 'Sales Module',
            description: 'Core sales and booking management specifications, including PNR creation, ticketing, and reissue workflows.',
            icon: FileText,
            color: 'from-indigo-500 to-indigo-600',
            srsFile: '/srs-sal.pdf',
            version: 'v2.4.0',
            lastUpdated: 'May 2026'
        },
        {
            id: 'admin',
            title: 'Administration',
            description: 'System-wide configuration, RBAC settings, and global parameters for the PSS ecosystem.',
            icon: Shield,
            color: 'from-rose-500 to-rose-600',
            srsFile: '#',
            version: 'v3.1.5',
            lastUpdated: 'May 2026'
        },
        {
            id: 'reports',
            title: 'Reports & Analytics',
            description: 'Specifications for sales reporting, revenue accounting, and system performance metrics.',
            icon: BookOpen,
            color: 'from-amber-500 to-amber-600',
            srsFile: '#',
            version: 'v1.5.0',
            lastUpdated: 'May 2026'
        }
    ];

    const filteredModules = modules.filter(m => 
        m.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
        m.description.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const handleView = (doc) => {
        if (doc.srsFile === '#') {
            alert('This document is currently being updated and will be available soon.');
            return;
        }
        setSelectedDoc(doc);
    };

    return (
        <div className="min-h-screen bg-[var(--bg-page)] theme-container">
            <div className="theme-ambient"><span /><span /><span /></div>
            <Header 
                onSearchClick={onSearchClick} 
                onBookingClick={onBookingClick} 
                onCashboxClick={onCashboxClick} 
                activeTab="documentation" 
            />

            <main className="container mt-6 relative z-10 pb-10 max-w-6xl mx-auto px-4">
                {/* Page Header */}
                <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2 mb-2">
                            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-500">
                                <BookOpen size={18} />
                            </div>
                            <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">Knowledge Base</span>
                        </div>
                        <h1 className="text-3xl font-black text-[var(--text-main)]">System Documentation</h1>
                        <p className="text-[var(--text-secondary)] text-sm mt-1 max-w-xl">
                            Access Software Requirements Specifications (SRS) and technical guides for all USBA PSS modules.
                        </p>
                    </div>

                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={16} />
                        <input 
                            type="text" 
                            placeholder="Search documents..." 
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="pl-10 pr-4 py-2 bg-white/80 backdrop-blur border border-[var(--border)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 w-full md:w-64 transition-all"
                        />
                    </div>
                </div>

                {selectedDoc ? (
                    /* PDF Viewer Mode */
                    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="bg-white rounded-2xl shadow-xl border border-[var(--border)] overflow-hidden">
                            <div className="px-6 py-4 border-b border-[var(--border)] flex items-center justify-between bg-slate-50">
                                <div className="flex items-center gap-4">
                                    <button 
                                        onClick={() => setSelectedDoc(null)}
                                        className="p-2 hover:bg-slate-200 rounded-lg text-slate-600 transition-colors"
                                    >
                                        <ArrowLeft size={20} />
                                    </button>
                                    <div>
                                        <h2 className="text-sm font-bold text-slate-800 leading-none">{selectedDoc.title} SRS</h2>
                                        <p className="text-[10px] text-slate-500 mt-1 uppercase tracking-wider font-bold">Version {selectedDoc.version} • {selectedDoc.lastUpdated}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <a 
                                        href={selectedDoc.srsFile} 
                                        download 
                                        className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200"
                                    >
                                        <Download size={14} /> Download PDF
                                    </a>
                                </div>
                            </div>
                            <div className="aspect-[16/9] md:aspect-[16/10] bg-slate-800">
                                <iframe 
                                    src={`${selectedDoc.srsFile}#toolbar=0`} 
                                    className="w-full h-full border-none"
                                    title={`${selectedDoc.title} Viewer`}
                                />
                            </div>
                        </div>
                    </div>
                ) : (
                    /* Grid Mode */
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {filteredModules.map((module) => {
                            const Icon = module.icon;
                            return (
                                <div 
                                    key={module.id} 
                                    className="group relative bg-white/70 backdrop-blur-sm rounded-2xl border border-[var(--border)] p-6 hover:border-indigo-500/50 hover:shadow-2xl hover:shadow-indigo-500/5 transition-all duration-300"
                                >
                                    <div className="flex items-start justify-between mb-4">
                                        <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${module.color} flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                                            <Icon size={24} />
                                        </div>
                                        <div className="text-right">
                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Version</span>
                                            <span className="text-xs font-black text-slate-800">{module.version}</span>
                                        </div>
                                    </div>
                                    
                                    <h3 className="text-lg font-black text-[var(--text-main)] mb-2">{module.title}</h3>
                                    <p className="text-[var(--text-secondary)] text-sm mb-6 leading-relaxed">
                                        {module.description}
                                    </p>

                                    <div className="flex items-center gap-3 pt-6 border-t border-[var(--border)]">
                                        <button 
                                            onClick={() => handleView(module)}
                                            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition-all shadow-lg"
                                        >
                                            <Eye size={14} /> View Document
                                        </button>
                                        <a 
                                            href={module.srsFile === '#' ? undefined : module.srsFile}
                                            download
                                            onClick={module.srsFile === '#' ? (e) => { e.preventDefault(); handleView(module); } : undefined}
                                            className="w-11 h-11 flex items-center justify-center rounded-xl border border-[var(--border)] text-[var(--text-main)] hover:bg-white hover:border-indigo-500 hover:text-indigo-600 transition-all shadow-sm"
                                            title="Download PDF"
                                        >
                                            <Download size={18} />
                                        </a>
                                    </div>

                                    <div className="mt-4 flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                        <span>Last Updated: {module.lastUpdated}</span>
                                        <span className="flex items-center gap-1">
                                            <FileText size={10} /> PDF (2.4 MB)
                                        </span>
                                    </div>
                                </div>
                            );
                        })}

                        {filteredModules.length === 0 && (
                            <div className="col-span-full py-20 text-center">
                                <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
                                    <Search size={32} />
                                </div>
                                <h3 className="text-lg font-bold text-slate-800">No documents found</h3>
                                <p className="text-slate-500 text-sm mt-1">Try adjusting your search terms.</p>
                            </div>
                        )}
                    </div>
                )}

                {/* Footer Info */}
                <div className="mt-12 p-6 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-start gap-4">
                    <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-indigo-500 shadow-sm flex-shrink-0">
                        <Shield size={20} />
                    </div>
                    <div>
                        <h4 className="text-sm font-bold text-indigo-900 mb-1">Confidentiality Notice</h4>
                        <p className="text-xs text-indigo-700/80 leading-relaxed">
                            These documents contain proprietary information of US-Bangla Airlines. Unauthorized distribution, copying, or disclosure of these documents is strictly prohibited. For internal use only.
                        </p>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default Documentation;
