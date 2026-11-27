import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { Video, ListTodo, HelpCircle, CheckCircle, Plus, ChevronRight, Calendar, Search, Users } from 'lucide-react';
import { motion } from 'framer-motion';

const defaultStats = [
  { name: '📅 Total Meetings', value: '0', change: '+0 this week', icon: Video, color: 'text-app-accent', bg: 'bg-app-accent/10' },
  { name: '🟡 Pending Tasks', value: '0', change: '0 due today', icon: ListTodo, color: 'text-app-warning', bg: 'bg-app-warning/10' },
  { name: '✅ Completed Tasks', value: '0', change: '+0 completed', icon: CheckCircle, color: 'text-app-success', bg: 'bg-app-success/10' },
  { name: '❓ Open Questions', value: '0', change: 'Awaiting answers', icon: HelpCircle, color: 'text-app-danger', bg: 'bg-app-danger/10' },
];

const fallbackMeetings = [
  { id: '1', title: 'Product Sync & Q3 Goals', date: 'July 10, 2026', duration: '45m', attendees: ['Sarah J.', 'Alex R.', 'Priya M.'], status: 'Processed' },
  { id: '2', title: 'Design Review: MeetMinds SaaS UI', date: 'July 09, 2026', duration: '30m', attendees: ['Alex R.', 'Elena R.'], status: 'Processed' },
];

const fallbackActionItems = [
  { task: 'Setup Pinecone vector DB indices', owner: 'Alex Rivera', deadline: 'Jul 15, 2026', status: 'Pending' },
  { task: 'Design database models & connection config', owner: 'Priya Mishra', deadline: 'Jul 15, 2026', status: 'Pending' },
];

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08 }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 100 } }
};

