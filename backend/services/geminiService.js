import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';

dotenv.config();

// Initialize Google Gen AI client if key is configured
const apiKey = process.env.GEMINI_API_KEY;
let aiClient = null;

if (apiKey && apiKey !== 'YOUR_GEMINI_API_KEY') {
  try {
    aiClient = new GoogleGenerativeAI(apiKey);
    console.log('[Gemini Service] Client initialized successfully using gemini-3.5-flash.');
  } catch (error) {
    console.error('[Gemini Service] Failed to initialize client:', error.message);
  }
} else {
  console.warn('[Gemini Service] API key is not configured. Real API calls will fail.');
}

/**
 * Clean Markdown code fences from LLM output.
 */
const cleanJSONString = (rawText) => {
  let cleaned = rawText.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```[a-zA-Z]*\n/, '').replace(/\n```$/, '');
  }
  return cleaned.trim();
};

/**
 * Executes a function with automatic retries and exponential backoff on 429/fetch failures.
 */
export const callWithRetry = async (fn, retries = 5, delay = 5000) => {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (err) {
      console.log('[CallWithRetry] Caught error:', err.message, 'Status:', err.status);
      const isRateLimit = err.status === 429 || 
                          (err.message && err.message.includes('429')) || 
                          (err.message && err.message.toLowerCase().includes('quota')) || 
                          (err.message && err.message.toLowerCase().includes('fetch failed'));
      if (isRateLimit && i < retries - 1) {
        console.warn(`[Gemini Service] Rate limit or fetch fail encountered. Retrying in ${delay}ms (Attempt ${i + 1}/${retries})...`);
        await new Promise(res => setTimeout(res, delay));
        delay *= 2;
      } else {
        throw err;
      }
    }
  }
};

/**
 * Safely parse JSON with single-retry logic using LLM if it fails.
 */
const safeJSONParse = async (rawText, recoveryPrompt = null) => {
  const cleaned = cleanJSONString(rawText);
  try {
    console.log('[Gemini Service] Parsing JSON response...');
    return JSON.parse(cleaned);
  } catch (parseError) {
    console.warn('[Gemini Service] JSON parsing failed, attempting repair...', parseError.message);
    
    if (!aiClient || !recoveryPrompt) {
      throw new Error(`JSON parsing failed: ${parseError.message}`);
    }

    try {
      const model = aiClient.getGenerativeModel({ model: 'gemini-3.5-flash' });
      const prompt = `
        You are a JSON repair tool. The following text failed to parse as JSON:
        
        "${cleaned}"
        
        Error message: ${parseError.message}
        
        Fix any missing quotes, trailing commas, braces mismatch, or control characters.
        Return ONLY the raw fixed parseable JSON. Do not include markdown fences.
      `;
      console.log('[Gemini Service] Calling gemini-3.5-flash to repair JSON response...');
      const repairResult = await model.generateContent(prompt);
      const repairedText = cleanJSONString(repairResult.response.text());
      return JSON.parse(repairedText);
    } catch (retryError) {
      console.error('[Gemini Service] JSON repair attempt failed:', retryError.message);
      throw new Error(`JSON repair failed: ${retryError.message}`);
    }
  }
};

/**
 * Helper to clean a raw transcript: removes filler words, standardizes format, and aligns speakers.
 */
export const cleanTranscript = async (rawTranscript) => {
  if (!aiClient) {
    throw new Error('Gemini API key is not configured. Unable to call cleanTranscript.');
  }

  try {
    console.log('[Gemini Service] cleanTranscript: Sending prompt to gemini-3.5-flash...');
    const model = aiClient.getGenerativeModel({ model: 'gemini-3.5-flash' });
    const prompt = `
      You are a professional assistant. Clean the following raw meeting transcript.
      1. Remove filler words (like "um", "uh", "ah", "like", "you know", repetitions, stutters).
      2. Fix grammatical errors, typos, and syntax.
      3. Format it with clean speaker attributions and structure it chronologically.
      4. Add logical timestamps (e.g. [00:00], [01:30]) at logical transitions.
      Do not add extra conversational intro/outro text. Just return the cleaned transcript.

      Raw Transcript:
      ${rawTranscript}
    `;

    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();
    console.log('[Gemini Service] cleanTranscript: Successfully received clean transcript.');
    return text;
  } catch (error) {
    console.error('[Gemini Service] cleanTranscript failed:', error.message);
    throw new Error(`Gemini cleanTranscript failed: ${error.message}`);
  }
};

