import { NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/mongoose";
import Payout from "@/models/payout.model";
import User from "@/models/user.model";

const token = process.env.TELEGRAM_BOT_TOKEN;
const adminChatId = process.env.TELEGRAM_CHAT_ID;

async function telegramRequest(method: string, body: object) {
  if (!token) {
    throw new Error("TELEGRAM_BOT_TOKEN topilmadi");
  }

  const response = await fetch(
    `https://api.telegram.org/bot${token}/${method}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
  );

  const result = await response.json();

  if (!response.ok || !result.ok) {
    throw new Error(result.description || `Telegram ${method} xatosi`);
  }

  return result;
}

export async function POST(req: Request) {
  try {
    if (!token) {
      return NextResponse.json(
        { error: "TELEGRAM_BOT_TOKEN sozlanmagan" },
        { status: 500 },
      );
    }

    const body = await req.json();
    const callback = body.callback_query;

    // Faqat callback update'larini qabul qilamiz.
    if (!callback) {
      return NextResponse.json({ ok: true });
    }

    const data: string = callback.data || "";
    const messageId = callback.message?.message_id;
    const callbackChatId = callback.message?.chat?.id;

    // Callback'ga darhol javob beramiz.
    await telegramRequest("answerCallbackQuery", {
      callback_query_id: callback.id,
      text: "So'rov qabul qilindi. Tekshirilmoqda...",
    });

    // Payout xabari yuborilgan admin chatini tekshiramiz.
    if (
      !adminChatId ||
      !callbackChatId ||
      String(callbackChatId) !== String(adminChatId)
    ) {
      return NextResponse.json({ ok: true });
    }

    await connectToDatabase();

    let resultText = "";

    // =========================
    // PAYOUT PAID
    // =========================
    if (data.startsWith("paid_")) {
      const payoutId = data.slice("paid_".length);

      const session = await Payout.startSession();

      try {
        const paymentResult = await session.withTransaction(
          async (): Promise<"paid" | "not_found" | "insufficient_balance"> => {
            const payout = await Payout.findOne({
              _id: payoutId,
              status: "pending",
            }).session(session);

            if (!payout) {
              return "not_found";
            }

            const coinsToDeduct = Number(payout.miCoinsAmount);

            if (!Number.isFinite(coinsToDeduct) || coinsToDeduct <= 0) {
              throw new Error("Payout MI Coins miqdori noto'g'ri");
            }

            // Foydalanuvchining haqiqiy balansidan ayriladi.
            const userUpdate = await User.updateOne(
              {
                _id: payout.userId,
                miCredits: { $gte: coinsToDeduct },
              },
              {
                $inc: {
                  miCredits: -coinsToDeduct,
                },
              },
              { session },
            );

            if (userUpdate.modifiedCount !== 1) {
              return "insufficient_balance";
            }

            const payoutUpdate = await Payout.updateOne(
              {
                _id: payout._id,
                status: "pending",
              },
              {
                $set: {
                  status: "paid",
                  processedAt: new Date(),
                  paidAt: new Date(),
                },
              },
              { session },
            );

            if (payoutUpdate.modifiedCount !== 1) {
              throw new Error("Payout statusini yangilab bo'lmadi");
            }

            return "paid";
          },
        );

        if (paymentResult === "paid") {
          const payout = await Payout.findById(payoutId);

          resultText = payout
            ? `✅ TO'LANDI\n\n💵 Summa: $${Number(payout.amount).toFixed(2)}\n🪙 ${payout.miCoinsAmount} MI Coins balansdan ayrildi.`
            : "✅ Payout to'landi.";
        } else if (paymentResult === "insufficient_balance") {
          resultText =
            "⚠️ BALANS YETARLI EMAS\n\nPayout to'lanmadi. MI Coins balans o'zgartirilmadi.";
        } else {
          resultText = "⚠️ Payout allaqachon qayta ishlangan yoki topilmadi.";
        }
      } finally {
        await session.endSession();
      }
    }

    // =========================
    // PAYOUT REJECT
    // =========================
    else if (data.startsWith("reject_")) {
      const payoutId = data.slice("reject_".length);

      const payout = await Payout.findOneAndUpdate(
        {
          _id: payoutId,
          status: "pending",
        },
        {
          $set: {
            status: "failed",
            processedAt: new Date(),
            failureReason: "Admin tomonidan rad etildi",
          },
        },
        { new: true },
      );

      if (payout) {
        resultText = `❌ RAD ETILDI\n\n💵 Summa: $${Number(payout.amount).toFixed(2)}\n🪙 MI Coins balans o'zgartirilmadi.`;
      } else {
        resultText = "⚠️ Payout allaqachon qayta ishlangan yoki topilmadi.";
      }
    } else {
      return NextResponse.json({ ok: true });
    }

    // =========================
    // UPDATE TELEGRAM MESSAGE
    // =========================
    if (callbackChatId && messageId && resultText) {
      const originalText = callback.message?.text || "Payout so'rovi";

      await telegramRequest("editMessageText", {
        chat_id: callbackChatId,
        message_id: messageId,
        text: `${originalText}\n\n${resultText}`,
        reply_markup: {
          inline_keyboard: [],
        },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Payout Telegram Webhook Error:", error);

    return NextResponse.json(
      { error: "Payout webhook error" },
      { status: 500 },
    );
  }
}
