# CORD samples

Three receipt photos from the CORD dataset, kept here so you can try the reader without downloading the whole set.

- Dataset: CORD, a consolidated receipt dataset for post-OCR parsing. Park, Shin, Lee, Lee, Surh, Seo and Lee (Clova AI, NAVER), presented at the Document Intelligence workshop at NeurIPS 2019.
- Source: https://huggingface.co/datasets/naver-clova-ix/cord-v2
- Licence: Creative Commons Attribution 4.0 (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/
- Changes made: the images come from the validation split. Each was scaled down to at most 900 by 1200 pixels and saved as JPEG. Nothing else was changed.

These are not receipts from a real customer of this app, and they are not part of the test results. They are Indonesian receipts, so the amounts are in rupiah and use dots as thousands marks.

Try one with the same code the app uses:

```
npx tsx --env-file=.env.local scripts/read-sample.ts eval/samples/cord/cord-validation-0001.jpg
```
