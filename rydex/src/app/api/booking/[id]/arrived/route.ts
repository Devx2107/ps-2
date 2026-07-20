import { NextRequest, NextResponse } from "next/server";
import connectDb from "@/lib/db";
import { authorizeBooking } from "@/lib/bookingAuth";

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connectDb();
  const { booking, error } = await authorizeBooking((await params).id, "driver");
  if (error) return error;
  booking.status = "arrived";
  booking.arrivedAt = new Date();
  await booking.save();
  return NextResponse.json({ success: true });
}
