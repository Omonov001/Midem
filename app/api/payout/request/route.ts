import { NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import { connectToDatabase } from "@/lib/mongoose";
import User from "@/models/user.model";
import Payout from "@/models/payout.model";

const MIN_PAYOUT = 20_000;
const DEVELOPER_SHARE = 0.7;
const COINS_PER_DOLLAR = 200;

export async function POST(req: Request) {
  try {
    const clerkUser = await currentUser();

    if (!clerkUser) {
      return NextResponse.json(
        { message: "Tizimga kirmagansiz!" },
        { status: 401 },
      );
    }

    const { cardNumber, cardholderName, cardExpiry, country } =
      await req.json();

    if (!cardNumber || !cardholderName || !country) {
      return NextResponse.json(
        { message: "Bank ma'lumotlari to'liq emas!" },
        { status: 400 },
      );
    }

    const cleanCardNumber = String(cardNumber).replace(/\D/g, "");
    const normalizedCountry = String(country).toUpperCase();
    const isUzbekistan =
      normalizedCountry === "UZ" || normalizedCountry === "UZBEKISTAN";

    if (!/^\d{20}$/.test(cleanCardNumber)) {
      return NextResponse.json(
        {
          message: "Bank hisob raqami 20 xonali bo'lishi kerak!",
        },
        { status: 400 },
      );
    }

    if (!isUzbekistan && !/^\d{2}\/\d{2}$/.test(cardExpiry || "")) {
      return NextResponse.json(
        {
          message: "Xalqaro kartalar uchun amal qilish muddati kerak!",
        },
        { status: 400 },
      );
    }

    await connectToDatabase();

    const dbUser = await User.findOne({
      clerkId: clerkUser.id,
      role: "developer",
    });

    if (!dbUser) {
      return NextResponse.json(
        { message: "Developer topilmadi!" },
        { status: 404 },
      );
    }

    // Balans faqat tekshiriladi, undan hech narsa ayrilmaydi.
    const balance = Math.floor(dbUser.miCredits || 0);

    if (balance < MIN_PAYOUT) {
      return NextResponse.json(
        {
          message: `Minimal yechish summasi ${MIN_PAYOUT.toLocaleString("en-US")} MI Coins!`,
          balance,
          minimum: MIN_PAYOUT,
        },
        { status: 400 },
      );
    }

    // 70% developerga, 30% MIDEMga
    const developerCoins = Math.floor(balance * DEVELOPER_SHARE);
    const midemCoins = balance - developerCoins;

    // 100 MI Coins = $0.50
    const amount = Number((developerCoins / COINS_PER_DOLLAR).toFixed(2));

    // Faqat payout so'rovi yaratiladi.
    // MI Coins balansiga tegilmaydi.
    const payout = await Payout.create({
      userId: dbUser._id,
      amount,
      currency: "USD",
      status: "pending",
      method: "card",
      requestedAt: new Date(),
    });

    // Telegram bildirishnomasi
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (token && chatId) {
      const text =
        `💸 *Yangi Payout So'rovi*\n\n` +
        `👤 Developer: ${dbUser.name}\n` +
        `📧 Email: ${dbUser.email}\n` +
        `🪙 Joriy balans: ${balance.toLocaleString("en-US")} MI Coins\n` +
        `💰 Developer ulushi: ${developerCoins.toLocaleString("en-US")} MI Coins ($${amount.toFixed(2)})\n` +
        `🏦 MIDEM ulushi: ${midemCoins.toLocaleString("en-US")} MI Coins\n\n` +
        `🌍 Davlat: ${isUzbekistan ? "O'zbekiston" : "Xalqaro"}\n` +
        `🏦 Bank hisob raqami: \`${cleanCardNumber}\`\n` +
        (cardExpiry ? `📅 Muddat: ${cardExpiry}\n` : "") +
        `🧑 Hisob egasi: ${cardholderName}\n\n` +
        `⚠️ MI Coins hali ayirilmadi. Admin qo'lda ayiradi.\n\n` +
        `🆔 Payout ID: ${payout._id}`;

      try {
        const telegramResponse = await fetch(
          `https://api.telegram.org/bot${token}/sendMessage`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              chat_id: chatId,
              text,
              parse_mode: "Markdown",
              reply_markup: {
                inline_keyboard: [
                  [
                    {
                      text: "✅ To'landi",
                      callback_data: `paid_${payout._id}`,
                    },
                    {
                      text: "❌ Rad etish",
                      callback_data: `reject_${payout._id}`,
                    },
                  ],
                ],
              },
            }),
          },
        );

        if (!telegramResponse.ok) {
          console.error("Telegram API error:", await telegramResponse.text());
        }
      } catch (telegramError) {
        console.error("Telegram notification error:", telegramError);
      }
    }

    return NextResponse.json(
      {
        success: true,
        message: "Payout so'rovi yuborildi!",
        payoutId: payout._id,
        balanceUsed: balance,
        developerCoins,
        midemCoins,
        amount,
        currency: "USD",
      },
      { status: 201 },
    );
  } catch (error: unknown) {
    console.error("Payout Request Error:", error);

    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "Xatolik yuz berdi",
      },
      { status: 500 },
    );
  }
}
