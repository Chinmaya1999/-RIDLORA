# Design system

Source: `packages/ui/src/tokens.css`. Live preview: `/styleguide`. These are starting proposals, to be approved against the real logos and photography.

| | RIDLORA | MORVIKAFASHION |
|---|---|---|
| Character | Architectural, masculine, restrained | Editorial, elegant, soft |
| Display type | Archivo, uppercase, tight | Cormorant Garamond, mixed case |
| Body type | Inter | Jost |
| Surface / ink | `#F3F2EE` / `#101312` | `#FBF7F4` / `#221B1D` |
| Accent | `#263C32` forest | `#5B2A3C` plum (interface only, never a garment) |
| Controls | Square | Pill |

Set `data-brand="RIDLORA"` or `"MORVIKAFASHION"` on a container to theme it.

## Garment colours (fixed)
Jet Black `#111111` · Off White `#F0EDE5` · Charcoal Grey `#777B7D` · Forest Green `#263C32` · Navy Blue `#243A59`

## Layout and motion
12-column grid desktop, 4-column mobile; full-bleed campaign sections; 4:5 product imagery. Motion 300–700 ms with `cubic-bezier(0.22, 1, 0.36, 1)`, transform and opacity only, disabled for reduced-motion users.

## Logos
Master files go in storage untouched. Derive single-colour embroidery and print variants from them; never redraw. Each product shows only its own brand's mark unless an authorised admin chooses otherwise.

## Photography
Every product needs front, back and detail shots in each colour it is sold in. The editor additionally needs flat, evenly lit front, back and sleeve images per garment and colour: 4 garments × 2 brands × 5 colours × at least 2 views = 80 images minimum.
