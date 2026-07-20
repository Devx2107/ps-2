import { NextRequest, NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const provided = req.headers.get("x-internal-secret");
  if (!process.env.INTERNAL_EMIT_SECRET || provided !== process.env.INTERNAL_EMIT_SECRET) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  await connectDb();
  const booking = await Booking.findOneAndUpdate(
    { _id: (await params).id, status: "requested" },
    { status: "expired" },
    { new: true }
  );
  if (!booking) return NextResponse.json({ message: "Not found" }, { status: 404 });
  return NextResponse.json({ success: true });
}