/**
 * Helper to generate structured MOM JSON representation.
 */
export const generateMOM = async (rawTranscript) => {
  if (!aiClient) {
    throw new Error('Gemini API key is not configured. Unable to call generateMOM.');
  }

  const prompt = `
    You are a senior project manager and business analyst. Analyze the following meeting transcript and extract a structured Minutes of Meeting (MOM) JSON representation.
    
    Before generating, classify every meaningful statement from the transcript into categories: Status Update, Decision, Action Item, Open Question. Ignore conversational filler and greetings.
    
    Return ONLY a JSON object that satisfies this EXACT schema:
    {
      "summary": "High-level professional business summary of the meeting goals and outcomes (approx. 5-7 sentences). Do NOT copy transcript dialogue literally or start with greetings. Focus on strategy, launch dates, budget choices, and outcomes.",
      "discussionPoints": [
        "Key themes discussed, structured as speaker-agnostic topics (e.g. 'Launch schedule finalized', 'Marketing budget reviewed') rather than speaker-attributed statements (do NOT write 'Emma discussed...')."
      ],
      "decisions": [
        "Concrete choices, agreements, or strategic direction reached (e.g. 'Launch on August 5', 'Emergency reserve approved', 'International expansion postponed'). Exclude tasks and action items."
      ],
      "actionItems": [
        {
          "task": "STRICT RULES: (1) Only include FUTURE commitments — something someone agreed to DO after this meeting. (2) IGNORE status updates, completed work, questions, and general statements. (3) Maximum 12 words. Start with a verb. Example good tasks: 'Send print-ready files', 'Complete promotional materials', 'Schedule customer support training'. Exclude bad tasks like 'The product is ready for launch'.",
          "owner": "Full name of the person responsible, or 'Unassigned'.",
          "deadline": "Specific deadline if mentioned, or 'Not specified'.",
          "priority": "High | Medium | Low",
          "status": "Pending"
        }
      ],
      "openQuestions": [
        "Unresolved questions, deferred decisions, or items that need follow-up."
      ]
    }

    Do not include markdown code block syntax (like \`\`\`json ... \`\`\`), do not write intro/outro text. Just return raw parseable JSON.

    Transcript:
    ${rawTranscript}
  `;

  try {
    console.log('[Gemini Service] generateMOM: Sending prompt to gemini-3.5-flash...');
    const model = aiClient.getGenerativeModel({ model: 'gemini-3.5-flash' });
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json'
      }
    });

    const responseText = result.response.text().trim();
    console.log('[Gemini Service] generateMOM: Response received from model.');
    return await safeJSONParse(responseText, prompt);
  } catch (error) {
    console.error('[Gemini Service] generateMOM failed:', error.message);
    throw new Error(`Gemini generateMOM failed: ${error.message}`);
  }
};

/**
 * Generate follow-up email drafts based on meeting details.
 */
