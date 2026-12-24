---
name: ketchup-video
disable-model-invocation: true
user-invocable: true
description: Build an evidenced <=10-slide catch-up storyboard or authorized silent captioned video since the last message. Invoke explicitly with /ketchup-video.
---

# /ketchup-video

**First read the [DSH adapter](../pstack/adapter.md).** Resolve all relative links from this skill's base directory. Apply host tool and approval gates at every step.

Start at the user's last message before this request. Show what happened in at most ten slides: one evidenced point per slide, built from actual captures, diffs or measured data. Label each outcome done, pending, failed or unchecked as appropriate. If a visible change has no capture, say so instead of drawing the missing screen. Put decisions needing a reply in text below the video.

When the user authorizes local rendering and a suitable renderer is already available, render a silent landscape video in an authorized output location outside the repo. Use the slides as frames, not a screen recording. Give each slide one short, burned-in subtitle in a separate bottom strip. Keep it fully on screen for at least one second per three **new words**, excluding transitions. Count the subtitle and new or changed labels (all words on slide one), not words inside screenshots.

Check the rendered file, not the planned timeline: sample one frame per slide at chat size for legibility and overlap. Measure each hold by comparing the output frames with the fully visible slide. Fix short holds or hidden captions, render again and repeat the check before delivering. Never install a renderer automatically. If rendering isn't available or authorized, or the output cannot be verified, give a text catch-up or storyboard and the waiting decisions. Say explicitly whether no video was produced or the render could not be verified.

Full context: [understand.md](../pstack/references/helpers/understand.md#ketchup-video).
