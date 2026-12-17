import { NextResponse } from "next/server";
import { PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { auth } from "@clerk/nextjs/server";
import crypto from "crypto";

import { r2 } from "@/lib/r2";
import { connectToDatabase } from "@/lib/mongoose";
import User from "@/models/user.model";

// ============================================================
// LIMITS
// ============================================================

const SPECIAL_DEVELOPER_ID = "6b23d5d2b97dcafabddae080";

const DEFAULT_MAX_GAME_SIZE = 5 * 1024 * 1024 * 1024;
const SPECIAL_MAX_GAME_SIZE = 10 * 1024 * 1024 * 1024;

const MAX_IMAGE_SIZE = 20 * 1024 * 1024;

const ALLOWED_ROLES = ["developer", "admin", "owner"];

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
];

const ALLOWED_GAME_EXTENSIONS = [
  ".zip",
  ".rar",
  ".7z",
  ".tar",
  ".gz",
  ".tgz",
  ".exe",
  ".msi",
  ".apk",
  ".aab",
  ".dmg",
  ".pkg",
  ".deb",
  ".rpm",
  ".appimage",
  ".ipa",
  ".bin",
  ".sh",
  ".x86_64",
];

// ============================================================
// AUTHORIZATION
// ============================================================

async function getAuthorizedUser() {
  const { userId } = await auth();

  if (!userId) {
    return {
      error: NextResponse.json(
        { error: "Tizimga kirmagansiz!" },
        { status: 401 },
      ),
    };
  }

  await connectToDatabase();

  const mongoUser = await User.findOne({
    clerkId: userId,
  });

  if (!mongoUser) {
    return {
      error: NextResponse.json(
        { error: "Foydalanuvchi topilmadi!" },
        { status: 404 },
      ),
    };
  }

  if (!ALLOWED_ROLES.includes(mongoUser.role)) {
    return {
      error: NextResponse.json(
        { error: "Fayl yuklash uchun ruxsatingiz yo'q!" },
        { status: 403 },
      ),
    };
  }

  return { mongoUser };
}

// ============================================================
// HELPERS
// ============================================================

function sanitizeFileName(value: string) {
  const normalized = value.replace(/\\/g, "/");
  const baseName = normalized.split("/").pop() || "";

  return baseName
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}._()-]/gu, "_")
    .replace(/^\.+/, "")
    .slice(0, 150);
}

// ============================================================
// POST /api/upload
// ============================================================

export async function POST(req: Request) {
  try {
    const authResult = await getAuthorizedUser();

    if (authResult.error) {
      return authResult.error;
    }

    const { mongoUser } = authResult;

    // Developer-specific game size limit
    const MAX_GAME_SIZE =
      mongoUser._id.toString() === SPECIAL_DEVELOPER_ID
        ? SPECIAL_MAX_GAME_SIZE
        : DEFAULT_MAX_GAME_SIZE;

    const body = await req.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Fayl ma'lumotlari noto'g'ri!" },
        { status: 400 },
      );
    }

    const { fileName, fileType, fileSize } = body;

    if (
      typeof fileName !== "string" ||
      typeof fileType !== "string" ||
      typeof fileSize !== "number" ||
      !Number.isSafeInteger(fileSize) ||
      fileSize <= 0
    ) {
      return NextResponse.json(
        { error: "Fayl ma'lumotlari noto'g'ri!" },
        { status: 400 },
      );
    }

    const safeFileName = sanitizeFileName(fileName);
    const safeFileType = fileType.toLowerCase().trim();

    if (!safeFileName || !safeFileType || safeFileType.length > 150) {
      return NextResponse.json(
        { error: "Fayl nomi yoki turi noto'g'ri!" },
        { status: 400 },
      );
    }

    const isImage = ALLOWED_IMAGE_TYPES.includes(safeFileType);

    if (safeFileType.startsWith("image/") && !isImage) {
      return NextResponse.json(
        { error: "Bu rasm formati qo'llab-quvvatlanmaydi!" },
        { status: 415 },
      );
    }

    if (isImage && fileSize > MAX_IMAGE_SIZE) {
      return NextResponse.json(
        { error: "Rasm maksimal 20 MB bo'lishi mumkin!" },
        { status: 413 },
      );
    }

    if (!isImage && fileSize > MAX_GAME_SIZE) {
      return NextResponse.json(
        {
          error: `Game maksimal ${
            MAX_GAME_SIZE / (1024 * 1024 * 1024)
          } GB bo'lishi mumkin!`,
        },
        { status: 413 },
      );
    }

    if (!isImage) {
      const extension = safeFileName
        .slice(safeFileName.lastIndexOf("."))
        .toLowerCase();

      if (!ALLOWED_GAME_EXTENSIONS.includes(extension)) {
        return NextResponse.json(
          { error: "Bu fayl formati qo'llab-quvvatlanmaydi!" },
          { status: 415 },
        );
      }
    }

    const bucketName = isImage ? "midem-assets" : "midem-games";

    const folderPath = isImage ? "images" : "games";

    const fileKey = `${folderPath}/${mongoUser._id}/${crypto.randomUUID()}-${safeFileName}`;

    const command = new PutObjectCommand({
      Bucket: bucketName,
      Key: fileKey,
      ContentType: safeFileType,
      ContentLength: fileSize,
    });

    const uploadUrl = await getSignedUrl(r2, command, {
      expiresIn: 900,
    });

    return NextResponse.json({
      success: true,
      uploadUrl,
      fileKey,
      maxSize: isImage ? MAX_IMAGE_SIZE : MAX_GAME_SIZE,
    });
  } catch (error) {
    console.error("Upload error:", error);

    return NextResponse.json(
      { error: "Yuklash havolasini yaratishda xatolik!" },
      { status: 500 },
    );
  }
}

// ============================================================
// DELETE /api/upload
// ============================================================

export async function DELETE(req: Request) {
  try {
    const authResult = await getAuthorizedUser();

    if (authResult.error) {
      return authResult.error;
    }

    const { mongoUser } = authResult;

    const body = await req.json();
    const { fileKey } = body;

    if (
      typeof fileKey !== "string" ||
      !fileKey.startsWith("images/") ||
      fileKey.includes("..") ||
      fileKey.startsWith("/")
    ) {
      return NextResponse.json(
        { error: "Fayl kaliti noto'g'ri!" },
        { status: 400 },
      );
    }

    const isOwner = fileKey.startsWith(`images/${mongoUser._id}/`);

    const isAdmin = mongoUser.role === "admin" || mongoUser.role === "owner";

    if (!isOwner && !isAdmin) {
      return NextResponse.json(
        { error: "Bu faylni o'chirishga ruxsatingiz yo'q!" },
        { status: 403 },
      );
    }

    await r2.send(
      new DeleteObjectCommand({
        Bucket: "midem-assets",
        Key: fileKey,
      }),
    );

    return NextResponse.json({
      success: true,
      message: "Rasm o'chirildi!",
    });
  } catch (error) {
    console.error("Delete error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Rasmni R2 dan o'chirishda xatolik!",
      },
      { status: 500 },
    );
  }
}
