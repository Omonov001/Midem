// // import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
// // import createMiddleware from "next-intl/middleware";
// // import type { NextRequest } from "next/server";
// // import { NextResponse } from "next/server";

// // import User from "@/models/user.model";
// // import { connectToDatabase } from "@/lib/mongoose";

// // const intlMiddleware = createMiddleware({
// //   locales: ["en", "uz", "tr", "ru"],
// //   defaultLocale: "uz",
// //   localePrefix: "always",
// //   localeDetection: true,
// // });

// // // =========================================================
// // // TELEGRAM WEBHOOK
// // // Clerk va next-intl middleware'dan mustaqil public endpoint
// // // =========================================================

// // const isTelegramWebhook = (request: NextRequest) =>
// //   request.nextUrl.pathname === "/api/store/telegram/webhook";

// // // =========================================================
// // // PUBLIC ROUTES
// // // =========================================================

// // const isPublicRoute = createRouteMatcher([
// //   "/",
// //   "/:locale",
// //   "/:locale/news",
// //   "/:locale/news/(.*)",
// //   "/:locale/games",
// //   "/:locale/games/(.*)",
// //   "/:locale/contact",
// //   "/:locale/PrivacyPolicy",
// //   "/:locale/TermsOfUse",
// // ]);

// // const isDeveloperRoute = createRouteMatcher(["/:locale/developer(.*)"]);
// // const isAdminRoute = createRouteMatcher(["/:locale/admin(.*)"]);
// // const isOwnerRoute = createRouteMatcher(["/:locale/owner(.*)"]);
// // const isBannedRoute = createRouteMatcher(["/:locale/banned"]);

// // const isApiOrWebhookRoute = createRouteMatcher(["/api(.*)", "/trpc(.*)"]);

// // const isOpenToAllLoggedInRoute = createRouteMatcher(["/:locale/admins-list"]);

// // // =========================================================
// // // CLERK MIDDLEWARE
// // // =========================================================

// // export default clerkMiddleware(async (auth, request: NextRequest) => {
// //   // Telegram webhook Clerk auth va ban tekshiruvlaridan o'tmaydi.
// //   // Next.js API route handler'iga to'g'ridan-to'g'ri o'tadi.
// //   if (isTelegramWebhook(request)) {
// //     return NextResponse.next();
// //   }

// //   // =========================================================
// //   // BANNED USER CHECK
// //   // =========================================================

// //   const { userId } = await auth();

// //   if (userId && !isBannedRoute(request)) {
// //     try {
// //       await connectToDatabase();

// //       const user = await User.findOne({ clerkId: userId })
// //         .select("isBanned")
// //         .lean();

// //       if (user?.isBanned === true) {
// //         const pathname = request.nextUrl.pathname;

// //         const firstSegment = pathname.split("/")[1];

// //         const locale =
// //           firstSegment && ["en", "uz", "tr", "ru"].includes(firstSegment)
// //             ? firstSegment
// //             : "uz";

// //         if (isApiOrWebhookRoute(request)) {
// //           return new Response(
// //             JSON.stringify({
// //               success: false,
// //               message: "Your account has been banned.",
// //             }),
// //             {
// //               status: 403,
// //               headers: {
// //                 "Content-Type": "application/json",
// //               },
// //             },
// //           );
// //         }

// //         return NextResponse.redirect(new URL(`/${locale}/banned`, request.url));
// //       }
// //     } catch (error) {
// //       console.error("BAN CHECK ERROR:", error);
// //     }
// //   }

// //   // =========================================================
// //   // LOGIN PROTECTION
// //   // =========================================================

// //   if (
// //     !isPublicRoute(request) &&
// //     !isApiOrWebhookRoute(request) &&
// //     !isBannedRoute(request)
// //   ) {
// //     await auth.protect();
// //   }

// //   // =========================================================
// //   // PANEL ROLE PROTECTION
// //   // =========================================================

// //   if (
// //     isDeveloperRoute(request) ||
// //     isAdminRoute(request) ||
// //     isOwnerRoute(request)
// //   ) {
// //     if (!isOpenToAllLoggedInRoute(request)) {
// //       const { userId: currentUserId } = await auth();

// //       if (!currentUserId) {
// //         return NextResponse.redirect(new URL("/uz", request.url));
// //       }

// //       try {
// //         await connectToDatabase();

