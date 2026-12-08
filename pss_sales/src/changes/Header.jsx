import React, { useEffect, useMemo, useState } from 'react';
import { Plane, Search, Bell, LayoutGrid, Users, User, Briefcase, ChevronsLeft, ChevronsRight, ChevronDown, ChevronRight, LogOut, Wallet } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../utils/AuthContext';
import { isAdmin } from '../utils/auth';

const Header = ({ onQuickSale, onSearchClick, onBookingClick, onCashboxClick, activeTab = 'booking', showSalesActions = false }) => {
    const { user, logout } = useAuth();
    const [isCollapsed, setIsCollapsed] = useState(window.innerWidth < 1024);
    const [expandedMenus, setExpandedMenus] = useState({});

    // Auto-collapse on small screens
    useEffect(() => {
        const handleResize = () => {
            if (window.innerWidth < 1024) {
                setIsCollapsed(true);
            }
        };
        handleResize();
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);
    const navigate = useNavigate();
    const location = useLocation();

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    const drawerWidth = isCollapsed ? '72px' : '220px';
    const headerOffset = showSalesActions ? 94 : 56;

    useEffect(() => {
        document.body.classList.add('has-drawer', 'has-header');
        document.documentElement.style.setProperty('--drawer-width', drawerWidth);
        document.documentElement.style.setProperty('--header-height', `${headerOffset}px`);
        return () => {
            document.body.classList.remove('has-drawer', 'has-header');
            document.documentElement.style.removeProperty('--drawer-width');
            document.documentElement.style.removeProperty('--header-height');
        };
    }, [drawerWidth, headerOffset]);

    const toggleMenu = (id) => {
        if (isCollapsed) return;
        setExpandedMenus(prev => ({ ...prev, [id]: !prev[id] }));
    };

    const navItems = useMemo(() => {
        const items = [
            { id: 'booking', label: 'Booking', icon: Plane, onClick: onBookingClick },
            { id: 'search', label: 'Search', icon: Search, onClick: onSearchClick },
            { 
                id: 'customers', 
                label: 'Customers', 
                icon: Users,
                subItems: [
                    { id: 'profiles', label: 'Customer Profiles', path: '/customer-profiles' },
                    { id: 'crm', label: 'CRM Tracking', path: '/crm-tracking' },
                ]
            },
        ];
        
        // Show Admin Dashboard only to SALES users
        // Show Agency Portal to AGENCY and CORPORATE users
        if (user?.role === 'SALES' || user?.role === 'AGENCY' || user?.role === 'CORPORATE') {
            const subItems = [];
            
            if (user?.role === 'SALES') {
                // subItems.push({ id: 'admin', label: 'Admin Dashboard', path: '/admin-dashboard' });
                subItems.push({ id: 'agency-dashboard', label: 'Dashboard', path: '/agency-dashboard' });
                subItems.push({ id: 'agency-list', label: 'Agencies', path: '/agencies/list' });
                subItems.push({ id: 'all-doc-mgmt', label: 'Document Management', path: '/agencies/all-document-management' });
                subItems.push({ id: 'top-up-mgmt', label: 'Top up Log', path: '/agencies/top-up' });
                subItems.push({ id: 'global-commission', label: 'Global Comission Modification', path: '/agencies/commission-config' });
            }
            
            if (user?.role === 'AGENCY' || user?.role === 'CORPORATE') {
                subItems.push({ id: 'agency-portal', label: 'Agency Portal', path: '/agency-portal' });
            }
            
            if (subItems.length > 0) {
                items.push({
                    id: 'agencies',
                    label: user?.role === 'SALES' ? 'Agencies & Corporates' : 'My Portal',
                    icon: Briefcase,
                    subItems
                });
            }

            if (user?.role === 'AGENCY' || user?.role === 'CORPORATE') {
                items.push({ id: 'agent-profile', label: 'Agent Profile', icon: User, path: '/agent-profile' });
                items.push({ id: 'agent-top-up', label: 'Top up', icon: Wallet, path: '/agent-top-up' });
            }
        }
        
        // Show cashbox for admin and sales
        if (isAdmin(user) || user?.role === 'SALES') {
            items.push({ id: 'cashbox', label: 'Cashbox management', icon: LayoutGrid, onClick: onCashboxClick });
        }
        
        // Filter out non-profile items if agent is not verified
        if (user?.role === 'AGENCY') {
            const agencies = JSON.parse(localStorage.getItem('pss_agencies') || '[]');
            const agency = agencies.find(a => a.id === user.agencyId);
            
            // Assuming verified if status is active or setup all completed. 
            // In our system it's all_completed and sales verifies (changing status).
            // If agency is not found in localStorage, it's a pre-existing API agency (like skylink) which is verified.
            const isVerified = agency ? (agency.status !== 'KYC Pending' && agency.status !== 'Under Review' && agency.setupStatus?.all_completed) : true;
            
            if (!isVerified) {
                // If not verified, only show Agent Profile
                const profileItem = items.find(i => i.id === 'agent-profile');
                if (profileItem) {
                    return [profileItem];
                }
                return [];
            }
        }
        
        return items;
    }, [onBookingClick, onSearchClick, onCashboxClick, user]);

    // Auto-expand menu on path change
    useEffect(() => {
        if (isCollapsed) return;
        
        const sectionToExpand = navItems.find(item => 
            item.subItems?.some(sub => sub.path === location.pathname)
        );
        
        if (sectionToExpand) {
            setExpandedMenus(prev => ({ ...prev, [sectionToExpand.id]: true }));
        }
    }, [location.pathname, isCollapsed, navItems]);

    const handleNavigation = (item) => {
        if (item.subItems) {
            toggleMenu(item.id);
        } else if (item.onClick) {
            item.onClick();
        } else if (item.path) {
            navigate(item.path);
        }
    };

    return (
        <div className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-[var(--border)]">
            {/* Top Bar */}
            <div className="flex items-center justify-between px-4 h-14 border-b border-[var(--border)]">
                <div className="flex items-center gap-8">
                    {/* Logo */}
                    <div className="flex items-center gap-2 text-[var(--primary)] font-bold text-lg">
                        <Plane className="fill-current rotate-[-45deg]" size={24} />
                        <div className="leading-tight">
                            <div>USBA</div>
                            <div className="text-xs tracking-wider">PSS</div>
                        </div>
                    </div>

                    {/* Main Nav */}
                    <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[var(--text-secondary)]">
                        <button className="hover:text-[var(--primary)]">Inventory</button>
                        <button className="hover:text-[var(--primary)]">Pricing</button>
                        <button className="text-[var(--text-main)] font-semibold">Sales</button>
                        <button className="hover:text-[var(--primary)]">Post Flight</button>
                        <button className="hover:text-[var(--primary)]">Reports</button>
                        <button className="hover:text-[var(--primary)]">Administration</button>
                        <button className="hover:text-[var(--primary)]">Queue</button>
                    </nav>
                </div>

                {/* Right Actions */}
                <div className="flex items-center gap-3 text-[var(--text-secondary)]">
                    <button className="p-2 hover:bg-gray-100 rounded-full"><Search size={20} /></button>
                    <button className="p-2 hover:bg-gray-100 rounded-full"><Bell size={20} /></button>

                    <div className="flex items-center gap-2 pl-4 border-l border-[var(--border)]">
                        <div className="text-right hidden sm:block">
                            <div className="text-sm font-semibold text-[var(--text-main)]">{user?.name || 'User'}</div>
                            <div className="text-xs text-[var(--text-secondary)]">{user?.role || 'Manager'}</div>
                        </div>
                        <div className="w-8 h-8 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center text-xs font-bold text-white">
                            {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                        </div>
                        <button
                            onClick={handleLogout}
                            className="ml-2 p-2 hover:bg-red-50 text-gray-500 hover:text-red-600 rounded-full transition-colors"
                            title="Logout"
                        >
                            <LogOut size={20} />
                        </button>
                    </div>
                </div>
            </div>

            {/* Drawer */}
            <aside
                className="fixed left-0 bg-white border-r border-[var(--border)] z-40 transition-all duration-200"
                style={{ top: headerOffset, width: drawerWidth, height: `calc(100vh - ${headerOffset}px)` }}
            >
                <div className={`h-12 flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'} px-3 border-b border-[var(--border)]`}>
                    {!isCollapsed && <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Modules</span>}
                    <button
                        onClick={() => setIsCollapsed(prev => !prev)}
                        className="p-1.5 rounded hover:bg-gray-100 text-gray-500"
                        aria-label={isCollapsed ? 'Expand modules' : 'Collapse modules'}
                    >
                        {isCollapsed ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
                    </button>
                </div>
                <nav className="flex flex-col gap-1 p-2 text-sm text-[var(--text-secondary)]">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const hasSubItems = !!item.subItems;
                        const isExpanded = expandedMenus[item.id];
                        const isActive = item.id === activeTab || item.path === location.pathname || (hasSubItems && item.subItems.some(sub => sub.path === location.pathname));

                        return (
                            <div key={item.id}>
                                <button
                                    onClick={() => handleNavigation(item)}
                                    className={`w-full flex items-center gap-3 rounded-md px-3 py-2 transition-colors ${isCollapsed ? 'justify-center' : ''} ${isActive ? 'bg-blue-50 text-[var(--primary)] font-semibold' : 'hover:text-[var(--text-main)] hover:bg-gray-50'}`}
                                >
                                    <Icon size={16} />
                                    <span className={`${isCollapsed ? 'hidden' : 'inline'} text-left flex-1`}>{item.label}</span>
                                    {!isCollapsed && hasSubItems && (
                                        isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />
                                    )}
                                </button>
                                
                                {!isCollapsed && hasSubItems && isExpanded && (
                                    <div className="ml-9 flex flex-col gap-1 mt-1 border-l border-gray-100 pl-2">
                                        {item.subItems.map(subItem => (
                                            <button
                                                key={subItem.id}
                                                onClick={() => navigate(subItem.path)}
                                                className={`w-full text-left px-3 py-1.5 rounded-md text-xs transition-colors ${location.pathname === subItem.path ? 'text-[var(--primary)] font-semibold bg-gray-50' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50'}`}
                                            >
                                                {subItem.label}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </nav>
            </aside>

            {/* Sub Nav */}
            {showSalesActions && (
                <div className="px-4 py-1.5 flex items-center gap-2 border-b border-[var(--border)]">
                    <button className="px-3 py-1 bg-blue-50 text-[var(--primary)] text-xs font-semibold rounded-md">New PNR</button>
                    <button
                        onClick={onQuickSale}
                        className="px-3 py-1 text-[var(--text-secondary)] hover:bg-gray-50 text-xs font-semibold rounded-md hover:text-[var(--primary)] transition-colors"
                    >
                        Quick Sales
                    </button>
                </div>
            )}
        </div>
    );
};

export default Header;
