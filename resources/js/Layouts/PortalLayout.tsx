import React, { useState } from 'react';
import { Link, usePage, router } from '@inertiajs/react';
import { PageProps } from '@/types';
import { CuriaFooter } from '@/Components/CuriaFooter';
import {
    BookOpen,
    FileCheck,
    Calendar,
    Shield,
    LogOut,
    User as UserIcon,
    Users,
    UserCheck,
    Church,
    Clock,
    FileText,
    PlusCircle,
    CheckCircle2,
    AlertCircle,
    Settings,
    Menu,
    X,
    LayoutDashboard,
    ChevronRight,
    Receipt,
} from 'lucide-react';

interface PortalLayoutProps {
    children: React.ReactNode;
    title?: string;
    subtitle?: string;
    activeTab?: 'dashboard' | 'records' | 'certificates' | 'certificate_templates' | 'certificate_services' | 'schedules' | 'schedules_calendar' | 'schedules_settings' | 'ledger' | 'clergy' | 'users' | 'audit' | 'analytics' | 'portal' | 'portal_request' | 'portal_schedule' | 'account_settings';
}

export const PortalLayout: React.FC<PortalLayoutProps> = ({ children, title, subtitle, activeTab }) => {
    const page = usePage<PageProps>();
    const { auth, flash, curia, inactivityTimeoutMinutes = 5 } = page.props;
    const user = auth.user;
    const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
    const [flashVisible, setFlashVisible] = useState(Boolean(flash?.success || flash?.error));
    const [inactivityWarningOpen, setInactivityWarningOpen] = useState(false);
    const [remainingSeconds, setRemainingSeconds] = useState(60);
    const [keepingAlive, setKeepingAlive] = useState(false);
    const lastActivityRef = React.useRef<number>(Date.now());
    const warningOpenRef = React.useRef<boolean>(false);
    const autoLoggedOutRef = React.useRef<boolean>(false);

    const handleLogout = (e: React.FormEvent) => {
        e.preventDefault();
        router.post('/logout', {}, {
            onFinish: () => {
                window.location.replace('/login');
            },
        });
    };

    const handleExitToLanding = (e: React.MouseEvent) => {
        e.preventDefault();
        router.post('/logout', { redirect: '/' }, {
            onFinish: () => {
                window.location.replace('/');
            },
        });
    };

    React.useEffect(() => {
        if (!user) {
            window.location.replace('/login');
        }
    }, [user]);

    React.useEffect(() => {
        if (!flash?.success && !flash?.error) {
            setFlashVisible(false);
            return;
        }

        setFlashVisible(true);
        const timeout = window.setTimeout(() => setFlashVisible(false), 6000);

        return () => window.clearTimeout(timeout);
    }, [flash, page.url]);

    React.useEffect(() => {
        warningOpenRef.current = inactivityWarningOpen;
    }, [inactivityWarningOpen]);

    React.useEffect(() => {
        if (!user) {
            return;
        }

        const timeoutMs = Math.max(1, inactivityTimeoutMinutes) * 60 * 1000;
        const warningLeadMs = Math.min(60_000, Math.floor(timeoutMs / 2));

        const recordActivity = () => {
            if (!warningOpenRef.current) {
                lastActivityRef.current = Date.now();
            }
        };

        const events: Array<keyof WindowEventMap> = ['mousemove', 'keydown', 'mousedown', 'scroll', 'touchstart'];
        events.forEach((evt) => window.addEventListener(evt, recordActivity, { passive: true }));

        const interval = window.setInterval(() => {
            const elapsed = Date.now() - lastActivityRef.current;

            if (elapsed >= timeoutMs) {
                if (!autoLoggedOutRef.current) {
                    autoLoggedOutRef.current = true;
                    setInactivityWarningOpen(false);
                    router.post('/logout', {}, {
                        onFinish: () => {
                            window.location.replace('/login');
                        },
                    });
                }
                return;
            }

            if (elapsed >= timeoutMs - warningLeadMs) {
                setInactivityWarningOpen(true);
                setRemainingSeconds(Math.max(1, Math.ceil((timeoutMs - elapsed) / 1000)));
            }
        }, 1000);

        return () => {
            events.forEach((evt) => window.removeEventListener(evt, recordActivity));
            window.clearInterval(interval);
        };
    }, [user, inactivityTimeoutMinutes]);

    const handleStaySignedIn = async () => {
        setKeepingAlive(true);
        try {
            const csrfToken = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content || '';
            await fetch('/session/keep-alive', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': csrfToken,
                },
                credentials: 'same-origin',
            });
            lastActivityRef.current = Date.now();
            setInactivityWarningOpen(false);
        } finally {
            setKeepingAlive(false);
        }
    };

    const isStaff = user?.is_staff ?? false;
    const isAdmin = user?.is_admin || user?.role === 'admin';

    // Navigation links helper
    const renderNavLinks = (onItemClick?: () => void) => {
        const linkClass = (isActive: boolean) =>
            `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                isActive
                    ? 'bg-amber-400/15 text-amber-300 font-bold border-l-4 border-amber-400 pl-3 shadow-2xs'
                    : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
            }`;

        if (isStaff) {
            return (
                <div className="space-y-6">
                    <div>
                        <div className="px-3.5 mb-2 text-xs uppercase font-bold tracking-wide text-slate-300">
                            Canonical Administration
                        </div>
                        <nav className="space-y-1">
                            <Link
                                href="/dashboard"
                                onClick={onItemClick}
                                className={linkClass(activeTab === 'dashboard')}
                            >
                                <LayoutDashboard className="w-4 h-4 shrink-0 text-amber-400" />
                                <span>Dashboard</span>
                            </Link>

                            <Link
                                href="/records"
                                onClick={onItemClick}
                                className={linkClass(activeTab === 'records')}
                            >
                                <BookOpen className="w-4 h-4 shrink-0 text-amber-400" />
                                <span>Canonical Records</span>
                            </Link>

                            {!isAdmin && (
                                <>
                                    <Link
                                        href="/certificate-templates"
                                        onClick={onItemClick}
                                        className={linkClass(
                                            activeTab === 'certificate_templates' ||
                                            activeTab === 'certificates' ||
                                            activeTab === 'certificate_services'
                                        )}
                                    >
                                        <FileCheck className="w-4 h-4 shrink-0 text-amber-400" />
                                        <span>Certificate Services</span>
                                    </Link>

                                    <Link
                                        href="/schedules"
                                        onClick={onItemClick}
                                        className={linkClass(activeTab === 'schedules' || activeTab === 'schedules_calendar' || activeTab === 'schedules_settings')}
                                    >
                                        <Calendar className="w-4 h-4 shrink-0 text-amber-400" />
                                        <span>Sacrament Schedules</span>
                                    </Link>

                                    <Link
                                        href="/ledger"
                                        onClick={onItemClick}
                                        className={linkClass(activeTab === 'ledger')}
                                    >
                                        <Receipt className="w-4 h-4 shrink-0 text-amber-400" />
                                        <span>Parish Ledger</span>
                                    </Link>
                                </>
                            )}
                        </nav>
                    </div>

                    <div>
                        <div className="px-3.5 mb-2 text-xs uppercase font-bold tracking-wide text-slate-300">
                            Diocesan Directories
                        </div>
                        <nav className="space-y-1">
                            <Link
                                href="/clergy"
                                onClick={onItemClick}
                                className={linkClass(activeTab === 'clergy')}
                            >
                                <Users className="w-4 h-4 shrink-0 text-amber-400" />
                                <span>Clergy Directory</span>
                            </Link>

                             {user?.is_archdiocese_wide && (
                                <>
                                    <Link
                                        href="/users"
                                        onClick={onItemClick}
                                        className={linkClass(activeTab === 'users')}
                                    >
                                        <UserCheck className="w-4 h-4 shrink-0 text-amber-400" />
                                        <span>Accounts Management</span>
                                    </Link>
                                    <Link
                                        href="/audit"
                                        onClick={onItemClick}
                                        className={linkClass(activeTab === 'audit')}
                                    >
                                        <Shield className="w-4 h-4 shrink-0 text-amber-400" />
                                        <span>Audit Trail (RA 10173)</span>
                                    </Link>
                                </>
                            )}
                        </nav>
                    </div>

                    <div>
                        <div className="px-3.5 mb-2 text-xs uppercase font-bold tracking-wide text-slate-300">
                            My Account
                        </div>
                        <nav className="space-y-1">
                            <Link
                                href="/account/settings"
                                onClick={onItemClick}
                                className={linkClass(activeTab === 'account_settings')}
                            >
                                <Settings className="w-4 h-4 shrink-0 text-amber-400" />
                                <span>Account Settings</span>
                            </Link>
                        </nav>
                    </div>
                </div>
            );
        }

        // Parishioner Navigation
        return (
            <div className="space-y-6">
                <div>
                    <div className="px-3.5 mb-2 text-xs uppercase font-bold tracking-wide text-slate-300">
                        Parishioner Services
                    </div>
                    <nav className="space-y-1">
                        <Link
                            href="/portal/dashboard"
                            onClick={onItemClick}
                            className={linkClass(activeTab === 'portal')}
                        >
                            <FileText className="w-4 h-4 shrink-0 text-amber-400" />
                            <span>My Claims & Orders</span>
                        </Link>

                        <Link
                            href="/portal/requests/create"
                            onClick={onItemClick}
                            className={linkClass(activeTab === 'portal_request')}
                        >
                            <PlusCircle className="w-4 h-4 shrink-0 text-amber-400" />
                            <span>Request Church Document</span>
                        </Link>

                        <Link
                            href="/portal/schedule-requests/create"
                            onClick={onItemClick}
                            className={linkClass(activeTab === 'portal_schedule')}
                        >
                            <Calendar className="w-4 h-4 shrink-0 text-amber-400" />
                            <span>Book Sacrament Schedule</span>
                        </Link>

                        <Link
                            href="/account/settings"
                            onClick={onItemClick}
                            className={linkClass(activeTab === 'account_settings')}
                        >
                            <Settings className="w-4 h-4 shrink-0 text-amber-400" />
                            <span>Account Settings</span>
                        </Link>
                    </nav>
                </div>
            </div>
        );
    };

    return (
        <div className="min-h-screen w-full overflow-x-hidden bg-[#fcfaf5] text-[#0b1727] font-sans flex flex-col selection:bg-amber-400 selection:text-slate-950">
            {/* Desktop Left Sidebar Navigation */}
            <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:z-50 bg-[#0b1727] border-r border-slate-800/90 text-white">
                {/* Brand & Archdiocesan Seal Header */}
                <div className="p-5 border-b border-white/10 flex items-center gap-3 shrink-0">
                    <img
                        src="/images/logo.png"
                        alt="Archdiocese Logo"
                        className="w-10 h-10 object-contain rounded-full shadow-xs border border-amber-400/50"
                    />
                    <div className="min-w-0">
                        <button
                            type="button"
                            onClick={handleExitToLanding}
                            className="group block text-left focus:outline-none"
                            title="Sign Out & Return to Landing Page"
                        >
                            <div className="flex items-center gap-1.5">
                                <span className="font-serif font-black text-sm tracking-wide text-white group-hover:text-amber-400 transition-colors uppercase block leading-tight">
                                    RCAL PIMS
                                </span>
                                <span className="text-[11px] uppercase font-bold px-2 py-0.5 rounded-full bg-white/10 text-slate-200 group-hover:bg-rose-950 group-hover:text-rose-300 border border-white/10 group-hover:border-rose-600/50 transition-colors">
                                    Exit
                                </span>
                            </div>
                            <span className="text-xs text-amber-400/90 font-medium block truncate">
                                Archdiocese of Lipa
                            </span>
                        </button>
                    </div>
                </div>

                {/* Jurisdiction / Scope Pill */}
                <div className="px-5 py-3 border-b border-white/10 bg-[#070f1a]/60 shrink-0">
                    {isStaff ? (
                        <div className="flex items-center gap-2 text-xs text-amber-300">
                            <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span className="truncate font-medium text-xs">
                                {user?.is_archdiocese_wide
                                    ? 'Curia Chancery Scope'
                                    : user?.home_parish_name || 'Assigned Parish'}
                            </span>
                        </div>
                    ) : (
                        <div className="flex items-center gap-2 text-xs text-amber-200">
                            <UserIcon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span className="truncate font-medium text-xs">
                                Parishioner Self-Service
                            </span>
                        </div>
                    )}
                </div>

                {/* Navigation Links Scrollable Area */}
                <div className="flex-1 overflow-y-auto px-3.5 py-4 scrollbar-thin scrollbar-thumb-slate-800">
                    {renderNavLinks()}
                </div>

                {/* Sidebar Footer: Curia Date & User Card */}
                <div className="p-4 border-t border-white/10 bg-[#070f1a] shrink-0 space-y-3">
                    {curia?.current_date && (
                        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-slate-300 text-xs">
                            <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span className="truncate">{curia.current_date}</span>
                        </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1">
                        <Link
                            href="/account/settings"
                            className="flex items-center gap-2.5 min-w-0 group hover:opacity-90 transition-opacity"
                            title="Open Account Settings"
                        >
                            <div className="w-8 h-8 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 font-bold text-xs flex items-center justify-center shrink-0 group-hover:border-amber-400 group-hover:scale-105 transition-all">
                                {user?.display_name ? user.display_name.charAt(0).toUpperCase() : 'U'}
                            </div>
                            <div className="min-w-0 flex-1">
                                <span className="block text-xs font-bold text-slate-100 truncate group-hover:text-amber-300 transition-colors">
                                    {user?.display_name || user?.username}
                                </span>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="block text-xs text-amber-400 truncate">
                                        {user?.role_label}
                                    </span>
                                    {user?.is_parishioner && (
                                        user?.identity_status === 'verified' ? (
                                            <span className="text-xs text-emerald-400 bg-emerald-950/70 border border-emerald-500/30 px-1.5 py-0.5 rounded-full font-medium inline-flex items-center gap-0.5">
                                                ✓ ID Verified
                                            </span>
                                        ) : (
                                            <span className="text-xs text-amber-300 bg-amber-950/80 border border-amber-500/40 px-1.5 py-0.5 rounded-full font-medium inline-flex items-center gap-0.5">
                                                Verify ID
                                            </span>
                                        )
                                    )}
                                </div>
                            </div>
                        </Link>

                        <div className="flex items-center gap-0.5">
                            <Link
                                href="/account/settings"
                                className="p-2 rounded-xl text-slate-400 hover:text-amber-300 hover:bg-white/10 transition-colors"
                                title="Account Settings"
                                aria-label="Account Settings"
                            >
                                <Settings className="w-4 h-4" />
                            </Link>
                            <form onSubmit={handleLogout}>
                                <button
                                    type="submit"
                                    className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-white/10 transition-colors"
                                    title="Sign Out"
                                    aria-label="Sign Out"
                                >
                                    <LogOut className="w-4 h-4" />
                                </button>
                            </form>
                        </div>
                    </div>
                </div>
            </aside>

            {/* Mobile Header Bar */}
            <header className="lg:hidden h-16 bg-[#0b1727] border-b border-slate-800 px-4 flex items-center justify-between sticky top-0 z-40 text-white shrink-0">
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={() => setMobileDrawerOpen(true)}
                        className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                        aria-label="Open Navigation Menu"
                    >
                        <Menu className="w-5 h-5" />
                    </button>

                    <button
                        type="button"
                        onClick={handleExitToLanding}
                        className="flex items-center gap-2 group text-left focus:outline-none"
                        title="Sign Out & Return to Landing Page"
                    >
                        <img
                            src="/images/logo.png"
                            alt="Archdiocese Logo"
                            className="w-8 h-8 object-contain rounded-full shadow-xs border border-amber-400/50"
                        />
                        <div>
                            <div className="flex items-center gap-1.5">
                                <span className="font-serif font-black text-sm text-white group-hover:text-amber-400 tracking-wide uppercase block leading-tight">
                                    RCAL PIMS
                                </span>
                                <span className="text-[11px] uppercase font-bold px-1.5 rounded-full bg-white/10 text-slate-200 group-hover:bg-rose-950 group-hover:text-rose-300 border border-white/10 transition-colors">
                                    Exit
                                </span>
                            </div>
                        </div>
                    </button>
                </div>

                <div className="flex items-center gap-2">
                    <Link
                        href="/account/settings"
                        className="p-1.5 rounded-lg text-slate-300 hover:text-amber-300 hover:bg-white/10 transition-colors"
                        title="Account Settings"
                        aria-label="Account Settings"
                    >
                        <Settings className="w-4 h-4" />
                    </Link>
                    <span className="text-xs font-bold text-amber-400 bg-amber-400/15 border border-amber-400/30 px-2.5 py-0.5 rounded-full">
                        {user?.role_label}
                    </span>
                    <form onSubmit={handleLogout}>
                        <button
                            type="submit"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400"
                            title="Sign Out"
                        >
                            <LogOut className="w-4 h-4" />
                        </button>
                    </form>
                </div>
            </header>

            {/* Mobile Navigation Drawer */}
            {mobileDrawerOpen && (
                <div
                    className="fixed inset-0 z-50 flex lg:hidden bg-[#0b1727]/75 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
                    onClick={() => setMobileDrawerOpen(false)}
                >
                    <div
                        className="w-72 bg-[#0b1727] h-full flex flex-col border-r border-slate-800 text-white p-4 shadow-2xl animate-in slide-in-from-left duration-200"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between pb-4 border-b border-white/10">
                            <button
                                type="button"
                                onClick={handleExitToLanding}
                                className="flex items-center gap-2.5 group text-left focus:outline-none"
                                title="Sign Out & Return to Landing Page"
                            >
                                <img
                                    src="/images/logo.png"
                                    alt="Archdiocese Logo"
                                    className="w-9 h-9 object-contain rounded-full border border-amber-400/50"
                                />
                                <div>
                                    <div className="flex items-center gap-1.5">
                                        <span className="font-serif font-bold text-sm text-white group-hover:text-amber-400 block leading-tight">
                                            RCAL PIMS
                                        </span>
                                        <span className="text-[11px] uppercase font-bold px-1.5 rounded-full bg-white/10 text-slate-200 group-hover:bg-rose-950 group-hover:text-rose-300 border border-white/10 transition-colors">
                                            Exit
                                        </span>
                                    </div>
                                    <span className="text-xs text-amber-400 block">Archdiocese of Lipa</span>
                                </div>
                            </button>
                            <button
                                type="button"
                                onClick={() => setMobileDrawerOpen(false)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto py-4">
                            {renderNavLinks(() => setMobileDrawerOpen(false))}
                        </div>

                        <div className="pt-4 border-t border-white/10">
                            <div className="flex items-center justify-between">
                                <Link
                                    href="/account/settings"
                                    onClick={() => setMobileDrawerOpen(false)}
                                    className="text-xs group"
                                >
                                    <span className="block font-bold text-slate-100 group-hover:text-amber-300">{user?.display_name || user?.username}</span>
                                    <span className="block text-xs text-amber-400">{user?.role_label}</span>
                                </Link>
                                <div className="flex items-center gap-1">
                                    <Link
                                        href="/account/settings"
                                        onClick={() => setMobileDrawerOpen(false)}
                                        className="p-2 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-white/10 transition-colors"
                                        title="Account Settings"
                                    >
                                        <Settings className="w-4 h-4" />
                                    </Link>
                                    <form onSubmit={handleLogout}>
                                        <button
                                            type="submit"
                                            className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-white/10"
                                        >
                                            <LogOut className="w-4 h-4" />
                                        </button>
                                    </form>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Main Application Area (Padded on desktop for sidebar) */}
            <div className="lg:pl-64 flex flex-col flex-1 min-w-0 w-full">
                {/* Editorial Warm Ivory / Elevated Header Section */}
                {title && (
                    <header className="bg-white/90 backdrop-blur-sm border-b border-slate-200/80 px-6 sm:px-10 py-6 sm:py-7 shadow-2xs">
                        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4 animate-auth-form">
                            <div>
                                <div className="flex items-center gap-2.5 mb-2">
                                    <span className="text-xs font-bold tracking-wider uppercase text-amber-800 bg-amber-50 px-3 py-0.5 rounded-full border border-amber-300/80 shadow-2xs">
                                        {isStaff
                                            ? (user?.is_archdiocese_wide ? 'Archdiocesan Curia' : user?.home_parish_name || 'Parish Administration')
                                            : 'Parishioner Self-Service'}
                                    </span>
                                    {curia?.current_date && (
                                        <span className="text-xs text-slate-500 hidden sm:inline-flex items-center gap-1">
                                            <Clock className="w-3.5 h-3.5 text-amber-600" />
                                            {curia.current_date}
                                        </span>
                                    )}
                                </div>

                                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-bold text-[#0b1727] tracking-tight leading-snug">
                                    {title}
                                </h1>
                                <div className="w-10 h-[3px] bg-amber-500 rounded-full mt-2 animate-auth-bar" />
                                {subtitle && (
                                    <p className="text-sm sm:text-base text-slate-600 mt-2.5 max-w-3xl leading-relaxed font-normal">
                                        {subtitle}
                                    </p>
                                )}
                            </div>
                        </div>
                    </header>
                )}

                {/* Flash Messages */}
                {flashVisible && flash?.success && (
                    <div
                        role="status"
                        aria-live="polite"
                        className="relative flex items-center justify-center gap-2 border-b border-emerald-200 bg-emerald-50 px-6 py-3.5 pr-14 text-sm text-emerald-800 shadow-2xs animate-auth-step"
                    >
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span className="font-semibold">{flash.success}</span>
                        <button
                            type="button"
                            onClick={() => setFlashVisible(false)}
                            aria-label="Dismiss success notification"
                            className="absolute right-4 top-1/2 -translate-y-1/2 rounded-lg p-1 text-emerald-700 transition hover:bg-emerald-100"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                )}
                {flashVisible && flash?.error && (
                    <div
                        role="alert"
                        aria-live="assertive"
                        className="relative flex items-center justify-center gap-2 border-b border-rose-200 bg-rose-50 px-6 py-3.5 pr-14 text-sm text-rose-800 shadow-2xs animate-auth-step"
                    >
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        <span className="font-semibold">{flash.error}</span>
                        <button
                            type="button"
                            onClick={() => setFlashVisible(false)}
                            aria-label="Dismiss error notification"
                            className="absolute right-4 top-1/2 -translate-y-1/2 rounded-lg p-1 text-rose-700 transition hover:bg-rose-100"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                )}

                {/* Viewport Content */}
                <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto px-4 sm:px-8 lg:px-10 py-8 animate-page-fade">
                    {children}
                </main>

                {/* Archdiocesan Curia Footer */}
                <CuriaFooter />
            </div>

            {inactivityWarningOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="inactivity-warning-title"
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b1727]/75 backdrop-blur-xs"
                >
                    <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
                        <div className="bg-[#0b1727] px-6 py-4 flex items-center gap-3 border-b-2 border-amber-500 text-white">
                            <Clock className="w-5 h-5 text-amber-400 shrink-0" />
                            <h3 id="inactivity-warning-title" className="font-serif font-bold text-base">
                                Session Expiring Soon
                            </h3>
                        </div>
                        <div className="p-6 space-y-4">
                            <p className="text-sm text-slate-700 leading-relaxed">
                                For your security, you will be automatically signed out due to inactivity in{' '}
                                <span className="font-mono font-bold text-amber-700">{remainingSeconds}s</span>.
                            </p>
                            <div className="flex items-center justify-end gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        autoLoggedOutRef.current = true;
                                        router.post('/logout', {}, {
                                            onFinish: () => {
                                                window.location.replace('/login');
                                            },
                                        });
                                    }}
                                    className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer"
                                >
                                    Sign Out Now
                                </button>
                                <button
                                    type="button"
                                    disabled={keepingAlive}
                                    onClick={handleStaySignedIn}
                                    className="px-4 py-2 rounded-xl bg-[#0b1727] hover:bg-[#14253d] text-amber-400 border border-amber-500/30 text-xs font-bold transition disabled:opacity-50 cursor-pointer"
                                >
                                    {keepingAlive ? 'Extending...' : 'Stay Signed In'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PortalLayout;
