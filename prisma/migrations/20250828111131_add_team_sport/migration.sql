-- CreateEnum
CREATE TYPE "Sport" AS ENUM ('handball', 'football', 'soccer');

-- AlterTable
ALTER TABLE "Team" ADD COLUMN     "sport" "Sport" NOT NULL DEFAULT 'soccer';
