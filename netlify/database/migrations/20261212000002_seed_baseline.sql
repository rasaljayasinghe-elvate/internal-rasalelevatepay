-- Idempotent baseline seed mirroring src/lib/db/seed.ts
-- Regions, sample users, 17 Sri Lanka creators, Nov 2026 SL campaign.
-- No invented clicks/signups. Safe to re-run (ON CONFLICT DO NOTHING).

-- Regions
INSERT INTO regions (id, code, name, currency, fx_rate_to_usd, language, timezone, status) VALUES
  ('reg_sl', 'SL', 'Sri Lanka', 'LKR', '0.00303', 'en,si', 'Asia/Colombo', 'live'),
  ('reg_ph', 'PH', 'Philippines', 'PHP', '0.0175', 'en,fil', 'Asia/Manila', 'live'),
  ('reg_pk', 'PK', 'Pakistan', 'PKR', '0.0036', 'en,ur', 'Asia/Karachi', 'live'),
  ('reg_bd', 'BD', 'Bangladesh', 'BDT', '0.0082', 'en,bn', 'Asia/Dhaka', 'live'),
  ('reg_eg', 'EG', 'Egypt', 'EGP', '0.021', 'en,ar', 'Africa/Cairo', 'planned'),
  ('reg_latam_co', 'LATAM-CO', 'Colombia', 'COP', '0.00025', 'es', 'America/Bogota', 'pilot'),
  ('reg_latam_mx', 'LATAM-MX', 'Mexico', 'MXN', '0.055', 'es', 'America/Mexico_City', 'pilot'),
  ('reg_latam_ar', 'LATAM-AR', 'Argentina', 'ARS', '0.001', 'es', 'America/Argentina/Buenos_Aires', 'planned')
ON CONFLICT (id) DO NOTHING;

-- Baseline sample users
INSERT INTO users (user_id, region_id, signup_date, kyc_status, first_deposit_date, total_deposited, total_deposited_usd, currency, payout_count, last_active_date, activity, snapshot_date) VALUES
  ('u_1001', 'reg_sl', '2026-09-01', 'verified', '2026-09-03', '1200.00', '1200.00', 'USD', 2, '2026-10-05', 'active', '2026-10-06'),
  ('u_1002', 'reg_sl', '2026-09-20', 'pending', NULL, NULL, NULL, NULL, NULL, NULL, 'not_activated', '2026-10-06'),
  ('u_1003', 'reg_sl', '2026-07-01', 'verified', '2026-07-05', '300.00', '300.00', 'USD', 1, '2026-08-01', 'dormant', '2026-10-06')
ON CONFLICT (user_id) DO NOTHING;

