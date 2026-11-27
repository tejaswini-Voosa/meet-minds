import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, BrainCircuit, FileAudio, FileClock, ShieldCheck, Mail, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';

export default function Landing() {
  const navigate = useNavigate();

  const features = [
    { title: 'Audio Speech-to-Text', desc: 'Upload MP3, WAV, or M4A audio files for processing. Transcribe speaker details automatically.', icon: FileAudio },
    { title: 'AI Transcript Cleaning', desc: 'Gemini filters out filler words, resolves grammatical typos, and attributes dialogue to chronological blocks.', icon: FileClock },
    { title: 'Minutes of Meeting', desc: 'Instantly extract core summaries, structured decisions, open questions, and action item owners.', icon: Sparkles },
    { title: 'Meeting Brain (RAG)', desc: 'Index transcript chunks into Pinecone. Question details across past meetings and retrieve exact citation quotes.', icon: BrainCircuit },
    { title: 'Email Generator', desc: 'Create copy-ready executive follow-up email drafts highlighting owners, deadlines, and next steps.', icon: Mail },
    { title: 'Security Headers & Hash', desc: 'Enterprise-grade protection with Helmet security headers, password hashing, and MERN JWT authorization.', icon: ShieldCheck }
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans overflow-x-hidden selection:bg-indigo-500/30">
      {/* Top Navbar */}
      <nav className="h-20 border-b border-slate-900 bg-slate-950/80 backdrop-filter backdrop-blur-md sticky top-0 z-50 flex items-center justify-between px-8 max-w-7xl mx-auto w-full">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-500 to-cyan-400 flex items-center justify-center">
            <BrainCircuit className="w-5 h-5 text-slate-950" />
          </div>
          <span className="font-extrabold text-lg bg-gradient-to-r from-blue-400 to-cyan-300 bg-clip-text text-transparent">
            MeetMinds AI
          </span>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => navigate('/login')} 
            className="text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            Sign In
          </button>
          <button 
            onClick={() => navigate('/register')} 
            className="px-4 py-2 text-xs font-bold bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-slate-950 rounded-xl transition-all shadow-md shadow-blue-500/10 cursor-pointer"
          >
            Start Free
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <header className="py-20 md:py-32 px-6 flex flex-col items-center text-center max-w-4xl mx-auto relative z-10">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 bg-blue-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute top-1/3 left-1/4 w-48 h-48 bg-purple-500/5 rounded-full blur-3xl pointer-events-none"></div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-900 border border-slate-800 rounded-full text-[10px] font-bold text-blue-400 uppercase tracking-widest mb-6"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Next-Generation Knowledge Hub</span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="text-4xl md:text-6xl font-black tracking-tight leading-tight"
        >
          Transform Meeting Audio into{' '}
          <span className="bg-gradient-to-r from-blue-400 via-cyan-400 to-blue-500 bg-clip-text text-transparent">
            Structured Brains
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="text-sm md:text-base text-slate-400 max-w-2xl mt-6 leading-relaxed"
        >
          Say goodbye to manual note-taking. MeetMinds AI cleans transcripts, identifies action items, performs semantic searches across all past recordings, and generates follow-up emails in seconds.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="mt-10 flex flex-col sm:flex-row gap-4"
        >
          <button
            onClick={() => navigate('/register')}
            className="px-6 py-3.5 font-bold text-xs bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-slate-950 rounded-xl transition-all shadow-lg shadow-blue-500/10 cursor-pointer flex items-center justify-center gap-2"
          >
            <span>Get Started For Free</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => navigate('/login')}
            className="px-6 py-3.5 font-bold text-xs bg-slate-900 hover:bg-slate-850 text-slate-200 border border-slate-800 rounded-xl transition-all cursor-pointer"
          >
            Explore Platform Dashboard
          </button>
        </motion.div>
      </header>

      {/* Features Grid */}
      <section className="py-20 border-t border-slate-900 bg-slate-950 relative z-10">
        <div className="max-w-7xl mx-auto px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-2xl md:text-3xl font-extrabold">Product Features Designed For Scale</h2>
            <p className="text-xs text-slate-500 mt-2">Everything you need to capture, retain, and query meeting intelligence.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, i) => {
              const Icon = feature.icon;
              return (
                <div
                  key={i}
                  className="p-6 bg-slate-900/40 border border-slate-850 hover:border-slate-800 rounded-2xl transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-blue-500/[0.02]"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center mb-6">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-100">{feature.title}</h3>
                  <p className="text-xs text-slate-400 mt-3 leading-relaxed">{feature.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Simple Footer */}
      <footer className="py-8 border-t border-slate-900 bg-slate-950/50 mt-auto flex items-center justify-between px-8 max-w-7xl mx-auto w-full text-[11px] text-slate-500 font-semibold">
        <span>© 2026 MeetMinds AI. Enterprise Minutes Software.</span>
        <span>Secure MERN Framework</span>
      </footer>
    </div>
  );
}
