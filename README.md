# 3D Rigs and Mesh, written in three.js

## [▶ Watch the skeleton move](https://rezlala.github.io/3D-Rigs-Mesh/Skeleton.Demo/Skeleton.Moving.html)

Plays in your browser: arms, wrists, legs, back bends, neck twists, limb twists and a walk.

**Character rigs and meshes made entirely in three.js code.** No Blender files, no imported models: the skeleton, the body meshes, the hands, the skinning and the joint rules are all JavaScript you can read and change.

## What the code does

* **Skeleton:** one shared skeleton with named joints (`Character Motion Kit/rig_core.js`)
* **Mesh:** bodies built from soft distance shapes, one mesh per colour; hands from a smoothed box cage
* **Skinning:** every vertex tied to the joints and curves it came from, moved each frame
* **Joint rules:** elbows point outward, hand twist held to 180 degrees, grips that curl round an object (`arm.rules.js`)
* **Feet:** ankle, heel and toe pivots with an ankle limit (`joints3d.js`)
* **Look:** flat colour, one soft shade and an ink outline

## Folders

* `Animation Principles/Character.Design/Boards/Code/` : rigs (`*.rig.js`), meshes, hands and drawing helpers
* `Animation Principles/Code/` : shared arm rules and joint, foot and wrist base
* `Character Motion Kit/` : the skeleton

Needs `three` (npm). The modules draw to canvas, so run them in a browser. Folders match the import paths.

## Moving skeleton

`Skeleton.Demo/` : a full human skeleton, every bone built in three.js code, moving inside joint limits: arms, wrists (the radius turns round the ulna), legs, back bends, neck twists, four slice limb twists and a walk.

[Watch it live](https://rezlala.github.io/3D-Rigs-Mesh/Skeleton.Demo/Skeleton.Moving.html), or download `Skeleton.Demo/Skeleton.Moving.html` and open it in a browser. `skeleton.js` is the source, `build.mjs` rebuilds the page. The built page includes three.js (MIT licence).
