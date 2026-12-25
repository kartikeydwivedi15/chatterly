import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

async function request(path, options = {}) {
  const res = await fetch('/api' + path, options);
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'Cannot reach the server');
  return res;
}

export default function App() {
  const [me, setMe] = useState(() => JSON.parse(localStorage.getItem('me')));
  const save = user => {
    user ? localStorage.setItem('me', JSON.stringify(user)) : localStorage.removeItem('me');
    setMe(user);
  };
  const logout = () => request('/logout', { method: 'POST' }).catch(() => {}).then(() => save(null));
  return me ? <Chat me={me} logout={logout} /> : <Login onLogin={save} />;
}

function Login({ onLogin }) {
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState('');
  const submit = async e => {
    e.preventDefault();
    const body = JSON.stringify(Object.fromEntries(new FormData(e.target)));
    try {
      const res = await request(isNew ? '/register' : '/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
      onLogin(await res.json());
    } catch (err) { setError(err.message); }
  };
  return (
    <form className="join" onSubmit={submit}>
      <h1>{isNew ? 'Create account' : 'Log in'}</h1>
      <input name="name" placeholder="Name" maxLength="20" required />
      <input name="password" type="password" placeholder="Password" minLength="8" required />
      <button>{isNew ? 'Create account' : 'Log in'}</button>
      <button type="button" className="link" onClick={() => setIsNew(!isNew)}>
        {isNew ? 'I already have an account' : 'I am new here'}</button>
      <p role="alert">{error}</p>
    </form>
  );
}

function Chat({ me, logout }) {
  const [socket] = useState(() => io({ autoConnect: false }));
  const [chat, setChat] = useState({ target: { room: 'general' }, title: '# general' });
  const [messages, setMessages] = useState([]);
  const [users, setUsers] = useState([]);
  const [online, setOnline] = useState([]);
  const [unread, setUnread] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [menu, setMenu] = useState(false);
  const [groups, setGroups] = useState([]);
  const [more, setMore] = useState(false);
  const [visible, setVisible] = useState(!document.hidden);
  const seen = useRef(new Set());
  const key = useRef('');
  const end = useRef(null);

  const loadUsers = () => request('/users').then(r => r.json()).then(setUsers).catch(e => setError(e.message));

  const loadGroups = () => request('/groups').then(r => r.json()).then(setGroups).catch(e => setError(e.message));

  useEffect(() => {
    const onVisible = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisible);
    loadGroups();
    socket.on('groups', loadGroups);
    socket.on('receipt', ({ id, user, read }) => setMessages(list => list.map(m => m._id !== id ? m : {
      ...m, deliveredTo: [...m.deliveredTo, user], readBy: read ? [...m.readBy, user] : m.readBy })));
    socket.on('online', ids => { setOnline(ids); loadUsers(); });
    socket.on('connect_error', e => e.message === 'unauthorized' ? logout() : setError('Reconnecting…'));
    socket.on('message', m => {
      if (m.key === key.current) setMessages(list => [...list, m]);
      else if (m.to.includes(me.id)) setUnread(list => [...list, m.key.startsWith('dm:') ? m.sender : m.key.slice(6)]);
      if (m.to.includes(me.id)) socket.emit('receipt', { ids: [m._id], read: false });
    });
    socket.on('messageDeleted', ({ messageId, type }) => {
  setMessages(prev =>
    type === 'me'
      ? prev.filter(message => message._id !== messageId)
      : prev.map(message =>
          String(message._id) === String(messageId)
            ? {
                ...message,
                text: '',
                file: null,
                deletedForEveryone: true
              }
            : message
        )
  );
});
    socket.connect();
    return () => { document.removeEventListener('visibilitychange', onVisible); socket.off(); socket.disconnect(); };
  }, []);

  useEffect(() => {
    let active = true;
    const open = () => {
      setError('');
      socket.emit('open', chat.target, res => {
        if (!active) return;
        if (res.error) return setError(res.error);
        key.current = res.key;
        setMessages(res.history);
        setMore(res.more);
      });
    };
    key.current = '';
    setMessages([]);
    setMore(false);
    socket.on('connect', open);
    if (socket.connected) open();
    return () => { active = false; socket.off('connect', open); };
  }, [chat]);

useEffect(() => {
  end.current?.scrollIntoView();
}, [messages.at(-1)?._id]);
  useEffect(() => {
    if (!visible || menu) return;
    const ids = messages.filter(m => m.to.includes(me.id) && !m.readBy.includes(me.id) && !seen.current.has(m._id)).map(m => m._id);
    ids.forEach(id => seen.current.add(id));
    if (ids.length) socket.emit('receipt', { ids, read: true });
  }, [messages, visible, menu]);

  const older = () => {
    const from = key.current;
    socket.emit('older', { target: chat.target, before: messages[0]._id }, res => {
      if (res.error || key.current !== from) return;
      setMessages(list => list[0]?._id === res.history.at(-1)?._id ? list : [...res.history, ...list]);
      setMore(res.more);
    });
  };
  const createGroup = async e => {
    e.preventDefault();
    const form = e.target, data = new FormData(form);
    try {
      await request('/groups', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: data.get('name'), members: data.getAll('members') }) });
      form.reset();
    } catch (err) { setError(err.message); }
  };
  const status = m => m.sender !== me.id || !m.to.length ? ''
    : m.to.every(id => m.readBy.includes(id)) ? 'Read'
    : m.to.every(id => m.deliveredTo.includes(id)) ? 'Delivered' : 'Sent';

  const select = (target, title) => {
    setChat({ target, title });
    setUnread(list => list.filter(id => id !== (target.to || target.group)));
    setMenu(false);
  };
  const deleteMessage = (m, type) => {
  const message = type === 'me'
    ? 'Delete this message from your chat?'
    : 'Delete this message for everyone?';

  if (!window.confirm(message)) return;

  setError('');

  socket.emit('deleteMessage', {
    messageId: m._id,
    type
  }, res => {
    if (res?.error) {
      setError(res.error);
    }
  });
};
  const send = e => {
    e.preventDefault();
    if (!text.trim() || !socket.connected) return;
    socket.emit('send', { target: chat.target, text });
    setText('');
  };
  const upload = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return setError('File must be under 2 MB');
    try {
      setError('');
      await request('/files?' + new URLSearchParams({ ...chat.target, name: file.name }), { method: 'POST', headers: { 'Content-Type': file.type || 'application/octet-stream' }, body: file });
    } catch (err) { setError(err.message); }
  };
  const joinRoom = e => {
    e.preventDefault();
    const room = e.target.room.value.trim();
    if (room) select({ room }, '# ' + room);
    e.target.reset();
  };

  return (
    <div className="app">
      <aside className={menu ? 'open' : ''}>
        <b>{me.name}</b>
        <button onClick={() => select({ room: 'general' }, '# general')}># general</button>
        <form onSubmit={joinRoom}><input name="room" placeholder="Join a room" maxLength="30" /></form>
        <small>Groups</small>
        {groups.map(g => (
          <button key={g._id} onClick={() => select({ group: g._id }, g.name)}>
            {g.name} {unread.includes(g._id) && <b>new</b>}
          </button>
        ))}
        <details>
          <summary>New group</summary>
          <form onSubmit={createGroup}>
            <input name="name" placeholder="Group name" maxLength="30" required />
            {users.filter(u => u._id !== me.id).map(u => (
              <span key={u._id}><input type="checkbox" name="members" value={u._id} aria-label={u.name} /> {u.name}<br /></span>
            ))}
            <button>Create group</button>
          </form>
        </details>
        <small>Private messages</small>
        {users.filter(u => u._id !== me.id).map(u => (
          <button key={u._id} onClick={() => select({ to: u._id }, u.name)}>
            {online.includes(u._id) ? '🟢' : '⚪'} {u.name} {unread.includes(u._id) && <b>new</b>}
          </button>
        ))}
        <button onClick={logout}>Log out</button>
      </aside>
      <main>
        <header>
          <button className="menu" onClick={() => setMenu(!menu)}>Chats{unread.length > 0 && ' (new)'}</button>
          <b>{chat.title}</b>
        </header>
        <ul>
          {more && <button onClick={older}>Load older messages</button>}
          {messages.map(m => (
  <li key={m._id} className={m.sender === me.id ? 'mine' : ''}>

    <small>
      {m.name}, {new Date(m.createdAt).toLocaleString([], {
        dateStyle: 'short',
        timeStyle: 'short'
      })}
    </small>

    {m.deletedForEveryone ? (
      <i>This message was deleted</i>
    ) : (
      <>
        {m.file?.id
          ? <Attachment file={m.file} />
          : m.text
        }

        <div className="delete-options">
  <button
    type="button"
    className="delete-btn"
    onClick={() => deleteMessage(m, 'me')}
  >
    Delete for me
  </button>

  {m.sender === me.id && (
    <button
      type="button"
      className="delete-btn"
      onClick={() => deleteMessage(m, 'everyone')}
    >
      Delete for everyone
    </button>
  )}
</div>
      </>
    )}

    <small>{status(m)}</small>

  </li>
))}
          <li ref={end} aria-hidden="true" />
        </ul>
        <p role="alert">{error}</p>
        <form className="send" onSubmit={send}>
          <label>📎<input type="file" hidden onChange={upload} /></label>
          <input value={text} onChange={e => setText(e.target.value)} maxLength="500" placeholder="Write a message" />
          <button>Send</button>
        </form>
      </main>
    </div>
  );
}

function Attachment({ file }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let link;
    request('/files/' + file.id).then(r => r.blob())
      .then(b => { link = URL.createObjectURL(b); setUrl(link); }).catch(() => {});
    return () => link && URL.revokeObjectURL(link);
  }, [file.id]);
  if (!url) return <span>{file.name} (loading)</span>;
  return /^image\/(png|jpeg|gif|webp)$/.test(file.type)
    ? <a href={url} download={file.name}><img src={url} alt={file.name} /></a>
    : <a href={url} download={file.name}>{file.name}</a>;
}
