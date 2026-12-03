import { Redirect } from "expo-router";
import { Main } from "../home/Main";
import { current } from "../lib/accounts";

/** The child on this phone (his Home, the tabs); nobody signed in yet: Sign in. */
export default function Index() {
  const kid = current();
  if (!kid) return <Redirect href="/signin" />;
  return <Main key={kid.id} kid={kid} />;
}
