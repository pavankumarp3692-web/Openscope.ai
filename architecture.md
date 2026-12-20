# OpenScope — Architecture & Design

## Product architecture

OpenScope is a writing and discovery website served by a small Node.js/Express container. The browser calls same-origin endpoints; Express makes server-side requests to the Manus runtime API for AI text generation and to Wikipedia/Wikimedia Commons for reference and media discovery. The only generative capability is text writing; images and videos are discovered from Commons and are not generated or altered.

`POST /api/write` validates a fixed format/mode/length allowlist and bounded topic, audience, and tone fields; it applies a per-IP limit of five requests per minute, sends a request to `${MANUS_API_URL}/v1/chat/completions` with the server-only `MANUS_API_KEY` and the catalog-confirmed `gemini-3.5-flash-lite` model, uses `max_tokens` capped at 2,048, and aborts upstream requests after 45 seconds. The API key is not sent to browser code. Generated writing appears as plain text with explicit AI disclosure and copy/download actions. Users should review and fact-check output.

`GET /api/info?q=` returns a short list of English Wikipedia intro extracts and linked article URLs. `GET /api/media?q=&type=image|video` searches the Commons file namespace, filters by file media type, and returns thumbnail/original URLs with creator, license, attribution, and source-page metadata. For each submitted topic, the browser also builds new-tab links to that exact query on Google Images and Pinterest; it does not scrape or proxy those platforms or render their search thumbnails inside OpenScope. `GET /api/media/download?title=` resolves a Commons file title, verifies its source host and reported reusable license, then redirects the browser to the original Commons upload so the source hosts the media transfer. External media fetches stay fixed to Wikimedia APIs and upload hosts; user text is never treated as a fetch URL. No image- or video-generation provider is called.

Reference and media search results are briefly cached in memory and API routes are rate-limited. Source text and license fields are rendered as text, not HTML. Downloads are offered only when a recognizable reusable license is reported; the visitor is directed to inspect the file's source page and satisfy its item-specific terms. YouTube or other platform video downloads are not provided.

## Design

Candidate directions were Field Guide Editorial (0.08), Swiss Research Desk (0.05), and Botanical Atlas (0.03). **Selected: Field Guide Editorial.**

**Design movement:** contemporary field-guide editorial, borrowing the restraint and provenance cues of a well-kept reference library.

**Core principles:** make sources visible; give facts room to breathe; present licensing beside the media; keep controls quiet and direct. A result should always make it easy to inspect its source.

**Color philosophy:** warm paper backgrounds soften a research task, deep evergreen signals trustworthy navigation, and muted sage marks secondary state without competing with the content. The signature brand color is evergreen `#1d6049`.

**Layout paradigm:** the writing workspace is the primary entry point, followed by compact reference and media search. Results use a responsive card grid where media comparison benefits from parallel viewing, while reference overviews remain visually anchored. On narrow screens, controls and cards collapse into a readable single column.

**Signature elements:** numbered mode labels, circular field-mark logo, and compact provenance/license rows repeated consistently on image and video cards; the writing output uses an editorial reading surface.

**Interaction and animation:** writing generation is explicit and reports status; tabs announce their selected state; results report source and count; controls remain keyboard reachable. Motion is limited to a restrained loading indicator and short focus/hover transitions, with no autoplay and no decorative scroll effects.

**Typography system:** system sans-serif for interface and reference text, chosen for reliable multilingual coverage and fast loading; Georgia provides the single editorial reading accent. Monospaced uppercase labels mark source/status metadata. Headlines use tight tracking and generous line height in body copy.

**Brand essence:** an approachable writing workspace paired with source-led discovery and licensed media. Personality: curious, careful, clear.

**Brand voice:** headlines are concise invitations to investigate; calls to action name the next step; AI and rights microcopy is precise and non-legalistic. Examples: “Make room for what comes next.” and “Open source & license.”

**Wordmark and logo:** a simple OpenScope wordmark paired with a circular three-bar field mark—the bars suggest looking across references, not a play button or generative sparkle.

## Requirements

- Provide an AI-assisted workspace for scripts, essays, novels, and other fixed supported formats, with controls for brief, audience, tone, length, and draft versus outline.
- Disclose generated text as AI-generated and support copy and plain-text download.
- Keep Manus API credentials server-side; call the configured runtime endpoint with `gemini-3.5-flash-lite`, bounded input, fixed options, no more than 2,048 output tokens, a per-IP limit, and an upstream timeout.
- Provide reference-based information lookups with attributed excerpts and direct links to original pages.
- Search images and video files in Wikimedia Commons without generating or editing media.
- Provide exact-query Google Images and Pinterest links in new tabs without copying or downloading their search results.
- Display creators, licenses, attribution details, and source pages where available; allow downloads only when a recognizable reusable license is returned and direct users to verify exact file terms.
- Keep the interface responsive and search behavior safe with fixed upstream hosts, bounded query lengths, caching, rate limits, and text-only rendering of metadata.
