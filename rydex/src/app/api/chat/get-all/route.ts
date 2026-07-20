import ChatMessage from "@/models/chatMessage.model"
import connectDb from "@/lib/db"
import { authorizeBooking } from "@/lib/bookingAuth"

export async function POST(
 req:Request
){
const {rideId}=await req.json()
 await connectDb()
 const { error } = await authorizeBooking(rideId, "either")
 if (error) return error

 const messages=await ChatMessage
 .find({rideId})
 .sort({createdAt:1})

 return Response.json({
  messages
 })
}
