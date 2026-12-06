# Bitty bits — Your message. Invisible to the eye.

Client-side image steganography. Nothing is uploaded; there is no backend.

## Run
```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests (Vitest, includes real PNG round-trip)
npm run build
```

## Use
**Encode:** upload PNG/JPEG/WebP → type message → optional password → *Hide message* → download PNG.
**Decode:** upload the PNG exactly as downloaded → *Extract hidden message* → enter password if asked.

## Pipeline
`UTF-8 → (PBKDF2-SHA-256, 600k iters, 16-byte salt → AES-256-GCM, 12-byte IV, 128-bit tag) → container → 1-bit LSB in R,G,B → PNG`

Container (big-endian): `"PVLT"(4) | version(1) | flags(1) | salt(16) | iv(12) | length(4) | body`. The first 6 header bytes are AES-GCM additional data. Unencrypted mode zero-fills salt/iv and appends a SHA-256 checksum (detects accidental damage only, not tampering). The decoder validates magic, version, flags and bounds the length by image capacity before reading.

Embedding is sequential: row-major pixels, channels R,G,B, MSB-first. Pixels with alpha ≠ 255 are skipped (canvas premultiplication can alter their RGB); alpha is never modified. Capacity ≈ opaque pixels × 3 / 8 bytes minus the 38-byte header.

## Encryption vs steganography
Encryption makes content unreadable; steganography hides that content exists. Sequential LSB is **not** resistant to steganalysis — rely on the password. Any re-compression, resize, or screenshot destroys the payload.

## Not included
Web Worker offloading, password-derived randomized embedding, and fine-grained component split (Navbar/Hero/etc. live in `App.tsx`).

## v3: audio and expiry
Hidden content can also be audio (MP3, WAV, M4A, WebM, OGG; upload or record in the browser). An optional expiry time is stored inside the encrypted (or checksummed) body, so it cannot be edited without breaking authentication. Bitty bits refuses to open expired content, but this cannot recall content already extracted or copied, and it trusts the device clock. Unencrypted payloads are only checksummed, so a determined person can rewrite the expiry; use a password for tamper-evidence.

## v2: files as hidden content, PDF carriers
Carriers: PNG/JPEG/WebP (LSB, as above) or PDF. Hidden content: text, an image, or a PDF (up to 25 MB). The sealed envelope is `kind | mime | filename | bytes`, then encrypted or checksummed; container version 2 (version 1 text-only images still decode).
PDF carriers use no pixel steganography: the same container is added with pdf-lib as a standard embedded file (`attachment.bin`). Pages are untouched, but the file is re-saved (not byte-identical) and the attachment is visible in viewers that list attachments. Printing or optimising the PDF can strip it. Encrypted PDFs cannot be carriers. Output is read back and verified before download.

## Deployment and routing
This is a single-page app. `public/_redirects` and `netlify.toml` send every path to `index.html`, and the app shows its own 404 page for anything other than the homepage (the host still answers 200 for those paths). Other hosts need the same "rewrite all to index.html" rule. For link previews, change `og:image` in `index.html` to an absolute URL once the site has a domain.
