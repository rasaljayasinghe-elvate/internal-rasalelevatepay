import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseGuestCsv, guestsToCsv, splitCsvLine } from "../src/lib/checkin/csv";
import {
  guestInitials,
  normalizeLinkedinUrl,
  normalizePhotoUrl,
} from "../src/lib/checkin/photo";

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

  it("parses photo_url and linkedin aliases", () => {
    const tiny = "data:image/jpeg;base64,AAAA";
    const rows = parseGuestCsv(`code,name,company,confirmed,photo,linkedin
FD-010,Guest Ten,Acme,Yes,"${tiny}",https://www.linkedin.com/in/example
FD-011,Guest Eleven,Beta,No,,
`);
    assert.equal(rows.length, 2);
    assert.equal(rows[0]?.photoUrl, tiny);
    assert.equal(rows[0]?.linkedinUrl, "https://www.linkedin.com/in/example");
    assert.equal(rows[1]?.photoUrl, null);
    assert.equal(rows[1]?.linkedinUrl, null);
  });

  it("round-trips export shape including photo columns", () => {
    const csv = guestsToCsv([
      {
        code: "FD-001",
        name: 'Ada "A" Lovelace',
        company: "Acme, Inc",
        photoUrl: "https://example.com/a.jpg",
        linkedinUrl: "https://www.linkedin.com/in/ada",
        confirmed: true,
        isWalkIn: false,
        checkedInAt: new Date("2027-01-04T13:00:00.000Z"),
        checkedInBy: "usher",
        createdAt: new Date("2027-01-01T00:00:00.000Z"),
        updatedAt: new Date("2027-01-04T13:00:00.000Z"),
      },
    ]);
    assert.match(csv, /code,name,company,confirmed,photo_url,linkedin_url/);
    assert.match(csv, /FD-001/);
    assert.match(csv, /Yes/);
    assert.match(csv, /example\.com\/a\.jpg/);
  });
});

describe("checkin photo validation", () => {
  it("accepts https and compact data URIs", () => {
    const https = normalizePhotoUrl("https://cdn.example.com/face.jpg");
    assert.equal(https.ok, true);
    if (https.ok) assert.equal(https.value, "https://cdn.example.com/face.jpg");

    const data = normalizePhotoUrl("data:image/webp;base64,AAAA");
    assert.equal(data.ok, true);

    const empty = normalizePhotoUrl("  ");
    assert.equal(empty.ok, true);
    if (empty.ok) assert.equal(empty.value, null);
  });

  it("rejects oversized data URIs and bad schemes", () => {
    const huge = `data:image/jpeg;base64,${"A".repeat(300_000)}`;
    const bad = normalizePhotoUrl(huge);
    assert.equal(bad.ok, false);

    const http = normalizePhotoUrl("http://insecure.example/x.jpg");
    assert.equal(http.ok, false);
  });

  it("normalizes linkedin urls and initials", () => {
    const ok = normalizeLinkedinUrl("https://www.linkedin.com/in/ada");
    assert.equal(ok.ok, true);
    assert.equal(guestInitials("Ada Lovelace"), "AL");
    assert.equal(guestInitials("Prince"), "PR");
  });
});
