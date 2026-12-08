import React, { useState, useEffect, useRef, memo } from 'react';
import { 
    Search, Plus, Minus, Mail, Phone, ExternalLink, 
    LayoutGrid, Plane, Users, Shield, BookOpen, ChevronRight,
    UserPlus, ShieldAlert, History, Info, CheckCircle2, Image as ImageIcon,
    Briefcase, Download
} from 'lucide-react';
import Header from './components/Header';
import { useNavigate, useLocation } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import rehypeSlug from 'rehype-slug';
import remarkGfm from 'remark-gfm';

const markdownComponents = {
    h1: ({node, ...props}) => <h1 className="text-3xl font-black text-slate-900 mt-10 mb-6 pb-4 border-b border-slate-200" {...props} />,
    h2: ({node, ...props}) => <h2 className="text-2xl font-black text-slate-800 mt-10 mb-6" {...props} />,
    h3: ({node, ...props}) => <h3 className="text-xl font-bold text-slate-800 mt-8 mb-4 scroll-mt-24 text-[var(--primary-dark)]" {...props} />,
    h4: ({node, ...props}) => <h4 className="text-lg font-bold text-slate-700 mt-6 mb-3" {...props} />,
    p: ({node, ...props}) => <p className="text-[14px] text-slate-600 mb-5 leading-relaxed" {...props} />,
    ul: ({node, ...props}) => <ul className="list-disc pl-5 mb-6 text-[14px] text-slate-600 space-y-2 marker:text-[var(--primary-bright)]" {...props} />,
    ol: ({node, ...props}) => <ol className="list-decimal pl-5 mb-6 text-[14px] text-slate-600 space-y-2 marker:font-bold marker:text-slate-400" {...props} />,
    li: ({node, ...props}) => <li className="pl-1" {...props} />,
    table: ({node, ...props}) => <div className="overflow-x-auto mb-8 rounded-2xl border border-slate-200 shadow-sm"><table className="w-full text-left border-collapse text-[13px] bg-white" {...props} /></div>,
    thead: ({node, ...props}) => <thead className="bg-slate-50 border-b border-slate-200" {...props} />,
    tbody: ({node, ...props}) => <tbody className="divide-y divide-slate-100" {...props} />,
    tr: ({node, ...props}) => <tr className="hover:bg-slate-50/50 transition-colors" {...props} />,
    th: ({node, ...props}) => <th className="py-4 px-5 font-bold text-slate-700 uppercase tracking-wider text-[11px]" {...props} />,
    td: ({node, ...props}) => <td className="py-4 px-5 text-slate-600 align-top" {...props} />,
    code: ({node, inline, ...props}) => inline ? <code className="bg-slate-100 text-[var(--primary-bright)] px-1.5 py-0.5 rounded-md text-[13px] font-mono border border-slate-200" {...props} /> : <pre className="bg-slate-900 text-slate-50 p-6 rounded-2xl overflow-x-auto text-[13px] font-mono mb-6 shadow-sm border border-slate-800"><code {...props} /></pre>,
    blockquote: ({node, ...props}) => <blockquote className="border-l-4 border-[var(--primary-bright)] bg-[var(--primary-light)]/50 rounded-r-2xl p-6 italic text-[var(--primary-dark)] my-6 shadow-sm" {...props} />,
    strong: ({node, ...props}) => <strong className="font-bold text-slate-900" {...props} />,
    a: ({node, ...props}) => <a className="text-[var(--primary-bright)] hover:text-[var(--primary-dark)] hover:underline font-medium transition-colors" {...props} />
};

const MemoizedMarkdown = memo(({ content }) => (
    <ReactMarkdown 
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSlug]}
        components={markdownComponents}
    >
        {content}
    </ReactMarkdown>
));

