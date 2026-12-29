import { expect } from "chai";
import type { Query } from "../..";

/** Inserts rows through `query`, asserts `count` string IDs came back, and returns them. */
export async function InsertChecked(
  query: Query<string[]>,
  count: number,
): Promise<string[]> {
  const response = await query.run();
  expect(response).to.be.an("array");
  expect(response).to.have.lengthOf(count);
  for (const val of response) {
    expect(val).to.be.a("string");
  }
  return response;
}
