/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import mongoose from "mongoose";

import { connectToDatabase } from "@/lib/mongoose";
import { r2 } from "@/lib/r2";
import Game from "@/models/game.model";
import User from "@/models/user.model";

export const dynamic = "force-dynamic";

const DOWNLOAD_EXPIRY = 300;

export async function POST(req: NextRequest) {
  try {
    // 1. Clerk authentication
    const { userId: clerkId } = await auth();

    if (!clerkId) {
      return NextResponse.json(
        { error: "Avval tizimga kiring!" },
        { status: 401 },
      );
    }

    // 2. Request validation
    const body = await req.json();

    const { gameId, osKey } = body ?? {};

    if (
      typeof gameId !== "string" ||
      !mongoose.Types.ObjectId.isValid(gameId) ||
      typeof osKey !== "string" ||
      !/^[a-zA-Z0-9_-]{1,32}$/.test(osKey)
    ) {
      return NextResponse.json(
        { error: "So'rov ma'lumotlari noto'g'ri!" },
        { status: 400 },
      );
    }

    // 3. Database connection
    await connectToDatabase();

    // 4. User verification
    const user = await User.findOne({ clerkId }).select(
      "_id isBanned purchasedGames",
    );

    if (!user) {
      return NextResponse.json(
        { error: "Foydalanuvchi topilmadi!" },
        { status: 404 },
      );
    }

    if (user.isBanned) {
      return NextResponse.json(
        { error: "Hisobingiz cheklangan!" },
        { status: 403 },
      );
    }

    // 5. Game verification
    const game = await Game.findOne({
      _id: gameId,
      visibility: "public",
      request: "approved",
    });

    if (!game) {
      return NextResponse.json(
        { error: "O'yin topilmadi yoki mavjud emas!" },
        { status: 404 },
      );
    }

    // 6. OS verification
    const selectedOS = game.selectedOS as Record<string, boolean>;

    if (selectedOS?.[osKey] !== true) {
      return NextResponse.json(
        { error: "Bu operatsion tizim qo'llab-quvvatlanmaydi!" },
        { status: 400 },
      );
    }

    // 7. Get file key ONLY from MongoDB
    const osDetails = game.osDetails as any;

    const osDetail =
      typeof osDetails?.get === "function"
        ? osDetails.get(osKey)
        : osDetails?.[osKey];

    const fileName = osDetail?.fileName;

    if (
      typeof fileName !== "string" ||
      !fileName.trim() ||
      fileName.length > 1024 ||
      fileName.startsWith("/") ||
      fileName.includes("\\") ||
      fileName.split("/").some((part: string) => part === "..") ||
      /[\u0000-\u001f\u007f]/.test(fileName)
    ) {
      return NextResponse.json(
        { error: "O'yin fayli topilmadi yoki noto'g'ri!" },
        { status: 404 },
      );
    }

    // 8. Purchase verification
    if (game.priceType === "paid") {
      const hasPurchased = user.purchasedGames.some(
        (purchasedGameId: any) => String(purchasedGameId) === String(game._id),
      );

      if (!hasPurchased) {
        return NextResponse.json(
          {
            error: "Yuklab olish uchun avval o'yinni sotib oling!",
          },
          { status: 403 },
        );
      }
    }

    // 9. R2 configuration
    const bucket = process.env.R2_BUCKET_NAME;

    if (!bucket) {
      console.error("R2_BUCKET_NAME is missing");

      return NextResponse.json(
        { error: "Server sozlamalarida xatolik!" },
        { status: 500 },
      );
    }

    // 10. Generate signed URL
    const downloadName = fileName.split("/").pop() || "game-download";

    const command = new GetObjectCommand({
      Bucket: bucket,
      Key: fileName,
      ResponseContentDisposition: `attachment; filename*=UTF-8''${encodeURIComponent(downloadName)}`,
    });

    const downloadUrl = await getSignedUrl(r2, command, {
      expiresIn: DOWNLOAD_EXPIRY,
    });

    return NextResponse.json(
      {
        success: true,
        downloadUrl,
        fileName: downloadName,
      },
      {
        headers: {
          "Cache-Control": "private, no-store, max-age=0",
        },
      },
    );
  } catch (error) {
    console.error("R2 Download Error:", error);

    return NextResponse.json(
      { error: "Yuklab olishda server xatoligi yuz berdi!" },
      { status: 500 },
    );
  }
}
