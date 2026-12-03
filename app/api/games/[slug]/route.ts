/* eslint-disable @typescript-eslint/no-explicit-any */
import { auth } from "@clerk/nextjs/server";
import { connectToDatabase } from "@/lib/mongoose";
import Game from "@/models/game.model";
import User from "@/models/user.model";
import { NextResponse } from "next/server";
import { S3Client, DeleteObjectCommand } from "@aws-sdk/client-s3";

const r2Client = new S3Client({
  region: "auto",
  endpoint: process.env.R2_ENDPOINT,
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || "",
  },
});

type RouteParams = {
  params: Promise<{ slug: string }> | { slug: string };
};

async function getActor() {
  const { userId } = await auth();

  if (!userId) return null;

  await connectToDatabase();

  const user = await User.findOne({ clerkId: userId })
    .select("_id role isBanned")
    .lean();

  if (!user || user.isBanned) return null;

  return user;
}

function canManageGame(actor: any, game: any) {
  if (actor.role === "owner") return true;

  return (
    actor.role === "developer" && String(game.developerId) === String(actor._id)
  );
}

function extractR2Key(fileUrlOrKey: string): string {
  if (!fileUrlOrKey || typeof fileUrlOrKey !== "string") return "";

  let key = fileUrlOrKey.trim();

  if (key.startsWith("http://") || key.startsWith("https://")) {
    try {
      const parsedUrl = new URL(key);
      key = parsedUrl.pathname;
    } catch {
      return "";
    }
  }

  key = key.replace(/^\/+/, "");

  try {
    return decodeURIComponent(key);
  } catch {
    return "";
  }
}

async function deleteFromR2(fileKey: string) {
  const key = extractR2Key(fileKey);

  if (!key || key.includes("..")) return;

  const targetBucket = key.startsWith("images/")
    ? "midem-assets"
    : "midem-games";

  try {
    await r2Client.send(
      new DeleteObjectCommand({
        Bucket: targetBucket,
        Key: key,
      }),
    );
  } catch (error) {
    console.error("R2 delete error:", error);
  }
}

// GET — public approved games, private games only for authorized users
export async function GET(request: Request, { params }: RouteParams) {
  try {
    await connectToDatabase();

    const { slug } = await params;

    const game = await Game.findOne({ slug })
      .populate({
        path: "developerId",
        model: User,
        select: "username name email _id",
      })
      .lean();

    if (!game) {
      return NextResponse.json({ error: "Topilmadi" }, { status: 404 });
    }

    let userHasBought = false;
    let canViewPrivate = false;

    const { userId } = await auth();

    if (userId) {
      const dbUser = await User.findOne({ clerkId: userId })
        .select("_id role isBanned purchasedGames")
        .lean();

      if (dbUser && !dbUser.isBanned) {
        const developerId =
          typeof game.developerId === "object" && game.developerId !== null
            ? (game.developerId as any)._id
            : game.developerId;

        canViewPrivate =
          dbUser.role === "owner" ||
          dbUser.role === "admin" ||
          (dbUser.role === "developer" &&
            String(developerId) === String(dbUser._id));

        userHasBought = (dbUser.purchasedGames || []).some(
          (id: any) => String(id) === String(game._id),
        );
      }
    }

    const isPublic =
      game.request === "approved" && game.visibility === "public";

    if (!isPublic && !canViewPrivate) {
      return NextResponse.json({ error: "O'yin topilmadi" }, { status: 404 });
    }

    return NextResponse.json({ ...game, userHasBought });
  } catch (error) {
    console.error("GET Game Error:", error);

    return NextResponse.json({ error: "Server xatosi" }, { status: 500 });
  }
}

