import React from 'react';
import { Database, Key, Sliders, Save } from 'lucide-react';

export default function Settings() {
  return (
    <div className="max-w-4xl mx-auto py-6 font-sans">
      <div className="space-y-6">
        {/* API Credentials */}
        <div className="p-6 bg-app-card border border-app-border rounded-2xl shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <Key className="w-5 h-5 text-app-accent" />
            <h3 className="text-sm font-black text-app-text-primary uppercase tracking-wider">API Configuration</h3>
          </div>
          <div className="space-y-5">
            <div>
              <label className="block text-[10px] font-black text-app-text-secondary uppercase tracking-widest mb-1.5">Google Gemini API Key</label>
              <input
                type="password"
                value="••••••••••••••••••••••••••••"
                disabled
                className="w-full px-3.5 py-2.5 bg-app-bg-secondary border border-app-border rounded-xl text-xs text-app-text-secondary focus:outline-none font-semibold shadow-inner"
              />
              <p className="text-[9px] text-app-text-secondary mt-1.5 font-bold">Configured securely via backend environment variables.</p>
            </div>
            <div>
              <label className="block text-[10px] font-black text-app-text-secondary uppercase tracking-widest mb-1.5">Pinecone Vector DB API Key</label>
              <input
                type="password"
                value="••••••••••••••••••••••••••••"
                disabled
                className="w-full px-3.5 py-2.5 bg-app-bg-secondary border border-app-border rounded-xl text-xs text-app-text-secondary focus:outline-none font-semibold shadow-inner"
              />
            </div>
          </div>
        </div>

        {/* MongoDB Sync */}
        <div className="p-6 bg-app-card border border-app-border rounded-2xl shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <Database className="w-5 h-5 text-app-accent" />
            <h3 className="text-sm font-black text-app-text-primary uppercase tracking-wider">Database Status</h3>
          </div>
          <div className="flex items-center justify-between p-4.5 bg-app-bg-secondary/40 border border-app-border/40 rounded-2xl">
            <div>
              <p className="text-xs font-bold text-app-text-primary">MongoDB Atlas Connection</p>
              <p className="text-[10px] text-app-text-secondary mt-1 font-semibold">Connected to cluster: meetminds-cluster-0</p>
            </div>
            <span className="flex items-center gap-1.5 px-3 py-1.5 text-[9px] font-black bg-app-success/15 text-app-success rounded-full uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-app-success animate-pulse"></span>
              Active
            </span>
          </div>
        </div>

        {/* Processing Config */}
        <div className="p-6 bg-app-card border border-app-border rounded-2xl shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <Sliders className="w-5 h-5 text-app-accent" />
            <h3 className="text-sm font-black text-app-text-primary uppercase tracking-wider">Transcription & Chunking</h3>
          </div>
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold text-app-text-primary">Semantic Chunk Size</p>
                <p className="text-[10px] text-app-text-secondary font-bold">Max tokens per vector text chunk.</p>
              </div>
              <select className="px-3.5 py-2 bg-app-bg-secondary border border-app-border rounded-xl text-xs focus:outline-none focus:border-app-accent focus:ring-2 focus:ring-app-accent/20 text-app-text-primary font-semibold shadow-inner transition-colors">
                <option>500 tokens</option>
                <option>1000 tokens</option>
                <option>1500 tokens</option>
              </select>
            </div>
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold text-app-text-primary">Gemini Summary Length</p>
                <p className="text-[10px] text-app-text-secondary font-bold">Depth of generated Minutes of Meeting.</p>
              </div>
              <select className="px-3.5 py-2 bg-app-bg-secondary border border-app-border rounded-xl text-xs focus:outline-none focus:border-app-accent focus:ring-2 focus:ring-app-accent/20 text-app-text-primary font-semibold shadow-inner transition-colors">
                <option>Concise</option>
                <option>Standard</option>
                <option>Detailed</option>
              </select>
            </div>
          </div>
        </div>

        {/* Save button */}
        <div className="flex justify-end pt-2">
          <button className="flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold bg-gradient-to-tr from-app-accent to-app-accent-secondary hover:from-purple-600 hover:to-cyan-400 text-white rounded-full transition-all shadow shadow-app-accent/15 cursor-pointer hover:-translate-y-0.5 active:translate-y-0">
            <Save className="w-4 h-4" />
            <span>Save Settings</span>
          </button>
        </div>
      </div>
    </div>
  );
}
