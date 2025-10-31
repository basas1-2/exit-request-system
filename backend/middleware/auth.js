import jwt from 'jsonwebtoken';
const secret = process.env.JWT_SECRET || 'secret';
export default function(req,res,next){
  const h = req.headers.authorization;
  if(!h) return res.status(401).json({error:'Missing token'});
  const t = h.split(' ')[1];
  try{
    const d = jwt.verify(t, secret);
    req.user = d;
    next();
  }catch(e){
    return res.status(401).json({error:'Invalid token'});
  }
};
