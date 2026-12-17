import assert from "node:assert/strict";
import test from "node:test";
import {
  bookingInRange,
  parseDateRangeKey,
  resolveDateWindow,
} from "../src/lib/date-range";

test("parseDateRangeKey defaults to 30d", () => {
  assert.equal(parseDateRangeKey(null), "30d");
  assert.equal(parseDateRangeKey("7d"), "7d");
  assert.equal(parseDateRangeKey("weird"), "30d");
});

test("resolveDateWindow covers inclusive day counts", () => {
  const window = resolveDateWindow("7d", "2026-03-17");
  assert.equal(window.since, "2026-03-11");
  assert.equal(window.until, "2026-03-17");
  assert.equal(resolveDateWindow("all", "2026-03-17").since, null);
});

test("bookingInRange uses go-live then campaign dates", () => {
  const window = resolveDateWindow("30d", "2026-03-17");
  assert.equal(
    bookingInRange({ goLiveDate: "2026-03-01", campaignStart: null, campaignEnd: null }, window),
    true,
  );
  assert.equal(
    bookingInRange({ goLiveDate: "2025-01-01", campaignStart: null, campaignEnd: null }, window),
    false,
  );
  assert.equal(
    bookingInRange(
      { goLiveDate: null, campaignStart: "2026-02-01", campaignEnd: "2026-04-01" },
      window,
    ),
    true,
  );
  assert.equal(
    bookingInRange({ goLiveDate: null, campaignStart: null, campaignEnd: null }, window),
    false,
  );
  assert.equal(
    bookingInRange(
      { goLiveDate: null, campaignStart: null, campaignEnd: null },
      resolveDateWindow("all"),
    ),
    true,
  );
});
