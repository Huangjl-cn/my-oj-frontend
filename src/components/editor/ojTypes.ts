/**
 * 沙箱 JavaScript 镜像里判题读写库（require("oj")）的类型，交给 Monaco 的 TypeScript 语言服务：
 * 写 JavaScript 时 TreeNode. 能补全 fromArray / toArray，root. 能补全 val / left / right。
 * 和沙箱仓库 deploy/docker/javascript/oj/index.js 保持一致。
 */
export const OJ_MODULE_TYPES = `
declare module "oj" {
  /** 单链表节点。用例里写成数组，比如 [1,2,3]；空链表是 [] */
  export class ListNode {
    constructor(val?: number, next?: ListNode | null);
    val: number;
    next: ListNode | null;
    /** [1,2,3] -> 链表的头；[] -> null */
    static fromArray(values: number[] | null): ListNode | null;
    /** 链表 -> [1,2,3]；null -> [] */
    static toArray(head: ListNode | null): number[];
  }

  /** 二叉树节点。用例里按层序写成数组，空位写 null，比如 [1,null,2,3]；空树是 [] */
  export class TreeNode {
    constructor(val?: number, left?: TreeNode | null, right?: TreeNode | null);
    val: number;
    left: TreeNode | null;
    right: TreeNode | null;
    /** 层序数组 -> 树的根；[] -> null */
    static fromArray(values: (number | null)[] | null): TreeNode | null;
    /** 树 -> 层序数组，末尾的 null 省略；null -> [] */
    static toArray(root: TreeNode | null): (number | null)[];
  }
}
`;
