import { NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { randomBytes, createHash } from "crypto";

import User from "@/models/user.model";
import PurchaseRequest from "@/models/payout-request.model";
import { CREDIT_PACKAGES } from "@/config/credit-packages";
import { connectToDatabase } from "@/lib/mongoose";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { error: "Tizimga kirmagansiz" },
        { status: 401 },
      );
    }

    const body = await req.json();
    const packageId = body?.packageId;

    if (typeof packageId !== "string" || !packageId) {
      return NextResponse.json({ error: "Paket tanlanmagan" }, { status: 400 });
    }

    const selectedPackage = CREDIT_PACKAGES.find(
      (item) => item.id === packageId && item.active,
    );

    if (!selectedPackage) {
      return NextResponse.json(
        { error: "Paket topilmadi yoki faol emas" },
        { status: 404 },
      );
    }

    await connectToDatabase();

    const user = await User.findOne({ clerkId: userId }).select(
      "clerkId username name email isBanned",
    );

    if (!user) {
      return NextResponse.json(
        { error: "MIDEM foydalanuvchisi topilmadi" },
        { status: 404 },
      );
    }

    if (user.isBanned) {
      return NextResponse.json(
        { error: "Hisobingiz cheklangan" },
        { status: 403 },
      );
    }

    // Clerk ma'lumotlarini olish
    const clerk = await clerkClient();
    const clerkUser = await clerk.users.getUser(userId);

    // Username ixtiyoriy
    const username =
      (clerkUser.username || user.username || "").trim() ||
      "Username kiritilmagan";

    // Email majburiy
    const email = (
      clerkUser.primaryEmailAddress?.emailAddress ||
      user.email ||
      ""
    ).trim();

    if (!email) {
      return NextResponse.json(
        { error: "Email profilingizda mavjud emas" },
        { status: 400 },
      );
    }

    // Emailni MongoDB bilan sinxronlash
    await User.updateOne(
      { clerkId: userId },
      {
        $set: {
          email,
          ...(username !== "Username kiritilmagan" ? { username } : {}),
        },
      },
    );

    const botUsername =
      process.env.TELEGRAM_STORE_BOT_USERNAME ||
      process.env.TELEGRAM_BOT_USERNAME;

    if (!botUsername) {
      return NextResponse.json(
        { error: "Telegram bot sozlanmagan" },
        { status: 500 },
      );
    }

    const rawToken = randomBytes(32).toString("hex");

    const startTokenHash = createHash("sha256").update(rawToken).digest("hex");

    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    const purchase = await PurchaseRequest.create({
      clerkId: user.clerkId,
      username,
      email,
      packageId: selectedPackage.id,
      credits: selectedPackage.credits,
      price: selectedPackage.price,
      currency: selectedPackage.currency,
      status: "waiting_telegram",
      startTokenHash,
      expiresAt,
    });

    return NextResponse.json({
      success: true,
      purchaseId: purchase._id.toString(),
      telegramUrl: `https://t.me/${botUsername}?start=${rawToken}`,
      expiresAt,
    });
  } catch (error) {
    console.error("MI Coins purchase xatosi:", error);

    return NextResponse.json(
      { error: "Buyurtma yaratishda xatolik" },
      { status: 500 },
    );
  }
}
