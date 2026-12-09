/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";
import type * as ai from "../ai.js";
import type * as attendance from "../attendance.js";
import type * as auth from "../auth.js";
import type * as bookings from "../bookings.js";
import type * as boss from "../boss.js";
import type * as brands from "../brands.js";
import type * as calls from "../calls.js";
import type * as catalog from "../catalog.js";
import type * as chat from "../chat.js";
import type * as clock from "../clock.js";
import type * as coins from "../coins.js";
import type * as consult from "../consult.js";
import type * as crons from "../crons.js";
import type * as demo from "../demo.js";
import type * as desk from "../desk.js";
import type * as duty from "../duty.js";
import type * as families from "../families.js";
import type * as family from "../family.js";
import type * as familyLessons from "../familyLessons.js";
import type * as familyVideos from "../familyVideos.js";
import type * as fighterFiles from "../fighterFiles.js";
import type * as fighterStore from "../fighterStore.js";
import type * as focus from "../focus.js";
import type * as gov from "../gov.js";
import type * as help from "../help.js";
import type * as lessonLink from "../lessonLink.js";
import type * as lessonStore from "../lessonStore.js";
import type * as lessons from "../lessons.js";
import type * as lib_ai from "../lib/ai.js";
import type * as lib_aiAuto from "../lib/aiAuto.js";
import type * as lib_appTime from "../lib/appTime.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_backend from "../lib/backend.js";
import type * as lib_book from "../lib/book.js";
import type * as lib_bookings from "../lib/bookings.js";
import type * as lib_boss from "../lib/boss.js";
import type * as lib_chat from "../lib/chat.js";
import type * as lib_claims from "../lib/claims.js";
import type * as lib_coins from "../lib/coins.js";
import type * as lib_consult from "../lib/consult.js";
import type * as lib_cover from "../lib/cover.js";
import type * as lib_day from "../lib/day.js";
import type * as lib_dept from "../lib/dept.js";
import type * as lib_family from "../lib/family.js";
import type * as lib_feeRows from "../lib/feeRows.js";
import type * as lib_fighterFiles from "../lib/fighterFiles.js";
import type * as lib_fn from "../lib/fn.js";
import type * as lib_free from "../lib/free.js";
import type * as lib_gov from "../lib/gov.js";
import type * as lib_help from "../lib/help.js";
import type * as lib_helpParts from "../lib/helpParts.js";
import type * as lib_helpUs from "../lib/helpUs.js";
import type * as lib_helpView from "../lib/helpView.js";
import type * as lib_homeWork from "../lib/homeWork.js";
import type * as lib_key from "../lib/key.js";
import type * as lib_ladder from "../lib/ladder.js";
import type * as lib_leads from "../lib/leads.js";
import type * as lib_lessonCore from "../lib/lessonCore.js";
import type * as lib_lessons from "../lib/lessons.js";
import type * as lib_marking from "../lib/marking.js";
import type * as lib_master from "../lib/master.js";
import type * as lib_member from "../lib/member.js";
import type * as lib_money from "../lib/money.js";
import type * as lib_mux from "../lib/mux.js";
import type * as lib_onlineStudent from "../lib/onlineStudent.js";
import type * as lib_owl from "../lib/owl.js";
import type * as lib_owlDb from "../lib/owlDb.js";
import type * as lib_owlTest from "../lib/owlTest.js";
import type * as lib_owlVoice from "../lib/owlVoice.js";
import type * as lib_owner from "../lib/owner.js";
import type * as lib_path from "../lib/path.js";
import type * as lib_phone from "../lib/phone.js";
import type * as lib_photos from "../lib/photos.js";
import type * as lib_predPaper from "../lib/predPaper.js";
import type * as lib_profile from "../lib/profile.js";
import type * as lib_progress from "../lib/progress.js";
import type * as lib_push from "../lib/push.js";
import type * as lib_questions from "../lib/questions.js";
import type * as lib_quests from "../lib/quests.js";
import type * as lib_race from "../lib/race.js";
import type * as lib_raceRows from "../lib/raceRows.js";
import type * as lib_roster from "../lib/roster.js";
import type * as lib_rsa from "../lib/rsa.js";
import type * as lib_sakarath from "../lib/sakarath.js";
import type * as lib_seal from "../lib/seal.js";
import type * as lib_sha256 from "../lib/sha256.js";
import type * as lib_sim from "../lib/sim.js";
import type * as lib_skillBook from "../lib/skillBook.js";
import type * as lib_skillKeys from "../lib/skillKeys.js";
import type * as lib_skills from "../lib/skills.js";
import type * as lib_stamp from "../lib/stamp.js";
import type * as lib_status from "../lib/status.js";
import type * as lib_syllabus from "../lib/syllabus.js";
import type * as lib_timeline from "../lib/timeline.js";
import type * as lib_us from "../lib/us.js";
import type * as lib_usTalk from "../lib/usTalk.js";
import type * as lib_usToday from "../lib/usToday.js";
import type * as lib_usXp from "../lib/usXp.js";
import type * as lib_videos from "../lib/videos.js";
import type * as lib_wholeUnit from "../lib/wholeUnit.js";
import type * as lib_work from "../lib/work.js";
import type * as link from "../link.js";
import type * as linkThreads from "../linkThreads.js";
import type * as manager from "../manager.js";
import type * as marks from "../marks.js";
import type * as money from "../money.js";
import type * as online from "../online.js";
import type * as owl from "../owl.js";
import type * as owlTest from "../owlTest.js";
import type * as paper from "../paper.js";
import type * as paperMake from "../paperMake.js";
import type * as people from "../people.js";
import type * as photos from "../photos.js";
import type * as preview from "../preview.js";
import type * as progress from "../progress.js";
import type * as push from "../push.js";
import type * as pushSubs from "../pushSubs.js";
import type * as race from "../race.js";
import type * as sakarath from "../sakarath.js";
import type * as sessions from "../sessions.js";
import type * as setup from "../setup.js";
import type * as sim from "../sim.js";
import type * as skillBook from "../skillBook.js";
import type * as state from "../state.js";
import type * as students from "../students.js";
import type * as teach from "../teach.js";
import type * as tries from "../tries.js";
import type * as us from "../us.js";
import type * as videoHost from "../videoHost.js";
import type * as videos from "../videos.js";
import type * as work from "../work.js";
import type * as workbook from "../workbook.js";

