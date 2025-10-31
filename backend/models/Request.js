import mongoose from 'mongoose';
const RequestSchema = new mongoose.Schema({
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reason: { type: String, required: true },
  exit_time: { type: String, required: true },
  qr_url: { type: String },
  status: { type: String, enum: ['pending','approved','rejected'], default: 'pending' },
  created_at: { type: Date, default: Date.now }
});
export default mongoose.model('Request', RequestSchema);
