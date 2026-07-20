import { auth } from "@/auth";
import { SignJWT } from "jose";

export async function GET() {
  const session = await auth();
  const secret = process.env.SOCKET_AUTH_SECRET;
  if (!session?.user?.id || !secret) return new Response("Unauthorized", { status: 401 });

  const token = await new SignJWT({ userId: session.user.id })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(new TextEncoder().encode(secret));
  return Response.json({ token });
}
