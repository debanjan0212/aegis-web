import { type NextRequest, NextResponse } from "next/server";
import { config } from "@/lib/config";
import { cookieOptions } from "@/lib/cookies";
import { startLogin } from "@/lib/oidc";
import { LOGIN_COOKIE, LOGIN_SECONDS, seal } from "@/lib/seal";

/** Step 1 of sign-in: remember what we asked for in a short-lived cookie, then send the browser to the provider. */
export async function GET(request: NextRequest) {
  try {
    const { url, pending } = await startLogin(request.nextUrl.searchParams.get("returnTo"));
    const response = NextResponse.redirect(url);
    response.cookies.set(
      LOGIN_COOKIE,
      await seal(pending, config().sessionSecret, LOGIN_SECONDS),
      cookieOptions(LOGIN_SECONDS),
    );
    return response;
  } catch (problem) {
    console.error("Sign-in could not start:", problem);
    return NextResponse.redirect(new URL("/sign-in?problem=provider", config().appUrl));
  }
}
