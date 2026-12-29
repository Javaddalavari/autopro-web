# Hamrah Mechanic — Design System

This document is the project's visual source of truth. External DESIGN.md files are inspiration only; do not copy another brand's identity, logo, wording, or assets.

## Product context
- Product: همراه مکانیک — Iranian vehicle service and parts marketplace.
- Audience: vehicle owners, repair shops and technicians, and parts sellers.
- Language and layout: Persian-first, RTL by default; preserve correct Persian typography and readable mixed Persian/Latin content.
- Platforms: responsive website and mobile application. Keep web-specific patterns separate from native mobile interaction patterns.

## Brand direction
- Tone: professional, trustworthy, practical, modern.
- Core palette: petroleum/navy blue, white, and neutral gray. Reuse existing repository tokens where available.
- Accent: restrained warm gold for emphasis or important status, not as a dominant color.
- Avoid excessive gradients, glassmorphism, decorative borders, oversized rounded cards, and generic template layouts.

## Typography
- Prefer Vazirmatn for Persian UI.
- Establish a clear type scale and consistent line heights.
- Use readable weights; do not use thin text for important labels.
- Keep numbers, phone numbers, prices, and Latin technical terms legible in RTL contexts.

## Layout and interaction
- Design mobile-first, then expand for tablet and desktop.
- Use consistent spacing tokens and a clear grid.
- Keep primary actions obvious and consistent.
- Forms need persistent labels, helpful validation, keyboard support, and clear loading, success, and error states.
- Provide visible focus states and sufficient contrast.
- Do not rely on color alone to communicate status.
- Use semantic HTML for web and accessible native controls for mobile.
- Respect reduced-motion preferences; motion should communicate state or hierarchy, not distract.

## Marketplace-specific UI
- Clearly distinguish repairers, repair shops, parts sellers, and vehicle owners.
- Make service category, vehicle compatibility, location, price, availability, and provider trust signals easy to scan.
- Do not invent ratings, reviews, certifications, stock levels, or provider claims.
- Make location and map interactions usable without forcing users to grant location permission.
- Keep registration and onboarding concise, with role-specific fields.

## Quality gate
1. Check Persian copy, RTL direction, alignment, and mixed-script rendering.
2. Check responsive layouts at narrow mobile, tablet, and desktop widths.
3. Check keyboard navigation, focus visibility, labels, contrast, and accessible names.
4. Check loading, empty, error, and success states.
5. Run Web Design Guidelines on changed web UI.
6. Use Playwright CLI on the running site to exercise the main user journey and capture desktop/mobile screenshots.
7. Fix observed issues; do not claim a test passed unless it was actually run.

## External references
The .design-references/awesome-design-md directory is a catalog of third-party examples. Select only patterns that fit this product and this document. This project's own DESIGN.md takes precedence.
