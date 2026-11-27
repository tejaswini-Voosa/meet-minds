import React, { useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import { useTheme } from '../context/ThemeContext';
import { Sun, Moon, Search, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function Layout() {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const handleKeyDown = (e) => {
      // Check if user is typing in form inputs/editable elements
      const activeTag = document.activeElement?.tagName?.toLowerCase();
      if (
        activeTag === 'input' || 
        activeTag === 'textarea' || 
        document.activeElement?.isContentEditable
      ) {
        return;
      }
      
      if (e.key === '/') {
        e.preventDefault();
        if (location.pathname !== '/search') {
          navigate('/search');
        } else {
          const searchInput = document.querySelector('input[placeholder*="Ask anything"]');
          searchInput?.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [location.pathname, navigate]);

  const getPageTitle = () => {
    switch (location.pathname) {
      case '/': return 'Dashboard';
      case '/meetings': return 'Meetings History';
      case '/search': return 'Global AI Search';
      case '/settings': return 'Settings';
      case '/meetings/new': return 'New Meeting Upload';
      default:
        if (location.pathname.startsWith('/meetings/')) return 'Meeting Details';
        return 'MeetMinds';
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-app-bg text-app-text-primary transition-colors duration-300 font-sans">
      {/* Sidebar - Glassmorphic */}
      <Sidebar />

      {/* Main Container */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header / Top Nav - Increased Spacing (h-20) */}
        <header className="h-20 border-b border-app-border bg-app-card flex items-center justify-between px-8 z-10 transition-colors duration-300">
          <div className="flex items-center gap-6">
            <h1 className="text-xl font-black text-app-text-primary tracking-tight">
              {getPageTitle()}
            </h1>
            
            {/* ChatGPT-style Search Bar */}
            <div 
              onClick={() => navigate('/search')} 
              className="hidden md:flex items-center gap-2 px-4 py-2 rounded-full border border-app-border bg-app-bg-secondary text-app-text-secondary text-xs cursor-pointer hover:border-app-accent/40 focus-within:border-app-accent/50 focus-within:ring-2 focus-within:ring-app-accent/20 transition-all w-72 shadow-inner"
            >
              <Search className="w-4 h-4 text-app-text-secondary" />
              <span className="font-medium text-app-text-secondary">Ask meeting brain...</span>
              <kbd className="ml-auto bg-app-card text-[9px] px-2 py-0.5 rounded-full border border-app-border font-mono font-bold text-app-text-secondary shadow-sm">
                /
              </kbd>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Dark Mode Toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 text-app-text-secondary hover:text-app-text-primary rounded-xl hover:bg-app-bg-secondary transition-all cursor-pointer"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4.5 h-4.5 text-amber-400" /> : <Moon className="w-4.5 h-4.5" />}
            </button>

            {/* Quick Action - New Meeting (Gradient, Hover Lift, Shadow Elevation) */}
            <button
              onClick={() => navigate('/meetings/new')}
              className="flex items-center gap-1.5 px-4.5 py-2.5 text-xs font-bold bg-gradient-to-r from-app-accent to-app-accent-secondary hover:from-purple-600 hover:to-cyan-400 text-white rounded-full transition-all shadow-md shadow-app-accent/15 hover:shadow-app-accent/25 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Meeting</span>
            </button>
          </div>
        </header>

        {/* Dynamic Page Content Area */}
        <main className="flex-1 overflow-y-auto p-8 bg-app-bg/50 relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25, ease: 'easeInOut' }}
              className="h-full"
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
