import { NextResponse, type NextRequest } from "next/server";

/**
 * Signed-out direct links to private areas go to the matching sign-in panel with
 * a validated internal destination (spec 01). Wrong-role and pending-enrollment
 * cases are explained in-app by the area guards, which can read fixture state.
 * Cookie presence is only a navigation hint: the guards and every API route validate
 * the server session (D1) before trusting it.
 */
const SESSION_COOKIE = "alr_session";

function sessionRole(req: NextRequest): string | null {
  const raw = req.cookies.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  try {
    const v = JSON.parse(decodeURIComponent(raw));
    return typeof v?.role === "string" ? v.role : null;
  } catch {
    return null;
  }
}

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (pathname.startsWith("/family/sign-in")) return NextResponse.next();
  const role = sessionRole(req);
  if (role || req.cookies.has("alr.sid") || req.cookies.has("__Host-alr.sid")) return NextResponse.next();

  const next = encodeURIComponent(pathname + search);
  const url = req.nextUrl.clone();
  url.search = "";
  if (pathname.startsWith("/teach")) {
    url.pathname = "/sign-in";
    url.search = `?role=teacher&next=${next}`;
  } else if (pathname.startsWith("/learn")) {
    url.pathname = "/sign-in";
    url.search = `?role=student&next=${next}`;
  } else {
    url.pathname = "/family/sign-in";
    url.search = `?next=${next}`;
  }
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/learn/:path*", "/teach/:path*", "/family/:path*", "/family"],
};
