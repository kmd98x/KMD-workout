/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as account from "../account.js";
import type * as auth from "../auth.js";
import type * as connector from "../connector.js";
import type * as exercises from "../exercises.js";
import type * as food from "../food.js";
import type * as http from "../http.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_foodValidators from "../lib/foodValidators.js";
import type * as lib_sessionAnalysis from "../lib/sessionAnalysis.js";
import type * as logging from "../logging.js";
import type * as mcp from "../mcp.js";
import type * as measurements from "../measurements.js";
import type * as oauth from "../oauth.js";
import type * as oauthHttp from "../oauthHttp.js";
import type * as photos from "../photos.js";
import type * as profile from "../profile.js";
import type * as progress from "../progress.js";
import type * as stats from "../stats.js";
import type * as workout from "../workout.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  account: typeof account;
  auth: typeof auth;
  connector: typeof connector;
  exercises: typeof exercises;
  food: typeof food;
  http: typeof http;
  "lib/auth": typeof lib_auth;
  "lib/foodValidators": typeof lib_foodValidators;
  "lib/sessionAnalysis": typeof lib_sessionAnalysis;
  logging: typeof logging;
  mcp: typeof mcp;
  measurements: typeof measurements;
  oauth: typeof oauth;
  oauthHttp: typeof oauthHttp;
  photos: typeof photos;
  profile: typeof profile;
  progress: typeof progress;
  stats: typeof stats;
  workout: typeof workout;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
