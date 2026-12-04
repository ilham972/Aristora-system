// The Expo project and the app's permanent signing key, on the build machine only (docs/android.md, "The key").
//
//   node mobile/scripts/expo-key.cjs setup                    the Expo project and the key exist (each made once)
//   node mobile/scripts/expo-key.cjs sign <in.apk> <out.apk>  signs an APK with the key Expo keeps, then checks it
//
// The key is made once (keytool, random passwords) and kept by Expo: never in the repo, a log, a link or the chat. It
// must never change: an APK signed with another key can't install over the app (every family would have to remove it).
// The founder keeps a copy: expo.dev → the project → Credentials → Android → org.aristora.app → download.
//
// Needs EXPO_TOKEN (his Expo robot "Github", GitHub Secrets) and EAS_CLI_DIR: where eas-cli@27.11.0 is installed. Its
// own code talks to Expo (the same calls as `eas credentials`); `eas credentials` itself asks questions a build machine
// can't answer. Prints only what is safe to show: the account, the project, the certificate's SHA-256.

"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

const SLUG = "aristora";
const PACKAGE = "org.aristora.app";

const easDir = process.env.EAS_CLI_DIR;
if (!easDir || !fs.existsSync(path.join(easDir, "build"))) fail("EAS_CLI_DIR must point at an installed eas-cli (npm i -g eas-cli@27.11.0)");
if (!process.env.EXPO_TOKEN) fail("EXPO_TOKEN is missing (GitHub Secrets)");

const need = (p) => require(path.join(easDir, "build", p));
const { createGraphqlClient } = need("commandUtils/context/contextUtils/createGraphqlClient");
const { UserQuery } = need("graphql/queries/UserQuery");
const { AppQuery } = need("graphql/queries/AppQuery");
const { AppMutation } = need("graphql/mutations/AppMutation");
const { findProjectIdByAccountNameAndSlugNullableAsync } = need("project/fetchOrCreateProjectIDForWriteToConfigWithConfirmationAsync");
const android = need("credentials/android/api/GraphqlClient");
const { generateRandomKeystoreAsync } = need("credentials/android/utils/keystore");

const gql = createGraphqlClient({ accessToken: process.env.EXPO_TOKEN, sessionSecret: null });

function fail(msg) {
  console.error(`expo-key: ${msg}`);
  process.exit(1);
}

/** A secret GitHub must hide if anything ever prints it. */
function mask(value) {
  if (value && process.env.GITHUB_ACTIONS) console.log(`::add-mask::${value}`);
}

/** "AB:CD:…" or "abcd…" → "abcd…". */
const hex = (s) => String(s || "").replace(/[^0-9a-f]/gi, "").toLowerCase();

function summary(lines) {
  console.log(lines.join("\n"));
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.map((l) => `- ${l}`).join("\n") + "\n");
}

/** The robot's account: the one it has, or EXPO_ACCOUNT when it has several. */
async function account() {
  const me = await UserQuery.currentUserAsync(gql);
  const list = me.accounts || [];
  const wanted = process.env.EXPO_ACCOUNT;
  const acc = wanted ? list.find((a) => a.name === wanted) : list.length === 1 ? list[0] : null;
  if (!acc) fail(`pick the account with EXPO_ACCOUNT (the robot has: ${list.map((a) => a.name).join(", ") || "none"})`);
  return { me, acc };
}

/** The project (made once): its id, and what Expo's credential calls need to find the app. */
async function project(create) {
  const { me, acc } = await account();
  let id = process.env.EAS_PROJECT_ID || (await findProjectIdByAccountNameAndSlugNullableAsync(gql, acc.name, SLUG));
  let made = false;
  if (!id) {
    if (!create) fail(`no Expo project @${acc.name}/${SLUG}: run setup first`);
    id = await AppMutation.createAppAsync(gql, { accountId: acc.id, projectName: SLUG });
    made = true;
  }
  const app = await AppQuery.byIdAsync(gql, id);
  return { me, id, made, owner: app.ownerAccount.name, lookup: { account: app.ownerAccount, projectName: app.slug, androidApplicationIdentifier: PACKAGE } };
}

