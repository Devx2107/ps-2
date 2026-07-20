import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import { authorizeBooking } from "@/lib/bookingAuth";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await connectDb();
  const { booking, error } = await authorizeBooking((await params).id, "rider");
  if (error) return error;
  if (booking.status !== "requested") return NextResponse.json({ message: "Cannot cancel now" }, { status: 400 });
  booking.status = "cancelled";
  await booking.save();
  return NextResponse.json({ success: true });
}
