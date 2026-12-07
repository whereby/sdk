---
"@whereby.com/core": minor
---

Mention participants in chat: `sendChatMessage` takes an optional list of mentions (`{ clientId, displayName }`), chat messages keep the `mentions` they arrive with, and `mentionsLocalParticipant` says whether a message mentions you. Mentions work both ways with Whereby's own room app.
