-- Buffer days: reserve the final days before the interview for review / rest /
-- catch-up instead of scheduling new topics into them.
ALTER TABLE "preparation_days" ADD COLUMN "isBuffer" BOOLEAN NOT NULL DEFAULT false;
