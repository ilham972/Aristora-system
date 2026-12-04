// The phone's copy of the lesson core is the server's own file, byte for byte (convex/lib/lessonCore.ts: the server
// checks a script with it, the phone plays it with it). After changing the server's: cp it to src/lesson/core.ts.
import { readFileSync } from "node:fs";
import { join } from "node:path";

test("src/lesson/core.ts is convex/lib/lessonCore.ts", () => {
  const phone = readFileSync(join(__dirname, "../src/lesson/core.ts"), "utf8");
  const server = readFileSync(join(__dirname, "../../convex/lib/lessonCore.ts"), "utf8");
  expect(phone).toBe(server);
});
