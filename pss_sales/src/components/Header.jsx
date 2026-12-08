import React, { useEffect, useMemo, useState } from 'react';
import {
    Plane, Search, Bell, LayoutGrid, Users, User, Briefcase,
    ChevronsLeft, ChevronsRight, ChevronDown, ChevronRight,
    LogOut, Wallet, Settings, Zap, FileText, LifeBuoy, Inbox, ShoppingCart, PlaneTakeoff
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../utils/AuthContext';
import { isAdmin } from '../utils/auth';
import { useCart } from '../contexts/CartContext';

const Header = ({ onQuickSale, onSearchClick, onBookingClick, onCashboxClick, activeTab = 'booking', showSalesActions = false }) => {
    const { user, logout } = useAuth();
    const { cartItems } = useCart();
    const [isCollapsed, setIsCollapsed] = useState(window.innerWidth < 1024);
    const [expandedMenus, setExpandedMenus] = useState({});
    const [showNotifications, setShowNotifications] = useState(false);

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

    const drawerWidth = isCollapsed ? '64px' : '216px';
    const headerOffset = showSalesActions ? 80 : 48;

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
            // Every flight from Inventory with its seats and bookings (staff only, not agencies).
            ...(user?.role === 'AGENCY' || user?.role === 'CORPORATE' ? [] : [{ id: 'flights', label: 'Flights', icon: PlaneTakeoff, path: '/flights' }]),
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

        if (user?.role === 'SALES' || user?.role === 'AGENCY' || user?.role === 'CORPORATE') {
            const subItems = [];
            if (user?.role === 'SALES') {
                subItems.push({ id: 'agency-dashboard', label: 'Dashboard', path: '/agency-dashboard' });
                subItems.push({ id: 'agency-list', label: 'Agencies', path: '/agencies/list' });
                subItems.push({ id: 'top-up-mgmt', label: 'Top up Log', path: '/agencies/top-up' });
                subItems.push({ id: 'global-commission', label: 'Global Commission', path: '/agencies/commission-config' });
                subItems.push({ id: 'all-agencies-docs', label: 'Global Document Management', path: '/agencies/all-documents' });
            }
            if (user?.role === 'AGENCY' || user?.role === 'CORPORATE') {
                subItems.push({ id: 'agency-portal', label: 'Agency Portal', path: '/agency-portal' });
            }
            if (subItems.length > 0) {
                items.push({
                    id: 'agencies',
                    label: user?.role === 'SALES' ? 'Agencies & Corps' : 'My Portal',
                    icon: Briefcase,
                    subItems
                });
            }
            if (user?.role === 'AGENCY' || user?.role === 'CORPORATE') {
                items.push({ id: 'agent-profile', label: 'Agent Profile', icon: User, path: '/agent-profile' });
                items.push({ id: 'agent-top-up', label: 'Top up', icon: Wallet, path: '/agent-top-up' });
            }
        }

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

    const roleColor = {
        ADMIN: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
        SALES: 'bg-indigo-400/20 text-indigo-200 border-indigo-400/30',
        AGENCY: 'bg-violet-400/20 text-violet-200 border-violet-400/30',
        CORPORATE: 'bg-cyan-400/20 text-cyan-200 border-cyan-400/30',
    };

    const topNavLinks = ['Inventory', 'Pricing', 'Sales', 'FFP', 'Reports', 'Docs', 'Support'];
    // Sibling PSS modules, each on its own port of the host this page was opened on (works over Wi-Fi too).
    const MODULE_PORTS = { Inventory: 5173, Pricing: 5175, FFP: 5176 };

    return (
        <>
            <div className="fixed top-0 left-0 right-0 z-50">
                {/* ── Top Header Bar ── */}
                <div
                    className="header-dark relative flex items-center justify-between px-4 h-12 min-w-0"
                    style={{ background: 'var(--header-gradient)' }}
                >
                    {/* Left: Logo + Nav */}
                    <div className="flex items-center gap-4 min-w-0 flex-shrink-0">
                        {/* Logo */}
                        <div className="flex items-center gap-2 flex-shrink-0">
                            <div className="w-7 h-7 rounded-lg bg-white/15 flex items-center justify-center">
                                <Plane size={14} className="text-white fill-white rotate-[-45deg]" />
                            </div>
                            <div className="leading-tight">
                                <div className="text-white font-bold text-sm tracking-wide">USBA</div>
                                <div className="text-white/50 text-[9px] tracking-[0.2em] -mt-0.5">PSS PORTAL</div>
                            </div>
                        </div>

                        {/* Separator */}
                        <div className="w-px h-5 bg-white/15 hidden md:block xl:hidden flex-shrink-0" />

                        {/* Top Nav: centred on the bar (as in Pricing and FFP) when there is room, else next to the logo */}
                        <nav className="hidden md:flex items-center gap-0.5 text-xs font-medium xl:absolute xl:left-1/2 xl:top-1/2 xl:-translate-x-1/2 xl:-translate-y-1/2">
                            {topNavLinks.map(link => (
                                <button
                                    key={link}
                                    onClick={() => {
                                        if (MODULE_PORTS[link]) window.location.href = `${window.location.protocol}//${window.location.hostname}:${MODULE_PORTS[link]}`;
                                        if (link === 'Docs') navigate('/documentation');
                                        if (link === 'Support') navigate('/support');
                                    }}
                                    className={`relative whitespace-nowrap px-3 py-1.5 transition-all duration-150 ${(link === 'Docs' && location.pathname === '/documentation') || (link === 'Support' && location.pathname === '/support')
                                            ? 'nav-active-pill text-white font-semibold'
                                            : link === 'Sales' && !['/documentation', '/support'].includes(location.pathname)
                                                ? 'nav-active-pill text-white font-semibold'
                                                : 'text-white/60 hover:text-white hover:bg-white/10'
                                        }`}
                                >
                                    {link}
                                    {((link === 'Docs' && location.pathname === '/documentation') ||
                                        (link === 'Support' && location.pathname === '/support') ||
                                        (link === 'Sales' && !['/documentation', '/support'].includes(location.pathname))) && (
                                            <div className="nav-active-bar" />
                                        )}
                                </button>
                            ))}
                            <button className="whitespace-nowrap px-3 py-1.5 rounded-md text-white/60 hover:text-white hover:bg-white/10 hidden lg:inline transition-all">
                                Administration
                            </button>
                        </nav>
                    </div>

                    {/* Right: Actions */}
                    <div className="flex items-center gap-1 flex-shrink-0">
                        <button className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors">
                            <Search size={15} />
                        </button>

                        {/* Notification bell */}
                        <div className="relative">
                            <button
                                onClick={() => setShowNotifications(p => !p)}
                                className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors relative"
                            >
                                <Bell size={15} />
                                <span className="absolute top-0.5 right-0.5 w-2 h-2 bg-rose-400 rounded-full border border-[var(--primary-dark)]" />
                            </button>
                            {showNotifications && (
                                <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-[var(--border)] z-50 animate-slide-down overflow-hidden">
                                    <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between">
                                        <span className="text-xs font-bold text-[var(--text-main)] uppercase tracking-wide">Notifications</span>
                                        <span className="text-[10px] text-[var(--primary-bright)] font-semibold cursor-pointer hover:underline">Mark all read</span>
                                    </div>
                                    {[
                                        { title: 'Time limit expiring', desc: 'PNR #AB1234 expires in 2 hours', time: '5m ago', dot: 'bg-rose-500' },
                                        { title: 'New booking created', desc: 'DAC → DXB — 2 passengers', time: '18m ago', dot: 'bg-indigo-500' },
                                        { title: 'Ticket issued', desc: 'PNR #XY9012 successfully ticketed', time: '1h ago', dot: 'bg-emerald-500' },
                                    ].map((n, i) => (
                                        <div key={i} className="flex items-start gap-3 px-4 py-3 hover:bg-[var(--primary-light)] transition-colors cursor-pointer border-b border-[var(--border)] last:border-0">
                                            <div className={`w-2 h-2 mt-1.5 rounded-full flex-shrink-0 ${n.dot}`} />
                                            <div className="min-w-0">
                                                <div className="text-xs font-semibold text-[var(--text-main)]">{n.title}</div>
                                                <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 truncate">{n.desc}</div>
                                                <div className="text-[10px] text-[var(--text-muted)] mt-1">{n.time}</div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Cart */}
                        <button
                            onClick={() => navigate('/', { state: { targetPage: 'cart' } })}
                            className="relative p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                            title="Cart"
                        >
                            <ShoppingCart size={15} />
                            {cartItems.length > 0 && (
                                <span className="absolute -top-0.5 -right-0.5 flex items-center justify-center min-w-[14px] h-[14px] px-0.5 rounded-full bg-rose-400 text-white text-[9px] font-bold leading-none">
                                    {cartItems.length}
                                </span>
                            )}
                        </button>

                        <button className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors hidden md:flex">
                            <Settings size={15} />
                        </button>

                        {/* Divider */}
                        <div className="w-px h-5 bg-white/15 mx-1 flex-shrink-0" />

                        {/* User */}
                        <div className="flex items-center gap-2">
                            <div className="text-right hidden sm:block">
                                <div className="text-white text-xs font-semibold leading-tight">{user?.name || 'User'}</div>
                                <div className="text-white/50 text-[10px] leading-tight">{user?.role || 'Manager'}</div>
                            </div>
                            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-400 to-indigo-500 flex items-center justify-center text-[11px] font-bold text-white ring-2 ring-white/20 flex-shrink-0">
                                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                            </div>
                            <button
                                onClick={handleLogout}
                                className="p-1.5 rounded-lg text-white/50 hover:text-rose-300 hover:bg-white/10 transition-colors"
                                title="Logout"
                            >
                                <LogOut size={14} />
                            </button>
                        </div>
                    </div>
                </div>
                {showSalesActions && (
                    <div className="px-4 py-1.5 flex items-center gap-2 border-b border-white/15 transition-all duration-250" style={{ background: 'var(--primary-dark)', marginLeft: drawerWidth }}>
                        <button className="px-3 py-1 bg-white/15 text-white text-[11px] font-semibold rounded-md">New PNR</button>
                        <button
                            onClick={onQuickSale}
                            className="px-3 py-1 text-white/60 hover:bg-white/10 hover:text-white text-[11px] font-semibold rounded-md transition-colors flex items-center gap-1.5"
                        >
                            <Zap size={11} /> Quick Sales
                        </button>
                    </div>
                )}
            </div>

            {/* ── Sidebar Drawer ── */}
            <aside
                className="sidebar-dark fixed left-0 z-40 transition-all duration-250 flex flex-col"
                style={{ top: headerOffset, width: drawerWidth, height: `calc(100vh - ${headerOffset}px)` }}
            >
                {/* Drawer header */}
                <div className={`h-11 flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'} px-3 border-b border-white/10`}>
                    {!isCollapsed && (
                        <span className="text-[10px] font-bold text-white/40 uppercase tracking-[0.18em]">Modules</span>
                    )}
                    <button
                        onClick={() => setIsCollapsed(prev => !prev)}
                        className="p-1 rounded-md text-white/40 hover:text-white hover:bg-white/10 transition-colors"
                        aria-label={isCollapsed ? 'Expand' : 'Collapse'}
                    >
                        {isCollapsed ? <ChevronsRight size={15} /> : <ChevronsLeft size={15} />}
                    </button>
                </div>

                {/* Nav items */}
                <nav className="flex-1 overflow-y-auto p-2 space-y-0.5" style={{ scrollbarWidth: 'none' }}>
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const hasSubItems = !!item.subItems;
                        const isExpanded = expandedMenus[item.id];
                        const isActive = item.id === activeTab ||
                            item.path === location.pathname ||
                            (hasSubItems && item.subItems.some(sub => sub.path === location.pathname));

                        return (
                            <div key={item.id}>
                                <button
                                    onClick={() => handleNavigation(item)}
                                    title={isCollapsed ? item.label : undefined}
                                    className={`nav-item ${isActive ? 'active' : ''} ${isCollapsed ? 'justify-center px-0' : ''}`}
                                >
                                    <Icon size={15} className="flex-shrink-0" />
                                    {!isCollapsed && (
                                        <>
                                            <span className="flex-1 text-left truncate">{item.label}</span>
                                            {hasSubItems && (
                                                isExpanded
                                                    ? <ChevronDown size={12} className="flex-shrink-0 opacity-60" />
                                                    : <ChevronRight size={12} className="flex-shrink-0 opacity-60" />
                                            )}
                                        </>
                                    )}
                                </button>

                                {!isCollapsed && hasSubItems && isExpanded && (
                                    <div className="ml-6 mt-0.5 space-y-0.5 border-l border-white/10 pl-3">
                                        {item.subItems.map(subItem => (
                                            <button
                                                key={subItem.id}
                                                onClick={() => subItem.path !== '#' ? navigate(subItem.path) : null}
                                                className={`w-full flex items-center justify-between px-2 py-1.5 rounded-md text-[11px] transition-colors ${location.pathname === subItem.path && subItem.path !== '#'
                                                        ? 'text-white font-semibold bg-white/10'
                                                        : 'text-white/50 hover:text-white/80 hover:bg-white/5'
                                                    }`}
                                                title={subItem.label}
                                            >
                                                <div className="flex items-center gap-1.5 overflow-hidden">
                                                    {/* Color indicator box matching the reference image */}
                                                    <div className={`w-2 h-2 flex-shrink-0 ${subItem.count > 0 ? 'bg-orange-500' : 'bg-emerald-500'}`}></div>
                                                    <span className="truncate">{subItem.label}</span>
                                                </div>
                                                {subItem.count !== undefined && (
                                                    <span className={`px-1 py-0.5 ml-2 text-right ${subItem.count > 0
                                                            ? 'text-white font-medium'
                                                            : 'text-white/50'
                                                        }`}>
                                                        {subItem.count}
                                                    </span>
                                                )}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </nav>

                {/* Other Section (Matching the Image) */}
                <div className="mt-4 px-3 mb-2">
                    <button
                        onClick={() => navigate('/support')}
                        className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-all ${location.pathname === '/support' ? 'bg-white/15 text-white font-semibold' : 'text-white/40 hover:text-white/80 hover:bg-white/5'}`}
                    >
                        <LifeBuoy size={16} />
                        {!isCollapsed && <span className="text-[11.5px]">Support</span>}
                    </button>
                </div>

                {/* Bottom: user chip */}
                {!isCollapsed && (
                    <div className="p-3 border-t border-white/10">
                        <div className="flex items-center gap-2 bg-white/8 rounded-lg px-3 py-2.5">
                            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-violet-400 to-indigo-500 flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0">
                                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="text-white text-[11px] font-semibold truncate leading-tight">{user?.name || 'User'}</div>
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border leading-none ${roleColor[user?.role] || 'bg-white/10 text-white/50 border-white/10'}`}>
                                    {user?.role || 'USER'}
                                </span>
                            </div>
                            <button onClick={handleLogout} className="text-white/30 hover:text-rose-300 transition-colors flex-shrink-0">
                                <LogOut size={13} />
                            </button>
                        </div>
                    </div>
                )}
            </aside>

        </>
    );
};

export default Header;
