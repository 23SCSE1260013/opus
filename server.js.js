// ============================================================
//  OPUS - Social Media Platform
//  Backend: server.js (flat file, no subfolders needed)
//  Stack: Node.js + Express + MongoDB + Cloudinary + JWT
// ============================================================

const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const cloudinary = require("cloudinary").v2;
const cors = require("cors");
const path = require("path");
const http = require("http");
const { Server } = require("socket.io");
const rateLimit = require("express-rate-limit");
require("dotenv").config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.CLIENT_URL || "*", methods: ["GET", "POST"] },
});

// ─── Middleware ───────────────────────────────────────────────
app.use(cors({ origin: process.env.CLIENT_URL || "*", credentials: true }));
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));
app.use(express.static(path.join(__dirname, "public")));

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 200 });
app.use("/api/", limiter);

// ─── Cloudinary Config ────────────────────────────────────────
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// ─── Multer (memory storage) ──────────────────────────────────
const storage = multer.memoryStorage();
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

// ─── MongoDB Connection ───────────────────────────────────────
mongoose.connect(process.env.MONGODB_URI || "mongodb://localhost:27017/opus", {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});
mongoose.connection.on("connected", () => console.log("✅ MongoDB connected"));
mongoose.connection.on("error", (err) => console.error("❌ MongoDB error:", err));

// ============================================================
//  SCHEMAS & MODELS
// ============================================================

// ─── User Schema ──────────────────────────────────────────────
const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, trim: true, minlength: 3, maxlength: 30 },
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true, minlength: 6 },
    fullName: { type: String, required: true, trim: true },
    bio: { type: String, default: "", maxlength: 150 },
    website: { type: String, default: "" },
    profilePicture: { type: String, default: "" },
    coverPhoto: { type: String, default: "" },
    isVerified: { type: Boolean, default: false },
    verificationStatus: {
      type: String,
      enum: ["none", "pending", "approved", "rejected"],
      default: "none",
    },
    verificationIdUrl: { type: String, default: "" },
    verificationSubmittedAt: { type: Date },
    isPrivate: { type: Boolean, default: false },
    followers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    following: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    savedPosts: [{ type: mongoose.Schema.Types.ObjectId, ref: "Post" }],
    blockedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    notifications: { type: Boolean, default: true },
    pushToken: { type: String, default: "" },
    lastSeen: { type: Date, default: Date.now },
    isOnline: { type: Boolean, default: false },
    role: { type: String, enum: ["user", "admin"], default: "user" },
  },
  { timestamps: true }
);

// ─── Post Schema ──────────────────────────────────────────────
const postSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: ["post", "reel", "story"], default: "post" },
    caption: { type: String, default: "", maxlength: 2200 },
    media: [
      {
        url: String,
        publicId: String,
        type: { type: String, enum: ["image", "video"] },
        width: Number,
        height: Number,
        thumbnail: String,
      },
    ],
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    comments: [{ type: mongoose.Schema.Types.ObjectId, ref: "Comment" }],
    tags: [{ type: String }],
    location: { type: String, default: "" },
    isArchived: { type: Boolean, default: false },
    isPinned: { type: Boolean, default: false },
    views: { type: Number, default: 0 },
    shareCount: { type: Number, default: 0 },
    hideLikes: { type: Boolean, default: false },
    allowComments: { type: Boolean, default: true },
    music: { title: String, artist: String, url: String },
    storyExpiry: { type: Date },
    duration: { type: Number },
  },
  { timestamps: true }
);

// ─── Comment Schema ───────────────────────────────────────────
const commentSchema = new mongoose.Schema(
  {
    post: { type: mongoose.Schema.Types.ObjectId, ref: "Post", required: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, required: true, maxlength: 1000 },
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    replies: [{ type: mongoose.Schema.Types.ObjectId, ref: "Comment" }],
    parentComment: { type: mongoose.Schema.Types.ObjectId, ref: "Comment", default: null },
    mentions: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true }
);

// ─── Message Schema ───────────────────────────────────────────
const messageSchema = new mongoose.Schema(
  {
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: "Conversation", required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, default: "" },
    media: { url: String, type: String },
    isRead: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    replyTo: { type: mongoose.Schema.Types.ObjectId, ref: "Message" },
    reactions: [{ user: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, emoji: String }],
  },
  { timestamps: true }
);

