import { connectToDatabase } from "@/lib/mongoose";
import Game from "@/models/game.model";
import { News } from "@/models/new.model";
import User from "@/models/user.model";
import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";

export async function GET() {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Tizimga kirmagansiz" },
        { status: 401 },
      );
    }

    await connectToDatabase();

    const actor = await User.findOne({ clerkId: userId }).select(
      "role isBanned",
    );

    if (!actor || actor.isBanned || !["admin", "owner"].includes(actor.role)) {
      return NextResponse.json(
        { success: false, message: "Ruxsat yo'q" },
        { status: 403 },
      );
    }

    const games = await Game.find({ request: "requested" })
      .populate({
        path: "developerId",
        model: User,
        select: "username name email _id",
      })
      .sort({ createdAt: -1 });

    const news = await News.find({ request: "requested" })
      .populate({
        path: "authorId",
        model: User,
        select: "username name email _id",
      })
      .sort({ createdAt: -1 });

    return NextResponse.json({ success: true, games, news });
  } catch (error) {
    console.error("GET Requests Error:", error);

    return NextResponse.json(
      { success: false, message: "Xatolik" },
      { status: 500 },
    );
  }
}
