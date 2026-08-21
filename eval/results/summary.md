# Accuracy results

Made by `npm run eval:report` from the files in this folder.

## SROIE test set

347 receipts. 0 unreadable for Haiku, 0 for Sonnet 5 (counted as wrong).

| Field | Haiku 4.5 | Sonnet 5 |
|---|---|---|
| Business name, same after tidying | 75.2% (70.4% to 79.5%), 261 of 347 | 92.2% (88.9% to 94.6%), 320 of 347 |
| Business name, 90% or more alike | 82.4% (78.1% to 86.1%), 286 of 347 | 93.1% (89.9% to 95.3%), 323 of 347 |
| Date | 91.0% (87.6% to 93.6%), 315 of 346 | 98.6% (96.7% to 99.4%), 341 of 346 |
| Total | 96.3% (93.7% to 97.8%), 334 of 347 | 98.8% (97.1% to 99.6%), 343 of 347 |
| Wrong totals caught by the checks | 46.2% (23.2% to 70.9%), 6 of 13 | 50.0% (15.0% to 85.0%), 2 of 4 |
| Correct totals flagged anyway | 18.0% (14.2% to 22.4%), 60 of 334 | 7.6% (5.2% to 10.9%), 26 of 343 |

## CORD test set

100 receipts. 0 unreadable for Haiku, 0 for Sonnet 5 (counted as wrong).

| Field | Haiku 4.5 | Sonnet 5 |
|---|---|---|
| Total | 93.7% (86.9% to 97.1%), 89 of 95 | 98.9% (94.3% to 99.8%), 94 of 95 |
| Subtotal | 90.6% (81.0% to 95.6%), 58 of 64 | 96.9% (89.3% to 99.1%), 62 of 64 |
| Tax | 72.5% (57.2% to 83.9%), 29 of 40 | 100.0% (91.2% to 100.0%), 40 of 40 |
| Line items | P 72.6%, R 88.0%, F1 79.5% | P 85.1%, R 94.6%, F1 89.6% |
| Wrong totals caught by the checks | 83.3% (43.6% to 97.0%), 5 of 6 | 100.0% (20.7% to 100.0%), 1 of 1 |
| Correct totals flagged anyway | 23.6% (16.0% to 33.4%), 21 of 89 | 19.1% (12.5% to 28.3%), 18 of 94 |

## Prompt

The test runs used prompt v4 (hash e7c64d9a7b72), frozen before the test runs.

## Prompt tuning

Each version was tried on the same 60 SROIE train receipts and the first 60 CORD validation receipts. Test receipts were not used. These numbers are for tuning only and are not the headline results.

| Version | Change | SROIE name (close) | SROIE date | SROIE total | CORD total | CORD subtotal | CORD items F1 |
|---|---|---|---|---|---|---|---|
| v1 | First wording | 80.0% | 86.4% | 94.9% | 60.3% | 55.3% | 63.9% |
| v2 | Rules for name, total and tax | 90.0% | 86.4% | 96.6% | 75.9% | 65.8% | 67.3% |
| v3 | Worked examples of thousands marks | 83.3% | 86.4% | 94.9% | 75.9% | 60.5% | 64.1% |
| v4 | Amounts returned as printed text (frozen) | 83.3% | 86.4% | 96.6% | 98.3% | 100.0% | 81.6% |

Version v1 ran before the test shrank images the way the app does, so 6 of its 60 CORD images were too large for the API and count as wrong. Later versions shrink every image first.

The frozen prompt was then tried once on receipts it had not been tuned on (SROIE train 61 to 120, CORD validation 61 to 100), to check it had not just learned the tuning set.

| Set | Receipts | Total | Date | Name (close) |
|---|---|---|---|---|
| SROIE train, unseen | 60 | 98.3% (91.1% to 99.7%), 59 of 60 | 96.7% (88.6% to 99.1%), 58 of 60 | 93.3% (84.1% to 97.4%), 56 of 60 |
| CORD validation, unseen | 40 | 90.0% (76.9% to 96.0%), 36 of 40 | n/a | n/a |

## Cost of these runs

Token counts come from the runs. Prices are the published per million token prices, with batch runs at half price.

| Model | Cost (USD) |
|---|---|
| claude-haiku-4-5-20251001 | $2.81 |
| claude-sonnet-5 | $2.23 |
| Total | $5.04 |

The four test runs on their own:

| Run | Cost (USD) |
|---|---|
| test-haiku-sroie | $0.64 |
| test-haiku-cord | $0.17 |
| test-sonnet5-sroie | $1.78 |
| test-sonnet5-cord | $0.45 |