// //         const user = await User.findOne({
// //           clerkId: currentUserId,
// //         })
// //           .select("role")
// //           .lean();

// //         const role = user?.role;

// //         if (isDeveloperRoute(request) && role !== "developer") {
// //           return NextResponse.redirect(new URL("/uz", request.url));
// //         }

// //         if (isAdminRoute(request) && role !== "admin") {
// //           return NextResponse.redirect(new URL("/uz", request.url));
// //         }

// //         if (isOwnerRoute(request) && role !== "owner") {
// //           return NextResponse.redirect(new URL("/uz", request.url));
// //         }
// //       } catch (error) {
// //         console.error("ROLE CHECK ERROR:", error);

// //         return NextResponse.redirect(new URL("/uz", request.url));
// //       }
// //     }
// //   }

// //   // =========================================================
// //   // API / WEBHOOK
// //   // =========================================================

// //   if (isApiOrWebhookRoute(request)) {
// //     return NextResponse.next();
// //   }

// //   // =========================================================
// //   // NEXT-INTL
// //   // =========================================================

// //   return intlMiddleware(request);
// // });

// // // =========================================================
// // // MATCHER
// // // =========================================================

// // export const config = {
// //   matcher: [
// //     "/((?!api/store/telegram/webhook|_next|[^?]*\\.(?:html?|css|js(?!on)|json|webp|png|jpg|jpeg|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|mp4)).*)",
// //   ],
// // };

// import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
// import createMiddleware from "next-intl/middleware";
// import type { NextRequest } from "next/server";
// import { NextResponse } from "next/server";

// const locales = ["en", "uz", "tr", "ru"] as const;
// const defaultLocale = "uz";

// const intlMiddleware = createMiddleware({
//   locales,
//   defaultLocale,
//   localePrefix: "always",
//   localeDetection: true,
// });

// // =========================================================
// // ROUTE MATCHERS
// // =========================================================
// const isTelegramWebhook = (req: NextRequest) =>
//   req.nextUrl.pathname === "/api/store/telegram/webhook";

// // Faqat ro'yxatdan o'tmasdan kirish mumkin bo'lgan ochiq API'lar (masalan, Clerk webhook)
// const isPublicApiRoute = createRouteMatcher([
//   "/api/webhooks/clerk(.*)",
//   "/api/public(.*)",
// ]);

// const isPublicRoute = createRouteMatcher([
//   "/",
//   "/:locale",
//   "/:locale/news",
//   "/:locale/news/(.*)",
//   "/:locale/games",
//   "/:locale/games/(.*)",
//   "/:locale/contact",
//   "/:locale/PrivacyPolicy",
//   "/:locale/TermsOfUse",
// ]);

// const isDeveloperRoute = createRouteMatcher(["/:locale/developer(.*)"]);
// const isAdminRoute = createRouteMatcher(["/:locale/admin(.*)"]);
// const isOwnerRoute = createRouteMatcher(["/:locale/owner(.*)"]);
// const isBannedRoute = createRouteMatcher(["/:locale/banned"]);
// const isApiOrTrpcRoute = createRouteMatcher(["/api(.*)", "/trpc(.*)"]);
// const isOpenToAllLoggedInRoute = createRouteMatcher(["/:locale/admins-list"]);

// // Token ichidagi metadata turlari
// interface CustomJwtSessionClaims {
//   metadata?: {
//     role?: "user" | "admin" | "developer" | "owner";
//     isBanned?: boolean;
//   };
// }

// // URL'dan tilni xavfsiz ajratib olish
// function getLocale(req: NextRequest): string {
//   const firstSegment = req.nextUrl.pathname.split("/")[1];
//   return firstSegment && (locales as readonly string[]).includes(firstSegment)
//     ? firstSegment
//     : defaultLocale;
// }

// // Xavfsizlik sarlavhalarini (Security Headers) qo'shish funksiyasi
// function applySecurityHeaders(res: NextResponse): NextResponse {
//   res.headers.set("X-Frame-Options", "DENY"); // Clickjacking hujumidan himoya
//   res.headers.set("X-Content-Type-Options", "nosniff"); // MIME-sniffing himoyasi
//   res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
//   res.headers.set(
//     "Permissions-Policy",
//     "camera=(), microphone=(), geolocation=()",
//   );
//   return res;
// }

