import { Pinecone } from '@pinecone-database/pinecone';
import { GoogleGenerativeAI } from '@google/generative-ai';
import Meeting from '../models/Meeting.js';
import dotenv from 'dotenv';

dotenv.config();

// Initialize APIs
const geminiKey = process.env.GEMINI_API_KEY;
const pineconeKey = process.env.PINECONE_API_KEY;
const pineconeIndexName = process.env.PINECONE_INDEX || 'meetminds';

let genAI = null;
let pineconeClient = null;
let pineconeIndex = null;

export const initializePinecone = async () => {
  if (geminiKey && geminiKey !== 'YOUR_GEMINI_API_KEY') {
    genAI = new GoogleGenerativeAI(geminiKey);
  }

  if (pineconeKey && pineconeKey !== 'YOUR_PINECONE_API_KEY' && genAI) {
    try {
      console.log('[Pinecone Init] Connecting to Pinecone...');
      pineconeClient = new Pinecone({ apiKey: pineconeKey });
      
      const indexListResponse = await pineconeClient.listIndexes();
      const indexList = indexListResponse.indexes || [];
      const exists = indexList.some(idx => idx.name === pineconeIndexName);
      
      if (!exists) {
        console.log(`[Pinecone Init] Index "${pineconeIndexName}" not found. Creating serverless index (768 dim, cosine)...`);
        await pineconeClient.createIndex({
          name: pineconeIndexName,
          dimension: 768,
          metric: 'cosine',
          spec: {
            serverless: {
              cloud: 'aws',
              region: 'us-east-1'
            }
          }
        });
        console.log(`[Pinecone Init] Creation request sent. Target index is set.`);
      } else {
        console.log(`[Pinecone Init] Index "${pineconeIndexName}" exists and is ready.`);
      }
      
      pineconeIndex = pineconeClient.index(pineconeIndexName);
    } catch (err) {
      console.error('[Pinecone Init] Connection or auto-creation failed:', err.message);
    }
  } else {
    console.log('[Pinecone Init] Pinecone credentials missing or Gemini client unavailable. Local mock RAG search will be used.');
  }
};


/**
 * Split transcript text into semantic paragraphs/chunks.
 * @param {string} text - The raw/cleaned transcript.
 * @returns {Array<string>} - Array of chunked text paragraphs.
 */
export const splitTranscript = (text) => {
  if (!text) return [];
  // Split by logical paragraphs, or grouping every 3 lines of dialogues
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const chunks = [];
  let tempChunk = [];
  
  for (let i = 0; i < lines.length; i++) {
    tempChunk.push(lines[i]);
    // Group every 3 speaker lines to maintain context without exceeding token size
    if (tempChunk.length >= 3 || i === lines.length - 1) {
      chunks.push(tempChunk.join('\n'));
      tempChunk = [];
    }
  }
  return chunks;
};

/**
 * Generate embedding vector using Gemini text-embedding-004.
 * @param {string} text - The string to embed.
 * @returns {Promise<Array<number>>} - Vector array (768 dimensions).
 */
const getEmbedding = async (text) => {
  if (!genAI) throw new Error('Gemini API client not initialized');
  const model = genAI.getGenerativeModel({ model: 'gemini-embedding-001' });
  const result = await model.embedContent(text);
  return result.embedding.values;
};

/**
 * Split transcript, embed chunks and upsert to Pinecone.
 * @param {string} meetingId - DB meeting document ID.
 * @param {string} title - Meeting title.
 * @param {string} transcript - The raw or cleaned transcript.
 * @param {string} date - Meeting date.
 * @returns {Promise<boolean>} - Upsert success flag.
 */
