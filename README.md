# Atelier VTON

A white-label fashion storefront where shoppers see every piece on their own photo, then order through WhatsApp with cash on delivery. Next.js App Router, TypeScript, Tailwind. No database needed.

## Start

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000.

## Performance modes

The store picks a mode for each device. Force one with the URL, or use the switcher in the footer:

| URL | Mode | What changes |
| --- | --- | --- |
| `/?tier=low` | Lite | No animation, blur or WebGL. 512px try-on photo. |
| `/?tier=mid` | Balanced | Motion and blur. 768px photo. |
| `/?tier=high` | Ultra | WebGL cloth, tilt, zoom loupe. 1024px photo. |

## Rebrand

Edit `src/config/store.config.ts`: name, copy, currency, WhatsApp number, colours. Then set `NEXT_PUBLIC_SITE_URL` to your domain. **The WhatsApp number is a placeholder: change it before taking orders.**

## Live AI try-on (optional)

Without any keys, the studio uses an interactive fit preview, and photos never leave the shopper's browser. To add AI renders, copy `.env.example` to `.env.local` and set `HF_TOKEN` or `HF_VTON_SPACE`.

- The default model, IDM-VTON, is licensed for **non-commercial use only** (CC BY-NC-SA 4.0). Use it for demos, and point `HF_VTON_SPACE` at a commercially licensed model before selling.
- The free Space often takes 20 to 60 seconds. The default limit is 15, after which the shopper keeps the fit preview. Raise `TRYON_TIMEOUT_MS` if your host allows it.
- Turning it on sends shoppers' photos to Hugging Face. Say so in your privacy policy.

## Products and photos

Products live in `src/data/products.json`. To add your own photos, see [README_ASSETS.md](README_ASSETS.md). To move to Supabase, follow `src/lib/repository/supabase.repository.stub.ts`.

The demo photography is AI-generated and shows no real people. Replace it with photos of your actual stock before selling.

## Check your changes

```bash
npm run lint
```

```bash
npm run build
```

```bash
npm start
```

With the server running, in a second terminal:

```bash
npm run qa
```

Fonts: Bodoni Moda and Instrument Sans, SIL Open Font License (texts in `src/app/fonts`).
