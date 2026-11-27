import mongoose from 'mongoose';

const actionItemSchema = new mongoose.Schema({
  task: { type: String, required: true },
  owner: { type: String, default: 'Unassigned' },
  deadline: { type: String, default: '' },
  priority: { type: String, default: 'Medium' },
  status: { type: String, enum: ['Pending', 'Completed'], default: 'Pending' }
});

const meetingSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  date: { type: String, default: () => new Date().toLocaleDateString('en-US') },
  attendees: [{ type: String }],
  rawTranscript: { type: String, required: true },
  cleanTranscript: { type: String, default: '' },
  summary: { type: String, default: '' },
  discussionPoints: [{ type: String }],
  decisions: [{ type: String }],
  openQuestions: [{ type: String }],
  actionItems: [actionItemSchema],
  emailDraft: { type: String, default: '' },
  unresolvedTopics: { type: Array, default: [] },
  embeddingStatus: { type: String, enum: ['Pending', 'Completed', 'Failed'], default: 'Pending' },
  estimatedDuration: { type: String, default: '' }
}, {
  timestamps: true // Automatically creates createdAt and updatedAt
});

const Meeting = mongoose.model('Meeting', meetingSchema);
export default Meeting;
