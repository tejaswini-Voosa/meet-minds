import mongoose from 'mongoose';
import Meeting from '../models/Meeting.js';
import { cleanTranscript, generateMOM, generateFollowUpEmail, detectUnresolvedTopics, generateMeetingMinutesAndEmail, callWithRetry } from '../services/geminiService.js';
import { upsertMeetingVectors, queryRAG, queryMeetingRAG } from '../services/vectorService.js';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { transcribeAudio } from '../services/sttService.js';

// Hybrid In-Memory Database fallback (only if DB connection explicitly fails during bootstrap)
let inMemoryMeetings = [];

const isDbConnected = () => mongoose.connection.readyState === 1;

// Get all meetings
export const getAllMeetings = async (req, res) => {
  try {
    const userId = req.user.id;
    if (isDbConnected()) {
      const meetings = await Meeting.find({ user: userId }).sort({ createdAt: -1 });
      return res.status(200).json(meetings);
    } else {
      console.warn('[Meeting Controller] MongoDB not connected, serving from In-Memory fallback');
      const filtered = inMemoryMeetings.filter(m => m.user === userId);
      return res.status(200).json(filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
    }
  } catch (error) {
    console.error('[Meeting Controller] getAllMeetings error:', error.message);
    res.status(500).json({ message: 'Error retrieving meetings from database', error: error.message });
  }
};

// Get meeting by ID
export const getMeetingById = async (req, res) => {
  try {
    const userId = req.user.id;
    if (isDbConnected()) {
      const meeting = await Meeting.findOne({ _id: req.params.id, user: userId });
      if (!meeting) return res.status(404).json({ message: 'Meeting not found' });
      return res.status(200).json(meeting);
    } else {
      console.warn('[Meeting Controller] MongoDB not connected, serving from In-Memory fallback');
      const meeting = inMemoryMeetings.find(m => m._id === req.params.id && m.user === userId);
      if (!meeting) return res.status(404).json({ message: 'Meeting not found' });
      return res.status(200).json(meeting);
    }
  } catch (error) {
    console.error('[Meeting Controller] getMeetingById error:', error.message);
    res.status(500).json({ message: 'Error retrieving meeting details', error: error.message });
  }
};

// Create a new meeting (Ingests raw transcripts and runs Gemini MOM synthesis pipeline)
export const createMeeting = async (req, res) => {
  const requestStart = Date.now();
  console.log('[Meeting Controller] Starting meeting ingestion pipeline...');
  try {
    const { title, rawTranscript, attendees, date } = req.body;

    // 1. Inputs validation
    if (!title || !title.trim()) {
      return res.status(400).json({ message: 'Title is required', error: 'Empty title' });
    }
    if (!rawTranscript || !rawTranscript.trim()) {
      return res.status(400).json({ message: 'Transcript content is required', error: 'Empty transcript' });
    }

    // 2. Optimized Single Gemini Call MOM/Email compilation
    let unifiedData = null;
    const startGemini = Date.now();
    try {
      console.log('[Meeting Controller] Step 1: Querying unified MOM & Email RAG analysis from Gemini...');
      unifiedData = await generateMeetingMinutesAndEmail(rawTranscript);
    } catch (err) {
      console.error('[Meeting Controller] Gemini pipeline analysis failed:', err.message);
      const isJsonErr = err.message.toLowerCase().includes('json') || err.message.toLowerCase().includes('parse');
      const isKeyErr = err.message.toLowerCase().includes('key') || err.message.toLowerCase().includes('not configured');
      const isQuotaErr = err.message.toLowerCase().includes('quota') || err.message.toLowerCase().includes('limit');

      return res.status(500).json({
        message: isJsonErr ? 'JSON parsing failed' : isKeyErr ? 'Invalid API key' : isQuotaErr ? 'Gemini API unavailable' : 'Gemini API unavailable',
        error: err.message
      });
    }
    const geminiDuration = Date.now() - startGemini;

    const userId = req.user.id;

    // Extract attendees dynamically from Gemini or parse from transcript as fallback
    const extractAttendeesFromTranscript = (transcript) => {
      const speakerPattern = /^([A-Z][a-zA-Z\s]+?):/gm;
      const speakers = new Set();
      const ignoredLabels = new Set([
        'date', 'duration', 'attendees', 'time', 'location', 
        'topic', 'estimated duration', 'summary', 'decisions', 
        'action items', 'open questions', 'discussion points', 
        'subject', 'everyone', 'all', 'note', 'important', 'warning'
      ]);
      let match;
      while ((match = speakerPattern.exec(transcript)) !== null) {
        const name = match[1].trim();
        if (name.length > 1 && name.length < 40 && !ignoredLabels.has(name.toLowerCase())) {
          speakers.add(name);
        }
      }
      return speakers.size > 0 ? [...speakers] : ['Team Member'];
    };

    const geminiAttendees = (unifiedData.attendees && Array.isArray(unifiedData.attendees) && unifiedData.attendees.length > 0)
      ? unifiedData.attendees
      : (attendees && attendees.length > 0 ? attendees : extractAttendeesFromTranscript(rawTranscript));

    const meetingData = {
      user: userId,
      title,
      rawTranscript,
      attendees: geminiAttendees,
      estimatedDuration: unifiedData.estimatedDuration || '',
      date: date || new Date().toLocaleDateString('en-US'),
      cleanTranscript: unifiedData.cleanTranscript,
      summary: unifiedData.summary || 'Processed meeting minutes.',
      discussionPoints: unifiedData.discussionPoints || [],
      decisions: unifiedData.decisions || [],
      openQuestions: unifiedData.openQuestions || [],
      emailDraft: unifiedData.emailDraft || '',
      actionItems: unifiedData.actionItems?.map(item => ({
        _id: new mongoose.Types.ObjectId().toString(),
        task: item.task,
        owner: item.owner || 'Unassigned',
        deadline: item.deadline || 'Not specified',
        priority: item.priority || 'Medium',
        status: item.status || 'Pending'
      })) || [],
      embeddingStatus: 'Pending'
    };

    // 3. Save to database
    const startMongo = Date.now();
    if (isDbConnected()) {
      try {
        console.log('[Meeting Controller] Step 2: Saving meeting record to MongoDB Atlas...');
        const newMeeting = new Meeting(meetingData);
        const savedMeeting = await newMeeting.save();
        
        console.log('[Meeting Controller] Step 3: Upserting document vector indexes to Pinecone...');
        const vectorSuccess = await upsertMeetingVectors(savedMeeting._id.toString(), savedMeeting.title, savedMeeting.rawTranscript, savedMeeting.date);
        
        savedMeeting.embeddingStatus = vectorSuccess ? 'Completed' : 'Failed';
        await savedMeeting.save();
        
        const mongoDuration = Date.now() - startMongo;
        const totalDuration = Date.now() - requestStart;

        console.log('\n[Profile] Ingestion Pipeline complete!');
        console.log(`[Profile] - Gemini Ingestion Analysis took: ${geminiDuration} ms`);
        console.log(`[Profile] - MongoDB Save & Pinecone took: ${mongoDuration} ms`);
        console.log(`[Profile] - Total processing took: ${totalDuration} ms\n`);

        return res.status(201).json(savedMeeting);
      } catch (dbError) {
        console.error('[Meeting Controller] MongoDB write error:', dbError.message);
        return res.status(500).json({
          message: 'MongoDB save failed',
          error: dbError.message
        });
      }
    } else {
      console.warn('[Meeting Controller] MongoDB database is offline. Saving to in-memory fallback.');
      return res.status(500).json({
        message: 'MongoDB save failed',
        error: 'Database connection not active'
      });
    }
  } catch (error) {
    console.error('[Meeting Controller] Ingestion exception:', error.message);
    res.status(500).json({ message: 'Ingestion pipeline failed', error: error.message });
  }
};

// Update meeting fields
export const updateMeeting = async (req, res) => {
  try {
    const userId = req.user.id;
    if (isDbConnected()) {
      const updatedMeeting = await Meeting.findOneAndUpdate(
        { _id: req.params.id, user: userId },
        { $set: req.body },
        { new: true, runValidators: true }
      );
      if (!updatedMeeting) return res.status(404).json({ message: 'Meeting not found' });
      return res.status(200).json(updatedMeeting);
    } else {
      const index = inMemoryMeetings.findIndex(m => m._id === req.params.id && m.user === userId);
      if (index === -1) return res.status(404).json({ message: 'Meeting not found' });
      
      inMemoryMeetings[index] = {
        ...inMemoryMeetings[index],
        ...req.body,
        updatedAt: new Date().toISOString()
      };
      return res.status(200).json(inMemoryMeetings[index]);
    }
  } catch (error) {
    console.error('[Meeting Controller] updateMeeting error:', error.message);
    res.status(500).json({ message: 'Error updating meeting details', error: error.message });
  }
};

// Delete a meeting
export const deleteMeeting = async (req, res) => {
  try {
    const userId = req.user.id;
    if (isDbConnected()) {
      const deletedMeeting = await Meeting.findOneAndDelete({ _id: req.params.id, user: userId });
      if (!deletedMeeting) return res.status(404).json({ message: 'Meeting not found' });
      return res.status(200).json({ message: 'Meeting deleted successfully' });
    } else {
      const index = inMemoryMeetings.findIndex(m => m._id === req.params.id && m.user === userId);
      if (index === -1) return res.status(404).json({ message: 'Meeting not found' });
      
      inMemoryMeetings.splice(index, 1);
      return res.status(200).json({ message: 'Meeting deleted successfully' });
    }
  } catch (error) {
    console.error('[Meeting Controller] deleteMeeting error:', error.message);
    res.status(500).json({ message: 'Error deleting meeting record', error: error.message });
  }
};

// RAG Global AI Search
export const searchMeetings = async (req, res) => {
  try {
    const queryText = req.body.query || req.body.question;
    if (!queryText || !queryText.trim()) {
      return res.status(400).json({ message: 'Query string is required' });
    }

    const userId = req.user.id;
    let meetings = [];
    if (isDbConnected()) {
      meetings = await Meeting.find({ user: userId });
    } else {
      meetings = inMemoryMeetings.filter(m => m.user === userId);
    }
    
    console.log(`[Meeting Controller] RAG query: "${queryText}". Running queryRAG...`);
    const ragResult = await queryRAG(queryText, meetings);

    const apiKey = process.env.GEMINI_API_KEY;
    let answer = '';

    if (apiKey && apiKey !== 'YOUR_GEMINI_API_KEY') {
      try {
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: 'gemini-3.5-flash' });
        const prompt = `
          You are MeetMinds AI, a helpful meeting minutes and knowledge base assistant.
          Answer the user's question: "${queryText}"
          Using ONLY the retrieved transcript context below.
          If the context does not contain enough information to answer, state that clearly but provide a best effort answer based on the transcript.
          Be direct, professional, and clear. Do not say "Based on the context provided", just answer the question directly.

          Retrieved Transcript Context:
          ${ragResult.context}
        `;
        const result = await model.generateContent(prompt);
        answer = result.response.text().trim();
      } catch (err) {
        console.error('[Meeting Controller] Gemini search synthesis failed:', err.message);
        throw new Error(`Gemini search failed: ${err.message}`);
      }
    } else {
      throw new Error('Gemini API key is not configured. Search synthesis failed.');
    }

    res.status(200).json({
      answer,
      sourceMeeting: ragResult.topSource,
      confidence: ragResult.topSource.confidence || '80%',
      relevantTranscript: ragResult.relevantQuote,
      sources: ragResult.matches.map(m => ({
        title: m.title,
        date: m.date,
        confidence: m.score
      }))
    });
  } catch (error) {
    console.error('[Meeting Controller] RAG Search failed:', error.message);
    res.status(500).json({ message: 'Error performing semantic RAG search', error: error.message });
  }
};

