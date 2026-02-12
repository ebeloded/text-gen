import { describe, expect, test } from "bun:test";

import { formatVersion } from "../src/core/version";

describe("formatVersion", () => {
  test("returns cli version string", () => {
    expect(formatVersion()).toBe("text-gen 0.1.0");
  });
});