// PUT — Developer faqat o'z Game'ini, Owner istalgan Game'ni
export async function PUT(request: Request, { params }: RouteParams) {
  try {
    const actor = await getActor();

    if (!actor) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 });
    }

    if (!["developer", "owner"].includes(actor.role)) {
      return NextResponse.json(
        { error: "Faqat Developer yoki Owner ruxsatiga ega" },
        { status: 403 },
      );
    }

    const { slug } = await params;
    const game = await Game.findOne({ slug });

    if (!game) {
      return NextResponse.json({ error: "O'yin topilmadi" }, { status: 404 });
    }

    if (!canManageGame(actor, game)) {
      return NextResponse.json(
        { error: "Bu o'yinni tahrirlashga ruxsatingiz yo'q" },
        { status: 403 },
      );
    }

    const body = await request.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Noto'g'ri ma'lumot" },
        { status: 400 },
      );
    }

    // Client server-owned maydonlarni o'zgartira olmaydi
    const {
      _id,
      id,
      developerId,
      request: ignoredRequest,
      gameDownloads,
      createdAt,
      updatedAt,
      __v,
      ...safeData
    } = body;

    // Slug va egasi o'zgarmaydi
    delete safeData.slug;

    const updatedGame = await Game.findOneAndUpdate(
      { _id: game._id },
      {
        $set: {
          ...safeData,
          request: "requested",
        },
      },
      {
        new: true,
        runValidators: true,
      },
    );

    if (!updatedGame) {
      return NextResponse.json(
        { error: "O'yin yangilanmadi" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      message: "O'yin yangilandi va tekshiruvga yuborildi",
      game: updatedGame,
    });
  } catch (error) {
    console.error("PUT Game Error:", error);

    return NextResponse.json(
      { error: "O'yinni saqlashda server xatosi" },
      { status: 500 },
    );
  }
}

// DELETE — Developer faqat o'z Game'ini, Owner istalgan Game'ni
export async function DELETE(request: Request, { params }: RouteParams) {
  try {
    const actor = await getActor();

    if (!actor) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 });
    }

    if (!["developer", "owner"].includes(actor.role)) {
      return NextResponse.json(
        { error: "Faqat Developer yoki Owner o'chira oladi" },
        { status: 403 },
      );
    }

    const { slug } = await params;
    const game = await Game.findOne({ slug });

    if (!game) {
      return NextResponse.json({ error: "O'yin topilmadi" }, { status: 404 });
    }

    if (!canManageGame(actor, game)) {
      return NextResponse.json(
        { error: "Bu o'yinni o'chirishga ruxsatingiz yo'q" },
        { status: 403 },
      );
    }

    const body = await request.json();
    const confirmTitle = body?.confirmTitle;

    if (typeof confirmTitle !== "string") {
      return NextResponse.json(
        { error: "Tasdiqlash nomi noto'g'ri" },
        { status: 400 },
      );
    }

    const titles = [
      slug,
      game.langData?.uz?.title,
      game.langData?.ru?.title,
      game.langData?.en?.title,
      game.langData?.tr?.title,
    ].filter(Boolean);

    if (!titles.includes(confirmTitle)) {
      return NextResponse.json(
        { error: "O'yin nomi mos kelmadi" },
        { status: 400 },
      );
    }

    const rawKeysToDelete: string[] = [];

    if (game.langData) {
      const langs = ["uz", "ru", "en", "tr"] as const;

      for (const lang of langs) {
        const langObj = game.langData[lang];

        if (langObj?.iconPreview) {
          rawKeysToDelete.push(langObj.iconPreview);
        }

        if (Array.isArray(langObj?.screenshotPreviews)) {
          rawKeysToDelete.push(...langObj.screenshotPreviews);
        }
      }
    }

    if (game.osDetails) {
      const osDetailsObj =
        game.osDetails instanceof Map
          ? Object.fromEntries(game.osDetails)
          : game.osDetails;

      Object.values(osDetailsObj).forEach((detail: any) => {
        if (detail?.fileName) {
          rawKeysToDelete.push(detail.fileName);
        }
      });
    }

    const uniqueKeys = [...new Set(rawKeysToDelete)].filter(
      (key): key is string => typeof key === "string" && Boolean(key),
    );

    await Promise.all(uniqueKeys.map(deleteFromR2));

    await Game.deleteOne({ _id: game._id });

    return NextResponse.json({
      success: true,
      message: "O'yin o'chirildi",
    });
  } catch (error) {
    console.error("DELETE Game Error:", error);

    return NextResponse.json(
      { error: "Serverda xatolik yuz berdi" },
      { status: 500 },
    );
  }
}
