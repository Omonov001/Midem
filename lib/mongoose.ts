import mongoose, { Mongoose } from "mongoose";

const MONGODB_URL = process.env.MONGODB_URL;

interface MongooseConnection {
  conn: Mongoose | null;
  promise: Promise<Mongoose> | null;
  syncPromise: Promise<void> | null;
}

declare global {
  var mongooseCache: MongooseConnection | undefined;
}

const cached =
  global.mongooseCache ??
  (global.mongooseCache = {
    conn: null,
    promise: null,
    syncPromise: null,
  });

async function syncUsers() {
  const User = (await import("@/models/user.model")).default;
  const now = new Date();

  await User.collection.updateMany({}, [
    {
      $set: {
        role: { $ifNull: ["$role", "user"] },
        miCredits: { $ifNull: ["$miCredits", 0] },
        gamesCount: { $ifNull: ["$gamesCount", 0] },
        achievements: { $ifNull: ["$achievements", 0] },
        playtime: { $ifNull: ["$playtime", 0] },
        purchasedGames: { $ifNull: ["$purchasedGames", []] },
        level: { $ifNull: ["$level", 1] },
        rank: { $ifNull: ["$rank", "bronze"] },
        isPremium: { $ifNull: ["$isPremium", false] },
        isBanned: { $ifNull: ["$isBanned", false] },
        lastSeen: { $ifNull: ["$lastSeen", now] },

        lastPlayedGame: {
          $mergeObjects: [
            { $ifNull: ["$lastPlayedGame", {}] },
            {
              title: {
                $ifNull: ["$lastPlayedGame.title", ""],
              },
              image: {
                $ifNull: ["$lastPlayedGame.image", ""],
              },
              lastPlayedAt: {
                $ifNull: ["$lastPlayedGame.lastPlayedAt", now],
              },
            },
          ],
        },
      },
    },
  ]);

  console.log("✅ User schema synchronization completed");
}

export const connectToDatabase = async () => {
  if (!MONGODB_URL) {
    throw new Error("MONGODB_URL .env.local faylida topilmadi!");
  }

  if (!cached.conn) {
    cached.promise ??= mongoose.connect(MONGODB_URL, {
      dbName: "project",
      bufferCommands: false,
    });

    cached.conn = await cached.promise;
  }

  if (!cached.syncPromise) {
    cached.syncPromise = syncUsers().catch((error) => {
      cached.syncPromise = null;
      throw error;
    });
  }

  await cached.syncPromise;

  return cached.conn;
};
