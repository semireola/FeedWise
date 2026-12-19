# 🌾 FeedWise

**Smart feed formulas for every farmer.**

FeedWise helps farmers feed their animals correctly. Choose an animal, answer a few simple questions about its purpose and growth stage, and get a balanced, least-cost feed formula in minutes. FeedWise also estimates the market cost of the feed and recommends safe supplements with doses.

**Live demo:** [https://feedwise.ai.studio](https://feedwise.ai.studio)

---

## Why FeedWise?

Feed is often the biggest cost in livestock production. Many smallholder farmers still mix feed by guesswork or fixed recipes, which can slow growth, reduce egg and milk yield, and waste money. FeedWise gives farmers a guided, affordable way to get the right formula for the right animal at the right stage, using the ingredients they can actually find.

## Features

- **8 animal templates**, each with its own questions and stages:
  | Animal | Purpose options | Example stages |
  |---|---|---|
  | Pigs | Breeding or Fattening | Piglet, Weaner, Grower, Finisher, Pregnant sow, Lactating sow |
  | Chicken | Egg or Meat | Chick, Grower, Pre-lay, Layer, Broiler starter/finisher |
  | Turkey | Meat or Breeding | Poult, Grower, Finisher, Breeder |
  | Cow | Dairy or Beef | Calf, Heifer, Pregnant/Dry, Lactating, Finisher |
  | Goat | Meat, Dairy or Breeding | Kid, Weaner, Grower, Finisher, Pregnant doe, Lactating doe, Breeding buck |
  | Rabbit | Meat or Breeding | Kit/Weaner, Grower, Pregnant doe, Lactating doe, Buck |
  | Ducks | Meat or Egg | Duckling, Grower, Finisher, Layer/Breeder |
  | Catfish | Table-size or Broodstock | Fry, Fingerling, Juvenile, Grow-out, Broodstock |
- **Least-cost formulation** that meets the nutrient requirements of the chosen animal and stage.
- **Optional "available ingredients" mode**: use only the feed ingredients the farmer already has, or let the app choose the best ingredients automatically.
- **Market cost estimate**: pulls ingredient prices from Nigerian online marketplaces, shows low, average and high cost, and compares homemade feed with bagged commercial feed.
- **Supplement guidance**: recommends non-antibiotic feed additives (probiotics, enzymes, toxin binders, vitamin C for fish, rumen buffers and more) with doses in mg per kg of feed, plus a vet-guided health reference with doses in mg per kg of body weight and withdrawal periods.
- **Results you can use**: ingredient percentages, kg per batch, nutrient analysis, cost per kg, and cost per animal per day.
- **Save and share**: save formulas to your account, then share by WhatsApp or download as PDF.
- **About page** explaining the app, how to navigate it, and how to contact the creator.

## How to use the app

1. Pick your animal on the home screen.
2. Answer the short questions (purpose, stage, number of animals, batch size).
3. Optional: switch on **"Use only the feed ingredients I have available"** and tick what you have.
4. Get your formula in percentages and kilograms for your batch.
5. Check the market cost and compare with bagged feed.
6. Review the recommended supplements and doses.
7. Save the formula, or share it by WhatsApp or PDF. Find saved formulas under **My Formulas**.

## Tech stack

- **Frontend:** React, Vite, TypeScript, Tailwind CSS (built with [Google AI Studio](https://aistudio.google.com))
- **Backend:** Node.js + Express server written in TypeScript
- **Database:** Cloud SQL (PostgreSQL) with [Drizzle ORM](https://orm.drizzle.team) for schema management and queries
- **Authentication:** [Firebase Authentication](https://firebase.google.com/docs/auth) for user accounts and admin access, with ID tokens verified on the server using the Firebase Admin SDK
- **Scheduled jobs:** the 24-hour market price fetcher runs directly inside the Express server

## Architecture

1. The React app signs users in with Firebase Authentication and sends the Firebase ID token with each API request.
2. The Express server verifies the token with the Firebase Admin SDK, checks admin access where needed, and runs the formulation engine (least-cost linear programming).
3. Drizzle ORM reads and writes ingredients, nutrient requirements, supplements, market prices and saved formulas in Cloud SQL (PostgreSQL).
4. A scheduled job inside the server collects market prices every 24 hours and stores them with their history.

## Getting started

### Prerequisites

- Node.js 18 or later
- A Cloud SQL (PostgreSQL) instance, or any PostgreSQL database for local development
- A Firebase project with Authentication enabled and a service account for the Admin SDK

### Installation

```bash
git clone https://github.com/<your-username>/feedwise.git
cd feedwise
npm install
```

### Environment variables

Create a `.env` file in the project root and keep it out of version control:

```env
# Database
DATABASE_URL=postgresql://<user>:<password>@<host>:5432/<database>

# Firebase Admin SDK (server)
FIREBASE_PROJECT_ID=<your-firebase-project-id>
FIREBASE_CLIENT_EMAIL=<service-account-email>
FIREBASE_PRIVATE_KEY=<service-account-private-key>

# Firebase web app config (client)
VITE_FIREBASE_API_KEY=<your-web-api-key>
VITE_FIREBASE_AUTH_DOMAIN=<your-project>.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=<your-firebase-project-id>
```

Match these names to the ones your code actually reads. If you use a scraping service for market prices, add its API key here as well.

### Database setup

Create the tables (ingredients, nutrient requirements, supplements, vet medicines, market prices, saved formulas, users) from the Drizzle schema:

```bash
npx drizzle-kit generate
npx drizzle-kit migrate
```

For quick local setups you can use `npx drizzle-kit push` instead. Then seed the ingredient, nutrient requirement and supplement data.

To connect to Cloud SQL from your computer, use the [Cloud SQL Auth Proxy](https://cloud.google.com/sql/docs/postgres/sql-proxy) and point `DATABASE_URL` at the local proxy port.

### Admin access

Admin features (editing ingredients, nutrient requirements and supplements, and refreshing prices manually) are available only to Firebase users who have been granted the admin role. The server checks this role on every admin request after verifying the user's token.

### Run locally

```bash
npm run dev
```

Open the local URL shown in the terminal.

## Project structure

```
src/                 React app (pages, components, animal templates)
server/              Express API (routes, auth middleware, formulation engine, price fetcher)
server/db/           Drizzle schema and migrations
public/              Static assets
```

Adjust these folder names to match your repository.

## Important notes

- **Guidance, not a substitute for professional advice.** Nutrient requirements and supplement doses are based on published references. Have a veterinarian or animal nutritionist review them before relying on them for your farm.
- **Medicines:** FeedWise does not recommend antibiotics as growth promoters. In Nigeria, NAFDAC bans the use of antibiotics as growth promoters in animal feed. Confirm all medicines and doses with a veterinarian and the product label.
- **Prices are estimates.** Market prices vary by location and date, and are collected from third-party websites. Check each site's terms of use before relying on automated collection.

## Roadmap

- AI assistant that lets farmers describe their ingredients in plain language
- More local-language support
- Offline mode for farms with weak internet
- Expanded ingredient and price coverage across more regions

## Contributing

Suggestions and improvements are welcome. Open an issue to discuss what you would like to change, or submit a pull request.

## Author

**Semire, Olaoluwa Daniel**

- LinkedIn: [olaoluwa-semire](https://www.linkedin.com/in/olaoluwa-semire-a98166357)
- Instagram: [@semireolaoluwa](https://www.instagram.com/semireolaoluwa)

## License

This project is licensed under the MIT License. See the `LICENSE` file for details.
