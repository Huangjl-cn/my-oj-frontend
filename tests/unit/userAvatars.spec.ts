import {
  DEFAULT_USER_AVATAR,
  isUploadedAvatar,
  normalizeUserAvatar,
  resolveUserAvatar,
} from "@/constants/userAvatars";

const UPLOADED =
  "/img/pub/avatar/2026/12/0123456789abcdef0123456789abcdef.webp";

describe("user avatars", () => {
  it("knows avatars people uploaded to this site", () => {
    expect(isUploadedAvatar(UPLOADED)).toBe(true);
    expect(isUploadedAvatar(UPLOADED.replace("/pub/", "/check/"))).toBe(false);
    expect(isUploadedAvatar(UPLOADED.replace("avatar", "question"))).toBe(
      false
    );
    expect(isUploadedAvatar(`https://example.com${UPLOADED}`)).toBe(false);
    expect(isUploadedAvatar(`${UPLOADED}?x=1`)).toBe(false);
    expect(isUploadedAvatar(undefined)).toBe(false);
  });

  it("keeps presets and uploaded avatars, anything else becomes the default", () => {
    expect(normalizeUserAvatar(UPLOADED)).toBe(UPLOADED);
    expect(normalizeUserAvatar("avatar_adventurer_02")).toBe(
      "avatar_adventurer_02"
    );
    expect(normalizeUserAvatar("https://example.com/a.png")).toBe(
      DEFAULT_USER_AVATAR
    );
    expect(normalizeUserAvatar("")).toBe(DEFAULT_USER_AVATAR);
    expect(normalizeUserAvatar(undefined)).toBe(DEFAULT_USER_AVATAR);
  });

  it("shows an uploaded avatar from its address", async () => {
    await expect(resolveUserAvatar(UPLOADED)).resolves.toBe(UPLOADED);
  });
});
