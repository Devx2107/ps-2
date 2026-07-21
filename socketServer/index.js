import express from "express"
import http from "http"
import dotenv from "dotenv"
import { Server } from "socket.io"
<<<<<<< HEAD
import crypto from "crypto"
import mongoose from "mongoose"
import User from "./models/user.models.js"

dotenv.config()

const INTERNAL_EMIT_SECRET = process.env.INTERNAL_EMIT_SECRET
const SOCKET_AUTH_SECRET = process.env.SOCKET_AUTH_SECRET
if (!INTERNAL_EMIT_SECRET || !SOCKET_AUTH_SECRET) {
  throw new Error("INTERNAL_EMIT_SECRET and SOCKET_AUTH_SECRET must be set")
}

await mongoose.connect(process.env.MONGODB_URL)
const app = express()
=======

dotenv.config()

import mongoose from "mongoose"
import User from "./models/user.models.js"

const app=express()
>>>>>>> 9725db5 (fix: handle MongoDB errors and add health endpoint)
app.use(express.json())
const server = http.createServer(app)
const port = process.env.PORT || 5000

<<<<<<< HEAD
const ALLOWED_EVENTS = new Set([
  "new-booking", "booking-updated", "driver-location", "chat-message",
  "payment-confirmed", "ride-completed",
])

const decodeBase64Url = (value) => Buffer.from(value, "base64url").toString("utf8")
const verifySocketToken = (token) => {
  if (typeof token !== "string") throw new Error("Missing socket token")
  const [header, payload, signature] = token.split(".")
  if (!header || !payload || !signature) throw new Error("Malformed socket token")
  const expected = crypto.createHmac("sha256", SOCKET_AUTH_SECRET)
    .update(`${header}.${payload}`).digest("base64url")
  const actualBytes = Buffer.from(signature)
  const expectedBytes = Buffer.from(expected)
  if (actualBytes.length !== expectedBytes.length || !crypto.timingSafeEqual(actualBytes, expectedBytes)) throw new Error("Invalid token")
  const claims = JSON.parse(decodeBase64Url(payload))
  if (typeof claims.userId !== "string" || (claims.exp && claims.exp <= Math.floor(Date.now() / 1000))) throw new Error("Expired token")
  if (!mongoose.Types.ObjectId.isValid(claims.userId)) throw new Error("Invalid user")
  return claims
}

const io = new Server(server, { cors: { origin: process.env.NEXT_BASE_URL } })

io.use((socket, next) => {
  try {
    socket.userId = verifySocketToken(socket.handshake.auth?.token).userId
    next()
  } catch {
    next(new Error("Unauthorized"))
  }
=======
app.get("/health", (_req, res) => {
  const databaseReady = mongoose.connection.readyState === 1
  res.status(databaseReady ? 200 : 503).json({
    status: databaseReady ? "ok" : "degraded",
    database: databaseReady ? "connected" : "disconnected",
  })
})

const io=new Server(server,{
    cors:{
        origin:process.env.NEXT_BASE_URL
    }
>>>>>>> 9725db5 (fix: handle MongoDB errors and add health endpoint)
})

app.post("/emit", async (req, res) => {
  const provided = req.get("x-internal-secret")
  const providedBytes = typeof provided === "string" ? Buffer.from(provided) : null
  const expectedBytes = Buffer.from(INTERNAL_EMIT_SECRET)
  if (!providedBytes || providedBytes.length !== expectedBytes.length || !crypto.timingSafeEqual(providedBytes, expectedBytes)) {
    return res.status(401).json({ success: false, error: "Unauthorized" })
  }

  const { userId, event, data } = req.body
  if (typeof userId !== "string" || !mongoose.Types.ObjectId.isValid(userId)) {
    return res.status(400).json({ success: false, error: "Invalid userId" })
  }
  if (typeof event !== "string" || !ALLOWED_EVENTS.has(event)) {
    return res.status(400).json({ success: false, error: "Invalid event type" })
  }

  try {
    const user = await User.findById(userId)
    if (user?.socketId) io.to(user.socketId).emit(event, data)
    res.json({ success: true })
  } catch (error) {
    console.error("Emit error:", error)
    res.status(500).json({ success: false })
  }
})

const lastLocationUpdate = new Map()
const joinedBookings = new Map()
const MIN_UPDATE_INTERVAL_MS = 2000

io.on("connection", async (socket) => {
  await User.findByIdAndUpdate(socket.userId, { socketId: socket.id, isOnline: true })

  socket.on("join-booking", ({ bookingId, token }) => {
    try {
      const claims = verifySocketToken(token)
      if (claims.userId !== socket.userId || claims.bookingId !== bookingId) throw new Error("Unauthorized booking")
      socket.join(`booking-${bookingId}`)
      if (!joinedBookings.has(socket.id)) joinedBookings.set(socket.id, new Map())
      joinedBookings.get(socket.id).set(bookingId, claims.role)
    } catch {
      socket.emit("join-error", { message: "Unauthorized for this ride" })
    }
  })

  socket.on("driver-location-update", (data) => {
    if (joinedBookings.get(socket.id)?.get(data.bookingId) !== "driver") return
    io.to(`booking-${data.bookingId}`).emit("driver-location", {
      latitude: data.latitude, longitude: data.longitude, status: "arriving",
    })
  })

  socket.on("chat-message", (message) => {
    if (!joinedBookings.get(socket.id)?.has(message.rideId)) return
    io.to(`booking-${message.rideId}`).emit("chat-message", { ...message, senderId: socket.userId })
  })

<<<<<<< HEAD
  socket.on("update-location", async ({ latitude, longitude }) => {
    if (!socket.userId) return
    const last = lastLocationUpdate.get(socket.id) || 0
    if (Date.now() - last < MIN_UPDATE_INTERVAL_MS) return
    if (typeof latitude !== "number" || typeof longitude !== "number" ||
        !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return
    lastLocationUpdate.set(socket.id, Date.now())
    await User.findByIdAndUpdate(socket.userId, { location: { type: "Point", coordinates: [longitude, latitude] } })
  })

  socket.on("disconnect", async () => {
    joinedBookings.delete(socket.id)
    lastLocationUpdate.delete(socket.id)
    await User.findByIdAndUpdate(socket.userId, { isOnline: false, socketId: null })
  })
})

server.listen(port, () => console.log("server started at", port))
=======
async function startServer() {
  if (!process.env.MONGODB_URL) {
    throw new Error("MONGODB_URL is not configured")
  }

  await mongoose.connect(process.env.MONGODB_URL)
  console.log("MongoDB connected")

  server.listen(port,()=>{
    console.log("server started at",port)
  })
}

mongoose.connection.on("error", (error) => {
  console.error("MongoDB connection error:", error)
})

startServer().catch((error) => {
  console.error("Unable to start socket server:", error)
  process.exitCode = 1
})
>>>>>>> 9725db5 (fix: handle MongoDB errors and add health endpoint)
