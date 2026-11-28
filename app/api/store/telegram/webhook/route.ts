import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";

import PurchaseRequest from "@/models/payout-request.model";
import { connectToDatabase } from "@/lib/mongoose";

export const dynamic = "force-dynamic";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[char];
  });
}

async function sendTelegramMessage(chatId: string, text: string) {
  const botToken = process.env.TELEGRAM_STORE_BOT_TOKEN;

  if (!botToken) {
    throw new Error("Telegram bot token sozlanmagan");
  }

  const response = await fetch(
    `https://api.telegram.org/bot${botToken}/sendMessage`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
      }),
    },
  );

  const result = await response.json();

  if (!response.ok || !result.ok) {
    throw new Error("Telegram xabar yuborilmadi");
  }
}

export async function POST(req: NextRequest) {
  try {
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
    const receivedSecret = req.headers.get("x-telegram-bot-api-secret-token");

    if (!secret || receivedSecret !== secret) {
      return NextResponse.json({ error: "Ruxsat berilmagan" }, { status: 401 });
    }

    const update = await req.json();
    const message = update?.message;

    if (
      !message ||
      message.chat?.type !== "private" ||
      typeof message.text !== "string"
    ) {
      return NextResponse.json({ ok: true });
    }

    const command = message.text.trim().split(/\s+/);
    const token = command[1];
    const telegramUser = message.from;

    if (
      !command[0].startsWith("/start") ||
      !token ||
      !/^[a-f0-9]{64}$/i.test(token) ||
      !telegramUser?.id
    ) {
      await sendTelegramMessage(
        String(message.chat.id),
        "MIDEM Store botiga xush kelibsiz! Buyurtmangizni tasdiqlash uchun MIDEM saytidan olingan maxsus havola orqali kiring.",
      );

      return NextResponse.json({ ok: true });
    }

    const adminChatId = process.env.TELEGRAM_ADMIN_CHAT_ID;

    if (!adminChatId) {
      throw new Error("Admin Telegram ID sozlanmagan");
    }

    await connectToDatabase();

    const tokenHash = createHash("sha256").update(token).digest("hex");

    const telegramUserId = String(telegramUser.id);

    let purchase = await PurchaseRequest.findOneAndUpdate(
      {
        startTokenHash: tokenHash,
        status: "waiting_telegram",
        expiresAt: { $gt: new Date() },
      },
      {
        $set: {
          status: "telegram_verified",
          telegramUserId,
          telegramUsername: telegramUser.username || null,
        },
      },
      {
        returnDocument: "after",
      },
    );

    // Telegram webhook qayta yuborilsa, shu foydalanuvchining
    // tasdiqlangan buyurtmasini qayta topamiz.
    if (!purchase) {
      purchase = await PurchaseRequest.findOne({
        startTokenHash: tokenHash,
        status: "telegram_verified",
        telegramUserId,
      });
    }

    if (!purchase) {
      await sendTelegramMessage(
        String(message.chat.id),
        "Buyurtma havolasi yaroqsiz, muddati tugagan yoki boshqa Telegram akkauntida ishlatilgan.",
      );

      return NextResponse.json({ ok: true });
    }

    if (!purchase.adminNotifiedAt) {
      const telegramUsername = telegramUser.username
        ? `@${escapeHtml(telegramUser.username)}`
        : "Username mavjud emas";

      const adminMessage = [
        "🛒 <b>Yangi MI Coins buyurtmasi!</b>",
        "",
        `👤 MIDEM username: <b>${escapeHtml(purchase.username)}</b>`,
        `📧 Email: ${escapeHtml(purchase.email)}`,
        `📱 Telegram: ${telegramUsername}`,
        `🆔 Telegram ID: <code>${telegramUserId}</code>`,
        "",
        `🪙 MI Coins: <b>${purchase.credits}</b>`,
        `💵 Narxi: <b>$${purchase.price}</b>`,
        `📦 Paket: <code>${escapeHtml(purchase.packageId)}</code>`,
        `🔖 Buyurtma ID: <code>${purchase._id.toString()}</code>`,
      ].join("\n");

      await sendTelegramMessage(adminChatId, adminMessage);

      await PurchaseRequest.updateOne(
        {
          _id: purchase._id,
          adminNotifiedAt: null,
        },
        {
          $set: {
            adminNotifiedAt: new Date(),
          },
        },
      );
    }

    await sendTelegramMessage(
      String(message.chat.id),
      "✅ Telegram akkauntingiz MIDEM buyurtmangizga muvaffaqiyatli bog'landi. Admin siz bilan bog'lanadi. To'lov tasdiqlangach, MI Coins hisobingizga qo'shiladi.",
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Telegram webhook xatosi:", error);

    return NextResponse.json({ error: "Webhook xatosi" }, { status: 500 });
  }
}
