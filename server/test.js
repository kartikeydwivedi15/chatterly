import test from 'node:test';
import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { io } from 'socket.io-client';

const url = 'http://localhost:5055';
const post = (path, body) => fetch(url + path, { method: 'POST',
  headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('auth and message delivery', { timeout: 20000 }, async t => {
  const server = spawn('node', ['server.js'], { env: { ...process.env, PORT: '5055', JWT_SECRET: 'test',
    MONGO_URI: process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/chat_test' } });
  t.after(() => server.kill());
  await once(server.stdout, 'data');

  assert.equal((await fetch(url + '/api/users')).status, 401);
  const res = await post('/api/register', { name: 'u' + Date.now(), password: 'password123' });
  const cookie = res.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly/);
  assert.equal((await post('/api/login', { name: 'nobody', password: 'wrongpass' })).status, 400);

  const socket = io(url, { extraHeaders: { Cookie: cookie.split(';')[0] } });
  t.after(() => socket.close());
  await socket.emitWithAck('open', { room: 'test' });
  const received = new Promise(resolve => socket.once("message", resolve));
  socket.emit('send', { target: { room: 'test' }, text: 'hello' });
  assert.equal((await received).text, 'hello');
});
