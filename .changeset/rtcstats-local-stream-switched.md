---
"@whereby.com/core": minor
---

Send `localStreamSwitched { ok, cause }` to rtcstats when the local stream is switched or fails to switch. `doSwitchLocalStream` takes an optional `cause` (`LocalStreamSwitchCause`), `user-switch` by default.
