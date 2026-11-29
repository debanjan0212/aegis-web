import { type NextRequest, NextResponse } from "next/server";
import { config } from "@/lib/config";
import { writeSession } from "@/lib/cookies";
import { finishLogin, type PendingLogin } from "@/lib/oidc";
import { LOGIN_COOKIE, unseal } from "@/lib/seal";

/** Step 2 of sign-in: the provider sends the browser back here with a code. Check it, then start the session. */
export async function GET(request: NextRequest) {
  const { appUrl, sessionSecret } = config();
  const pending = await unseal<PendingLogin>(request.cookies.get(LOGIN_COOKIE)?.value, sessionSecret);

  try {
    if (!pending) throw new Error("No sign-in was in progress, or it took longer than ten minutes.");
    const session = await finishLogin(request.nextUrl.search, pending);
    const response = NextResponse.redirect(new URL(pending.returnTo, appUrl));
    await writeSession(response.cookies, session);
    response.cookies.delete(LOGIN_COOKIE);
    return response;
  } catch (problem) {
    console.error("Sign-in could not finish:", problem);
    const response = NextResponse.redirect(new URL("/sign-in?problem=callback", appUrl));
    response.cookies.delete(LOGIN_COOKIE);
    return response;
  }
}