// // =========================================================
// // ASOSIY MIDDLEWARE
// // =========================================================
// export default clerkMiddleware(async (auth, request: NextRequest) => {
//   // 1. TELEGRAM WEBHOOK HIMOYASI (Secret Token tekshiruvi)
//   if (isTelegramWebhook(request)) {
//     const secretToken = request.headers.get("x-telegram-bot-api-secret-token");
//     if (
//       !process.env.TELEGRAM_WEBHOOK_SECRET ||
//       secretToken !== process.env.TELEGRAM_WEBHOOK_SECRET
//     ) {
//       return new NextResponse(
//         JSON.stringify({ success: false, message: "Unauthorized webhook" }),
//         { status: 401, headers: { "Content-Type": "application/json" } },
//       );
//     }
//     return NextResponse.next();
//   }

//   // 2. OCHIQ API'LAR (Masalan: Clerk webhook)
//   if (isPublicApiRoute(request)) {
//     return NextResponse.next();
//   }

//   const { userId, sessionClaims } = await auth();
//   const claims = sessionClaims as CustomJwtSessionClaims | null;
//   const isBanned = claims?.metadata?.isBanned === true;
//   const role = claims?.metadata?.role || "user";
//   const locale = getLocale(request);

//   // 3. BAN TEKSHIRUVI (Bazaga ulanmasdan, 0ms da token ichidan tekshiriladi)
//   if (userId && isBanned && !isBannedRoute(request)) {
//     if (isApiOrTrpcRoute(request)) {
//       return new NextResponse(
//         JSON.stringify({
//           success: false,
//           message: "Your account has been banned.",
//         }),
//         { status: 403, headers: { "Content-Type": "application/json" } },
//       );
//     }
//     return applySecurityHeaders(
//       NextResponse.redirect(new URL(`/${locale}/banned`, request.url)),
//     );
//   }

//   // Agar ban bo'lmagan odam /banned sahifasiga kirmoqchi bo'lsa, bosh sahifaga qaytarish
//   if (userId && !isBanned && isBannedRoute(request)) {
//     return applySecurityHeaders(
//       NextResponse.redirect(new URL(`/${locale}`, request.url)),
//     );
//   }

//   // 4. LOGIN VA API HIMOYASI (Barcha yopiq sahifalar VA yopiq API'lar uchun)
//   if (!isPublicRoute(request) && !isBannedRoute(request)) {
//     if (!userId) {
//       if (isApiOrTrpcRoute(request)) {
//         return new NextResponse(
//           JSON.stringify({
//             success: false,
//             message: "Authentication required",
//           }),
//           { status: 401, headers: { "Content-Type": "application/json" } },
//         );
//       }
//       await auth.protect();
//     }
//   }

//   // 5. ROLLAR NAZORATI (Strict RBAC)
//   if (
//     (isDeveloperRoute(request) ||
//       isAdminRoute(request) ||
//       isOwnerRoute(request)) &&
//     !isOpenToAllLoggedInRoute(request)
//   ) {
//     // Owner hamma joyga kira olishi yoki qat'iy bitta rolga bog'lash mumkin
//     const hasAccess =
//       (isDeveloperRoute(request) &&
//         (role === "developer" || role === "owner")) ||
//       (isAdminRoute(request) && (role === "admin" || role === "owner")) ||
//       (isOwnerRoute(request) && role === "owner");

//     if (!hasAccess) {
//       return applySecurityHeaders(
//         NextResponse.redirect(new URL(`/${locale}`, request.url)),
//       );
//     }
//   }

//   // 6. HIMOYALANGAN API SO'ROVLARINI O'TKAZISH
//   if (isApiOrTrpcRoute(request)) {
//     return applySecurityHeaders(NextResponse.next());
//   }

//   // 7. NEXT-INTL VA SECURITY HEADERS
//   const intlResponse = intlMiddleware(request);
//   return applySecurityHeaders(intlResponse);
// });

// // =========================================================
// // MATCHER
// // =========================================================
// export const config = {
//   matcher: [
//     "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|json|webp|png|jpg|jpeg|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|mp4)).*)",
//   ],
// };

import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

const locales = ["en", "uz", "tr", "ru"] as const;
const defaultLocale = "uz";

const intlMiddleware = createMiddleware({
  locales,
  defaultLocale,
  localePrefix: "always",
  localeDetection: true,
});

