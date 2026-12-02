-- CreateTable
CREATE TABLE `StaffRoleGroup` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `merchantId` INTEGER NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `description` VARCHAR(255) NULL,
    `isSystem` BOOLEAN NOT NULL DEFAULT false,
    `permissions` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `StaffRoleGroup_merchantId_idx`(`merchantId`),
    UNIQUE INDEX `StaffRoleGroup_merchantId_name_key`(`merchantId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AlterTable
ALTER TABLE `User`
    ADD COLUMN `merchantId` INTEGER NULL,
    ADD COLUMN `staffRoleGroupId` INTEGER NULL;

-- CreateIndex
CREATE INDEX `User_merchantId_role_idx` ON `User`(`merchantId`, `role`);

-- CreateIndex
CREATE INDEX `User_staffRoleGroupId_idx` ON `User`(`staffRoleGroupId`);

-- AddForeignKey
ALTER TABLE `User` ADD CONSTRAINT `User_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `User` ADD CONSTRAINT `User_staffRoleGroupId_fkey` FOREIGN KEY (`staffRoleGroupId`) REFERENCES `StaffRoleGroup`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StaffRoleGroup` ADD CONSTRAINT `StaffRoleGroup_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill existing merchant owner link
UPDATE `User` u
INNER JOIN `Merchant` m ON m.`ownerId` = u.`id`
SET u.`merchantId` = m.`id`,
    u.`staffRole` = COALESCE(u.`staffRole`, 'OWNER')
WHERE u.`merchantId` IS NULL;