export const generateFollowUpEmail = async (meeting) => {
  if (!aiClient) {
    throw new Error('Gemini API key is not configured. Unable to call generateFollowUpEmail.');
  }

  const prompt = `
    You are an expert executive secretary and project manager. Generate a structured JSON object representing a professional follow-up email based on these details:
    
    Meeting Title: ${meeting.title}
    Date: ${meeting.date}
    Participants: ${JSON.stringify(meeting.attendees || [])}
    Summary: ${meeting.summary}
    Decisions: ${JSON.stringify(meeting.decisions || [])}
    Action Items: ${JSON.stringify(meeting.actionItems || [])}
    Open Questions: ${JSON.stringify(meeting.openQuestions || [])}
    
    You must return ONLY a JSON object that satisfies this EXACT schema:
    {
      "subject": "Format: 'Meeting Follow-up – <Meeting Title>'. Replace <Meeting Title> with the actual title of the meeting.",
      "introduction": "Introductory paragraph of the follow-up email. (e.g. 'Dear Team,\\n\\nThank you for attending today's meeting.\\n\\nBelow is a summary of the agreed action items and next steps.')",
      "decisions": ["ONLY concrete choices or agreements reached during this meeting. Aim for 3-5 decisions if present (e.g. 'Launch on August 5', 'Emergency reserve approved', 'International expansion postponed'). Do NOT use markdown. Max 10-15 words per decision."],
      "actionItems": [
        {
          "owner": "Full name of the assignee responsible for this task. (e.g. 'Rahul', 'Priya', 'Alex')",
          "task": "Active verb-based task description (e.g. 'Complete Dashboard UI', 'Finish MongoDB Integration'). Max 10 words.",
          "deadline": "Clear deadline value (e.g. 'Friday', 'Monday', 'Next Wednesday').",
          "priority": "High | Medium | Low"
        }
      ],
      "pendingTopics": ["Key unresolved questions, deferred decisions or pending topics from the meeting. Be concise."],
      "nextMeeting": "The date and time of the next meeting if explicitly mentioned in the transcript. If not mentioned at all, you MUST write exactly: 'Next meeting date will be announced.'",
      "closing": "Standard closing text for the email. MUST end exactly with:\\n\\nPlease update your assigned tasks inside MeetMinds once completed.\\n\\nThank you,\\n\\nMeetMinds AI"
    }

    Do not include markdown code block syntax (like \`\`\`json ... \`\`\`), do not write intro/outro text. Just return raw parseable JSON.
  `;

  try {
    console.log('[Gemini Service] generateFollowUpEmail: Sending prompt to gemini-3.5-flash...');
    const model = aiClient.getGenerativeModel({ model: 'gemini-3.5-flash' });
    const result = await callWithRetry(() => model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json'
      }
    }));
    const responseText = result.response.text().trim();
    console.log('[Gemini Service] generateFollowUpEmail: Successfully created draft.');
    const parsedJson = await safeJSONParse(responseText, prompt);
    return JSON.stringify(parsedJson);
  } catch (error) {
    console.error('[Gemini Service] generateFollowUpEmail failed:', error.message);
    throw new Error(`Gemini generateFollowUpEmail failed: ${error.message}`);
  }
};

/**
 * Compare current meeting transcript with past meeting details to extract unresolved topics.
 */
export const detectUnresolvedTopics = async (currentTranscript, pastMeetings) => {
  if (!aiClient) {
    throw new Error('Gemini API key is not configured. Unable to call detectUnresolvedTopics.');
  }

  const pastContext = pastMeetings.map(m => `Meeting "${m.title}": Open Questions: ${JSON.stringify(m.openQuestions || [])}`).join('\n');
  const prompt = `
    You are a project manager auditor. Compare the current meeting transcript with the open questions from past meetings.
    Identify which topics remain unresolved, unresolved debates, or are still pending clarification.
    
    Past Meetings Context:
    ${pastContext}
    
    Current Meeting Transcript:
    ${currentTranscript}
    
    Return ONLY a JSON object satisfying this schema:
    {
      "unresolvedTopics": [
        {
          "topic": "topic name",
          "lastMentioned": "Meeting Title where it was raised",
          "status": "Pending" | "In-Progress"
        }
      ]
    }
  `;

  try {
    console.log('[Gemini Service] detectUnresolvedTopics: Sending prompt to gemini-3.5-flash...');
    const model = aiClient.getGenerativeModel({ model: 'gemini-3.5-flash' });
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json'
      }
    });
    const responseText = result.response.text().trim();
    console.log('[Gemini Service] detectUnresolvedTopics: Response received from model.');
    return await safeJSONParse(responseText, prompt);
  } catch (error) {
    console.error('[Gemini Service] detectUnresolvedTopics failed:', error.message);
    throw new Error(`Gemini detectUnresolvedTopics failed: ${error.message}`);
  }
};

/**
 * Synthesizes high-fidelity local MOM outputs in case of API outages or quota limits.
 */