-- Creators
INSERT INTO creators (id, name, region_id, decision, notes, target_region_audience_pct) VALUES
  ('cr_hesara', 'Hesara Yagi', 'reg_sl', 'buy_now', 'Only creator strong on all three platforms. Ask for the iPhone-videography version. Week 1 slot.', '89.8'),
  ('cr_viren', 'Viren Fernando', 'reg_sl', 'buy_now', 'Confirm his TikTok handle and Facebook page before the 50% advance. We found no TikTok. FDO Show page (186K) not yet linked to him.', NULL),
  ('cr_lelumi', 'Lelumi Jagoda', 'reg_sl', 'buy_now', 'Cheapest reach on the list, but a 7.6K account. Buy the TikTok add-on only after she shares screenshots.', NULL),
  ('cr_anderson', 'Anderson Kirubaharan', 'reg_sl', 'test', 'The two tools disagree on his Instagram engagement (14.7% vs 4.1%). Get the 30K content-reuse fee written into the deal.', '85.8'),
  ('cr_navidi', 'Navidi Rapiyael', 'reg_sl', 'test', 'Best TikTok value after Hesara. Boosting rights included. Add Facebook only with her insights.', '83.7'),
  ('cr_sanuliya', 'Sanuliya', 'reg_sl', 'test', 'Confirm which platforms 210K covers. Engagement split across the tools (0.9% vs 5.2% on Instagram). Only 17 comments against 2.1K likes on TikTok, so spot check before paying.', '89.7'),
  ('cr_sherangi', 'Sherangi Natasha', 'reg_sl', 'rescope', 'Costs LKR 5,700 per 1K views on Instagram + TikTok. Ask to move to TikTok-only (70,000).', '85.8'),
  ('cr_reshalee', 'Reshalee', 'reg_sl', 'hold', 'No reach case at LKR 2,273 per 1K views on Instagram.', NULL),
  ('cr_shaveena', 'Shaveena Boange', 'reg_sl', 'hold', 'No reach case. Lowest Sri Lankan audience on the list (63%).', '63.2'),
  ('cr_megara', 'Megara Wijemanne', 'reg_sl', 'hold', 'No reach case. Revisit only as a cheap UGC asset.', NULL),
  ('cr_chamanthi', 'Chamanthi Bandara', 'reg_sl', 'hold', 'No reach case. Revisit only as a cheap UGC asset. First-check figure of 24K average likes was a glitch.', '87.3'),
  ('cr_yasasi', 'Yasasi Kushlani', 'reg_sl', 'hold', 'No reach case at LKR 6,723 per 1K views. No TikTok found; Facebook page inactive since 2019.', '87'),
  ('cr_thaveesha', 'Thaveesha Akurugoda', 'reg_sl', 'skipped', 'TikTok is her target but no averages and no Instagram figures. Unlocks with: TikTok analytics screenshot.', NULL),
  ('cr_dinithi', 'Dinithi Thilakaratne', 'reg_sl', 'skipped', 'TikTok has no averages; Facebook "7.5K+" unverified; no Instagram link. Unlocks with: screenshots and Instagram handle.', NULL),
  ('cr_alosha', 'Alosha Herath', 'reg_sl', 'skipped', 'No Instagram analytics. The TikTok account found has 13 followers and looks unconfirmed. Unlocks with: Instagram insights and the correct TikTok.', NULL),
  ('cr_sushmita', 'Sushmita Wijayaratna', 'reg_sl', 'skipped', 'Replied but no rate yet. Instagram reach 81K, engagement 0.77%. Unlocks with: a quoted rate.', NULL),
  ('cr_senuri', 'Senuri Rupasinghe', 'reg_sl', 'skipped', 'Not yet contacted, no rate. Instagram reach 67K, engagement 1.1%. Unlocks with: outreach and a quoted rate.', NULL)
ON CONFLICT (id) DO NOTHING;

