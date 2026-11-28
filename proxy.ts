import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import User from "@/models/user.model";
import { connectToDatabase } from "@/lib/mongoose";

const intlMiddleware = createMiddleware({
  locales: ["en", "uz", "tr", "ru"],
  defaultLocale: "uz",
  localePrefix: "always",
  localeDetection: true,
});

// =========================================================
// TELEGRAM WEBHOOK
// Clerk va next-intl middleware'dan mustaqil public endpoint
// =========================================================

const isTelegramWebhook = (request: NextRequest) =>
  request.nextUrl.pathname === "/api/store/telegram/webhook";

// =========================================================
// PUBLIC ROUTES
// =========================================================

const isPublicRoute = createRouteMatcher([
  "/",
  "/:locale",
  "/:locale/news",
  "/:locale/news/(.*)",
  "/:locale/games",
  "/:locale/games/(.*)",
  "/:locale/contact",
  "/:locale/PrivacyPolicy",
  "/:locale/TermsOfUse",
]);

const isDeveloperRoute = createRouteMatcher(["/:locale/developer(.*)"]);
const isAdminRoute = createRouteMatcher(["/:locale/admin(.*)"]);
const isOwnerRoute = createRouteMatcher(["/:locale/owner(.*)"]);
const isBannedRoute = createRouteMatcher(["/:locale/banned"]);

const isApiOrWebhookRoute = createRouteMatcher(["/api(.*)", "/trpc(.*)"]);

const isOpenToAllLoggedInRoute = createRouteMatcher(["/:locale/admins-list"]);

// =========================================================
// CLERK MIDDLEWARE
// =========================================================

export default clerkMiddleware(async (auth, request: NextRequest) => {
  // Telegram webhook Clerk auth va ban tekshiruvlaridan o'tmaydi.
  // Next.js API route handler'iga to'g'ridan-to'g'ri o'tadi.
  if (isTelegramWebhook(request)) {
    return NextResponse.next();
  }

  // =========================================================
  // BANNED USER CHECK
  // =========================================================

  const { userId } = await auth();

  if (userId && !isBannedRoute(request)) {
    try {
      await connectToDatabase();

      const user = await User.findOne({ clerkId: userId })
        .select("isBanned")
        .lean();

      if (user?.isBanned === true) {
        const pathname = request.nextUrl.pathname;

        const firstSegment = pathname.split("/")[1];

        const locale =
          firstSegment && ["en", "uz", "tr", "ru"].includes(firstSegment)
            ? firstSegment
            : "uz";

        if (isApiOrWebhookRoute(request)) {
          return new Response(
            JSON.stringify({
              success: false,
              message: "Your account has been banned.",
            }),
            {
              status: 403,
              headers: {
                "Content-Type": "application/json",
              },
            },
          );
        }

        return NextResponse.redirect(new URL(`/${locale}/banned`, request.url));
      }
    } catch (error) {
      console.error("BAN CHECK ERROR:", error);
    }
  }

  // =========================================================
  // LOGIN PROTECTION
  // =========================================================

  if (
    !isPublicRoute(request) &&
    !isApiOrWebhookRoute(request) &&
    !isBannedRoute(request)
  ) {
    await auth.protect();
  }

  // =========================================================
  // PANEL ROLE PROTECTION
  // =========================================================

  if (
    isDeveloperRoute(request) ||
    isAdminRoute(request) ||
    isOwnerRoute(request)
  ) {
    if (!isOpenToAllLoggedInRoute(request)) {
      const { userId: currentUserId } = await auth();

      if (!currentUserId) {
        return NextResponse.redirect(new URL("/uz", request.url));
      }

      try {
        await connectToDatabase();

        const user = await User.findOne({
          clerkId: currentUserId,
        })
          .select("role")
          .lean();

        const role = user?.role;

        if (isDeveloperRoute(request) && role !== "developer") {
          return NextResponse.redirect(new URL("/uz", request.url));
        }

        if (isAdminRoute(request) && role !== "admin") {
          return NextResponse.redirect(new URL("/uz", request.url));
        }

        if (isOwnerRoute(request) && role !== "owner") {
          return NextResponse.redirect(new URL("/uz", request.url));
        }
      } catch (error) {
        console.error("ROLE CHECK ERROR:", error);

        return NextResponse.redirect(new URL("/uz", request.url));
      }
    }
  }

  // =========================================================
  // API / WEBHOOK
  // =========================================================

  if (isApiOrWebhookRoute(request)) {
    return NextResponse.next();
  }

  // =========================================================
  // NEXT-INTL
  // =========================================================

  return intlMiddleware(request);
});

// =========================================================
// MATCHER
// =========================================================

export const config = {
  matcher: [
    "/((?!api/store/telegram/webhook|_next|[^?]*\\.(?:html?|css|js(?!on)|json|webp|png|jpg|jpeg|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|mp4)).*)",
  ],
};
