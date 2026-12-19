# Rahul Meesala

The root index.html is the portfolio published with GitHub Pages. The four project directories contain static browser demos. Open index.html directly or run python -m http.server 8094 --bind 127.0.0.1 from this folder.

The portfolio demonstrates Ledger, Tripdesk, Film Shelf and the liver health visit planner. Use fictional inputs. Ledger starts each account at zero and saves its encrypted transactions in this browser. Sign in from the same browser profile to reopen a ledger. Clearing site data removes it. The static rental account and payment flow is simulated and stores demo data on this device. No funds are transferred and no OTP is sent. The visit planner does not diagnose cancer or predict personal outcomes.

## Rebuild the demos

Check out the repositories as adjacent folders named Portfolio, Expense-Tracker, Car-Rental, Movie-Recommendation and Cancer_Detection. Use Node 24 and Python 3.10 or later. Run npm ci and npm run build at the root of both Expense-Tracker and Car-Rental. Run python movie.py --build in Movie-Recommendation if the film data has changed.

Run python assemble.py in Portfolio. It builds a static site in dist and checks the links. Copy the generated cars, expenses, films and cohorts directories back to the root after reviewing the build. Use the individual repositories to run the connected servers.

The contact button opens a draft email. The resume is linked from assets. Vehicle pictures and the car background are from BookCars. See assets/BOOKCARS-LICENSE.txt and films/DATA-LICENSE.txt for attribution.
