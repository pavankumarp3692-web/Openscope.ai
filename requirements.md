# OpenScope requirements

- Provide an AI-assisted writing workspace for scripts, essays, novels, and other supported formats, with topic/brief, audience, tone, length, and draft-or-outline controls.
- Clearly disclose that generated text is AI-generated; let visitors copy or download the result as plain text.
- Route all model requests through the server-side Manus runtime API using the configured `gemini-3.5-flash-lite` catalog model; never expose API credentials in browser code.
- Bound writing requests with input validation, a fixed format and length allowlist, a per-IP rate limit, an upstream timeout, and a maximum of 2,048 output tokens.
- Let visitors search topics and read concise reference summaries with links to the original Wikipedia articles.
- Offer separate information, image, and video result views.
- For a submitted image query, provide new-tab links to the matching Google Images and Pinterest searches; do not scrape, proxy, or copy their search results into OpenScope.
- Search Wikimedia Commons for image and video files without generating or editing media; show previews, creator, license, attribution, and source-page links when available.
- Offer OpenScope previews and downloads only for Commons results that provide a recognizable reusable license; preserve file-specific attribution and license information and direct users to review exact source terms. Do not download from Google Images or Pinterest.
- Keep the interface responsive, readable, and explicit about AI text limitations, source limitations, and media rights.
