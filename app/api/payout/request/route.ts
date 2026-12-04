import { NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import { connectToDatabase } from "@/lib/mongoose";
import User from "@/models/user.model";
import Payout from "@/models/payout.model";

const MIN_PAYOUT = 20_000;
const DEVELOPER_SHARE = 0.7;
const COINS_PER_DOLLAR = 200;

export async function POST(req: Request) {
  let createdPayoutId: string | null = null;

  try {
    const clerkUser = await currentUser();

    if (!clerkUser) {
      return NextResponse.json(
        { message: "Tizimga kirmagansiz!" },
        { status: 401 },
      );
    }

    const { miCoinsAmount, cardNumber, cardholderName, cardExpiry, country } =
      await req.json();

    // Telegram konfiguratsiyasi
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (!token || !chatId) {
      return NextResponse.json(
        { message: "Payout xizmati hozircha mavjud emas!" },
        { status: 503 },
      );
    }

    // MI Coins miqdorini tekshirish
    const requestedCoins = Number(miCoinsAmount);

    if (!Number.isSafeInteger(requestedCoins) || requestedCoins < MIN_PAYOUT) {
      return NextResponse.json(
        {
          message: `Minimal payout ${MIN_PAYOUT.toLocaleString("en-US")} MI Coins!`,
          minimum: MIN_PAYOUT,
        },
        { status: 400 },
      );
    }

    // Bank ma'lumotlarini tekshirish
    if (!cardNumber || !cardholderName || !country) {
      return NextResponse.json(
        { message: "Bank ma'lumotlari to'liq emas!" },
        { status: 400 },
      );
    }

    const cleanCardNumber = String(cardNumber).replace(/\D/g, "");
    const cleanCardholderName = String(cardholderName).trim();
    const normalizedCountry = String(country).trim().toUpperCase();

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

    if (cleanCardholderName.length < 2 || cleanCardholderName.length > 100) {
      return NextResponse.json(
        { message: "Hisob egasining ismini tekshiring!" },
        { status: 400 },
      );
    }

    if (
      !isUzbekistan &&
      !/^(0[1-9]|1[0-2])\/\d{2}$/.test(String(cardExpiry || ""))
    ) {
      return NextResponse.json(
        {
          message: "Xalqaro kartalar uchun amal qilish muddati kerak (MM/YY)!",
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

    const balance = Math.floor(Number(dbUser.miCredits || 0));

    if (!Number.isSafeInteger(balance) || balance < 0) {
      return NextResponse.json(
        { message: "Developer balansi noto'g'ri!" },
        { status: 400 },
      );
    }

    if (requestedCoins > balance) {
      return NextResponse.json(
        {
          message: "So'ralgan MI Coins balansingizdan ko'p!",
          balance,
        },
        { status: 400 },
      );
    }

    // Bitta developerda faqat bitta faol payout bo'lishi mumkin.
    const existingPayout = await Payout.exists({
      userId: dbUser._id,
      status: { $in: ["pending", "processing"] },
    });

    if (existingPayout) {
      return NextResponse.json(
        {
          message: "Sizda hali yakunlanmagan payout so'rovi mavjud!",
        },
        { status: 409 },
      );
    }

    // Tanlangan miqdordan 70/30 hisoblash
    const developerCoins = Math.floor(requestedCoins * DEVELOPER_SHARE);

    const midemCoins = requestedCoins - developerCoins;

    // 100 MI Coins = $0.50
    // 200 MI Coins = $1
    const amount = Number((developerCoins / COINS_PER_DOLLAR).toFixed(2));

    // Bank rekvizitlari bu hujjatga yozilmaydi.
    const payout = await Payout.create({
      userId: dbUser._id,
      miCoinsAmount: requestedCoins,
      developerCoins,
      midemCoins,
      amount,
      currency: "USD",
      status: "pending",
      method: "card",
      requestedAt: new Date(),
    });

    createdPayoutId = String(payout._id);

    // To'liq bank raqami faqat private Telegram chatga yuboriladi.
    const lastFour = cleanCardNumber.slice(-4);

    const telegramText =
      `💸 YANGI PAYOUT SO'ROVI\n\n` +
      `👤 Developer: ${dbUser.name || "Noma'lum"}\n` +
      `📧 Email: ${dbUser.email || "Noma'lum"}\n\n` +
      `🪙 Tanlangan miqdor: ${requestedCoins.toLocaleString("en-US")} MI Coins\n` +
      `💰 Developer ulushi: ${developerCoins.toLocaleString("en-US")} MI Coins\n` +
      `💵 Taxminiy payout: $${amount.toFixed(2)}\n` +
      `🏦 MIDEM ulushi: ${midemCoins.toLocaleString("en-US")} MI Coins\n\n` +
      `🌍 Davlat: ${isUzbekistan ? "O'zbekiston" : normalizedCountry}\n` +
      `🏦 Bank hisob raqami: ${cleanCardNumber}\n` +
      (cardExpiry ? `📅 Muddat: ${String(cardExpiry)}\n` : "") +
      `🧑 Hisob egasi: ${cleanCardholderName}\n\n` +
      `🔒 Boshqa joylarda faqat oxirgi 4 raqam: ${lastFour}\n` +
      `⚠️ MI Coins hali balansdan ayrilmadi.\n` +
      `🆔 Payout ID: ${payout._id}`;

    const telegramResponse = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          chat_id: chatId,
          text: telegramText,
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

    const telegramResult = await telegramResponse.json();

    if (!telegramResponse.ok || !telegramResult.ok) {
      throw new Error("Telegram bildirishnomasini yuborib bo'lmadi!");
    }

    return NextResponse.json(
      {
        success: true,
        message: "Payout so'rovi yuborildi!",
        payoutId: String(payout._id),

        miCoinsAmount: requestedCoins,
        developerCoins,
        midemCoins,

        amount,
        currency: "USD",

        // Bank raqamining faqat oxirgi 4 raqami qaytariladi.
        bankLastFour: lastFour,

        // Balans o'zgarmadi.
        balance,
      },
      { status: 201 },
    );
  } catch (error: unknown) {
    console.error("Payout Request Error:", error);

    // Telegramga yuborish muvaffaqiyatsiz bo'lsa,
    // yaratilgan payout yozuvini tozalashga harakat qilamiz.
    if (createdPayoutId) {
      try {
        await Payout.deleteOne({ _id: createdPayoutId });
      } catch (deleteError) {
        console.error("Payout cleanup error:", deleteError);
      }
    }

    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "Xatolik yuz berdi!",
      },
      { status: 500 },
    );
  }
}