// Transcribe meeting audio
export const transcribeMeetingAudio = async (req, res) => {
  const startSTT = Date.now();
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Audio file is required' });
    }
    console.log(`[Meeting Controller] Audio STT request received for: ${req.file.originalname}`);
    const transcript = await transcribeAudio(req.file.buffer, req.file.mimetype);
    
    const sttDuration = Date.now() - startSTT;
    console.log(`\n[Profile] Audio STT complete!`);
    console.log(`[Profile] - Upload buffer size: ${req.file.size} bytes`);
    console.log(`[Profile] - STT transcribing took: ${sttDuration} ms\n`);

    res.status(200).json({ transcript });
  } catch (error) {
    console.error('[Meeting Controller] Audio transcription failed:', error.message);
    res.status(500).json({ message: 'Audio transcription failed', error: error.message });
  }
};

// Explicitly generate/re-generate meeting minutes
export const generateMeetingMinutes = async (req, res) => {
  try {
    const userId = req.user.id;
    let meeting;
    if (isDbConnected()) {
      meeting = await Meeting.findOne({ _id: req.params.id, user: userId });
    } else {
      meeting = inMemoryMeetings.find(m => m._id === req.params.id && m.user === userId);
    }

    if (!meeting) {
      return res.status(404).json({ message: 'Meeting not found' });
    }

    console.log(`[Meeting Controller] Re-generating minutes for meeting "${meeting.title}" using gemini-3.5-flash...`);
    const cleanText = await cleanTranscript(meeting.rawTranscript);
    const mom = await generateMOM(meeting.rawTranscript);

    meeting.cleanTranscript = cleanText;
    meeting.summary = mom.summary || meeting.summary;
    meeting.discussionPoints = mom.discussionPoints || [];
    meeting.decisions = mom.decisions || [];
    meeting.openQuestions = mom.openQuestions || [];
    meeting.actionItems = mom.actionItems?.map(item => ({
      _id: new mongoose.Types.ObjectId().toString(),
      task: item.task,
      owner: item.owner || 'Unassigned',
      deadline: item.deadline || 'N/A',
      priority: item.priority || 'Medium',
      status: item.status || 'Pending'
    })) || [];
    meeting.updatedAt = new Date().toISOString();

    if (isDbConnected()) {
      await meeting.save();
    } else {
      const idx = inMemoryMeetings.findIndex(m => m._id === req.params.id);
      inMemoryMeetings[idx] = meeting;
    }

    res.status(200).json(meeting);
  } catch (error) {
    console.error('[Meeting Controller] Re-generate minutes error:', error.message);
    res.status(500).json({ message: 'Error generating meeting minutes', error: error.message });
  }
};

