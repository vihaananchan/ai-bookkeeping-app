# Docket

Docket is a web app for small businesses that keep their own books. You photograph a receipt or drop in a PDF. Docket reads it with a vision model, checks the sums, the VAT and the date, suggests one of eight categories, and puts it in an inbox. You look it over and confirm it. Confirmed expenses feed a dashboard with spending, VAT and monthly profit, and any month can be downloaded as Excel or CSV for an accountant.

This is a student project. A read-only demo with made-up data runs at https://docket.vihaananchan.com. Uploads and sign-ups are off there, so it makes no AI calls. There are still no real users and no payments. Every business, supplier and receipt in the demo is made up. Docket is a helper, not an accountant.

The accuracy numbers below come from runs on public test receipts and on made-up UK receipts. They are not from real customers. The raw results are in `eval/results`.

## What it does

- Sign up and get a private workspace for your business.
- Add many receipts at once, from a phone camera or a desktop. Photos are shrunk in the browser, then go straight to private storage.
- The reader pulls out the business, date, items, tax, total and payment method.
- Every receipt goes through checks. The items must add up to the total within 5p. The VAT must fit 20%, 5% or 0%. The date must be real, not in the future and not over a year old. The currency must be pounds. A receipt with the same business, date and total as another one is flagged as a possible duplicate.
- A receipt that passes every check is marked ready and can be confirmed in bulk. A receipt that fails waits on a review screen with the original beside the form.
- Eight categories (stock, rent, utilities, salaries, transport, marketing, supplies, other). If you change the category, Docket remembers it for that business.
- A searchable list of every confirmed expense, with the original receipt a click away.
- A dashboard with spending by category, VAT paid, top businesses, the change from last month and a six month chart.
- Monthly sales entry, and a simple profit and loss view. A VAT registered business can leave reclaimable VAT out of its costs.
- Excel and CSV download for any month.
- A landing page and a pricing page. The first month is free, then £9 a month. Payments are not built, so nothing is charged.

Only confirmed expenses count in the dashboard and the exports.

## How one business is kept away from another

The separation is in the database, not in the page code.

- Every table carries a `workspace_id`. Row level security is on for all of them. A policy lets a signed-in user read or write a row only when `private.is_member(workspace_id)` is true. Writes use `with check`, so a row cannot be moved into someone else's workspace.
- `is_member` is a `security definer` function with an empty `search_path`, so the policies on the member table do not call themselves.
- The anonymous role has no rights on any table. The dashboard views use `security_invoker`, so they run with the caller's rights and the same policies apply.
- Receipt files are in a private storage bucket, in a folder named after the workspace. Storage policies check that folder name. The app shows a file through a signed link that lasts ten minutes.
- The secret key is only used by the seed script and the isolation test. The web app runs on the publishable key and the user's own session.
- The pages and routes that handle workspace data are never cached.

`tests/isolation.test.ts` checks this against a real Supabase project. It makes two users and then checks that user B cannot read, insert into, update, delete from or download from user A's workspace, through tables, views and storage, and that a signed-out visitor gets nothing. The test was also run once with one policy deliberately broken, to confirm that it fails when it should.

## Accuracy

### Method

No public collection of UK receipts was available, so two public collections were used.

| Set | What it is | Test receipts | Fields scored |
|---|---|---|---|
| SROIE | Scanned Malaysian shop receipts | 347 | business name, date, total |
| CORD | Photos of Indonesian receipts | 100 | total, subtotal, tax, line items |

The steps were fixed before any result was seen.

1. Tune the prompt on training data only. SROIE train for SROIE, and the CORD validation split for CORD. The CORD train files are four downloads of 490 MB each, so the validation split was used.
2. Freeze the prompt. The final one is version v4.
3. Run the test sets once with Claude Haiku 4.5, the model the app uses, through the batch API.
4. Run the same test sets once with Claude Sonnet 5, for comparison. Same prompt, same code.

Images are shrunk the same way the app shrinks them (longest side 2000 pixels, JPEG at quality 85) before they are sent. The test code is in `scripts/eval`.

How a field is scored:

