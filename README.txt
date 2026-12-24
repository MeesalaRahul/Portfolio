# Rahul Meesala

The primary address remains https://meesalarahul.github.io/Portfolio/ on GitHub Pages. Its Ledger and Tripdesk buttons open the public React apps and server APIs on Cloudflare Workers with D1. Film Shelf and the visit planner still run directly in the browser.

Use fictional data and unique demo passwords. Sign in to each app separately. Ledger starts at zero and saves transactions to the signed-in account. Tripdesk checks shared availability. Codes appear on screen, payments are simulated and no funds move. The visit planner does not diagnose cancer. Earlier browser accounts remain available at expenses/?local=1 and cars/?local=1 on the original site. No local data is uploaded automatically.

## Rebuild the demos

Check out the repositories as adjacent folders named Portfolio, Expense-Tracker, Car-Rental, Movie-Recommendation and Cancer_Detection. Use Node 24 and Python 3.10 or later. Run npm ci and npm run build at the root of both Expense-Tracker and Car-Rental. Run python movie.py --build in Movie-Recommendation if the film data has changed.

Run python assemble.py in Portfolio. It builds the Pages site in dist and checks the links. Copy the generated project directories back to the root after review.

For the hosted build, use a separate Sites checkout with a D1 binding named DB and a stable runtime secret named ACCOUNT_PEPPER. Never commit the secret or rotate it without a password migration. Run python hosting/prepare.py PATH_TO_CHECKOUT dist from Portfolio. In the checkout run npm install, npm run build and npm test. Deploy dist with the ordered drizzle migrations. The hosting folder contains the shared session logic and tests. The per-app Worker handlers live in their respective repositories alongside the local Express servers.

The contact button opens a draft email. The resume is linked from assets. Vehicle pictures and the car background are from BookCars. See assets/BOOKCARS-LICENSE.txt and films/DATA-LICENSE.txt for attribution.
