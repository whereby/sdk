---
"@whereby.com/core": patch
---

Send the signal and RTC connection statuses to rtcstats from the start of joining a room, including `connecting`, instead of only once the RtcManager is initialized. When leaving a room, rtcstats is now closed after the RTC teardown, and a room's rtcstats events, including the teardown's, stay in that room's rtcstats session instead of showing up in the next room's session.
