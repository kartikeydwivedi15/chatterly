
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

### Prerequisites

- Node.js 20.6+
- MongoDB
- npm

### Local Installation

**1. Clone the repository**

```bash
git clone https://github.com/kartikeydwivedi15/chatterly.git
cd chatterly
```

**2. Configure environment variables**

Create a `.env` file inside the `server/` directory.

Add:

```env
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secret_key
PORT=5000
```

**3. Install dependencies**

```bash
cd server
npm install
```

Open another terminal:

```bash
cd client
npm install
```

**4. Start the application**

Start the backend:

```bash
cd server
npm run dev
```

Start the frontend:

```bash
cd client
npm run dev
```

**5. Open the application**

Visit:

http://localhost:5173

---

## 🐳 Docker

Create a `.env` file in the project root containing:

```env
JWT_SECRET=your_long_random_secret
```

Then run:

```bash
docker compose up --build
```

Open:

http://localhost:5001

---

## 🧪 Tests

With MongoDB running:

```bash
cd server
npm install
npm test
```

---

## ☁️ Deployment

The application can be deployed using Render and MongoDB Atlas.

1. Create a MongoDB Atlas cluster and database user.
2. Configure your MongoDB connection string.
3. Push the project to GitHub.
4. Create a new Web Service on Render.
5. Configure the build command: `npm run build`.
6. Configure the start command: `npm start`.
7. Add the required environment variables:
   - `MONGO_URI`
   - `JWT_SECRET`

Set `NODE_ENV=production` when deploying over HTTPS.

---

## 👨‍💻 Author

**Kartikey Dwivedi**

GitHub: https://github.com/kartikeydwivedi15

---

⭐ If you find Chatterly interesting, consider giving this repository a star!
