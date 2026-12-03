import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongoose";
import User from "@/models/user.model";
import Game from "@/models/game.model";

export async function GET() {
  try {
    // 1. Authentication
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await connectToDatabase();

    // 2. Role check
    const user = await User.findOne({ clerkId: userId })
      .select("role isBanned")
      .lean();

    if (!user || user.isBanned) {
      return NextResponse.json({ message: "Access denied" }, { status: 403 });
    }

    if (!["developer", "owner"].includes(user.role)) {
      return NextResponse.json(
        { message: "Permission denied" },
        { status: 403 },
      );
    }

    // 3. Fetch games
    const games = await Game.find({}).sort({ createdAt: -1 }).lean();

    return NextResponse.json(games, { status: 200 });
  } catch (error) {
    console.error("GET /api/developer/games ERROR:", error);

    return NextResponse.json(
      { message: "Serverda xatolik yuz berdi" },
      { status: 500 },
    );
  }
}
