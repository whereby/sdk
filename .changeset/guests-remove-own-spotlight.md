---
"@whereby.com/core": patch
"@whereby.com/browser-sdk": patch
---

Let participants who can't spotlight remove the spotlight from their own camera or screenshare, as in the Whereby app. `removeSpotlight(id)` no longer needs host privileges when `id` is one of the local participant's own client views. `VideoGrid`'s default participant menu shows Spotlight only to participants who can spotlight, and Remove spotlight on a participant's own spotlighted tiles.
