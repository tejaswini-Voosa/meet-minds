async function run() {
  console.log('--- Optimized Pipeline Verification Test ---');

  let token = '';
  const testEmail = `priya_${Date.now()}@example.com`;
  const testPassword = 'password123';
  
  try {
    console.log(`Step 1: Registering: ${testEmail}...`);
    const regRes = await fetch('http://localhost:5000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Priya Mishra',
        email: testEmail,
        password: testPassword
      })
    });
    
    const regData = await regRes.json();
    if (regRes.ok) {
      token = regData.token;
      console.log('Registration successful!');
    } else {
      console.error('Registration failed:', regData);
      process.exit(1);
    }
  } catch (err) {
    console.error('Authentication failed:', err.message);
    process.exit(1);
  }

  // 2. Submit transcript to /meetings for optimized MOM and Email generation
  const testTranscript = `
    Sarah: Hey guys, let's sync on hosting.
    Alex: I think we should use Render for the Node backend.
    Priya: Yes, and we'll use Vercel for the React frontend.
    Sarah: Great. Let's aim to have the initial build deployed by next Friday.
  `;

  try {
    console.log('Step 2: Submitting transcript to /meetings for single-call RAG generation...');
    const start = Date.now();
    const response = await fetch('http://localhost:5000/api/meetings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        title: 'Hosting & Deployment Standup',
        rawTranscript: testTranscript,
        attendees: ['Sarah Jenkins', 'Alex Rivera', 'Priya Mishra']
      })
    });

    const resData = await response.json();
    const duration = Date.now() - start;
    
    if (!response.ok) {
      console.error('\n--- FAILURE! Ingestion Pipeline Failed ---');
      console.error('Status:', response.status);
      console.error('Error Details:', resData);
      process.exit(1);
    }

    console.log('\n--- SUCCESS! Optimized Ingestion Pipeline Completed ---');
    console.log(`Client Measured total HTTP request duration: ${duration} ms`);
    console.log('Meeting ID:', resData._id);
    console.log('Title:', resData.title);
    console.log('Clean Transcript:\n', resData.cleanTranscript);
    console.log('Summary:\n', resData.summary);
    console.log('Email Draft:\n', resData.emailDraft);
    console.log('Action Items:\n', JSON.stringify(resData.actionItems, null, 2));

  } catch (err) {
    console.error('\n--- FAILURE! Ingestion Pipeline Failed ---');
    console.error('Error Details:', err.message);
  }
}

run();
