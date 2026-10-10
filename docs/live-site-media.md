# Media to bring over from the old site

The text content from intheshadow.works has been ported, but the images and videos
couldn't be downloaded from the build environment. Every image in `src/content/` is
still a generated placeholder. This is the full list of media on the old site and
where each file should go. Drop images into the entry folder and point the entry's
`cover` / `gallery` fields at them (or do it in Keystatic).

Base URL: `https://intheshadow.works/wp-content/uploads/` (the `-1024x…` suffixes are
WordPress thumbnails; drop the suffix to get the full-size original).

## Installations (`src/content/works/`)

### helical/
- `2024/11/B9CFD3F0-0899-4E61-BBA1-A091F18B6599.jpeg` (cover; also the home "Installations" card)
- `2025/01/Helical-Photo-1.jpeg` (caption: "Photo from Noisily")
- `2025/01/Helical-Photo-2.jpg`
- `2025/01/Helical-Photo-5.jpg`
- Videos: `2025/01/Helical-Video-1.mov`, `-2.mov`, `-3.mov`, `-4.mov`, `-6.mov`

### a-moment-of-reflection/
- `2025/05/FE082F91-2EB8-4FF3-B905-7310FC9AD5ED.jpg`
- `2025/05/C209C5D7-416C-4BEC-9D7E-F90A4F3C3216.jpg`
- `2025/05/92F77E32-855F-45F9-93DA-B7B23AB1443B.jpg`
- `2025/05/A26513D5-2590-4BE6-986C-77CB9359D7E9.jpg`
- `2025/05/61AAF6A2-9970-4D4E-AAE8-7D75A2B9BF0A.jpg`
- `2025/05/08259E9B-770B-4AE8-BCF8-72282908FDBA.jpg`
- `2025/05/8069826B-5416-4F6B-B474-522A934CF223.jpg`

### iris/
- `2024/11/Screenshot-2024-11-21-at-13.39.39.png` (virtual render, not a photo)

## Commissions (`src/content/commissions/`)
- Home "Commissions" card image: `2024/11/822F0E83-8CCF-4E27-AF8F-E8E311DC1DE2.jpeg`
- No image of the Airspace LED logo was on the old site.

## Event lighting (`src/content/events/<slug>/`, as `poster` or gallery)

| File | Caption on old site | Entry |
|---|---|---|
| `2024/11/Seasoning-048.jpg` | Seasoning Festival @ Studio 18, 2025 | seasoning-festival-studio-18-2025 |
| `2026/03/Seasoning-Whale.jpeg` | Seasoning Festival @ Studio 18, 2025 | seasoning-festival-studio-18-2025 |
| `2024/11/Bela-Redshift-2302.jpg` | REDSHIFT @ Fish Factory, 2024 | redshift-fish-factory-2024 |
| `2024/11/CCBEBCA7-91DC-4B2E-80DD-42100709F5A2.jpg` | Seasoning @ The Island, 2023 | seasoning-the-island-2023 |
| `2024/11/Screenshot-2024-11-19-at-23.33.59.png` | Culprate & Friends @ GreenWorks | culprate-and-friends-green-works-2024 |
| `2024/11/4C102897-B711-47A4-92B7-D61B22BD4901_1_102_o.jpeg` | In:Motion: Skream @ The Island | in-motion-the-island-2024 |
| `2024/11/9V8A6093.jpg` | End of the Line @ Boomtown, 2024 | end-of-the-line-boomtown-2024 |
| `2024/11/Nov-20-Screenshot-from-VSCO.jpeg` | In:Motion: Firmly Rooted @ The Island, 2025 (home card says "Skream @ The Island, 2024") | in-motion-* |
| `2024/11/6C193D49-96E4-4C77-BCAA-0133E78DD3EC.jpg` | (none) | ? |
| `2024/11/6A9A098A-2A11-4D28-8C49-01CA501DC25B.jpg` | (none) | ? |

Videos (self-hosted on the old site; the new site embeds YouTube/Vimeo, or a file in `public/`):

| File | Caption | Entry |
|---|---|---|
| `2026/03/Airspace-Underground-Leeds-H.mp4` | Airspace Underground, Leeds 2023 | airspace-underground-leeds-2023 |
| `2026/03/Seasoning-Whale-V.mov` | Seasoning Festival @ Studio 18, Stroud 2025 | seasoning-festival-studio-18-2025 |
| `2026/03/Airspace-Beatport-Manchester-H.mov` | Car Park Tour @ Mayfield Depot, Manchester 2025 | airspace-beatport-car-park-tour-mayfield-depot-2025 |
| `2026/03/SEASONING-BRISTOL-MONTAGE.mp4` | Seasoning @ The Island, Bristol 2023 | seasoning-the-island-2023 |
| `2026/03/EotL-2025-H.mov` | End of the Line @ Boomtown 2025 | end-of-the-line-boomtown-2025 |
| `2026/03/Seasoning-Mannekins-H.mov` | Seasoning @ Studio 18, Stroud 2023 | seasoning-studio-18-2023 |
| `2026/03/Airspace-Beatport-Leeds-V.mov` | Car Park Tour @ Merrion Centre, Leeds 2025 | airspace-beatport-car-park-tour-merrion-centre-2025 |

## Site-wide
- Logo: `2024/11/SW-LOGO-notext-2024.png`
- Favicon / web icon: `2026/03/cropped-ShadowWorks-Web-Icon.png` (currently `public/favicon.svg` is a placeholder)