async function setup() {
  const p = await project(true);
  let creds = await android.getDefaultAndroidAppBuildCredentialsAsync(gql, p.lookup);
  let keyMade = false;
  if (!creds || !creds.androidKeystore) {
    const ks = await generateRandomKeystoreAsync(gql, { logEvent() {} }, p.id);
    mask(ks.keystorePassword);
    mask(ks.keyPassword);
    const saved = await android.createKeystoreAsync(gql, p.lookup.account, ks);
    if (creds) await android.updateAndroidAppBuildCredentialsAsync(gql, creds, { androidKeystoreId: saved.id });
    else await android.createAndroidAppBuildCredentialsAsync(gql, p.lookup, { name: "ARISTORA", isDefault: true, androidKeystoreId: saved.id });
    creds = await android.getDefaultAndroidAppBuildCredentialsAsync(gql, p.lookup);
    keyMade = true;
  }
  const k = creds && creds.androidKeystore;
  if (!k) fail("the key is not on Expo after making it");
  summary([
    `robot: ${p.me.firstName || p.me.__typename} (${p.me.__typename})`,
    `owner: ${p.owner}`,
    `project: @${p.owner}/${p.lookup.projectName} · id ${p.id}${p.made ? " · made now" : ""}`,
    `key: ${keyMade ? "made now" : "already there"} · ${k.type} · certificate SHA-256 ${hex(k.sha256CertificateFingerprint)}`,
    `the founder's copy: https://expo.dev/accounts/${p.owner}/projects/${p.lookup.projectName}/credentials`,
  ]);
}

/** apksigner from the newest Android build tools on the machine. */
function apksigner() {
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (!sdk) fail("ANDROID_HOME is not set");
  const tools = fs
    .readdirSync(path.join(sdk, "build-tools"))
    .filter((v) => /^\d+\.\d+\.\d+/.test(v))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const bin = path.join(sdk, "build-tools", tools[tools.length - 1] || "", "apksigner");
  if (!fs.existsSync(bin)) fail(`no apksigner under ${sdk}/build-tools`);
  return bin;
}

async function sign(input, output) {
  if (!input || !output || !fs.existsSync(input)) fail("usage: sign <in.apk> <out.apk>");
  const p = await project(false);
  const creds = await android.getDefaultAndroidAppBuildCredentialsAsync(gql, p.lookup);
  const k = creds && creds.androidKeystore;
  if (!k) fail("no key on Expo: run setup first");
  mask(k.keystorePassword);
  mask(k.keyPassword);
  const bin = apksigner();
  const dir = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP || os.tmpdir(), "key-"));
  const file = path.join(dir, "upload.jks");
  try {
    fs.writeFileSync(file, Buffer.from(k.keystore, "base64"), { mode: 0o600 });
    // The passwords go by the environment, never on the command line.
    const env = { ...process.env, ARISTORA_KS_PASS: k.keystorePassword, ARISTORA_KEY_PASS: k.keyPassword || k.keystorePassword };
    execFileSync(bin, ["sign", "--ks", file, "--ks-key-alias", k.keyAlias, "--ks-pass", "env:ARISTORA_KS_PASS", "--key-pass", "env:ARISTORA_KEY_PASS", "--out", output, input], {
      env,
      stdio: ["ignore", "inherit", "inherit"],
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  // The APK must carry one signer, and it must be the key Expo keeps.
  const out = execFileSync(bin, ["verify", "--print-certs", "--verbose", output]).toString();
  const signers = Number((out.match(/Number of signers: (\d+)/) || [])[1]);
  const cert = hex((out.match(/Signer #1 certificate SHA-256 digest: ([0-9a-fA-F:]+)/) || [])[1]);
  const v2 = /Verified using v2 scheme \(APK Signature Scheme v2\): true/.test(out);
  if (signers !== 1) fail(`the APK has ${signers || "no"} signers, not one`);
  if (!cert || cert !== hex(k.sha256CertificateFingerprint)) fail("the APK's certificate is not the key Expo keeps");
  if (!v2) fail("the APK is not signed with scheme v2");
  summary([`signed with the permanent key · certificate SHA-256 ${cert}`]);
}

const [cmd, ...args] = process.argv.slice(2);
const run = cmd === "setup" ? setup() : cmd === "sign" ? sign(args[0], args[1]) : Promise.reject(new Error("usage: setup | sign <in.apk> <out.apk>"));
run.catch((e) => fail(e && e.message ? e.message : String(e)));
