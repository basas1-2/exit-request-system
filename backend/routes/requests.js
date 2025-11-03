import express from 'express';
import Request from '../models/Request.js';
import User from '../models/User.js';
import auth from '../middleware/auth.js';
import qrcode from 'qrcode';
import cloudinary from '../config/cloudinary.js';
import transporter from '../config/mailer.js';
import mongoose from 'mongoose';
import { Parser } from 'json2csv';

const router = express.Router();

router.post('/', auth, async (req,res)=>{
  const user = req.user;
  const { reason, exit_time } = req.body;
  if(user.role !== 'student') return res.status(403).json({error:'Only students'});
  if(!reason || !exit_time) return res.status(400).json({error:'Missing fields'});
  try{
     const r = new Request({ user_id: user.id, reason, exit_time, status: 'pending' });
    const payload = JSON.stringify({ requestId: r._id.toString(), userId: user.id, name:user.name, exit_time });
    const dataUrl = await qrcode.toDataURL(payload, { margin:1, width:300 });
    let qr_url = dataUrl;
    if(process.env.CLOUDINARY_API_KEY){
      try{
        const up = await cloudinary.uploader.upload(dataUrl, { folder:'exit_qrcodes' });
        qr_url = up.secure_url;
      }catch(e){ console.error('cloud upload failed', e); }
    }
    r.qr_url = qr_url;
    await r.save();
    if(process.env.EMAIL_USER && process.env.EMAIL_PASS){
      const mail = {
        from: process.env.EMAIL_USER,
        to: process.env.EMAIL_USER,
        subject: 'New Request Submitted',
        html: `<p>Student <b>${user.name}</b> submitted a request.</p><p>Reason: ${reason}</p><p>Exit time: ${exit_time}</p>`
      };
      transporter.sendMail(mail).catch(e=>console.error('Mail err', e));
    }
    return res.json({ id: r._id, qr_url: r.qr_url });
  }catch(e){
    console.error(e);
    return res.status(500).json({error:'Server error'});
  }
});

router.get('/my', auth, async (req,res)=>{
  try{
    const rows = await Request.find({ user_id: req.user.id }).sort({ created_at: -1 });
    return res.json(rows);
  }catch(e){
    console.error(e);
    return res.status(500).json({error:'Server error'});
  }
});

router.get('/', auth, async (req,res)=>{
  if(req.user.role !== 'admin') return res.status(403).json({error:'Only admin'});
  try{
    const rows = await Request.find().sort({ created_at: -1 }).populate('user_id', 'name email');
    return res.json(rows);
  }catch(e){
    console.error(e);
    return res.status(500).json({error:'Server error'});
  }
});

router.post('/:id/approve', auth, async (req,res)=>{
  if(req.user.role !== 'admin') return res.status(403).json({error:'Only admin'});
  try{
    const doc = await Request.findByIdAndUpdate(req.params.id, { status:'approved' }, { new:true });
    if(doc && process.env.EMAIL_USER && process.env.EMAIL_PASS){
      const stud = await User.findById(doc.user_id);
      if(stud){
        const mail = { from: process.env.EMAIL_USER, to: stud.email, subject: 'Your request approved', html: `<p>Your request was approved.</p><p>QR: <a href="${doc.qr_url}">QR</a></p>` };
        transporter.sendMail(mail).catch(e=>console.error(e));
      }
    }
    return res.json({ ok:true });
  }catch(e){
    console.error(e);
    return res.status(500).json({error:'Server error'});
  }
});

router.post('/:id/reject', auth, async (req,res)=>{
  if(req.user.role !== 'admin') return res.status(403).json({error:'Only admin'});
  try{
    const doc = await Request.findByIdAndUpdate(req.params.id, { status:'rejected' }, { new:true });
    if(doc && process.env.EMAIL_USER && process.env.EMAIL_PASS){
      const stud = await User.findById(doc.user_id);
      if(stud){
        const mail = { from: process.env.EMAIL_USER, to: stud.email, subject: 'Your request rejected', html: '<p>Your request was rejected.</p>' };
        transporter.sendMail(mail).catch(e=>console.error(e));
      }
    }
    return res.json({ ok:true });
  }catch(e){
    console.error(e);
    return res.status(500).json({error:'Server error'});
  }
});

router.delete('/:id', auth, async (req,res)=>{
  if(req.user.role !== 'admin') return res.status(403).json({error:'Only admin'});
  try{
    await Request.findByIdAndDelete(req.params.id);
    return res.json({ ok:true });
  }catch(e){
    console.error(e);
    return res.status(500).json({error:'Server error'});
  }
});

// export approved CSV
router.get('/export', auth, async (req,res)=>{
  if(req.user.role !== 'admin') return res.status(403).json({error:'Only admin'});
  try{
    const rows = await Request.find({ status:'approved' }).populate('user_id','name email');
    
    // 💡 THE FIX: Use optional chaining to safely access user properties
    const data = rows.map(r=>({ 
        id:r._id.toString(), 
        // Use r.user_id?.name || 'Unknown' to prevent crashing if user_id is null/unpopulated
        student_name: r.user_id?.name || 'Unknown', 
        student_email: r.user_id?.email || '', 
        reason: r.reason, 
        exit_time: r.exit_time, 
        qr_url: r.qr_url, 
        created_at: r.created_at 
    }));
    
    const fields = ['id','student_name','student_email','reason','exit_time','qr_url','created_at'];
    const parser = new Parser({ fields });
    const csv = parser.parse(data);
    res.header('Content-Type','text/csv');
    res.attachment('approved_requests.csv');
    return res.send(csv);
  }catch(e){
    console.error(e);
    return res.status(500).json({error:'Server error'});
  }
});

export default router; 
