/*
  Warnings:

  - You are about to drop the column `jerseyNumber` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `name` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `phone` on the `User` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "User" DROP COLUMN "jerseyNumber",
DROP COLUMN "name",
DROP COLUMN "phone",
ADD COLUMN     "address" TEXT,
ADD COLUMN     "birthdate" TIMESTAMP(3),
ADD COLUMN     "firstName" TEXT,
ADD COLUMN     "jerseyNr" TEXT,
ADD COLUMN     "lastName" TEXT,
ADD COLUMN     "remarks" TEXT;
