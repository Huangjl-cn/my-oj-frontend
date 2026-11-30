import { AppIconName } from "@/components/ui/icons";

export interface RailMenuItem {
  label: string;
  icon: AppIconName;
  /** 跳转的路径；和 action 二选一 */
  to?: string;
  action?: () => void;
  danger?: boolean;
  /** 右边的数字（比如待审核的题数），0 或不给就不显示 */
  badge?: number;
}
