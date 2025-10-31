import express from 'express';
import transporter from '../config/mailer.js';
import validator from 'validator';
const router = express.Router();

router.post('/', async (req, res) => {
  const { name, email, message } = req.body;
  if (!name || !email || !message) return res.status(400).json({ error: 'Missing fields' });
  if (!validator.isEmail(email)) return res.status(400).json({ error: 'Invalid email' });
  try {
    const mail = {
      from: process.env.EMAIL_USER || email,
      to: process.env.EMAIL_USER || email,
      subject: `Contact from ${name}`,
      html: `<p><strong>${name}</strong> (${email})</p><p>${message}</p>`
    };
    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      await transporter.sendMail(mail);
    }
    return res.json({ ok: true });
  } catch (err) {
    console.error('Contact send error', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

export default router;
