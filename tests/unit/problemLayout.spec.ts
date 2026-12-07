import {
  computeColumns,
  PANE_LIMITS,
  snapIntent,
} from "@/composables/problem/useProblemLayout";

describe("problem page column widths", () => {
  it("uses the saved ratio when there is room", () => {
    expect(
      computeColumns(1400, { statement: 0.4, companion: 360 }, true)
    ).toEqual({ statement: 560, companion: 360 });
  });

  it("always leaves the editor its minimum width", () => {
    const width = 1200;
    const { statement, companion } = computeColumns(
      width,
      { statement: 0.9, companion: 500 },
      true
    );
    const editor = width - statement - companion - 2 * PANE_LIMITS.handle;
    expect(editor).toBeGreaterThanOrEqual(PANE_LIMITS.editorMin);
    expect(companion).toBe(496);
  });

  it("keeps panels above their minimum", () => {
    expect(
      computeColumns(1400, { statement: 0.05, companion: 10 }, true)
    ).toEqual({
      statement: PANE_LIMITS.statementMin,
      companion: PANE_LIMITS.companionMin,
    });
  });

  it("ignores the companion width while the panel is closed", () => {
    expect(
      computeColumns(1000, { statement: 0.5, companion: 360 }, false)
    ).toEqual({ statement: 500, companion: 0 });
  });
});

describe("collapsing the statement", () => {
  it("leaves only the rail and gives the rest to the editor", () => {
    expect(
      computeColumns(1400, { statement: 0.4, companion: 360 }, false, true)
    ).toEqual({ statement: PANE_LIMITS.rail, companion: 0 });
  });

  it("lets the companion use the room the statement gave up", () => {
    const width = 1000;
    const open = computeColumns(
      width,
      { statement: 0.4, companion: 600 },
      true
    );
    const collapsed = computeColumns(
      width,
      { statement: 0.4, companion: 600 },
      true,
      true
    );
    expect(collapsed.companion).toBeGreaterThan(open.companion);
    const editor =
      width -
      collapsed.statement -
      collapsed.companion -
      2 * PANE_LIMITS.handle;
    expect(editor).toBeGreaterThanOrEqual(PANE_LIMITS.editorMin);
  });

  it("snaps closed only when dragged well past the minimum", () => {
    const { statementMin, snap, rail } = PANE_LIMITS;
    expect(snapIntent(statementMin - 20, false)).toBeNull();
    expect(snapIntent(statementMin - snap - 1, false)).toBe("collapse");
    expect(snapIntent(rail + 20, true)).toBeNull();
    expect(snapIntent(rail + snap + 1, true)).toBe("expand");
  });
});