-- Creator platforms
INSERT INTO creator_platforms (id, creator_id, platform, handle, followers, avg_views, engagement_pct, fit) VALUES
  ('cr_hesara_instagram', 'cr_hesara', 'instagram', NULL, 49000, 69000, '5.3', 'strong'),
  ('cr_hesara_tiktok', 'cr_hesara', 'tiktok', NULL, 257500, 206000, '8.9', 'strong'),
  ('cr_hesara_facebook', 'cr_hesara', 'facebook', 'hesara.yagi', 92000, NULL, NULL, 'strong'),
  ('cr_viren_instagram', 'cr_viren', 'instagram', NULL, 70000, 97000, '6.7', 'strong'),
  ('cr_viren_tiktok', 'cr_viren', 'tiktok', NULL, NULL, NULL, NULL, 'none'),
  ('cr_viren_facebook', 'cr_viren', 'facebook', 'FDO Show', 186000, NULL, NULL, 'unverified'),
  ('cr_lelumi_instagram', 'cr_lelumi', 'instagram', NULL, 7600, 22000, '6.2', 'strong'),
  ('cr_lelumi_tiktok', 'cr_lelumi', 'tiktok', NULL, 26300, NULL, NULL, 'unverified'),
  ('cr_lelumi_facebook', 'cr_lelumi', 'facebook', NULL, NULL, NULL, NULL, 'none'),
  ('cr_anderson_instagram', 'cr_anderson', 'instagram', NULL, 91000, 48000, '4.1', 'strong'),
  ('cr_anderson_tiktok', 'cr_anderson', 'tiktok', NULL, 89600, 12800, '8.1', 'weak'),
  ('cr_anderson_facebook', 'cr_anderson', 'facebook', 'anderson.kirubaharan', 8500, NULL, NULL, 'weak'),
  ('cr_navidi_instagram', 'cr_navidi', 'instagram', NULL, 72000, 23000, '1.6', 'ok'),
  ('cr_navidi_tiktok', 'cr_navidi', 'tiktok', NULL, 46600, 27400, '7.3', 'ok'),
  ('cr_navidi_facebook', 'cr_navidi', 'facebook', 'Navidirapiyael', 35700, NULL, NULL, 'unverified'),
  ('cr_sanuliya_instagram', 'cr_sanuliya', 'instagram', NULL, 80000, 87000, '0.9', 'ok'),
  ('cr_sanuliya_tiktok', 'cr_sanuliya', 'tiktok', NULL, 245400, 24900, '9.8', 'ok'),
  ('cr_sanuliya_facebook', 'cr_sanuliya', 'facebook', NULL, NULL, NULL, NULL, 'none'),
  ('cr_sherangi_instagram', 'cr_sherangi', 'instagram', NULL, 114000, 10400, '0.4', 'weak'),
  ('cr_sherangi_tiktok', 'cr_sherangi', 'tiktok', NULL, 175400, 18600, '9.4', 'ok'),
  ('cr_sherangi_facebook', 'cr_sherangi', 'facebook', 'Sherangi Natasha', 40000, NULL, NULL, 'unverified'),
  ('cr_reshalee_instagram', 'cr_reshalee', 'instagram', NULL, 31000, 22000, '1.5', 'ok'),
  ('cr_reshalee_tiktok', 'cr_reshalee', 'tiktok', NULL, 19300, 8500, '6.7', 'weak'),
  ('cr_reshalee_facebook', 'cr_reshalee', 'facebook', NULL, NULL, NULL, NULL, 'none'),
  ('cr_shaveena_instagram', 'cr_shaveena', 'instagram', NULL, NULL, 18000, NULL, 'weak'),
  ('cr_shaveena_tiktok', 'cr_shaveena', 'tiktok', NULL, 8500, 7200, '6.9', 'weak'),
  ('cr_shaveena_facebook', 'cr_shaveena', 'facebook', NULL, NULL, NULL, NULL, 'none'),
  ('cr_megara_instagram', 'cr_megara', 'instagram', NULL, NULL, 6200, NULL, 'weak'),
  ('cr_megara_tiktok', 'cr_megara', 'tiktok', NULL, NULL, 1700, NULL, 'weak'),
  ('cr_megara_facebook', 'cr_megara', 'facebook', 'megaraaah', 431, NULL, NULL, 'none'),
  ('cr_chamanthi_instagram', 'cr_chamanthi', 'instagram', NULL, NULL, 4100, '1.6', 'weak'),
  ('cr_chamanthi_tiktok', 'cr_chamanthi', 'tiktok', NULL, NULL, 2400, NULL, 'weak'),
  ('cr_chamanthi_facebook', 'cr_chamanthi', 'facebook', NULL, NULL, NULL, NULL, 'none'),
  ('cr_yasasi_instagram', 'cr_yasasi', 'instagram', NULL, NULL, 11900, NULL, 'weak'),
  ('cr_yasasi_tiktok', 'cr_yasasi', 'tiktok', NULL, NULL, NULL, NULL, 'none'),
  ('cr_yasasi_facebook', 'cr_yasasi', 'facebook', 'yasassy96', 2100, NULL, NULL, 'none'),
  ('cr_thaveesha_tiktok', 'cr_thaveesha', 'tiktok', NULL, 67300, NULL, NULL, 'unverified'),
  ('cr_dinithi_tiktok', 'cr_dinithi', 'tiktok', NULL, 13300, NULL, NULL, 'unverified'),
  ('cr_dinithi_facebook', 'cr_dinithi', 'facebook', NULL, 7500, NULL, NULL, 'unverified'),
  ('cr_alosha_tiktok', 'cr_alosha', 'tiktok', NULL, 13, NULL, NULL, 'unverified'),
  ('cr_sushmita_instagram', 'cr_sushmita', 'instagram', NULL, NULL, NULL, '0.77', 'unverified'),
  ('cr_senuri_instagram', 'cr_senuri', 'instagram', NULL, NULL, NULL, '1.1', 'unverified')