/**
 * A utility for referencing Convex functions in your app's API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
declare const fullApi: ApiFromModules<{
  ai: typeof ai;
  attendance: typeof attendance;
  auth: typeof auth;
  bookings: typeof bookings;
  boss: typeof boss;
  brands: typeof brands;
  calls: typeof calls;
  catalog: typeof catalog;
  chat: typeof chat;
  clock: typeof clock;
  coins: typeof coins;
  consult: typeof consult;
  crons: typeof crons;
  demo: typeof demo;
  desk: typeof desk;
  duty: typeof duty;
  families: typeof families;
  family: typeof family;
  familyLessons: typeof familyLessons;
  familyVideos: typeof familyVideos;
  fighterFiles: typeof fighterFiles;
  fighterStore: typeof fighterStore;
  focus: typeof focus;
  gov: typeof gov;
  help: typeof help;
  lessonLink: typeof lessonLink;
  lessonStore: typeof lessonStore;
  lessons: typeof lessons;
  "lib/ai": typeof lib_ai;
  "lib/aiAuto": typeof lib_aiAuto;
  "lib/appTime": typeof lib_appTime;
  "lib/auth": typeof lib_auth;
  "lib/backend": typeof lib_backend;
  "lib/book": typeof lib_book;
  "lib/bookings": typeof lib_bookings;
  "lib/boss": typeof lib_boss;
  "lib/chat": typeof lib_chat;
  "lib/claims": typeof lib_claims;
  "lib/coins": typeof lib_coins;
  "lib/consult": typeof lib_consult;
  "lib/cover": typeof lib_cover;
  "lib/day": typeof lib_day;
  "lib/dept": typeof lib_dept;
  "lib/family": typeof lib_family;
  "lib/feeRows": typeof lib_feeRows;
  "lib/fighterFiles": typeof lib_fighterFiles;
  "lib/fn": typeof lib_fn;
  "lib/free": typeof lib_free;
  "lib/gov": typeof lib_gov;
  "lib/help": typeof lib_help;
  "lib/helpParts": typeof lib_helpParts;
  "lib/helpUs": typeof lib_helpUs;
  "lib/helpView": typeof lib_helpView;
  "lib/homeWork": typeof lib_homeWork;
  "lib/key": typeof lib_key;
  "lib/ladder": typeof lib_ladder;
  "lib/leads": typeof lib_leads;
  "lib/lessonCore": typeof lib_lessonCore;
  "lib/lessons": typeof lib_lessons;
  "lib/marking": typeof lib_marking;
  "lib/master": typeof lib_master;
  "lib/member": typeof lib_member;
  "lib/money": typeof lib_money;
  "lib/mux": typeof lib_mux;
  "lib/onlineStudent": typeof lib_onlineStudent;
  "lib/owl": typeof lib_owl;
  "lib/owlDb": typeof lib_owlDb;
  "lib/owlTest": typeof lib_owlTest;
  "lib/owlVoice": typeof lib_owlVoice;
  "lib/owner": typeof lib_owner;
  "lib/path": typeof lib_path;
  "lib/phone": typeof lib_phone;
  "lib/photos": typeof lib_photos;
  "lib/predPaper": typeof lib_predPaper;
  "lib/profile": typeof lib_profile;
  "lib/progress": typeof lib_progress;
  "lib/push": typeof lib_push;
  "lib/questions": typeof lib_questions;
  "lib/quests": typeof lib_quests;
  "lib/race": typeof lib_race;
  "lib/raceRows": typeof lib_raceRows;
  "lib/roster": typeof lib_roster;
  "lib/rsa": typeof lib_rsa;
  "lib/sakarath": typeof lib_sakarath;
  "lib/seal": typeof lib_seal;
  "lib/sha256": typeof lib_sha256;
  "lib/sim": typeof lib_sim;
  "lib/skillBook": typeof lib_skillBook;
  "lib/skillKeys": typeof lib_skillKeys;
  "lib/skills": typeof lib_skills;
  "lib/stamp": typeof lib_stamp;
  "lib/status": typeof lib_status;
  "lib/syllabus": typeof lib_syllabus;
  "lib/timeline": typeof lib_timeline;
  "lib/us": typeof lib_us;
  "lib/usTalk": typeof lib_usTalk;
  "lib/usToday": typeof lib_usToday;
  "lib/usXp": typeof lib_usXp;
  "lib/videos": typeof lib_videos;
  "lib/wholeUnit": typeof lib_wholeUnit;
  "lib/work": typeof lib_work;
  link: typeof link;
  linkThreads: typeof linkThreads;
  manager: typeof manager;
  marks: typeof marks;
  money: typeof money;
  online: typeof online;
  owl: typeof owl;
  owlTest: typeof owlTest;
  paper: typeof paper;
  paperMake: typeof paperMake;
  people: typeof people;
  photos: typeof photos;
  preview: typeof preview;
  progress: typeof progress;
  push: typeof push;
  pushSubs: typeof pushSubs;
  race: typeof race;
  sakarath: typeof sakarath;
  sessions: typeof sessions;
  setup: typeof setup;
  sim: typeof sim;
  skillBook: typeof skillBook;
  state: typeof state;
  students: typeof students;
  teach: typeof teach;
  tries: typeof tries;
  us: typeof us;
  videoHost: typeof videoHost;
  videos: typeof videos;
  work: typeof work;
  workbook: typeof workbook;
}>;
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;
