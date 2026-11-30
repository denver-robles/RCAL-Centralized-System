import React, { useState, useEffect } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { PageProps } from '@/types';
import { CuriaFooter } from '@/Components/CuriaFooter';
import { Menu, X, Clock, LogIn, User as UserIcon, ArrowRight } from 'lucide-react';

interface AppLayoutProps {
    children: React.ReactNode;
    title?: string;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
    const { auth, curia } = usePage<PageProps>().props;
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 16);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    return (
        <div className="min-h-screen flex flex-col bg-[#fcfaf5] text-[#0b1727] selection:bg-amber-400 selection:text-slate-950 font-sans">
            {/* Dark Navy Editorial Header */}
            <header
                className={`sticky top-0 z-50 transition-all duration-300 backdrop-blur-md ${
                    scrolled
                        ? 'bg-[#0b1727]/95 border-b border-slate-800 shadow-md shadow-slate-950/20'
                        : 'bg-[#0b1727] border-b border-slate-800/80'
                }`}
            >
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between h-16 sm:h-20">
                        {/* Brand Identity */}
                        <Link href="/" className="flex items-center gap-3 group">
                            <img
                                src="/images/logo.png"
                                alt="RCAL Seal"
                                className="w-10 h-10 object-contain rounded-full border border-amber-400/70 shadow-xs transition-transform duration-300 group-hover:scale-105"
                                onError={(e) => {
                                    (e.target as HTMLElement).style.display = 'none';
                                }}
                            />
                            <div className="leading-tight">
                                <span className="block text-xs font-bold tracking-[0.16em] uppercase text-amber-400">
                                    Archdiocese of Lipa
                                </span>
                                <span className="block text-lg sm:text-xl font-serif font-bold text-white tracking-tight">
                                    Centralized PIMS
                                </span>
                            </div>
                        </Link>

                        {/* Desktop Navigation */}
                        <nav className="hidden md:flex items-center gap-8">
                            <a
                                href="#track"
                                className="text-[15px] font-medium text-slate-200 hover:text-amber-300 transition-colors relative py-1 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[2px] after:w-0 after:bg-amber-400 after:transition-all after:duration-200 hover:after:w-full"
                            >
                                Track
                            </a>
                            <a
                                href="#pipeline"
                                className="text-[15px] font-medium text-slate-200 hover:text-amber-300 transition-colors relative py-1 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[2px] after:w-0 after:bg-amber-400 after:transition-all after:duration-200 hover:after:w-full"
                            >
                                Process
                            </a>
                            <a
                                href="#guidelines"
                                className="text-[15px] font-medium text-slate-200 hover:text-amber-300 transition-colors relative py-1 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[2px] after:w-0 after:bg-amber-400 after:transition-all after:duration-200 hover:after:w-full"
                            >
                                Guidelines
                            </a>
                            <a
                                href="#helpdesk"
                                className="text-[15px] font-medium text-slate-200 hover:text-amber-300 transition-colors relative py-1 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[2px] after:w-0 after:bg-amber-400 after:transition-all after:duration-200 hover:after:w-full"
                            >
                                FAQ
                            </a>

                            <div className="h-5 w-px bg-slate-700/80" />

                            {auth.user ? (
                                <Link
                                    href={auth.user.is_staff ? '/dashboard' : '/portal/dashboard'}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-[15px] font-bold shadow-sm transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0"
                                >
                                    <UserIcon className="w-4 h-4" />
                                    <span>{auth.user.is_staff ? 'Staff Console' : 'Parishioner Portal'}</span>
                                </Link>
                            ) : (
                                <Link
                                    href="/login"
                                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-[15px] font-bold shadow-sm transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0"
                                >
                                    <LogIn className="w-4 h-4" />
                                    <span>Sign In / Sign Up</span>
                                    <ArrowRight className="w-4 h-4" />
                                </Link>
                            )}
                        </nav>

                        {/* Mobile Drawer Trigger */}
                        <div className="flex md:hidden">
                            <button
                                type="button"
                                onClick={() => setDrawerOpen(!drawerOpen)}
                                className="p-2 rounded-lg text-slate-200 hover:text-white hover:bg-slate-800/80 focus:outline-none focus:ring-2 focus:ring-amber-400"
                                aria-label="Toggle navigation"
                            >
                                {drawerOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Mobile Drawer Navigation */}
                {drawerOpen && (
                    <div className="md:hidden border-t border-slate-800 bg-[#0b1727] px-4 pt-3 pb-6 space-y-2 animate-auth-step">
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800 text-xs text-slate-300 font-medium w-full justify-center mb-2">
                            <Clock className="w-3.5 h-3.5 text-amber-400" />
                            <span>{curia.operating_hours}</span>
                        </div>

                        {[
                            { href: '#track', label: 'Track' },
                            { href: '#pipeline', label: 'Process' },
                            { href: '#guidelines', label: 'Guidelines' },
                            { href: '#helpdesk', label: 'FAQ' },
                        ].map((item) => (
                            <a
                                key={item.href}
                                href={item.href}
                                onClick={() => setDrawerOpen(false)}
                                className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-200 hover:bg-slate-800/80 hover:text-amber-300"
                            >
                                {item.label}
                            </a>
                        ))}

                        <div className="pt-3">
                            {auth.user ? (
                                <Link
                                    href={auth.user.is_staff ? '/dashboard' : '/portal/dashboard'}
                                    className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold"
                                    onClick={() => setDrawerOpen(false)}
                                >
                                    <UserIcon className="w-4 h-4" />
                                    <span>{auth.user.is_staff ? 'Staff Console' : 'Parishioner Portal'}</span>
                                </Link>
                            ) : (
                                <Link
                                    href="/login"
                                    className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold"
                                    onClick={() => setDrawerOpen(false)}
                                >
                                    <LogIn className="w-4 h-4" />
                                    <span>Sign In / Sign Up</span>
                                </Link>
                            )}
                        </div>
                    </div>
                )}
            </header>

            <main className="flex-1">{children}</main>

            <CuriaFooter />
        </div>
    );
};

export default AppLayout;