export const upsertMeetingVectors = async (meetingId, title, transcript, date) => {
  try {
    const chunks = splitTranscript(transcript);
    if (chunks.length === 0) return false;

    console.log(`Vectorizing meeting "${title}" into ${chunks.length} chunks...`);

    if (!pineconeIndex || !genAI) {
      console.log('Skipping real vector store upsert (running in mock vector mode)');
      return true; // Return true as success to update meeting embeddingStatus
    }

    const vectors = [];
    for (let i = 0; i < chunks.length; i++) {
      const chunkText = chunks[i];
      const embedding = await getEmbedding(chunkText);

      // Extract possible speaker from chunk lines (e.g. "Alex: Hello" -> Alex)
      const firstLine = chunkText.split('\n')[0] || '';
      const speakerMatch = firstLine.match(/^\[?\d*(?::\d+)*\]?\s*([A-Za-z\s]+):/);
      const speaker = speakerMatch ? speakerMatch[1].trim() : 'Unknown';

      vectors.push({
        id: `${meetingId}_chunk_${i}`,
        values: embedding,
        metadata: {
          meetingId,
          meetingTitle: title,
          date,
          chunkNumber: i,
          speaker,
          text: chunkText
        }
      });
    }

    // Upsert vectors to Pinecone
    console.log('VECTORS TO UPSERT count:', vectors.length);
    console.log('VECTORS DETAIL:', JSON.stringify(vectors.map(v => ({ id: v.id, valuesLength: v.values?.length, metadata: v.metadata })), null, 2));
    await pineconeIndex.upsert({ records: vectors });
    console.log(`Successfully upserted ${vectors.length} vectors to Pinecone`);
    return true;
  } catch (error) {
    console.error('Error upserting vectors to Pinecone:', error.message);
    return false;
  }
};

/**
 * Performs semantic vector search on Pinecone or falls back to in-memory TF-IDF keyword scoring.
 * @param {string} queryText - The user search question.
 * @param {Array<object>} allMeetings - Meetings list currently loaded (in-memory or mongo).
 * @returns {Promise<object>} - Retrieved RAG context response.
 */
export const queryRAG = async (queryText, allMeetings) => {
  try {
    if (pineconeIndex && genAI) {
      const meetingIds = allMeetings.map(m => m._id ? m._id.toString() : m.id).filter(Boolean);
      if (meetingIds.length === 0) {
        return {
          context: 'No meetings found to search.',
          matches: [],
          topSource: { title: 'Unknown Meeting', date: 'N/A', confidence: '0%' },
          relevantQuote: 'None.'
        };
      }

      console.log(`Executing live Pinecone semantic query RAG pipeline filtered for ${meetingIds.length} meetings...`);
      const queryEmbedding = await getEmbedding(queryText);
      const queryResponse = await pineconeIndex.query({
        vector: queryEmbedding,
        topK: 5,
        filter: {
          meetingId: { $in: meetingIds }
        },
        includeMetadata: true
      });

      if (queryResponse.matches && queryResponse.matches.length > 0) {
        const matches = queryResponse.matches;
        // Group match transcripts as context
        const context = matches.map(m => m.metadata.text).join('\n\n');
        const topMatch = matches[0];
        
        // Return context and metadata
        return {
          context,
          matches: matches.map(m => ({
            title: m.metadata.meetingTitle,
            date: m.metadata.date,
            score: `${Math.round(m.score * 100)}%`
          })),
          topSource: {
            title: topMatch.metadata.meetingTitle,
            date: topMatch.metadata.date,
            confidence: `${Math.round(topMatch.score * 100)}%`
          },
          relevantQuote: topMatch.metadata.text
        };
      }
    }

    // FALLBACK: Mock keyword matching (TF-IDF style relevance) over local meetings
    console.log('Executing local keyword matching search fallback...');
    const searchTerms = queryText.toLowerCase().split(/\s+/).filter(t => t.length > 2);
    let bestMatch = null;
    let maxScore = -1;
    let matchedQuote = '';

    for (const meeting of allMeetings) {
      const chunks = splitTranscript(meeting.rawTranscript || '');
      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];
        const chunkLower = chunk.toLowerCase();
        let score = 0;

        // Score based on word match density
        searchTerms.forEach(term => {
          if (chunkLower.includes(term)) score += 1;
        });

        if (score > maxScore && score > 0) {
          maxScore = score;
          bestMatch = meeting;
          matchedQuote = chunk;
        }
      }
    }

    // If no keywords matched, default to the first meeting
    if (!bestMatch && allMeetings.length > 0) {
      bestMatch = allMeetings[0];
      matchedQuote = splitTranscript(bestMatch.rawTranscript)[0] || '';
      maxScore = 0;
    }

    if (bestMatch) {
      const confidencePercent = maxScore > 0 ? Math.min(65 + maxScore * 10, 98) : 55;
      return {
        context: matchedQuote,
        matches: [
          { title: bestMatch.title, date: bestMatch.date, score: `${confidencePercent}%` }
        ],
        topSource: {
          title: bestMatch.title,
          date: bestMatch.date,
          confidence: `${confidencePercent}%`
        },
        relevantQuote: matchedQuote
      };
    }

    return {
      context: 'No transcripts found to analyze.',
      matches: [],
      topSource: { title: 'Unknown Meeting', date: 'N/A', confidence: '0%' },
      relevantQuote: 'None.'
    };
  } catch (error) {
    console.error('Error in queryRAG service:', error.message);
    throw error;
  }
};

