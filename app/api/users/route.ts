import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";

import User from "@/models/user.model";
import { connectToDatabase } from "@/lib/mongoose";

export async function GET() {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { error: "Tizimga kirmagansiz" },
        { status: 401 },
      );
    }

    await connectToDatabase();

    const actor = await User.findOne({ clerkId: userId }).select(
      "role isBanned",
    );

    if (!actor || actor.isBanned || !["admin", "owner"].includes(actor.role)) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 });
    }

    const users = await User.find({})
      .select("-__v")
      .sort({ createdAt: -1 })
      .lean();

    const responseUsers = users.map((user) => ({
      ...user,
      id: user._id.toString(),
      _id: user._id.toString(),
    }));

    return NextResponse.json(responseUsers, { status: 200 });
  } catch (error) {
    console.error("GET /api/users xatosi:", error);

    return NextResponse.json(
      { error: "Foydalanuvchilarni olishda xatolik" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { error: "Tizimga kirmagansiz" },
        { status: 401 },
      );
    }

    await connectToDatabase();

    const actor = await User.findOne({ clerkId: userId }).select(
      "role isBanned",
    );

    if (!actor || actor.isBanned || actor.role !== "owner") {
      return NextResponse.json(
        { error: "Faqat Owner ruxsatiga ega" },
        { status: 403 },
      );
    }

    const body = await request.json();

    if (
      typeof body.name !== "string" ||
      !body.name.trim() ||
      typeof body.email !== "string" ||
      !body.email.trim()
    ) {
      return NextResponse.json(
        { error: "Name va email majburiy" },
        { status: 400 },
      );
    }

    const newUser = await User.create({
      clerkId: `manual_${crypto.randomUUID()}`,
      name: body.name.trim(),
      email: body.email.trim().toLowerCase(),
      picture: typeof body.picture === "string" ? body.picture : "",
      role: "user",
    });

    const responseUser = {
      ...newUser.toObject(),
      id: newUser._id.toString(),
    };

    return NextResponse.json(responseUser, { status: 201 });
  } catch (error) {
    console.error("POST /api/users xatosi:", error);

    return NextResponse.json(
      { error: "Foydalanuvchi yaratishda xatolik" },
      { status: 500 },
    );
  }
}
