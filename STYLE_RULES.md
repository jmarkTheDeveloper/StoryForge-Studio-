# Visual & Three.js Rendering Rules

- **NEVER** use `THREE.GridHelper`, wireframe floors, or `#000000` void backgrounds. Every scene must be an enclosed 3D environment (walls, terrain, sky dome, or macro interior) with procedural canvas textures (grain, soil strata, leaf veins, wood planks).
- **NEVER** use raw `SphereGeometry` or `BoxGeometry` with flat colors as hero props. Build multi-mesh 3D assets with `MeshStandardMaterial`, procedural roughness/bump maps, and layered geometry.
- **LIGHTING:** Use warm key lighting (`#FFE4B5`), rim lighting, and colored ambient/hemisphere shadows (`#1B2838`). Enable `ACESFilmicToneMapping` on the WebGLRenderer.
- **CHARACTERS:** Render characters as large 2.5D billboarded rigs with a thick `4px`+ dark ink outline, large expressive eyes, swappable mouth shapes, and articulated limbs occupying 45%–60% of the vertical frame height.
- **CAMERA:** Keep the camera at chest/eye level with continuous subtle dolly/orbit easing in every scene—never static. Place foreground props close to the near plane for parallax.
- **PACING:** Do not lock scenes to fixed durations. Trigger camera cuts and character gestures `0.1s` ahead of spoken word timestamps.
