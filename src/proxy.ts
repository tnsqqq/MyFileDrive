import { clerkMiddleware } from "@clerk/nextjs/server";
import { checkApiRateLimit } from "@/lib/rateLimit";

export default clerkMiddleware(async (auth, request) => {
  const pathname = request.nextUrl.pathname;

  if (/^\/drive(?:\/|$)/.test(pathname)) {
    const { isAuthenticated, redirectToSignIn } = await auth();
    if (!isAuthenticated) {
      return redirectToSignIn({ returnBackUrl: request.url });
    }
  }

  if (/^\/api(?:\/|$)/.test(pathname)) {
    const { isAuthenticated } = await auth();
    if (!isAuthenticated) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    const forwarded = request.headers.get("x-forwarded-for");
    const key = forwarded?.split(",")[0]?.trim() || "local";
    const rateLimit = checkApiRateLimit(key);
    if (!rateLimit.allowed) {
      return Response.json(
        { error: "Too many requests" },
        {
          status: 429,
          headers: {
            "Retry-After": String(rateLimit.retryAfterSeconds),
          },
        },
      );
    }
  }
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
