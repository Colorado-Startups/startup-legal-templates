// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PRODUCT_NOTICES,
  SECTION_83B_DAYS,
  SECTION_83B_STATUTORY_BASIS,
  addCalendarDays,
  calculateSection83bDeadline,
  earliestEquityEvent,
  earliestFounderEquityEvent,
  earliestProfileEquityEvent,
  effective83bDue,
  equityEventLabel,
  isWeekendOrLegalHolidayMs,
  parseExtraHolidayDays,
  parseIsoDayMs,
  section83bDueDate,
} from "../dist/packages/index.js";

test("section83bDueDate handles weekday day-30, weekends, Memorial Day, and observed July 4th", () => {
  assert.equal(SECTION_83B_DAYS, 30);
  assert.equal(section83bDueDate("2026-01-04"), "2026-02-03"); // Tue
  assert.equal(section83bDueDate("2026-01-01"), "2026-02-02"); // Sat Jan 31 -> Mon Feb 2
  assert.equal(section83bDueDate("2026-11-26"), "2026-12-28"); // Sat Dec 26 -> Mon Dec 28
  assert.equal(section83bDueDate("2026-04-23"), "2026-05-26"); // Sat + Sun + Memorial Day -> Tue
  assert.equal(section83bDueDate("2026-06-03"), "2026-07-06"); // Fri observed Jul 3 + Sat + Sun -> Mon
  assert.equal(section83bDueDate("2026-02-30"), null);
  assert.equal(addCalendarDays("2026-01-01", 30), "2026-01-31");
  assert.equal(addCalendarDays("bad-date", 30), null);
});

test("section83bDueDate enforces historical effective years for Juneteenth, D.C. Emancipation Day, MLK Jr. Day, Inauguration Day, and Veterans Day", () => {
  // Juneteenth (eff. 2021)
  assert.equal(section83bDueDate("2019-05-20"), "2019-06-19");
  assert.equal(section83bDueDate("2021-05-19"), "2021-06-21");
  assert.equal(section83bDueDate("2024-05-20"), "2024-06-20");

  // D.C. Emancipation Day (eff. Apr 7, 2006)
  assert.equal(section83bDueDate("2005-03-16"), "2005-04-15");
  assert.equal(section83bDueDate("2006-03-18"), "2006-04-18");
  assert.equal(section83bDueDate("2007-03-17"), "2007-04-17");
  assert.equal(section83bDueDate("2016-03-16"), "2016-04-18");

  // MLK Jr. Day & Inauguration Day history
  assert.equal(section83bDueDate("1974-12-16"), "1975-01-15");
  assert.equal(section83bDueDate("1976-12-15"), "1977-01-14");
  assert.equal(section83bDueDate("1979-12-16"), "1980-01-16");
  assert.equal(section83bDueDate("1981-12-19"), "1982-01-18");
  assert.equal(section83bDueDate("1982-12-15"), "1983-01-17");
  assert.equal(section83bDueDate("1984-12-22"), "1985-01-22");
  assert.equal(section83bDueDate("1985-12-21"), "1986-01-21");

  // Uniform Monday Holiday Act (1971), Veterans Day (1971-1977), Inauguration Day (2017)
  assert.equal(section83bDueDate("1970-09-12"), "1970-10-12");
  assert.equal(section83bDueDate("1975-09-27"), "1975-10-28");
  assert.equal(section83bDueDate("1975-10-12"), "1975-11-11");
  assert.equal(section83bDueDate("1978-09-23"), "1978-10-23");
  assert.equal(section83bDueDate("2016-12-21"), "2017-01-23");
});

test("Dec 31 rollover observes next year's Saturday Jan 1 New Year's Day", () => {
  // 2022-01-01 is Saturday, observed Fri 2021-12-31 -> next business day Mon 2022-01-03.
  assert.equal(section83bDueDate("2021-12-01"), "2022-01-03");
  const dec31Ms = parseIsoDayMs("2021-12-31");
  assert.ok(dec31Ms !== null);
  assert.equal(isWeekendOrLegalHolidayMs(dec31Ms), true);
});

test("extraHolidays shifts IRS Service Center state holidays under 26 CFR 301.7503-1(b)", () => {
  assert.equal(section83bDueDate("2026-06-24"), "2026-07-24");
  assert.equal(section83bDueDate("2026-06-24", { extraHolidays: ["2026-07-24"] }), "2026-07-27");

  const parsed = parseExtraHolidayDays(["2026-07-24", "2026-02-30", "not-a-date"]);
  const pioneerMs = parseIsoDayMs("2026-07-24");
  assert.ok(pioneerMs !== null);
  assert.equal(parsed.size, 1);
  assert.equal(isWeekendOrLegalHolidayMs(pioneerMs), false);
  assert.equal(isWeekendOrLegalHolidayMs(pioneerMs, parsed), true);
  assert.equal(isWeekendOrLegalHolidayMs(pioneerMs, { extraHolidays: ["2026-07-24"] }), true);
});

test("earliest equity event extractors ignore option grants and effective83bDue preserves overrides", () => {
  assert.equal(equityEventLabel("transferDate"), "equity transfer");
  assert.equal(equityEventLabel("purchaseDate"), "stock purchase");
  assert.equal(equityEventLabel("issueDate"), "equity issuance");

  const details = {
    grantDate: "2026-01-01",
    optionGrantDate: "2026-01-02",
    transferDate: "2026-02-15",
    founders: [
      { name: "Avery Founder", optionGrantDate: "2026-01-05", purchaseDate: "2026-02-01" },
      { name: "Jordan Founder", transferDate: "2026-02-10" },
    ],
  };
  assert.equal(earliestProfileEquityEvent(details)?.date, "2026-02-15");
  assert.equal(earliestFounderEquityEvent(details)?.date, "2026-02-01");
  assert.equal(earliestFounderEquityEvent(details)?.founderName, "Avery Founder");
  assert.equal(earliestEquityEvent(details)?.date, "2026-02-01");
  assert.equal(effective83bDue(details, null), "2026-03-03");
  assert.equal(effective83bDue(details, "2026-02-22"), "2026-02-22");
  assert.equal(effective83bDue({ grantDate: "2026-01-01" }, null), null);
});

test("calculateSection83bDeadline attaches mandatory tax-law and non-lawyer disclosures", () => {
  const shifted = calculateSection83bDeadline("2026-01-01");
  assert.deepEqual(shifted, {
    eventDate: "2026-01-01",
    rawDay30: "2026-01-31",
    dueDate: "2026-02-02",
    shifted: true,
    shiftDays: 2,
    statutoryBasis: SECTION_83B_STATUTORY_BASIS,
    notice: PRODUCT_NOTICES.shortLine,
    taxLawDisclosure: PRODUCT_NOTICES.taxLawDisclosure,
    deadlineWarning: PRODUCT_NOTICES.deadlineWarning,
  });

  const unshifted = calculateSection83bDeadline("2026-01-04");
  assert.equal(unshifted?.shifted, false);
  assert.equal(unshifted?.shiftDays, 0);
  assert.equal(calculateSection83bDeadline("2026-02-30"), null);
});
