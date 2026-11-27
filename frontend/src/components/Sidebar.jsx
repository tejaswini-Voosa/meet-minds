import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Video, Search, Settings, BrainCircuit, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useUser, useClerk } from '@clerk/clerk-react';

const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const isClerkActive = clerkPublishableKey && clerkPublishableKey !== 'YOUR_VITE_CLERK_PUBLISHABLE_KEY';

export default function Sidebar() {
  let activeUser = null;
  let activeLogout = null;

  if (isClerkActive) {
    const { user: clerkUser } = useUser();
    const { signOut } = useClerk();
    activeUser = clerkUser ? {
      name: clerkUser.fullName || clerkUser.username || 'Google User',
      email: clerkUser.primaryEmailAddress?.emailAddress || ''
    } : null;
    activeLogout = signOut;
  } else {
    try {
      const { user: localUser, logout: localLogout } = useAuth();
      activeUser = localUser;
      activeLogout = localLogout;
    } catch (e) {
      console.warn('Local AuthContext not available');
    }
  }

  const menuItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Meetings', path: '/meetings', icon: Video },
    { name: 'AI Search', path: '/search', icon: Search },
    { name: 'Settings', path: '/settings', icon: Settings },
  ];

  const getInitials = (name) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  return (
    <aside className="w-64 border-r border-app-border bg-app-card/60 backdrop-blur-xl flex flex-col h-full transition-colors duration-300 shadow-xl">
      {/* Brand Logo - Startup Feel */}
      <div className="p-6 border-b border-app-border flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-app-accent to-app-accent-secondary flex items-center justify-center shadow-lg shadow-app-accent/25 animate-pulse-slow">
          <BrainCircuit className="w-5.5 h-5.5 text-white" />
        </div>
        <div>
          <h1 className="font-black text-xl tracking-tight bg-gradient-to-r from-app-accent via-app-highlight to-app-accent-secondary bg-clip-text text-transparent">
            MeetMinds
          </h1>
          <p className="text-[9px] text-app-text-secondary font-bold tracking-widest uppercase mt-0.5">
            AI Platform
          </p>
        </div>
      </div>

      {/* Nav List with active states and soft glows */}
      <nav className="flex-1 p-4 space-y-2">
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.name}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-app-accent/15 to-app-accent-secondary/5 text-app-accent border-l-4 border-app-accent shadow-md shadow-app-accent/10 scale-[1.02]'
                    : 'text-app-text-secondary hover:bg-app-bg-secondary/60 hover:text-app-text-primary hover:translate-x-1'
                }`
              }
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Footer Profile with Logout Trigger */}
      <div className="p-4 border-t border-app-border bg-app-bg-secondary/20">
        <div className="flex items-center justify-between p-2 rounded-xl bg-app-bg-secondary/40 border border-app-border/40">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-app-accent to-app-accent-secondary text-white flex items-center justify-center font-bold text-xs shrink-0 shadow">
              {getInitials(activeUser?.name || 'Priya Mishra')}
            </div>
            <div className="overflow-hidden">
              <h4 className="text-[11px] font-bold text-app-text-primary truncate">{activeUser?.name || 'Priya Mishra'}</h4>
              <p className="text-[9px] text-app-text-secondary truncate">{activeUser?.email || 'priya@example.com'}</p>
            </div>
          </div>
          <button 
            onClick={activeLogout}
            className="p-1.5 text-app-text-secondary hover:text-app-danger hover:bg-app-danger/10 rounded-lg transition-colors cursor-pointer shrink-0"
            title="Log Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
