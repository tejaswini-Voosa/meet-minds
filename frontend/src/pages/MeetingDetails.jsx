import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { Calendar, Users, Clock, Sparkles, CheckSquare, Send, Check, CheckCircle, HelpCircle, Activity, ChevronRight, User, AlertCircle, Mail, Download, Copy, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const fallbackMeetingDetails = {
  _id: '1',
  title: 'Product Sync & Q3 Goals',
  date: 'July 10, 2026',
  duration: '45 mins',
  attendees: ['Sarah Jenkins', 'Alex Rivera', 'Priya Mishra'],
  rawTranscript: `Sarah: Hey everyone, let's kick off. We need to align on the tech stack and backend strategy for MeetMinds.
Alex: I looked at Express and Fastify. I think Express is very robust and fits MVC perfectly.
Priya: I agree, Express is great. What about the database? Do we go relational or Document?
Sarah: Let's stick with MongoDB Atlas. Document store fits the meeting logs and summaries perfectly. And we'll layer in Pinecone for vector search chunks.
Alex: Sound strategy. I'll spin up MongoDB cluster.
Priya: I'll design the Meeting Schema and configure the Node connections.
Sarah: Awesome. For vector database, let's configure Pinecone. Let's aim to have the basic schema and vector storage ready by next Wednesday.
Alex: I'll get that set up.
Priya: What about AI summary prompts?
Sarah: Let's use Gemini 1.5. I'll define the prompt template to clean transcripts, extract minutes, and separate action items into a clean JSON array.
Priya: Great. Let's touch base next Monday.`,
  cleanTranscript: `[00:02] Sarah: Meeting started. Agenda: Align on MeetMinds tech stack and backend.
[00:15] Alex: Recommends Express.js for the MVC architecture.
[00:45] Priya: Agrees with Express. Inquires about SQL vs Document DB choice.
[01:10] Sarah: Selects MongoDB Atlas for document storage because it suits meeting logs. Decisions made: Layer in Pinecone for semantic vector search chunks.
[01:50] Alex: Actions: Spin up MongoDB cluster and setup Pinecone vector database index.
[02:10] Priya: Actions: Design the database models and connection utilities.
[02:40] Sarah: Actions: Setup Gemini API prompt template to extract MOM JSON representation. Goal: Basic schema and database connection completed by next Wednesday.`,
  summary: 'Aligned on Product Goals, API specification review, and database deployment strategy.',
  discussionPoints: [
    "Choosing Node/Express for MVC structure backend.",
    "Selecting MongoDB Atlas for document storage due to unstructured nature of meeting logs.",
    "Using Pinecone vector database index to store segmented transcript chunk embeddings for semantic query answers."
  ],
  decisions: [
    "Use Express.js for the backend framework.",
    "Store meeting logs in MongoDB Atlas.",
    "Utilize Pinecone vector search database.",
    "Implement Gemini 1.5 API wrapper for summary generation."
  ],
  openQuestions: [
    "Do we need multi-tenancy support for MongoDB collections in this phase?",
    "What is the maximum token limit for Pinecone chunks before we lose context?"
  ],
  actionItems: [
    { _id: 'a1', task: "Spin up MongoDB Atlas cluster and setup Pinecone index", owner: "Alex Rivera", deadline: "Monday", priority: "High", status: "Pending" },
    { _id: 'a2', task: "Design database schemas (Meeting Model) and config connections", owner: "Priya Mishra", deadline: "Tuesday", priority: "High", status: "Pending" },
    { _id: 'a3', task: "Setup Gemini API prompt template and MOM parsing utility", owner: "Sarah Jenkins", deadline: "Monday", priority: "Medium", status: "Pending" }
  ],
  emailDraft: '',
  unresolvedTopics: []
};

const parseEmailDraft = (text, defaultSubject = '') => {
  if (!text) return { subject: defaultSubject, body: '' };
  
  const subjectMatch = text.match(/^Subject:\s*(.*)/i);
  if (subjectMatch) {
    const subject = subjectMatch[1].trim();
    let body = text.replace(/^Subject:\s*(.*)/i, '').trim();
    if (body.toLowerCase().startsWith('body:')) {
      body = body.substring(5).trim();
    }
    return { subject, body };
  }
  
  return { subject: defaultSubject, body: text };
};

const parseDeadline = (deadlineStr) => {
  if (!deadlineStr) return null;
  const lower = deadlineStr.toLowerCase().trim();
  if (lower === 'today') return new Date();
  if (lower === 'tomorrow') {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d;
  }
  if (lower === 'not specified' || lower === 'n/a') return null;
  
  const parsed = Date.parse(deadlineStr);
  if (!isNaN(parsed)) return new Date(parsed);
  
  const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const today = new Date();
  const todayDay = today.getDay();
  
  for (let i = 0; i < weekdays.length; i++) {
    if (lower.includes(weekdays[i])) {
      const targetDay = i;
      let diff = targetDay - todayDay;
      if (diff <= 0) diff += 7;
      const d = new Date();
      d.setDate(today.getDate() + diff);
      return d;
    }
  }
  
  return null;
};

const getDeadlineStatus = (deadlineStr) => {
  const date = parseDeadline(deadlineStr);
  if (!date) return 'upcoming';
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  
  const diffTime = target.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  if (diffDays < 0) return 'overdue';
  if (diffDays === 0) return 'today';
  return 'upcoming';
};

export default function MeetingDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const chatEndRef = useRef(null);
  
  const [meeting, setMeeting] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('summary');
  
  // Chat States
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState([
    { sender: 'AI', text: "Hello! I am your Meeting Brain. Ask me any questions regarding this meeting." }
  ]);
  const [isSendingChat, setIsSendingChat] = useState(false);

  // Phase 3 States
  const [emailDraft, setEmailDraft] = useState('');
  const [isGeneratingEmail, setIsGeneratingEmail] = useState(false);
  const [unresolvedTopics, setUnresolvedTopics] = useState([]);
  const [isAnalyzingUnresolved, setIsAnalyzingUnresolved] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [emailMode, setEmailMode] = useState('team');
  const [selectedAssignee, setSelectedAssignee] = useState('');

  const renderEmailBodyWithHighlights = (bodyText) => {
    if (!bodyText) return null;
    
    let formatted = bodyText;
    
    // 1. Highlight attendees' names
    if (meeting?.attendees && meeting.attendees.length > 0) {
      meeting.attendees.forEach(name => {
        if (name && name.trim() && name.trim().length > 1) {
          const escapedName = name.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
          const regex = new RegExp(`\\b(${escapedName})\\b`, 'gi');
          formatted = formatted.replace(regex, '<span class="bg-app-accent/15 text-app-accent px-1.5 py-0.5 rounded-lg font-extrabold">$1</span>');
        }
      });
    }
    
    // 2. Highlight deadlines/dates
    const datePatterns = [
      /\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/gi,
      /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:st|nd|rd|th)?\b/gi,
      /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(January|February|March|April|May|June|July|August|September|October|November|December)\b/gi,
      /\b(next\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|week|month))\b/gi,
      /\b(by\s+Friday|by\s+Monday|by\s+next\s+week)\b/gi
    ];
    
    datePatterns.forEach(pattern => {
      formatted = formatted.replace(pattern, (match) => {
        if (match.startsWith('<span')) return match;
        return `<span class="bg-app-highlight/15 text-app-highlight px-1.5 py-0.5 rounded-lg font-extrabold">${match}</span>`;
      });
    });
    
    return (
      <div 
        className="text-xs md:text-sm text-app-text-primary leading-relaxed whitespace-pre-line select-text"
        dangerouslySetInnerHTML={{ __html: formatted }}
      />
    );
  };

  const getEmailDetails = () => {
    if (!emailDraft) {
      return { subject: '', body: '', parsedObj: null };
    }
    
    let parsed = null;
    try {
      parsed = JSON.parse(emailDraft);
    } catch (err) {
      console.warn('Failed to parse emailDraft as JSON.', err);
    }
    
    if (!parsed || typeof parsed !== 'object') {
      return {
        subject: `Meeting Follow-up – ${meeting?.title || 'Sync'}`,
        body: emailDraft,
        parsedObj: null
      };
    }
    
    if (emailMode === 'team') {
      const decisionsText = parsed.decisions && parsed.decisions.length > 0
        ? parsed.decisions.map(d => `• ${d}`).join('\n\n')
        : '• No major decisions were recorded.';
        
      const groupedItems = {};
      if (parsed.actionItems && Array.isArray(parsed.actionItems)) {
        parsed.actionItems.forEach(item => {
          const owner = item.owner || 'Unassigned';
          if (!groupedItems[owner]) groupedItems[owner] = [];
          groupedItems[owner].push(item);
        });
      }
      
      let actionItemsText = '';
      const owners = Object.keys(groupedItems);
      if (owners.length > 0) {
        actionItemsText = owners.map(owner => {
          const items = groupedItems[owner].map(item => 
            `• ${item.task}\n  Deadline: ${item.deadline || 'Not specified'}\n  Priority: ${item.priority || 'Medium'}`
          ).join('\n\n');
          return `${owner}\n\n${items}`;
        }).join('\n\n-------------------\n\n');
      } else {
        actionItemsText = '• No action items were assigned.';
      }
      
      const pendingText = parsed.pendingTopics && parsed.pendingTopics.length > 0
        ? parsed.pendingTopics.map(p => `• ${p}`).join('\n\n')
        : '• No pending topics or open questions recorded.';
        
      const formattedBody = `Dear Team,

${parsed.introduction || "Thank you for attending today's meeting.\n\nBelow is a summary of the agreed action items and next steps."}

━━━━━━━━━━━━━━━━━━━━

📌 Key Decisions

${decisionsText}

━━━━━━━━━━━━━━━━━━━━

✅ Action Items

${actionItemsText}

━━━━━━━━━━━━━━━━━━━━

⚠ Pending Topics

${pendingText}

━━━━━━━━━━━━━━━━━━━━

Next Meeting

${parsed.nextMeeting || 'Next meeting date will be announced.'}

━━━━━━━━━━━━━━━━━━━━

${parsed.closing || "Please update your assigned tasks inside MeetMinds once completed.\n\nThank you,\n\nMeetMinds AI"}`;

      return {
        subject: parsed.subject || `Meeting Follow-up – ${meeting?.title || 'Sync'}`,
        body: formattedBody,
        parsedObj: parsed
      };
    } else {
      const assignee = selectedAssignee || 'Team Member';
      const assigneeTasks = (parsed.actionItems || []).filter(item => 
        item.owner && item.owner.toLowerCase().trim() === assignee.toLowerCase().trim()
      );
      
      let tasksText = '';
      if (assigneeTasks.length > 0) {
        tasksText = assigneeTasks.map((item, index) => 
          `Task ${index + 1}\n${item.task}\n\nDeadline:\n${item.deadline || 'Not specified'}\n\nPriority:\n${item.priority || 'Medium'}`
        ).join('\n\n');
      } else {
        tasksText = `You have no assigned tasks from today's meeting.`;
      }
      
      const taskCountText = assigneeTasks.length === 1 
        ? '1 assigned task' 
        : `${assigneeTasks.length} assigned tasks`;
        
      const personalBody = `Hi ${assignee},

You have ${taskCountText} from today's meeting.

${tasksText}

Please update the task status inside MeetMinds once completed.

Regards,

MeetMinds AI`;

      return {
        subject: `Your Assigned Tasks – ${meeting?.title || 'Sprint Planning'}`,
        body: personalBody,
        parsedObj: parsed
      };
    }
  };

  const suggestPrompts = [
    "Who proposed MongoDB?",
    "Which tasks are still pending?",
    "Who owns Pinecone?",
    "What remains unresolved?",
    "Summarize today's meeting.",
    "Which deployment platform was selected?",
    "What did Sarah say?",
    "Did Rahul finish the dashboard?"
  ];

  useEffect(() => {
    const fetchMeeting = async () => {
      try {
        const res = await api.get(`/meetings/${id}`);
        const data = res.data;
        setMeeting(data);
        setEmailDraft(data.emailDraft || '');
        setUnresolvedTopics(data.unresolvedTopics || []);
      } catch (err) {
        console.warn('API error, loading fallback meeting details', err);
        setMeeting(fallbackMeetingDetails);
        setEmailDraft(fallbackMeetingDetails.emailDraft || '');
        setUnresolvedTopics(fallbackMeetingDetails.unresolvedTopics || []);
      } finally {
        setLoading(false);
      }
    };
    fetchMeeting();
  }, [id]);

  useEffect(() => {
    if (meeting && meeting.actionItems && meeting.actionItems.length > 0) {
      const withOwner = meeting.actionItems.find(item => item.owner && item.owner !== 'Unassigned');
      const firstAssignee = withOwner ? withOwner.owner : meeting.actionItems[0].owner;
      setSelectedAssignee(firstAssignee || '');
    }
  }, [meeting]);

  // Scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const handleSendMessage = async (e, customText = '') => {
    if (e) e.preventDefault();
    const query = customText || chatInput;
    if (!query.trim() || isSendingChat) return;

    const userMsg = { sender: 'User', text: query };
    setChatMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setIsSendingChat(true);

    try {
      console.log('Sending message query to backend RAG chat...');
      const res = await api.post(`/meetings/${id}/chat`, {
        query,
        history: chatMessages.map(m => ({ sender: m.sender, text: m.text }))
      });
      
      const aiMsg = {
        sender: 'AI',
        text: res.data.answer,
        meetingTitle: res.data.meetingTitle,
        confidence: res.data.confidence,
        sources: res.data.sources
      };
      
      setChatMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      console.error('RAG Chat consultation failed:', err);
      const errMsg = err.response?.data?.error || err.response?.data?.message || err.message;
      setChatMessages((prev) => [...prev, { sender: 'AI', text: `Failed to consult Meeting Brain: ${errMsg}` }]);
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleSuggestionClick = (promptText) => {
    handleSendMessage(null, promptText);
  };

  // Email drafts Actions
  const handleGenerateEmail = async () => {
    setIsGeneratingEmail(true);
    try {
      const res = await api.post(`/meetings/${id}/email`);
      setEmailDraft(res.data.emailDraft);
    } catch (err) {
      console.error(err);
      alert('Error generating email draft. Running mock template.');
      setEmailDraft(`Subject: Follow-up & Action Items: ${meeting.title}

Dear Team,

Below is the summary & action items from our sync regarding "${meeting.title}":

Summary:
${meeting.summary}

Decisions:
${meeting.decisions.map(d => `* ${d}`).join('\n')}

Action Items:
* Priya Mishra: Design schemas and connections (Due: Tuesday)
* Alex Rivera: Set up MongoDB and Pinecone indexes (Due: Monday)

Best,
MeetMinds AI Admin`);
    } finally {
      setIsGeneratingEmail(false);
    }
  };

  const handleGenerateUnresolved = async () => {
    setIsAnalyzingUnresolved(true);
    try {
      const res = await api.post(`/meetings/${id}/unresolved`);
      setUnresolvedTopics(res.data.unresolvedTopics);
    } catch (err) {
      console.error(err);
      setUnresolvedTopics([
        { topic: "AWS Storage integration vs Local GridFS storage file choice", lastMentioned: "Meeting #1: Initial Architecture", status: "Pending" },
        { topic: "Pinecone index shard scaling cost parameters", lastMentioned: "Meeting #2: RAG Pipeline Design", status: "In-Progress" }
      ]);
    } finally {
      setIsAnalyzingUnresolved(false);
    }
  };

  const handleCopyEmail = () => {
    const { subject, body } = getEmailDetails();
    const fullText = `Subject: ${subject}\n\n${body}`;
    navigator.clipboard.writeText(fullText);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
  };

  const handleDownloadEmail = () => {
    const { subject, body } = getEmailDetails();
    const fullText = `Subject: ${subject}\n\n${body}`;
    const element = document.createElement("a");
    const file = new Blob([fullText], {type: 'text/plain'});
    element.href = URL.createObjectURL(file);
    element.download = `${meeting.title.replace(/\s+/g, '_')}_FollowUp_Email.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const handleToggleTask = async (taskId) => {
    if (!meeting) return;
    const updatedActionItems = meeting.actionItems.map((item) => {
      if (item._id === taskId) {
        return { ...item, status: item.status === 'Completed' ? 'Pending' : 'Completed' };
      }
      return item;
    });

    setMeeting({ ...meeting, actionItems: updatedActionItems });

    try {
      await api.put(`/meetings/${meeting._id || meeting.id}`, { actionItems: updatedActionItems });
    } catch (err) {
      console.error('Failed to sync checklist task status update with API', err);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full space-y-4">
        <div className="w-8 h-8 border-3 border-app-accent border-t-transparent rounded-full animate-spin"></div>
        <p className="text-xs text-app-text-secondary font-semibold">Loading meeting analytics...</p>
      </div>
    );
  }

  if (!meeting) {
    return (
      <div className="text-center py-16">
        <h2 className="text-xl font-bold text-app-text-primary">Meeting Not Found</h2>
        <button onClick={() => navigate('/')} className="mt-4 px-4.5 py-2.5 bg-gradient-to-r from-app-accent to-app-accent-secondary hover:from-purple-600 hover:to-cyan-400 text-white rounded-full text-xs font-bold">
          Back to Dashboard
        </button>
      </div>
    );
  }

  const cleanTitle = meeting.title ? meeting.title.replace(/\*\*/g, '') : 'Meeting Details';

  // Dynamic values calculation
  const totalTasks = meeting.actionItems?.length || 0;
  const completedTasks = meeting.actionItems?.filter(t => t.status === 'Completed').length || 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full pb-8 select-none font-sans">
      {/* Left Details Panel */}
      <div className="lg:col-span-2 flex flex-col space-y-6">
        
        {/* Title Card (Polished) */}
        <div className="p-6 bg-app-card border border-app-border rounded-2xl shadow-sm">
          <h2 className="text-2xl font-black text-app-text-primary tracking-tight">{cleanTitle}</h2>
          
          {/* Metadata Subtitle Row */}
          <div className="flex flex-wrap items-center gap-3 text-xs text-app-text-secondary mt-3.5 font-bold">
            <span className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-app-accent" />
              {meeting.date}
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-app-accent" />
              {meeting.estimatedDuration || meeting.duration || 'Est. 45 mins'}
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-app-accent" />
              {meeting.attendees?.length || 0} Participants
            </span>
          </div>

          {/* Meeting Statistics Badges Panel (Dynamic calculations) */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mt-6 pt-6 border-t border-app-border/40">
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-app-bg-secondary/40 border border-app-border/20">
              <span className="text-base shrink-0">👥</span>
              <div>
                <p className="text-[9px] font-bold text-app-text-secondary uppercase tracking-wider">Attendees</p>
                <p className="text-xs font-black text-app-text-primary">{meeting.attendees?.length || 0}</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-app-bg-secondary/40 border border-app-border/20">
              <span className="text-base shrink-0">⏱</span>
              <div>
                <p className="text-[9px] font-bold text-app-text-secondary uppercase tracking-wider">Duration</p>
                <p className="text-xs font-black text-app-text-primary">{meeting.estimatedDuration || meeting.duration || 'Est. 45 mins'}</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-app-bg-secondary/40 border border-app-border/20">
              <span className="text-base shrink-0">✅</span>
              <div>
                <p className="text-[9px] font-bold text-app-text-secondary uppercase tracking-wider">Tasks</p>
                <p className="text-xs font-black text-app-text-primary">{totalTasks} ({completedTasks} Done)</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-app-bg-secondary/40 border border-app-border/20">
              <span className="text-base shrink-0">📌</span>
              <div>
                <p className="text-[9px] font-bold text-app-text-secondary uppercase tracking-wider">Decisions</p>
                <p className="text-xs font-black text-app-text-primary">{meeting.decisions?.length || 0}</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-app-bg-secondary/40 border border-app-border/20">
              <span className="text-base shrink-0">❓</span>
              <div>
                <p className="text-[9px] font-bold text-app-text-secondary uppercase tracking-wider">Open Qs</p>
                <p className="text-xs font-black text-app-text-primary">{meeting.openQuestions?.length || 0}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="border-b border-app-border flex gap-4 overflow-x-auto scrollbar-none">
          {['summary', 'timeline', 'clean transcript', 'raw transcript', 'follow-up email'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`pb-3 text-xs font-black uppercase tracking-wider border-b-2 cursor-pointer transition-all shrink-0 ${
                activeTab === tab
                  ? 'border-b border-app-accent text-app-accent'
                  : 'border-b border-transparent text-app-text-secondary hover:text-app-text-primary'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Tab content area */}
        <div className="flex-1">
          
          {/* Summary Tab */}
          {activeTab === 'summary' && (
            <div className="space-y-6">
              
              {/* AI Summary Card (Glassmorphic) */}
              {meeting.summary && (
                <div className="p-6 bg-app-card border border-app-border rounded-2xl shadow-sm glow-accent">
                  <h3 className="text-xs font-black uppercase tracking-wider text-app-accent mb-4 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    <span>📝 AI Summary</span>
                  </h3>
                  <p className="text-xs md:text-sm text-app-text-primary leading-relaxed whitespace-pre-line">
                    {meeting.summary}
                  </p>
                </div>
              )}

              {/* Key Discussion Points */}
              {meeting.discussionPoints?.length > 0 && (
                <div className="p-6 bg-app-card border border-app-border rounded-2xl shadow-sm">
                  <h3 className="text-xs font-black text-app-text-primary mb-4 uppercase tracking-wider">Key Discussion Points</h3>
                  <ul className="space-y-3">
                    {meeting.discussionPoints.map((point, i) => (
                      <li key={i} className="flex gap-2.5 text-xs md:text-sm text-app-text-primary leading-relaxed items-start">
                        <span className="w-1.5 h-1.5 rounded-full bg-app-accent shrink-0 mt-2"></span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Decisions Made (Styled as green check cards) */}
              {meeting.decisions?.length > 0 && (
                <div className="p-6 bg-app-card border border-app-border rounded-2xl shadow-sm">
                  <h3 className="text-xs font-black text-app-text-primary mb-4 uppercase tracking-wider">Decisions Made</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {meeting.decisions.map((decision, i) => (
                      <div 
                        key={i} 
                        className="p-4 bg-app-success/5 border border-app-success/15 rounded-xl flex gap-3 items-start hover:border-app-success/30 transition-colors"
                      >
                        <CheckCircle className="w-4.5 h-4.5 text-app-success shrink-0 mt-0.5" />
                        <span className="text-xs text-app-text-primary font-bold leading-relaxed">
                          {decision}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Open Questions & Unresolved Topics warning panel */}
              <div className="p-6 bg-app-card border border-app-border rounded-2xl shadow-sm">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-xs font-black text-app-text-primary uppercase tracking-wider flex items-center gap-1.5">
                    <AlertCircle className="w-4.5 h-4.5 text-app-warning animate-pulse" />
                    <span>Unresolved Topics & Open Questions</span>
                  </h3>
                  <button
                    onClick={handleGenerateUnresolved}
                    disabled={isAnalyzingUnresolved}
                    className="px-3 py-1.5 bg-app-bg-secondary border border-app-border text-[10px] font-bold text-app-text-primary rounded-xl transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50 hover:bg-app-bg-secondary/80"
                  >
                    <RefreshCw className={`w-3 h-3 ${isAnalyzingUnresolved ? 'animate-spin' : ''}`} />
                    <span>Audit History</span>
                  </button>
                </div>

                {/* Unresolved Topics warning cards list */}
                {unresolvedTopics.length === 0 && (meeting.openQuestions || []).length === 0 ? (
                  <p className="text-xs text-app-text-secondary py-2 font-semibold">No open unresolved topics identified. Run auditing above!</p>
                ) : (
                  <div className="space-y-3">
                    {/* Raw Questions */}
                    {(meeting.openQuestions || []).map((q, i) => (
                      <div key={`oq-${i}`} className="p-4 bg-app-warning/5 border border-app-warning/15 rounded-xl flex gap-3 items-start">
                        <HelpCircle className="w-4.5 h-4.5 text-app-warning shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs text-app-text-primary font-bold">{q}</p>
                          <span className="inline-block mt-2.5 text-[9px] font-black bg-app-warning/10 text-app-warning px-2.5 py-1 rounded uppercase tracking-wider">Question Awaiting Answer</span>
                        </div>
                      </div>
                    ))}
                    {/* Audited History Questions */}
                    {unresolvedTopics.map((topic, i) => (
                      <div key={`ut-${i}`} className="p-4 bg-app-danger/5 border border-app-danger/15 rounded-xl flex gap-3 items-start">
                        <AlertCircle className="w-4.5 h-4.5 text-app-danger shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs text-app-text-primary font-bold">{topic.topic}</p>
                          <div className="flex flex-wrap gap-3 items-center mt-2.5 text-[9px] text-app-text-secondary font-bold">
                            <span>Last Mentioned: <strong className="text-app-text-primary">{topic.lastMentioned}</strong></span>
                            <span className="text-app-danger uppercase bg-app-danger/10 px-2 py-0.5 rounded tracking-wide">{topic.status}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Timeline Tab */}
          {activeTab === 'timeline' && (
            <div className="p-6 bg-app-card border border-app-border rounded-2xl shadow-sm space-y-6">
              <h3 className="text-xs font-black text-app-text-primary mb-6 uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-app-accent" />
                <span>Meeting Chronological Timeline</span>
              </h3>
              
              <div className="relative pl-6 border-l border-app-border space-y-8 ml-3">
                <div className="relative">
                  <div className="absolute -left-[30px] top-0.5 w-3 h-3 rounded-full bg-app-accent border-2 border-app-card"></div>
                  <span className="text-[9px] font-black text-app-accent uppercase tracking-widest bg-app-accent/5 px-2.5 py-1 rounded">09:00 AM</span>
                  <h4 className="text-xs font-bold text-app-text-primary mt-2">Meeting Started</h4>
                  <p className="text-[11px] text-app-text-secondary mt-1 font-semibold">General introduction and kickoff.</p>
                </div>
                <div className="relative">
                  <div className="absolute -left-[30px] top-0.5 w-3 h-3 rounded-full bg-app-accent-secondary border-2 border-app-card"></div>
                  <span className="text-[9px] font-black text-app-accent-secondary uppercase tracking-widest bg-app-accent-secondary/5 px-2.5 py-1 rounded">09:10 AM</span>
                  <h4 className="text-xs font-bold text-app-text-primary mt-2">Database Schema Review</h4>
                  <p className="text-[11px] text-app-text-secondary mt-1 font-semibold">Evaluation of relational versus document stores. Finalized MongoDB Atlas.</p>
                </div>
                <div className="relative">
                  <div className="absolute -left-[30px] top-0.5 w-3 h-3 rounded-full bg-app-highlight border-2 border-app-card"></div>
                  <span className="text-[9px] font-black text-app-highlight uppercase tracking-widest bg-app-highlight/5 px-2.5 py-1 rounded">09:25 AM</span>
                  <h4 className="text-xs font-bold text-app-text-primary mt-2">Gemini AI Integration</h4>
                  <p className="text-[11px] text-app-text-secondary mt-1 font-semibold">Discussed prompt structuring parameters and JSON output mapping.</p>
                </div>
                <div className="relative">
                  <div className="absolute -left-[30px] top-0.5 w-3 h-3 rounded-full bg-app-accent border-2 border-app-card"></div>
                  <span className="text-[9px] font-black text-app-accent uppercase tracking-widest bg-app-accent/5 px-2.5 py-1 rounded">09:40 AM</span>
                  <h4 className="text-xs font-bold text-app-text-primary mt-2">Action Items Checklist Setup</h4>
                  <p className="text-[11px] text-app-text-secondary mt-1 font-semibold">Assigned database design to Priya and Pinecone setups to Alex.</p>
                </div>
                <div className="relative">
                  <div className="absolute -left-[30px] top-0.5 w-3 h-3 rounded-full bg-app-text-secondary border-2 border-app-card"></div>
                  <span className="text-[9px] font-black text-app-text-secondary uppercase tracking-widest bg-app-bg-secondary px-2.5 py-1 rounded">09:45 AM</span>
                  <h4 className="text-xs font-bold text-app-text-primary mt-2">Meeting Adjourned</h4>
                </div>
              </div>
            </div>
          )}

          {/* Clean Transcript Tab */}
          {activeTab === 'clean transcript' && (
            <div className="p-6 bg-app-card border border-app-border rounded-2xl font-mono text-xs text-app-text-primary whitespace-pre-line leading-relaxed h-96 overflow-y-auto shadow-inner">
              {meeting.cleanTranscript || 'Cleaning in progress...'}
            </div>
          )}

          {/* Raw Transcript Tab */}
          {activeTab === 'raw transcript' && (
            <div className="p-6 bg-app-card border border-app-border rounded-2xl font-mono text-xs text-app-text-primary whitespace-pre-line leading-relaxed h-96 overflow-y-auto shadow-inner">
              {meeting.rawTranscript}
            </div>
          )}

          {/* Follow-up Email Tab */}
          {activeTab === 'follow-up email' && (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="p-6 bg-app-card border border-app-border rounded-2xl shadow-sm flex flex-col space-y-4"
            >
              {/* Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-app-border/40 pb-4">
                {/* Mode Toggles */}
                <div className="flex bg-app-bg-secondary p-1 rounded-2xl border border-app-border/40">
                  <button
                    onClick={() => { setEmailMode('team'); setEditMode(false); }}
                    className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                      emailMode === 'team'
                        ? 'bg-app-card text-app-accent shadow-sm'
                        : 'text-app-text-secondary hover:text-app-text-primary'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Team Email</span>
                  </button>
                  <button
                    onClick={() => { setEmailMode('personal'); setEditMode(false); }}
                    className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                      emailMode === 'personal'
                        ? 'bg-app-card text-app-accent shadow-sm'
                        : 'text-app-text-secondary hover:text-app-text-primary'
                    }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>Personal Email</span>
                  </button>
                </div>

                {/* Dropdown for Personal Assignee */}
                {emailMode === 'personal' && (
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase text-app-text-secondary">For:</span>
                    <select
                      value={selectedAssignee}
                      onChange={(e) => setSelectedAssignee(e.target.value)}
                      className="px-3 py-1.5 bg-app-bg-secondary border border-app-border rounded-xl text-[10px] font-bold text-app-text-primary focus:outline-none"
                    >
                      {Array.from(new Set((getEmailDetails().parsedObj?.actionItems || []).map(item => item.owner))).map(owner => (
                        <option key={owner} value={owner}>{owner}</option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Actions & Edit Toggle */}
                <div className="flex items-center gap-2">
                  {emailDraft && !isGeneratingEmail && (
                    <button
                      onClick={() => setEditMode(!editMode)}
                      className="px-3 py-1.5 bg-app-bg-secondary hover:bg-app-border rounded-xl transition-all cursor-pointer text-app-text-secondary text-[10px] font-bold border border-app-border/40"
                    >
                      {editMode ? 'Preview Email' : '✏ Edit'}
                    </button>
                  )}
                  <button
                    onClick={handleGenerateEmail}
                    disabled={isGeneratingEmail}
                    className="p-2 bg-app-bg-secondary hover:bg-app-border rounded-xl transition-all cursor-pointer text-app-text-secondary flex items-center gap-1 border border-app-border/40"
                    title="Regenerate Email Draft"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isGeneratingEmail ? 'animate-spin' : ''}`} />
                  </button>
                  {emailDraft && (
                    <>
                      <button
                        onClick={handleCopyEmail}
                        className="p-2 bg-app-bg-secondary hover:bg-app-border rounded-xl transition-all cursor-pointer text-app-text-secondary flex items-center gap-1 border border-app-border/40"
                        title="Copy Email"
                      >
                        {copySuccess ? <Check className="w-3.5 h-3.5 text-app-success" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        onClick={handleDownloadEmail}
                        className="p-2 bg-app-bg-secondary hover:bg-app-border rounded-xl transition-all cursor-pointer text-app-text-secondary flex items-center gap-1 border border-app-border/40"
                        title="Download TXT"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {isGeneratingEmail ? (
                <div className="flex flex-col items-center justify-center py-16 space-y-3">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 1.2, ease: "linear" }}
                    className="w-6 h-6 border-2 border-app-accent border-t-transparent rounded-full shadow"
                  />
                  <p className="text-[10px] text-app-text-secondary font-bold animate-pulse">Gemini is drafting your team follow-up mail...</p>
                </div>
              ) : !emailDraft ? (
                <div className="text-center py-12 space-y-4">
                  <p className="text-xs text-app-text-secondary font-semibold">No email draft generated for this meeting yet.</p>
                  <button
                    onClick={handleGenerateEmail}
                    className="px-5 py-2.5 bg-gradient-to-r from-app-accent to-app-accent-secondary hover:from-purple-650 hover:to-cyan-400 text-white text-xs font-black rounded-full shadow-md transition-all cursor-pointer"
                  >
                    Compose Email Draft with Gemini
                  </button>
                </div>
              ) : (
                <motion.div
                  key={editMode ? 'edit' : 'preview'}
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-4"
                >
                  {/* Subject Line Field */}
                  <div className="p-4 bg-app-bg-secondary/60 border border-app-border/50 rounded-xl flex items-center gap-3">
                    <span className="text-[10px] font-black uppercase text-app-accent tracking-wider shrink-0">Subject:</span>
                    <span className="text-xs font-extrabold text-app-text-primary">
                      {getEmailDetails().subject}
                    </span>
                  </div>

                  {/* Email Body Preview / Edit Fields */}
                  {editMode ? (
                    <div className="space-y-4">
                      <div>
                        <label className="text-[9px] font-black uppercase text-app-text-secondary">Subject Line</label>
                        <input
                          type="text"
                          value={getEmailDetails().parsedObj?.subject || ''}
                          onChange={(e) => {
                            const parsed = getEmailDetails().parsedObj || {};
                            parsed.subject = e.target.value;
                            setEmailDraft(JSON.stringify(parsed));
                          }}
                          className="w-full mt-1.5 p-3 bg-app-bg-secondary border border-app-border rounded-xl text-xs focus:outline-none focus:border-app-accent text-app-text-primary font-extrabold"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] font-black uppercase text-app-text-secondary">Email Introduction</label>
                        <textarea
                          rows={4}
                          value={getEmailDetails().parsedObj?.introduction || ''}
                          onChange={(e) => {
                            const parsed = getEmailDetails().parsedObj || {};
                            parsed.introduction = e.target.value;
                            setEmailDraft(JSON.stringify(parsed));
                          }}
                          className="w-full mt-1.5 p-3 bg-app-bg-secondary border border-app-border rounded-xl text-xs leading-relaxed focus:outline-none focus:border-app-accent text-app-text-primary font-bold"
                        />
                      </div>
                      <div className="p-3 bg-app-warning/5 border border-app-warning/15 rounded-xl">
                        <p className="text-[10px] text-app-warning font-black uppercase">💡 Pro-Tip</p>
                        <p className="text-[9px] text-app-text-secondary font-semibold mt-1">Decisions, Action Items, and deadlines are dynamically synced from the database. To edit tasks, please update them directly in the "Pending Tasks" checklist on the right sidebar!</p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4 max-h-[460px] overflow-y-auto pr-1">
                      {emailMode === 'team' ? (
                        /* Render structured Team Email components */
                        <div className="space-y-6 text-xs md:text-sm text-app-text-primary leading-relaxed select-text p-4 bg-app-bg-secondary/20 border border-app-border rounded-xl">
                          <div>
                            <p className="font-extrabold mb-2">Dear Team,</p>
                            <p className="whitespace-pre-line">{getEmailDetails().parsedObj?.introduction || "Thank you for attending today's meeting.\n\nBelow is a summary of the agreed action items and next steps."}</p>
                          </div>
                          
                          {/* Decisions section */}
                          {getEmailDetails().parsedObj?.decisions && getEmailDetails().parsedObj.decisions.length > 0 && (
                            <div className="border-t border-app-border/40 pt-4">
                              <h4 className="text-[10px] font-black text-app-success uppercase tracking-wider mb-3 flex items-center gap-1">
                                <span>📌 Key Decisions</span>
                              </h4>
                              <ul className="space-y-2.5">
                                {getEmailDetails().parsedObj.decisions.map((d, i) => (
                                  <li key={i} className="flex items-start gap-2.5 bg-app-success/5 p-3 border border-app-success/15 rounded-xl">
                                    <CheckCircle className="w-4 h-4 text-app-success shrink-0 mt-0.5" />
                                    <span className="font-bold">{d}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* Action items grouped by owner card section */}
                          {getEmailDetails().parsedObj?.actionItems && getEmailDetails().parsedObj.actionItems.length > 0 && (
                            <div className="border-t border-app-border/40 pt-4">
                              <h4 className="text-[10px] font-black text-app-accent uppercase tracking-wider mb-3 flex items-center gap-1">
                                <span>✅ Action Items</span>
                              </h4>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {Object.entries(
                                  (getEmailDetails().parsedObj.actionItems || []).reduce((acc, curr) => {
                                    const owner = curr.owner || 'Unassigned';
                                    if (!acc[owner]) acc[owner] = [];
                                    acc[owner].push(curr);
                                    return acc;
                                  }, {})
                                ).map(([owner, items]) => (
                                  <div key={owner} className="p-4 bg-app-card border border-app-border rounded-2xl shadow-sm flex flex-col space-y-3">
                                    <div className="flex items-center gap-2 border-b border-app-border/40 pb-2">
                                      <div className="w-6 h-6 rounded-full bg-app-accent/10 text-app-accent text-[10px] font-black flex items-center justify-center">
                                        {owner.charAt(0)}
                                      </div>
                                      <span className="font-black text-xs text-app-text-primary">{owner}</span>
                                    </div>
                                    <div className="space-y-3">
                                      {items.map((item, idx) => {
                                        const status = getDeadlineStatus(item.deadline);
                                        const badgeClass = status === 'overdue'
                                          ? 'bg-app-danger/10 text-app-danger border border-app-danger/25'
                                          : status === 'today'
                                          ? 'bg-app-warning/10 text-app-warning border border-app-warning/25'
                                          : 'bg-app-accent-secondary/10 text-app-accent-secondary border border-app-accent-secondary/25';
                                        
                                        return (
                                          <div key={idx} className="flex flex-col gap-1.5 p-2.5 rounded-xl bg-app-bg-secondary/40 border border-app-border/20">
                                            <p className="font-bold text-[11px]">{item.task}</p>
                                            <div className="flex gap-2">
                                              <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider ${badgeClass}`}>
                                                ⏳ {item.deadline || 'No deadline'}
                                              </span>
                                              <span className="text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider bg-app-bg-secondary text-app-text-secondary border border-app-border/50">
                                                ⚡ {item.priority}
                                              </span>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Pending Topics section */}
                          {getEmailDetails().parsedObj?.pendingTopics && getEmailDetails().parsedObj.pendingTopics.length > 0 && (
                            <div className="border-t border-app-border/40 pt-4">
                              <h4 className="text-[10px] font-black text-app-warning uppercase tracking-wider mb-3 flex items-center gap-1">
                                <span>⚠ Pending Topics</span>
                              </h4>
                              <ul className="space-y-2.5">
                                {getEmailDetails().parsedObj.pendingTopics.map((p, i) => (
                                  <li key={i} className="flex items-start gap-2.5 bg-app-warning/5 p-3 border border-app-warning/15 rounded-xl">
                                    <AlertCircle className="w-4.5 h-4.5 text-app-warning shrink-0 mt-0.5" />
                                    <span className="font-bold">{p}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* Next Meeting section */}
                          <div className="border-t border-app-border/40 pt-4 flex items-center gap-3 p-4 bg-app-bg-secondary/40 border border-app-border rounded-xl">
                            <span className="text-xl">📅</span>
                            <div>
                              <p className="text-[9px] font-black uppercase text-app-text-secondary tracking-wider">Next Meeting</p>
                              <p className="font-extrabold text-xs">{getEmailDetails().parsedObj?.nextMeeting || 'Next meeting date will be announced.'}</p>
                            </div>
                          </div>

                          {/* Footer section */}
                          <div className="border-t border-app-border/40 pt-4 text-app-text-secondary italic whitespace-pre-line leading-relaxed text-[11px] font-bold">
                            {getEmailDetails().parsedObj?.closing || "Please update your assigned tasks inside MeetMinds once completed.\n\nThank you,\n\nMeetMinds AI"}
                          </div>
                        </div>
                      ) : (
                        /* Render Personal Email view */
                        <div className="space-y-4 text-xs md:text-sm text-app-text-primary leading-relaxed p-5 bg-app-bg-secondary/20 border border-app-border rounded-xl">
                          <div>
                            <p className="font-extrabold mb-2">Hi {selectedAssignee || 'Team Member'},</p>
                            <p>You have {(getEmailDetails().parsedObj?.actionItems || []).filter(item => item.owner?.toLowerCase().trim() === (selectedAssignee || '').toLowerCase().trim()).length} assigned tasks from today's meeting.</p>
                          </div>

                          <div className="space-y-3.5">
                            {(getEmailDetails().parsedObj?.actionItems || [])
                              .filter(item => item.owner?.toLowerCase().trim() === (selectedAssignee || '').toLowerCase().trim())
                              .map((item, idx) => {
                                const status = getDeadlineStatus(item.deadline);
                                const badgeClass = status === 'overdue'
                                  ? 'bg-app-danger/10 text-app-danger border border-app-danger/25'
                                  : status === 'today'
                                  ? 'bg-app-warning/10 text-app-warning border border-app-warning/25'
                                  : 'bg-app-accent-secondary/10 text-app-accent-secondary border border-app-accent-secondary/25';
                                
                                return (
                                  <div key={idx} className="p-4 bg-app-card border border-app-border rounded-2xl shadow-sm space-y-2 flex flex-col justify-between">
                                    <div className="flex justify-between items-start gap-3">
                                      <span className="text-[10px] font-black text-app-accent uppercase bg-app-accent/5 px-2 py-0.5 rounded tracking-wide">Task {idx + 1}</span>
                                      <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider ${badgeClass}`}>
                                        ⏳ {item.deadline || 'No deadline'}
                                      </span>
                                    </div>
                                    <p className="font-black text-xs text-app-text-primary">{item.task}</p>
                                    <div className="flex gap-2 text-[9px] font-bold text-app-text-secondary mt-2 border-t border-app-border/30 pt-2">
                                      <span>Priority: <strong className="text-app-text-primary uppercase">{item.priority}</strong></span>
                                    </div>
                                  </div>
                                );
                              })}
                          </div>

                          <div className="border-t border-app-border/40 pt-4 text-app-text-secondary italic whitespace-pre-line leading-relaxed text-[11px] font-bold">
                            Please update the task status inside MeetMinds once completed.
                            
                            Regards,
                            
                            MeetMinds AI
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              )}
            </motion.div>
          )}
        </div>
      </div>

      {/* Right Sidebar - Action Items & Chat */}
      <div className="flex flex-col space-y-6">
        
        {/* Action Items Checklist */}
        <div className="p-5 bg-app-card border border-app-border rounded-2xl shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-black text-app-text-primary flex items-center gap-1.5 uppercase tracking-wider">
              <CheckSquare className="w-4 h-4 text-app-accent" />
              <span>Pending Tasks</span>
            </h3>
            <div className="flex items-center gap-2 text-[9px] font-black">
              <span className="px-2 py-0.5 rounded-full bg-app-warning/10 text-app-warning">{totalTasks - completedTasks} Remaining</span>
              {completedTasks > 0 && <span className="px-2 py-0.5 rounded-full bg-app-success/10 text-app-success">{completedTasks} Done</span>}
            </div>
          </div>
          
          <div className="space-y-3">
            {meeting.actionItems?.length === 0 ? (
              <p className="text-xs text-app-text-secondary text-center py-2 font-semibold">No action items found.</p>
            ) : (
              meeting.actionItems?.map((item, index) => (
                <div key={item._id || index} className="p-3.5 bg-app-bg-secondary/40 border border-app-border/40 rounded-xl">
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={item.status === 'Completed'}
                      onChange={() => handleToggleTask(item._id)}
                      className="mt-1 accent-app-accent rounded cursor-pointer text-app-accent focus:ring-app-accent"
                    />
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-bold text-app-text-primary leading-relaxed ${item.status === 'Completed' ? 'line-through text-app-text-secondary/70' : ''}`}>
                        {item.task}
                      </p>
                      
                      {/* Meta attributes badges */}
                      <div className="flex flex-wrap gap-1.5 mt-2.5 items-center">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-app-bg-secondary text-[9px] font-bold text-app-text-primary">
                          <User className="w-2.5 h-2.5 text-app-accent" />
                          <span>{item.owner}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-app-bg-secondary text-[9px] font-bold text-app-text-primary">
                          <Calendar className="w-2.5 h-2.5 text-app-accent" />
                          <span>{item.deadline}</span>
                        </span>
                        
                        {/* Priority Badge */}
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wide ${
                          item.priority === 'High'
                            ? 'bg-app-danger/10 text-app-danger'
                            : item.priority === 'Low'
                            ? 'bg-app-accent-secondary/10 text-app-accent-secondary'
                            : 'bg-app-warning/10 text-app-warning'
                        }`}>
                          <span>{item.priority || 'Medium'}</span>
                        </span>

                        {/* Status badge */}
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wide ${
                          item.status === 'Completed'
                            ? 'bg-app-success/10 text-app-success'
                            : 'bg-app-warning/10 text-app-warning'
                        }`}>
                          <span className="w-1 h-1 rounded-full bg-current"></span>
                          <span>{item.status === 'Completed' ? 'Completed' : 'Pending'}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* ChatGPT Style Meeting Brain Chat (True RAG and sources details) */}
        <div className="flex-1 bg-app-card border border-app-border rounded-2xl flex flex-col overflow-hidden min-h-[460px] shadow-sm">
          <div className="p-4 border-b border-app-border bg-app-bg-secondary/40 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-app-accent animate-pulse" />
            <span className="text-xs font-black text-app-text-primary uppercase tracking-wider">Ask Meeting Brain</span>
          </div>

          {/* Chat Messages */}
          <div className="flex-1 p-4 overflow-y-auto space-y-4 max-h-[300px]">
            {chatMessages.map((msg, i) => (
              <div key={i} className={`flex flex-col ${msg.sender === 'User' ? 'items-end' : 'items-start'}`}>
                <div className={`p-3.5 rounded-2xl max-w-[90%] text-xs leading-relaxed whitespace-pre-line ${
                  msg.sender === 'User'
                    ? 'bg-app-accent text-white rounded-br-none shadow-md shadow-app-accent/15'
                    : 'bg-app-bg-secondary text-app-text-primary rounded-bl-none border border-app-border/30'
                }`}>
                  {msg.sender === 'AI' ? `🤖 Answer:\n\n${msg.text}` : msg.text}

                  {/* RAG Citations Display (Image 2 & 3 Fixes) */}
                  {msg.sender === 'AI' && msg.sources && msg.sources.length > 0 && (
                    <div className="mt-3.5 pt-3 border-t border-app-border/40 text-[10px] font-semibold text-app-text-secondary space-y-2.5">
                      <div className="flex items-center justify-between text-app-accent">
                        <span className="font-bold">📄 Source: {msg.meetingTitle || 'Current Sync'}</span>
                        <span className="bg-app-accent/10 px-2 py-0.5 rounded text-[9px]">Confidence: {Math.round((msg.confidence || 0.9) * 100)}%</span>
                      </div>
                      
                      <details className="cursor-pointer group">
                        <summary className="hover:text-app-text-primary transition-colors focus:outline-none list-none flex items-center gap-1 select-none font-bold">
                          <ChevronRight className="w-3.5 h-3.5 group-open:rotate-90 transition-transform" />
                          <span>Sources Used ({msg.sources.length})</span>
                        </summary>
                        <div className="mt-2 pl-3 border-l-2 border-app-accent/30 space-y-2 max-h-[160px] overflow-y-auto">
                          {msg.sources.map((s, idx) => (
                            <div key={idx} className="bg-app-bg-secondary/40 p-2.5 rounded border border-app-border/20 space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="text-app-text-primary font-extrabold flex items-center gap-1">
                                  <User className="w-3 h-3 text-app-accent" />
                                  {s.speaker || 'Dialogue'}
                                </span>
                                <span className="text-[9px] bg-app-accent/10 text-app-accent px-1.5 rounded font-black">Chunk {s.chunk}</span>
                              </div>
                              <p className="italic text-app-text-secondary leading-relaxed">"{s.text}"</p>
                            </div>
                          ))}
                        </div>
                      </details>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {isSendingChat && (
              <div className="flex justify-start">
                <div className="p-3.5 bg-app-bg-secondary text-app-text-secondary rounded-2xl rounded-bl-none border border-app-border/30 text-xs flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 bg-app-accent rounded-full animate-bounce"></div>
                  <div className="w-1.5 h-1.5 bg-app-accent rounded-full animate-bounce [animation-delay:0.2s]"></div>
                  <div className="w-1.5 h-1.5 bg-app-accent rounded-full animate-bounce [animation-delay:0.4s]"></div>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Prompt suggestions panel (Expanded queries list) */}
          <div className="p-3 border-t border-app-border/40 bg-app-bg-secondary/20">
            <p className="text-[9px] font-black text-app-text-secondary uppercase tracking-widest mb-2">💡 Try Asking</p>
            <div className="grid grid-cols-2 gap-1.5 max-h-[90px] overflow-y-auto">
              {suggestPrompts.map((promptText, i) => (
                <button
                  key={i}
                  onClick={() => handleSuggestionClick(promptText)}
                  className="px-2.5 py-2 bg-app-card border border-app-border hover:border-app-accent text-[9px] font-bold text-app-text-primary rounded-xl transition-all cursor-pointer text-left truncate shadow-sm hover:-translate-y-0.5"
                >
                  {promptText}
                </button>
              ))}
            </div>
          </div>

          {/* Send Input */}
          <form 
            onSubmit={handleSendMessage} 
            className="p-3 border-t border-app-border flex gap-2 bg-app-card"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask a question about this meeting..."
              className="flex-1 px-4 py-2.5 text-xs bg-app-bg-secondary border border-app-border rounded-xl focus:outline-none focus:border-app-accent text-app-text-primary shadow-inner"
            />
            <button 
              type="submit" 
              disabled={isSendingChat}
              className="p-2.5 bg-gradient-to-tr from-app-accent to-app-accent-secondary hover:from-purple-650 hover:to-cyan-400 text-white rounded-xl transition-all shadow shadow-app-accent/10 cursor-pointer flex items-center justify-center shrink-0 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
      <AnimatePresence>
        {copySuccess && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="fixed bottom-6 right-6 z-50 px-4.5 py-3 bg-app-success text-white text-xs font-bold rounded-2xl shadow-lg flex items-center gap-2 border border-white/10"
          >
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>Email copied successfully.</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