// ─── Conversation Schema ──────────────────────────────────────
const conversationSchema = new mongoose.Schema(
  {
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    lastMessage: { type: mongoose.Schema.Types.ObjectId, ref: "Message" },
    isGroup: { type: Boolean, default: false },
    groupName: { type: String, default: "" },
    groupPhoto: { type: String, default: "" },
    admin: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    unreadCount: { type: Map, of: Number, default: {} },
  },
  { timestamps: true }
);

// ─── Notification Schema ──────────────────────────────────────
const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    type: {
      type: String,
      enum: ["like", "comment", "follow", "mention", "tag", "story_view", "verification", "system"],
      required: true,
    },
    post: { type: mongoose.Schema.Types.ObjectId, ref: "Post" },
    comment: { type: mongoose.Schema.Types.ObjectId, ref: "Comment" },
    message: { type: String, default: "" },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// ─── Highlight Schema ─────────────────────────────────────────
const highlightSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, maxlength: 15 },
    cover: { type: String, default: "" },
    stories: [{ type: mongoose.Schema.Types.ObjectId, ref: "Post" }],
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);
const Post = mongoose.model("Post", postSchema);
const Comment = mongoose.model("Comment", commentSchema);
const Message = mongoose.model("Message", messageSchema);
const Conversation = mongoose.model("Conversation", conversationSchema);
const Notification = mongoose.model("Notification", notificationSchema);
const Highlight = mongoose.model("Highlight", highlightSchema);

// ============================================================
//  HELPERS & MIDDLEWARE
// ============================================================

const uploadToCloudinary = (buffer, options = {}) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) reject(error);
      else resolve(result);
    });
    stream.end(buffer);
  });
};

const auth = async (req, res, next) => {
  try {
    const token = req.header("Authorization")?.replace("Bearer ", "");
    if (!token) return res.status(401).json({ error: "Access denied" });
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "opus_secret_2024");
    const user = await User.findById(decoded.userId).select("-password");
    if (!user) return res.status(401).json({ error: "User not found" });
    req.user = user;
    next();
  } catch (err) {
    res.status(401).json({ error: "Invalid token" });
  }
};

const adminAuth = async (req, res, next) => {
  await auth(req, res, () => {
    if (req.user.role !== "admin") return res.status(403).json({ error: "Admin access required" });
    next();
  });
};

const createNotification = async (data) => {
  try {
    const notif = new Notification(data);
    await notif.save();
    io.to(data.recipient.toString()).emit("notification", notif);
  } catch (e) {}
};

// ============================================================
//  AUTH ROUTES
// ============================================================

