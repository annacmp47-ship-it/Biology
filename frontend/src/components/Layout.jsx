import React from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { LayoutDashboard, FileText, CalendarDays, BrainCircuit, Layers3, GraduationCap, BookOpen, Leaf } from "lucide-react";
import { ASSETS } from "@/lib/api";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/corsi", label: "Corsi", icon: BookOpen },
  { to: "/materiali", label: "Materiali", icon: FileText },
  { to: "/calendario", label: "Calendario", icon: CalendarDays },
  { to: "/quiz", label: "Quiz", icon: BrainCircuit },
  { to: "/flashcard", label: "Flashcard", icon: Layers3 },
  { to: "/libretto", label: "Libretto", icon: GraduationCap },
];

export default function Layout() {
  const location = useLocation();
  return (
    <div className="min-h-screen bg-sand-50 relative overflow-hidden">
      {/* decorative floating leaves */}
      <img src={ASSETS.leaf} alt="" aria-hidden className="hidden lg:block absolute -top-10 -right-10 w-56 opacity-30 animate-float pointer-events-none select-none" />
      <img src={ASSETS.leaf} alt="" aria-hidden className="hidden lg:block absolute bottom-10 -left-16 w-44 opacity-20 animate-float-slow pointer-events-none select-none -rotate-45" />

      <div className="flex">
        {/* Sidebar */}
        <aside className="hidden md:flex flex-col w-64 min-h-screen px-5 py-7 bg-white/70 backdrop-blur-md border-r border-[#E5E0D8] sticky top-0">
          <div className="flex items-center gap-2 mb-10" data-testid="app-logo">
            <div className="w-10 h-10 rounded-2xl bg-leaf-600 flex items-center justify-center">
              <Leaf className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="font-display font-extrabold text-lg text-leaf-700 leading-none">BioStudio</div>
              <div className="text-xs text-[#5C6658] mt-0.5">scienze biologiche</div>
            </div>
          </div>
          <nav className="flex flex-col gap-1.5 flex-1">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                data-testid={`nav-${label.toLowerCase()}`}
                className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}
              >
                <Icon className="w-5 h-5" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="mt-6 p-4 rounded-2xl bg-leaf-50 border border-leaf-100 relative overflow-hidden">
            <img src={ASSETS.snail} alt="" aria-hidden className="absolute -bottom-2 -right-2 w-20 opacity-90" />
            <div className="font-display font-bold text-leaf-700 text-sm">Studia con calma</div>
            <div className="text-xs text-[#5C6658] mt-1 max-w-[140px]">Un passo alla volta, come una chiocciola.</div>
          </div>
        </aside>

        {/* Mobile top bar */}
        <div className="md:hidden fixed top-0 left-0 right-0 z-40 bg-white/90 backdrop-blur border-b border-[#E5E0D8] px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-leaf-600 flex items-center justify-center"><Leaf className="w-4 h-4 text-white"/></div>
            <div className="font-display font-extrabold text-leaf-700">BioStudio</div>
          </div>
        </div>

        {/* Mobile bottom nav */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#E5E0D8] flex justify-around py-2">
          {NAV.map(({ to, label, icon: Icon, end }) => {
            const active = end ? location.pathname === to : location.pathname.startsWith(to);
            return (
              <NavLink key={to} to={to} end={end} className={`flex flex-col items-center gap-1 px-2 py-1 text-[10px] ${active ? "text-leaf-700" : "text-[#5C6658]"}`}>
                <Icon className="w-5 h-5" />
                <span>{label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Main content */}
        <main className="flex-1 px-5 md:px-10 py-6 md:py-10 pt-20 md:pt-10 pb-24 md:pb-10 max-w-7xl mx-auto w-full">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
