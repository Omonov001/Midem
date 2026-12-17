import User from "@/models/user.model";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongoose";
import mongoose from "mongoose";
import { auth } from "@clerk/nextjs/server";

type Params = { params: Promise<{ id: string }> };

const ROLES = ["user", "admin", "owner", "developer"] as const;

// GET — foydalanuvchi faqat o'z ma'lumotini oladi
export async function GET(_: Request, { params }: Params) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { error: "Tizimga kirmagansiz" },
        { status: 401 },
      );
    }

    const { id } = await params;

    if (!id || id === "undefined" || id === "null") {
      return NextResponse.json(
        { error: "Foydalanuvchi ID si yuborilmadi" },
        { status: 400 },
      );
    }

    if (id !== userId) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 });
    }

    await connectToDatabase();

    const user = await User.findOne({ clerkId: userId }).select(
      "name email miCredits role clerkId",
    );

    if (!user) {
      return NextResponse.json(
        { error: "Foydalanuvchi topilmadi" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      id: user._id.toString(),
      clerkId: user.clerkId,
      name: user.name,
      email: user.email,
      miCredits: user.miCredits ?? 0,
      role: user.role,
    });
  } catch (error) {
    console.error("GET /api/users/[id] xatosi:", error);

    return NextResponse.json({ error: "Server xatoligi" }, { status: 500 });
  }
}

// PATCH — vakolatli Admin yoki Owner
export async function PATCH(_: Request, { params }: Params) {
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

    if (!actor || actor.isBanned) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 });
    }

    if (actor.role !== "owner" && actor.role !== "admin") {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 });
    }

    const { id } = await params;

    if (!id || id === "undefined" || id === "null") {
      return NextResponse.json(
        { error: "Foydalanuvchi ID si yuborilmadi" },
        { status: 400 },
      );
    }

    const body = await _.json();

    const filter = mongoose.Types.ObjectId.isValid(id)
      ? { _id: id }
      : { clerkId: id };

    const target = await User.findOne(filter).select("role isBanned clerkId");

    if (!target) {
      return NextResponse.json(
        { error: "Foydalanuvchi topilmadi" },
        { status: 404 },
      );
    }

    // Admin Owner yoki boshqa Admin'ni boshqara olmaydi
    if (
      actor.role === "admin" &&
      (target.role === "owner" || target.role === "admin")
    ) {
      return NextResponse.json(
        { error: "Bu foydalanuvchini boshqarish mumkin emas" },
        { status: 403 },
      );
    }

    const allowedFields: Record<string, unknown> = {};

    // ROLE — Owner va Admin tomonidan o'zgartiriladi
    if (body.role !== undefined) {
      if (!ROLES.includes(body.role)) {
        return NextResponse.json({ error: "Noto'g'ri role" }, { status: 400 });
      }

      // Hech kim boshqa Owner'ning role'ini o'zgartira olmaydi
      if (target.role === "owner") {
        return NextResponse.json(
          { error: "Owner role'ini o'zgartirish mumkin emas" },
          { status: 403 },
        );
      }

      // Admin boshqa Admin tayinlay olmaydi
      if (actor.role === "admin" && body.role === "admin") {
        return NextResponse.json(
          { error: "Admin yangi Admin tayinlay olmaydi" },
          { status: 403 },
        );
      }

      // Admin Owner tayinlay olmaydi
      if (actor.role === "admin" && body.role === "owner") {
        return NextResponse.json(
          { error: "Admin Owner tayinlay olmaydi" },
          { status: 403 },
        );
      }

      allowedFields.role = body.role;
    }

    // BAN
    if (body.isBanned !== undefined) {
      if (typeof body.isBanned !== "boolean") {
        return NextResponse.json(
          { error: "isBanned boolean bo'lishi kerak" },
          { status: 400 },
        );
      }

      if (target.role === "owner") {
        return NextResponse.json(
          { error: "Owner'ni ban qilish mumkin emas" },
          { status: 403 },
        );
      }

      allowedFields.isBanned = body.isBanned;
    }

    if (Object.keys(allowedFields).length === 0) {
      return NextResponse.json(
        { error: "Yangilanadigan ma'lumot topilmadi" },
        { status: 400 },
      );
    }

    const updatedUser = await User.findOneAndUpdate(
      filter,
      { $set: allowedFields },
      {
        returnDocument: "after",
        runValidators: true,
      },
    );

    if (!updatedUser) {
      return NextResponse.json(
        { error: "Foydalanuvchi topilmadi" },
        { status: 404 },
      );
    }

    return NextResponse.json(
      {
        ...updatedUser.toObject(),
        id: updatedUser._id.toString(),
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("PATCH /api/users/[id] xatosi:", error);

    return NextResponse.json({ error: "Server xatoligi" }, { status: 500 });
  }
}

// DELETE — faqat Owner, Owner hisobini o'chirish taqiqlangan
export async function DELETE(_: Request, { params }: Params) {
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

    const { id } = await params;

    if (!id || id === "undefined" || id === "null") {
      return NextResponse.json(
        { error: "Foydalanuvchi ID si yuborilmadi" },
        { status: 400 },
      );
    }

    const filter = mongoose.Types.ObjectId.isValid(id)
      ? { _id: id }
      : { clerkId: id };

    const target = await User.findOne(filter).select("role clerkId");

    if (!target) {
      return NextResponse.json(
        { error: "Foydalanuvchi topilmadi" },
        { status: 404 },
      );
    }

    if (target.role === "owner") {
      return NextResponse.json(
        { error: "Owner hisobini o'chirish mumkin emas" },
        { status: 403 },
      );
    }

    const deletedUser = await User.findOneAndDelete(filter);

    if (!deletedUser) {
      return NextResponse.json(
        { error: "Foydalanuvchi topilmadi" },
        { status: 404 },
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Foydalanuvchi o'chirildi",
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("DELETE /api/users/[id] xatosi:", error);

    return NextResponse.json({ error: "Server xatoligi" }, { status: 500 });
  }
}
