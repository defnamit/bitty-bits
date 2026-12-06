# Bitty Bits — Some pixels have a private life.

**Hide files inside files. Share them without revealing what's inside.**

![](screenshots/1.png)

![](screenshots/2.png)

![](screenshots/3.png)

Bitty Bits is a client-side steganography tool that lets you hide messages, images, PDFs, and audio inside other images or PDFs using bit-level manipulation.

No uploads. No backend. Everything happens directly in your browser.

## ✨ Features

- **Image Steganography:** Hide content inside PNG, JPEG, and WebP images using Least Significant Bit (LSB) encoding.
- **File Embedding:** Hide text, images, and PDFs (up to 25 MB) inside supported carriers.
- **Audio Steganography:** Upload or record audio in MP3, WAV, M4A, WebM, or OGG formats.
- **Password Protection:** Encrypt hidden content using AES-256-GCM.
- **Expiry Control:** Set an optional expiry time for hidden content.
- **Client-Side Processing:** Files never leave your browser.
- **Integrity Verification:** Detect accidental payload corruption before extraction.

## ⚙️ How It Works

**Encoding**
1. Upload a PNG, JPEG, WebP, or PDF carrier.
2. Select the content you want to hide.
3. Add an optional password and expiry time.
4. Click *Hide message*.
5. Download the generated carrier file.

**Decoding**
1. Upload the previously generated carrier.
2. Click *Extract hidden message*.
3. Enter the password if encryption was enabled.
4. Retrieve your original content.

## 🧠 Technical Architecture

### 1. Encryption Layer

When password protection is enabled:

- Key derivation: PBKDF2 with SHA-256 (600,000 iterations).
- Encryption: AES-256-GCM.
- Salt: 16 bytes.
- Initialization Vector: 12 bytes.
- Authentication Tag: 128 bits.

Without a password, a SHA-256 checksum is used to detect accidental corruption. It does not provide protection against deliberate tampering.

### 2. Image Steganography

Uses **Least Significant Bit (LSB) encoding** to embed data into image pixels.

- Processes pixels sequentially in row-major order.
- Uses RGB channels, one bit per channel.
- Embeds bits MSB-first.
- Skips pixels with alpha values other than 255.
- Preserves the original alpha channel.

Approximate capacity:

`(Opaque Pixels × 3) / 8 − 38 bytes`

### 3. Payload Structure

The binary container uses big-endian encoding:

`PVLT | Version | Flags | Salt | IV | Length | Body`

The first 6 header bytes are used as AES-GCM additional authenticated data.

The decoder validates the magic identifier, version, flags, and payload length before extraction.

### 4. PDF Embedding

PDF carriers use `pdf-lib` to embed the sealed payload as a standard file attachment (`attachment.bin`).

- Existing pages remain untouched.
- The PDF is re-saved, so its original bytes are not preserved.
- Attachments may be visible in PDF viewers.
- Printing or PDF optimization may remove embedded attachments.
- Encrypted PDFs cannot be used as carriers.

The generated PDF is read back and verified before download.

## 🔐 Encryption vs. Steganography

These are two different concepts:

| Encryption | Steganography |
|---|---|
| Makes content unreadable. | Hides the existence of content. |
| Requires a key or password to decrypt. | Requires an extraction method. |
| Protects the content. | Conceals the content. |

Bitty Bits combines both to provide an additional layer of privacy.

**Security considerations:**
- Sequential LSB encoding is not resistant to steganalysis.
- Password protection is recommended for sensitive content.
- Recompression, resizing, or screenshots can destroy embedded image payloads.
- Expiry cannot recall content that has already been extracted or copied.
- Expiry enforcement depends on the device clock.
- Unencrypted payloads are checksummed, not authenticated against deliberate modification.

## 🛠️ Tech Stack

- React / TypeScript
- Vite
- Vitest
- Web Crypto API
- Canvas API
- pdf-lib

## 🚀 Getting Started

Clone the repository:

```bash
git clone <repository-url>
cd bitty-bits
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Run unit tests:

```bash
npm test
```

Build for production:

```bash
npm run build
```

Development server: `http://localhost:5173`

## 🌐 Deployment

Bitty Bits is a single-page application.

- `public/_redirects` and `netlify.toml` configure SPA routing.
- Other hosting providers need an equivalent rewrite rule directing routes to `index.html`.
- The application handles invalid routes through its own 404 page.
- Update the `og:image` URL in `index.html` to an absolute URL after deployment to enable link previews.

## 📌 Current Limitations

- No Web Worker offloading yet.
- No password-derived randomized embedding positions.
- PDF attachments are not invisible to viewers that inspect embedded files.
- Image payloads are vulnerable to transformations such as resizing and recompression.
- UI components currently live in `App.tsx` rather than being split into individual components.

## 🗺️ Roadmap

Potential improvements:

- Web Worker-based processing.
- Randomized LSB embedding positions.
- Improved steganalysis resistance.
- Better component separation and modular architecture.

## 👨‍💻 Author

**Namit Singh**
<script type="text/javascript" src="https://cdnjs.buymeacoffee.com/1.0.0/button.prod.min.js" data-name="bmc-button" data-slug="defnamit" data-color="#40DCA5" data-emoji="😶"  data-font="Cookie" data-text="Buy me a shawarma" data-outline-color="#000000" data-font-color="#ffffff" data-coffee-color="#FFDD00" ></script>

Created as an exploration of bit manipulation, cryptography, and digital steganography.

---

**Bitty Bits — Because not everything needs to be visible to be shared.**
