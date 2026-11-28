import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import User from "@/models/user.model";
import { connectToDatabase } from "@/lib/mongoose";

export async function PATCH() {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { error: "Tizimga kirmagansiz" },
        { status: 401 },
      );
    }

    await connectToDatabase();

    const user = await User.findOneAndUpdate(
      { clerkId: userId },
      { $set: { lastSeen: new Date() } },
      { returnDocument: "after" },
    ).select("lastSeen");

    if (!user) {
      return NextResponse.json(
        { error: "Foydalanuvchi topilmadi" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      lastSeen: user.lastSeen,
    });
  } catch (error) {
    console.error("Heartbeat xatosi:", error);

    return NextResponse.json({ error: "Heartbeat xatosi" }, { status: 500 });
  }
}
