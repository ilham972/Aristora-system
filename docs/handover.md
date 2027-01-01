# Handover (1 January 2027, 17:45): this branch is whole, tested and not live

`two-halls-new-road` = main `ab62ec2` + one list for a unit (Settings → Books → T: Teach, Sheets, Interview, Question book), practice sheets on Correction, the
Halls page and the Print page on the new road. What each page does: `docs/how-it-works.md` ("The class of two halls", "A unit's theory sheets and the interview
card", "Teach"); files: `docs/map.md`; gotchas: `docs/making-changes.md`.

Checked on the joined code: both typechecks, the build, 1310 unit tests (22 known calendar failures), 88 of 95 run-throughs (the six known calendar failures; "Me, his
profile" fails on the 1st of any month).

Before main: a last reading of `src/halls.tsx`, `src/hallsData.ts`, the halls' parts of `src/focus.tsx`, `src/printPage.tsx`, `src/printData.ts`; ask the live app that no
unit has old uploaded sheets (an old `sheetUnits` row would stop the deploy); `git fetch origin main`; squash to one commit; **delete this file**; push; wait for `success`.
The rest of the work (Unit 5, the plan, the cards) stands in the private repository `teach-stages`, same branch, `HANDOVER.md`.
