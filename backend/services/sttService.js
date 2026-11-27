import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';

dotenv.config();

const apiKey = process.env.GEMINI_API_KEY;
let genAI = null;

if (apiKey && apiKey !== 'YOUR_GEMINI_API_KEY') {
  try {
    genAI = new GoogleGenerativeAI(apiKey);
    console.log('[STT Service] Client initialized successfully using gemini-3.5-flash.');
  } catch (error) {
    console.error('[STT Service] Failed to initialize client:', error.message);
  }
} else {
  console.warn('[STT Service] API key is not configured. STT calls will fail.');
}

/**
 * Transcribe an audio file buffer using Gemini's native audio input capability.
 */
export const transcribeAudio = async (fileBuffer, mimeType) => {
  if (!genAI) {
    throw new Error('Gemini API key is not configured. Unable to transcribe audio.');
  }

  try {
    console.log(`[STT Service] Transcribing audio buffer of mimetype "${mimeType}" using gemini-3.5-flash...`);
    const model = genAI.getGenerativeModel({ model: 'gemini-3.5-flash' });
    
    const base64Data = fileBuffer.toString('base64');
    const audioPart = {
      inlineData: {
        data: base64Data,
        mimeType: mimeType
      }
    };

    const prompt = `
      Please transcribe the following audio recording exactly.
      Identify distinct speakers based on voice/context changes and label them (e.g. Speaker 1: ..., Speaker 2: ...).
      Ensure the transcript format is clean, chronological, and grammatically correct.
      Do not add your own commentary, conversational filler, or introductions. Just return the transcription text.
    `;

    const result = await model.generateContent([audioPart, prompt]);
    const text = result.response.text().trim();
    console.log('[STT Service] Audio transcription completed successfully.');
    return text;
  } catch (error) {
    console.error('[STT Service] Gemini audio transcription service error:', error.message);
    throw new Error(`Audio transcription failed: ${error.message}`);
  }
};
