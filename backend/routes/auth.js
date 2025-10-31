import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import validator from 'validator';
import User from '../models/User.js';

const router = express.Router();
const secret = process.env.JWT_SECRET || 'secret';
const MAX_ADMINS = 2;

router.post('/register', async (req,res)=>{
  const { name, email, password, role } = req.body;
  if(!name || !email || !password) return res.status(400).json({error:'Missing fields'});
  if(!validator.isEmail(email)) return res.status(400).json({error:'Invalid email'});
  if(role && !['student','admin'].includes(role)) return res.status(400).json({error:'Invalid role'});
  try{
    if(role==='admin'){
      const count = await User.countDocuments({role:'admin'});
      if(count>=MAX_ADMINS) return res.status(403).json({error:'Admin registration closed'});
    }
    const ex = await User.findOne({email});
    if(ex) return res.status(400).json({error:'Email exists'});
    const hash = await bcrypt.hash(password,10);
    const u = new User({name,email,password:hash,role: role || 'student'});
    await u.save();
    return res.json({id:u._id,name:u.name,email:u.email,role:u.role});
  }catch(err){
    console.error(err);
    return res.status(500).json({error:'Server error'});
  }
});

router.post('/login', async (req,res)=>{
  const { email, password } = req.body;
  if(!email || !password) return res.status(400).json({error:'Missing fields'});
  try{
    const u = await User.findOne({email});
    if(!u) return res.status(400).json({error:'Invalid credentials'});
    const ok = await bcrypt.compare(password,u.password);
    if(!ok) return res.status(400).json({error:'Invalid credentials'});
    const token = jwt.sign({id:u._id,name:u.name,email:u.email,role:u.role}, secret, {expiresIn:'12h'});
    return res.json({token, user:{id:u._id,name:u.name,email:u.email,role:u.role}});
  }catch(err){
    console.error(err);
    return res.status(500).json({error:'Server error'});
  }
});

router.get('/profile', async (req,res)=>{
  const a = req.headers.authorization;
  if(!a) return res.status(401).json({error:'Missing token'});
  const t = a.split(' ')[1];
  try{
    const d = jwt.verify(t, process.env.JWT_SECRET || 'secret');
    const user = await User.findById(d.id).select('-password');
    if(!user) return res.status(404).json({error:'User not found'});
    return res.json(user);
  }catch(err){
    console.error(err);
    return res.status(401).json({error:'Invalid token'});
  }
});

export default router;
