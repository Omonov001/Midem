import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";

import { connectToDatabase } from "@/lib/mongoose";
import User from "@/models/user.model";
import { News } from "@/models/new.model";

export async function POST(req: Request) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Tizimga kirmagansiz" },
        { status: 401 },
      );
    }

    await connectToDatabase();

    const user = await User.findOne({ clerkId: userId }).select(
      "role isBanned name",
    );

    if (!user || user.isBanned || !["developer", "owner"].includes(user.role)) {
      return NextResponse.json(
        { success: false, message: "Ruxsat yo'q" },
        { status: 403 },
      );
    }

    const body = await req.json();
    const { slug, visibility, translations } = body;

    if (typeof slug !== "string" || !slug.trim() || !translations) {
      return NextResponse.json(
        { success: false, message: "Slug va translations majburiy!" },
        { status: 400 },
      );
    }

    const newNews = await News.create({
      slug: slug.trim(),
      author: user.name,
      visibility: visibility === "private" ? "private" : "public",
      translations,
    });

    return NextResponse.json({ success: true, data: newNews }, { status: 201 });
  } catch (error) {
    console.error("POST /api/news xatosi:", error);

    return NextResponse.json(
      { success: false, message: "Server xatoligi" },
      { status: 500 },
    );
  }
}
