import React from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { CalendarDays, BookOpen, TrendingUp, ScanSearch, Activity } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';

export const Layout: React.FC = () => {
  const location = useLocation();

  return (
    <div className="flex flex-col min-h-[100dvh] relative bg-bg max-w-md mx-auto shadow-2xl overflow-hidden md:border-x border-border">
      <main className="flex-1 w-full relative overflow-x-hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="h-full relative"
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>

      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[calc(100%-32px)] max-w-[360px] bg-card/80 backdrop-blur-2xl border border-white/5 flex items-center justify-between px-3 py-2.5 rounded-3xl z-50 shadow-[0_20px_40px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.1)]">
        {[
          { to: '/plan', icon: CalendarDays, label: 'Plan' },
          { to: '/log', icon: BookOpen, label: 'Log' },
          { to: '/scanner', icon: ScanSearch, label: 'Scan' },
          { to: '/diagnostic', icon: Activity, label: 'Diagnostic' },
          { to: '/trends', icon: TrendingUp, label: 'Trends' }
        ].map(({ to, icon: Icon, label }) => (
          <NavLink 
            key={to}
            to={to} 
            className="group relative flex flex-col items-center justify-center w-[60px] h-[52px] rounded-2xl transition-all duration-300"
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <div className="absolute inset-0 bg-green/10 rounded-2xl blur-md transition-all duration-300" />
                )}
                <div className={clsx(
                  "relative z-10 flex flex-col items-center gap-1 transition-all duration-300",
                  isActive ? "scale-100 opacity-100" : "scale-95 opacity-60 group-hover:opacity-100"
                )}>
                  <Icon 
                    size={22} 
                    strokeWidth={isActive ? 2.5 : 2}
                    className={isActive ? 'text-green drop-shadow-[0_0_8px_rgba(34,197,94,0.5)]' : 'text-[#888]'} 
                  />
                  <span className={clsx(
                    "text-[9px] font-semibold tracking-wider transition-all duration-300",
                    isActive ? "text-green" : "text-[#888]"
                  )}>
                    {label}
                  </span>
                </div>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </div>
  );
};
