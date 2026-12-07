# NoteIt
Chrome Note-Taking Extension For Youtube 

NoteIt/
├── .github/
│   └── workflows/          # Insiah: build-push.yml, ci.yml
├── .gitignore
├── README.md
├── API.md                  # the frozen API contract, at the repo root
├── noteit-key.pem          # gitignored, repo root, NOT inside extension/
├── backend/                # Insiah: Lambda code, Dockerfile, tests
├── extension/              # David
│   ├── manifest.json       # includes the pinned "key"
│   ├── package.json
│   ├── vite.config.js      # if using Vite + CRXJS
│   └── src/
│       ├── background/     # service worker
│       ├── content/
│       │   ├── youtube.js  # video hook, overlay
│       │   └── share.js    # runs on the share domain
│       ├── sidepanel/      # side panel HTML + UI
│       ├── lib/
│       │   ├── api.js      # all data access, matches API.md routes
│       │   ├── auth.js     # PKCE, launchWebAuthFlow, tokens
│       │   ├── videoKey.js # yt: / u: key function
│       │   └── config.js   # API URL, Cognito IDs, redirect URI
│       └── assets/         # icons
├── site/
│   └── index.html          # share landing page (David writes, Insiah uploads)
└── terraform/              # Insiah
    ├── bootstrap/
    ├── modules/            # David adds the alarms module here
    └── envs/
        └── dev/