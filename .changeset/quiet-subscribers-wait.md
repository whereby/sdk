---
"@whereby.com/core": patch
---

Notify each state change once, in order, when a subscriber changes the state. A subscriber that called the client,
for example `stopMedia()` from a connection status subscriber, was notified again of the same change until the page
crashed with "Maximum call stack size exceeded".
