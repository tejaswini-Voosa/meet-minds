import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { Upload, FileText, ArrowRight, Clock, Activity, Sparkles, AlertCircle, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function NewMeeting() {
  const navigate = useNavigate();
  const textareaRef = useRef(null);
  
  // Steps: 'select' | 'upload' | 'paste' | 'review'
  const [step, setStep] = useState('select');
  const [title, setTitle] = useState('');
  const [transcript, setTranscript] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // Audio Upload States
  const [audioFile, setAudioFile] = useState(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcribeError, setTranscribeError] = useState('');

  // Auto-expand textarea height logic
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [transcript, step]);

  // File drag & drop handlers
  const handleFileChange = (e) => {
    setTranscribeError('');
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const filenameLower = file.name.toLowerCase();
      const isSupported = filenameLower.endsWith('.mp3') || filenameLower.endsWith('.wav') || filenameLower.endsWith('.m4a') || file.type.includes('audio');
      
      if (!isSupported) {
        setAudioFile(null);
        setTranscribeError('Unsupported audio format. Please upload MP3, WAV, or M4A files.');
        return;
      }

      setAudioFile(file);
    }
  };

  // Trigger Gemini Speech-to-Text translation
  const handleTranscribe = async () => {
    if (!audioFile) return;
    setIsTranscribing(true);
    setTranscribeError('');

    const formData = new FormData();
    formData.append('audio', audioFile);

    try {
      console.log('Sending transcription request to backend...');
      const res = await api.post('/meetings/transcribe', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setTranscript(res.data.transcript);
      if (!title) {
        // Auto default title
        setTitle(`Meeting logs: ${new Date().toLocaleDateString()}`);
      }
      setStep('review');
    } catch (err) {
      console.error('Audio transcription error response:', err);
      const errMsg = err.response?.data?.error || err.response?.data?.message || err.message;
      setTranscribeError(`Audio transcription failed: ${errMsg}`);
    } finally {
      setIsTranscribing(false);
    }
  };

  // Submit parsed transcript to clean & summarize (MOM generation)
  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setSubmitError('');

    // Input validation
    if (!title || !title.trim()) {
      setSubmitError('Empty transcript: Title cannot be empty.');
      return;
    }
    if (!transcript || !transcript.trim()) {
      setSubmitError('Empty transcript: Transcript content cannot be empty.');
      return;
    }

    setIsSubmitting(true);
    try {
      console.log('Submitting transcript to backend for MOM generation...');
      const res = await api.post('/meetings', {
        title: title.trim(),
        rawTranscript: transcript.trim()
      });
      navigate(`/meetings/${res.data._id || res.data.id}`);
    } catch (err) {
      console.error('MOM synthesis error response:', err);
      const errMsg = err.response?.data?.error || err.response?.data?.message || err.message;
      
      // Map exact backend thrown exceptions to user friendly alerts
      if (errMsg.includes('API key') || errMsg.includes('KEY_INVALID')) {
        setSubmitError('Invalid API key: Check backend key configurations.');
      } else if (errMsg.includes('unavailable') || errMsg.includes('quota') || errMsg.includes('limit')) {
        setSubmitError('Gemini API unavailable: Service limits or rate quotas exceeded.');
      } else if (errMsg.includes('JSON')) {
        setSubmitError('JSON parsing failed: AI model returned unstructured text.');
      } else if (errMsg.includes('save failed') || errMsg.includes('MongoDB')) {
        setSubmitError('MongoDB save failed: Database connection exception.');
      } else {
        setSubmitError(`Ingestion pipeline failed: ${errMsg}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-12 px-4 font-sans flex flex-col justify-center min-h-[80%] select-none">
      {/* Page Title Header */}
      <div className="text-center mb-8">
        <h2 className="text-2xl md:text-3xl font-black text-app-text-primary tracking-tight">Process New Meeting</h2>
        <p className="text-xs md:text-sm text-app-text-secondary mt-2 font-semibold">
          Select an option below to ingest meeting audio or writeups for AI summarization.
        </p>
      </div>

      {/* Dynamic Submit Error Banner */}
      {submitError && (
        <div className="mb-6 p-4 bg-app-danger/10 border border-app-danger/25 text-app-danger text-xs rounded-2xl flex items-start gap-2.5 shadow-sm">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <div>
            <p className="font-bold">Pipeline Error</p>
            <p className="text-[10px] text-app-danger/80 mt-0.5 font-semibold">{submitError}</p>
          </div>
        </div>
      )}

      <AnimatePresence mode="wait">
        
        {/* Step Select Page */}
        {step === 'select' && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="grid grid-cols-1 md:grid-cols-2 gap-6"
          >
            {/* Upload File Option */}
            <div 
              onClick={() => {
                setTranscribeError('');
                setSubmitError('');
                setStep('upload');
              }}
              className="p-8 bg-app-card border border-app-border rounded-3xl cursor-pointer hover:border-app-accent hover:-translate-y-1 transition-all duration-300 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="w-12 h-12 rounded-2xl bg-app-accent/10 text-app-accent flex items-center justify-center mb-6 shadow-sm">
                  <Upload className="w-5.5 h-5.5" />
                </div>
                <h3 className="text-sm md:text-base font-extrabold text-app-text-primary">Upload Audio File</h3>
                <p className="text-xs text-app-text-secondary mt-3 leading-relaxed font-semibold">
                  Upload MP3, WAV, WEBM, or M4A files for automated transcription and analytical generation.
                </p>
              </div>
              <div className="mt-8 flex items-center gap-1 text-[11px] font-extrabold text-app-accent uppercase tracking-wider">
                <span>Proceed</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* Paste Text Option */}
            <div 
              onClick={() => {
                setTranscribeError('');
                setSubmitError('');
                setStep('paste');
              }}
              className="p-8 bg-app-card border border-app-border rounded-3xl cursor-pointer hover:border-app-accent hover:-translate-y-1 transition-all duration-300 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="w-12 h-12 rounded-2xl bg-app-accent-secondary/10 text-app-accent-secondary flex items-center justify-center mb-6 shadow-sm">
                  <FileText className="w-5.5 h-5.5" />
                </div>
                <h3 className="text-sm md:text-base font-extrabold text-app-text-primary">Paste Transcript</h3>
                <p className="text-xs text-app-text-secondary mt-3 leading-relaxed font-semibold">
                  Skip the parsing step and directly input your pre-existing dialogue logs or transcripts.
                </p>
              </div>
              <div className="mt-8 flex items-center gap-1 text-[11px] font-extrabold text-app-accent-secondary uppercase tracking-wider">
                <span>Proceed</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>
          </motion.div>
        )}

        {/* Step Upload File - Centered Card */}
        {step === 'upload' && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="p-8 bg-app-card border border-app-border rounded-3xl space-y-6 shadow-md"
          >
            <div className="text-center">
              <h3 className="text-sm font-bold text-app-text-primary uppercase tracking-widest">Upload Meeting Session</h3>
              <p className="text-[11px] text-app-text-secondary mt-1 font-semibold">Upload an audio recording to extract transcribing context.</p>
            </div>

            <div className="border-2 border-dashed border-app-border hover:border-app-accent rounded-2xl p-10 flex flex-col items-center justify-center cursor-pointer hover:bg-app-accent/[0.01] transition-colors relative shadow-inner">
              <input
                type="file"
                accept="audio/*"
                onChange={handleFileChange}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
              <Upload className="w-10 h-10 text-app-text-secondary mb-4 animate-bounce-slow" />
              <p className="text-xs font-bold text-app-text-primary text-center">
                {audioFile ? audioFile.name : 'Select or drag your audio recording file here'}
              </p>
              <p className="text-[10px] text-app-text-secondary mt-1.5 font-semibold">MP3, WAV, M4A up to 50MB</p>
            </div>

            {/* In-Upload Error Alert */}
            {transcribeError && (
              <div className="p-3 bg-app-danger/10 border border-app-danger/25 text-app-danger text-[11px] rounded-xl flex items-center gap-2 font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{transcribeError}</span>
              </div>
            )}

            <div className="flex justify-between items-center pt-2">
              <button
                onClick={() => {
                  setAudioFile(null);
                  setTranscribeError('');
                  setStep('select');
                }}
                className="px-4.5 py-2.5 text-xs font-bold text-app-text-secondary hover:text-app-text-primary cursor-pointer transition-colors"
              >
                Back
              </button>
              
              {audioFile && (
                <button
                  onClick={handleTranscribe}
                  className="px-6 py-2.5 bg-gradient-to-r from-app-accent to-app-accent-secondary hover:from-purple-600 hover:to-cyan-400 text-white rounded-full text-xs font-bold shadow-md shadow-app-accent/10 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>Transcribe File</span>
                </button>
              )}
            </div>
          </motion.div>
        )}

        {/* Step Paste Text - ChatGPT Style Textarea Auto-expand */}
        {step === 'paste' && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="p-8 bg-app-card border border-app-border rounded-3xl space-y-6 shadow-md"
          >
            <div className="text-center border-b border-app-border/40 pb-4">
              <h3 className="text-sm font-bold text-app-text-primary uppercase tracking-widest">Paste Meeting Transcript</h3>
              <p className="text-[11px] text-app-text-secondary mt-1 font-semibold">Directly paste your meeting transcripts below.</p>
            </div>

            <div className="space-y-5">
              <div>
                <label className="block text-[10px] font-bold text-app-text-secondary uppercase tracking-widest mb-1.5">Meeting Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setSubmitError('');
                    setTitle(e.target.value);
                  }}
                  placeholder="Sprint Review – MeetMinds AI Platform"
                  className="w-full px-4 py-3 bg-app-bg-secondary border border-app-border rounded-xl text-xs md:text-sm focus:outline-none focus:border-app-accent focus:ring-2 focus:ring-app-accent/20 text-app-text-primary font-semibold transition-all shadow-inner"
                />
              </div>
              
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-[10px] font-bold text-app-text-secondary uppercase tracking-widest">Transcript Script</label>
                  <span className="text-[9px] font-bold text-app-text-secondary">{transcript.length} characters</span>
                </div>
                <textarea
                  ref={textareaRef}
                  rows={6}
                  value={transcript}
                  onChange={(e) => {
                    setSubmitError('');
                    setTranscript(e.target.value);
                  }}
                  placeholder="Sarah: Let's start the standup review sync..."
                  className="w-full px-4 py-3 bg-app-bg-secondary border border-app-border rounded-xl text-xs md:text-sm focus:outline-none focus:border-app-accent focus:ring-2 focus:ring-app-accent/20 text-app-text-primary font-mono leading-relaxed resize-none transition-all shadow-inner overflow-hidden min-h-[140px]"
                />
              </div>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-app-border/40">
              <button
                onClick={() => setStep('select')}
                className="px-4.5 py-2.5 text-xs font-bold text-app-text-secondary hover:text-app-text-primary cursor-pointer transition-colors"
              >
                Back
              </button>
              <button
                onClick={() => setStep('review')}
                disabled={!title.trim() || !transcript.trim()}
                className="px-6 py-2.5 bg-gradient-to-r from-app-accent to-app-accent-secondary hover:from-purple-600 hover:to-cyan-400 text-white rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50 shadow-md shadow-app-accent/15"
              >
                <span>Preview Transcript</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}

        {/* Step Review / Edit Transcript (Editable preview before MOM synthesis) */}
        {step === 'review' && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="p-8 bg-app-card border border-app-border rounded-3xl space-y-6 shadow-md"
          >
            <div className="flex items-center justify-between border-b border-app-border/45 pb-4">
              <h3 className="text-sm font-bold text-app-text-primary uppercase tracking-widest flex items-center gap-1.5">
                <Sparkles className="w-4.5 h-4.5 text-app-accent animate-pulse" />
                <span>Verify Meeting Script</span>
              </h3>
              <span className="px-2.5 py-1 rounded bg-app-success/15 text-app-success text-[10px] font-black uppercase tracking-wider">
                Ready to Process
              </span>
            </div>

            <div className="space-y-5">
              <div>
                <label className="block text-[10px] font-bold text-app-text-secondary uppercase tracking-widest mb-1.5">Meeting Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => {
                    setSubmitError('');
                    setTitle(e.target.value);
                  }}
                  className="w-full px-4 py-3 bg-app-bg-secondary border border-app-border rounded-xl text-xs md:text-sm focus:outline-none focus:border-app-accent focus:ring-2 focus:ring-app-accent/20 text-app-text-primary font-semibold transition-all shadow-inner"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-[10px] font-bold text-app-text-secondary uppercase tracking-widest">Verify & Edit Dialogues</label>
                  <span className="text-[9px] font-bold text-app-text-secondary">{transcript.length} characters</span>
                </div>
                <textarea
                  ref={textareaRef}
                  rows={8}
                  required
                  value={transcript}
                  onChange={(e) => {
                    setSubmitError('');
                    setTranscript(e.target.value);
                  }}
                  className="w-full px-4 py-3 bg-app-bg-secondary border border-app-border rounded-xl text-xs md:text-sm focus:outline-none focus:border-app-accent focus:ring-2 focus:ring-app-accent/20 text-app-text-primary font-mono leading-relaxed resize-none transition-all shadow-inner overflow-hidden min-h-[180px]"
                />
              </div>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-app-border/40">
              <button
                onClick={() => {
                  setStep('select');
                  setAudioFile(null);
                  setSubmitError('');
                  setTranscribeError('');
                }}
                className="px-4.5 py-2.5 text-xs font-bold text-app-text-secondary hover:text-app-text-primary cursor-pointer transition-colors"
              >
                Reset
              </button>
              <button
                onClick={handleSubmit}
                disabled={isSubmitting || !title.trim() || !transcript.trim()}
                className="px-6 py-2.5 bg-gradient-to-r from-app-accent to-app-accent-secondary hover:from-purple-600 hover:to-cyan-400 text-white rounded-full text-xs font-bold shadow-md shadow-app-accent/15 transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {isSubmitting ? 'Synthesizing Minutes...' : 'Generate AI Minutes'}
                <Sparkles className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Transcribing Loading overlay */}
      {isTranscribing && (
        <div className="fixed inset-0 z-50 bg-app-bg/85 backdrop-blur-sm flex flex-col items-center justify-center">
          <div className="p-8 bg-app-card border border-app-border rounded-3xl text-center space-y-4 max-w-sm shadow-2xl">
            <div className="w-10 h-10 border-3 border-app-accent border-t-transparent rounded-full animate-spin mx-auto"></div>
            <h4 className="text-xs font-black text-app-text-primary uppercase tracking-widest">MeetMinds AI Transcribing...</h4>
            <p className="text-[11px] text-app-text-secondary leading-relaxed font-semibold">Gemini is parsing the voice logs to construct speaker dialogues. This will take a moment.</p>
          </div>
        </div>
      )}
    </div>
  );
}
