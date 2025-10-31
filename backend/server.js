import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import bodyParser from 'body-parser';

import authRoutes from './routes/auth.js';
import requestRoutes from './routes/requests.js';
import contactRoutes from './routes/contact.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

const PORT = process.env.PORT || 8080;

if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI not set. Copy .env.example -> .env and set it.');
  process.exit(1);
}

mongoose.connect(process.env.MONGODB_URI).then(()=>console.log('Mongo connected')).catch(err=>{console.error(err);process.exit(1)});

app.use('/api/auth', authRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/contact', contactRoutes);

app.use(express.static(path.join(__dirname,'..','frontend')));
app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'..','frontend','index.html')));

app.listen(PORT,()=>console.log('Server running on',PORT));
