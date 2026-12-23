# Nordic Drift

Open games.html in a modern browser with WebGL enabled. For local testing you can serve this folder with `python3 -m http.server 8080 --bind 127.0.0.1` and visit http://127.0.0.1:8080/games.html.

Hold Gas, W or ↑ to launch. The clock starts on throttle after the countdown. Release the accelerator to coast and use Brake, S or ↓ to slow down. Steer with the arrows or A and D. Press P to pause or R to restart. Each barrier impact costs two seconds.

At 25 km/h or above, steer into a bend and press Drift or Space to start a slide. Steer back and apply gas to catch it. On a phone you can slide your right thumb from Gas to Drift while the left thumb steers. Without steering input, the drift assist uses the upcoming bend to choose a side. Automatic gears, engine braking, road slope and grip affect the car. This is an assisted arcade driving model.

All drivers start with the Fjord S on Atlantic Road and zero Nordic Credits. Beat each target including penalties to unlock the next route. The top ten show each driver's best qualifying time per route. A ghost shows your best drive when it is ahead. Daily goals rotate, weekly goals require three distinct qualifying routes and monthly goals require twelve qualifying runs. Rewards are automatic, once per period based on finish time. Reset at midnight UTC each day, Monday and first of the month. Use credits in Garage.

## Profiles

Select Guest to create a driver before racing. Static hosting, including GitHub Pages, uses browser storage. Local profiles are shared by people using that browser and site. Clearing storage removes them. Private browsing and local files can limit persistence. Local profiles and guest runs stay separate from online accounts.

## Shared accounts and leaderboard

Use Node.js 24 and run `node scripts/drift-server.js`. Open http://127.0.0.1:3000/ and select Guest to register. The standalone server hosts only the game and its API. It uses the bundled engine to replay inputs, check elapsed time and calculate results. This cannot rule out automated drivers. Live head-to-head play is outside this version.

For public hosting use one server process with a persistent writable volume, behind an HTTPS reverse proxy at a dedicated domain root. Forward the game and /api paths together. Set DRIFT_ORIGIN to the exact external origin such as https://game.example.org without a trailing slash. HOST defaults to 127.0.0.1 and PORT to 3000. Set DRIFT_DB to a private absolute path outside public files. It defaults to nordic.sqlite in the server user's home directory. Keep SQLite backups private. Configure rate limits at the proxy. Usernames and qualifying leaderboard results are public. Sign-in sessions expire after 30 days. Starting a new run replaces the previous ticket for that driver. Tickets expire after 30 minutes or on server restart.

Run `node --test tests/drift.test.js` to check driving physics, progression, rewards and server replay. With Python Playwright and Chromium installed, `python3 scripts/check-drift-controls.py` exercises long presses, pedal changes, two-finger operation and cancellation in both phone orientations. Three.js r160 is bundled under the MIT license in js/drift/vendor.
