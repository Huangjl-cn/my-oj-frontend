import { computed, onBeforeUnmount, onMounted, reactive, ref, Ref } from "vue";

/** 做题页三块面板的宽度：题面和陪练可以拖，编辑器占剩下的 */
export type ProblemLayout = {
  /** 题面占整行宽度的比例（窗口变宽变窄时跟着变） */
  statement: number;
  /** 陪练面板的宽度，像素 */
  companion: number;
};

export const PANE_LIMITS = {
  /** 面板之间拖动条的宽度，也就是面板间距 */
  handle: 12,
  statementMin: 300,
  editorMin: 380,
  companionMin: 300,
  companionMax: 600,
  /** 题面收起后剩下的竖条宽度 */
  rail: 44,
  /** 拖到比题面最小宽度还窄这么多就收起；收起时往右拖过竖条这么多就展开 */
  snap: 100,
} as const;

export const DEFAULT_LAYOUT: ProblemLayout = {
  statement: 0.42,
  companion: 360,
};

const STORAGE_KEY = "myoj:problem-layout";

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), Math.max(min, max));

/**
 * 按可用宽度算出题面和陪练的实际像素宽度，保证编辑器至少有 editorMin。
 * 题面收起时只剩一条 rail 宽的竖条，记着的比例不变，展开时回到原来的宽度
 */
export const computeColumns = (
  width: number,
  layout: ProblemLayout,
  companionOpen: boolean,
  collapsed = false
) => {
  const { handle, statementMin, editorMin, companionMin, companionMax, rail } =
    PANE_LIMITS;
  const statementFloor = collapsed ? rail : statementMin;
  const companion = companionOpen
    ? clamp(
        layout.companion,
        companionMin,
        Math.min(companionMax, width - statementFloor - editorMin - 2 * handle)
      )
    : 0;
  if (collapsed) return { statement: rail, companion: Math.round(companion) };
  const statementAndEditor =
    width - handle - (companionOpen ? companion + handle : 0);
  const statement = clamp(
    layout.statement * width,
    statementMin,
    statementAndEditor - editorMin
  );
  return { statement: Math.round(statement), companion: Math.round(companion) };
};

/** 拖动题面边上的竖条时，松手后会怎样：收起、展开，或者只是改宽度 */
export const snapIntent = (
  pixels: number,
  collapsed: boolean
): "collapse" | "expand" | null => {
  const { statementMin, rail, snap } = PANE_LIMITS;
  if (collapsed) return pixels > rail + snap ? "expand" : null;
  return pixels < statementMin - snap ? "collapse" : null;
};

const readLayout = (): ProblemLayout => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (
      saved &&
      Number.isFinite(saved.statement) &&
      saved.statement > 0 &&
      saved.statement < 1 &&
      Number.isFinite(saved.companion)
    ) {
      return { statement: saved.statement, companion: saved.companion };
    }
  } catch {
    // 存的东西坏了就用默认宽度
  }
  return { ...DEFAULT_LAYOUT };
};

export const useProblemLayout = (
  container: Ref<HTMLElement | null>,
  companionOpen: Ref<boolean>,
  /** 题面收起（由做题页管，换题时重新开始） */
  collapsed: Ref<boolean>
) => {
  const width = ref(0);
  const layout = reactive(readLayout());
  /** 正在拖：拖的时候不做宽度过渡，跟手 */
  const resizing = ref(false);
  /** 拖动中松手会收起 / 展开：先按松手后的样子画出来 */
  const intent = ref<"collapse" | "expand" | null>(null);
  const showCollapsed = computed(() =>
    intent.value ? intent.value === "collapse" : collapsed.value
  );
  const columns = computed(() =>
    computeColumns(
      width.value,
      layout,
      companionOpen.value,
      showCollapsed.value
    )
  );

  /** 量到宽度之前不写行内样式，先用 CSS 里的默认比例 */
  const gridStyle = computed(() => {
    if (!width.value) return undefined;
    const { handle } = PANE_LIMITS;
    const { statement, companion } = columns.value;
    return {
      gridTemplateColumns: companionOpen.value
        ? `${statement}px ${handle}px minmax(0, 1fr) ${handle}px ${companion}px`
        : `${statement}px ${handle}px minmax(0, 1fr)`,
    };
  });

  const save = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
    } catch {
      // 记不住也没关系，这次照样能拖
    }
  };

  let base = 0;
  /** 开始拖时的比例：拖到收起时还原它，展开后回到拖之前的宽度 */
  let baseRatio = layout.statement;

  const setStatement = (pixels: number) => {
    if (!width.value) return;
    const next = computeColumns(
      width.value,
      { ...layout, statement: pixels / width.value },
      companionOpen.value
    );
    layout.statement = next.statement / width.value;
  };

  const setCompanion = (pixels: number) => {
    layout.companion = computeColumns(
      width.value,
      { ...layout, companion: pixels },
      true,
      collapsed.value
    ).companion;
  };

  const statementHandle = {
    start: () => {
      base = columns.value.statement;
      baseRatio = layout.statement;
      resizing.value = true;
    },
    move: (dx: number) => {
      const next = base + dx;
      intent.value = snapIntent(next, collapsed.value);
      if (collapsed.value) {
        // 收起时往右拖：拖过一截才展开，展开后跟着手
        if (intent.value === "expand") setStatement(next);
        return;
      }
      if (intent.value === "collapse") layout.statement = baseRatio;
      else setStatement(next);
    },
    nudge: (dx: number) => {
      if (collapsed.value) {
        if (dx > 0) collapsed.value = false;
        return;
      }
      setStatement(columns.value.statement + dx);
      save();
    },
    reset: () => {
      collapsed.value = false;
      layout.statement = DEFAULT_LAYOUT.statement;
      save();
    },
    end: () => {
      if (intent.value === "collapse") collapsed.value = true;
      else if (intent.value === "expand") collapsed.value = false;
      intent.value = null;
      resizing.value = false;
      save();
    },
  };

  // 陪练在右边：往左拖是变宽
  const companionHandle = {
    start: () => {
      base = columns.value.companion;
      resizing.value = true;
    },
    move: (dx: number) => setCompanion(base - dx),
    nudge: (dx: number) => {
      setCompanion(columns.value.companion - dx);
      save();
    },
    reset: () => {
      layout.companion = DEFAULT_LAYOUT.companion;
      save();
    },
    end: () => {
      resizing.value = false;
      save();
    },
  };

  let observer: ResizeObserver | undefined;
  onMounted(() => {
    if (!container.value || typeof ResizeObserver === "undefined") return;
    observer = new ResizeObserver(([entry]) => {
      width.value = entry.contentRect.width;
    });
    observer.observe(container.value);
  });
  onBeforeUnmount(() => observer?.disconnect());

  return {
    gridStyle,
    columns,
    statementHandle,
    companionHandle,
    resizing,
    showCollapsed,
  };
};
