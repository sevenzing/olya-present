# TASK-007 browser check

Checked the real `public/apartment.glb` iteration-023 export in Chromium at 1600 × 1100. At load, all five interior leaves line up with their door openings. The explicit initial poses were set from the leaf and frame axes in the GLB, rather than relying on the model's initial pivot rotation.

- Before opening a door, the bedroom contents are hidden while the apartment and room boundary remain visible: [locked room](./locked-room.png).
- After opening `door-hinge-interior-05`, the bedroom contents appear and the menu offers only the enabled close action: [opened room](./opened-room.png).
- After closing that door, the bedroom contents disappear again and only the open action is enabled: [reclosed room](./reclosed-room.png).
- Hovering the real GLB node `olya-laptop` resolves to `laptop-work-room-model`; `lev-laptop` resolves to `laptop-big-room-model`. Each hover shows the laptop hint without selecting the other object: [Olya laptop](./olya-laptop-hover.png), [Lev laptop](./lev-laptop-hover.png).

The export came from the saved Blender file after the owner manually adjusted the contour markers. No Blender source files were changed.
