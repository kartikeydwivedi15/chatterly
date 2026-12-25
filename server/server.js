import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const { MONGO_URI, JWT_SECRET, PORT = 5000 } = process.env;
if (!MONGO_URI || !JWT_SECRET) throw new Error('Set MONGO_URI and JWT_SECRET');
const User = mongoose.model('User', new mongoose.Schema({
  name: { type: String, unique: true, required: true }, password: String }));
const messageSchema = new mongoose.Schema({
  key: { type: String, index: true },
  sender: String,
  name: String,
  text: String,
  to: [String],
  deliveredTo: [String],
  readBy: [String],

  hiddenFor: [String],
  deletedForEveryone: { type: Boolean, default: false },

  file: {
    id: String,
    name: String,
    type: { type: String }
  }
}, { timestamps: true });

messageSchema.index({ key: 1, _id: -1 });
const Message = mongoose.model('Message', messageSchema);
const Group = mongoose.model('Group', new mongoose.Schema({ name: String, members: { type: [String], index: true } }));
const File = mongoose.model('File', new mongoose.Schema({ key: String, type: { type: String }, data: Buffer }));

const app = express();
const server = createServer(app);
const io = new Server(server);
const json = express.json();

// recipients of a private or group conversation (rooms are public)
async function members(key) {
  if (key.startsWith('dm:')) return key.slice(3).split('_');
  if (key.startsWith('group:')) return (await Group.findById(key.slice(6)))?.members ?? [];
  return null;
}
async function keyFor(me, target) {
  if (target?.to) {
    if (!mongoose.isValidObjectId(target.to) || !await User.exists({ _id: target.to })) throw new Error('User not found');
    return 'dm:' + [me, String(target.to)].sort().join('_');
  }
  if (target?.group) {
    if (!mongoose.isValidObjectId(target.group) || !await Group.exists({ _id: target.group, members: me })) throw new Error('Group not found');
    return 'group:' + target.group;
  }
  const room = String(target?.room ?? '').trim().slice(0, 30);
  if (!room) throw new Error('Room name needed');
  return 'room:' + room;
}
const wrap = fn => (req, res) => fn(req, res).catch(e =>
  res.status(400).json({ message: e.code === 11000 ? 'That name is taken' : e.message }));
const readToken = cookie => /(?:^|; )token=([^;]+)/.exec(cookie ?? '')?.[1];
const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production' };
const auth = (req, res, next) => {
  try { req.user = jwt.verify(readToken(req.headers.cookie), JWT_SECRET); next(); }
  catch { res.status(401).json({ message: 'Please log in again' }); }
};
const session = (res, u) => {
  const me = { id: String(u._id), name: u.name };
  res.cookie('token', jwt.sign(me, JWT_SECRET, { expiresIn: '1d' }), { ...cookieOptions, maxAge: 86400000 });
  return me;
};
const tries = new Map();
setInterval(() => tries.clear(), 15 * 60000).unref();
const limit = (req, res, next) => {
  const n = (tries.get(req.ip) ?? 0) + 1;
  tries.set(req.ip, n);
  n > 20 ? res.status(429).json({ message: 'Too many attempts, try later' }) : next();
};
app.set('trust proxy', 1);
app.post('/api/logout', (req, res) => res.clearCookie('token', cookieOptions).json({ ok: true }));
app.get('/api/groups', auth, wrap(async (req, res) => res.json(await Group.find({ members: req.user.id }).lean())));
app.post('/api/groups', auth, json, wrap(async (req, res) => {
  const name = String(req.body.name ?? '').trim().slice(0, 30);
  const ids = [].concat(req.body.members ?? []).map(String).filter(id => mongoose.isValidObjectId(id));
  const found = await User.find({ _id: { $in: [...ids, req.user.id] } }, '_id').limit(50);
  if (!name || found.length < 2) throw new Error('Enter a name and pick at least one person');
  const group = await Group.create({ name, members: found.map(u => String(u._id)) });
  io.to(group.members.map(id => 'user:' + id)).emit('groups');
  res.json(group);
}));

app.post('/api/register', limit, json, wrap(async (req, res) => {
  const name = String(req.body.name ?? '').trim().slice(0, 20), password = String(req.body.password ?? '');
  if (!name || password.length < 8) throw new Error('Enter a name and a password of 8+ characters');
  res.json(session(res, await User.create({ name, password: await bcrypt.hash(password, 10) })));
}));
app.post('/api/login', limit, json, wrap(async (req, res) => {
  const user = await User.findOne({ name: String(req.body.name ?? '').trim() });
  if (!user || !await bcrypt.compare(String(req.body.password ?? ''), user.password)) throw new Error('Wrong name or password');
  res.json(session(res, user));
}));
app.get('/api/users', auth, wrap(async (req, res) => res.json(await User.find({}, 'name').sort('name'))));

