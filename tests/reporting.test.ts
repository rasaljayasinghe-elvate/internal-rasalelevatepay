import assert from "node:assert/strict";
import test from "node:test";
import { bookingMetrics, campaignTotals, isSampleUser, reportingBooking } from "../src/lib/campaigns";
import { uniqueBooking } from "../src/lib/dub";
import { dailyPoints, shiftDay, trend } from "../src/lib/trends";

type Booking = Parameters<typeof bookingMetrics>[0];
function booking(input: Partial<Booking> = {}): Booking {
  return {
    id: "b",
    creatorId: "c",
    campaignId: "a",
    rateId: null,
    status: "confirmed",
    agreedUsd: "100",
    agreedLocal: "200",
    currency: "LKR",
    clicks: 13,
    signups: 5,
    kycCompletions: 3,
    firstDeposits: 2,
    depositedVolumeUsd: "20",
    reviewClicks: false,
    reviewSignups: false,
    dubClicks: null,
    isSample: false,
    deliverables: [{ status: "live", views: 100 }],
    notes: null,
    posted: false,
    lodged: true,
    briefSent: false,
    draftApproved: false,
    goLiveDate: null,
    deliverableSummary: null,
    emailUrl: null,
    invoiceStatus: "not_requested",
    paymentStatus: null,
    paidDate: null,
    paymentRef: null,
    ...input,
  };
}

test("shared link, duplicate owner or dropped booking cannot receive Dub clicks", () => {
  const b = booking();
  assert.equal(uniqueBooking(1, [b]), b);
  assert.equal(uniqueBooking(2, [b]), null);
  assert.equal(uniqueBooking(1, [b, booking({ status: "dropped" })]), null);
  assert.equal(uniqueBooking(1, [booking({ isSample: true })]), null);
  assert.equal(uniqueBooking(1, [booking({ status: "dropped" })]), null);
});

test("legacy values remain available for review but not reporting", () => {
  const raw = booking({ reviewClicks: true, reviewSignups: true });
  assert.equal(reportingBooking(raw).clicks, null);
  assert.equal(reportingBooking(raw).signups, null);
  assert.equal(raw.signups, 5);
  assert.equal(bookingMetrics(raw).costPerSignupUsd, null);
  assert.equal(campaignTotals([raw]).signups, null);
  assert.equal(campaignTotals([raw]).firstDeposits, 2);
  assert.equal(campaignTotals([{ ...raw, dubClicks: 0 }]).clicks, 0);
  assert.equal(reportingBooking(booking({ dubClicks: 90 })).clicks, 13);
});

test("samples and dropped bookings contribute neither spend nor views", () => {
  assert.ok(isSampleUser("u_1003"));
  assert.ok(!isSampleUser("u_1004"));
  const sample = booking({ isSample: true });
  assert.equal(reportingBooking(sample).depositedVolumeUsd, null);
  assert.equal(bookingMetrics(sample).views, null);
  assert.deepEqual(campaignTotals([sample, booking({ status: "dropped" })]), campaignTotals([]));
});

test("cost includes zero-outcome spend and excludes unmatched outcomes", () => {
  const totals = campaignTotals([
    booking(),
    booking({ signups: 0, firstDeposits: 0 }),
    booking({ agreedUsd: null }),
    booking({ signups: null, firstDeposits: null }),
  ]);
  assert.equal(totals.signups, 10);
  assert.equal(totals.coverage.signups, 3);
  assert.equal(totals.coverage.costPerFundedUsd, 2);
  assert.equal(totals.costPerSignupUsd, 40);
  assert.equal(totals.costPerFundedUsd, 100);
});

test("only explicit daily measurements enter history", () => {
  const day = "2026-12-01",
    row = { date: day, value: 0 };
  assert.deepEqual(dailyPoints({ data: { values: [row] } }), [{ day, value: 0 }]);
  for (const invalid of [
    [row, row],
    [0, 1],
    { total: 3 },
    [{ date: "2026-02-31", value: 3 }],
    { interval: "week", values: [row] },
    [{ date: day, value: null }],
  ]) {
    assert.deepEqual(dailyPoints(invalid), []);
  }
});

for (const days of [7, 30, 90]) {
  test(`${days} complete days: compare daily totals or snapshot levels, never gaps`, () => {
    const today = "2026-12-14";
    const points = Array.from({ length: 2 * days }, (_, i) => ({
      day: shiftDay(today, -1 - i),
      value: i < days ? 6 : 3,
    }));
    const daily = trend(points, "daily", days, today);
    assert.equal(daily.current.value, 6 * days);
    assert.equal(daily.change, 100);
    assert.equal(trend(points, "snapshot", days, today).current.value, 6);
    assert.equal(trend(points.slice(1), "daily", days, today).change, null);
    assert.equal(trend(points.slice(0, -1), "snapshot", days, today).change, null);
    assert.equal(
      trend(
        points.map((p) => ({ ...p, value: 0 })),
        "daily",
        days,
        today,
      ).change,
      null,
    );
  });
}
