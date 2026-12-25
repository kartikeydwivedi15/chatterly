# Real-time chat: React, Express, Socket.io, MongoDB, JWT
## Local (Node 20.6+ and MongoDB)
Edit server/.env, then run `npm install && npm run dev` in server/ and in client/. Open http://localhost:5173
## Deploy (one service serves frontend and backend)
1. Create a free MongoDB Atlas cluster, a database user, and allow network access. Copy the connection string.
2. Push this folder to GitHub.
3. Render > New Web Service: build `npm run build`, start `npm start`.
4. Add environment variables MONGO_URI and JWT_SECRET.
## Docker
Create a file named .env here containing JWT_SECRET=long_random_text, then run `docker compose up --build` and open http://localhost:5001
## Tests
With MongoDB running: `cd server && npm install && npm test`
## Production
Set NODE_ENV=production so the login cookie is sent over HTTPS only.
