import { NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDB from "@/lib/db";
import User from "@/models/user.model";
import crypto from "crypto";

function generateToken04(
  appID: number,
  userID: string,
  serverSecret: string,
  effectiveTimeInSeconds: number,
  payload = ""
) {
  const version = "04";
  const nonce = Math.floor(Math.random() * 2147483647);
  const createTime = Math.floor(Date.now() / 1000);
  const expireTime = createTime + effectiveTimeInSeconds;

  const jsonObject = {
    app_id: appID,
    user_id: userID,
    nonce,
    ctime: createTime,
    expire: expireTime,
    payload,
  };

  const jsonStr = JSON.stringify(jsonObject);

  const hash = crypto
    .createHmac("sha256", serverSecret)
    .update(jsonStr)
    .digest();

  const token = Buffer.concat([
    Buffer.from(version),
    hash,
    Buffer.from(jsonStr),
  ]).toString("base64");

  return token;
}

export async function POST(req: Request) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json(
      { message: "Unauthorized" },
      { status: 401 }
    );
  }

  const { roomId } = await req.json().catch(() => ({}));

  if (!roomId) {
    return NextResponse.json(
      { message: "RoomId missing" },
      { status: 400 }
    );
  }

  await connectDB();
  const vendor = await User.findOne({ videoKycRoomId: roomId, role: "vendor" }).select("_id").lean();
  if (!vendor) {
    return NextResponse.json({ message: "Invalid or expired room" }, { status: 404 });
  }

  const isVendor = vendor._id.toString() === session.user.id;
  const isAdmin = session.user.role === "admin";
  if (!isVendor && !isAdmin) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const appID = Number(process.env.ZEGO_APP_ID);
  const serverSecret = process.env.ZEGO_SERVER_SECRET;
  if (!Number.isInteger(appID) || !serverSecret) {
    return NextResponse.json({ message: "Video service is not configured" }, { status: 500 });
  }

  const token = generateToken04(
    appID,
    session.user.id,
    serverSecret,
    3600,
    roomId
  );

  return NextResponse.json({
    token,
    appID,
  });
}
