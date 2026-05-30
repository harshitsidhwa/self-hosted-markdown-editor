-- Migration 0001: Initial schema
-- NextAuth adapter tables + Document model

CREATE TABLE `users` (
  `id`            VARCHAR(191)  NOT NULL,
  `name`          VARCHAR(191)  NULL,
  `email`         VARCHAR(191)  NOT NULL,
  `emailVerified` DATETIME(3)   NULL,
  `image`         VARCHAR(191)  NULL,
  `createdAt`     DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`     DATETIME(3)   NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_email_key` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `accounts` (
  `id`                VARCHAR(191)  NOT NULL,
  `userId`            VARCHAR(191)  NOT NULL,
  `type`              VARCHAR(191)  NOT NULL,
  `provider`          VARCHAR(191)  NOT NULL,
  `providerAccountId` VARCHAR(191)  NOT NULL,
  `refresh_token`     TEXT          NULL,
  `access_token`      TEXT          NULL,
  `expires_at`        INT           NULL,
  `token_type`        VARCHAR(191)  NULL,
  `scope`             VARCHAR(191)  NULL,
  `id_token`          TEXT          NULL,
  `session_state`     VARCHAR(191)  NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `accounts_provider_providerAccountId_key` (`provider`, `providerAccountId`),
  KEY `accounts_userId_fkey` (`userId`),
  CONSTRAINT `accounts_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `sessions` (
  `id`           VARCHAR(191) NOT NULL,
  `sessionToken` VARCHAR(191) NOT NULL,
  `userId`       VARCHAR(191) NOT NULL,
  `expires`      DATETIME(3)  NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `sessions_sessionToken_key` (`sessionToken`),
  KEY `sessions_userId_fkey` (`userId`),
  CONSTRAINT `sessions_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `verification_tokens` (
  `identifier` VARCHAR(191) NOT NULL,
  `token`      VARCHAR(191) NOT NULL,
  `expires`    DATETIME(3)  NOT NULL,
  UNIQUE KEY `verification_tokens_token_key` (`token`),
  UNIQUE KEY `verification_tokens_identifier_token_key` (`identifier`, `token`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `documents` (
  `id`        VARCHAR(191) NOT NULL,
  `title`     VARCHAR(191) NOT NULL,
  `slug`      VARCHAR(191) NOT NULL,
  `filePath`  VARCHAR(191) NOT NULL,
  `userId`    VARCHAR(191) NOT NULL,
  `isActive`  TINYINT(1)   NOT NULL DEFAULT 1,
  `wordCount` INT          NOT NULL DEFAULT 0,
  `createdAt` DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3)  NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `documents_filePath_key` (`filePath`),
  UNIQUE KEY `documents_userId_slug_key` (`userId`, `slug`),
  KEY `documents_userId_idx` (`userId`),
  CONSTRAINT `documents_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
