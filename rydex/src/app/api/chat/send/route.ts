import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import ChatMessage from "@/models/chatMessage.model";
import { authorizeBooking } from "@/lib/bookingAuth";

export async function POST(req:Request){

 await connectDb()

 const {rideId,text}=await req.json()
 const { booking, session, error } = await authorizeBooking(rideId, "either")
 if (error) return error
 if (typeof text !== "string" || !text.trim()) {
  return NextResponse.json({ message: "Message text is required" }, { status: 400 })
 }
 const sender = booking.driver?.toString() === session.user.id ? "driver" : "user"

 const msg=await ChatMessage.create({
  rideId,
  text: text.trim(),
  sender
 })

 return NextResponse.json({
  success:true,
  message:msg
 })
}