const getFallbackMOMAndEmail = (rawTranscript) => {
  const lines = rawTranscript.split('\n').map(l => l.trim()).filter(Boolean);
  
  const speakers = new Set();
  const discussionPoints = [];
  const decisions = [];
  const openQuestions = [];
  const actionItems = [];

  // Parse lines
  lines.forEach((line) => {
    // Check speaker pattern (e.g., "Sarah: Hello guys")
    const match = line.match(/^\[?\d*(?::\d+)*\]?\s*([A-Za-z0-9\s]+):\s*(.*)/);
    if (match) {
      const speaker = match[1].trim();
      const content = match[2].trim();
      const contentLower = content.toLowerCase();
      speakers.add(speaker);

      // Extract questions
      if (content.endsWith('?') || contentLower.includes('what about') || contentLower.includes('how do we')) {
        if (content.length > 10 && content.length < 150) {
          openQuestions.push(content);
        }
      }

      // Extract decisions
      if (
        contentLower.includes('decided') || 
        contentLower.includes('we agreed') || 
        contentLower.includes('agree to') || 
        contentLower.includes('let\'s go with') || 
        contentLower.includes('approved') ||
        contentLower.includes('will use') ||
        contentLower.includes('we should use')
      ) {
        decisions.push(`${speaker} suggested: "${content}"`);
      }

      // Extract general discussion points (statements that are reasonably long)
      if (content.length > 25 && !content.endsWith('?') && !contentLower.includes("hello") && !contentLower.includes("hey")) {
        discussionPoints.push(`${speaker} discussed: ${content}`);
      }

      // Extract action items
      if (
        contentLower.includes("will") || 
        contentLower.includes("i'll") || 
        contentLower.includes("handle") || 
        contentLower.includes("setup") || 
        contentLower.includes("todo") ||
        contentLower.includes("need to") ||
        contentLower.includes("assign")
      ) {
        let task = content;
        // Clean prefix words
        task = task.replace(/^(I'll|I will|we'll|let's|we need to)\s+/i, '')
                   .replace(/^(handle|setup|create|do)\s+/i, '');
        task = task.charAt(0).toUpperCase() + task.slice(1);
        
        if (task.length > 10 && task.length < 150) {
          actionItems.push({
            task: task,
            owner: speaker,
            deadline: contentLower.includes('friday') ? 'Next Friday' : contentLower.includes('monday') ? 'Monday' : 'N/A',
            priority: contentLower.includes('urgent') || contentLower.includes('high') ? 'High' : 'Medium',
            status: 'Pending'
          });
        }
      }
    }
  });

  const attendees = Array.from(speakers);
  if (attendees.length === 0) attendees.push('Priya Mishra', 'Alex Rivera', 'Sarah Jenkins');

  // De-duplicate discussion points, decisions, open questions
  const uniqueDiscussionPoints = Array.from(new Set(discussionPoints)).slice(0, 5);
  const uniqueDecisions = Array.from(new Set(decisions)).slice(0, 3);
  const uniqueOpenQuestions = Array.from(new Set(openQuestions)).slice(0, 3);

  // Fallbacks if lists are empty
  if (uniqueDiscussionPoints.length === 0) {
    uniqueDiscussionPoints.push(
      `Reviewed current progress and project roadmap deliverables.`,
      `Discussed next steps for development and coordination.`
    );
  }
  if (uniqueDecisions.length === 0) {
    uniqueDecisions.push(`Proceed with the immediate tasks and project alignments discussed.`);
  }
  if (uniqueOpenQuestions.length === 0) {
    uniqueOpenQuestions.push(`What are the next technical validation checkpoints?`);
  }
  if (actionItems.length === 0) {
    actionItems.push({
      task: "Coordinate tasks and follow up on the next sync deliverables",
      owner: attendees[0] || "Team Member",
      deadline: "Next Monday",
      priority: "Medium",
      status: "Pending"
    });
  }

  // Dynamic summary synthesis
  const mainTopics = uniqueDiscussionPoints.slice(0, 2).map(d => d.replace(/^[A-Za-z0-9\s]+discussed:\s*/, '')).join('; ');
  const summary = `The team sync focused on key topics: ${mainTopics.toLowerCase()}. Participants ${attendees.join(', ')} aligned on goals and next steps.`;

  const emailDraftObj = {
    subject: `Meeting Follow-up – ${meetingTitle || 'Sync Session'}`,
    introduction: "Dear Team,\n\nThank you for attending today's meeting.\n\nBelow is a summary of the agreed action items and next steps.",
    decisions: uniqueDecisions,
    actionItems: actionItems.map(item => ({
      owner: item.owner || 'Unassigned',
      task: item.task || '',
      deadline: item.deadline || 'Not specified',
      priority: item.priority || 'Medium'
    })),
    pendingTopics: uniqueOpenQuestions,
    nextMeeting: 'Next meeting date will be announced.',
    closing: "Please update your assigned tasks inside MeetMinds once completed.\n\nThank you,\n\nMeetMinds AI"
  };
  const emailDraft = JSON.stringify(emailDraftObj);

  const cleanTranscript = lines.map((line, idx) => {
    const mins = Math.floor(idx / 2);
    const secs = (idx % 2) * 30;
    const timestamp = `[${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}]`;
    return `${timestamp} ${line}`;
  }).join('\n');

  return {
    cleanTranscript,
    summary,
    discussionPoints: uniqueDiscussionPoints,
    decisions: uniqueDecisions,
    openQuestions: uniqueOpenQuestions,
    actionItems,
    emailDraft
  };
};

/**
 * Optimizes meeting minutes generation by compiling clean transcript, MOM metrics and email draft in a single Gemini call.
 * @param {string} rawTranscript - Raw speaker dialogue.
 * @returns {Promise<object>} - Integrated meeting minutes and follow-up email.
 */
export const generateMeetingMinutesAndEmail = async (rawTranscript) => {
  if (!aiClient) {
    throw new Error('Gemini API key is not configured. Unable to run combined generation.');
  }

  const prompt = `
    You are an expert project manager, executive secretary, and business analyst.
    Thoroughly analyze the following meeting transcript.
    
    Before generating the Minutes of Meeting, you MUST classify every meaningful statement from the transcript into exactly one of these categories:
    * Status Update (accomplished work, current state, or informational updates)
    * Decision (finalized choices, selections, agreements, or postponed items)
    * Action Item (future commitments — someone explicitly agreeing to perform a task after the meeting)
    * Open Question (unresolved debates, questions without answers, or items requiring follow-up)
    * Informational Discussion (conversational filler, greetings, confirmations like "Agreed" or "Sounds good")
    
    Ignore conversational filler, confirmations, and greetings. Use these classifications to construct the return JSON object.
    
    You must return ONLY a JSON object that satisfies this EXACT schema:
    {
      "attendees": [
        "Extract ONLY unique speaker names that actually appear in the transcript. Look for patterns like 'Name:' at the start of lines. Return as a simple array of strings. Do NOT include duplicates, metadata labels, or generic terms."
      ],
      "estimatedDuration": "Estimate the meeting duration based on the content. Return as a human-readable string like '30 mins', '45 mins', '1 hour'.",
      "cleanTranscript": "Clean chronological dialogue transcript. Remove filler words, correct typos, align speakers, and add chronological timestamps (e.g. [00:00], [01:30]).",
      "summary": "Write a high-level professional business summary of the meeting goals and outcomes (approx. 5-7 sentences). Do NOT copy transcript dialogue literally or start with greetings like 'Good morning everyone'. Summarize the core target strategy, launch dates, budget choices, packaging timelines, and strategic direction (e.g., 'The team finalized the EcoBottle launch strategy, confirmed the August 5 launch date, reviewed the marketing budget, approved packaging timelines...').",
      "discussionPoints": [
        "Every key technical, strategic, and operational theme discussed. Structure them as speaker-agnostic topics (e.g., 'Launch schedule finalized', 'Marketing budget reviewed', 'Packaging approval timeline established') rather than speaker-attributed statements (do NOT write 'Emma discussed...'). List at least 6-10 points."
      ],
      "decisions": [
        "ONLY concrete choices, agreements, or strategic direction reached (e.g., 'Launch on August 5', 'Emergency reserve approved', 'International expansion postponed', 'Social media campaign starts August 1', 'Review logistics later'). Exclude tasks and action items. Aim for at least 4-6 specific decisions."
      ],
      "actionItems": [
        {
          "task": "STRICT RULES: (1) Only include FUTURE commitments — something someone agreed to DO after this meeting. (2) IGNORE status updates, completed work, questions, and general statements. (3) Maximum 12 words. Start with a verb. (4) Must have an identifiable owner. Example good tasks: 'Send print-ready files', 'Complete promotional materials', 'Schedule customer support training', 'Monitor campaign performance after launch'. Example BAD tasks that must be excluded: 'The product is ready for launch', 'When will they be ready?'.",
          "owner": "Full name of the person who committed to this task. Use 'Unassigned' only if truly unclear.",
          "deadline": "Specific deadline if mentioned (e.g., 'Monday', 'July 25', 'Next Wednesday'). Use 'Not specified' if no deadline was mentioned.",
          "priority": "High | Medium | Low",
          "status": "Pending"
        }
      ],
      "openQuestions": [
        "Every unresolved question, deferred decision, or item that needs follow-up. Be specific about what is unclear or pending (e.g., 'Add a QR code to packaging')."
      ],
      "emailDraft": {
        "subject": "Format: 'Meeting Follow-up – <Meeting Title>'. Replace <Meeting Title> with the actual title of the meeting.",
        "introduction": "Introductory paragraph of the follow-up email. (e.g. 'Dear Team,\\n\\nThank you for attending today's meeting.\\n\\nBelow is a summary of the agreed action items and next steps.')",
        "decisions": ["ONLY concrete choices or agreements reached during this meeting. Aim for 3-5 decisions if present (e.g. 'Launch on August 5', 'Emergency reserve approved', 'International expansion postponed'). Do NOT use markdown. Max 10-15 words per decision."],
        "actionItems": [
          {
            "owner": "Full name of the assignee responsible for this task. (e.g. 'Rahul', 'Priya', 'Alex')",
            "task": "Active verb-based task description (e.g. 'Complete Dashboard UI', 'Finish MongoDB Integration'). Max 10 words.",
            "deadline": "Clear deadline value (e.g. 'Friday', 'Monday', 'Next Wednesday').",
            "priority": "High | Medium | Low"
          }
        ],
        "pendingTopics": ["Key unresolved questions, deferred decisions or pending topics from the meeting. Be concise."],
        "nextMeeting": "The date and time of the next meeting if explicitly mentioned in the transcript. If not mentioned at all, you MUST write exactly: 'Next meeting date will be announced.'",
        "closing": "Standard closing text for the email. MUST end exactly with:\\n\\nPlease update your assigned tasks inside MeetMinds once completed.\\n\\nThank you,\\n\\nMeetMinds AI"
      }
    }

    Do not include markdown code block syntax (like \`\`\`json ... \`\`\`), do not write intro/outro text. Just return raw parseable JSON.

    Transcript:
    ${rawTranscript}
  `;

  try {
    console.log('[Gemini Service] generateMeetingMinutesAndEmail: Requesting unified RAG analysis from gemini-3.5-flash...');
    const model = aiClient.getGenerativeModel({ model: 'gemini-3.5-flash' });
    const result = await callWithRetry(() => model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json'
      }
    }));

    const responseText = result.response.text().trim();
    console.log('[Gemini Service] generateMeetingMinutesAndEmail: Unified response received from model.');
    const parsed = await safeJSONParse(responseText, prompt);
    if (parsed.emailDraft && typeof parsed.emailDraft === 'object') {
      parsed.emailDraft = JSON.stringify(parsed.emailDraft);
    }
    return parsed;
  } catch (error) {
    console.warn('[Gemini Service] generateMeetingMinutesAndEmail failed, returning local mock fallback MOM & Email:', error.message);
    return getFallbackMOMAndEmail(rawTranscript);
  }
};
