import ACCESS_ENUM from "@/access/accessEnum";
import { isGuestUser, shouldShowWelcome } from "@/access/welcome";

describe("welcome page", () => {
  const guest = { userRole: ACCESS_ENUM.NOT_LOGIN };
  const user = { userRole: ACCESS_ENUM.USER };

  it("treats missing users and the not-login role as guests", () => {
    expect(isGuestUser(undefined)).toBe(true);
    expect(isGuestUser({})).toBe(true);
    expect(isGuestUser(guest)).toBe(true);
    expect(isGuestUser(user)).toBe(false);
    expect(isGuestUser({ userRole: ACCESS_ENUM.ADMIN })).toBe(false);
  });

  it("shows the welcome page to guests opening the home page", () => {
    expect(shouldShowWelcome({ path: "/", query: {} }, guest)).toBe(true);
  });

  it("lets logged-in users, shared filters and other pages through", () => {
    expect(shouldShowWelcome({ path: "/", query: {} }, user)).toBe(false);
    expect(
      shouldShowWelcome({ path: "/", query: { tag: "数组" } }, guest)
    ).toBe(false);
    expect(shouldShowWelcome({ path: "/questions", query: {} }, guest)).toBe(
      false
    );
    expect(shouldShowWelcome({ path: "/welcome", query: {} }, guest)).toBe(
      false
    );
  });
});
