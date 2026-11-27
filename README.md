# Spark in Motion

An animated, illustrated simulation of how Apache Spark runs a job: the driver, the cluster manager and the workers,
with five cases: a normal run, a worker crash, a driver crash, caching, and more vs fewer workers.

Made for ENCS5324 Advanced Distributed Systems, Birzeit University.

## Files
- `index.html` — page structure
- `style.css` — look and layout
- `script.js` — the animation engine and the five cases

## Run it
Open `index.html` in a browser. No build step and no server needed.

## Controls
- Case buttons at the top start each scenario.
- − / + changes the number of workers (1–6).
- Step mode: the animation stops after each step; press Next, Space or → to continue.
- Speed: 1×, 2×, 4×.

This is a visual simulation, not a live Spark cluster.
