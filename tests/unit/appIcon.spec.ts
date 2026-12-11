import { createApp, h } from "vue";

import AppIcon from "@/components/ui/AppIcon.vue";
import { AppIconName } from "@/components/ui/icons";

const render = (name: AppIconName) => {
  const root = document.createElement("div");
  createApp({ render: () => h(AppIcon, { name }) }).mount(root);
  return root.querySelector("svg") as SVGSVGElement;
};

describe("AppIcon", () => {
  it("turns the spinner by itself, so places using it need no animation", () => {
    expect(render("spinner").classList.contains("spinning")).toBe(true);
    expect(render("play").classList.contains("spinning")).toBe(false);
  });
});
