-- Migration 0002: Add tags (JSON array) and isPublic flag to documents

ALTER TABLE `documents`
  ADD COLUMN `tags`     TEXT      NOT NULL DEFAULT '[]' AFTER `wordCount`,
  ADD COLUMN `isPublic` TINYINT(1) NOT NULL DEFAULT 0   AFTER `tags`;
