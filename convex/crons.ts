// Scheduled work. Photos from home (4 Nov 2026): never kept. Every hour the files of photos marked a day ago, of
// levels taken back in class and uploads never attached go (`photos.sweep`).
// The race (7 Nov 2026): every 5 minutes the race rows of students who have none yet (or built with older XP rules)
// are built (`race.fill`: nothing to do once all are ready); Monday 00:05 in Sri Lanka (Sunday 18:35 UTC) last week's
// champions are kept (`race.week`).
// Each department's work (8 Nov 2026): every 10 minutes the days that are over and not kept yet (`work.fill`: nothing to
// do once yesterday is kept; the first time, back to the first day in the history).
// Us (7 Nov 2026): every day at 00:10 in Sri Lanka (18:40 UTC) the owl's birthdays and yesterday's count, and lines older
// than 30 days go (`us.daily`); Sunday 23:50 in Sri Lanka (18:20 UTC), before the race resets, the week's most improved
// (`us.improved`).
// The Shop (10 Nov 2026): Monday 00:15 in Sri Lanka (Sunday 18:45 UTC) each student's pay day: last week's XP pays coins,
// 5 XP = 1 coin (`coins.payday`, 20 a run; the first pay ran once when the Shop came, from `race.fill`).
// The flame shield (14 Nov 2026): every day at 00:01 in Sri Lanka (18:31 UTC) a shield keeps the flame of a student who
// holds one and had no Level yesterday (`coins.shields`: only the wallets holding one).
// The sheets' print files (31 Dec 2026): every day at 01:05 in Sri Lanka (19:35 UTC) those older than a day go, and uploads
// nobody finished (`sheets.sweep`).
// The AI check (14 Nov 2026): every day at 00:45 in Sri Lanka (19:15 UTC) threads older than 3 days go with their photos
// (`ai.sweep`).

import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();
crons.hourly("delete photos marked a day ago", { minuteUTC: 17 }, internal.photos.sweep, {});
crons.interval("build the race rows still missing", { minutes: 5 }, internal.race.fill, {});
// The class list the teachers' board reads (20 Nov 2026, convex/lib/roster.ts): built if missing, checked once a day.
crons.hourly("keep the class list ready", { minuteUTC: 23 }, internal.students.checkList, {});
crons.interval("keep each day's work", { minutes: 10 }, internal.work.fill, {});
crons.weekly("keep last week's race champions", { dayOfWeek: "sunday", hourUTC: 18, minuteUTC: 35 }, internal.race.week, {});
crons.daily("the owl's birthdays and yesterday's count in Us", { hourUTC: 18, minuteUTC: 40 }, internal.us.daily, {});
crons.weekly("the week's most improved in Us", { dayOfWeek: "sunday", hourUTC: 18, minuteUTC: 20 }, internal.us.improved, {});
crons.daily("drop app time older than two months", { hourUTC: 19, minuteUTC: 5 }, internal.online.sweep, {});
crons.daily("drop AI checks older than three days", { hourUTC: 19, minuteUTC: 15 }, internal.ai.sweep, {});
crons.daily("drop the owl's old chat lines and clips", { hourUTC: 19, minuteUTC: 25 }, internal.owl.sweep, {});
// The units of the class of two halls (1 Jan 2027, convex/lib/sheetUnits.ts): their rows follow by themselves; one never made is made here.
crons.interval("keep the halls' units ready", { hours: 12 }, internal.halls.fillUnits, {});
crons.daily("drop the shop's print files older than a day", { hourUTC: 19, minuteUTC: 35 }, internal.sheets.sweep, {});
crons.interval("the AI takes the cards it never checked (its switch on)", { minutes: 30 }, internal.ai.autoSweep, {});
crons.weekly("pay day: last week's XP pays coins", { dayOfWeek: "sunday", hourUTC: 18, minuteUTC: 45 }, internal.coins.payday, {});
crons.daily("a flame shield keeps yesterday's flame", { hourUTC: 18, minuteUTC: 31 }, internal.coins.shields, {});

export default crons;