// Generate follow-up email draft
export const generateMeetingEmail = async (req, res) => {
  try {
    const userId = req.user.id;
    let meeting;
    if (isDbConnected()) {
      meeting = await Meeting.findOne({ _id: req.params.id, user: userId });
    } else {
      meeting = inMemoryMeetings.find(m => m._id === req.params.id && m.user === userId);
    }

    if (!meeting) {
      return res.status(404).json({ message: 'Meeting not found' });
    }

    console.log(`[Meeting Controller] Generating follow-up email for meeting "${meeting.title}" using gemini-3.5-flash...`);
    const emailDraft = await generateFollowUpEmail(meeting);
    
    meeting.emailDraft = emailDraft;
    meeting.updatedAt = new Date().toISOString();

    if (isDbConnected()) {
      await meeting.save();
    } else {
      const idx = inMemoryMeetings.findIndex(m => m._id === req.params.id);
      inMemoryMeetings[idx] = meeting;
    }

    res.status(200).json({ emailDraft });
  } catch (error) {
    console.error('[Meeting Controller] Generate email error:', error.message);
    res.status(500).json({ message: 'Error generating follow-up email', error: error.message });
  }
};

// Detect unresolved topics from history
export const generateUnresolvedTopics = async (req, res) => {
  try {
    const userId = req.user.id;
    let meeting;
    let pastMeetings = [];

    if (isDbConnected()) {
      meeting = await Meeting.findOne({ _id: req.params.id, user: userId });
      pastMeetings = await Meeting.find({ _id: { $ne: req.params.id }, user: userId });
    } else {
      meeting = inMemoryMeetings.find(m => m._id === req.params.id && m.user === userId);
      pastMeetings = inMemoryMeetings.filter(m => m._id !== req.params.id && m.user === userId);
    }

    if (!meeting) {
      return res.status(404).json({ message: 'Meeting not found' });
    }

    console.log(`[Meeting Controller] Running unresolved topics audit for meeting "${meeting.title}"...`);
    const unresolvedResult = await detectUnresolvedTopics(meeting.rawTranscript, pastMeetings);
    
    meeting.unresolvedTopics = unresolvedResult.unresolvedTopics || [];
    meeting.updatedAt = new Date().toISOString();

    if (isDbConnected()) {
      await meeting.save();
    } else {
      const idx = inMemoryMeetings.findIndex(m => m._id === req.params.id);
      inMemoryMeetings[idx] = meeting;
    }

    res.status(200).json({ unresolvedTopics: meeting.unresolvedTopics });
  } catch (error) {
    console.error('[Meeting Controller] Detect unresolved error:', error.message);
    res.status(500).json({ message: 'Error detecting unresolved topics', error: error.message });
  }
};

