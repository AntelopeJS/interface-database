import path from "node:path";
import { ImplementInterface } from "@antelopejs/interface-core";

import * as Database from "../..";
import type { QueryStage } from "../../staged-query";
import { CreateOtherInstance } from "./other-instance";

type DatabaseModule = typeof Database;

const buildFolder = path.resolve(__dirname, "../..");

function isDatabaseModule(
  candidate: Partial<DatabaseModule>,
): candidate is DatabaseModule {
  return Object.keys(Database).every((name) => Object.hasOwn(candidate, name));
}

/** Loads a second copy of the interface, whose queries `answer` runs in place of a driver. */
export function BindStubbedModule(
  answer: (stages: QueryStage[]) => Promise<number | null | undefined>,
): DatabaseModule {
  const otherInstance = CreateOtherInstance([buildFolder]);
  const load = (file: string) => otherInstance(path.join(buildFolder, file));
  ImplementInterface(load("query.js"), {
    RunQuery: answer,
    ReadCursor: () => [],
    CloseCursor: () => undefined,
  });
  ImplementInterface(load("schema.js"), {
    Schemas: { register: () => undefined, unregister: () => undefined },
  });
  const other = load("index.js");
  if (!isDatabaseModule(other)) {
    throw new Error("The other instance does not expose the database exports");
  }
  return other;
}
