---
"@whereby.com/core": minor
---

Keep every message the host sends while you knock. The new `knockResponses` field on the room connection state
lists them oldest first, and two identical messages show up as two. `subscribeToKnockResponses` is called when it
changes. The list clears when the knock ends: let in, turned away or cancelled. `cancelKnock()` now also works while
you're on hold.
