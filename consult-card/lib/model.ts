export const INITIAL_TITLE = "有需求点击图片咨询";
export const INITIAL_NOTE = "扫码添加微信，和我聊聊你的需求";
export const MAX_FILE = 3 * 1024 * 1024;
export const SITE = "https://zixun-card-72.chenjiangbo72.chatgpt.site";
export const CUSTOMER_URL = SITE + "/";
export type Profile = {
  version: string;
  title: string;
  note: string;
  published: boolean;
  hasImage: boolean;
  updated: number;
};
export const emptyProfile: Profile = {
  version: "none",
  title: INITIAL_TITLE,
  note: INITIAL_NOTE,
  published: false,
  hasImage: false,
  updated: 0,
};
export function imageURL(version: string, admin = false) {
  return (
    "/api/code?v=" + encodeURIComponent(version) + (admin ? "&manage=1" : "")
  );
}