- Amounts must match to the penny (or the smallest unit). A reply with no value counts as wrong.
- A date must match after reading the label's date format, day first.
- A business name counts as right if it matches after tidying case, punctuation and endings like Ltd. A second figure is given for names that are at least 90% alike.
- Line items are matched one to one. An item is a hit when the amount is the same and the names are at least 80% alike.
- Intervals are 95% Wilson intervals. If a label was missing for a receipt, that receipt is left out of that field's count.

### Results on the test sets

SROIE, 347 receipts. The interval is in brackets.

| Field | Haiku 4.5 (the app) | Sonnet 5 |
|---|---|---|
| Total | 96.3% (93.7 to 97.8) | 98.8% (97.1 to 99.6) |
| Date | 91.0% (87.6 to 93.6) | 98.6% (96.7 to 99.4) |
| Business name, same after tidying | 75.2% (70.4 to 79.5) | 92.2% (88.9 to 94.6) |
| Business name, 90% or more alike | 82.4% (78.1 to 86.1) | 93.1% (89.9 to 95.3) |

CORD, 100 receipts.

| Field | Haiku 4.5 (the app) | Sonnet 5 |
|---|---|---|
| Total | 93.7% (86.9 to 97.1) | 98.9% (94.3 to 99.8) |
| Subtotal | 90.6% (81.0 to 95.6) | 96.9% (89.3 to 99.1) |
| Tax | 72.5% (57.2 to 83.9) | 100.0% (91.2 to 100.0) |
| Line items, precision and recall | 72.6% and 88.0% | 85.1% and 94.6% |

Sonnet 5 is clearly better on every field. Haiku 4.5 is the app's model because it is much cheaper per receipt. All the accuracy work (tuning, the Haiku runs and the Sonnet 5 runs) cost about $5 in API fees. `eval/results/summary.md` has the cost of each run and the tuning history.

About the business names. Of the 61 names Haiku missed on SROIE, 29 were cases where one name sits inside the other, for example the model added a registration number in brackets. The strict scoring rule that was set beforehand was kept, and it was not changed after the results were seen.

### Do the checks catch wrong totals?

This is the share of wrong totals that at least one arithmetic check flagged (items against total, subtotal plus tax against total). It uses what the model read. The second row is the share of correct totals that were flagged anyway, which is extra work for the owner.

| Haiku 4.5 | Wrong totals caught | Correct totals flagged anyway |
|---|---|---|
| SROIE | 6 of 13 (46.2%, interval 23.2 to 70.9) | 60 of 334 (18.0%) |
| CORD | 5 of 6 (83.3%, interval 43.6 to 97.0) | 21 of 89 (23.6%) |

Taken together, 11 of the 19 wrong totals were caught. The numbers of wrong totals are small, so the intervals are wide. The checks catch a wrong total only when the items disagree with it. If the reader gets the total wrong and the items agree with that wrong total, nothing flags it. That is why the review screen exists.

### Made-up UK receipts

The public sets are not UK receipts, so 97 receipts and invoices were also generated for two invented UK businesses (see "Demo data" below) and read one at a time by the app's reader. The right answers, including the category, are known because the documents were generated. They are drawn by a script, so they are cleaner than real photographs. Treat this as a floor on easy documents, not a forecast.

| Field | Right | Share (95% interval) |
|---|---|---|
| Total | 97 of 97 | 100.0% (96.2 to 100.0) |
| Date | 97 of 97 | 100.0% (96.2 to 100.0) |
| Tax | 97 of 97 | 100.0% (96.2 to 100.0) |
| Every line amount | 97 of 97 | 100.0% (96.2 to 100.0) |
| Payment method | 97 of 97 | 100.0% (96.2 to 100.0) |
| Business name | 93 of 97 | 95.9% (89.9 to 98.4) |
| Category | 94 of 97 | 96.9% (91.3 to 98.9) |

The checks flagged both receipts where a wrong total had been planted, and none of the 95 other receipts (interval 0.0 to 3.9). The four name misses are one supplier, Marsh Lane Industrial Units, which the reader wrote as "March Lane". The three category misses are two printing receipts and one plant hire invoice. Those labels are a judgement, since printing could be marketing or supplies, so they are not clear errors.