ON CONFLICT (id) DO NOTHING;

-- Creator rates
INSERT INTO creator_rates (id, creator_id, label, amount_local, currency, amount_usd, includes) VALUES
  ('cr_hesara_rate_pkg', 'cr_hesara', '3-platform package', '160000', 'LKR', '484', 'TikTok, Instagram and Facebook'),
  ('cr_hesara_rate_fb', 'cr_hesara', 'Facebook reel', '70000', 'LKR', NULL, 'Already inside the 3-platform package'),
  ('cr_viren_rate_pkg', 'cr_viren', 'Instagram + TikTok', '140000', 'LKR', '424', NULL),
  ('cr_viren_rate_fb', 'cr_viren', 'Facebook add-on', '20000', 'LKR', NULL, 'Only if the FDO Show page is confirmed as his'),
  ('cr_lelumi_rate_pkg', 'cr_lelumi', 'Instagram reel', '20000', 'LKR', '61', NULL),
  ('cr_lelumi_rate_tt', 'cr_lelumi', 'TikTok add-on', '25000', 'LKR', NULL, 'Only after she shares TikTok screenshots'),
  ('cr_anderson_rate_pkg', 'cr_anderson', 'Instagram + TikTok', '120000', 'LKR', '363', NULL),
  ('cr_anderson_rate_reuse', 'cr_anderson', 'Content-reuse fee', '30000', 'LKR', NULL, NULL),
  ('cr_navidi_rate_pkg', 'cr_navidi', 'TikTok + Instagram', '100000', 'LKR', '302', 'Boosting rights included'),
  ('cr_navidi_rate_fb', 'cr_navidi', 'Facebook add-on', '25000', 'LKR', NULL, 'Only with her insights'),
  ('cr_sanuliya_rate_pkg', 'cr_sanuliya', 'Package (scope not in tracker)', '210000', 'LKR', '635', NULL),
  ('cr_sherangi_rate_pkg', 'cr_sherangi', 'Agreed 3-platform', '170000', 'LKR', '514', NULL),
  ('cr_sherangi_rate_tt', 'cr_sherangi', 'TikTok only (proposed)', '70000', 'LKR', NULL, NULL),
  ('cr_reshalee_rate_pkg', 'cr_reshalee', 'Instagram reel', '50000', 'LKR', NULL, NULL),
  ('cr_shaveena_rate_pkg', 'cr_shaveena', 'Instagram reel', '65000', 'LKR', NULL, NULL),
  ('cr_megara_rate_pkg', 'cr_megara', 'Instagram + TikTok', '40000', 'LKR', NULL, 'Instagram video + story option'),
  ('cr_chamanthi_rate_pkg', 'cr_chamanthi', 'Instagram reel', '35000', 'LKR', NULL, NULL),
  ('cr_yasasi_rate_pkg', 'cr_yasasi', 'Instagram reel', '80000', 'LKR', NULL, NULL),
  ('cr_thaveesha_rate_pkg', 'cr_thaveesha', 'TikTok video', '50000', 'LKR', NULL, NULL)
ON CONFLICT (id) DO NOTHING;

-- November 2026 Sri Lanka baseline campaign
INSERT INTO campaigns (id, name, status, region_id, start_date, end_date, notes) VALUES
  ('cmp_sl_nov_2026', 'Sri Lanka creators · Nov 2026', 'planning', 'reg_sl', '2026-11-01', '2026-11-30', 'November 2026 Sri Lanka baseline from the shortlist (Hesara, Viren, Lelumi buy-now; Hesara + Navidi lodged). Spend is seeded from agreed packages. Clicks, signups, KYC and deposits are NOT invented — sync from Dub + Activity Sheet.')
ON CONFLICT (id) DO NOTHING;

