import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { 
    Search, 
    CheckCircle2, 
    XCircle, 
    Clock, 
    ShieldCheck, 
    Building2,
    FileText,
    AlertCircle,
    Minus,
    ExternalLink
} from 'lucide-react';

const AllAgenciesDocumentManagement = ({ onBookingClick, onSearchClick, onCashboxClick }) => {
    const navigate = useNavigate();
    const [searchQuery, setSearchQuery] = useState('');
    
    // Master list of document titles to serve as column headers
    const DOCUMENT_HEADERS = [
        'Trade License',
        'IATA Certificate',
        'Civil Aviation Certificate',
        'TIN Certificate',
        'BIN Certificate',
        'National ID',
        'Agent Agreement',
        'Agent Picture',
        'Passport Details',
        'DBID',
        'Office Space Agreement',
        'Additional References'
    ];

    // Mock Data for all agency documents
    const [documents, setDocuments] = useState([
        // Agency 1: SkyLink Airlines (Baseline - will be updated from localStorage)
        { id: 1, agencyName: 'SkyLink Airlines', agencyId: 'AGT-7842', docTitle: 'Trade License', status: 'Verified' },
        { id: 2, agencyName: 'SkyLink Airlines', agencyId: 'AGT-7842', docTitle: 'IATA Certificate', status: 'Verified' },
        { id: 3, agencyName: 'SkyLink Airlines', agencyId: 'AGT-7842', docTitle: 'Civil Aviation Certificate', status: 'Verified' },
        { id: 4, agencyName: 'SkyLink Airlines', agencyId: 'AGT-7842', docTitle: 'TIN Certificate', status: 'Verified' },
        { id: 5, agencyName: 'SkyLink Airlines', agencyId: 'AGT-7842', docTitle: 'BIN Certificate', status: 'Verified' },
        { id: 6, agencyName: 'SkyLink Airlines', agencyId: 'AGT-7842', docTitle: 'National ID', status: 'Verified' },
        { id: 7, agencyName: 'SkyLink Airlines', agencyId: 'AGT-7842', docTitle: 'Agent Agreement', status: 'Verified' },
        { id: 8, agencyName: 'SkyLink Airlines', agencyId: 'AGT-7842', docTitle: 'Agent Picture', status: 'Verified' },
        { id: 9, agencyName: 'SkyLink Airlines', agencyId: 'AGT-7842', docTitle: 'Passport Details', status: 'Verified' },
        { id: 10, agencyName: 'SkyLink Airlines', agencyId: 'AGT-7842', docTitle: 'DBID', status: 'Verified' },
        { id: 11, agencyName: 'SkyLink Airlines', agencyId: 'AGT-7842', docTitle: 'Office Space Agreement', status: 'Verified' },
        { id: 12, agencyName: 'SkyLink Airlines', agencyId: 'AGT-7842', docTitle: 'Additional References', status: 'Verified' },

        // Agency 2: Global Travels Ltd (Mixed)
        { id: 13, agencyName: 'Global Travels Ltd', agencyId: 'AGN-001', docTitle: 'Trade License', status: 'In Progress' },
        { id: 14, agencyName: 'Global Travels Ltd', agencyId: 'AGN-001', docTitle: 'IATA Certificate', status: 'In Progress' },
        { id: 15, agencyName: 'Global Travels Ltd', agencyId: 'AGN-001', docTitle: 'National ID', status: 'In Progress' },
        { id: 16, agencyName: 'Global Travels Ltd', agencyId: 'AGN-001', docTitle: 'TIN Certificate', status: 'In Progress' },
        { id: 17, agencyName: 'Global Travels Ltd', agencyId: 'AGN-001', docTitle: 'BIN Certificate', status: 'In Progress' },
        { id: 18, agencyName: 'Global Travels Ltd', agencyId: 'AGN-001', docTitle: 'Agent Agreement', status: 'In Progress' },
        { id: 19, agencyName: 'Global Travels Ltd', agencyId: 'AGN-001', docTitle: 'Agent Picture', status: 'In Progress' },
        { id: 20, agencyName: 'Global Travels Ltd', agencyId: 'AGN-001', docTitle: 'Passport Details', status: 'In Progress' },
        { id: 21, agencyName: 'Global Travels Ltd', agencyId: 'AGN-001', docTitle: 'DBID', status: 'In Progress' },
        { id: 22, agencyName: 'Global Travels Ltd', agencyId: 'AGN-001', docTitle: 'Office Space Agreement', status: 'In Progress' },

        // Agency 3: Sky High Agency (In-Progress)
        { id: 23, agencyName: 'Sky High Agency', agencyId: 'AGN-002', docTitle: 'Trade License', status: 'In Progress' },
        { id: 24, agencyName: 'Sky High Agency', agencyId: 'AGN-002', docTitle: 'National ID', status: 'In Progress' },
        { id: 25, agencyName: 'Sky High Agency', agencyId: 'AGN-002', docTitle: 'TIN Certificate', status: 'In Progress' },
        { id: 26, agencyName: 'Sky High Agency', agencyId: 'AGN-002', docTitle: 'BIN Certificate', status: 'In Progress' },
        { id: 27, agencyName: 'Sky High Agency', agencyId: 'AGN-002', docTitle: 'Agent Picture', status: 'In Progress' },
        { id: 28, agencyName: 'Sky High Agency', agencyId: 'AGN-002', docTitle: 'Office Space Agreement', status: 'In Progress' },
        { id: 29, agencyName: 'Sky High Agency', agencyId: 'AGN-002', docTitle: 'Agent Agreement', status: 'In Progress' },

        // Agency 4: Dream Fly BD
        { id: 30, agencyName: 'Dream Fly BD', agencyId: 'AGN-003', docTitle: 'Trade License', status: 'In Progress' },
        { id: 31, agencyName: 'Dream Fly BD', agencyId: 'AGN-003', docTitle: 'IATA Certificate', status: 'In Progress' },
        { id: 32, agencyName: 'Dream Fly BD', agencyId: 'AGN-003', docTitle: 'Civil Aviation Certificate', status: 'In Progress' },
        { id: 33, agencyName: 'Dream Fly BD', agencyId: 'AGN-003', docTitle: 'TIN Certificate', status: 'In Progress' },
        { id: 34, agencyName: 'Dream Fly BD', agencyId: 'AGN-003', docTitle: 'BIN Certificate', status: 'In Progress' },
        { id: 35, agencyName: 'Dream Fly BD', agencyId: 'AGN-003', docTitle: 'Passport Details', status: 'In Progress' },
        { id: 36, agencyName: 'Dream Fly BD', agencyId: 'AGN-003', docTitle: 'Agent Picture', status: 'In Progress' },

        // Agency 5: Travel Port Ltd
        { id: 37, agencyName: 'Travel Port Ltd', agencyId: 'AGN-006', docTitle: 'Trade License', status: 'In Progress' },
        { id: 38, agencyName: 'Travel Port Ltd', agencyId: 'AGN-006', docTitle: 'Civil Aviation Certificate', status: 'In Progress' },
        { id: 39, agencyName: 'Travel Port Ltd', agencyId: 'AGN-006', docTitle: 'TIN Certificate', status: 'In Progress' },
        { id: 40, agencyName: 'Travel Port Ltd', agencyId: 'AGN-006', docTitle: 'BIN Certificate', status: 'In Progress' },
        { id: 41, agencyName: 'Travel Port Ltd', agencyId: 'AGN-006', docTitle: 'Agent Agreement', status: 'In Progress' },
        { id: 42, agencyName: 'Travel Port Ltd', agencyId: 'AGN-006', docTitle: 'National ID', status: 'In Progress' },

        // Agency 6: Bengal Air Service
        { id: 43, agencyName: 'Bengal Air Service', agencyId: 'AGN-007', docTitle: 'Trade License', status: 'In Progress' },
        { id: 44, agencyName: 'Bengal Air Service', agencyId: 'AGN-007', docTitle: 'IATA Certificate', status: 'In Progress' },
        { id: 45, agencyName: 'Bengal Air Service', agencyId: 'AGN-007', docTitle: 'Civil Aviation Certificate', status: 'In Progress' },
        { id: 46, agencyName: 'Bengal Air Service', agencyId: 'AGN-007', docTitle: 'TIN Certificate', status: 'In Progress' },
        { id: 47, agencyName: 'Bengal Air Service', agencyId: 'AGN-007', docTitle: 'BIN Certificate', status: 'In Progress' },
        { id: 48, agencyName: 'Bengal Air Service', agencyId: 'AGN-007', docTitle: 'National ID', status: 'In Progress' },

        // Agency 7: Royal Bengal Travels
        { id: 49, agencyName: 'Royal Bengal Travels', agencyId: 'AGN-008', docTitle: 'Trade License', status: 'In Progress' },
        { id: 50, agencyName: 'Royal Bengal Travels', agencyId: 'AGN-008', docTitle: 'National ID', status: 'In Progress' },
        { id: 51, agencyName: 'Royal Bengal Travels', agencyId: 'AGN-008', docTitle: 'TIN Certificate', status: 'In Progress' },
        { id: 52, agencyName: 'Royal Bengal Travels', agencyId: 'AGN-008', docTitle: 'BIN Certificate', status: 'In Progress' },
        { id: 53, agencyName: 'Royal Bengal Travels', agencyId: 'AGN-008', docTitle: 'IATA Certificate', status: 'In Progress' },
        { id: 54, agencyName: 'Royal Bengal Travels', agencyId: 'AGN-008', docTitle: 'Agent Picture', status: 'In Progress' },
        { id: 55, agencyName: 'Royal Bengal Travels', agencyId: 'AGN-008', docTitle: 'Passport Details', status: 'In Progress' },

        // Agency 8: Meghna Travel Agency
        { id: 56, agencyName: 'Meghna Travel Agency', agencyId: 'AGN-009', docTitle: 'Trade License', status: 'In Progress' },
        { id: 57, agencyName: 'Meghna Travel Agency', agencyId: 'AGN-009', docTitle: 'IATA Certificate', status: 'In Progress' },
        { id: 58, agencyName: 'Meghna Travel Agency', agencyId: 'AGN-009', docTitle: 'BIN Certificate', status: 'In Progress' },
        { id: 59, agencyName: 'Meghna Travel Agency', agencyId: 'AGN-009', docTitle: 'National ID', status: 'In Progress' },
        { id: 60, agencyName: 'Meghna Travel Agency', agencyId: 'AGN-009', docTitle: 'Agent Agreement', status: 'In Progress' },
        { id: 61, agencyName: 'Meghna Travel Agency', agencyId: 'AGN-009', docTitle: 'Agent Picture', status: 'In Progress' },
        { id: 62, agencyName: 'Meghna Travel Agency', agencyId: 'AGN-009', docTitle: 'TIN Certificate', status: 'In Progress' },

        // Agency 9: Padma Wings
        { id: 63, agencyName: 'Padma Wings', agencyId: 'AGN-010', docTitle: 'Trade License', status: 'In Progress' },
        { id: 64, agencyName: 'Padma Wings', agencyId: 'AGN-010', docTitle: 'TIN Certificate', status: 'In Progress' },
        { id: 65, agencyName: 'Padma Wings', agencyId: 'AGN-010', docTitle: 'BIN Certificate', status: 'In Progress' },
        { id: 66, agencyName: 'Padma Wings', agencyId: 'AGN-010', docTitle: 'National ID', status: 'In Progress' },
        { id: 67, agencyName: 'Padma Wings', agencyId: 'AGN-010', docTitle: 'Agent Picture', status: 'In Progress' },
        { id: 68, agencyName: 'Padma Wings', agencyId: 'AGN-010', docTitle: 'Office Space Agreement', status: 'In Progress' },
        { id: 69, agencyName: 'Padma Wings', agencyId: 'AGN-010', docTitle: 'Agent Agreement', status: 'In Progress' },

        // Agency 10: Chittagong Travels
        { id: 70, agencyName: 'Chittagong Travels', agencyId: 'AGN-011', docTitle: 'Trade License', status: 'In Progress' },
        { id: 71, agencyName: 'Chittagong Travels', agencyId: 'AGN-011', docTitle: 'IATA Certificate', status: 'In Progress' },
        { id: 72, agencyName: 'Chittagong Travels', agencyId: 'AGN-011', docTitle: 'Civil Aviation Certificate', status: 'In Progress' },
        { id: 73, agencyName: 'Chittagong Travels', agencyId: 'AGN-011', docTitle: 'National ID', status: 'In Progress' },
        { id: 74, agencyName: 'Chittagong Travels', agencyId: 'AGN-011', docTitle: 'BIN Certificate', status: 'In Progress' },
        { id: 75, agencyName: 'Chittagong Travels', agencyId: 'AGN-011', docTitle: 'TIN Certificate', status: 'In Progress' },
        { id: 76, agencyName: 'Chittagong Travels', agencyId: 'AGN-011', docTitle: 'Passport Details', status: 'In Progress' },
    ]);

    // Sync SkyLink data from localStorage
    React.useEffect(() => {
        const saved = localStorage.getItem('kycDocuments_AGT-7842');
        if (saved) {
            const localDocs = JSON.parse(saved);
            setDocuments(prev => {
                const otherAgencies = prev.filter(d => d.agencyId !== 'AGT-7842');
                const skyLinkUpdates = localDocs.map((ld, index) => ({
                    id: 1000 + index,
                    agencyName: 'SkyLink Airlines',
                    agencyId: 'AGT-7842',
                    docTitle: ld.title === 'National Identification Card' ? 'National ID' : ld.title,
                    status: ld.status === 'IN PROGRESS' ? 'In Progress' : ld.status
                }));
                return [...skyLinkUpdates, ...otherAgencies];
            });
        }
    }, []);

    // Aggregate Data into Matrix Format
    const agencyMatrix = useMemo(() => {
        const matrix = {};

        documents.forEach(doc => {
            if (!matrix[doc.agencyId]) {
                matrix[doc.agencyId] = {
                    agencyId: doc.agencyId,
                    agencyName: doc.agencyName,
                    docs: {}
                };
                DOCUMENT_HEADERS.forEach(header => {
                    matrix[doc.agencyId].docs[header] = 'Missing';
                });
            }
            
            let actualHeader = DOCUMENT_HEADERS.find(h => h.toLowerCase() === doc.docTitle.toLowerCase() || doc.docTitle.includes(h));
            if (actualHeader) {
                matrix[doc.agencyId].docs[actualHeader] = doc.status;
            }
        });

        return Object.values(matrix);
    }, [documents]);

    const filteredMatrix = useMemo(() => {
        return agencyMatrix.filter(row => 
            row.agencyName.toLowerCase().includes(searchQuery.toLowerCase()) || 
            row.agencyId.toLowerCase().includes(searchQuery.toLowerCase())
        );
    }, [agencyMatrix, searchQuery]);

    const renderStatusBadge = (status) => {
        const baseClasses = "flex items-center justify-center w-full h-full py-2 px-1 text-[9px] font-bold uppercase tracking-tighter bg-transparent";
        
        switch (status) {
            case 'Verified': 
                return (
                    <div className={`${baseClasses} text-emerald-600`}>
                        Verified
                    </div>
                );
            case 'Rejected': 
                return (
                    <div className={`${baseClasses} text-red-600`}>
                        Rejected
                    </div>
                );
            case 'In Progress': 
            case 'PENDING': 
                return (
                    <div className={`${baseClasses} text-blue-600`}>
                        In Progress
                    </div>
                );
            default: 
                return (
                    <div className={`${baseClasses} text-slate-300`}>
                        -
                    </div>
                );
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 font-sans">
            <Header 
                onSearchClick={onSearchClick} 
                onBookingClick={onBookingClick} 
                onCashboxClick={onCashboxClick} 
                activeTab="agencies" 
            />

            <main className="container mx-auto mt-6 md:mt-8 pb-12">
                {/* Page Header (Clearer) */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
                    <div className="flex items-center gap-4">
                        <div className="p-2.5 bg-slate-900 rounded-lg text-white shadow-lg shadow-slate-200">
                            <ShieldCheck size={24} />
                        </div>
                        <div>
                            <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight leading-none">Global Document Management</h1>
                            <p className="text-slate-500 text-xs md:text-sm font-medium mt-1.5">Agency onboarding and document verification report</p>
                        </div>
                    </div>
                    
                    <div className="relative w-full md:w-96">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input 
                            type="text" 
                            placeholder="Find agency by name or ID..." 
                            className="w-full pl-11 pr-4 py-3 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 text-sm transition-all shadow-sm font-medium h-11"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </div>

                {/* Mobile Card View (Visible only on mobile) */}
                <div className="md:hidden space-y-4 mb-8">
                    {filteredMatrix.map((row) => {
                        const totalDocs = DOCUMENT_HEADERS.length;
                        const verifiedDocs = DOCUMENT_HEADERS.filter(h => row.docs[h] === 'Verified').length;
                        const percentage = Math.round((verifiedDocs / totalDocs) * 100);

                        return (
                        <div key={row.agencyId} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200">
                            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-50">
                                <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-sm">
                                        {row.agencyName.charAt(0)}
                                    </div>
                                    <div>
                                        <div className="text-sm font-bold text-slate-900 leading-tight">{row.agencyName}</div>
                                        <div className="text-[9px] font-mono text-slate-400 font-bold uppercase mt-0.5">{row.agencyId}</div>
                                    </div>
                                </div>
                                    <div className={`text-xs font-bold px-2 py-1 rounded-md ${percentage === 100 ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-blue-600'}`}>
                                        {percentage}%
                                    </div>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                {DOCUMENT_HEADERS.map((header) => (
                                    <div key={header} className="flex flex-col gap-1">
                                        <span className="text-[8px] text-slate-400 font-bold uppercase tracking-tight line-clamp-1">{header}</span>
                                        <div className="rounded-md overflow-hidden border border-slate-100 bg-slate-50/50">
                                            {renderStatusBadge(row.docs[header])}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )})}
                </div>

                {/* Desktop Matrix Table (Hidden on small mobile) */}
                <div className="hidden md:block bg-white rounded-2xl shadow-xl shadow-slate-200/40 border border-slate-200 overflow-hidden w-full">
                    <div className="overflow-x-auto w-full">
                        <table className="w-full text-left border-collapse table-fixed">
                            <thead>
                                <tr className="bg-slate-900 text-white divide-x divide-slate-800">
                                    <th className="px-5 py-4 sticky left-0 z-20 bg-slate-900 w-[140px] lg:w-[180px] border-b border-slate-800 shadow-[2px_0_10px_rgba(0,0,0,0.2)]">
                                        <span className="text-xs uppercase tracking-wider font-bold">Agency Info</span>
                                    </th>
                                    {DOCUMENT_HEADERS.map((header) => (
                                        <th key={header} className="px-2 py-4 text-center w-[80px] lg:w-[90px] border-b border-slate-800">
                                            <span className="text-[10px] uppercase tracking-wide font-bold line-clamp-2 leading-tight">{header}</span>
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredMatrix.map((row) => {
                                    const totalDocs = DOCUMENT_HEADERS.length;
                                    const verifiedDocs = DOCUMENT_HEADERS.filter(h => row.docs[h] === 'Verified').length;
                                    const percentage = Math.round((verifiedDocs / totalDocs) * 100);
                                    
                                    return (
                                        <tr key={row.agencyId} className="transition-colors divide-x divide-slate-50 border-b border-slate-100">
                                            <td className="px-5 py-4 sticky left-0 z-20 bg-white shadow-[2px_0_10px_-2px_rgba(0,0,0,0.05)]">
                                                <div className="flex items-center gap-4 min-w-0">
                                                    {/* Innovative Circular Progress Ring */}
                                                    <div className="relative w-11 h-11 flex items-center justify-center shrink-0">
                                                        <svg className="absolute inset-0 w-full h-full -rotate-90 drop-shadow-[0_0_8px_rgba(0,0,0,0.05)]">
                                                            <circle
                                                                cx="22"
                                                                cy="22"
                                                                r="19"
                                                                fill="transparent"
                                                                stroke="currentColor"
                                                                strokeWidth="3.5"
                                                                className="text-slate-100"
                                                            />
                                                            <circle
                                                                cx="22"
                                                                cy="22"
                                                                r="19"
                                                                fill="transparent"
                                                                stroke="currentColor"
                                                                strokeWidth="3.5"
                                                                strokeDasharray={119.38}
                                                                strokeDashoffset={119.38 - (119.38 * percentage) / 100}
                                                                strokeLinecap="round"
                                                                className={`transition-all duration-1000 ease-out ${
                                                                    percentage >= 80 ? 'text-emerald-500' : 
                                                                    percentage >= 50 ? 'text-blue-500' : 
                                                                    'text-amber-500'
                                                                }`}
                                                            />
                                                        </svg>
                                                        <div className="w-8 h-8 rounded-full bg-slate-50 text-slate-800 flex items-center justify-center font-bold text-xs z-10 shadow-inner border border-slate-100">
                                                            {row.agencyName.charAt(0)}
                                                        </div>
                                                    </div>

                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-2">
                                                            <div className="text-sm font-bold text-slate-900 truncate tracking-tight">{row.agencyName}</div>
                                                            <div className={`px-1.5 py-0.5 rounded-md text-[9px] font-black tracking-tighter ${
                                                                percentage >= 80 ? 'bg-emerald-50 text-emerald-600' : 
                                                                percentage >= 50 ? 'bg-blue-50 text-blue-600' : 
                                                                'bg-amber-50 text-amber-600'
                                                            }`}>
                                                                {percentage}%
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-2 mt-0.5">
                                                            <div className="text-[10px] font-mono text-slate-400 font-bold tracking-normal uppercase">{row.agencyId}</div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            {DOCUMENT_HEADERS.map((header) => (
                                                <td key={header} className="p-0 relative cursor-default border-b border-slate-50">
                                                    {renderStatusBadge(row.docs[header])}
                                                </td>
                                            ))}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>

                {filteredMatrix.length === 0 && (
                    <div className="mt-8 text-center py-20 bg-white rounded-3xl border border-dashed border-slate-200">
                        <AlertCircle size={32} className="text-slate-300 mx-auto mb-3" />
                        <h3 className="text-lg font-bold text-slate-900 uppercase tracking-tight">No Results Found</h3>
                        <p className="text-slate-400 text-sm font-medium mt-1">Try another search query</p>
                    </div>
                )}
            </main>
            
            <style dangerouslySetInnerHTML={{__html: `
                .overflow-x-auto::-webkit-scrollbar {
                    display: none;
                }
                .overflow-x-auto {
                    -ms-overflow-style: none;
                    scrollbar-width: none;
                }
                .line-clamp-2 {
                    display: -webkit-box;
                    -webkit-line-clamp: 2;
                    -webkit-box-orient: vertical;  
                    overflow: hidden;
                }
            `}} />
        </div>
    );
};

export default AllAgenciesDocumentManagement;
