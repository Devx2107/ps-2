import express from "express"
import http from "http"
import dotenv from "dotenv"
import { Server } from "socket.io"
import axios from "axios"
import crypto from "crypto"

dotenv.config()

import mongoose from "mongoose"
import User from "./models/user.models.js"

await mongoose.connect(process.env.MONGODB_URL)
const app=express()
app.use(express.json())
const server=http.createServer(app)
const port=process.env.PORT || 5000
const INTERNAL_EMIT_SECRET = process.env.INTERNAL_EMIT_SECRET
if (!INTERNAL_EMIT_SECRET) {
  throw new Error("INTERNAL_EMIT_SECRET must be set — refusing to start without it")
}

// Keep this bridge limited to events emitted by the application backend.
// Unknown event names must never be accepted from an internal caller.
const ALLOWED_EVENTS = new Set([
  "new-booking",
  "booking-updated",
  "driver-location",
  "chat-message",
  "payment-confirmed",
  "ride-completed",
])

const decodeBase64Url = (value) => Buffer.from(value, "base64url").toString("utf8")
const verifySocketToken = (token) => {
  if (typeof token !== "string") throw new Error("Missing socket token")
  const [header, payload, signature] = token.split(".")
  if (!header || !payload || !signature) throw new Error("Malformed socket token")
  const expected = crypto.createHmac("sha256", process.env.SOCKET_AUTH_SECRET || "")
    .update(`${header}.${payload}`).digest("base64url")
  const actualBytes = Buffer.from(signature)
  const expectedBytes = Buffer.from(expected)
  if (actualBytes.length !== expectedBytes.length || !crypto.timingSafeEqual(actualBytes, expectedBytes)) throw new Error("Invalid token")
  const claims = JSON.parse(decodeBase64Url(payload))
  if (typeof claims.userId !== "string" || (claims.exp && claims.exp <= Math.floor(Date.now() / 1000))) throw new Error("Expired token")
  if (!mongoose.Types.ObjectId.isValid(claims.userId)) throw new Error("Invalid user")
  return claims.userId
}
if (!process.env.SOCKET_AUTH_SECRET) throw new Error("SOCKET_AUTH_SECRET must be set — refusing to start without it")

const io=new Server(server,{
    cors:{
        origin:process.env.NEXT_BASE_URL
    }
})



app.post("/emit", async (req, res) => {
  const providedSecret = req.get("x-internal-secret")
  const providedBytes = typeof providedSecret === "string" ? Buffer.from(providedSecret) : null
  const expectedBytes = Buffer.from(INTERNAL_EMIT_SECRET)
  const secretsMatch = providedBytes && providedBytes.length === expectedBytes.length &&
    crypto.timingSafeEqual(providedBytes, expectedBytes)
  if (!secretsMatch) {
    return res.status(401).json({ success: false, error: "Unauthorized" })
  }

  const { userId, event, data } = req.body;
  if (typeof userId !== "string" || !mongoose.Types.ObjectId.isValid(userId)) {
    return res.status(400).json({ success: false, error: "Invalid userId" })
  }
  if (typeof event !== "string" || !ALLOWED_EVENTS.has(event)) {
    return res.status(400).json({ success: false, error: "Invalid event type" })
  }

  try {
    const user = await User.findById(userId);

    if (user?.socketId) {
      io.to(user.socketId).emit(event, data);
    }

    res.json({ success: true });
  } catch (error) {
    console.error("Emit error:", error)
    res.status(500).json({ success: false });
  }
});

const lastLocationUpdate = new Map()
const MIN_UPDATE_INTERVAL_MS = 2000

io.on("connection", async (socket) => {

  await User.findByIdAndUpdate(socket.userId, {
    socketId: socket.id,
    isOnline: true
  })

// server.js — sab jagah ek hi format rakho

socket.on("join-booking", (bookingId) => {
  console.log("joining room:", `booking-${bookingId}`);
  socket.join(`booking-${bookingId}`);  // ← prefix add karo
});

socket.on("driver-location-update", (data) => {
  io.to(`booking-${data.bookingId}`)   // ✅ already sahi
    .emit("driver-location", {
      latitude: data.latitude,
      longitude: data.longitude,
      status: "arriving"
    });
});

socket.on("chat-message", (msg) => {
  console.log("chat to room:", `booking-${msg.rideId}`);
  io.to(`booking-${msg.rideId}`).emit("chat-message", msg);  // ← prefix add karo
});

  socket.on("update-location", async ({ latitude, longitude }) => {

    if (!socket.userId) return
    const last = lastLocationUpdate.get(socket.id) || 0
    if (Date.now() - last < MIN_UPDATE_INTERVAL_MS) return
    if (typeof latitude !== "number" || typeof longitude !== "number" ||
        !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return
    lastLocationUpdate.set(socket.id, Date.now())

    await User.findByIdAndUpdate(socket.userId, {
      location: {
        type: "Point",
        coordinates: [longitude, latitude]
      }
    })

  })
 

  socket.on("disconnect", async () => {

    if (!socket.userId) return
    lastLocationUpdate.delete(socket.id)

    await User.findByIdAndUpdate(socket.userId, {
      isOnline: false,
      socketId: null
    })

  })

})






server.listen(port,()=>{
    console.log("server started at",port)
})

io.use((socket, next) => {
  try {
    socket.userId = verifySocketToken(socket.handshake.auth?.token)
    next()
  } catch {
    next(new Error("Unauthorized"))
  }
})
