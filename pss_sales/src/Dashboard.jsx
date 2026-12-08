import React, { useState, useEffect, useMemo } from 'react';
import Header from './components/Header';
import {
    ArrowUpRight, Calendar, FilePlus2, Plane,
    TerminalSquare, TrendingUp, Ticket, DollarSign, MapPin, Activity,
    Users, Radar, XCircle
} from 'lucide-react';
import {
    ResponsiveContainer, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
    XAxis, YAxis, Tooltip, CartesianGrid,
} from 'recharts';
import { useAuth } from './utils/AuthContext';
import { hasPermission, PERMISSIONS, hasFeatureAccess, FEATURES } from './utils/auth';
import { getPnrsWithRbac } from './services/api';

const STATUS_COLORS = {
    TICKETED: '#10b981',
    Issued: '#10b981',
    CONFIRMED: '#6366f1',
    BOOKED: '#6366f1',
    PENDING: '#f59e0b',
    CANCELLED: '#f43f5e',
    REFUNDED: '#94a3b8',
    PARTIALLY_REFUNDED: '#fb923c',
};
const MONTH_LABELS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

const money = (n) => {
    if (!n) return '0';
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
    return Math.round(n).toLocaleString('en-US');
};

const timeAgo = (iso) => {
    if (!iso) return '';
    const diffMs = Date.now() - new Date(iso).getTime();
    const min = Math.floor(diffMs / 60000);
    if (min < 1) return 'just now';
    if (min < 60) return `${min}m ago`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr}h ago`;
    const days = Math.floor(hr / 24);
    if (days < 30) return `${days}d ago`;
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const Dashboard = ({ onNewPnr, onQuickSale, onPnrWithoutTicket, onSearchClick, onBookingClick, onCashboxClick, onCustomerProfilesClick, onCrmTrackingClick }) => {
    const { user } = useAuth();
    const [pnrs, setPnrs] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let mounted = true;
        getPnrsWithRbac(user).then((data) => {
            if (mounted) { setPnrs(data || []); setLoading(false); }
        }).catch(() => { if (mounted) setLoading(false); });
        return () => { mounted = false; };
    }, [user]);

    // ── Real, project-derived metrics ───────────────────────────────────────
    const insights = useMemo(() => {
        const activeStatuses = new Set(['TICKETED', 'Issued', 'CONFIRMED', 'BOOKED', 'PENDING', 'PARTIALLY_REFUNDED']);
        const revenuePnrs = pnrs.filter((p) => activeStatuses.has(p.status));
        const revenue = revenuePnrs.reduce((sum, p) => sum + (Number(String(p.totalAmount || 0).replace(/,/g, '')) || 0), 0);
        const avgFare = revenuePnrs.length ? revenue / revenuePnrs.length : 0;

        const statusCounts = {};
        pnrs.forEach((p) => { statusCounts[p.status] = (statusCounts[p.status] || 0) + 1; });
        const statusBreakdown = Object.entries(statusCounts)
            .map(([status, value]) => ({ name: status.replace(/_/g, ' '), value, color: STATUS_COLORS[status] || '#94a3b8' }))
            .sort((a, b) => b.value - a.value);

        const routeAgg = {};
        pnrs.forEach((p) => {
            if (!p.route) return;
            if (!routeAgg[p.route]) routeAgg[p.route] = { route: p.route, pnrs: 0, revenue: 0 };
            routeAgg[p.route].pnrs += 1;
            routeAgg[p.route].revenue += Number(String(p.totalAmount || 0).replace(/,/g, '')) || 0;
        });
        const topRoutes = Object.values(routeAgg).sort((a, b) => b.revenue - a.revenue).slice(0, 5);

        const monthAgg = {};
        pnrs.forEach((p) => {
            if (!p.createdAt) return;
            const key = p.createdAt.slice(0, 7);
            if (!monthAgg[key]) monthAgg[key] = { key, bookings: 0, revenue: 0 };
            monthAgg[key].bookings += 1;
            monthAgg[key].revenue += Number(String(p.totalAmount || 0).replace(/,/g, '')) || 0;
        });
        const monthlyTrend = Object.values(monthAgg)
            .sort((a, b) => a.key.localeCompare(b.key))
            .slice(-6)
            .map((m) => ({ ...m, label: MONTH_LABELS[parseInt(m.key.slice(5, 7), 10) - 1] }));
        const latestMonth = monthlyTrend[monthlyTrend.length - 1];
        const priorMonth = monthlyTrend[monthlyTrend.length - 2];
        const monthDelta = latestMonth && priorMonth && priorMonth.bookings
            ? Math.round(((latestMonth.bookings - priorMonth.bookings) / priorMonth.bookings) * 100)
            : null;

        const activity = pnrs
            .flatMap((p) => (p.bookingHistory || []).map((h) => ({ ...h, pnr: p.pnr })))
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
            .slice(0, 6);
        const recentActivity = activity.length ? activity : pnrs
            .slice()
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .slice(0, 6)
            .map((p) => ({ action: 'PNR created', description: p.route || p.pnr, pnr: p.pnr, timestamp: p.createdAt }));

        const issued = statusCounts.TICKETED || 0;
        const awaitingTicketing = (statusCounts.BOOKED || 0) + (statusCounts.CONFIRMED || 0) + (statusCounts.PENDING || 0);
        const cancelledOrRefunded = (statusCounts.CANCELLED || 0) + (statusCounts.REFUNDED || 0) + (statusCounts.PARTIALLY_REFUNDED || 0);

        return {
            total: pnrs.length, revenue, avgFare, statusBreakdown, topRoutes, monthlyTrend,
            latestMonth, monthDelta, recentActivity, issued, awaitingTicketing, cancelledOrRefunded,
            topRoute: topRoutes[0] || null,
        };
    }, [pnrs]);

    const stats = [
        { label: 'Total Bookings', value: loading ? '—' : insights.total.toLocaleString(), meta: `${insights.issued} ticketed`, icon: Plane },
        { label: insights.latestMonth ? `Bookings — ${insights.latestMonth.label}` : 'Bookings This Month', value: loading ? '—' : (insights.latestMonth?.bookings ?? 0).toLocaleString(), meta: insights.monthDelta === null ? 'vs prior month n/a' : `${insights.monthDelta >= 0 ? '+' : ''}${insights.monthDelta}% vs prior month`, icon: Calendar },
        { label: 'Total Revenue (BDT)', value: loading ? '—' : money(insights.revenue), meta: `across ${insights.total} bookings`, icon: DollarSign },
        { label: 'Avg. Fare (BDT)', value: loading ? '—' : money(insights.avgFare), meta: 'per revenue-generating PNR', icon: TrendingUp },
    ];

    const quickActions = [
        hasPermission(user, PERMISSIONS.CREATE_PNR) || hasFeatureAccess(user, FEATURES.CREATE_BOOKING)
            ? { label: 'New Booking', sub: 'Start a new booking flow', icon: Plane, action: onNewPnr }
            : null,
        hasPermission(user, PERMISSIONS.CREATE_PNR) || hasFeatureAccess(user, FEATURES.CREATE_BOOKING)
            ? { label: 'PNR Without Ticket', sub: 'Create PNR without ticketing', icon: FilePlus2, action: onPnrWithoutTicket }
            : null,
        hasFeatureAccess(user, FEATURES.VIEW_CUSTOMERS) && onCustomerProfilesClick
            ? { label: 'Customer Profiles', sub: 'Look up or create a customer', icon: Users, action: onCustomerProfilesClick }
            : null,
        hasFeatureAccess(user, FEATURES.CRM_TRACKING) && onCrmTrackingClick
            ? { label: 'CRM Tracking', sub: 'Follow up on leads & contacts', icon: Radar, action: onCrmTrackingClick }
            : null,
        hasPermission(user, PERMISSIONS.MANAGE_CASHBOX) || hasFeatureAccess(user, FEATURES.MANAGE_CASHBOX)
            ? { label: 'Cashbox', sub: 'Manage payments & transactions', icon: DollarSign, action: onCashboxClick }
            : null,
        hasPermission(user, PERMISSIONS.MANAGE_CASHBOX) || hasFeatureAccess(user, FEATURES.QUICK_SALE_TERMINAL)
            ? { label: 'Quick Sales', sub: 'Open command terminal', icon: TerminalSquare, action: onQuickSale }
            : null,
    ].filter(Boolean);

    const glanceItems = [
        { label: 'Issued Tickets', value: insights.issued, icon: Ticket, color: 'text-emerald-500', bg: 'bg-emerald-50' },
        { label: 'Awaiting Ticketing', value: insights.awaitingTicketing, icon: Activity, color: 'text-amber-500', bg: 'bg-amber-50' },
        { label: 'Cancelled / Refunded', value: insights.cancelledOrRefunded, icon: XCircle, color: 'text-rose-500', bg: 'bg-rose-50' },
        { label: 'Top Route', value: insights.topRoute ? insights.topRoute.route.replace('-', ' → ') : '—', icon: MapPin, color: 'text-indigo-500', bg: 'bg-indigo-50' },
    ];

    return (
        <div className="min-h-screen bg-[var(--bg-page)] theme-container">
            <div className="theme-ambient"><span /><span /><span /></div>
            <Header onSearchClick={onSearchClick} onBookingClick={onBookingClick} onCashboxClick={onCashboxClick} activeTab="booking" />

            <main className="container relative z-10 pb-6 pt-4">
                {/* Stats grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mb-4">
                    {stats.map((item, idx) => {
                        const Icon = item.icon;
                        const statGradient = `var(--card-stat-${idx + 1})`;
                        const isPositive = !item.meta.includes('-') || item.meta.includes('n/a');
                        return (
                            <div key={item.label} className="card p-3.5 flex items-center gap-3 group hover:shadow-[var(--shadow-lg)] transition-all duration-300 relative overflow-hidden" style={{ background: statGradient, border: 'none' }}>
                                {/* Subtle inner glow/border line from index.tsx */}
                                <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/40 to-transparent"></div>

                                <div className={`w-9 h-9 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center shadow-md flex-shrink-0 group-hover:scale-105 transition-transform`}>
                                    <Icon size={16} className="text-white" />
                                </div>
                                <div className="min-w-0">
                                    <div className="text-[10px] font-bold text-white/70 uppercase tracking-wide leading-none mb-1">{item.label}</div>
                                    <div className="text-xl font-black text-white leading-none">{item.value}</div>
                                    <div className="flex items-center gap-1.5 mt-1.5">
                                        <div className="flex shrink-0 items-center bg-black/10 backdrop-blur-sm py-0.5 px-1.5 rounded-full">
                                            <span className={`text-[9px] font-bold ${isPositive ? 'text-emerald-300' : 'text-rose-300'}`}>
                                                {item.meta.split(' ')[0]}
                                            </span>
                                        </div>
                                        <span className="text-white/50 text-[9px] truncate">{item.meta.split(' ').slice(1).join(' ')}</span>
                                    </div>
                                </div>

                                {/* Background decoration circle */}
                                <div className="absolute -right-4 -bottom-4 w-16 h-16 bg-white/5 rounded-full group-hover:scale-150 transition-transform duration-700"></div>
                            </div>
                        );
                    })}
                </div>

                {/* Main content */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

                    {/* Quick Actions */}
                    <div className="lg:col-span-2 card p-4">
                        <div className="flex items-center justify-between mb-3">
                            <h2 className="text-sm font-black text-[var(--text-main)] uppercase tracking-wide">Quick Actions</h2>
                            <span className="text-[10px] text-[var(--text-muted)]">Select a module to begin</span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {quickActions.map((a) => {
                                const Icon = a.icon;
                                return (
                                    <button
                                        key={a.label}
                                        onClick={a.action}
                                        className="quick-action-btn group text-left p-3 rounded-xl relative overflow-hidden flex flex-col gap-2"
                                    >
                                        <div className="icon-box w-8 h-8 rounded-lg flex items-center justify-center shadow-sm flex-shrink-0">
                                            <Icon size={15} />
                                        </div>
                                        <div className="min-w-0">
                                            <div className="text-xs font-bold transition-colors truncate">{a.label}</div>
                                            <div className="sub-text text-[10.5px] transition-colors truncate">{a.sub}</div>
                                        </div>

                                        <div className="absolute -right-6 -bottom-6 w-16 h-16 bg-white/10 rounded-full blur-xl opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Booking Status at a Glance */}
                    <div className="card p-4">
                        <h2 className="text-sm font-black text-[var(--text-main)] uppercase tracking-wide mb-3">Booking Status</h2>
                        <div className="space-y-2">
                            {glanceItems.map(g => {
                                const Icon = g.icon;
                                return (
                                    <div key={g.label} className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)]">
                                        <div className={`w-7 h-7 rounded-lg ${g.bg} ${g.color} flex items-center justify-center flex-shrink-0`}>
                                            <Icon size={13} />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="text-[10px] text-[var(--text-muted)] uppercase tracking-wide">{g.label}</div>
                                            <div className="text-sm font-bold text-[var(--text-main)] truncate">{g.value}</div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Bookings & Revenue Trend */}
                    <div className="lg:col-span-2 card p-4">
                        <div className="flex items-center justify-between mb-2.5">
                            <h2 className="text-sm font-black text-[var(--text-main)] uppercase tracking-wide">Bookings & Revenue Trend</h2>
                            <span className="text-[10px] text-[var(--text-muted)]">Last {insights.monthlyTrend.length || 0} months</span>
                        </div>
                        {insights.monthlyTrend.length ? (
                            <ResponsiveContainer width="100%" height={170}>
                                <AreaChart data={insights.monthlyTrend} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="revGradient" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.2)" />
                                    <XAxis dataKey="label" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                                    <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} width={64} tickFormatter={money} />
                                    <Tooltip
                                        formatter={(value, name) => name === 'revenue' ? [`BDT ${money(value)}`, 'Revenue'] : [value, 'Bookings']}
                                        contentStyle={{ fontSize: 12, borderRadius: 8 }}
                                    />
                                    <Area type="monotone" dataKey="revenue" stroke="#6366f1" strokeWidth={2} fill="url(#revGradient)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        ) : (
                            <div className="h-[170px] flex items-center justify-center text-sm text-[var(--text-muted)]">No booking history yet.</div>
                        )}
                    </div>

                    {/* Status breakdown donut */}
                    <div className="card p-4">
                        <h2 className="text-sm font-black text-[var(--text-main)] uppercase tracking-wide mb-2.5">Status Mix</h2>
                        {insights.statusBreakdown.length ? (
                            <>
                                <ResponsiveContainer width="100%" height={130}>
                                    <PieChart>
                                        <Pie data={insights.statusBreakdown} dataKey="value" nameKey="name" innerRadius={36} outerRadius={58} paddingAngle={2}>
                                            {insights.statusBreakdown.map((s) => <Cell key={s.name} fill={s.color} />)}
                                        </Pie>
                                        <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                                    </PieChart>
                                </ResponsiveContainer>
                                <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1.5 justify-center">
                                    {insights.statusBreakdown.map((s) => (
                                        <div key={s.name} className="flex items-center gap-1.5 text-[10px] text-[var(--text-secondary)]">
                                            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: s.color }} />
                                            {s.name} ({s.value})
                                        </div>
                                    ))}
                                </div>
                            </>
                        ) : (
                            <div className="h-[130px] flex items-center justify-center text-sm text-[var(--text-muted)]">No data yet.</div>
                        )}
                    </div>

                    {/* Top Routes chart */}
                    <div className="lg:col-span-2 card overflow-hidden">
                        <div className="px-4 py-2.5 border-b border-[var(--border)] flex items-center justify-between">
                            <h2 className="text-sm font-black text-[var(--text-main)] uppercase tracking-wide">Top Routes by Revenue</h2>
                            <span className="text-[10px] text-[var(--text-muted)]">Top {insights.topRoutes.length || 0}</span>
                        </div>
                        <div className="p-3">
                            {insights.topRoutes.length ? (
                                <ResponsiveContainer width="100%" height={190}>
                                    <BarChart data={insights.topRoutes} margin={{ top: 10, right: 10, left: 0, bottom: 0 }} barCategoryGap="30%">
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.2)" />
                                        <XAxis dataKey="route" tick={{ fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
                                        <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} width={56} tickFormatter={money} />
                                        <Tooltip
                                            formatter={(value, name) => name === 'revenue' ? [`BDT ${money(value)}`, 'Revenue'] : [value, 'PNRs']}
                                            contentStyle={{ fontSize: 12, borderRadius: 8 }}
                                        />
                                        <Bar dataKey="revenue" radius={[6, 6, 0, 0]} fill="#10b981" maxBarSize={48} />
                                    </BarChart>
                                </ResponsiveContainer>
                            ) : (
                                <div className="py-8 text-center text-sm text-[var(--text-muted)]">No route data yet.</div>
                            )}
                        </div>
                    </div>

                    {/* Activity feed */}
                    <div className="card overflow-hidden">
                        <div className="py-2.5 px-4" style={{ background: 'var(--card-header-dark, var(--primary-mid))' }}>
                            <h2 className="text-[11px] font-bold text-white uppercase tracking-wider">Recent Activity</h2>
                        </div>
                        <div className="p-4 space-y-2.5">
                            {insights.recentActivity.length ? insights.recentActivity.map((a, i) => (
                                <div key={i} className="flex items-start gap-3 text-[11px]">
                                    <div className={`w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0`} style={{ background: STATUS_COLORS[a.type] || '#6366f1' }} />
                                    <div className="flex-1 min-w-0">
                                        <div className="font-bold text-[var(--text-main)] leading-tight">{a.action}</div>
                                        <div className="text-[var(--text-secondary)] mt-0.5 truncate">{a.description || a.pnr} {a.pnr && a.description ? `· PNR ${a.pnr}` : ''}</div>
                                    </div>
                                    <span className="text-[var(--text-muted)] text-[10px] flex-shrink-0">{timeAgo(a.timestamp)}</span>
                                </div>
                            )) : (
                                <div className="text-sm text-[var(--text-muted)]">No recent activity.</div>
                            )}
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default Dashboard;
