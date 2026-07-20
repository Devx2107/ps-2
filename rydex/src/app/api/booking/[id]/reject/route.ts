import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import axios from "axios";
import { authorizeBooking } from "@/lib/bookingAuth";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await connectDb();
  const { booking, error } = await authorizeBooking((await params).id, "driver");
  if (error) return error;
  if (booking.status !== "requested") return NextResponse.json({ message: "Ride already processed or invalid" }, { status: 400 });
  booking.status = "rejected";
  await booking.save();

  const socketUrl = process.env.SOCKET_SERVER_INTERNAL_URL || process.env.NEXT_PUBLIC_SOCKET_SERVER;
  const socketSecret = process.env.INTERNAL_EMIT_SECRET;
  if (socketUrl && socketSecret) {
    await axios.post(`${socketUrl}/emit`, {
      userId: booking.user,
      event: "booking-updated",
      data: { bookingId: booking._id, status: "rejected" },
    }, { headers: { "x-internal-secret": socketSecret } });
  }
  return NextResponse.json({ success: true });
}
