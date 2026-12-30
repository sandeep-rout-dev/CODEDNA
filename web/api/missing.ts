/**
 * What the site answers for a file of its own that isn't there. vercel.json tells browsers to keep everything
 * in /assets and /vendor for a year, and can't leave out a "not found". For a few seconds after publishing, a new
 * page can be asked for before its files are everywhere, and the browser would then keep the gap for a year too.
 */
export default {
  fetch(): Response {
    return new Response("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  },
};
