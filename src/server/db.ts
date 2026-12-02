import "server-only";

import { collectionsOf, connect } from "./mongo";

export async function getDb() {
  return connect();
}

export async function collections() {
  return collectionsOf(await getDb());
}
