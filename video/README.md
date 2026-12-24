# Launch film

Twelve seconds, drawn by the library's own map engine. `film.ts` is the picture, `sound.py` the soundtrack (original, synthesised), and both read their cue times from `timeline.json`.

Preview: `npx vite --port 5173`, then open `/video/?play` or `/video/?play&layout=tall`.

Export (needs Playwright, FFmpeg and Python with numpy, with the dev server running):

```sh
node video/render.mjs frames wide out/wide 4
python3 video/sound.py out/mix.wav
ffmpeg -framerate 60 -i out/wide/%04d.jpg -i out/mix.wav -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" \
  -c:v libx264 -crf 16 -preset slow -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
  -c:a aac -b:a 256k -movflags +faststart out/wide.mp4
```

Use `tall` for the 4:5 cut.
