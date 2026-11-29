import React from 'react';
import { Outlet } from 'react-router-dom';
import { Cpu } from 'lucide-react';

/**
 * Dedicated Layout for Authentication Pages (Login, Register).
 * Provides a clean, focused, distraction-free authentication experience
 * with zero clutter: no navigation sidebar, no application header action buttons.
 */
const AuthLayout = () => {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center font-sans relative overflow-x-hidden p-4 sm:p-6">
      {/* Aurora background blobs */}
      <div className="aurora" aria-hidden="true">
        <div className="aurora-blob aurora-blob-1" />
        <div className="aurora-blob aurora-blob-2" />
        <div className="aurora-blob aurora-blob-3" />
      </div>

      {/* Subtle grid overlay */}
      <div className="fixed inset-0 bg-grid pointer-events-none z-0 opacity-50" aria-hidden="true" />

      {/* Centered Auth Container */}
      <div className="relative z-10 w-full max-w-md flex flex-col items-center">
        {/* Brand Emblem (Static, non-navigating so users cannot bypass sign-in) */}
        <div className="mb-6 text-center select-none">
          <div className="inline-flex items-center gap-2.5 cursor-default">
            <div className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center shadow-lg shadow-[#35D0BA]/10">
              <Cpu className="w-5 h-5 text-[#35D0BA]" />
            </div>
            <div className="text-left">
              <span className="text-lg font-bold tracking-tight text-slate-100">
                Arch<span className="gradient-text font-bold">Advisor</span>
                <span className="text-slate-500 font-normal text-xs">.ai</span>
              </span>
              <p className="text-[10px] text-slate-400 font-mono tracking-wider uppercase">
                Architecture Decision Engine
              </p>
            </div>
          </div>
        </div>

        {/* Page Content (Login / Register Card) */}
        <div className="w-full">
          <Outlet />
        </div>

        {/* Minimal Footer */}
        <p className="mt-8 text-center text-xs text-slate-500 font-mono">
          © {new Date().getFullYear()} ArchAdvisor.ai · Secure Authentication
        </p>
      </div>
    </div>
  );
};

export default AuthLayout;
