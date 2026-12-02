# TASK-007 browser check

Checked the real `public/apartment.glb` iteration-023 export in Chromium at 1600 × 1100.

- Before opening a door, the bedroom contents are hidden while the apartment and room boundary remain visible: [locked room](./locked-room.png).
- After opening `door-hinge-interior-05`, the bedroom contents appear and the menu offers only the enabled close action: [opened room](./opened-room.png).

The export came from the saved Blender file after the owner manually adjusted the contour markers. No Blender source files were changed.
