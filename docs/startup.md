# Startup visual correction (1.5 / web 88)

The 1.4 startup rendered a procedural canvas before storage restoration and then a fallback gradient before decoding the selected WebP. Android's system splash was also a different background color from its WebView. A correct final screenshot alone could not demonstrate this defect.

The HTML launch curtain is present before scripts and stylesheet imports, is opaque, and contains the existing native cards/lamp mark. The Android launch and WebView use the same launch color (#1b4142). Under the curtain, app state and the destination scene are prepared without showing interactive or procedural layers. The selected local painting must decode before reveal; a bounded 2.5s fallback is stable and cannot later be replaced by a delayed image. Two paint frames precede a short reveal; reduced motion uses no transition. The existing game transitions are not modified by the launch curtain.

Regression test: npm run test:startup samples every animation frame, verifies the initial canvas and app remain hidden/inert, and tests delayed, missing and timed-out scene images with warm game return. The standard offline scenery regression checks all five paintings in the complete cache. Device-specific composition of the native splash and physical WebView remains a separate Android acceptance check.

## Related visual and interaction corrections in the same version
The five approved local scenes retain their art and rotation policy. A small scene-specific pixel overlay animates each painting without replacing it, moving the UI, or making external requests. Hidden scenes and reduced-motion/calm mode stop animation. The artwork also starts decoding in parallel with state restoration to avoid a late gradient when returning quickly from a restored game.

World switching uses separate directional pixel-art journeys; source and destination scenes do not overlap. UI fades rather than sliding clipped controls, including the detective office whose art is part of the DOM. Alias' night sky is simplified near the title plaque. The settings gear is a restrained outline with the same button size and behavior. Scenery Easter-egg hitboxes and particle origins follow visible object geometry; empty space is inert and transitions/dialogs block interaction.

Regression coverage: frame-sequence startup, offline artwork/ambient lifecycle, all eight world directions at normal and reduced motion and compact/mobile sizes, and geometry tests for the five Alias objects plus the lakeside and hearth scenes.