-- Campaign bookings (buy-now quotes + lodged Hesara/Navidi deals)
INSERT INTO campaign_creators (id, campaign_id, creator_id, rate_id, agreed_local, currency, status, notes, lodged, brief_sent, draft_approved, posted, go_live_date, deliverable_summary, email_url, invoice_status) VALUES
  ('cmp_sl_nov_2026_cr_hesara', 'cmp_sl_nov_2026', 'cr_hesara', 'cr_hesara_rate_pkg', '160000', 'LKR', 'confirmed', 'Welcome aboard email of 12 Oct 2026 agrees LKR 160,000 for 3 platforms and asks for an invoice and bank details. The email says 50% upfront, which conflicts with the 100% upfront rule. There is no payment evidence, and the brief is not in the thread.', true, false, false, false, '2026-10-27', 'All-in package across 3 platforms. The welcome email does not list the exact pieces.', 'https://mail.google.com/mail/?authuser=rasal.jayasinghe@elevatepay.co#all/thread-a:r5136523844929373491', 'requested'),
  ('cmp_sl_nov_2026_cr_viren', 'cmp_sl_nov_2026', 'cr_viren', 'cr_viren_rate_pkg', '140000', 'LKR', 'quoted', '50% advance on contract, after he confirms his TikTok handle and Facebook page.', false, false, false, false, NULL, NULL, NULL, 'not_requested'),
  ('cmp_sl_nov_2026_cr_lelumi', 'cmp_sl_nov_2026', 'cr_lelumi', 'cr_lelumi_rate_pkg', '20000', 'LKR', 'quoted', NULL, false, false, false, false, NULL, NULL, NULL, 'not_requested'),
  ('cmp_sl_nov_2026_cr_navidi', 'cmp_sl_nov_2026', 'cr_navidi', 'cr_navidi_rate_pkg', '100000', 'LKR', 'confirmed', 'Welcome aboard email of 13 Oct 2026 agrees LKR 100,000 for Instagram and TikTok and asks for an invoice and bank details. The email says 50% upfront, which conflicts with the 100% upfront rule. There is no payment evidence.', true, false, false, false, '2026-10-27', 'Instagram and TikTok. The welcome email does not list the exact pieces.', 'https://mail.google.com/mail/?authuser=rasal.jayasinghe@elevatepay.co#all/thread-a:r-5083077633155228057', 'requested')
ON CONFLICT (id) DO NOTHING;

-- Deliverables (planned posts; no invented performance)
INSERT INTO deliverables (id, campaign_creator_id, platform, format, status, due_date) VALUES
  ('cmp_sl_nov_2026_cr_hesara_tiktok', 'cmp_sl_nov_2026_cr_hesara', 'tiktok', 'video', 'planned', '2026-10-27'),
  ('cmp_sl_nov_2026_cr_hesara_instagram', 'cmp_sl_nov_2026_cr_hesara', 'instagram', 'reel', 'planned', '2026-10-27'),
  ('cmp_sl_nov_2026_cr_hesara_facebook', 'cmp_sl_nov_2026_cr_hesara', 'facebook', 'reel', 'planned', '2026-10-27'),
  ('cmp_sl_nov_2026_cr_viren_instagram', 'cmp_sl_nov_2026_cr_viren', 'instagram', 'reel', 'planned', NULL),
  ('cmp_sl_nov_2026_cr_viren_tiktok', 'cmp_sl_nov_2026_cr_viren', 'tiktok', 'video', 'planned', NULL),
  ('cmp_sl_nov_2026_cr_lelumi_instagram', 'cmp_sl_nov_2026_cr_lelumi', 'instagram', 'reel', 'planned', NULL),
  ('cmp_sl_nov_2026_cr_navidi_instagram', 'cmp_sl_nov_2026_cr_navidi', 'instagram', 'reel', 'planned', '2026-10-27'),
  ('cmp_sl_nov_2026_cr_navidi_tiktok', 'cmp_sl_nov_2026_cr_navidi', 'tiktok', 'video', 'planned', '2026-10-27')
ON CONFLICT (id) DO NOTHING;
