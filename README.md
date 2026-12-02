# 3D Rigs and Mesh, written in three.js

<p align="center"><a href="https://rezlala.github.io/3D-Rigs-Mesh/"><img src="media/Skeleton.Moving.gif" width="440" alt="A three.js human skeleton raising its arms, squatting, bending, twisting its neck and walking"></a></p>

## [▶ Turn it and press the moves yourself](https://rezlala.github.io/3D-Rigs-Mesh/)

The live version plays in your browser: arms, wrists, legs, back bends, neck twists, limb twists and a walk.

**Character rigs and meshes made entirely in three.js code.** No Blender files, no imported models: the skeleton, the body meshes, the hands, the skinning and the joint rules are all JavaScript you can read and change.

## What the code does

* **Skeleton:** one shared skeleton with named joints (`Character Motion Kit/rig_core.js`)
* **Mesh:** bodies built from soft distance shapes, one mesh per colour; hands from a smoothed box cage
* **Skinning:** every vertex tied to the joints and curves it came from, moved each frame
* **Joint rules:** elbows point outward, hand twist held to 180 degrees, grips that curl round an object (`arm.rules.js`)
* **Feet:** ankle, heel and toe pivots with an ankle limit (`joints3d.js`)
* **Full body:** four spine and three neck joints, collar bones that lift and swing, twist shared along each limb, limits on every joint, and limbs that can follow the torso or hold their direction (`body.rules.js`, moves in `body.moves.js`)
* **Corner fix:** elbows and knees stay pointed when bent and the inner side does not fold into itself (`joint.fix.js`)
* **Limb rule:** every posed frame is checked for both arms with hands and both legs with feet, joined and on show; a frame that fails throws (`limbs.rules.js`)
* **Face controls:** a few control values turned into shape weights, numbers only (`face.rules.js`)
* **Look:** flat colour, one soft shade and an ink outline

## Folders

* `Animation Principles/Character.Design/Boards/Code/` : rigs (`*.rig.js`), meshes, hands and drawing helpers
* `Animation Principles/Code/` : shared arm rules and joint, foot and wrist base
* `Character Motion Kit/` : the skeleton

Needs `three` (npm). The modules draw to canvas, so run them in a browser. Folders match the import paths.

## Moving skeleton

`Skeleton.Demo/` : a full human skeleton, every bone built in three.js code, moving inside joint limits: arms, wrists (the radius turns round the ulna), legs, back bends, neck twists, four slice limb twists and a walk.

[Watch it live](https://rezlala.github.io/3D-Rigs-Mesh/Skeleton.Demo/Skeleton.Moving.html), or download `Skeleton.Demo/Skeleton.Moving.html` and open it in a browser. `skeleton.js` is the source, `build.mjs` rebuilds the page. The built page includes three.js (MIT licence).
