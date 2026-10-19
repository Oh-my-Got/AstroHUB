# V0.11 — YouTube status, cache and player

Implemented and verified locally on 2026-10-13. Provider choice and constraints: ADR-028.

## Delivered

- Backend-only YouTube Data API adapter for curated video IDs. Validated live, scheduled, not-live and unknown results; missing videos and provider failures never become offline. No channel scraping or automatic discovery.
- Additive PostgreSQL stream cache migration applied. Freshness 15 minutes, stale visibility at most 24 hours, source-reference binding, concurrent request deduplication and exponential retry delay. Independent bounded refresh cycle; process-level quota guards and provider-error cooldown.
- One shared aggregate catalogue-cache request supplies independent weather and stream results. Home/account cache reads never call providers. Detail status enrichment runs after core HTML and keeps known feeds/source links available on failure.
- Explicitly activated YouTube SDK/iframe with autoplay disabled, accessible controls, close/switch cleanup, late-response guards, timeout/error/retry and source-link fallback. No iframe, SDK, remote poster or media request before activation; no players in catalogue cards.
- Responsive detail layout with a single media area; narrow/short layouts retain ordinary scrolling and no-JS source links.

## Verification

- Backend and frontend production builds pass. Astro/TypeScript checks 68 files with zero errors, warnings or hints. Diff whitespace check passes.
- Four backend stream tests pass: provider payload/identity validation, explicit status mapping, missing-video unknown, request/key boundary, quota backoff, concurrent deduplication, TTL, preserved timestamps, stale expiry and no false offline on failure.
- Controlled browser stream tests pass: no media requests before activation even after scroll/hover; SDK failure and retry; only one iframe during switching; stale callback rejection; local player error; close; no-JS links; widths 1280/320 and short 1024x360; one aggregate cache request on home.
- Existing weather browser suite passes after the aggregate transport change, including deferred reads, partial failures, card/focus preservation, retry, stale timestamps and no-JS core.
- Existing favorites browser suite passes, including no-JS actions, rollback, focus, concurrent removal, cross-tab logout, return context and isolated list failure. Production shell passes 20 no-JS page/viewport checks.

## Real provider check

User supplied YOUTUBE_API_KEY only through ignored backend/.env. The live test used public Subaru-Asahi Star Camera video `pIqjCQRaLf0`, identified through the Subaru/NAOJ camera context and its public YouTube result. On 2026-10-13 the real API returned **not live, embeddable**. This is not represented as a currently active broadcast. A second read retained the same checkedAt, confirming persisted cache reuse.

An actual YouTube SDK and iframe reached the ready event only after explicit activation in a clean browser context, with no provider resource requests before the click. This verifies player initialization, not continuous playback or a currently live stream. The temporary observatory/feed and associated cache were removed after verification. Existing catalogue records and user accounts were preserved. Screenshot: `frontend/test-results/stream-live-provider.png`.

Repeat controlled checks with backend `npm run test:streams` and frontend `npm run test:streams`. The separately opt-in live check is frontend `npm run test:streams-live` with LIVE_STREAM_CHECK=1 and a configured backend environment; it consumes real API quota and cleans up its temporary records.

## Configuration and remaining scope

- Enable YouTube Data API v3; keep YOUTUBE_API_KEY in backend/.env. Restart backend after changes. Use an API-restricted backend key appropriate to the deployment.
- A supported feed has provider `YouTube`, type `video`, an 11-character video ID in embedRef and its public source URL. Only verified selected feeds should enter the catalogue; V0.12 owns final population. No permanent demonstration feed was added in V0.11.
- STREAM_REFRESH=disabled stops the background cycle. NODE_ENV=test also disables it. Ordinary tests explicitly disable the live key; the opt-in live check uses it.
- Limits/deduplication are process-local. Multi-instance deployment needs shared quota coordination. While running normally, background cleanup removes expired metadata; stopped/disabled instances cannot run cleanup and must purge before public operation resumes.
- Google recent-auth hardening remains deferred under V0.9. Public publication/privacy disclosures and final deployment are not completed by this slice.

Sources: [Subaru observing page](https://www.naoj.org/Observing/), [NAOJ cameras](https://www.nao.ac.jp/en/livecam/), [YouTube video fields](https://developers.google.com/youtube/v3/docs/videos), [iframe API](https://developers.google.com/youtube/iframe_api_reference). The official Subaru camera redirect currently leads to the publisher channel; video IDs can change and must be reverified when populating V0.12.