async function post(user, key, extra) {
  console.log("POST FUNCTION STARTED");

  try {
    const ids = await members(key);
    console.log("MEMBERS:", ids);

    const to = ids?.filter(id => id !== user.id) ?? [];

    console.log("SAVING MESSAGE TO MONGODB...");

    const msg = await Message.create({
      key,
      to,
      sender: user.id,
      name: user.name,
      ...extra
    });

    console.log("MESSAGE SAVED:", msg._id);

    io.to(ids ? ids.map(id => 'user:' + id) : key).emit('message', msg);

    console.log("MESSAGE EMITTED");

  } catch (error) {
    console.error("POST MESSAGE ERROR:", error);
    throw error;
  }
}
app.post('/api/files', auth, express.raw({ type: () => true, limit: '2mb' }), wrap(async (req, res) => {
  const key = await keyFor(req.user.id, req.query);
  if (!Buffer.isBuffer(req.body) || !req.body.length) throw new Error('Empty file');
  const type = req.get('content-type') || 'application/octet-stream';
  const file = await File.create({ key, type, data: req.body });
  await post(req.user, key, { file: { id: String(file._id), type, name: String(req.query.name || 'file').slice(0, 100) } });
  res.json({ ok: true });
}));
app.get('/api/files/:id', auth, wrap(async (req, res) => {
  const file = await File.findById(req.params.id);
  const ids = file && await members(file.key);
  if (!file || (ids && !ids.includes(req.user.id))) throw new Error('File not found');
  const image = /^image\/(png|jpeg|gif|webp)$/.test(file.type);
  res.set({ 'Content-Type': image ? file.type : 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
  res.send(file.data);
}));
app.use(express.static(fileURLToPath(new URL('../client/dist', import.meta.url))));
app.use((err, req, res, next) => res.status(err.status || 500).json({
  message: err.status === 413 ? 'File must be under 2 MB' : 'Something went wrong' }));

async function page(key, before, userId) {
  const found = await Message.find({
    key,
    hiddenFor: { $ne: userId },
    ...(before && { _id: { $lt: before } })
  })
    .sort({ _id: -1 })
    .limit(31)
    .lean();

  return {
    more: found.length > 30,
    history: found.slice(0, 30).reverse().map(m => ({
      to: [],
      deliveredTo: [],
      readBy: [],
      ...m
    }))
  };
}

io.use((socket, next) => {
  try { socket.data.user = jwt.verify(readToken(socket.handshake.headers.cookie), JWT_SECRET); next(); }
  catch { next(new Error('unauthorized')); }
});
const presence = async () => io.emit('online', (await io.fetchSockets()).map(s => s.data.user.id));

async function receipt(userId, filter, read) {
  const found = await Message.find({
  ...filter,
  to: userId,
  hiddenFor: { $ne: userId },
  deletedForEveryone: { $ne: true },
  [read ? 'readBy' : 'deliveredTo']: { $ne: userId }
}, 'sender').limit(500).lean();
  if (!found.length) return;
  await Message.updateMany({ _id: { $in: found.map(m => m._id) } },
    { $addToSet: { deliveredTo: userId, ...(read && { readBy: userId }) } });
  for (const m of found) io.to('user:' + m.sender).emit('receipt', { id: m._id, user: userId, read });
}

io.on('connection', socket => {
  const { user } = socket.data;
  socket.join('user:' + user.id);
  presence();
  receipt(user.id, {}, false).catch(console.error);
  const on = (event, fn) => socket.on(event, async (data, ack) => {
    try { await fn(data, ack); } catch (e) { if (typeof ack === 'function') ack({ error: e.message }); }
  });
  on('open', async (target, ack) => {
    const key = await keyFor(user.id, target);
    for (const r of socket.rooms) if (r.startsWith('room:')) socket.leave(r);
    if (key.startsWith('room:')) socket.join(key);
    ack({ key, ...await page(key, null, user.id) });
  });
  on('older', async ({ target, before }, ack) => {
    if (!mongoose.isValidObjectId(before)) return;
    ack(await page(await keyFor(user.id, target), before, user.id));
  });
  on('receipt', async ({ ids, read }) => {
    const valid = [].concat(ids).filter(id => mongoose.isValidObjectId(id)).slice(0, 100);
    await receipt(user.id, { _id: { $in: valid } }, !!read);
  });
  on('deleteMessage', async ({ messageId, type }, ack) => {

  // Validate message ID
  if (!mongoose.isValidObjectId(messageId)) {
    throw new Error('Invalid message ID');
  }

  // Validate deletion type
  if (!['me', 'everyone'].includes(type)) {
    throw new Error('Invalid deletion type');
  }

  // Find the message
  const message = await Message.findById(messageId);

  if (!message) {
    throw new Error('Message not found');
  }

  // Check whether the user belongs to this conversation
  const ids = await members(message.key);

  if (ids && !ids.includes(user.id)) {
    throw new Error('Not authorized');
  }

  if (!ids && !message.key.startsWith('room:')) {
    throw new Error('Invalid conversation');
  }

  if (type === 'me') {

    // Hide the message only for the current user
    await Message.updateOne(
      { _id: messageId },
      { $addToSet: { hiddenFor: user.id } }
    );

    socket.emit('messageDeleted', {
      messageId,
      type: 'me'
    });

    if (typeof ack === 'function') ack({ ok: true });

  } else {

    // Only the original sender can delete for everyone
    if (message.sender !== user.id) {
      throw new Error('You can only delete your own messages for everyone');
    }

    // Mark message as deleted
    message.deletedForEveryone = true;
    message.text = '';
    message.file = undefined;

    await message.save();

    // Notify everyone in the conversation
    io.to(ids ? ids.map(id => 'user:' + id) : message.key).emit(
      'messageDeleted',
      {
        messageId,
        type: 'everyone'
      }
    );

    if (typeof ack === 'function') ack({ ok: true });
  }
});
    on('send', async data => {
    console.log('SEND EVENT RECEIVED:', data);

    const text = String(data?.text ?? '').trim().slice(0, 500);

    if (text) {
      const key = await keyFor(user.id, data.target);

      console.log('MESSAGE KEY:', key);

      await post(user, key, { text });

      console.log('MESSAGE SAVED SUCCESSFULLY');
    }
  });

}); // ADD THIS: closes io.on('connection')

await mongoose.connect(MONGO_URI);
server.listen(PORT, () => console.log('Server on port ' + PORT));