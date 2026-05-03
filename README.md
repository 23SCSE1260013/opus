# 🎭 Opus — Social Media Platform

> A beautifully designed, full-featured social media platform inspired by Instagram. Built with Node.js, Express, MongoDB, and Cloudinary.

![Opus](https://img.shields.io/badge/Opus-Social%20Media-C9A84C?style=for-the-badge)
![Node](https://img.shields.io/badge/Node.js-18+-339933?style=for-the-badge&logo=node.js)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=for-the-badge&logo=mongodb)

---

## ✨ Features

| Feature | Status |
|---|---|
| 📸 Photo & Video Posts (multi-image) | ✅ |
| 🎬 Reels (short videos) | ✅ |
| 💬 Stories (24hr expiry) | ✅ |
| 🔵 Free Blue Tick Verification (ID upload) | ✅ |
| 💌 Direct Messages (real-time) | ✅ |
| 🔔 Notifications | ✅ |
| 🔍 Explore & Search | ✅ |
| 👥 Follow / Unfollow | ✅ |
| ❤️ Likes & Comments | ✅ |
| 🔖 Save Posts | ✅ |
| 📌 Highlights | ✅ |
| 🔒 Private Accounts | ✅ |
| 🏷️ Tags & Mentions | ✅ |
| 📍 Location | ✅ |
| 🌐 Real-time (Socket.IO) | ✅ |
| 🛡️ Admin Panel (verification) | ✅ |

---

## 🚀 Quick Start

### 1. Clone & Install

```bash
git clone https://github.com/YOUR_USERNAME/opus.git
cd opus
npm install
```

### 2. Set Up Environment Variables

```bash
cp .env.example .env
```

Edit `.env` with your credentials:

```env
PORT=5000
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/opus
JWT_SECRET=your_long_random_secret_here
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
CLIENT_URL=http://localhost:5000
```

### 3. Run Locally

```bash
# Development (auto-restart)
npm run dev

# Production
npm start
```

Open **http://localhost:5000** 🎉

---

## 🌐 Deploy to Railway (Free)

1. Push your code to GitHub
2. Go to [railway.app](https://railway.app) → New Project → Deploy from GitHub
3. Add environment variables in Railway dashboard
4. Done! Railway gives you a live URL automatically

### Or deploy to Render (Free)

1. Go to [render.com](https://render.com) → New Web Service
2. Connect your GitHub repo
3. Set **Build Command**: `npm install`
4. Set **Start Command**: `npm start`
5. Add all environment variables
6. Deploy!

---

## 🗄️ Services You Need (All Free Tiers)

### MongoDB Atlas (Database)
1. Go to [mongodb.com/atlas](https://mongodb.com/atlas)
2. Create free cluster (M0)
3. Create database user
4. Copy connection string → paste into `MONGODB_URI`

### Cloudinary (Media Storage)
1. Go to [cloudinary.com](https://cloudinary.com)
2. Sign up free
3. Go to Dashboard → copy Cloud Name, API Key, API Secret

---

## 📁 File Structure

```
opus/
├── server.js          ← Full backend (all routes, models, socket)
├── package.json       ← Dependencies
├── .env.example       ← Environment variable template
├── .gitignore
├── README.md
└── public/
    └── index.html     ← Complete frontend (HTML + CSS + JS)
```

> **Flat structure** — no subfolders needed. Everything in two files.

---

## 🔌 API Reference

### Auth
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Sign in |
| POST | `/api/auth/logout` | Sign out |
| GET | `/api/auth/me` | Get current user |

### Users
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/users/:username` | Get profile |
| PUT | `/api/users/profile` | Update profile |
| POST | `/api/users/:id/follow` | Follow/unfollow |
| GET | `/api/users/suggestions/list` | Suggested users |
| GET | `/api/users/search?q=` | Search users |

### Posts
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/posts` | Create post/reel/story |
| GET | `/api/posts/feed` | Home feed |
| GET | `/api/posts/explore` | Explore page |
| GET | `/api/posts/reels` | Reels feed |
| GET | `/api/posts/stories` | Stories |
| GET | `/api/posts/:id` | Single post |
| DELETE | `/api/posts/:id` | Delete post |
| POST | `/api/posts/:id/like` | Like/unlike |
| POST | `/api/posts/:id/save` | Save/unsave |

### Verification (Free Blue Tick!)
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/verification/apply` | Submit ID for verification |
| GET | `/api/verification/status` | Check status |
| GET | `/api/admin/verification/pending` | Admin: pending requests |
| POST | `/api/admin/verification/:id/approve` | Admin: approve |
| POST | `/api/admin/verification/:id/reject` | Admin: reject |

### Messages
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/conversations` | All conversations |
| POST | `/api/conversations` | Start conversation |
| GET | `/api/conversations/:id/messages` | Load messages |
| POST | `/api/conversations/:id/messages` | Send message |

---

## 🔵 Verification System

Opus offers **free blue tick verification** for all users:

1. User goes to **Get Verified** in sidebar
2. Uploads any valid government ID (passport, driver's license, national ID)
3. Request is stored and admin is notified
4. Admin reviews at `/api/admin/verification/pending`
5. On approval → blue checkmark appears on profile

To make yourself an admin, update your user in MongoDB:
```js
db.users.updateOne({ username: "yourusername" }, { $set: { role: "admin" } })
```

---

## 🛠️ Tech Stack

- **Backend**: Node.js + Express
- **Database**: MongoDB + Mongoose
- **Auth**: JWT + bcryptjs
- **Media**: Cloudinary
- **Real-time**: Socket.IO
- **File Upload**: Multer
- **Frontend**: Vanilla HTML/CSS/JS (no build step needed!)

---

## 📝 License

MIT — free to use, modify, and deploy.

---

Made with ❤️ — **Opus**
