import express from 'express';
import {
  getAllMeetings,
  getMeetingById,
  createMeeting,
  updateMeeting,
  deleteMeeting,
  searchMeetings,
  transcribeMeetingAudio,
  generateMeetingMinutes,
  generateMeetingEmail,
  generateUnresolvedTopics,
  chatWithMeeting
} from '../controllers/meetingController.js';
import { uploadMiddleware } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.get('/', getAllMeetings);
router.post('/search', searchMeetings);
router.post('/transcribe', uploadMiddleware.single('audio'), transcribeMeetingAudio);
router.post('/:id/generate', generateMeetingMinutes);
router.post('/:id/email', generateMeetingEmail);
router.post('/:id/unresolved', generateUnresolvedTopics);
router.post('/:id/chat', chatWithMeeting);
router.get('/:id', getMeetingById);
router.post('/', createMeeting);
router.put('/:id', updateMeeting);
router.delete('/:id', deleteMeeting);

export default router;
