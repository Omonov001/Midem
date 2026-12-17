/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import { HeadObjectCommand } from "@aws-sdk/client-s3";

import Game from "@/models/game.model";
import User from "@/models/user.model";
import { connectToDatabase } from "@/lib/mongoose";
import { r2 } from "@/lib/r2";

const ALLOWED_ROLES = ["developer", "owner"];

// Maxsus developer ID
const SPECIAL_DEVELOPER_ID = "6b23d5d2b97dcafabddae080";

// O'yin hajmi limitlari
const DEFAULT_MAX_GAME_SIZE = 5 * 1024 * 1024 * 1024;
const SPECIAL_MAX_GAME_SIZE = 10 * 1024 * 1024 * 1024;

const LANGUAGES = ["uz", "ru", "en", "tr"] as const;

const LANG_FIELDS = [
  "title",
  "subtitle",
  "Maindescription",
  "description",
  "category",
  "availableLanguagesCount",
  "iconPreview",
  "screenshotPreviews",
  "whatsNew",
] as const;

const TECH_FIELDS = [
  "version",
  "downloadSize",
  "inGameSize",
  "developer",
  "releaseDate",
] as const;

function isObject(value: unknown): value is Record<string, any> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanString(value: unknown, maxLength = 2000): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export async function POST(req: Request) {
  try {
    // 1. Authentication
    const clerkUser = await currentUser();

    if (!clerkUser) {
      return NextResponse.json(
        { message: "Tizimga kirmagansiz!" },
        { status: 401 },
      );
    }

    await connectToDatabase();

    // 2. Database user
    const mongoUser = await User.findOne({
      clerkId: clerkUser.id,
    });

    if (!mongoUser) {
      return NextResponse.json(
        { message: "Foydalanuvchi topilmadi!" },
        { status: 404 },
      );
    }

    // 3. Ban protection
    if (mongoUser.isBanned) {
      return NextResponse.json(
        { message: "Hisobingiz bloklangan!" },
        { status: 403 },
      );
    }

    // 4. Role protection
    if (!ALLOWED_ROLES.includes(mongoUser.role)) {
      return NextResponse.json(
        { message: "O'yin yaratish uchun ruxsatingiz yo'q!" },
        { status: 403 },
      );
    }

    // 5. Developer-specific game size limit
    const MAX_GAME_SIZE =
      mongoUser._id.toString() === SPECIAL_DEVELOPER_ID
        ? SPECIAL_MAX_GAME_SIZE
        : DEFAULT_MAX_GAME_SIZE;

    // 6. Request body
    let body: unknown;

    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { message: "JSON ma'lumot noto'g'ri!" },
        { status: 400 },
      );
    }

    if (!isObject(body)) {
      return NextResponse.json(
        { message: "Yuborilgan ma'lumot noto'g'ri!" },
        { status: 400 },
      );
    }

    const {
      slug,
      platform,
      selectedOS,
      osDetails,
      visibility,
      priceType,
      miCreditsPrice,
      techData,
      langData,
    } = body;

    // 7. Slug validation
    if (
      typeof slug !== "string" ||
      slug.length > 100 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
    ) {
      return NextResponse.json(
        { message: "Slug noto'g'ri formatda!" },
        { status: 400 },
      );
    }

    // 8. Duplicate slug
    const existingGame = await Game.findOne({ slug }).lean();

    if (existingGame) {
      return NextResponse.json(
        { message: "Ushbu slug bilan o'yin mavjud!" },
        { status: 409 },
      );
    }

    // 9. Platform
    if (!["mobile", "pc", "both"].includes(platform)) {
      return NextResponse.json(
        { message: "Platform noto'g'ri!" },
        { status: 400 },
      );
    }

    // 10. Visibility
    if (!["public", "private"].includes(visibility)) {
      return NextResponse.json(
        { message: "Visibility noto'g'ri!" },
        { status: 400 },
      );
    }

    // 11. Price
    if (!["free", "paid"].includes(priceType)) {
      return NextResponse.json(
        { message: "Narx turi noto'g'ri!" },
        { status: 400 },
      );
    }

    let finalPrice = 0;

    if (priceType === "paid") {
      if (
        typeof miCreditsPrice !== "number" ||
        !Number.isSafeInteger(miCreditsPrice) ||
        miCreditsPrice <= 0
      ) {
        return NextResponse.json(
          { message: "MI Credits narxi musbat butun son bo'lishi kerak!" },
          { status: 400 },
        );
      }

      finalPrice = miCreditsPrice;
    }

    // 12. OS validation
    if (!isObject(selectedOS) || !isObject(osDetails)) {
      return NextResponse.json(
        { message: "OS ma'lumotlari noto'g'ri!" },
        { status: 400 },
      );
    }

    const selectedEntries = Object.entries(selectedOS);

    if (
      selectedEntries.length === 0 ||
      selectedEntries.length > 10 ||
      selectedEntries.some(
        ([key, value]) =>
          !/^[a-zA-Z0-9_-]{1,30}$/.test(key) || typeof value !== "boolean",
      )
    ) {
      return NextResponse.json(
        { message: "Tanlangan OS ma'lumotlari noto'g'ri!" },
        { status: 400 },
      );
    }

    const activeOS = selectedEntries
      .filter(([, enabled]) => enabled)
      .map(([os]) => os);

    if (activeOS.length === 0) {
      return NextResponse.json(
        { message: "Kamida bitta OS tanlang!" },
        { status: 400 },
      );
    }

    // 13. Verify R2 build ownership
    const ownerPrefix = `games/${mongoUser._id}/`;
    const finalOSDetails: Record<string, any> = {};

    for (const os of activeOS) {
      const detail = osDetails[os];

      if (!isObject(detail) || typeof detail.fileName !== "string") {
        return NextResponse.json(
          { message: `${os} uchun build fayli ko'rsatilmagan!` },
          { status: 400 },
        );
      }

      const fileKey = detail.fileName;

      if (
        !fileKey.startsWith(ownerPrefix) ||
        fileKey.includes("..") ||
        fileKey.startsWith("/") ||
        fileKey.length > 1024
      ) {
        return NextResponse.json(
          { message: `${os} build fayliga ruxsat yo'q!` },
          { status: 403 },
        );
      }

      const file = await r2.send(
        new HeadObjectCommand({
          Bucket: "midem-games",
          Key: fileKey,
        }),
      );

      if (
        typeof file.ContentLength !== "number" ||
        file.ContentLength <= 0 ||
        file.ContentLength > MAX_GAME_SIZE
      ) {
        return NextResponse.json(
          { message: `${os} build fayli hajmi noto'g'ri!` },
          { status: 400 },
        );
      }

      const requirements = isObject(detail.requirements)
        ? detail.requirements
        : {};

      finalOSDetails[os] = {
        fileName: fileKey,
        requirements: {
          os: cleanString(requirements.os, 100),
          cpu: cleanString(requirements.cpu, 200),
          gpu: cleanString(requirements.gpu, 200),
          ram: cleanString(requirements.ram, 100),
        },
      };
    }

    // 14. Technical data allowlist
    const finalTechData: Record<string, string> = {};

    if (isObject(techData)) {
      for (const field of TECH_FIELDS) {
        finalTechData[field] = cleanString(techData[field], 200);
      }
    }

    // 15. Language data
    if (!isObject(langData)) {
      return NextResponse.json(
        { message: "Til ma'lumotlari noto'g'ri!" },
        { status: 400 },
      );
    }

    const finalLangData: Record<string, any> = {};

    for (const language of LANGUAGES) {
      const languageData = langData[language];

      if (!isObject(languageData)) continue;

      const cleaned: Record<string, any> = {};

      for (const field of LANG_FIELDS) {
        const value = languageData[field];

        if (field === "screenshotPreviews" || field === "whatsNew") {
          cleaned[field] = Array.isArray(value)
            ? value
                .filter((item) => typeof item === "string")
                .slice(0, 20)
                .map((item) => item.slice(0, 2000))
            : [];
        } else if (field === "iconPreview") {
          cleaned[field] =
            typeof value === "string" ? value.slice(0, 2000) : null;
        } else if (field === "availableLanguagesCount") {
          cleaned[field] =
            typeof value === "number" &&
            Number.isSafeInteger(value) &&
            value >= 0
              ? value
              : 0;
        } else {
          cleaned[field] = cleanString(value, 5000);
        }
      }

      finalLangData[language] = cleaned;
    }

    // 16. Create game
    const newGame = await Game.create({
      slug,
      platform,
      selectedOS: Object.fromEntries(
        selectedEntries.map(([os, enabled]) => [os, enabled]),
      ),
      osDetails: finalOSDetails,
      visibility,
      priceType,
      miCreditsPrice: finalPrice,
      techData: finalTechData,
      langData: finalLangData,

      // Server-owned fields
      developerId: mongoUser._id,
      request: "requested",
      gameDownloads: 0,
    });

    return NextResponse.json(
      {
        success: true,
        message: "O'yin so'rovi muvaffaqiyatli saqlandi!",
        data: newGame,
      },
      { status: 201 },
    );
  } catch (error: unknown) {
    console.error("Create Game API Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Serverda xatolik yuz berdi!",
      },
      { status: 500 },
    );
  }
}
