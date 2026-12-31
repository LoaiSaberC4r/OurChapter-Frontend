---
name: oc-visual-validation
description: >-
  Execute OurChapter mandatory browser-based visual, RTL/LTR, responsive,
  motion, state, accessibility, and runtime validation with safe synthetic
  evidence. Use during Step 13 of any UI implementation task because Build
  Passed does not equal Experience Approved.
---

# OurChapter Browser & Visual Validation Workflow

Use this workflow during **Step 13** of [10-MANDATORY-DESIGN-WORKFLOW.md](../../../docs/design/10-MANDATORY-DESIGN-WORKFLOW.md). **`Build Passed ≠ Experience Approved`**.

## Mandatory Steps

1. **Load Validation Criteria:**
   - Consult Section 4 of [10-MANDATORY-DESIGN-WORKFLOW.md](../../../docs/design/10-MANDATORY-DESIGN-WORKFLOW.md), Section 3 (Visual Validation Checklist) of [11-DESIGN-QUALITY-GATES.md](../../../docs/design/11-DESIGN-QUALITY-GATES.md), and [09-RESPONSIVE-AND-ACCESSIBILITY.md](../../../docs/design/09-RESPONSIVE-AND-ACCESSIBILITY.md).
2. **Enforce Safe Synthetic Fixtures Only (Hard Gate):**
   - Use development/synthetic accounts, data, and media exclusively. **NEVER** expose real private memories, user photos, credentials, tokens, or QR material in browser sessions, screenshots, recordings, or logs.
3. **Inspect the Running App Across Required Dimensions (Proportionally to Mode):**
   - **Viewports:** Desktop (`>= 1024px`), Tablet (`640–1023px`), Mobile (`< 640px`).
   - **Directions:** Arabic RTL (`dir="rtl"`) and English LTR (`dir="ltr"`), verifying connected Arabic letter shaping, logical layout, mirrored directional chrome, unmirrored photography/canvas, and live in-place language toggle.
   - **Visual & Typography:** Hierarchy, WCAG 2.2 AA contrast, `200%` text zoom reflow, photo framing/quality.
   - **Motion & Reduced Motion:** Smoothness, transitions, signature interactions, micro-interactions, interruptibility, and full `prefers-reduced-motion: reduce` parity.
   - **Complete States:** Default, hover, focus, active, disabled, loading, empty, success, error, warning/409, offline, validation, restricted, unavailable (as applicable).
   - **Accessibility & Runtime Health:** Keyboard tab order, `:focus-visible`, Escape + focus return, ARIA announcements, zero unexpected console errors, zero unexpected network errors.
4. **Capture & Report Honest Evidence:**
   - Record concrete screenshots, before/after comparisons (when redesigning), or motion evidence as applicable.
   - If browser execution is unavailable or partially blocked, explicitly mark Visual Validation as `Incomplete / Not Verified` and state what was skipped — **NEVER** fabricate visual observations or evidence.