// =========================================================
// 1. MAXSUS WEBHOOK VA CRON YO'LLARI (Tashqi serverlar uchun)
// =========================================================
const isTelegramWebhook = (req: NextRequest) =>
  req.nextUrl.pathname === "/api/store/telegram/webhook" ||
  req.nextUrl.pathname === "/api/telegram/webhook";

const isCronRoute = (req: NextRequest) =>
  req.nextUrl.pathname.startsWith("/api/cron");

// Tashqi servislar (Clerk, LemonSqueezy) o'z imzosi (signature) bilan tekshiriladi
const isExternalWebhook = createRouteMatcher([
  "/api/webhooks/clerk(.*)",
  "/api/webhooks/lemonsqueezy(.*)",
]);

// =========================================================
// 2. HAMMAGA OCHIQ SAHIFA VA API'LAR (Login shart emas)
// =========================================================
const isPublicApiRoute = createRouteMatcher([
  "/api/home",
  "/api/games",
  "/api/games/(.*)",
  "/api/news/public",
  "/api/news/public/(.*)", // e'tibor: /like ga kirish uchun pastda tekshiramiz yoki ochiq qoldiramiz
  "/api/store/credit-packages",
  "/api/contact",
]);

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

// =========================================================
// 3. ROLLAR BO'YICHA API WHITELIST (QAT'IY NAZORAT)
// =========================================================

// A) ODDIY USER yubora oladigan API'lar:
const isUserAllowedApi = createRouteMatcher([
  "/api/cards",
  "/api/cards/(.*)",
  "/api/checkout",
  "/api/download",
  "/api/messages",
  "/api/messages/recipients",
  "/api/news/public/(.*)/like",
  "/api/notification",
  "/api/notifications",
  "/api/notifications/(.*)",
  "/api/store/purchase",
  "/api/users",
  "/api/users/me/(.*)",
  "/api/users/(.*)/heartbeat",
  // DIQQAT: /api/users/[id] ni faqat user o'zini ko'rishi yoki admin/owner boshqarishi uchun pastda ajratdik
]);

// B) DEVELOPER yubora oladigan qo'shimcha API'lar (O'yin yuklash, yangilash, pul yechish):
const isDeveloperApi = createRouteMatcher([
  "/api/developer",
  "/api/developer/(.*)",
  "/api/create-game",
  "/api/update-game",
  "/api/upload",
  "/api/upload/complete",
  "/api/payout/request",
  "/api/news/create",
  "/api/news",
  "/api/news/(.*)",
  "/api/my-news",
]);

// C) ADMIN yubora oladigan qo'shimcha API'lar (Moderatsiya, yangiliklar, userlar):
const isAdminApi = createRouteMatcher([
  "/api/admin/(.*)",
  "/api/news",
  "/api/news/(.*)",
  "/api/my-news",
  "/api/users/(.*)", // Userlarni ban qilish yoki ma'lumotini tahrirlash
]);

// D) SAHIFA MATCHER'LARI
const isDeveloperRoute = createRouteMatcher(["/:locale/developer(.*)"]);
const isAdminRoute = createRouteMatcher(["/:locale/admin(.*)"]);
const isOwnerRoute = createRouteMatcher([
  "/:locale/owner(.*)",
  "/api/owner(.*)",
]);

const isBannedRoute = createRouteMatcher(["/:locale/banned"]);
const isApiOrTrpcRoute = createRouteMatcher(["/api(.*)", "/trpc(.*)"]);
const isOpenToAllLoggedInRoute = createRouteMatcher(["/:locale/admins-list"]);

// =========================================================
// YORDAMCHI FUNKSIYALAR
// =========================================================
interface CustomJwtSessionClaims {
  metadata?: {
    role?: "user" | "admin" | "developer" | "owner";
    isBanned?: boolean;
  };
}

function getLocale(req: NextRequest): string {
  const firstSegment = req.nextUrl.pathname.split("/")[1];
  return firstSegment && (locales as readonly string[]).includes(firstSegment)
    ? firstSegment
    : defaultLocale;
}

function applySecurityHeaders(res: NextResponse): NextResponse {
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  return res;
}

