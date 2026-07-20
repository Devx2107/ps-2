import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import { SignJWT } from "jose";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const secret = process.env.SOCKET_AUTH_SECRET;
  if (!session?.user?.id || !secret) return new Response("Unauthorized", { status: 401 });

  const { id } = await params;
  await connectDb();
  const booking = await Booking.findById(id).select("user driver").lean();
  if (!booking) return new Response("Not found", { status: 404 });

  const userId = session.user.id;
  const isRider = booking.user.toString() === userId;
  const isDriver = booking.driver.toString() === userId;
  if (!isRider && !isDriver) return new Response("Forbidden", { status: 403 });

  const token = await new SignJWT({
    userId,
    bookingId: id,
    role: isDriver ? "driver" : "rider",
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .setExpirationTime("2h")
    .sign(new TextEncoder().encode(secret));

  return Response.json({ token });
}
