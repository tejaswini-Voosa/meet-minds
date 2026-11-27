import dotenv from 'dotenv';
dotenv.config();

const apiKey = process.env.GEMINI_API_KEY;

async function run() {
  try {
    console.log('Querying models list from Google AI Studio...');
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
    const data = await res.json();
    
    if (res.ok) {
      console.log('All Available Models:');
      console.log(JSON.stringify(data.models.map(m => ({ name: m.name, methods: m.supportedGenerationMethods })), null, 2));
    } else {
      console.error('Failed to list models:', JSON.stringify(data, null, 2));
    }
  } catch (err) {
    console.error('Error:', err.message);
  }
}

run();
