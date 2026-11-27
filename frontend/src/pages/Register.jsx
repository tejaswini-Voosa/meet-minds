import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { BrainCircuit, Mail, Lock, User, AlertTriangle, ArrowRight } from 'lucide-react';

export default function Register() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || !email || !password) {
      setError('Please fill in all fields');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    setError('');

    const result = await register(name, email, password);
    if (result.success) {
      navigate('/');
    } else {
      setError(result.message);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-app-bg flex flex-col items-center justify-center p-6 text-app-text-primary font-sans relative select-none">
      {/* Decorative Blur */}
      <div className="absolute w-72 h-72 rounded-full bg-app-accent/10 blur-3xl top-1/4 left-1/3 -translate-x-1/2 pointer-events-none"></div>

      <div className="w-full max-w-md bg-app-card border border-app-border rounded-3xl p-8 relative z-10 shadow-xl">
        
        {/* Header */}
        <div className="flex flex-col items-center text-center mb-8">
          <div 
            onClick={() => navigate('/')}
            className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-app-accent to-app-accent-secondary flex items-center justify-center mb-4 cursor-pointer shadow"
          >
            <BrainCircuit className="w-5 h-5 text-white" />
          </div>
          <h2 className="text-2xl font-black bg-gradient-to-r from-app-accent via-app-highlight to-app-accent-secondary bg-clip-text text-transparent">Get Started</h2>
          <p className="text-xs text-app-text-secondary mt-1.5 font-semibold">Create your MeetMinds account to automate meeting minutes</p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-3.5 bg-app-danger/10 border border-app-danger/25 text-app-danger text-xs rounded-xl flex items-center gap-2 mb-6">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <p className="font-bold">{error}</p>
          </div>
        )}

        {/* Registration Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-[10px] font-bold text-app-text-secondary uppercase tracking-widest mb-1.5">Full Name</label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-app-text-secondary" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Priya Mishra"
                className="w-full pl-10 pr-4 py-2.5 bg-app-bg-secondary border border-app-border rounded-xl focus:outline-none focus:border-app-accent focus:ring-2 focus:ring-app-accent/20 text-xs text-app-text-primary transition-all font-semibold shadow-inner"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-app-text-secondary uppercase tracking-widest mb-1.5">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-app-text-secondary" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-10 pr-4 py-2.5 bg-app-bg-secondary border border-app-border rounded-xl focus:outline-none focus:border-app-accent focus:ring-2 focus:ring-app-accent/20 text-xs text-app-text-primary transition-all font-semibold shadow-inner"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-app-text-secondary uppercase tracking-widest mb-1.5">Password</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-app-text-secondary" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full pl-10 pr-4 py-2.5 bg-app-bg-secondary border border-app-border rounded-xl focus:outline-none focus:border-app-accent focus:ring-2 focus:ring-app-accent/20 text-xs text-app-text-primary transition-all font-semibold shadow-inner"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-gradient-to-r from-app-accent to-app-accent-secondary text-white rounded-xl font-bold text-xs shadow transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 mt-4 hover:opacity-90"
          >
            {loading ? 'Creating Account...' : 'Create Account'}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>

        {/* Footer Link */}
        <div className="mt-8 text-center border-t border-app-border/40 pt-6">
          <p className="text-[11px] text-app-text-secondary font-bold">
            Already have an account?{' '}
            <Link to="/login" className="text-app-accent hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
