import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { Video, ChevronRight, Calendar, Users } from 'lucide-react';

const fallbackMeetings = [
  {
    _id: '1',
    title: 'Product Sync & Q3 Goals',
    date: 'July 10, 2026',
    duration: '45 mins',
    attendees: ['Sarah Jenkins', 'Alex Rivera', 'Priya Mishra'],
    summary: 'Aligned on Product Goals, API specification review, and deployment timeline.',
    status: 'Processed',
  },
  {
    _id: '2',
    title: 'Design Review: MeetMinds SaaS UI',
    date: 'July 09, 2026',
    duration: '30 mins',
    attendees: ['Alex Rivera', 'Elena Rostova'],
    summary: 'Reviewed mockups for dashboard, sidebar layout, dark theme accents, and detail panels.',
    status: 'Processed',
  },
];

export default function MeetingsList() {
  const navigate = useNavigate();
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchMeetings = async () => {
      try {
        const res = await api.get('/meetings');
        const data = res.data;
        setMeetings(data);
      } catch (err) {
        console.warn('API error, loading fallback mock meetings', err);
        setMeetings(fallbackMeetings);
      } finally {
        setLoading(false);
      }
    };
    fetchMeetings();
  }, []);

  return (
    <div className="max-w-4xl mx-auto py-6 font-sans">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h2 className="text-2xl font-black text-app-text-primary tracking-tight">Meetings Archive</h2>
          <p className="text-xs text-app-text-secondary mt-1.5 font-bold">A comprehensive history of all ingested voice dialogue and transcripts.</p>
        </div>
      </div>

      <div className="space-y-4">
        {loading ? (
          <div className="p-12 text-center text-xs text-app-text-secondary bg-app-card border border-app-border rounded-2xl">
            <div className="w-6 h-6 border-2 border-app-accent border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
            <span>Loading meetings archive...</span>
          </div>
        ) : meetings.length === 0 ? (
          <div className="p-12 text-center text-xs text-app-text-secondary bg-app-card border border-app-border rounded-2xl font-bold">
            No meetings found. Start by uploading an audio recording or pasting a transcript.
          </div>
        ) : (
          meetings.map((meeting) => (
            <div
              key={meeting._id || meeting.id}
              onClick={() => navigate(`/meetings/${meeting._id || meeting.id}`)}
              className="p-6 bg-app-card border border-app-border rounded-2xl hover:border-app-accent/30 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-6 group"
            >
              <div className="flex items-start gap-4 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-app-accent/10 text-app-accent flex items-center justify-center shrink-0 shadow-sm">
                  <Video className="w-5.5 h-5.5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm md:text-base font-bold text-app-text-primary group-hover:text-app-accent transition-colors truncate">
                    {meeting.title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 mt-2 text-[9px] md:text-[10px] font-bold">
                    <span className="flex items-center gap-1 bg-app-bg-secondary px-2 py-0.5 rounded text-app-text-secondary">
                      <Calendar className="w-3 h-3 text-app-accent" />
                      {meeting.date}
                    </span>
                    <span className="flex items-center gap-1 bg-purple-500/5 text-purple-400 px-2 py-0.5 rounded border border-purple-500/10">
                      <span>📝</span>
                      <span>{meeting.decisions?.length || 0} Decisions</span>
                    </span>
                    <span className="flex items-center gap-1 bg-emerald-500/5 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/10">
                      <span>✅</span>
                      <span>{meeting.actionItems?.length || 0} Tasks</span>
                    </span>
                    <span className="flex items-center gap-1 bg-amber-500/5 text-amber-400 px-2 py-0.5 rounded border border-amber-500/10">
                      <span>❓</span>
                      <span>{meeting.openQuestions?.length || 0} Open Qs</span>
                    </span>
                    <span className="flex items-center gap-1 bg-cyan-500/5 text-cyan-400 px-2 py-0.5 rounded border border-cyan-500/10">
                      <span>⏱</span>
                      <span>{meeting.duration || '45 mins'}</span>
                    </span>
                  </div>
                  <p className="text-xs text-app-text-secondary mt-3 line-clamp-2 max-w-2xl leading-relaxed font-semibold">
                    {meeting.summary}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 self-end md:self-center shrink-0">
                <span className="px-2.5 py-1 text-[9px] font-extrabold bg-app-success/10 text-app-success rounded-full uppercase tracking-wider">
                  {meeting.embeddingStatus || meeting.status || 'Processed'}
                </span>
                <button className="p-2 text-app-text-secondary group-hover:text-app-accent group-hover:bg-app-bg-secondary rounded-xl transition-all cursor-pointer">
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
