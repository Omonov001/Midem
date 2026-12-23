import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import mongoose from "mongoose";
import { randomUUID } from "crypto";

import { connectToDatabase } from "@/lib/mongoose";
import Game from "@/models/game.model";
import User from "@/models/user.model";
import Purchase from "@/models/purchase.model";

export const dynamic = "force-dynamic";

const MIDEM_COMMISSION = 20;

export async function POST(req: NextRequest) {
  const { userId: clerkId } = await auth();

  if (!clerkId) {
    return NextResponse.json({ error: "Tizimga kirmagansiz" }, { status: 401 });
  }

  let session: mongoose.ClientSession | null = null;

  try {
    const body = await req.json();
    const gameId = body?.gameId;

    if (
      typeof gameId !== "string" ||
      !mongoose.Types.ObjectId.isValid(gameId)
    ) {
      return NextResponse.json(
        { error: "O'yin ID noto'g'ri" },
        { status: 400 },
      );
    }

    await connectToDatabase();

    session = await mongoose.startSession();

    let result: {
      transactionId: string;
      amount: number;
      commission: number;
      developerShare: number;
      remainingBalance: number;
      gamesCount: number;
    } | null = null;

    await session.withTransaction(async () => {
      const game = await Game.findOne({
        _id: gameId,
        visibility: "public",
        request: "approved",
      }).session(session);

      if (!game) {
        throw new Error("GAME_NOT_FOUND");
      }

      if (game.priceType !== "paid") {
        throw new Error("GAME_NOT_PAID");
      }

      const price = game.miCreditsPrice;

      if (!Number.isSafeInteger(price) || price <= 0) {
        throw new Error("INVALID_GAME_PRICE");
      }

      const buyer = await User.findOne({
        clerkId,
      }).session(session);

      if (!buyer) {
        throw new Error("USER_NOT_FOUND");
      }

      if (buyer.isBanned) {
        throw new Error("USER_BANNED");
      }

      const alreadyPurchased = await Purchase.exists({
        buyerId: buyer._id,
        gameId: game._id,
      }).session(session);

      if (alreadyPurchased) {
        throw new Error("ALREADY_PURCHASED");
      }

      const developerId = String(game.developerId);

      const developer = mongoose.Types.ObjectId.isValid(developerId)
        ? await User.findById(developerId).session(session)
        : await User.findOne({ clerkId: developerId }).session(session);

      if (!developer) {
        throw new Error("DEVELOPER_NOT_FOUND");
      }

      if (developer._id.equals(buyer._id)) {
        throw new Error("CANNOT_BUY_OWN_GAME");
      }

      const commission = Math.floor((price * MIDEM_COMMISSION) / 100);
      const developerShare = price - commission;

      // Balans, xarid qilingan o'yin va gamesCount
      // bitta atomik operatsiyada yangilanadi.
      const updatedBuyer = await User.findOneAndUpdate(
        {
          _id: buyer._id,
          isBanned: { $ne: true },
          miCredits: { $gte: price },
          purchasedGames: { $ne: game._id },
        },
        {
          $inc: {
            miCredits: -price,
            gamesCount: 1,
          },
          $addToSet: {
            purchasedGames: game._id,
          },
        },
        {
          returnDocument: "after",
          session,
          runValidators: true,
        },
      );

      if (!updatedBuyer) {
        const freshBuyer = await User.findById(buyer._id).session(session);

        if (!freshBuyer || freshBuyer.miCredits < price) {
          throw new Error("INSUFFICIENT_BALANCE");
        }

        throw new Error("ALREADY_PURCHASED");
      }

      const transactionId = randomUUID();

      await Purchase.create(
        [
          {
            buyerId: buyer._id,
            gameId: game._id,
            developerId: developer._id,
            transactionId,
            amount: price,
            currency: "MIC",
            commission,
            developerShare,
            status: "paid",
            availableAt: new Date(),
          },
        ],
        { session },
      );

      result = {
        transactionId,
        amount: price,
        commission,
        developerShare,
        remainingBalance: updatedBuyer.miCredits,
        gamesCount: updatedBuyer.gamesCount,
      };
    });

    if (!result) {
      throw new Error("PURCHASE_FAILED");
    }

    return NextResponse.json({
      success: true,
      message: "O'yin muvaffaqiyatli xarid qilindi!",
      purchase: result,
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "";

    const mongoError = error as {
      code?: number;
      keyPattern?: Record<string, number>;
      keyValue?: Record<string, unknown>;
    };

    if (errorMessage === "GAME_NOT_FOUND") {
      return NextResponse.json(
        { error: "O'yin topilmadi yoki sotuvda emas" },
        { status: 404 },
      );
    }

    if (errorMessage === "GAME_NOT_PAID") {
      return NextResponse.json(
        { error: "Bu o'yin pullik emas" },
        { status: 400 },
      );
    }

    if (errorMessage === "INVALID_GAME_PRICE") {
      return NextResponse.json(
        { error: "O'yin narxi noto'g'ri" },
        { status: 400 },
      );
    }

    if (errorMessage === "USER_NOT_FOUND") {
      return NextResponse.json(
        { error: "Foydalanuvchi topilmadi" },
        { status: 404 },
      );
    }

    if (errorMessage === "USER_BANNED") {
      return NextResponse.json(
        { error: "Hisobingiz cheklangan" },
        { status: 403 },
      );
    }

    if (errorMessage === "DEVELOPER_NOT_FOUND") {
      return NextResponse.json(
        { error: "Dasturchi topilmadi" },
        { status: 404 },
      );
    }

    if (errorMessage === "CANNOT_BUY_OWN_GAME") {
      return NextResponse.json(
        { error: "O'z o'yiningizni sotib ololmaysiz" },
        { status: 400 },
      );
    }

    if (errorMessage === "ALREADY_PURCHASED") {
      return NextResponse.json(
        { error: "Bu o'yin sizda allaqachon mavjud" },
        { status: 409 },
      );
    }

    if (errorMessage === "INSUFFICIENT_BALANCE") {
      return NextResponse.json(
        { error: "MI Coins balansingiz yetarli emas" },
        { status: 400 },
      );
    }

    // MongoDB duplicate key xatosini aniqlash.
    if (mongoError.code === 11000) {
      console.error("PURCHASE DUPLICATE KEY:", {
        index: mongoError.keyPattern,
        value: mongoError.keyValue,
        message: errorMessage,
      });

      return NextResponse.json(
        {
          error: "Takroriy xarid aniqlandi",
          details: mongoError.keyPattern,
        },
        { status: 409 },
      );
    }

    if (errorMessage === "PURCHASE_FAILED") {
      return NextResponse.json(
        { error: "Xarid amalga oshmadi" },
        { status: 409 },
      );
    }

    console.error("Game purchase error:", error);

    return NextResponse.json(
      { error: "Xarid vaqtida server xatoligi yuz berdi" },
      { status: 500 },
    );
  } finally {
    if (session) {
      await session.endSession();
    }
  }
}