The first run of this test had a mistake in the answer key. For receipts where every item is zero rated, the receipt prints no VAT line, but the key gave the tax as 0. That made tax look like 87.6%. The key was corrected and the test was run again. The other fields were the same in both runs.

### Reading these numbers

- None of this is from real customers or real UK receipts. The public sets are scans and photos from Malaysia and Indonesia.
- The labels in SROIE have mistakes. Some of the misses may be label errors. The misses were not checked one by one.
- Two CORD test receipts (the first two) were used as a quick try-out before tuning started. The labels of three SROIE test receipts were also read to learn the file format. The prompt was not changed because of them, but they were not completely unseen.
- The category is only measured on the made-up receipts. The public sets have no category labels.
- The prompt was tuned on these public sets, so the numbers on other kinds of receipt will be lower.

## Time and effort

No real business was timed, and no weekly saving is claimed.

What was measured is how long the app waits for the reader. Over the 97 made-up receipts, read one after another with Haiku 4.5, the median was 2.2 seconds per receipt, the slowest was 3.5 seconds, and 9 in 10 took 2.8 seconds or less. These were clean, small images, so photos from a phone may take a little longer. This is the reading step only. The upload and the review are on top.

For the "before" picture, two published figures give context. They are about tax and admin in general, not about receipts, so they do not show what Docket would save.

