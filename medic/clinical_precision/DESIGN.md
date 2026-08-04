---
name: Clinical Precision
colors:
  surface: '#fcf8fa'
  surface-dim: '#dcd9db'
  surface-bright: '#fcf8fa'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f6f3f5'
  surface-container: '#f0edef'
  surface-container-high: '#eae7e9'
  surface-container-highest: '#e4e2e4'
  on-surface: '#1b1b1d'
  on-surface-variant: '#45464d'
  inverse-surface: '#303032'
  inverse-on-surface: '#f3f0f2'
  outline: '#76777d'
  outline-variant: '#c6c6cd'
  surface-tint: '#565e74'
  primary: '#000000'
  on-primary: '#ffffff'
  primary-container: '#131b2e'
  on-primary-container: '#7c839b'
  inverse-primary: '#bec6e0'
  secondary: '#006c49'
  on-secondary: '#ffffff'
  secondary-container: '#6cf8bb'
  on-secondary-container: '#00714d'
  tertiary: '#000000'
  on-tertiary: '#ffffff'
  tertiary-container: '#001a42'
  on-tertiary-container: '#3980f4'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dae2fd'
  primary-fixed-dim: '#bec6e0'
  on-primary-fixed: '#131b2e'
  on-primary-fixed-variant: '#3f465c'
  secondary-fixed: '#6ffbbe'
  secondary-fixed-dim: '#4edea3'
  on-secondary-fixed: '#002113'
  on-secondary-fixed-variant: '#005236'
  tertiary-fixed: '#d8e2ff'
  tertiary-fixed-dim: '#adc6ff'
  on-tertiary-fixed: '#001a42'
  on-tertiary-fixed-variant: '#004395'
  background: '#fcf8fa'
  on-background: '#1b1b1d'
  surface-variant: '#e4e2e4'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 8px
  container-margin: 32px
  gutter: 24px
  section-gap: 48px
---

## Brand & Style
The design system is engineered for a premium medical SaaS environment where high-stakes data meets human empathy. The aesthetic is **Minimalist with Tactile Glassmorphism**, prioritizing clarity, focus, and a sense of "digital calm." 

The interface reflects the precision of surgical tools and the cleanliness of modern healthcare facilities. It leverages heavy whitespace to reduce cognitive load for busy practitioners, while using subtle frosted glass effects to manage depth and context without cluttering the primary workspace. The emotional response should be one of absolute reliability, sophisticated intelligence, and professional warmth.

## Colors
The palette is rooted in **Navy (#0F172A)** to establish authority and trust. **Emerald Green (#10B981)** is used purposefully for "Health Scores" and positive outcomes, acting as a visual sigh of relief. 

**Functional Accents:**
- **Light Blue (#3B82F6):** Used for primary actions, AI Coach interactions, and informative data points.
- **Orange (#F59E0B):** Reserved strictly for risks, critical alerts, and low mentorship health scores to ensure immediate visual triage.
- **Neutral Grays:** A range of Slate (50-200) is used for card backgrounds and borders to maintain a soft, non-clinical hierarchy against the pure white workspace.

## Typography
**Inter** is utilized across all levels for its exceptional legibility and neutral, systematic character. 

- **Headlines:** Use tighter letter-spacing and semi-bold weights to create a "Stripe-like" editorial feel.
- **Body Text:** Standard weight (400) with generous line heights to ensure long-form medical reports or AI summaries are easy to digest.
- **Data Labels:** Use the `label-sm` style with a slight tracking increase for metadata and status indicators to differentiate them from actionable content.

## Layout & Spacing
The layout follows a **12-column fluid grid** for desktop, transitioning to a single-column stack for mobile. 

- **Spaciousness:** Use a baseline 8px grid. Section gaps should be aggressive (48px+) to prevent the "claustrophobic" feel common in legacy medical software.
- **Sidebar:** A fixed-width (280px) glassmorphic sidebar contains primary navigation, allowing the main content area to breathe.
- **Data Densities:** While the overall layout is spacious, data tables and "Mentorship Health" lists should use compact internal padding (12px) to allow for side-by-side comparison of metrics.

## Elevation & Depth
This design system uses a combination of **Tonal Layering** and **Glassmorphism**.

- **Surface 0 (Background):** Pure White (#FFFFFF).
- **Surface 1 (Cards):** Soft Slate (#F8FAFC) with a 1px border (#E2E8F0).
- **Surface 2 (Overlays/Sidebars):** Semi-transparent white (opacity 80%) with a `blur(20px)` backdrop filter. This creates a "frosted" look that feels premium and light.
- **Shadows:** Use extremely diffused "ambient" shadows. A 10% opacity Navy tint (0 20px 50px -12px) should be applied only to the highest level modals and the AI Coach interface to make them feel as if they are floating above the data.

## Shapes
The shape language is dominated by **large, friendly radii**. 

- **Primary Cards:** Use `rounded-2xl` (1.5rem / 24px) to create a soft, approachable frame for complex data.
- **Buttons and Inputs:** Use `rounded-lg` (0.5rem / 8px) for a more precise, professional tool-like feel.
- **Status Rings:** Circular forms (pill-shaped) for health scores and progress indicators to reinforce the "human" element of the platform.

## Components
- **Buttons:** Primary buttons use Navy (#0F172A) with white text. Secondary buttons use a subtle Slate-100 ghost style. Focus states should use a 2px Light Blue ring.
- **Health Score Rings:** Multi-layered SVG rings. The outer ring shows progress, colored dynamically based on score (Green > 80, Blue 50-80, Orange < 50).
- **AI Coach Interface:** A dedicated "floating drawer" with glassmorphic background. Messages from the AI are styled in Surface 1 (Slate-50) cards with a subtle blue left-border accent.
- **Status Chips:** Small, high-contrast pills. "At Risk" chips use a soft Orange background with dark Orange text to ensure WCAG 2.2 AA contrast compliance.
- **Interactive Charts:** Use thin strokes (1.5pt) for line charts with soft area-fills (gradients) below the line to indicate volume and trend.
- **Inputs:** Modern "minimal" style—no heavy borders, only a bottom border or a very light Slate-200 full border that darkens/thickens slightly on focus.