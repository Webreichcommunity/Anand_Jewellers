import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Calculator, ClipboardList, Eye, LogOut, Menu, Settings, ShoppingCart, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const navItems = [
  { to: '/admin', label: 'रेट बोर्ड', hint: 'दर व्यवस्थापन', icon: Settings },
  { to: '/sell-calculator', label: 'विक्री कॅल्क्युलेटर', hint: 'नवीन दागिना विक्री', icon: ShoppingCart },
  { to: '/purchase-calculator', label: 'खरेदी कॅल्क्युलेटर', hint: 'जुने सोने खरेदी', icon: Calculator },
  { to: '/print-entries', label: 'प्रिंट एन्ट्रीज', hint: 'लोकल रेकॉर्ड', icon: ClipboardList },
];

const actionClass = 'inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white transition hover:bg-white/20';

const AdminShell = ({ title = 'श्री राजेश्वर ज्वेलर्स.', subtitle = 'Admin Panel', actions, children }) => {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const doLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isCurrentSection = (path) => location.pathname === path || location.pathname.startsWith(`${path}/`);

  const navContent = (
    <nav className="grid gap-2 md:flex md:items-center">
      {navItems.map((item) => {
        const Icon = item.icon;
        const active = isCurrentSection(item.to);
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setMenuOpen(false)}
            className={`group flex items-center gap-3 rounded-xl px-3 py-3 text-left transition ${
              active ? 'bg-white text-gray-900 shadow-sm' : 'text-white hover:bg-white/10'
            }`}
          >
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${active ? 'bg-amber-100 text-amber-800' : 'bg-white/10 text-white'}`}>
              <Icon className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold leading-tight">{item.label}</span>
              <span className={`block text-xs leading-tight ${active ? 'text-gray-500' : 'text-amber-100/80'}`}>{item.hint}</span>
            </span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-amber-50">
      <header className="sticky top-0 z-40 border-b border-gray-700 bg-gradient-to-r from-gray-900 via-gray-800 to-amber-900 text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <img src="/logo.png" alt="Logo" className="h-11 w-11 shrink-0 rounded-lg bg-white object-contain p-1" />
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold leading-tight md:text-2xl">{title}</h1>
                <p className="truncate text-xs text-amber-100 md:text-sm">{subtitle}</p>
              </div>
            </div>

            <div className="hidden items-center gap-2 md:flex">
              {navContent}
              <div className="ml-2 flex items-center gap-2 border-l border-white/15 pl-3">
                {actions}
                <NavLink to="/" title="रेट बोर्ड पहा" className={actionClass}>
                  <Eye className="h-5 w-5" />
                </NavLink>
                <button onClick={doLogout} title="लॉगआउट" className={actionClass}>
                  <LogOut className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 md:hidden">
              {actions}
              <button onClick={() => setMenuOpen((value) => !value)} className={actionClass} aria-label="मेनू">
                {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {menuOpen && (
            <div className="md:hidden">
              <div className="mt-3 rounded-2xl border border-white/10 bg-black/15 p-2 shadow-xl backdrop-blur">
                {navContent}
                <div className="mt-2 grid grid-cols-2 gap-2 border-t border-white/10 pt-2">
                  <NavLink to="/" onClick={() => setMenuOpen(false)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-green-600 px-3 py-3 text-sm font-bold text-white">
                    <Eye className="h-4 w-4" />
                    रेट बोर्ड पहा
                  </NavLink>
                  <button onClick={doLogout} className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-500 px-3 py-3 text-sm font-bold text-white">
                    <LogOut className="h-4 w-4" />
                    लॉगआउट
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      {children}
    </div>
  );
};

export default AdminShell;
