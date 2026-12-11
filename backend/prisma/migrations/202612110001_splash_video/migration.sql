CREATE TABLE "SplashVideo" (
    "id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "storagePath" TEXT NOT NULL,
    "bytes" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SplashVideo_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "AppSplash" (
    "id" TEXT NOT NULL,
    "videoId" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AppSplash_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AppSplash_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "SplashVideo"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
