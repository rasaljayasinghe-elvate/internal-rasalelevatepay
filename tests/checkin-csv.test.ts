import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseGuestCsv, guestsToCsv, splitCsvLine } from "../src/lib/checkin/csv";

describe("checkin csv", () => {
  it("splits quoted company fields", () => {
    assert.deepEqual(splitCsvLine('FD-001,Ada,"Acme, Inc",Yes'), [
      "FD-001",
      "Ada",
      "Acme, Inc",
      "Yes",
    ]);
  });

  it("parses header rows and confirmed flags", () => {
    const rows = parseGuestCsv(`code,name,company,confirmed
FD-001,Ada Lovelace,Analytical Engines,Yes
FD-002,Alan Turing,Bletchley,No
`);
    assert.equal(rows.length, 2);
    assert.equal(rows[0]?.code, "FD-001");
    assert.equal(rows[0]?.confirmed, true);
    assert.equal(rows[1]?.confirmed, false);
  });

  it("round-trips export shape", () => {
    const csv = guestsToCsv([
      {
        code: "FD-001",
        name: 'Ada "A" Lovelace',
        company: "Acme, Inc",
        confirmed: true,
        isWalkIn: false,
        checkedInAt: new Date("2027-01-04T13:00:00.000Z"),
        checkedInBy: "usher",
        createdAt: new Date("2027-01-01T00:00:00.000Z"),
        updatedAt: new Date("2027-01-04T13:00:00.000Z"),
      },
    ]);
    assert.match(csv, /code,name,company,confirmed/);
    assert.match(csv, /FD-001/);
    assert.match(csv, /Yes/);
  });
});
