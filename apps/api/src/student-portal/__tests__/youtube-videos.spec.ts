import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { StudentPortalService } from '../student-portal.service';

describe('YouTube Long-Form Video Filtering & Pagination', () => {
  it('excludes Shorts, returns 3 long-form videos on page 1, and paginates without Shorts', async () => {
    const svc = new StudentPortalService({} as any);
    const rssXml = `
      <feed>
        <entry><yt:videoId>short1</yt:videoId><title>Short 1</title><published>2026-12-12T10:00:00Z</published></entry>
        <entry><yt:videoId>long1</yt:videoId><title>Long 1</title><published>2026-12-11T10:00:00Z</published></entry>
        <entry><yt:videoId>short2</yt:videoId><title>Short 2</title><published>2026-12-10T10:00:00Z</published></entry>
        <entry><yt:videoId>long2</yt:videoId><title>Long 2</title><published>2026-12-09T10:00:00Z</published></entry>
        <entry><yt:videoId>long3</yt:videoId><title>Long 3</title><published>2026-12-08T10:00:00Z</published></entry>
        <entry><yt:videoId>long4</yt:videoId><title>Long 4</title><published>2026-12-07T10:00:00Z</published></entry>
      </feed>
    `;

    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (url: any) => {
      const u = String(url);
      if (u.includes('feeds/videos.xml')) {
        return { ok: true, text: async () => rssXml } as any;
      }
      if (u.includes('/shorts/short')) {
        return { status: 200 } as any;
      }
      return { status: 303 } as any;
    }) as any;

    try {
      const p1 = await svc.getLatestYoutubeVideos(1, 3);
      assert.strictEqual(p1.videos.length, 3);
      assert.deepStrictEqual(
        p1.videos.map((v: any) => v.id),
        ['long1', 'long2', 'long3'],
      );
      assert.strictEqual(p1.hasMore, true);

      const p2 = await svc.getLatestYoutubeVideos(2, 3);
      assert.strictEqual(p2.videos.length, 1);
      assert.strictEqual(p2.videos[0].id, 'long4');
      assert.strictEqual(p2.hasMore, false);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