// POST /api/auth/register
app.post("/api/auth/register", async (req, res) => {
  try {
    const { username, email, password, fullName } = req.body;
    if (!username || !email || !password || !fullName)
      return res.status(400).json({ error: "All fields are required" });

    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser)
      return res.status(400).json({ error: "Email or username already exists" });

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = new User({ username, email, password: hashedPassword, fullName });
    await user.save();

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET || "opus_secret_2024", { expiresIn: "30d" });
    res.status(201).json({ token, user: { ...user.toObject(), password: undefined } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/login
app.post("/api/auth/login", async (req, res) => {
  try {
    const { emailOrUsername, password } = req.body;
    const user = await User.findOne({
      $or: [{ email: emailOrUsername }, { username: emailOrUsername }],
    });
    if (!user) return res.status(400).json({ error: "Invalid credentials" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ error: "Invalid credentials" });

    user.isOnline = true;
    user.lastSeen = new Date();
    await user.save();

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET || "opus_secret_2024", { expiresIn: "30d" });
    res.json({ token, user: { ...user.toObject(), password: undefined } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/logout
app.post("/api/auth/logout", auth, async (req, res) => {
  try {
    req.user.isOnline = false;
    req.user.lastSeen = new Date();
    await req.user.save();
    res.json({ message: "Logged out successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/auth/me
app.get("/api/auth/me", auth, async (req, res) => {
  res.json(req.user);
});

// ============================================================
//  USER ROUTES
// ============================================================

// GET /api/users/:username
app.get("/api/users/:username", auth, async (req, res) => {
  try {
    const user = await User.findOne({ username: req.params.username })
      .select("-password -verificationIdUrl")
      .populate("followers", "username fullName profilePicture isVerified")
      .populate("following", "username fullName profilePicture isVerified");
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/users/profile
app.put("/api/users/profile", auth, upload.fields([{ name: "profilePicture" }, { name: "coverPhoto" }]), async (req, res) => {
  try {
    const updates = {};
    const { fullName, bio, website, isPrivate, hideLikes } = req.body;
    if (fullName) updates.fullName = fullName;
    if (bio !== undefined) updates.bio = bio;
    if (website !== undefined) updates.website = website;
    if (isPrivate !== undefined) updates.isPrivate = isPrivate === "true";

    if (req.files?.profilePicture) {
      const result = await uploadToCloudinary(req.files.profilePicture[0].buffer, {
        folder: "opus/avatars",
        transformation: [{ width: 400, height: 400, crop: "fill", gravity: "face" }],
      });
      updates.profilePicture = result.secure_url;
    }
    if (req.files?.coverPhoto) {
      const result = await uploadToCloudinary(req.files.coverPhoto[0].buffer, {
        folder: "opus/covers",
        transformation: [{ width: 1200, height: 400, crop: "fill" }],
      });
      updates.coverPhoto = result.secure_url;
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true }).select("-password");
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/users/:id/follow
app.post("/api/users/:id/follow", auth, async (req, res) => {
  try {
    const targetUser = await User.findById(req.params.id);
    if (!targetUser) return res.status(404).json({ error: "User not found" });
    if (targetUser._id.equals(req.user._id)) return res.status(400).json({ error: "Cannot follow yourself" });

    const isFollowing = req.user.following.includes(targetUser._id);
    if (isFollowing) {
      await User.findByIdAndUpdate(req.user._id, { $pull: { following: targetUser._id } });
      await User.findByIdAndUpdate(targetUser._id, { $pull: { followers: req.user._id } });
      res.json({ following: false });
    } else {
      await User.findByIdAndUpdate(req.user._id, { $addToSet: { following: targetUser._id } });
      await User.findByIdAndUpdate(targetUser._id, { $addToSet: { followers: req.user._id } });
      createNotification({ recipient: targetUser._id, sender: req.user._id, type: "follow" });
      res.json({ following: true });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/users/suggestions
app.get("/api/users/suggestions/list", auth, async (req, res) => {
  try {
    const users = await User.find({
      _id: { $nin: [...req.user.following, req.user._id] },
    })
      .select("username fullName profilePicture isVerified followers")
      .limit(10)
      .sort({ followers: -1 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/users/search?q=
app.get("/api/users/search", auth, async (req, res) => {
  try {
    const q = req.query.q;
    if (!q) return res.json([]);
    const users = await User.find({
      $or: [
        { username: { $regex: q, $options: "i" } },
        { fullName: { $regex: q, $options: "i" } },
      ],
    })
      .select("username fullName profilePicture isVerified")
      .limit(20);
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/users/:id/followers
app.get("/api/users/:id/followers", auth, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).populate("followers", "username fullName profilePicture isVerified");
    res.json(user.followers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/users/:id/following
app.get("/api/users/:id/following", auth, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).populate("following", "username fullName profilePicture isVerified");
    res.json(user.following);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
//  VERIFICATION ROUTES
// ============================================================

// POST /api/verification/apply
app.post("/api/verification/apply", auth, upload.single("idProof"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "ID proof is required" });
    if (req.user.verificationStatus === "pending")
      return res.status(400).json({ error: "Verification already pending" });
    if (req.user.isVerified)
      return res.status(400).json({ error: "Already verified" });

    const result = await uploadToCloudinary(req.file.buffer, {
      folder: "opus/verification",
      resource_type: "auto",
    });

    await User.findByIdAndUpdate(req.user._id, {
      verificationStatus: "pending",
      verificationIdUrl: result.secure_url,
      verificationSubmittedAt: new Date(),
    });

    res.json({ message: "Verification request submitted successfully. We'll review within 24–48 hours." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/verification/status
app.get("/api/verification/status", auth, async (req, res) => {
  res.json({
    status: req.user.verificationStatus,
    isVerified: req.user.isVerified,
    submittedAt: req.user.verificationSubmittedAt,
  });
});

// Admin: GET /api/admin/verification/pending
app.get("/api/admin/verification/pending", adminAuth, async (req, res) => {
  try {
    const users = await User.find({ verificationStatus: "pending" })
      .select("username fullName profilePicture verificationIdUrl verificationSubmittedAt followers")
      .sort({ verificationSubmittedAt: 1 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: POST /api/admin/verification/:userId/approve
app.post("/api/admin/verification/:userId/approve", adminAuth, async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.userId,
      { isVerified: true, verificationStatus: "approved" },
      { new: true }
    );
    createNotification({
      recipient: user._id,
      type: "verification",
      message: "Congratulations! Your account has been verified.",
    });
    res.json({ message: "User verified successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: POST /api/admin/verification/:userId/reject
app.post("/api/admin/verification/:userId/reject", adminAuth, async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.userId,
      { verificationStatus: "rejected", verificationIdUrl: "" },
      { new: true }
    );
    createNotification({
      recipient: user._id,
      type: "verification",
      message: "Your verification request was not approved. You may reapply with a clearer ID document.",
    });
    res.json({ message: "Verification rejected" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
//  POST ROUTES
// ============================================================

// POST /api/posts
app.post("/api/posts", auth, upload.array("media", 10), async (req, res) => {
  try {
    const { caption, location, type, tags, hideLikes, allowComments } = req.body;
    const mediaFiles = [];

    for (const file of req.files || []) {
      const isVideo = file.mimetype.startsWith("video/");
      const result = await uploadToCloudinary(file.buffer, {
        folder: `opus/${type || "posts"}`,
        resource_type: isVideo ? "video" : "image",
        ...(isVideo ? { eager: [{ format: "jpg", so: "0" }] } : {}),
      });
      mediaFiles.push({
        url: result.secure_url,
        publicId: result.public_id,
        type: isVideo ? "video" : "image",
        width: result.width,
        height: result.height,
        thumbnail: isVideo ? result.eager?.[0]?.secure_url : result.secure_url,
      });
    }

    const post = new Post({
      author: req.user._id,
      caption,
      location,
      type: type || "post",
      tags: tags ? JSON.parse(tags) : [],
      hideLikes: hideLikes === "true",
      allowComments: allowComments !== "false",
      media: mediaFiles,
      ...(type === "story" ? { storyExpiry: new Date(Date.now() + 24 * 60 * 60 * 1000) } : {}),
    });

    await post.save();
    await post.populate("author", "username fullName profilePicture isVerified");

    // Tag notifications
    const tagRegex = /@(\w+)/g;
    let match;
    while ((match = tagRegex.exec(caption)) !== null) {
      const taggedUser = await User.findOne({ username: match[1] });
      if (taggedUser && !taggedUser._id.equals(req.user._id)) {
        createNotification({ recipient: taggedUser._id, sender: req.user._id, type: "mention", post: post._id });
      }
    }

    io.emit("newPost", post);
    res.status(201).json(post);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/posts/feed
app.get("/api/posts/feed", auth, async (req, res) => {
  try {
    const { page = 1, limit = 12 } = req.query;
    const following = [...req.user.following, req.user._id];
    const posts = await Post.find({
      author: { $in: following },
      type: "post",
      isArchived: false,
    })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .populate("author", "username fullName profilePicture isVerified")
      .populate({ path: "comments", options: { limit: 3 }, populate: { path: "author", select: "username profilePicture" } });
    res.json(posts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/posts/explore
app.get("/api/posts/explore", auth, async (req, res) => {
  try {
    const { page = 1, limit = 24 } = req.query;
    const posts = await Post.find({ type: "post", isArchived: false })
      .sort({ likes: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .populate("author", "username fullName profilePicture isVerified");
    res.json(posts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/posts/reels
app.get("/api/posts/reels", auth, async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const reels = await Post.find({ type: "reel", isArchived: false })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .populate("author", "username fullName profilePicture isVerified");
    res.json(reels);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/posts/stories
app.get("/api/posts/stories", auth, async (req, res) => {
  try {
    const following = [...req.user.following, req.user._id];
    const stories = await Post.find({
      author: { $in: following },
      type: "story",
      storyExpiry: { $gt: new Date() },
    })
      .sort({ createdAt: -1 })
      .populate("author", "username fullName profilePicture isVerified");

    const grouped = {};
    stories.forEach((s) => {
      const uid = s.author._id.toString();
      if (!grouped[uid]) grouped[uid] = { user: s.author, stories: [] };
      grouped[uid].stories.push(s);
    });
    res.json(Object.values(grouped));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/posts/:id
app.get("/api/posts/:id", auth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id)
      .populate("author", "username fullName profilePicture isVerified isPrivate")
      .populate({ path: "comments", populate: { path: "author", select: "username profilePicture isVerified" } });
    if (!post) return res.status(404).json({ error: "Post not found" });
    post.views += 1;
    await post.save();
    res.json(post);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/posts/:id
app.delete("/api/posts/:id", auth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: "Post not found" });
    if (!post.author.equals(req.user._id)) return res.status(403).json({ error: "Unauthorized" });

    for (const m of post.media) {
      if (m.publicId) await cloudinary.uploader.destroy(m.publicId, { resource_type: m.type === "video" ? "video" : "image" });
    }
    await Comment.deleteMany({ post: post._id });
    await post.deleteOne();
    res.json({ message: "Post deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/posts/:id/like
app.post("/api/posts/:id/like", auth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: "Post not found" });

    const liked = post.likes.includes(req.user._id);
    if (liked) {
      post.likes.pull(req.user._id);
    } else {
      post.likes.addToSet(req.user._id);
      if (!post.author.equals(req.user._id)) {
        createNotification({ recipient: post.author, sender: req.user._id, type: "like", post: post._id });
      }
    }
    await post.save();
    res.json({ liked: !liked, likesCount: post.likes.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/posts/:id/save
app.post("/api/posts/:id/save", auth, async (req, res) => {
  try {
    const saved = req.user.savedPosts.includes(req.params.id);
    if (saved) {
      await User.findByIdAndUpdate(req.user._id, { $pull: { savedPosts: req.params.id } });
    } else {
      await User.findByIdAndUpdate(req.user._id, { $addToSet: { savedPosts: req.params.id } });
    }
    res.json({ saved: !saved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/posts/user/:userId
app.get("/api/posts/user/:userId", auth, async (req, res) => {
  try {
    const { page = 1, limit = 18, type = "post" } = req.query;
    const posts = await Post.find({ author: req.params.userId, type, isArchived: false })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .populate("author", "username fullName profilePicture isVerified");
    res.json(posts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
//  COMMENT ROUTES
// ============================================================

// POST /api/posts/:id/comments
app.post("/api/posts/:id/comments", auth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: "Post not found" });
    if (!post.allowComments) return res.status(403).json({ error: "Comments are disabled" });

    const comment = new Comment({ post: req.params.id, author: req.user._id, text: req.body.text, parentComment: req.body.parentComment || null });
    await comment.save();

    if (req.body.parentComment) {
      await Comment.findByIdAndUpdate(req.body.parentComment, { $push: { replies: comment._id } });
    } else {
      post.comments.push(comment._id);
      await post.save();
    }

    await comment.populate("author", "username fullName profilePicture isVerified");
    if (!post.author.equals(req.user._id)) {
      createNotification({ recipient: post.author, sender: req.user._id, type: "comment", post: post._id, comment: comment._id });
    }
    io.emit("newComment", { postId: req.params.id, comment });
    res.status(201).json(comment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/comments/:id
app.delete("/api/comments/:id", auth, async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.id);
    if (!comment) return res.status(404).json({ error: "Comment not found" });
    if (!comment.author.equals(req.user._id)) return res.status(403).json({ error: "Unauthorized" });
    await Post.findByIdAndUpdate(comment.post, { $pull: { comments: comment._id } });
    await comment.deleteOne();
    res.json({ message: "Comment deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/comments/:id/like
app.post("/api/comments/:id/like", auth, async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.id);
    const liked = comment.likes.includes(req.user._id);
    if (liked) comment.likes.pull(req.user._id);
    else comment.likes.addToSet(req.user._id);
    await comment.save();
    res.json({ liked: !liked });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
//  MESSAGING ROUTES
// ============================================================

// GET /api/conversations
app.get("/api/conversations", auth, async (req, res) => {
  try {
    const conversations = await Conversation.find({ participants: req.user._id })
      .populate("participants", "username fullName profilePicture isVerified isOnline lastSeen")
      .populate({ path: "lastMessage", populate: { path: "sender", select: "username" } })
      .sort({ updatedAt: -1 });
    res.json(conversations);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/conversations
app.post("/api/conversations", auth, async (req, res) => {
  try {
    const { participantId } = req.body;
    let conversation = await Conversation.findOne({
      participants: { $all: [req.user._id, participantId], $size: 2 },
      isGroup: false,
    });
    if (!conversation) {
      conversation = new Conversation({ participants: [req.user._id, participantId] });
      await conversation.save();
    }
    await conversation.populate("participants", "username fullName profilePicture isVerified");
    res.json(conversation);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/conversations/:id/messages
app.get("/api/conversations/:id/messages", auth, async (req, res) => {
  try {
    const { page = 1, limit = 30 } = req.query;
    const messages = await Message.find({ conversation: req.params.id, isDeleted: false })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .populate("sender", "username fullName profilePicture");
    res.json(messages.reverse());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/conversations/:id/messages
app.post("/api/conversations/:id/messages", auth, upload.single("media"), async (req, res) => {
  try {
    const { text, replyTo } = req.body;
    let mediaData = {};
    if (req.file) {
      const isVideo = req.file.mimetype.startsWith("video/");
      const result = await uploadToCloudinary(req.file.buffer, {
        folder: "opus/messages",
        resource_type: isVideo ? "video" : "image",
      });
      mediaData = { url: result.secure_url, type: isVideo ? "video" : "image" };
    }

    const message = new Message({
      conversation: req.params.id,
      sender: req.user._id,
      text,
      media: mediaData.url ? mediaData : undefined,
      replyTo: replyTo || undefined,
    });
    await message.save();
    await message.populate("sender", "username fullName profilePicture");

    await Conversation.findByIdAndUpdate(req.params.id, { lastMessage: message._id });

    io.to(req.params.id).emit("newMessage", message);
    res.status(201).json(message);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
//  NOTIFICATION ROUTES
// ============================================================

// GET /api/notifications
app.get("/api/notifications", auth, async (req, res) => {
  try {
    const notifications = await Notification.find({ recipient: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate("sender", "username fullName profilePicture isVerified")
      .populate("post", "media caption");
    res.json(notifications);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/notifications/read
app.put("/api/notifications/read", auth, async (req, res) => {
  try {
    await Notification.updateMany({ recipient: req.user._id, isRead: false }, { isRead: true });
    res.json({ message: "All notifications marked as read" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
//  HIGHLIGHTS ROUTES
// ============================================================

// POST /api/highlights
app.post("/api/highlights", auth, upload.single("cover"), async (req, res) => {
  try {
    const { title, stories } = req.body;
    let coverUrl = "";
    if (req.file) {
      const result = await uploadToCloudinary(req.file.buffer, { folder: "opus/highlights" });
      coverUrl = result.secure_url;
    }
    const highlight = new Highlight({ user: req.user._id, title, cover: coverUrl, stories: JSON.parse(stories || "[]") });
    await highlight.save();
    res.status(201).json(highlight);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/highlights/:userId
app.get("/api/highlights/:userId", auth, async (req, res) => {
  try {
    const highlights = await Highlight.find({ user: req.params.userId })
      .populate("stories");
    res.json(highlights);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
//  SEARCH ROUTES
// ============================================================

// GET /api/search?q=
app.get("/api/search", auth, async (req, res) => {
  try {
    const { q, type = "all" } = req.query;
    if (!q) return res.json({ users: [], posts: [], tags: [] });

    const results = {};
    if (type === "all" || type === "users") {
      results.users = await User.find({
        $or: [{ username: { $regex: q, $options: "i" } }, { fullName: { $regex: q, $options: "i" } }],
      }).select("username fullName profilePicture isVerified followers").limit(10);
    }
    if (type === "all" || type === "tags") {
      results.posts = await Post.find({ tags: { $regex: q, $options: "i" }, type: "post" })
        .populate("author", "username profilePicture")
        .select("media likes caption tags")
        .limit(20);
    }
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
//  SOCKET.IO
// ============================================================
io.on("connection", (socket) => {
  socket.on("join", (userId) => {
    socket.join(userId);
    User.findByIdAndUpdate(userId, { isOnline: true }).exec();
  });

  socket.on("joinConversation", (conversationId) => {
    socket.join(conversationId);
  });

  socket.on("typing", ({ conversationId, userId }) => {
    socket.to(conversationId).emit("userTyping", { userId });
  });

  socket.on("stopTyping", ({ conversationId, userId }) => {
    socket.to(conversationId).emit("userStopTyping", { userId });
  });

  socket.on("disconnect", async () => {
    // handled via auth route
  });
});

// ============================================================
//  SERVE FRONTEND
// ============================================================
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// ============================================================
//  START
// ============================================================
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`🚀 Opus running on http://localhost:${PORT}`));
