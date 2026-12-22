# Floofs

A small social browser game set in a toy version of Gzowo. You are a round, furry animal. Dress it up as badly as you can, meet other players, dance, bounce on a slack line, play football and fight for the inflatable island on the river.

- Three.js, plain ES modules, no build step
- Soft bodies simulated on the CPU, shell fur in the shader
- Eight animals and 36 editor options, all packed into a 36 character string
- Multiplayer over Firebase Realtime Database, under `floofs/` in a project shared with other games. `?local` plays between tabs of one browser instead
- Public rooms only allow ready-made phrases and emoji. Typed chat works in private rooms with a 4 letter code.

## Run

    python3 serve.py

Then open http://127.0.0.1:8794

## Look

One smooth body, a tiny face and one signature feature per animal. One ground colour, large round shapes, no small clutter. New props should be one shape and one flat colour.

## Tools

`tools/` holds the Playwright scripts used for testing: `lab.html` renders sheets of looks, `duo.mjs` runs two players, `full.mjs` measures a room of ten, `click.mjs` and `line.mjs` play through the editor and the games. Rules for the emulator live in `rules/`. The live database is shared, so its rules are merged with a separate script and must never be deployed from this repo.
