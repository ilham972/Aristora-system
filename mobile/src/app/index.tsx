import { Redirect } from "expo-router";
import { Home } from "../home/Home";
import { current } from "../lib/accounts";

/** Home for the child on this phone; nobody signed in yet: Sign in. */
export default function Index() {
  if (!current()) return <Redirect href="/signin" />;
  return <Home />;
}
