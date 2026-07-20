import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";
import { auth } from "@/auth";
import axios from "axios";

function haversineKm(a: [number, number], b: [number, number]) {
  const [lon1, lat1] = a;
  const [lon2, lat2] = b;
  const radians = Math.PI / 180;
  const dLat = (lat2 - lat1) * radians;
  const dLon = (lon2 - lon1) * radians;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * radians) * Math.cos(lat2 * radians) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

export async function POST(req: Request) {
  await connectDb();

  const session = await auth();
  if (!session?.user?.id)
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const body = await req.json();

  const {
    driverId,
    vehicleId,
    pickupAddress,
    dropAddress,
    pickupLocation,
    dropLocation,
    fare,
    mobileNumber, // This is user's mobile number from frontend
  } = body;

  if (
    !driverId ||
    !vehicleId ||
    !pickupLocation?.coordinates ||
    !dropLocation?.coordinates
  ) {
    return NextResponse.json(
      { message: "Missing required fields" },
      { status: 400 }
    );
  }

  const pickupCoordinates = pickupLocation.coordinates;
  const dropCoordinates = dropLocation.coordinates;
  const validCoordinates = [pickupCoordinates, dropCoordinates].every((coordinates) =>
    Array.isArray(coordinates) && coordinates.length === 2 &&
    coordinates.every((value: unknown) => typeof value === "number" && Number.isFinite(value)) &&
    coordinates[0] >= -180 && coordinates[0] <= 180 &&
    coordinates[1] >= -90 && coordinates[1] <= 90
  );
  if (!validCoordinates || typeof fare !== "number" || !Number.isFinite(fare) || fare < 0) {
    return NextResponse.json({ message: "Invalid fare or location data" }, { status: 400 });
  }

  const vehicle = await Vehicle.findById(vehicleId).select("baseFare pricePerKm");
  if (!vehicle || typeof vehicle.baseFare !== "number" || typeof vehicle.pricePerKm !== "number") {
    return NextResponse.json({ message: "Vehicle pricing unavailable" }, { status: 400 });
  }

  const straightLineKm = haversineKm(pickupCoordinates, dropCoordinates);
  const minPlausibleFare = Math.round(vehicle.baseFare + straightLineKm * vehicle.pricePerKm);
  if (fare < minPlausibleFare * 0.9) {
    return NextResponse.json({ message: "Invalid fare for this route" }, { status: 400 });
  }

  // Get driver's mobile number from database
  const driver = await User.findById(driverId).select("mobileNumber");
  
  if (!driver) {
    return NextResponse.json(
      { message: "Driver not found" },
      { status: 404 }
    );
  }

  // Prevent duplicate active booking
  const existing = await Booking.findOne({
    user: session.user.id,
    status: {
      $in: ["requested", "awaiting_payment", "confirmed", "started"],
    },
  });

  if (existing) {
    return NextResponse.json({ success: true, booking: existing });
  }

  const booking = await Booking.create({
    user: session.user.id,
    driver: driverId,
    vehicle: vehicleId,
    pickupAddress,
    dropAddress,
    pickupLocation,
    dropLocation,
    fare,
    userMobileNumber: mobileNumber, // Mobile number from frontend (user's)
    driverMobileNumber: driver.mobileNumber, // Mobile number from database (driver's)
    status: "requested",
  });
  
  const socketServerUrl = process.env.SOCKET_SERVER_INTERNAL_URL || process.env.NEXT_PUBLIC_SOCKET_SERVER;
  const socketSecret = process.env.INTERNAL_EMIT_SECRET;
  if (!socketServerUrl || !socketSecret) throw new Error("Socket bridge configuration is missing");
  await axios.post(
    `${socketServerUrl}/emit`,
    {
      userId: driverId,
      event: "new-booking",
      data: booking,
    },
    { headers: { "x-internal-secret": socketSecret } }
  );

  return NextResponse.json({ success: true, booking });
}
