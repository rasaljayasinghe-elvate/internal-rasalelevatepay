import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import test from "node:test";

// Ephemeral PostgreSQL only. Never connect to a configured database.
test(
  "migration preserves historical results; changing link ownership retires Dub attribution",
  async (t) => {
    const db = new PGlite();
    t.after(() => db.close());
    const dir = new URL("../netlify/database/migrations/", import.meta.url);
    for (const name of (await readdir(dir)).filter((n) => n.endsWith(".sql")).sort()) {
      if (name.endsWith("_reporting_history.sql")) {
        await db.exec(`UPDATE campaign_creators SET clicks = 30, signups = 4 WHERE creator_id = 'cr_hesara';
        UPDATE campaign_creators SET signups = 0 WHERE creator_id = 'cr_navidi'`);
      }
      await db.exec(await readFile(new URL(name, dir), "utf8"));
    }
    const state = async () =>
      (
        await db.query(`SELECT clicks, signups, review_clicks, review_signups, dub_clicks
    FROM campaign_creators WHERE id = 'cmp_sl_nov_2026_cr_hesara'`)
      ).rows[0];
    assert.deepEqual(await state(), {
      clicks: 30,
      signups: 4,
      review_clicks: true,
      review_signups: true,
      dub_clicks: null,
    });
    assert.deepEqual(
      (
        await db.query(
          `SELECT review_clicks, review_signups FROM campaign_creators WHERE creator_id = 'cr_navidi'`,
        )
      ).rows,
      [{ review_clicks: false, review_signups: false }],
    );
    await db.exec(`
    UPDATE creators SET dub_link_id = 'link' WHERE id = 'cr_hesara';
    UPDATE campaign_creators SET dub_clicks = 31 WHERE creator_id = 'cr_hesara';
    INSERT INTO campaigns (id, name) VALUES ('new', 'New');
    INSERT INTO campaign_creators (id, creator_id, campaign_id) VALUES ('b', 'cr_hesara', 'new');
  `);
    assert.equal((await state()).dub_clicks, null);
    assert.equal(
      (await db.query(`SELECT review_signups FROM campaign_creators WHERE id = 'b'`)).rows[0].review_signups,
      false,
    );
    await db.exec(`
    UPDATE campaign_creators SET dub_clicks = 31 WHERE creator_id = 'cr_hesara';
    UPDATE creators SET dub_link_id = 'link' WHERE id = 'cr_navidi';
  `);
    assert.equal((await state()).dub_clicks, null);
    assert.equal((await state()).signups, 4);
    for (const value of [30, 31, 31]) {
      await db.query(
        `INSERT INTO observations (source, scope, metric, kind, day, value)
      VALUES ('Dub','link','clicks','snapshot','2026-12-01',$1)
      ON CONFLICT ON CONSTRAINT observation_identity DO UPDATE SET value = excluded.value`,
        [value],
      );
    }
    assert.deepEqual((await db.query("SELECT value::int FROM observations")).rows, [{ value: 31 }]);
  },
);
