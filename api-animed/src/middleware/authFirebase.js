import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';
import { User } from '../models/index.js';

// Try several possible locations for the service account key
const candidateFiles = [
  path.resolve('serviceAccountKey.json'),
  path.resolve('serviceAccountKey'),
  path.resolve('config', 'serviceAccountKey.json'),
  path.resolve('config', 'serviceAccountKey'),
];
let initialized = false;
for (const p of candidateFiles) {
  if (fs.existsSync(p)) {
    try {
      const raw = fs.readFileSync(p, 'utf8');
      const serviceAccount = JSON.parse(raw);
      try {
        admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
        console.log('Firebase Admin initialized from', p);
        initialized = true;
        break;
      } catch (e) {
        // If already initialized, that's fine; otherwise log
        if (e && e.message && e.message.includes('already exists')) {
          console.log('Firebase Admin already initialized');
          initialized = true;
          break;
        }
        console.warn('Firebase admin init error for', p, e.message || e);
      }
    } catch (readErr) {
      console.warn('Failed to read/parse service account at', p, readErr.message || readErr);
    }
  }
}
if (!initialized) {
  console.warn('No service account key found. Firebase Admin will not be initialized. Checked:', candidateFiles);
}

export async function verifyFirebaseToken(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'No token provided' });
  try {
    const decoded = await admin.auth().verifyIdToken(token);
    req.firebaseUid = decoded.uid;
    next();
  } catch (err) {
    console.error('verifyFirebaseToken error:', err);
    return res.status(401).json({ error: 'Invalid token' });
  }
}

export async function isAdmin(req, res, next) {
  const uid = req.firebaseUid;
  if (!uid) return res.status(401).json({ error: 'No firebase uid' });
  try {
    const user = await User.findOne({ where: { uid } });
    if (!user) return res.status(403).json({ error: 'User not found' });
    if (user.role !== 'admin') return res.status(403).json({ error: 'Admin role required' });
    next();
  } catch (err) {
    console.error('isAdmin error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
}
