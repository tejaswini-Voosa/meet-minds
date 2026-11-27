import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import MeetingsList from './pages/MeetingsList';
import NewMeeting from './pages/NewMeeting';
import MeetingDetails from './pages/MeetingDetails';
import Search from './pages/Search';
import Settings from './pages/Settings';

// Import Clerk
import { ClerkProvider, SignedIn, SignedOut, SignIn, SignUp, useAuth, useUser } from '@clerk/clerk-react';

const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const isClerkActive = clerkPublishableKey && clerkPublishableKey !== 'YOUR_VITE_CLERK_PUBLISHABLE_KEY';

if (isClerkActive) {
  console.log('Clerk Authentication active on MeetMinds AI.');
} else {
  console.log('Using local MERN JWT authentication fallback.');
}

// Clerk Token Synchronizer to save Clerk session token in localStorage for Axios interceptors
function ClerkTokenSync({ children }) {
  const { getToken } = useAuth();
  const { user } = useUser();

  useEffect(() => {
    const syncSessionToken = async () => {
      try {
        const token = await getToken();
        if (token) {
          localStorage.setItem('token', token);
        } else {
          localStorage.removeItem('token');
        }
      } catch (err) {
        console.error('Error syncing Clerk token:', err);
      }
    };
    syncSessionToken();
  }, [getToken, user]);

  return children;
}

export default function App() {
  if (isClerkActive) {
    // Clerk Mode
    return (
      <ThemeProvider>
        <ClerkProvider publishableKey={clerkPublishableKey}>
          <ClerkTokenSync>
            <BrowserRouter>
              <Routes>
                {/* Public Route */}
                <Route path="/landing" element={<Landing />} />
                
                {/* Clerk Auth Pages */}
                <Route 
                  path="/login" 
                  element={
                    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6 select-none">
                      <SignIn routing="path" path="/login" signUpUrl="/register" redirectUrl="/" />
                    </div>
                  } 
                />
                <Route 
                  path="/register" 
                  element={
                    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6 select-none">
                      <SignUp routing="path" path="/register" signInUrl="/login" redirectUrl="/" />
                    </div>
                  } 
                />

                {/* Protected Routes (Clerk Wrapped) */}
                <Route 
                  path="/" 
                  element={
                    <>
                      <SignedIn>
                        <Layout />
                      </SignedIn>
                      <SignedOut>
                        <Navigate to="/login" replace />
                      </SignedOut>
                    </>
                  }
                >
                  <Route index element={<Dashboard />} />
                  <Route path="meetings" element={<MeetingsList />} />
                  <Route path="meetings/new" element={<NewMeeting />} />
                  <Route path="meetings/:id" element={<MeetingDetails />} />
                  <Route path="search" element={<Search />} />
                  <Route path="settings" element={<Settings />} />
                  <Route 
                    path="*" 
                    element={
                      <div className="flex flex-col items-center justify-center h-full space-y-4">
                        <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white">404</h2>
                        <p className="text-xs text-slate-500 dark:text-text-muted-dark">Page not found.</p>
                      </div>
                    } 
                  />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </ClerkTokenSync>
        </ClerkProvider>
      </ThemeProvider>
    );
  }

  // Local JWT Credentials Mode
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/landing" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            <Route 
              path="/" 
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="meetings" element={<MeetingsList />} />
              <Route path="meetings/new" element={<NewMeeting />} />
              <Route path="meetings/:id" element={<MeetingDetails />} />
              <Route path="search" element={<Search />} />
              <Route path="settings" element={<Settings />} />
              
              <Route 
                path="*" 
                element={
                  <div className="flex flex-col items-center justify-center h-full space-y-4">
                    <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white">404</h2>
                    <p className="text-xs text-slate-500 dark:text-text-muted-dark">Page not found.</p>
                  </div>
                } 
              />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