- The Federation of Small Businesses report *Taking a Toll* (April 2025) puts the average small business at 44 hours and £4,500 a year on tax compliance, from a survey of over 1,400 owners. See the report on [Issuu](https://issuu.com/federationofsmallbusinesses/docs/taking_a_toll) or [Accountancy Age's summary](https://accountancyage.com/2025/04/22/hmrc-red-tape-casts-uk-smes-25bn-a-year/).
- The American Express SME Business Barometer, as reported by [Retail Times on 20 July 2026](https://retailtimes.co.uk/amex-sme-barometer-small-business-owners-spend-nearly-twice-the-time-on-admin-than-growing-their-business/), says owners estimate 11 hours a week on admin and finance tasks, from 1,000 owners. It was found through press coverage only, not the original release.

## Run it

You need Node 20.9 or newer (the project was built on 24) and a free [Supabase](https://supabase.com) project.

```
npm install
cp .env.example .env.local     # then fill in the values
npm run db:migrate             # applies supabase/migrations to your project
npm run dev
```

`.env.local` needs the project URL and publishable key, the secret key (scripts and tests only), an Anthropic API key, and for `db:migrate` the project reference and a Supabase access token. `.env.example` lists every name. Nothing secret is committed.

Set `NEXT_PUBLIC_DEMO_MODE=true` to build the read-only demo (uploads and sign-ups off, and the seed locks the two demo workspaces). Its login buttons read `NEXT_PUBLIC_DEMO_BAKERY_EMAIL`, `NEXT_PUBLIC_DEMO_JOINERY_EMAIL` and `NEXT_PUBLIC_DEMO_PASSWORD`.

Supabase settings used for local work: minimum password length 8, and "Confirm email" switched off so a sign-up gives a session straight away. If you leave confirmation on, change the "Confirm signup" email template so its link points to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`. The app has only been tested with confirmation off.

Checks and tests:

```
npm run check          # lint, type check and Vitest
npm run test:isolation # the isolation test, against your Supabase project
npx next build
```

The isolation test needs the Supabase variables. Without them it is skipped. It is the only test kept in the repository.

### Demo data

```
DEMO_PASSWORD=<8 or more characters> npm run seed -- --yes
```

This replaces two demo accounts, Little Brindle Bakery and Fenwick & Dale Joinery, with about 48 made-up expenses each and a receipt image for every one. Five in each inbox are still waiting, and each business has one receipt with a total that does not add up and one possible duplicate. It writes to whichever project `.env.local` points at, so it asks for `--yes`. Running it twice gives the same result. A dozen of the receipts are in `demo/receipts` so you can try an upload without running the seed.

`npm run measure` makes the same receipts again and reads them with the app's reader to produce the made-up receipt results above.

### Running the accuracy test again

```
npm run eval:download -- sroie test
npm run eval:download -- cord test
npm run eval:run -- sroie test --model claude-haiku-4-5-20251001 --label test-haiku-sroie --mode batch
npm run eval:score -- sroie test test-haiku-sroie
npm run eval:report
```

The downloads go to `eval/data`, which git ignores. A finished run is not repeated unless you add `--force`.

## Data and licences

- **SROIE** (ICDAR 2019 Scanned Receipt OCR and Information Extraction). Huang, Chen, He, Bai, Karatzas, Lu and Jawahar, ICDAR 2019. The copy on Hugging Face at `podbilabs/sroie-donut` is used. No licence is stated, so only a download script is provided. No SROIE image or label is in this repository.
- **CORD** (Consolidated Receipt Dataset for post-OCR parsing). Park, Shin, Lee, Lee, Surh, Seo and Lee, Document Intelligence Workshop at NeurIPS 2019. Licence CC BY 4.0, from `naver-clova-ix/cord-v2`. Three validation images are in `eval/samples/cord`, scaled down, with credit in the folder's README.
- **Fonts.** Inter and JetBrains Mono, under the SIL Open Font Licence, from the `@fontsource-variable` packages.
- **Demo receipts.** Made up by `scripts/seed`. The businesses, suppliers, prices and VAT numbers are invented.

## Privacy and security

- No real receipts or real business data are in this repository. The two businesses are invented.
- Keys and passwords are read from environment variables. `.env*` is ignored by git, apart from `.env.example`.
- To read a receipt, the app sends the image to the Anthropic API. Anyone using Docket with real receipts should check Anthropic's current data terms first.
- Receipt files are private, kept per workspace, and shown through links that expire after ten minutes.
- Each workspace can add 300 receipts in 24 hours. This limits how much reading one workspace can cause, but it is not a spending cap.
- Exports guard against spreadsheet formula injection. A supplier name that starts with `=`, `+`, `-` or `@` is written as plain text in the CSV.
- The site sends headers that stop content sniffing and framing, and limit the referrer. No Content Security Policy was added.

## Limits

- A read-only demo with made-up data runs at https://docket.vihaananchan.com. Uploads and sign-ups are off there, so it makes no AI calls. There are still no real users and no payments. The interface was checked by hand in a headless browser against a local production build, but there are no automated browser tests. The pages are also covered by type checks, a production build, and server side checks against the real database.
- No real users, no timed trial, no payments and no emails to customers.
- One person per workspace. There are no invitations.
- Pounds only. A receipt in another currency can be read but cannot be confirmed until the owner enters it in pounds.
- UK VAT rates only (20%, 5% and 0%). Receipts with several rates show as "mixed" for the owner to look at.
- One expense per file. A photo with several receipts in it, or a very tall receipt, will not be split. HEIC photos cannot be read by every browser. iPhones usually convert them to JPEG on upload, but that has not been tested.
- The checks cannot find a wrong total that the items agree with.
- The categories are a first guess. Their accuracy is only measured on made-up receipts.
- No export format for Xero or QuickBooks.
- The first request after a schema change is a little slower, because the model prepares the output format.

## Project layout

```
app/                  pages and API routes (landing, auth, inbox, expenses, dashboard, sales, settings)
components/           interface pieces, with shadcn/ui style base components in components/ui
lib/extract/          prompt, output schema, reader, checks
lib/                  money, VAT, vendor names, dashboard sums, exports
supabase/migrations/  tables, row level security, views, storage policies
scripts/eval/         accuracy test: download, run, score, report
scripts/seed/         made-up businesses and receipts
tests/                the workspace isolation test
eval/results/         scored runs, with a summary in summary.md
```

The app is Next.js 16 with the App Router, Supabase (Postgres, Auth, Storage), Tailwind CSS 4, the Anthropic SDK and ExcelJS. Design tokens are CSS variables in `app/globals.css`, with light and dark themes.
