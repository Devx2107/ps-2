import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import { authorizeBooking } from "@/lib/bookingAuth";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  await connectDb();
  const { booking, error } = await authorizeBooking((await params).id, "driver");
  if (error) return error;
  const { method } = await req.json().catch(() => ({}));
  if (method !== "cash") return NextResponse.json({ message: "Only cash confirmations are supported" }, { status: 400 });
  if (booking.status !== "awaiting_payment") return NextResponse.json({ message: "Invalid" }, { status: 400 });
  booking.status = "confirmed";
  booking.paymentStatus = "cash";
  booking.paymentDeadline = undefined;
  await booking.save();
  return NextResponse.json({ success: true });
}