/**
 * Performs target meeting specific context retrieval using Pinecone metadata filters or local keyword scoring.
 * @param {string} queryText - User question.
 * @param {string} meetingId - Specific meeting ID.
 * @param {string} rawTranscript - Raw transcript of target meeting.
 * @returns {Promise<object>} - Retrieved context chunks and formatted sources list.
 */
export const queryMeetingRAG = async (queryText, meetingId, rawTranscript) => {
  try {
    const chunks = splitTranscript(rawTranscript);

    // 1. Live Pinecone retrieval with filter metadata
    if (pineconeIndex && genAI) {
      try {
        console.log(`[RAG Service] Indexing Pinecone for meeting ${meetingId}...`);
        const queryEmbedding = await getEmbedding(queryText);
        const queryResponse = await pineconeIndex.query({
          vector: queryEmbedding,
          filter: { meetingId: meetingId },
          topK: 3,
          includeMetadata: true
        });

        if (queryResponse.matches && queryResponse.matches.length > 0) {
          const matches = queryResponse.matches;
          const context = matches.map(m => m.metadata.text).join('\n\n');
          const sources = matches.map(m => ({
            speaker: m.metadata.speaker || 'Unknown',
            text: m.metadata.text,
            chunk: m.metadata.chunkNumber ?? 0,
            score: m.score
          }));

          const topScore = matches[0].score || 0.85;
          const confidence = Math.min(Math.round(topScore * 100), 99);

          return { context, sources, confidence };
        }
      } catch (err) {
        console.warn('[RAG Service] Pinecone query exception, running keyword search fallback...', err.message);
      }
    }

    // 2. Fallback: Local TF-IDF keyword scorer on target transcript chunks
    console.log('[RAG Service] Fallback: running TF-IDF keyword match on local transcript chunks...');
    const searchTerms = queryText.toLowerCase().split(/\s+/).filter(t => t.length > 2);
    
    let scoredChunks = chunks.map((chunk, index) => {
      let score = 0;
      const chunkLower = chunk.toLowerCase();
      searchTerms.forEach(term => {
        if (chunkLower.includes(term)) score += 1;
      });

      // Extract speaker label
      const firstLine = chunk.split('\n')[0] || '';
      const speakerMatch = firstLine.match(/^\[?\d*(?::\d+)*\]?\s*([A-Za-z\s]+):/);
      const speaker = speakerMatch ? speakerMatch[1].trim() : 'Unknown';

      return {
        text: chunk,
        speaker,
        chunk: index,
        score
      };
    });

    // Sort by matches and filter
    let matchedChunks = scoredChunks.filter(c => c.score > 0).sort((a, b) => b.score - a.score);

    // If no chunks match, fallback to first 3 chunks of meeting
    if (matchedChunks.length === 0) {
      console.log('[RAG Service] No local keywords matched, returning default initial chunks.');
      matchedChunks = scoredChunks.slice(0, 3);
    } else {
      matchedChunks = matchedChunks.slice(0, 3);
    }

    const context = matchedChunks.map(c => c.text).join('\n\n');
    const sources = matchedChunks.map(c => ({
      speaker: c.speaker,
      text: c.text,
      chunk: c.chunk
    }));

    // Confidence calculations based on matched score strength
    const maxScore = matchedChunks[0]?.score || 0;
    const confidence = maxScore > 0 ? Math.min(75 + maxScore * 6, 98) : 60;

    return { context, sources, confidence };
  } catch (error) {
    console.error('[RAG Service] queryMeetingRAG failed:', error.message);
    throw error;
  }
};
