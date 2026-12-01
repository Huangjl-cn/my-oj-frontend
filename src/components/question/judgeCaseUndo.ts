import message from "@arco-design/web-vue/es/message";
import { h } from "vue";

import { JudgeCaseItem, JudgeCases } from "@/composables/useJudgeCases";

/** 删掉一个用例，提示里带「撤销」 */
export const removeJudgeCaseWithUndo = (
  cases: JudgeCases,
  item: JudgeCaseItem
) => {
  const index = cases.removeCase(item);
  if (index < 0) return;
  let undone = false;
  const toast = message.info({
    content: () =>
      h("span", [
        `已删除用例 ${index + 1}`,
        h(
          "button",
          {
            type: "button",
            style:
              "margin-left:12px;border:0;background:none;color:inherit;font:inherit;font-weight:600;text-decoration:underline;cursor:pointer",
            onClick: () => {
              if (undone) return;
              undone = true;
              cases.restoreCase(item, index);
              toast.close();
            },
          },
          "撤销"
        ),
      ]),
    duration: 5000,
  });
};
