# Design System — WMS_Logistik_PTM

Dokumen ini merangkum design tokens, pola komponen, dan keputusan desain untuk meningkatkan konsistensi UI/UX.

## Design Tokens

- Colors:
  - Primary: `--color-primary` (#0b57d0)
  - Secondary: `--color-secondary` (#1f6feb)
  - Accent: `--color-accent` (#00aa88)
  - Background: `--color-bg`
  - Surface: `--color-surface`
  - Text: `--color-text`
  - Muted: `--color-muted`
  - Border: `--color-border`
  - Success/Error: `--color-success` / `--color-error`

- Spacing (4/8 grid): `--space-1`..`--space-12`
- Radius: `--radius-sm`, `--radius-md`, `--radius-lg`
- Shadow: `--shadow-sm`, `--shadow-md`, `--shadow-lg`
- Typography: `--font-h1`, `--font-h2`, `--font-h3`, `--font-body`, `--font-small`
- Motion: `--dur` (220ms), `--ease`

## Komponen

- Button (variant: primary, secondary, ghost; size: sm, md, lg; loading)
- Input (label, helpText)
- Select (label, helpText)
- Toast (success/error)

Semua komponen mengikuti aksesibilitas dasar (role, aria-live, focus-visible).

## Responsivitas

- Breakpoints: 768px (tablet), 1280px (desktop)
- Kelas utilitas: `.container`, `.grid`, `.grid-cols-2`, `.stack`

## Micro-interactions

- Transisi 200–300ms pada hover/focus untuk navigasi dan tombol.
- Spinner untuk state loading pada tombol (`.spinner`).

## Aksesibilitas

- Outline fokus yang kontras (`*:focus-visible`).
- Skip to content di layout.
- Tabel dengan `caption` dan `aria-label`.

## Performa

- Menggunakan font system untuk menghindari blocking.
- Struktur CSS ringan dan reusable.

## Roadmap Dokumentasi

- Storybook komponen (rencana): `components/ui/*`
- Design decisions record (DDR) sederhana di repo `DOCS/`.
- Audit aksesibilitas (WCAG 2.1 AA) berkala.