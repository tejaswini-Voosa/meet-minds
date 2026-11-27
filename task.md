# MeetMinds AI Task Checklist

## Phase 1: Authentication & Landing Pages
- [x] Install backend auth dependencies
- [x] Create Mongoose User schema
- [x] Create auth controller handlers
- [x] Configure auth router mapping
- [x] Protect API routes and secure server.js
- [x] Install Axios client and establish AuthContext
- [x] Create ProtectedRoute client guard
- [x] Build SaaS landing, login, and register UI layouts
- [x] Add One-Click Google OAuth selection modal dialogs
- [x] Verify API authentication workflows

## Phase 2: Audio STT Processing
- [x] Install multer upload middleware
- [x] Implement Gemini speech-to-text service (transcribeAudio)
- [x] Create API endpoint `POST /api/meetings/transcribe`
- [x] Add audio file upload handler on NewMeeting page
- [x] Add editable transcript preview step before MoM synthesis

## Phase 3: AI Analytics, MOM, and Email Generation
- [x] Re-structure MoM generator to return valid JSON formats
- [x] Add self-healing JSON validation single-retry parser in geminiService
- [x] Implement follow-up email composer prompt generator (generateFollowUpEmail)
- [x] Implement past-meetings auditor (detectUnresolvedTopics)
- [x] Create new backend API routes:
  - `POST /api/meetings/:id/generate` (re-generate minutes)
  - `POST /api/meetings/:id/email` (compile email draft)
  - `POST /api/meetings/:id/unresolved` (audit unresolved topics)
- [x] Update frontend Meeting Details dashboard:
  - Added new "Follow-up Email" editor tab
  - Implemented Copy and Download (.txt file) buttons for emails
  - Added "Unresolved Topics & Open Questions" warning cards panels under summary
  - Added Priority badges (High/Medium/Low) next to checklist action items
- [x] Verify production compilation builds cleanly
