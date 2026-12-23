# Nordic Drift

Open games.html in a modern browser with WebGL enabled. For local testing you can serve this folder with `python3 -m http.server 8080 --bind 127.0.0.1` and visit http://127.0.0.1:8080/games.html.

Use left and right arrows or A and D to steer. Acceleration is automatic. Brake with down or S, use Space for the handbrake and press P to pause or R to restart. Touch controls appear on phones. Each barrier impact costs two seconds.

All drivers start with the Fjord S on Atlantic Road and zero Nordic Credits. Beat each target including penalties to unlock the next route. The top ten show each driver's best qualifying time per route. A ghost shows your best drive when it is ahead. Daily goals rotate, weekly goals require three distinct qualifying routes and monthly goals require twelve qualifying runs. Rewards are automatic, once per period based on finish time. Reset at midnight UTC each day, Monday and first of the month. Use credits in Garage.

## Profiles

Select Guest to create a driver before racing. Static hosting, including GitHub Pages, uses browser storage. Local profiles are shared by people using that browser and site. Clearing storage removes them. Private browsing and local files can limit persistence. Local profiles and guest runs stay separate from online accounts.

## Shared accounts and leaderboard

Use Node.js 24 and run `node scripts/drift-server.js`. Open http://127.0.0.1:3000/ and select Guest to register. The standalone server hosts only the game and its API. It uses the bundled engine to replay inputs, check elapsed time and calculate results. This cannot rule out automated drivers. Live head-to-head play is outside this version.

For public hosting use one server process with a persistent writable volume, behind an HTTPS reverse proxy at a dedicated domain root. Forward the game and /api paths together. Set DRIFT_ORIGIN to the exact external origin such as https://game.example.org without a trailing slash. HOST defaults to 127.0.0.1 and PORT to 3000. Set DRIFT_DB to a private absolute path outside public files. It defaults to nordic.sqlite in the server user's home directory. Keep SQLite backups private. Configure rate limits at the proxy. Usernames and qualifying leaderboard results are public. Sign-in sessions expire after 30 days. Starting a new run replaces the previous ticket for that driver. Tickets expire after 30 minutes or on server restart.

Run `node --test tests/drift.test.js` for progression, rewards and in-memory server tests. Three.js r160 is bundled under the MIT license in js/drift/vendor.