export default function Dashboard() {
  const navigate = useNavigate();
  const [meetings, setMeetings] = useState([]);
  const [allMeetings, setAllMeetings] = useState([]);
  const [actionItems, setActionItems] = useState([]);
  const [stats, setStats] = useState(defaultStats);
  const [loading, setLoading] = useState(true);

  const handleToggleTask = async (meetingId, taskId) => {
    if (!meetingId || !taskId) return;

    let toggledStatus = '';
    // Find the meeting in allMeetings
    const targetMeeting = allMeetings.find(m => (m._id || m.id) === meetingId);
    if (!targetMeeting) return;

    // Toggle the status of the action item inside the meeting
    const updatedMeetingActions = targetMeeting.actionItems.map(item => {
      if (item._id === taskId) {
        toggledStatus = item.status === 'Completed' ? 'Pending' : 'Completed';
        return { ...item, status: toggledStatus };
      }
      return item;
    });

    // Update allMeetings state
    const updatedAllMeetings = allMeetings.map(m => {
      if ((m._id || m.id) === meetingId) {
        return { ...m, actionItems: updatedMeetingActions };
      }
      return m;
    });
    setAllMeetings(updatedAllMeetings);

    // Update meetings state (sliced list of 3)
    setMeetings(updatedAllMeetings.slice(0, 3));

    // Re-flatten and slice actionItems list (first 4 items)
    const allActions = updatedAllMeetings.flatMap(m => 
      (m.actionItems || []).map(item => ({
        ...item,
        meetingId: m._id || m.id
      }))
    );
    setActionItems(allActions.slice(0, 4));

    // Update stats counters
    if (toggledStatus) {
      setStats(prevStats => prevStats.map(stat => {
        if (stat.name.includes('Pending')) {
          const newVal = Math.max(0, Number(stat.value) + (toggledStatus === 'Completed' ? -1 : 1));
          return { ...stat, value: String(newVal), change: `${newVal} tasks active` };
        }
        if (stat.name.includes('Completed')) {
          const newVal = Math.max(0, Number(stat.value) + (toggledStatus === 'Completed' ? 1 : -1));
          return { ...stat, value: String(newVal), change: `+${newVal} completed` };
        }
        return stat;
      }));
    }

    // Call API PUT to persist in DB
    try {
      await api.put(`/meetings/${meetingId}`, { actionItems: updatedMeetingActions });
    } catch (err) {
      console.error('Failed to toggle dashboard task in DB:', err);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await api.get('/meetings');
        const data = res.data;
        
        setAllMeetings(data);
        // Populate stats, meetings, action items from real data
        setMeetings(data.slice(0, 3));
        
        const allActions = data.flatMap(m => 
          (m.actionItems || []).map(item => ({
            ...item,
            meetingId: m._id || m.id
          }))
        );
        setActionItems(allActions.slice(0, 4));

        const totalMeetings = data.length;
        const pending = allActions.filter(a => a.status === 'Pending').length;
        const completed = allActions.filter(a => a.status === 'Completed').length;
        const totalOpenQuestions = data.reduce((acc, m) => acc + (m.openQuestions?.length || 0), 0);

        setStats([
          { name: '📅 Total Meetings', value: String(totalMeetings), change: `+${data.filter(m => new Date(m.createdAt) > new Date(Date.now() - 7 * 24 * 3600 * 1000)).length} this week`, icon: Video, color: 'text-app-accent', bg: 'bg-app-accent/10' },
          { name: '🟡 Pending Tasks', value: String(pending), change: `${pending} tasks active`, icon: ListTodo, color: 'text-app-warning', bg: 'bg-app-warning/10' },
          { name: '✅ Completed Tasks', value: String(completed), change: `+${completed} completed`, icon: CheckCircle, color: 'text-app-success', bg: 'bg-app-success/10' },
          { name: '❓ Open Questions', value: String(totalOpenQuestions), change: 'Awaiting answers', icon: HelpCircle, color: 'text-app-danger', bg: 'bg-app-danger/10' },
        ]);
      } catch (err) {
        console.warn('API error, falling back to mock dashboard data', err);
        setMeetings(fallbackMeetings);
        setAllMeetings(fallbackMeetings);
        const mappedFallback = fallbackActionItems.map(item => ({ ...item, meetingId: '1' }));
        setActionItems(mappedFallback);
        setStats([
          { name: '📅 Total Meetings', value: '12', change: '+2 this week', icon: Video, color: 'text-app-accent', bg: 'bg-app-accent/10' },
          { name: '🟡 Pending Tasks', value: '5', change: '2 due today', icon: ListTodo, color: 'text-app-warning', bg: 'bg-app-warning/10' },
          { name: '✅ Completed Tasks', value: '18', change: '+5 completed', icon: CheckCircle, color: 'text-app-success', bg: 'bg-app-success/10' },
          { name: '❓ Open Questions', value: '3', change: 'Awaiting answers', icon: HelpCircle, color: 'text-app-danger', bg: 'bg-app-danger/10' },
        ]);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  return (
    <div className="space-y-8 pb-12 relative h-full font-sans">
      {/* Premium Search Header Banner with gradients */}
      <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-app-accent via-app-highlight to-app-accent-secondary p-8 text-white shadow-xl shadow-app-accent/15">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.12),transparent)] pointer-events-none"></div>
        <div className="relative z-10 max-w-2xl">
          <span className="text-[10px] font-extrabold uppercase tracking-widest bg-white/20 px-3 py-1 rounded-full text-white/90">
            Enterprise MOM Platform
          </span>
          <h2 className="text-2xl md:text-3xl font-black tracking-tight mt-3">
            Transform Meetings into Actionable Knowledge
          </h2>
          <p className="text-white/80 text-xs md:text-sm mt-2 max-w-lg leading-relaxed font-medium">
            MeetMinds transcribes, summarizes, and vectorizes your meetings, creating a searchable AI brain for your team.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              onClick={() => navigate('/meetings/new')}
              className="px-5 py-2.5 bg-white text-app-accent hover:bg-slate-50 font-extrabold text-xs rounded-xl shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0 flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Ingest Meeting</span>
            </button>
            <button
              onClick={() => navigate('/search')}
              className="px-5 py-2.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-extrabold text-xs rounded-xl transition-all hover:-translate-y-0.5 active:translate-y-0 flex items-center gap-1.5 cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>Ask Meeting Brain</span>
            </button>
          </div>
        </div>
      </div>

      {/* Statistics Cards Grid */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
      >
        {stats.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={i}
              variants={itemVariants}
              whileHover={{ y: -3, transition: { duration: 0.2 } }}
              className="p-6 bg-app-card border border-app-border rounded-2xl shadow-sm hover:shadow-md hover:border-app-accent/20 transition-all flex items-center justify-between"
            >
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-app-text-secondary block uppercase tracking-wider">{stat.name}</span>
                <span className="text-3xl font-black text-app-text-primary block">{stat.value}</span>
                <span className="text-[10px] text-app-text-secondary font-bold block">{stat.change}</span>
              </div>
              <div className={`w-12 h-12 rounded-xl ${stat.bg} ${stat.color} flex items-center justify-center`}>
                <Icon className="w-5.5 h-5.5" />
              </div>
            </motion.div>
          );
        })}
      </motion.div>

      {/* Meeting History and Action Items Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Recent Meetings (2 cols width) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex justify-between items-center px-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-app-text-secondary">Recent Meetings</h3>
            <button
              onClick={() => navigate('/meetings')}
              className="text-xs font-extrabold text-app-accent flex items-center hover:gap-1 transition-all cursor-pointer"
            >
              <span>View All</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-3.5">
            {loading ? (
              <div className="p-8 text-center text-xs text-app-text-secondary bg-app-card border border-app-border rounded-2xl">
                Loading meetings...
              </div>
            ) : meetings.length === 0 ? (
              <div className="p-8 text-center text-xs text-app-text-secondary bg-app-card border border-app-border rounded-2xl">
                No meetings found. Ingest a meeting to get started!
              </div>
            ) : (
              meetings.map((meeting) => (
                <div
                  key={meeting.id || meeting._id}
                  onClick={() => navigate(`/meetings/${meeting.id || meeting._id}`)}
                  className="p-5 bg-app-card border border-app-border rounded-2xl hover:border-app-accent/30 hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex justify-between items-center group"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-app-accent/10 text-app-accent flex items-center justify-center shrink-0">
                      <Video className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-xs md:text-sm font-bold text-app-text-primary group-hover:text-app-accent transition-colors">
                        {meeting.title}
                      </h4>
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
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="px-2.5 py-1 text-[9px] font-extrabold bg-app-success/10 text-app-success rounded-full uppercase tracking-wider">
                      {meeting.embeddingStatus || meeting.status || 'Processed'}
                    </span>
                    <ChevronRight className="w-4 h-4 text-app-text-secondary group-hover:text-app-accent" />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Column: Recent Action Items */}
        <div className="space-y-4">
          <div className="px-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-app-text-secondary">Recent Tasks</h3>
          </div>

          <div className="p-5 bg-app-card border border-app-border rounded-2xl space-y-4 shadow-sm">
            {loading ? (
              <div className="text-center text-xs text-app-text-secondary py-4">Loading tasks...</div>
            ) : actionItems.length === 0 ? (
              <div className="text-center text-xs text-app-text-secondary py-4">No tasks found.</div>
            ) : (
              actionItems.map((item, index) => (
                <div key={index} className="flex items-start justify-between gap-3 pb-3 border-b border-app-border/40 last:border-b-0 last:pb-0">
                  <div className="flex gap-2.5">
                    <input
                      type="checkbox"
                      checked={item.status === 'Completed'}
                      onChange={() => handleToggleTask(item.meetingId, item._id || item.id)}
                      className="mt-1 rounded border-app-border text-app-accent focus:ring-app-accent accent-app-accent cursor-pointer"
                    />
                    <div>
                      <p className={`text-xs font-bold leading-relaxed text-app-text-primary ${item.status === 'Completed' ? 'line-through text-app-text-secondary/70' : ''}`}>
                        {item.task}
                      </p>
                      <div className="flex items-center gap-2 mt-2 font-semibold">
                        <span className="text-[9px] text-app-accent bg-app-accent/5 px-2 py-0.5 rounded">
                          {item.owner}
                        </span>
                        <span className="text-[9px] text-app-text-secondary font-bold">
                          {item.deadline || 'No deadline'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Floating Action Button - Modern Violet Gradient */}
      <motion.button
        whileHover={{ scale: 1.05, y: -2 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => navigate('/meetings/new')}
        className="fixed bottom-8 right-8 w-14 h-14 bg-gradient-to-tr from-app-accent to-app-accent-secondary hover:from-purple-600 hover:to-cyan-400 text-white rounded-full flex items-center justify-center shadow-lg shadow-app-accent/20 cursor-pointer z-50 border border-white/10"
        aria-label="Add meeting"
      >
        <Plus className="w-7 h-7" />
      </motion.button>
    </div>
  );
}
