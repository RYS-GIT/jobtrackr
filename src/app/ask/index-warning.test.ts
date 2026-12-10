import { describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";

const mocks = vi.hoisted(() => ({ notIndexed: false }));

vi.mock("@/lib/rag/index-coverage", () => ({
  anySourceNotIndexed: vi.fn(async () => mocks.notIndexed),
}));

import { INDEX_WARNING_TEXT, IndexWarning } from "./index-warning";

describe("IndexWarning", () => {
  it("renders nothing when everything is indexed", async () => {
    mocks.notIndexed = false;
    await expect(IndexWarning()).resolves.toBeNull();
  });

  it("renders the warning line when something is not indexed", async () => {
    mocks.notIndexed = true;
    const element = (await IndexWarning()) as ReactElement<{ children: string; role: string }>;
    expect(element.props.children).toBe(INDEX_WARNING_TEXT);
    expect(element.props.role).toBe("status");
  });

  it("tells the user how to fix it", () => {
    expect(INDEX_WARNING_TEXT).toContain("npm run rag:reindex");
  });
});