const SupportPage = ({ onSearchClick, onBookingClick, onCashboxClick }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const [searchTerm, setSearchTerm] = useState('');
    const [activeSection, setActiveSection] = useState('customers');
    const [expandedGuide, setExpandedGuide] = useState(null);
    const [markdownContent, setMarkdownContent] = useState('');
    const [openGroupIds, setOpenGroupIds] = useState(() => new Set());
    const markdownContainerRef = useRef(null);

    const toggleGroup = (id) => setOpenGroupIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
    });

    useEffect(() => {
        fetch('/docs/SRS-SAL.md')
            .then(res => res.text())
            .then(text => setMarkdownContent(text))
            .catch(err => console.error("Failed to load markdown:", err));
    }, []);

    const scrollToSection = (id) => {
        setExpandedGuide(id);
        // Deep-linking (or clicking a group's own link) should reveal that item even if its
        // group is currently collapsed.
        const ownerGroup = sections.flatMap((s) => s.subGroups || []).find((g) => g.items.some((it) => it.id === id));
        if (ownerGroup) setOpenGroupIds((prev) => new Set(prev).add(ownerGroup.id));
        setTimeout(() => {
            const element = document.getElementById(id);
            if (element && markdownContainerRef.current) {
                const container = markdownContainerRef.current;
                const topPos = element.offsetTop - container.offsetTop;
                container.scrollTo({ top: topPos - 20, behavior: 'smooth' });
            }
        }, 100);
    };

    // Handle deep linking to specific guides
    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const guideId = params.get('guide');
        if (guideId && markdownContent) {
            scrollToSection(guideId);
        }
    }, [location.search, markdownContent]);

    const sections = [
        {
            id: 'booking',
            label: 'Booking',
            icon: Plane,
            subGroups: [
                {
                    id: 'booking-confirmation',
                    label: 'Booking Confirmation',
                    items: [
                        { id: 'srs-sal-81-booking-confirmation---pnr-generation', label: 'PNR Generation' },
                        { id: 'srs-sal-82-booking-confirmation---confirmation-display', label: 'Confirmation Display' },
                        { id: 'srs-sal-83-booking-confirmation---e-ticket-option', label: 'E-Ticket Option' },
                        { id: 'srs-sal-84-booking-confirmation---printdownload', label: 'Print/Download' },
                        { id: 'srs-sal-85-booking-confirmation---email-delivery', label: 'Email Delivery' }
                    ]
                },
                {
                    id: 'pnr-management',
                    label: 'PNR Management',
                    items: [
                        { id: 'srs-sal-91-pnr-management---global-search', label: 'Global Search' },
                        { id: 'srs-sal-92-pnr-management---pnr-status-management', label: 'PNR Status Management' },
                        { id: 'srs-sal-93-pnr-management---modify-passengers', label: 'Modify Passengers' },
                        { id: 'srs-sal-94-pnr-management---modify-seats', label: 'Modify Seats' },
                        { id: 'srs-sal-95-pnr-management---modify-ssr', label: 'Modify SSR' },
                        { id: 'srs-sal-96-pnr-management---pnr-splitting', label: 'PNR Splitting' },
                        { id: 'srs-sal-97-pnr-management---pnr-details-view', label: 'PNR Details View' },
                        { id: 'srs-sal-98-pnr-management---create-pnr-no-ticket', label: 'Create PNR (No Ticket)' },
                        { id: 'srs-sal-99-pnr-management---group-pnr', label: 'Group PNR' }
                    ]
                },
                {
                    id: 'ticketing',
                    label: 'Ticketing',
                    items: [
                        { id: 'srs-sal-101-ticketing---e-ticket-issuance', label: 'E-Ticket Issuance' },
                        { id: 'srs-sal-102-ticketing---ticket-reissuance', label: 'Ticket Reissuance' },
                        { id: 'srs-sal-103-ticketing---ticket-exchange', label: 'Ticket Exchange' },
                        { id: 'srs-sal-104-ticketing---coupon-status-tracking', label: 'Coupon Status Tracking' },
                        { id: 'srs-sal-105-ticketing---ticket-printing', label: 'Ticket Printing' }
                    ]
                },
                {
                    id: 'refund',
                    label: 'Refund',
                    items: [
                        { id: 'srs-sal-111-refund---segmentcoupon-selection', label: 'Segment/Coupon Selection' },
                        { id: 'srs-sal-112-refund---penalty-calculation', label: 'Penalty Calculation' },
                        { id: 'srs-sal-113-refund---refund-summary', label: 'Refund Summary' },
                        { id: 'srs-sal-114-refund---confirm-and-process', label: 'Confirm and Process' },
                        { id: 'srs-sal-115-refund---refundability-rules', label: 'Refundability Rules' }
                    ]
                },
                {
                    id: 'cart-checkout',
                    label: 'Shopping Cart & Checkout',
                    items: [
                        { id: 'srs-sal-171-cart---add-item-to-cart', label: 'Add Item to Cart' },
                        { id: 'srs-sal-172-cart---global-cart-view', label: 'Global Cart View' },
                        { id: 'srs-sal-173-cart---single-pnr-cart-view', label: 'Single-PNR Cart View' },
                        { id: 'srs-sal-174-cart---add-flight-independent-sibling-pnr', label: 'Add Flight (New PNR)' },
                        { id: 'srs-sal-175-cart---reshop--remove-segment', label: 'Reshop / Remove Segment' },
                        { id: 'srs-sal-176-cart---passenger-completeness-gate', label: 'Passenger Completeness Gate' },
                        { id: 'srs-sal-177-cart---booking-id--order-id-lifecycle', label: 'Booking ID / Order ID Lifecycle' },
                        { id: 'srs-sal-178-cart---combined-payment-across-pnrs', label: 'Combined Payment Across PNRs' },
                        { id: 'srs-sal-179-cart---partial--selective-checkout', label: 'Partial / Selective Checkout' },
                        { id: 'srs-sal-1710-cart---order-history-cross-linking', label: 'Order History Cross-Linking' },
                        { id: 'srs-sal-1711-global-search---booking-id--order-id-lookup', label: 'Search by Booking/Order ID' }
                    ]
                }
            ]
        },
        { id: 'search', label: 'Search', icon: Search, subItems: [
            { id: 'srs-sal-11-flight-search---route--date-input', label: 'Route & Date Input' },
            { id: 'srs-sal-12-flight-search---passenger-count-selection', label: 'Passenger Count' },
            { id: 'srs-sal-15-flight-search---terminal-av-command', label: 'Terminal AV Command' }
        ] },
        { 
            id: 'customers', 
            label: 'Customers', 
            icon: Users,
            subGroups: [
                {
                    id: 'profiles',
                    label: 'Customer Profiles',
                    items: [
                        { id: 'srs-sal-32-customer-selection---create-new-customer', label: 'Create Customer' },
                        { id: 'srs-sal-31-customer-selection---search-existing-customer', label: 'Search Existing' },
                        { id: 'srs-sal-41-passenger-information---add-passenger', label: 'Passenger Information' }
                    ]
                },
                {
                    id: 'crm',
                    label: 'CRM Tracking',
                    items: [
                        { id: 'srs-sal-141-crm---communication-event-log', label: 'Communication Event Log' }
                    ]
                }
            ]
        },
        { id: 'agencies', label: 'Agencies & Corps', icon: Briefcase, subItems: [
            { id: 'srs-sal-131-agency---createreadupdatedelete', label: 'Agency Management' },
            { id: 'srs-sal-132-agency---commission-configuration', label: 'Commission Config' }
        ] },
        { id: 'cashbox', label: 'Cashbox management', icon: LayoutGrid, subItems: [
            { id: 'srs-sal-121-cashbox---openclose', label: 'Open/Close Cashbox' },
            { id: 'srs-sal-122-cashbox---cash-inout', label: 'Cash In/Out' }
        ] },
    ];

    return (
        <div className="min-h-screen bg-[var(--bg-page)] theme-container relative overflow-hidden flex flex-col">
            <div className="theme-ambient"><span /><span /><span /></div>
            <Header 
                activeTab="support"
                onSearchClick={onSearchClick} 
                onBookingClick={onBookingClick} 
                onCashboxClick={onCashboxClick} 
            />
            
            <div className="flex-1 flex container mx-auto max-w-7xl pt-6 pb-12 px-4 gap-8">
                {/* Left Sidebar */}
                <aside className="w-64 flex flex-col gap-6 flex-shrink-0">
                    <div className="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm overflow-hidden">
                        <div className="px-2 mb-4">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Main Modules</span>
                        </div>
                        <nav className="space-y-1">
                            {sections.map(section => {
                                const Icon = section.icon;
                                const isActive = activeSection === section.id;
                                return (
                                    <div key={section.id}>
                                        <button 
                                            onClick={() => setActiveSection(section.id)}
                                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all ${isActive ? 'bg-[var(--primary-light)] text-[var(--primary-bright)] font-bold' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`}
                                        >
                                            <Icon size={18} />
                                            <span className="text-sm">{section.label}</span>
                                            {isActive && <div className="ml-auto w-1 h-4 bg-[var(--primary-bright)] rounded-full" />}
                                        </button>
                                        
                                        {isActive && section.subGroups && (
                                            <div className="ml-9 mt-3 space-y-2">
                                                {section.subGroups.map(group => {
                                                    const isOpen = openGroupIds.has(group.id);
                                                    return (
                                                    <div key={group.id} className="space-y-1">
                                                        <button
                                                            onClick={() => toggleGroup(group.id)}
                                                            className="w-full flex items-center justify-between gap-1 text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 hover:text-slate-600 transition-colors"
                                                        >
                                                            <span>{group.label}</span>
                                                            <ChevronRight size={12} className={`transition-transform ${isOpen ? 'rotate-90' : ''}`} />
                                                        </button>
                                                        {isOpen && (
                                                            group.items.length > 0 ? group.items.map(item => (
                                                                <button
                                                                    key={item.id}
                                                                    onClick={() => scrollToSection(item.id)}
                                                                    className={`w-full text-left text-[12px] py-1.5 pl-2 border-l-2 hover:border-[var(--primary-bright)] hover:text-[var(--primary-bright)] transition-colors ${expandedGuide === item.id ? 'border-[var(--primary-bright)] text-[var(--primary-bright)] font-bold bg-[var(--primary-light)]/50' : 'border-transparent text-slate-500'}`}
                                                                >
                                                                    {item.label}
                                                                </button>
                                                            )) : (
                                                                <div className="text-[11px] text-slate-400 italic pl-2 py-1">No guides yet</div>
                                                            )
                                                        )}
                                                    </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                        
                                        {isActive && section.subItems && !section.subGroups && (
                                            <div className="ml-9 mt-1 space-y-1">
                                                {section.subItems.map(sub => (
                                                    <button 
                                                        key={sub.id}
                                                        onClick={() => scrollToSection(sub.id)}
                                                        className={`w-full text-left text-[12px] py-1.5 hover:text-[var(--primary-bright)] transition-colors ${expandedGuide === sub.id ? 'text-[var(--primary-bright)] font-bold' : 'text-slate-500'}`}
                                                    >
                                                        {sub.label}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </nav>
                    </div>

                    {/* SRS Download Card */}
                    <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-20 h-20 bg-[var(--primary-light)] rounded-full -mr-10 -mt-10 group-hover:scale-150 transition-transform duration-500" />
                        <div className="relative z-10">
                            <div className="w-10 h-10 rounded-xl bg-[var(--primary-light)] flex items-center justify-center text-[var(--primary-bright)] mb-4 shadow-inner">
                                <Download size={20} />
                            </div>
                            <h4 className="text-sm font-black text-slate-800 mb-2">SRS Documentation</h4>
                            <p className="text-[11px] text-slate-500 mb-5 leading-relaxed">Download official Software Requirements Specifications for PSS modules.</p>
                            <div className="space-y-2.5">
                                <a 
                                    href="/docs/SRS-SAL.md" 
                                    className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100 hover:bg-white hover:border-[var(--border-strong)] transition-all group/item shadow-sm"
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="w-7 h-7 rounded-lg bg-white flex items-center justify-center text-emerald-500 shadow-sm">
                                            <BookOpen size={14} />
                                        </div>
                                        <span className="text-[11px] font-bold text-slate-700">Sales SRS (MD)</span>
                                    </div>
                                    <Download size={14} className="text-slate-400 group-hover/item:text-[var(--primary-bright)] transition-colors" />
                                </a>
                            </div>
                        </div>
                    </div>
                </aside>

                {/* Main Content */}
                <main className="flex-1 flex flex-col gap-8">
                    {/* Header & Search */}
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                        <div>
                            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Support Center</h1>
                            <p className="text-slate-500 text-[13px] mt-1">Learn how to start using our product. Understand the key features.</p>
                        </div>
                        <div className="relative">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                            <input 
                                type="text"
                                placeholder="Search documentation..."
                                value={searchTerm}
                                onChange={(e) => {
                                    setSearchTerm(e.target.value);
                                }}
                                className="w-full md:w-80 pl-12 pr-6 py-3 bg-white border border-slate-200 rounded-2xl text-[13px] focus:outline-none focus:ring-4 focus:ring-[var(--primary-glow)] focus:border-[var(--primary-bright)] transition-all shadow-sm"
                            />
                        </div>
                    </div>

                    {/* Markdown Viewer */}
                    <div 
                        ref={markdownContainerRef}
                        className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm overflow-y-auto max-h-[75vh] custom-scrollbar"
                    >
                        {markdownContent ? (
                            <MemoizedMarkdown content={markdownContent} />
                        ) : (
                            <div className="flex flex-col items-center justify-center h-64 text-slate-400">
                                <Search size={32} className="mb-4 text-slate-200" />
                                <p>Loading documentation...</p>
                            </div>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
};

export default SupportPage;
