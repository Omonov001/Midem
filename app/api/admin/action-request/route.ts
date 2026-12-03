import { auth } from "@clerk/nextjs/server";
import { connectToDatabase } from "@/lib/mongoose";
import User from "@/models/user.model";
import Game from "@/models/game.model";
import { News } from "@/models/new.model";
import { NextResponse } from "next/server";

export async function PATCH(req: Request) {
  try {
    // 1. Authentication
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }

    await connectToDatabase();

    // 2. Database role check
    const user = await User.findOne({ clerkId: userId }).select(
      "role isBanned",
    );

    if (!user || user.isBanned) {
      return NextResponse.json(
        { success: false, message: "Access denied" },
        { status: 403 },
      );
    }

    // 3. Only Admin and Owner
    if (!["admin", "owner"].includes(user.role)) {
      return NextResponse.json(
        { success: false, message: "Permission denied" },
        { status: 403 },
      );
    }

    // 4. Validate request body
    const { targetId, targetType, action } = await req.json();

    if (
      !targetId ||
      !["games", "news"].includes(targetType) ||
      !["approve", "reject"].includes(action)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid request data" },
        { status: 400 },
      );
    }

    const newStatus = action === "approve" ? "approved" : "rejected";

    // 5. Update target
    const Model = targetType === "games" ? Game : News;

    const updated = await Model.findByIdAndUpdate(
      targetId,
      { $set: { request: newStatus } },
      { new: true, runValidators: true },
    );

    if (!updated) {
      return NextResponse.json(
        {
          success: false,
          message:
            targetType === "games" ? "O'yin topilmadi" : "Yangilik topilmadi",
        },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      message: `So'rov ${action === "approve" ? "tasdiqlandi" : "rad etildi"}!`,
    });
  } catch (error) {
    console.error("Action Request Error:", error);

    return NextResponse.json(
      { success: false, message: "Serverda xatolik yuz berdi" },
      { status: 500 },
    );
  }
}
