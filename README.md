# Investment Property Analyzer

A browser-based rental property calculator with Chinese UI.

## Features

- Estimate monthly cash flow, cash-on-cash return, cap rate, and DSCR
- Model financing, vacancy, repairs, management, taxes, insurance, and HOA
- Run rent stress tests and estimate holding-period equity
- Generate free ZIP-level Zillow and Redfin market-search links
- Calculate a defensible rent assumption from manually entered rental comps
- Look up estimated rent, value, and comparable properties with the RentCast API
- Responsive layout for desktop and mobile

## Run locally

Open `index.html` directly in a browser. No build step is required.

## RentCast API

The default free mode generates Zillow and Redfin search links and requires no account or API key. Enter two or three comparable rents and the app will use their median as the rent assumption.

The optional address-level lookup requires a paid RentCast API key. The key is stored only in browser session storage. Do not publish a real API key in this repository or embed it in frontend code.

For a public production deployment, route RentCast requests through a backend so the key remains private.

## Disclaimer

This tool is for preliminary analysis and is not financial, tax, legal, or investment advice. Verify rent comps, sale comps, property condition, insurance, taxes, financing, and local rental regulations before making an investment decision.