function jsonError(message: string, status: number) {
  return new NextResponse(JSON.stringify({ success: false, message }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

// =========================================================
// ASOSIY PROXY / MIDDLEWARE
// =========================================================
export default clerkMiddleware(async (auth, request: NextRequest) => {
  // 1. TELEGRAM WEBHOOK HIMOYASI (Ikkala webhook ham himoyalangan)
  if (isTelegramWebhook(request)) {
    const secretToken = request.headers.get("x-telegram-bot-api-secret-token");
    if (
      !process.env.TELEGRAM_WEBHOOK_SECRET ||
      secretToken !== process.env.TELEGRAM_WEBHOOK_SECRET
    ) {
      return jsonError("Unauthorized Telegram webhook", 401);
    }
    return NextResponse.next();
  }

  // 2. CRON JOB HIMOYASI (/api/cron/release-pending)
  if (isCronRoute(request)) {
    const authHeader = request.headers.get("authorization");
    if (
      !process.env.CRON_SECRET ||
      authHeader !== `Bearer ${process.env.CRON_SECRET}`
    ) {
      return jsonError("Unauthorized Cron request", 401);
    }
    return NextResponse.next();
  }

  // 3. TASHQI WEBHOOK'LAR (Clerk va LemonSqueezy)
  if (isExternalWebhook(request)) {
    return NextResponse.next();
  }

  // 4. OCHIQ API'LAR (Like bosishdan tashqari hammasi login'siz ochiq)
  if (
    isPublicApiRoute(request) &&
    !request.nextUrl.pathname.endsWith("/like")
  ) {
    return applySecurityHeaders(NextResponse.next());
  }

  const { userId, sessionClaims } = await auth();
  const claims = sessionClaims as CustomJwtSessionClaims | null;
  const isBanned = claims?.metadata?.isBanned === true;
  const role = claims?.metadata?.role || "user";
  const locale = getLocale(request);

  // 5. BAN TEKSHIRUVI
  if (userId && isBanned && !isBannedRoute(request)) {
    if (isApiOrTrpcRoute(request)) {
      return jsonError("Your account has been banned.", 403);
    }
    return applySecurityHeaders(
      NextResponse.redirect(new URL(`/${locale}/banned`, request.url)),
    );
  }

  if (userId && !isBanned && isBannedRoute(request)) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL(`/${locale}`, request.url)),
    );
  }

  // 6. LOGIN TEKSHIRUVI
  if (!isPublicRoute(request) && !isBannedRoute(request)) {
    if (!userId) {
      if (isApiOrTrpcRoute(request)) {
        return jsonError("Authentication required", 401);
      }
      await auth.protect();
    }
  }

  // 7. QAT'IY API WHITELIST NAZORATI (HACKERLARGA BYE-BYE!)
  if (isApiOrTrpcRoute(request) && userId) {
    // OWNER -> Hamma joyga kira oladi
    if (role === "owner") {
      return applySecurityHeaders(NextResponse.next());
    }

    // ADMIN -> User API + Admin API (va o'yin yaratish/tahrirlash kerak bo'lsa Developer API ham)
    if (role === "admin") {
      if (isUserAllowedApi(request) || isAdminApi(request)) {
        return applySecurityHeaders(NextResponse.next());
      }
    }

    // DEVELOPER -> User API + Developer API
    if (role === "developer") {
      if (isUserAllowedApi(request) || isDeveloperApi(request)) {
        return applySecurityHeaders(NextResponse.next());
      }
    }

    // ODDIY USER -> Faqat User API
    if (role === "user") {
      if (isUserAllowedApi(request)) {
        return applySecurityHeaders(NextResponse.next());
      }
    }

    // Qolgan barcha holatlarda -> BLOK!
    return jsonError("Access Denied: Hacker bye-bye!", 403);
  }

  // 8. SAHIFALAR UCHUN ROLLAR NAZORATI
  if (
    (isDeveloperRoute(request) ||
      isAdminRoute(request) ||
      isOwnerRoute(request)) &&
    !isOpenToAllLoggedInRoute(request)
  ) {
    const hasAccess =
      (isDeveloperRoute(request) &&
        (role === "developer" || role === "owner")) ||
      (isAdminRoute(request) && (role === "admin" || role === "owner")) ||
      (isOwnerRoute(request) && role === "owner");

    if (!hasAccess) {
      return applySecurityHeaders(
        NextResponse.redirect(new URL(`/${locale}`, request.url)),
      );
    }
  }

  // 9. NEXT-INTL VA SECURITY HEADERS
  const intlResponse = intlMiddleware(request);
  return applySecurityHeaders(intlResponse);
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|json|webp|png|jpg|jpeg|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|mp4)).*)",
  ],
};
