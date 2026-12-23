import dayjs from "dayjs";
// Node needs the .js here: without it the built server can't load the plugins
import isoWeek from "dayjs/plugin/isoWeek.js";
import utc from "dayjs/plugin/utc.js";

dayjs.extend(utc);
dayjs.extend(isoWeek);

/**
 * The name of the next published version: year.week.counter, in UTC. The
 * counter starts at 0 each week.
 *
 * The year is the one the ISO week belongs to, not the calendar year. Around
 * New Year they differ, and mixing them repeats names: December 30, 2025 is in
 * week 1 of 2026, not week 1 of 2025.
 * @param lastName - The name of the last published version, if there is one
 */
export const nextVersionName = (lastName = "", now = new Date()) => {
  const date = dayjs.utc(now);
  const week = `${date.isoWeekYear()}.${date.isoWeek()}`;
  const [lastYear, lastWeek, lastCounter] = lastName.split(".");

  if (`${lastYear}.${lastWeek}` !== week) {
    return `${week}.0`;
  }

  return `${week}.${Number(lastCounter) + 1}`;
};
