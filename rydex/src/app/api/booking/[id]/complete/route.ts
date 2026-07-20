import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import { authorizeBooking } from "@/lib/bookingAuth";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await connectDb();
  const { booking, error } = await authorizeBooking((await params).id, "driver");
  if (error) return error;
  booking.status = "completed";
  booking.completedAt = new Date();
  await booking.save();
  return NextResponse.json({ success: true });
}
