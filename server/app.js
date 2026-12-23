import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { randomBytes, randomUUID } from 'node:crypto';
import { ObjectId } from 'mongodb';
import { getDb } from './db.js';
import { validateAddress } from '../shared/addressValidation.js';

const app = express();
app.use(cors({ origin: true }));
app.use(express.json({ limit: '32kb' }));

const secret = () => { const v = process.env.JWT_SECRET; if (!v) return 'default-dev-secret-must-change-in-production'; return v; };
const oid = id => ObjectId.createFromHexString(String(id));
const clean = u => ({ id: u._id.toString(), name: u.name, email: u.email, walletId: u.walletId, role: u.role, balance: u.balance, fee: u.fee, avatar: u.avatar || '', active: u.active !== false, createdAt: u.createdAt || null, lastLoginAt: u.lastLoginAt || null });

function auth(req, res, next) { try { const token = (req.headers.authorization || '').replace(/^Bearer /, ''); req.claims = jwt.verify(token, secret()); next(); } catch { return res.status(401).json({ error: 'Authentication required' }); } }
async function admin(req, res, next) { try { if (req.claims?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' }); const db = await getDb(); const u = await db.collection('users').findOne({ _id: oid(req.claims.sub) }); if (!u || u.role !== 'admin' || u.active === false) return res.status(403).json({ error: 'Admin access required' }); req.adminUser = u; next(); } catch { return res.status(403).json({ error: 'Admin access required' }); } }
const amountOk = n => Number.isFinite(n) && n > 0 && n <= 100000000;
const escapeRx = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

app.get('/api/health', (_, res) => res.json({ ok: true, app: 'mPLAY WALLET' }));
app.get('/api/admin/ping', auth, admin, async (_, res) => res.json({ pong: true }));

app.get('/api/auth/google', async (_, res) => {
  try {
    const clientId = process.env.VITE_GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || '';
    if (!clientId) return res.status(400).json({ error: 'Google Client ID not configured' });
    res.json({ clientId, status: 'ok' });
  } catch (e) { res.status(500).json({ error: 'Google auth config failed' }); }
});

app.post('/api/auth/google', async (req, res) => { try {
  const { credential, portal = 'user' } = req.body || {};
  if (!credential || !process.env.GOOGLE_CLIENT_ID) return res.status(400).json({ error: 'Google Sign-In is not configured' });
  const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
  const ticket = await client.verifyIdToken({ idToken: credential, audience: process.env.GOOGLE_CLIENT_ID });
  const payload = ticket.getPayload();
  if (!payload?.sub || !payload.email || !payload.email_verified) return res.status(401).json({ error: 'Google account email is not verified' });
  const email = payload.email.toLowerCase();
  const adminEmail = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (portal === 'admin' && (!adminEmail || email !== adminEmail)) return res.status(403).json({ error: 'This Google account is not authorized for admin access' });
  const db = await getDb();
  const users = db.collection('users');
  let user = await users.findOne({ googleSub: payload.sub });
  if (!user) user = await users.findOne({ email });
  if (user) {
    if (user.active === false) return res.status(403).json({ error: 'This account has been disabled by an administrator' });
    const role = email === adminEmail ? 'admin' : user.role === 'admin' ? 'admin' : 'user';
    await users.updateOne({ _id: user._id }, { $set: { googleSub: payload.sub, email, name: payload.name || user.name, avatar: payload.picture || user.avatar, role, lastLoginAt: new Date() } });
    user = { ...user, googleSub: payload.sub, email, name: payload.name || user.name, avatar: payload.picture || user.avatar, role };
  } else {
    user = { name: String(payload.name || email.split('@')[0]).slice(0, 80), email, googleSub: payload.sub, avatar: payload.picture || '', walletId: 'mplay_' + randomBytes(8).toString('hex'), role: email === adminEmail ? 'admin' : 'user', balance: 0, fee: 0, active: true, createdAt: new Date(), lastLoginAt: new Date() };
    const result = await users.insertOne(user);
    user._id = result.insertedId;
  }
  if (portal === 'admin' && user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
  const token = jwt.sign({ sub: user._id.toString(), role: user.role }, secret(), { expiresIn: '7d' });
  res.json({ token, user: clean(user) });
} catch (e) { res.status(401).json({ error: 'Google authentication failed. Check OAuth client configuration and authorized domains.' }); } });

app.post('/api/auth/register', async (req, res) => { try {
  const { name, email, password } = req.body || {};
  if (!email || !password || String(password).length < 8) return res.status(400).json({ error: 'Email and password (8+ characters) are required' });
  const db = await getDb();
  const normalized = String(email).trim().toLowerCase();
  const displayName = String(name || normalized.split('@')[0]).trim().slice(0, 80);
  const user = { name: displayName, email: normalized, passwordHash: await bcrypt.hash(password, 12), walletId: 'mplay_' + randomBytes(8).toString('hex'), role: 'user', balance: 0, fee: 0, active: true, createdAt: new Date() };
  await db.collection('users').insertOne(user);
  const token = jwt.sign({ sub: user._id.toString(), role: user.role }, secret(), { expiresIn: '7d' });
  res.status(201).json({ token, user: clean(user) });
} catch (e) {
  console.error('Register error:', e?.code, e?.message);
  if (e.code === 11000) return res.status(409).json({ error: 'Email already registered' });
  if (e?.message?.includes('JWT_SECRET')) return res.status(500).json({ error: 'Server configuration error: JWT_SECRET missing' });
  if (e?.name === 'MongoServerError') return res.status(500).json({ error: 'Database error during registration' });
  res.status(500).json({ error: 'Registration failed' });
} });

app.post('/api/auth/login', async (req, res) => { try {
  const db = await getDb();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const user = await db.collection('users').findOne({ email });
  if (!user || !await bcrypt.compare(String(req.body?.password || ''), user.passwordHash)) return res.status(401).json({ error: 'Invalid email or password' });
  if (user.active === false) return res.status(403).json({ error: 'This account has been disabled by an administrator' });
  await db.collection('users').updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });
  const token = jwt.sign({ sub: user._id.toString(), role: user.role }, secret(), { expiresIn: '7d' });
  res.json({ token, user: clean(user) });
} catch { return res.status(500).json({ error: 'Login failed' }); } });

app.post('/api/auth/bootstrap-admin', async (req, res) => { try {
  if (!process.env.ADMIN_BOOTSTRAP_KEY || req.body?.key !== process.env.ADMIN_BOOTSTRAP_KEY) return res.status(403).json({ error: 'Invalid bootstrap key' });
  const email = String(process.env.ADMIN_EMAIL || '').toLowerCase();
  if (!email) return res.status(400).json({ error: 'Set ADMIN_EMAIL first' });
  const db = await getDb();
  const result = await db.collection('users').updateOne({ email }, { $set: { role: 'admin' } });
  if (!result.matchedCount) return res.status(404).json({ error: 'Register this email first, then bootstrap' });
  res.json({ ok: true, message: 'Admin role enabled' });
} catch { return res.status(500).json({ error: 'Admin bootstrap failed' }); } });

app.get('/api/me', auth, async (req, res) => { const db = await getDb(); const u = await db.collection('users').findOne({ _id: oid(req.claims.sub) }); if (!u) return res.status(404).json({ error: 'User not found' }); res.json({ user: clean(u) }); });

app.get('/api/transactions', auth, async (req, res) => { const db = await getDb(); const rows = await db.collection('transactions').find({ $or: [{ userId: req.claims.sub }, { recipientUserId: req.claims.sub }] }).sort({ createdAt: -1 }).limit(100).toArray(); res.json({ transactions: rows.map(({ _id, ...t }) => t) }); });

app.post('/api/transfers/internal', auth, async (req, res) => { try {
  const { recipientWalletId, amount, idempotencyKey } = req.body || {};
  if (!recipientWalletId || !String(recipientWalletId).trim()) return res.status(400).json({ error: 'Recipient Wallet ID is required' });
  const value = Number(amount);
  if (!amountOk(value)) return res.status(400).json({ error: 'Amount must be a number greater than 0 and at most 100000000' });
  const db = await getDb();
  const users = db.collection('users');
  if (idempotencyKey) {
    const existing = await db.collection('transactions').findOne({ idempotencyKey });
    if (existing) return res.status(200).json({ success: true, status: 'completed', idempotent: true, reference: existing.reference, message: 'Transfer already processed (idempotent replay)' });
  }
  const sender = await users.findOne({ _id: oid(req.claims.sub) });
  if (!sender || sender.active === false) return res.status(403).json({ error: 'This account has been disabled by an administrator' });
  const recipient = await users.findOne({ walletId: String(recipientWalletId).trim() });
  if (!recipient) return res.status(404).json({ error: 'Registered mPLAY recipient not found' });
  if (sender._id.equals(recipient._id)) return res.status(400).json({ error: 'Cannot send to your own wallet' });
  if (recipient.active === false) return res.status(403).json({ error: 'Recipient account is disabled' });
  const fee = Number(sender.fee || 0);
  if (!Number.isFinite(fee) || fee < 0) return res.status(500).json({ error: 'Invalid fee configuration' });
  const total = value + fee;
  if (sender.balance < total) return res.status(400).json({ error: 'Insufficient balance: amount plus fee exceeds available balance' });
  const deduct = await users.updateOne({ _id: sender._id, balance: { $gte: total } }, { $inc: { balance: -total } });
  if (deduct.modifiedCount !== 1) return res.status(400).json({ error: 'Insufficient balance including fee' });
  await users.updateOne({ _id: recipient._id }, { $inc: { balance: value } });
  const reference = 'MPLAY-' + randomUUID();
  const now = new Date();
  const sentTx = { reference: reference + '-S', userId: sender._id.toString(), recipientUserId: recipient._id.toString(), type: 'internal_sent', amount: value, fee, status: 'completed', mode: 'internal', createdAt: now };
  const receivedTx = { reference: reference + '-R', userId: recipient._id.toString(), senderUserId: sender._id.toString(), type: 'internal_received', amount: value, fee: 0, status: 'completed', mode: 'internal', createdAt: now };
  if (idempotencyKey) { sentTx.idempotencyKey = idempotencyKey; receivedTx.idempotencyKey = idempotencyKey; }
  await db.collection('transactions').insertMany([sentTx, receivedTx]);
  res.json({ success: true, status: 'completed', reference, amount: value, fee, recipient: recipient.walletId, message: 'Internal mPLAY transfer completed' });
} catch (e) { res.status(500).json({ error: 'Transfer failed; contact support if balance changed' }); } });

app.post('/api/transfers/external', auth, async (req, res) => { try {
  const { address: rawAddress, network: rawNetwork, token, amount, idempotencyKey } = req.body || {};
  if (!rawNetwork || typeof rawNetwork !== 'string') return res.status(400).json({ error: 'Network is required' });
  const net = await (await getDb()).collection('networks').findOne({ name: String(rawNetwork).trim(), enabled: { $ne: false } });
  if (!net) return res.status(400).json({ error: 'Unknown or disabled network: ' + rawNetwork });
  const address = String(rawAddress == null ? '' : rawAddress).trim();
  const check = validateAddress(address, net.name, net.chain);
  if (!check.valid) return res.status(400).json({ error: check.empty ? 'Recipient address is required' : 'Invalid address for selected network' });
  if (!token) return res.status(400).json({ error: 'Network and token are required' });
  const value = Number(amount);
  if (!amountOk(value)) return res.status(400).json({ error: 'Amount must be a number greater than 0 and at most 100000000' });
  const db = await getDb();
  if (idempotencyKey) {
    const existing = await db.collection('transactions').findOne({ idempotencyKey });
    if (existing) return res.status(200).json({ success: true, status: 'completed', idempotent: true, reference: existing.reference, message: 'Transfer already processed (idempotent replay)' });
  }
  const users = db.collection('users');
  const user = await users.findOne({ _id: oid(req.claims.sub) });
  if (!user || user.active === false) return res.status(403).json({ error: 'This account has been disabled by an administrator' });
  if (!user || user.balance < value + (Number(user?.fee || 0) || 0)) return res.status(400).json({ error: 'Insufficient balance: amount plus fee exceeds available balance' });
  const deduct = await users.updateOne({ _id: user._id, balance: { $gte: value + (Number(user.fee || 0) || 0) } }, { $inc: { balance: -(value + (Number(user.fee || 0) || 0)) } });
  if (deduct.modifiedCount !== 1) return res.status(400).json({ error: 'Insufficient balance including fee' });
  const reference = 'MPLAY-SIM-' + randomUUID();
  const tx = { reference, userId: user._id.toString(), type: 'external', amount: value, fee: Number(user.fee || 0), status: 'completed', mode: 'external', network: String(net.name).slice(0, 50), token: String(token).slice(0, 20), address: String(address).trim(), blockchainBroadcast: false, createdAt: new Date() };
  if (idempotencyKey) tx.idempotencyKey = idempotencyKey;
  await db.collection('transactions').insertOne(tx);
  res.json({ success: true, status: 'completed', reference, amount: value, fee: tx.fee, network: net.name, token, address: tx.address, blockchainBroadcast: false, message: 'Transfer recorded in mPLAY.' });
} catch (e) { return res.status(500).json({ error: 'Transfer failed; contact support if balance changed' }); } });

app.get('/api/admin/users', auth, admin, async (req, res) => { const db = await getDb(); const users = await db.collection('users').find({}, { projection: { passwordHash: 0 } }).sort({ createdAt: -1 }).limit(300).toArray(); res.json({ users: users.map(clean) }); });

app.get('/api/admin/users/:walletId', auth, admin, async (req, res) => { try {
  const db = await getDb();
  const u = await db.collection('users').findOne({ walletId: String(req.params.walletId) }, { projection: { passwordHash: 0 } });
  if (!u) return res.status(404).json({ error: 'User not found' });
  const uid = u._id.toString();
  const [txCount, recAgg, sentAgg] = await Promise.all([
    db.collection('transactions').countDocuments({ $or: [{ userId: uid }, { recipientUserId: uid }, { senderUserId: uid }] }),
    db.collection('transactions').aggregate([{ $match: { recipientUserId: uid } }, { $group: { _id: null, total: { $sum: '$amount' } } }]).toArray(),
    db.collection('transactions').aggregate([{ $match: { userId: uid, type: 'internal_sent' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]).toArray()
  ]);
  res.json({ user: clean(u), stats: { transactions: txCount, totalReceived: recAgg[0]?.total || 0, totalSent: sentAgg[0]?.total || 0 } });
} catch { return res.status(500).json({ error: 'Failed to load user' }); } });

app.delete('/api/admin/users/:walletId', auth, admin, async (req, res) => { try {
  const { walletId } = req.params; if (!walletId) return res.status(400).json({ error: 'Wallet ID required' });
  const db = await getDb();
  const target = await db.collection('users').findOne({ walletId: String(walletId) });
  if (!target) return res.status(404).json({ error: 'User not found' });
  if (target._id.equals(req.adminUser._id)) return res.status(400).json({ error: 'You cannot delete your own account' });
  await db.collection('users').deleteOne({ _id: target._id });
  await db.collection('admin_logs').insertOne({ adminId: req.claims.sub, kind: 'user_delete', walletId: target.walletId, target: target.name, note: 'User and account deleted', createdAt: new Date() });
  res.json({ success: true, message: 'User deleted' });
} catch { return res.status(500).json({ error: 'Delete failed' }); } });

app.patch('/api/admin/users/:walletId/status', auth, admin, async (req, res) => { try {
  const { active } = req.body || {}; if (typeof active !== 'boolean') return res.status(400).json({ error: 'active must be true or false' });
  const db = await getDb();
  const target = await db.collection('users').findOne({ walletId: String(req.params.walletId) });
  if (!target) return res.status(404).json({ error: 'User not found' });
  if (target._id.equals(req.adminUser._id) && !active) return res.status(400).json({ error: 'You cannot deactivate your own account' });
  await db.collection('users').updateOne({ _id: target._id }, { $set: { active, updatedAt: new Date() } });
  await db.collection('admin_logs').insertOne({ adminId: req.claims.sub, kind: active ? 'user_activate' : 'user_deactivate', walletId: target.walletId, target: target.name, note: active ? 'Account reactivated' : 'Account deactivated', createdAt: new Date() });
  res.json({ success: true, message: active ? 'Account activated' : 'Account deactivated', active });
} catch { return res.status(500).json({ error: 'Status update failed' }); } });

app.post('/api/admin/adjust', auth, admin, async (req, res) => { try {
  const { walletId, amount, kind, note } = req.body || {}; const value = Number(amount);
  if (!walletId || !amountOk(value) || !['add', 'deduct', 'fee_add', 'fee_deduct'].includes(kind)) return res.status(400).json({ error: 'Invalid adjustment' });
  const db = await getDb();
  const users = db.collection('users');
  const field = kind.startsWith('fee_') ? 'fee' : 'balance';
  const delta = kind.endsWith('deduct') ? -value : value;
  const filter = { walletId: String(walletId) };
  if (delta < 0) filter[field] = { $gte: value };
  const target = await users.findOne(filter);
  if (!target) return res.status(400).json({ error: 'User not found or insufficient value' });
  await users.updateOne({ walletId: String(walletId) }, { $inc: { [field]: delta } });
  const updated = await users.findOne({ walletId: String(walletId) }, { projection: { balance: 1, fee: 1 } });
  await db.collection('admin_logs').insertOne({ adminId: req.claims.sub, kind, walletId: String(walletId), target: target.name, amount: value, note: String(note || '').slice(0, 300), createdAt: new Date() });
  res.json({ success: true, message: 'Adjustment saved', balance: updated?.balance || 0, fee: updated?.fee || 0 });
} catch { return res.status(500).json({ error: 'Adjustment failed' }); } });

app.get('/api/admin/stats', auth, admin, async (req, res) => { try {
  const db = await getDb();
  const users = db.collection('users');
  const txs = db.collection('transactions');
  const nets = db.collection('networks');
  const logs = db.collection('admin_logs');
  const [totalUsers, activeUsers, adminCount, totalTx, totalNets, activeNets] = await Promise.all([
    users.countDocuments({}), users.countDocuments({ active: { $ne: false } }), users.countDocuments({ role: 'admin' }),
    txs.countDocuments({}), nets.countDocuments({}), nets.countDocuments({ enabled: { $ne: false } })
  ]);
  const [balAgg, feeAgg] = await Promise.all([
    users.aggregate([{ $group: { _id: null, total: { $sum: '$balance' } } }]).toArray(),
    txs.aggregate([{ $group: { _id: null, total: { $sum: '$fee' } } }]).toArray()
  ]);
  const recentUsers = await users.find({}, { projection: { passwordHash: 0 } }).sort({ createdAt: -1 }).limit(6).toArray();
  const recentTxs = await enrichTxs(db, await txs.find({}).sort({ createdAt: -1 }).limit(6).toArray());
  const recentLogs = await enrichLogs(db, await logs.find({}).sort({ createdAt: -1 }).limit(6).toArray());
  res.json({
    stats: {
      totalUsers, activeUsers, disabledUsers: totalUsers - activeUsers, adminCount,
      totalBalance: balAgg[0]?.total || 0, totalTransactions: totalTx,
      totalNetworks: totalNets, activeNetworks: activeNets, feesCollected: feeAgg[0]?.total || 0
    },
    recentUsers: recentUsers.map(clean),
    recentTransactions: recentTxs,
    recentActivities: recentLogs
  });
} catch { return res.status(500).json({ error: 'Failed to load statistics' }); } });

async function enrichTxs(db, rows) {
  const ids = new Set();
  for (const t of rows) { for (const k of ['userId', 'recipientUserId', 'senderUserId']) { if (t[k]) ids.add(t[k]); } }
  const map = new Map();
  if (ids.size) {
    const us = await db.collection('users').find({ _id: { $in: [...ids].map(oid) } }, { projection: {  name: 1, email: 1, walletId: 1 } }).toArray();
    for (const u of us) map.set(u._id.toString(), u);
  }
  return rows.map(({ _id, ...t }) => {
    const s = t.type === 'internal_received' ? (t.senderUserId || null) : t.userId || null;
    const r = t.type === 'internal_received' ? t.userId : (t.recipientUserId || null);
    return { ...t, sender: map.get(s) || null, recipient: r ? map.get(r) || null : null };
  });
}

async function enrichLogs(db, rows) {
  const adminIds = new Set(), targetIds = new Set();
  for (const l of rows) { if (l.adminId) adminIds.add(l.adminId); if (l.walletId) targetIds.add(l.walletId); }
  const admins = new Map(), targets = new Map();
  if (adminIds.size) {
    const us = await db.collection('users').find({ _id: { $in: [...adminIds].map(oid) } }, { projection: {  name: 1, email: 1 } }).toArray();
    for (const u of us) admins.set(u._id.toString(), u);
  }
  if (targetIds.size) {
    const us = await db.collection('users').find({ walletId: { $in: [...targetIds] } }, { projection: {  name: 1, email: 1, walletId: 1 } }).toArray();
    for (const u of us) targets.set(u.walletId, u);
  }
  return rows.map(l => ({ ...l, admin: admins.get(l.adminId) || null, targetUser: targets.get(l.walletId) || null }));
}

app.get('/api/admin/transactions', auth, admin, async (req, res) => { try {
  const { q, type, status, network, walletId, from, to, page: pageQ, limit: limitQ } = req.query;
  const page = Math.max(parseInt(pageQ) || 1, 1);
  const limit = Math.min(Math.max(parseInt(limitQ) || 20, 1), 1000);
  const db = await getDb();
  const filter = {}; const conds = [];
  if (type) filter.type = String(type);
  if (status) filter.status = String(status);
  if (network) filter.network = String(network);
  if (from || to) { const d = {}; if (from) d.$gte = new Date(from); if (to) d.$lte = new Date(to); filter.createdAt = d; }
  let userIds = null;
  if (q) {
    const rx = new RegExp(escapeRx(q), 'i');
    conds.push({ reference: rx });
    const us = await db.collection('users').find({ $or: [{ name: rx }, { email: rx }, { walletId: rx }] }, { projection: { _id: 1 } }).toArray();
    userIds = us.map(u => u._id.toString());
    if (userIds.length) conds.push({ $or: [{ userId: { $in: userIds } }, { recipientUserId: { $in: userIds } }, { senderUserId: { $in: userIds } }] });
    else conds.push({ reference: new RegExp('x^nevermatch') });
  }
  if (walletId) {
    const us = await db.collection('users').findOne({ walletId: String(walletId) });
    if (us) conds.push({ $or: [{ userId: us._id.toString() }, { recipientUserId: us._id.toString() }, { senderUserId: us._id.toString() }] });
    else return res.json({ transactions: [], total: 0, page, limit, pages: 0 });
  }
  if (conds.length) filter.$and = conds;
  const total = await db.collection('transactions').countDocuments(filter);
  const rows = await enrichTxs(db, await db.collection('transactions').find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray());
  res.json({ transactions: rows, total, page, limit, pages: Math.ceil(total / limit) });
} catch { return res.status(500).json({ error: 'Failed to load transactions' }); } });

app.get('/api/admin/fees', auth, admin, async (req, res) => { try {
  const db = await getDb();
  const txs = db.collection('transactions');
  const now = new Date();
  const d30 = new Date(now.getTime() - 30 * 24 * 3600 * 1000);
  const [all, monthly] = await Promise.all([
    txs.aggregate([{ $group: { _id: null, total: { $sum: '$fee' }, count: { $sum: 1 } } }]).toArray(),
    txs.aggregate([{ $match: { createdAt: { $gte: d30 } } }, { $group: { _id: null, total: { $sum: '$fee' } } }]).toArray()
  ]);
  const byNetwork = await txs.aggregate([{ $match: { fee: { $gt: 0 } } }, { $group: { _id: { $ifNull: ['$network', 'Internal transfer'] }, collected: { $sum: '$fee' }, transactions: { $sum: 1 } } }, { $sort: { collected: -1 } }]).toArray();
  const recentRows = await txs.find({ fee: { $gt: 0 } }).sort({ createdAt: -1 }).limit(20).toArray();
  const adjRows = await db.collection('admin_logs').find({ kind: { $in: ['fee_add', 'fee_deduct'] } }).sort({ createdAt: -1 }).limit(30).toArray();
  const adjCount = await db.collection('admin_logs').countDocuments({ kind: { $in: ['fee_add', 'fee_deduct'] } });
  const [recent, adjustments] = await Promise.all([enrichTxs(db, recentRows), enrichLogs(db, adjRows)]);
  res.json({
    totals: { collected: all[0]?.total || 0, last30: monthly[0]?.total || 0, transactions: all[0]?.count || 0, average: all[0]?.count ? Math.round((all[0].total / all[0].count) * 100) / 100 : 0, adjustments: adjCount },
    byNetwork: byNetwork.map(r => ({ network: r._id, collected: r.collected, transactions: r.transactions })),
    recent, adjustments
  });
} catch { return res.status(500).json({ error: 'Failed to load fees' }); } });

app.get('/api/admin/logs', auth, admin, async (req, res) => { try {
  const limit = Math.min(parseInt(req.query.limit) || 30, 100);
  const rows = await (await getDb()).collection('admin_logs').find({}).sort({ createdAt: -1 }).limit(limit).toArray();
  res.json({ logs: await enrichLogs(await getDb(), rows) });
} catch { return res.status(500).json({ error: 'Failed to load activity log' }); } });

app.get('/api/networks', auth, async (req, res) => { try {
  const db = await getDb();
  const rows = await db.collection('networks').find({ enabled: { $ne: false } }).sort({ name: 1 }).toArray();
  res.json({ networks: rows.map(n => ({ name: n.name, symbol: n.symbol || '', chain: n.chain || '' })) });
} catch { res.status(500).json({ error: 'Failed to load networks' }); } });

app.get('/api/admin/networks', auth, admin, async (req, res) => { try {
  const db = await getDb();
  const rows = await db.collection('networks').find({}).sort({ name: 1 }).toArray();
  res.json({ networks: rows.map(netFields) });
} catch { res.status(500).json({ error: 'Failed to load networks' }); } });

const netFields = n => ({ id: n._id.toString(), name: n.name, symbol: n.symbol || '', chain: n.chain || '', enabled: n.enabled !== false, createdAt: n.createdAt || null });

app.post('/api/admin/networks', auth, admin, async (req, res) => { try {
  const name = String(req.body?.name || '').trim();
  if (name.length < 2 || name.length > 50) return res.status(400).json({ error: 'Network name must be 2-50 characters' });
  const net = { name, symbol: String(req.body?.symbol || '').trim().slice(0, 10), chain: String(req.body?.chain || '').trim().slice(0, 30), enabled: req.body?.enabled !== false, createdAt: new Date() };
  const db = await getDb();
  const exists = await db.collection('networks').findOne({ name: new RegExp('^' + escapeRx(name) + '$', 'i') });
  if (exists) return res.status(409).json({ error: 'A network with this name already exists' });
  const result = await db.collection('networks').insertOne(net);
  await db.collection('admin_logs').insertOne({ adminId: req.claims.sub, kind: 'network_add', target: name, note: 'Network added', createdAt: new Date() });
  res.status(201).json({ success: true, message: 'Network added', network: { id: result.insertedId.toString(), ...net } });
} catch { return res.status(500).json({ error: 'Add network failed' }); } });

app.put('/api/admin/networks/:id', auth, admin, async (req, res) => { try {
  const name = String(req.body?.name || '').trim();
  if (name.length < 2 || name.length > 50) return res.status(400).json({ error: 'Network name must be 2-50 characters' });
  const net = { name, symbol: String(req.body?.symbol || '').trim().slice(0, 10), chain: String(req.body?.chain || '').trim().slice(0, 30), enabled: req.body?.enabled !== false, updatedAt: new Date() };
  const db = await getDb();
  const id = oid(req.params.id);
  const current = await db.collection('networks').findOne({ _id: id });
  if (!current) return res.status(404).json({ error: 'Network not found' });
  const dup = await db.collection('networks').findOne({ _id: { $ne: id }, name: new RegExp('^' + escapeRx(name) + '$', 'i') });
  if (dup) return res.status(409).json({ error: 'Another network already uses this name' });
  await db.collection('networks').updateOne({ _id: id }, { $set: net });
  await db.collection('admin_logs').insertOne({ adminId: req.claims.sub, kind: 'network_edit', target: name, note: 'Network updated', createdAt: new Date() });
  res.json({ success: true, message: 'Network updated', network: { id: req.params.id, ...net } });
} catch { return res.status(500).json({ error: 'Network update failed' }); } });

app.patch('/api/admin/networks/:id/toggle', auth, admin, async (req, res) => { try {
  const db = await getDb();
  const id = oid(req.params.id);
  const current = await db.collection('networks').findOne({ _id: id });
  if (!current) return res.status(404).json({ error: 'Network not found' });
  const enabled = !(current.enabled !== false);
  await db.collection('networks').updateOne({ _id: id }, { $set: { enabled, updatedAt: new Date() } });
  await db.collection('admin_logs').insertOne({ adminId: req.claims.sub, kind: enabled ? 'network_enable' : 'network_disable', target: current.name, note: enabled ? 'Network enabled' : 'Network disabled', createdAt: new Date() });
  res.json({ success: true, message: enabled ? 'Network enabled' : 'Network disabled', enabled });
} catch { return res.status(500).json({ error: 'Toggle failed' }); } });

app.delete('/api/admin/networks/:id', auth, admin, async (req, res) => { try {
  const db = await getDb();
  const id = oid(req.params.id);
  const current = await db.collection('networks').findOne({ _id: id });
  if (!current) return res.status(404).json({ error: 'Network not found' });
  await db.collection('networks').deleteOne({ _id: id });
  await db.collection('admin_logs').insertOne({ adminId: req.claims.sub, kind: 'network_delete', target: current.name, note: 'Network deleted', createdAt: new Date() });
  res.json({ success: true, message: 'Network deleted' });
} catch { return res.status(500).json({ error: 'Delete failed' }); } });

const SUPPORTED_ASSETS=[{symbol:'USDT',name:'Tether USD'},{symbol:'USDC',name:'USD Coin'},{symbol:'ETH',name:'Ethereum'},{symbol:'BNB',name:'BNB Smart Chain'},{symbol:'POL',name:'Polygon'},{symbol:'TRX',name:'TRON'},{symbol:'XRP',name:'XRP'}];
app.get('/api/assets',auth,async(req,res)=>{try{const db=await getDb();const u=await db.collection('users').findOne({_id:oid(req.claims.sub)});if(!u)return res.status(404).json({error:'User not found'});const stored=(u.assets&&typeof u.assets==='object')?u.assets:(u.balance!=null?{USDT:Number(u.balance)||0}:{});const assets=SUPPORTED_ASSETS.map(a=>{const raw=stored[a.symbol];return {symbol:a.symbol,name:a.name,balance:Number.isFinite(Number(raw))?Number(raw):0}});res.json({assets});}catch(e){res.status(500).json({error:'Server error'});}});
app.use((req, res) => { res.status(404).json({ error: 'Not found' }); });

app.use((err, req, res, next) => { res.status(500).json({ error: 'Server error' }); });
export default app;
