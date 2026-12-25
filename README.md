# 💬 Chatterly

### Real-time conversations. Seamless connections.

Chatterly is a full-stack real-time messaging application that allows users to communicate through private conversations and group chats. Built with React, Node.js, Express, MongoDB and Socket.IO, it delivers instant messaging with a clean and responsive interface.

---

## ✨ Features

- 🔐 **User Authentication** – Secure registration and login.
- 💬 **Real-time Messaging** – Instant communication using Socket.IO.
- 👥 **Private Chats** – One-to-one conversations.
- 🌐 **Group Chats** – Create groups and communicate with multiple users.
- 🟢 **Online Status** – See which users are currently online.
- ✓ **Message Receipts** – Sent, delivered and read status.
- 🗑️ **Message Deletion** – Delete messages for yourself or everyone.
- 📎 **File Sharing** – Share files and images in conversations.
- 📱 **Responsive UI** – Works across desktop and mobile screens.

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React | Frontend UI |
| CSS | Styling and responsive design |
| Node.js | Backend runtime |
| Express.js | REST API |
| MongoDB | Database |
| Mongoose | Database modeling |
| Socket.IO | Real-time communication |
| JWT | Authentication |
| bcryptjs | Password hashing |

---

## 📂 Project Structure

```text
Chatterly/
│
├── client/
│   ├── src/
│   ├── public/
│   └── package.json
│
├── server/
│   ├── package.json
│   └── ...
│
├── .gitignore
├── docker-compose.yml
├── Dockerfile
├── package.json
└── README.md
```

---

## 🚀 Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/chatterly.git
cd chatterly
```

### 2. Install dependencies

```bash
cd server
npm install
```

Open another terminal:

```bash
cd client
npm install
```

### 3. Configure environment variables

Create a `.env` file in the server directory:

```env
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secret_key
PORT=5000
```

Use your own MongoDB connection string and a strong JWT secret.

### 4. Start the application

Start the backend using its configured development script:

```bash
cd server
npm run dev
```

Start the frontend in another terminal:

```bash
cd client
npm run dev
```

Open the local URL provided by Vite in your browser.

---

## 📸 Screenshots

Add screenshots of your application here.

| Login Page | Chat Interface |
|---|---|
| Add login screenshot | Add chat screenshot |

---

## 🔮 Future Improvements

- Message editing.
- Typing indicators.
- Voice and video calling.
- Message search.
- User profile customization.
- Cloud-based file storage.
- Push notifications.

---

## 👨‍💻 Author

**Your Name**

GitHub: https://github.com/YOUR_USERNAME

---

⭐ If you find Chatterly interesting, consider giving this repository a star!
