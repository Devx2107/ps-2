import { auth } from "@/auth";
import Booking from "@/models/booking.model";
import { NextResponse } from "next/server";
import mongoose from "mongoose";

export type BookingRole = "driver" | "rider" | "either";

export async function authorizeBooking(bookingId: string, role: BookingRole) {
  if (typeof bookingId !== "string" || !mongoose.Types.ObjectId.isValid(bookingId)) {
    return { error: NextResponse.json({ message: "Invalid booking id" }, { status: 400 }) };
  }
  const session = await auth();
  if (!session?.user?.id) return { error: NextResponse.json({ message: "Unauthorized" }, { status: 401 }) };
  const booking = await Booking.findById(bookingId);
  if (!booking) return { error: NextResponse.json({ message: "Not found" }, { status: 404 }) };
  const userId = session.user.id;
  const isDriver = booking.driver?.toString() === userId;
  const isRider = booking.user?.toString() === userId;
  const authorized = role === "driver" ? isDriver : role === "rider" ? isRider : isDriver || isRider;
  if (!authorized) return { error: NextResponse.json({ message: "Forbidden" }, { status: 403 }) };
  return { booking, session };
}
