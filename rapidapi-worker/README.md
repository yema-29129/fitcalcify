# Health Toolkit Lab API

A stateless Cloudflare Worker offers four educational calculations. The site and Worker import the same [formula module](../en/assets/js/formulas.js). Keep both paths in the deployment checkout so Wrangler can bundle the import. The static site runs independently and performs its calculations in the browser.

## HTTP contract

Use GET with decimal query parameters. Supply each value once, use a decimal point and omit units from numeric values. Units and activity names are case-sensitive. Optional fields take their defaults only when omitted.

| Path | Required parameters | Optional parameters and defaults |
| --- | --- | --- |
| `/` | None | Returns the service name and list of endpoints |
| `/v1/homa-ir` | Positive fasting `glucose` and `insulin` | `glucose_unit` accepts `mgdl` (default) or `mmol`. `insulin_unit` accepts `uumL` (µU/mL, default) or `pmol` (pmol/L). |
| `/v1/a1c-eag` | `a1c` as a percentage, e.g. `7` | None. The model must yield a positive rounded glucose estimate. |
| `/v1/glp1-protein` | Positive `current_weight` | `goal_weight` defaults to current weight. Both use `unit` of `lb` (default) or `kg`. Choose `activity` of `moderate` (default), `sedentary` or `lifting`. |
| `/v1/glycemic-load` | Nonnegative `gi` and `carbs` (total grams including fiber) | Nonnegative `fiber` in grams defaults to 0. All grams refer to the same portion. |

Examples use synthetic data.

```text
GET /v1/homa-ir?glucose=5&glucose_unit=mmol&insulin=69.45&insulin_unit=pmol
{"homa_ir":2.22,"glucose_mgdl":90.1,"insulin_uumL":10}

GET /v1/a1c-eag?a1c=7
{"a1c":7,"eag_mgdl":154,"eag_mmol":8.5}

GET /v1/glp1-protein?current_weight=210&goal_weight=165
{"reference_weight_kg":79.9,"target_protein_g":112,"range_g":[104,124],"hydration_liters":2.8}

GET /v1/glycemic-load?gi=73&carbs=45&fiber=0.6
{"net_carbs_g":44.4,"glycemic_load":32.4,"level":"high"}
```

The HOMA-IR calculation divides pmol/L by 6.945. This conversion is assay-dependent. Check the laboratory's factor and send µU/mL directly if it differs. The protein target, range and fluid estimate are daily values. Net carbs have a floor of zero. Rounded GL scores up to 10 are low, values above 10 and below 20 are medium, and 20 or more is high. Results cannot establish a diagnosis or guide medication changes.

Successful GETs return 200 and JSON. Error responses contain an `error` string. Expect 400 for malformed or missing inputs, 403 for a missing or mismatched configured proxy secret, 404 for an unknown path and 405 for unsupported methods. Public CORS preflight OPTIONS returns 204 with no body. All responses carry `Cache-Control: no-store`.

## Local development

From the repository root, run the checks with Node.js 22.12+ and no package installation.

```sh
node scripts/verify-turnaround.mjs
```

To exercise the actual handler directly, run this local smoke test from the same directory.

```sh
node --input-type=module -e '
import api from "./rapidapi-worker/index.js";
const request = new Request("https://example.test/v1/a1c-eag?a1c=7", {
  headers: { "X-RapidAPI-Proxy-Secret": "local-only" }
});
const response = await api.fetch(request, { RAPIDAPI_PROXY_SECRET: "local-only" });
console.log(response.status, await response.json());
'
```

For a local HTTP server, use an installed [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/commands/workers/) that supports the configured compatibility date and [required secrets](https://developers.cloudflare.com/workers/wrangler/configuration/#secrets). Run the following from the repository root with the workspace's temporary directories and CLI caches redirected to `../.tmp/`.

```sh
RAPIDAPI_PROXY_SECRET=local-only wrangler dev --local --config rapidapi-worker/wrangler.jsonc --persist-to ../.tmp/worker-state
```

From another terminal, check for 403 without the header and 200 with it.

```sh
curl -i 'http://127.0.0.1:8787/'
curl -i -H 'X-RapidAPI-Proxy-Secret: local-only' 'http://127.0.0.1:8787/v1/a1c-eag?a1c=7'
```

## Deploy and configure RapidAPI

1. Create a private API in RapidAPI Studio using Rapid Runtime. Copy the provider's proxy secret from [Hub Listing → Gateway → Firewall Settings](https://docs.rapidapi.com/docs/hub-listing-gateway-tab). Never expose it in browser code, consumer examples or a public repository.
2. Use the authorized Cloudflare account and a current Wrangler CLI. Supply the secret as `RAPIDAPI_PROXY_SECRET` through a protected JSON secrets file in the designated workspace scratch directory, outside the static site. Use [Wrangler's deployment options](https://developers.cloudflare.com/workers/wrangler/commands/workers/#deploy) to upload code and secret together. From the repository root, run `wrangler deploy --config rapidapi-worker/wrangler.jsonc --secrets-file ../.tmp/worker-secrets.json`. Remove the local secrets file after deployment. Wrangler requires the secret for deployment. The handler permits isolated tests without a binding, so verify the production value is nonempty and that direct unauthenticated GETs return 403.
3. Set the [base URL](https://docs.rapidapi.com/docs/hub-listing-general-tab) to the deployed Worker's HTTPS origin. Register the four GET paths, units, examples and error responses above. Rapid Runtime adds the provider header. Consumers use their own RapidAPI key and host through the gateway.
4. Test all routes through RapidAPI while the listing is private. Confirm that incorrect units give 400, the example results match, and bypassing the gateway gives 403. In [Monetize](https://docs.rapidapi.com/docs/hub-listing-monetize-tab), the proposed BASIC allowance is 100 requests per month and the proposed PRO subscription is USD 9.99 per month. Set the PRO quota, rate limits and overage policy before publication. RapidAPI handles metering and billing.

## Data handling

The API receives inputs in URLs. It makes no downstream requests and writes no database records. The Wrangler configuration [redacts query strings from Workers logs and traces](https://developers.cloudflare.com/workers/wrangler/configuration/#observability). Clients, intermediaries and the RapidAPI gateway can still record URLs or connection metadata. Use synthetic data for testing, avoid sending identifying information, and review retention and access controls before production use.
