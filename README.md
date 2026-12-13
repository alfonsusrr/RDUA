# RDUA project page

Serve this folder over HTTP to open the interactive charts, method walkthrough, and videos.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). The page is static and has no build step or external runtime dependencies.

## Content sources

- The grouped charts use the 20 suite-level success rates from Table 2 of `MobilizeAnything.pdf`. All three embodiments in that table use GPT-6.1 Sol.
- The model comparison uses the matched December 2 evaluation in `RDUA/.log/modular-model-comparison-with-demos.html`, backed by the reports in `RDUA/.log/results`. Each suite counts equally. The incomplete Adaptive Franka run for `suite06-medium-1` on layout 03 is excluded for both model versions.
- The videos in `assets/media/sol-62` are the successful Modular GPT-6.2 Sol MuJoCo recordings at final evaluation seed 100. Each gallery entry records its suite and layout. The benchmark's five workspaces with hard suites use hard examples. Bar Counter uses medium, and Door, Assembly Line, Counter Wiping, and Wall Drilling use easy.
- The hero plays a color-graded MP4 derived from the project GIF, with a GIF fallback and a still for reduced motion. The four motivation animations are schematic illustrations inspired by Figure 1 of the paper.
- The method walkthrough uses the Modular GPT-6.1 Sol Laboratory run from Figure 7, `suite07-easy-1/L01S01`. The trial outcomes in `assets/outputs/lab/trial-summary.json` use exploration seed 0, and the final replay uses evaluation seed 100. Browsers with WebGL 2 show the interactive trial geometries. Other browsers show the saved renderings.
- The benchmark inspector uses the Door example in `assets/outputs/door`. Its compact YAML excerpts omit some fields. The vertex ranges in `method.js` follow the module order in `door.bin.gz` and need updating if the mesh is rebuilt.
- The walkthrough summarizes the laboratory session transcript and trials 3, 15, 19 and 25. The typed excerpts come from the submitted opening controller. The early trials use a workspace still and measured feedback. The successful replay and both offline evaluations use seed 100. The paired RGB and depth previews come from the instruments camera in the separate `modular_rgbd` run of the same layout.
