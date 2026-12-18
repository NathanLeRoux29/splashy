CREATE TABLE `settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`reserve_target` integer DEFAULT 80 NOT NULL,
	`refill_threshold` integer DEFAULT 15 NOT NULL,
	`nightly_hour` integer DEFAULT 5 NOT NULL,
	CONSTRAINT "settings_single_row" CHECK("settings"."id" = 1),
	CONSTRAINT "settings_nightly_hour" CHECK("settings"."nightly_hour" BETWEEN 0 AND 23),
	CONSTRAINT "settings_threshold_below_reserve" CHECK("settings"."refill_threshold" < "settings"."reserve_target")
);
