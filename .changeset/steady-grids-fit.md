---
"@whereby.com/browser-sdk": patch
---

Lay out `VideoGrid` for its new size before the browser paints when its container resizes. Before, cells kept their old
layout for 60 ms or more and could sit outside the container. During a continuous resize, such as dragging the window
edge, the grid updates on the first change and again once the size settles.
