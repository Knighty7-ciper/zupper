const RELEASE = "v1.11.0";
const APK_URL = `https://github.com/Knighty7-ciper/zupper/releases/download/${RELEASE}/zupper-1.11.0.apk`;
const AAB_URL = `https://github.com/Knighty7-ciper/zupper/releases/download/${RELEASE}/zupper-1.11.0-play.aab`;
const REPO_URL = "https://github.com/Knighty7-ciper/zupper";

function redirect(url) {
  return new Response(null, {
    status: 302,
    headers: { Location: url, "Cache-Control": "no-store" },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === "/download" || pathname === "/download.apk") {
      return redirect(APK_URL);
    }
    if (pathname === "/download/play" || pathname === "/download/aab") {
      return redirect(AAB_URL);
    }
    if (pathname === "/github") {
      return redirect(REPO_URL);
    }
    const response = await env.ASSETS.fetch(request);
    const missingPage =
      response.status === 404 &&
      !pathname.startsWith("/shots/") &&
      !pathname.startsWith("/fonts/") &&
      !/\.[a-z0-9]+$/i.test(pathname);
    if (missingPage) {
      return env.ASSETS.fetch(
        new Request(new URL("/", url).toString(), request)
      );
    }
    return response;
  },
};
