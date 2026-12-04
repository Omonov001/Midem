import { NextResponse } from "next/server";
import { createHash } from "crypto";

import { connectToDatabase } from "@/lib/mongoose";
import Payout from "@/models/payout.model";
import User from "@/models/user.model";
import PurchaseRequest from "@/models/payout-request.model";

const token =
  process.env.TELEGRAM_STORE_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN;

const adminChatId = process.env.TELEGRAM_ADMIN_CHAT_ID;

async function sendTelegramMessage(chatId: string | number, text: string) {
  if (!token) throw new Error("Telegram bot token topilmadi");

  const response = await fetch(
    `https://api.telegram.org/bot${token}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
      }),
    },
  );

  const result = await response.json();

  if (!result.ok) {
    throw new Error(result.description || "Telegram xatosi");
  }

  return result;
}

export async function POST(req: Request) {
  try {
    if (!token) {
      return NextResponse.json(
        { error: "Telegram token sozlanmagan" },
        { status: 500 },
      );
    }

    const body = await req.json();

    await connectToDatabase();

    // =========================
    // /START COMMAND
    // =========================
    const message = body.message;
    const text: string = message?.text || "";
    const chatId = message?.chat?.id;
    const telegramUser = message?.from;

    if (message && chatId && text.startsWith("/start")) {
      const match = text.match(/^\/start(?:@\w+)?(?:\s+(.+))?$/);
      const startToken = match?.[1]?.trim();

      // Oddiy /start
      if (!startToken) {
        await sendTelegramMessage(
          chatId,
          `👋 <b>MIDEM Store</b> botiga xush kelibsiz!

Bu bot orqali MIDEM MI Coins xarid so'rovlarini tasdiqlashingiz mumkin.

🛒 Xarid qilish uchun:
1. MIDEM saytiga kiring.
2. MI Coins miqdorini tanlang.
3. Telegram orqali tasdiqlang.

🌐 https://midem.uz`,
        );

        return NextResponse.json({ ok: true });
      }

      // TOKEN HASH
      const startTokenHash = createHash("sha256")
        .update(startToken)
        .digest("hex");

      const purchase = await PurchaseRequest.findOneAndUpdate(
        {
          startTokenHash,
          status: "waiting_telegram",
          expiresAt: { $gt: new Date() },
        },
        {
          $set: {
            status: "telegram_verified",
            telegramUserId: String(telegramUser.id),
            telegramUsername: telegramUser.username || null,
          },
        },
        { new: true },
      );

      if (!purchase) {
        await sendTelegramMessage(
          chatId,
          `⚠️ <b>Xarid so'rovi topilmadi yoki muddati tugagan.</b>

MIDEM saytiga qaytib, yangi xarid so'rovi yarating.`,
        );

        return NextResponse.json({ ok: true });
      }

      await sendTelegramMessage(
        chatId,
        `✅ <b>Telegram muvaffaqiyatli tasdiqlandi!</b>

🪙 Miqdor: ${purchase.credits} MI Coins
💵 Narx: $${purchase.price}

Admin siz bilan bog'lanadi. To'lov amalga oshirilgach, MI Coins hisobingizga qo'shiladi.

🌐 https://midem.uz`,
      );

      // ADMIN NOTIFICATION
      if (adminChatId && !purchase.adminNotifiedAt) {
        await sendTelegramMessage(
          adminChatId,
          `🛒 <b>Yangi MI Coins xarid so'rovi!</b>

👤 Username: ${purchase.username || "Kiritilmagan"}
📧 Email: ${purchase.email}
🆔 Clerk ID: ${purchase.clerkId}

🪙 MI Coins: ${purchase.credits}
💵 Narx: $${purchase.price}

📱 Telegram ID: ${telegramUser.id}
🔗 Telegram: ${telegramUser.username ? `@${telegramUser.username}` : "Username yo'q"}

📦 Package: ${purchase.packageId}`,
        );

        await PurchaseRequest.updateOne(
          { _id: purchase._id },
          { $set: { adminNotifiedAt: new Date() } },
        );
      }

      return NextResponse.json({ ok: true });
    }

    // =========================
    // PAYOUT CALLBACKS
    // =========================
    const callback = body.callback_query;

    if (!callback) {
      return NextResponse.json({ ok: true });
    }

    const data: string = callback.data || "";
    const messageId = callback.message?.message_id;
    const callbackChatId = callback.message?.chat?.id;

    let resultText = "";

    // =========================
    // PAYOUT PAID
    // =========================
    if (data.startsWith("paid_")) {
      const payoutId = data.replace("paid_", "");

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

            // Faqat haqiqiy miCredits balansidan ayriladi.
            const userUpdate = await User.updateOne(
              {
                _id: payout.userId,
                miCredits: { $gte: coinsToDeduct },
              },
              {
                $inc: { miCredits: -coinsToDeduct },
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
            ? `✅ To'landi — $${Number(payout.amount).toFixed(2)}. ${payout.miCoinsAmount} MI Coins balansdan ayrildi.`
            : "✅ Payout to'landi.";
        } else if (paymentResult === "insufficient_balance") {
          resultText =
            "⚠️ Foydalanuvchining MI Coins balansi yetarli emas. Payout to'lanmadi.";
        } else {
          resultText = "⚠️ Payout allaqachon qayta ishlangan yoki topilmadi.";
        }
      } finally {
        await session.endSession();
      }
    }

    // =========================
    // PAYOUT REJECTED
    // =========================
    else if (data.startsWith("reject_")) {
      const payoutId = data.replace("reject_", "");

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
        // Reject qilinganda balans o'zgarmaydi.
        resultText = `❌ Rad etildi — $${Number(payout.amount).toFixed(2)}. MI Coins balans o'zgartirilmadi.`;
      } else {
        resultText = "⚠️ Payout allaqachon qayta ishlangan yoki topilmadi.";
      }
    }

    // =========================
    // UPDATE TELEGRAM MESSAGE
    // =========================
    if (callbackChatId && messageId && resultText) {
      const originalText = callback.message?.text || "Payout so'rovi";

      await fetch(`https://api.telegram.org/bot${token}/editMessageText`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: callbackChatId,
          message_id: messageId,
          text: `${originalText}\n\n${resultText}`,
        }),
      });

      await fetch(
        `https://api.telegram.org/bot${token}/editMessageReplyMarkup`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: callbackChatId,
            message_id: messageId,
            reply_markup: { inline_keyboard: [] },
          }),
        },
      );
    }

    await fetch(`https://api.telegram.org/bot${token}/answerCallbackQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        callback_query_id: callback.id,
        text: resultText || "Qabul qilindi",
      }),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Telegram Webhook Error:", error);

    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}
