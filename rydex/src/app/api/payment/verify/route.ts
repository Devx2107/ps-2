import { NextResponse } from "next/server"
import connectDb from "@/lib/db"
import Booking from "@/models/booking.model"
import crypto from "crypto"

export async function POST(req: Request) {
  await connectDb()

  const { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json().catch(() => ({}))
  if (![bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature].every((value) => typeof value === "string" && value.length > 0)) {
    return NextResponse.json({ success: false, message: "Incomplete payment details" }, { status: 400 })
  }

  const booking = await Booking.findById(bookingId)
  if (!booking) {
    return NextResponse.json({ success: false, message: "Booking not found" }, { status: 404 })
  }

  if (booking.razorpayOrderId !== razorpay_order_id) {
    return NextResponse.json({ success: false, message: "Order/booking mismatch" }, { status: 400 })
  }

  if (booking.paymentStatus === "paid") {
    if (booking.razorpayPaymentId === razorpay_payment_id) {
      return NextResponse.json({ success: true, adminCommission: booking.adminCommission, partnerAmount: booking.partnerAmount })
    }
    return NextResponse.json({ success: false, message: "Booking payment already settled" }, { status: 409 })
  }

  const expectedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || "")
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex")
  const expectedBytes = Buffer.from(expectedSignature)
  const providedBytes = Buffer.from(razorpay_signature)
  if (expectedBytes.length !== providedBytes.length || !crypto.timingSafeEqual(expectedBytes, providedBytes)) {
    return NextResponse.json({ success: false, message: "Invalid signature" }, { status: 400 })
  }

  const adminCommission = booking.fare * 0.10
  const partnerAmount = booking.fare - adminCommission
  const updatedBooking = await Booking.findOneAndUpdate(
    { _id: bookingId, razorpayOrderId: razorpay_order_id, paymentStatus: { $ne: "paid" } },
    {
      $set: {
        paymentStatus: "paid",
        status: "confirmed",
        adminCommission,
        partnerAmount,
        razorpayPaymentId: razorpay_payment_id,
      },
    },
    { new: true }
  )

  if (!updatedBooking) {
    return NextResponse.json({ success: false, message: "Booking payment already settled" }, { status: 409 })
  }

  return NextResponse.json({ success: true, adminCommission, partnerAmount })
}