// True RAG-based Meeting Brain Chat
export const chatWithMeeting = async (req, res) => {
  try {
    const { query, history } = req.body;
    const meetingId = req.params.id;

    if (!query || !query.trim()) {
      return res.status(400).json({ message: 'Query string is required' });
    }

    // 1. Retrieve the meeting and verify owner
    const userId = req.user.id;
    let meeting;
    if (isDbConnected()) {
      meeting = await Meeting.findOne({ _id: meetingId, user: userId });
    } else {
      meeting = inMemoryMeetings.find(m => m._id === meetingId && m.user === userId);
    }

    if (!meeting) {
      return res.status(404).json({ message: 'Meeting not found' });
    }

    console.log(`[Meeting Controller] chatWithMeeting query received: "${query}". Initializing RAG...`);

    // 2. Query RAG context and sources
    const ragResult = await queryMeetingRAG(query, meetingId, meeting.rawTranscript);

    // 3. Setup conversation history context (limit to last 5 logs)
    const recentHistory = history ? history.slice(-5) : [];
    const historyText = recentHistory.map(h => `${h.sender === 'User' ? 'User' : 'Assistant'}: ${h.text}`).join('\n');

    // 4. Construct prompt containing instructions, history memory context and transcript chunks
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY') {
      return res.status(500).json({ message: 'Gemini API key is not configured' });
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-3.5-flash' });

    const prompt = `
      You are MeetMinds AI, an assistant that remembers everything discussed during the meeting.
      Answer the user's question: "${query}"
      Using ONLY the retrieved transcript context from the meeting "${meeting.title}" below.
      
      Strict Rules:
      - Every user question must be answered using the retrieved transcript chunks.
      - NEVER use or fabricate answers from general knowledge or general summaries.
      - The summary is only for display purposes. You must base the answer on the raw dialogues.
      - If the fact or answer cannot be found in the retrieved transcript context, respond exactly:
        "I couldn't find evidence for that in this meeting."
      - Never fabricate or hallucinate information.
      - Keep formatting clean (preserve bullet lists, line breaks).
      
      Recent Conversation History (for follow-up context):
      ${historyText}
      
      Retrieved Transcript Context:
      ${ragResult.context}
    `;

    console.log('[Meeting Controller] Generating response from gemini-3.5-flash...');
    const result = await callWithRetry(() => model.generateContent(prompt));
    const answer = result.response.text().trim();
    console.log('[Meeting Controller] Successfully generated answer.');

    res.status(200).json({
      answer,
      meetingId: meeting._id || meeting.id,
      meetingTitle: meeting.title,
      meetingDate: meeting.date,
      confidence: (ragResult.confidence / 100) || 0.9,
      sources: ragResult.sources
    });

  } catch (error) {
    console.error('[Meeting Controller] chatWithMeeting failed:', error.message);
    res.status(500).json({ message: 'Error consulting Meeting Brain RAG system', error: error.message });
  }
};
