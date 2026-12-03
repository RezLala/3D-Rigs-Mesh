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

## Saved moves

Each move is named by the action, so the object is an input. All run on the Alkemade character only: hand places and sizes are still typed for it.

| Move | Module (in `Animation Principles/Code/`) | Check page (in `Boards/Code/`) |
|---|---|---|
| Walk, run, stairs up and down | `gait.moves.js` | `action2.demos.js` |
| Reach, close on a thing, pinch | `hand.moves.js` | used by the others |
| Open box flaps | `flaps.moves.js` | `flaps.demos.js` |
| Pinch both sides and tear | `tear.moves.js` | `tear.demos.js` |
| Pull a lid off and pour | `lid.moves.js` | `lid.demos.js` |
| Tear a standing package and pour | `stand.moves.js` | `stand.demos.js` |
| Tear open mid air, change hands, tip, toss | `open.moves.js` | `open.demos.js` |
| Turn a rim, hold a rod, carry it walking | `hold.moves.js` | `hold.demos.js` |
| Throw overarm with a bouncing ball | `throw.moves.js` | `throw.demos.js` |
| Lift and tip a cup | `lift.moves.js` | `lift.demos.js` |
| Work the fingers | `finger.moves.js` | `lift.demos.js` |
| Load, cock and fire a revolver | `revolver.moves.js`, `revolver.shape.js` | `revolver.demos.js` |
| Wings and two legs (a bird) | `wing.moves.js` | none here |

Measure a move in Node: `node measure.mjs lift.demos.js out cup`. Draw it: `node render.mjs lift.demos.js out` with `BOARDS_ARGS=cup`. Both need the three.js module at `Character Motion Kit/Preview/vendor/three.module.js` (not included).

## Folders

* `Animation Principles/Character.Design/Boards/Code/` : rigs (`*.rig.js`), meshes, hands and drawing helpers
* `Animation Principles/Code/` : shared arm rules and joint, foot and wrist base
* `Character Motion Kit/` : the skeleton

Needs `three` (npm). The modules draw to canvas, so run them in a browser. Folders match the import paths.

## Moving skeleton

`Skeleton.Demo/` : a full human skeleton, every bone built in three.js code, moving inside joint limits: arms, wrists (the radius turns round the ulna), legs, back bends, neck twists, four slice limb twists and a walk.

[Watch it live](https://rezlala.github.io/3D-Rigs-Mesh/Skeleton.Demo/Skeleton.Moving.html), or download `Skeleton.Demo/Skeleton.Moving.html` and open it in a browser. `skeleton.js` is the source, `build.mjs` rebuilds the page. The built page includes three.js (MIT licence).
