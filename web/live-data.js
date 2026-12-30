import { createRequire } from "node:module";
import { liveKind, currencies } from "./public/live.js";
import {
  Clarify,
  placeRequest,
  locate,
  localDay,
  dateFor,
  dateText,
  timeText,
} from "./places.js";

function packet(reply, sources = []) {
  return { reply, sources, direct: true, checked: new Date().toISOString() };
}
function location(p) {
  return {
    kind: "Location",
    title: p.label + " · GeoNames via Open-Meteo",
    url: p.link,
    text: p.label + " · " + p.lat + ", " + p.lon + " · " + p.zone,
    date: "",
  };
}
const roundMinute = (t) => Math.round(t / 60000) * 60000;
function offsetAt(instant, zone) {
  const part = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    timeZoneName: "longOffset",
  })
    .formatToParts(instant)
    .find((p) => p.type === "timeZoneName").value;
  if (part === "GMT") return 0;
  const [, sign, h, m] = part.match(/^GMT([+-])(\d\d):(\d\d)$/);
  return (sign === "-" ? -1 : 1) * (+h + Number(m) / 60);
}
// Use the package's explicit CommonJS entry even when Node cannot auto-detect
// the module type of ESM files in a dependency. Keep local installs optional.
const require = createRequire(import.meta.url);
function loadAstronomy() {
  try {
    const engine = require("astronomy-engine");
    if (
      typeof engine.Observer === "function" &&
      typeof engine.SearchRiseSet === "function"
    )
      return engine;
  } catch {
    // The loopback launcher can run without node_modules.
  }
}

async function observatory(p, day, events, offset, json, signal) {
  const url =
    "https://aa.usno.navy.mil/api/rstt/oneday?date=" +
    day +
    "&coords=" +
    p.lat.toFixed(4) +
    "," +
    p.lon.toFixed(4) +
    "&tz=" +
    offset;
  const data = await json(url, signal);
  const record = data.properties.data,
    [lon, lat] = data.geometry.coordinates;
  if (
    Date.UTC(record.year, record.month - 1, record.day) !== Date.parse(day) ||
    record.tz !== offset ||
    !(Math.abs(lat - p.lat) < 0.001 && Math.abs(lon - p.lon) < 0.001)
  )
    throw new Clarify(
      "I couldn't verify the solar data for this date and location.",
    );
  const times = events.map((phen) => {
    const value = record.sundata.find((row) => row.phen === phen)?.time;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))
      throw new Clarify(
        "I couldn't verify that solar event on this date. At high latitudes it may not occur.",
      );
    const t = Date.parse(day + "T" + value + ":00Z") - offset * 3600000;
    if (offsetAt(t, p.zone) !== offset || localDay(t, p.zone) !== day)
      throw new Clarify(
        "I couldn't verify the time zone for that solar event.",
      );
    return t;
  });
  return {
    times,
    source: {
      title: "U.S. Naval Observatory · Sun data",
      kind: "Solar times",
      url,
      date: day,
    },
  };
}
function calculate(p, day, events, engine) {
  const midnight = Date.parse(day),
    hour = 3600000;
  const offset = offsetAt(midnight + 12 * hour, p.zone);
  // Search from before local midnight and accept only events on that civil date.
  // DST and UTC+14 are handled by checking the event in the city's timezone.
  const { Observer, SearchRiseSet } = engine;
  const observer = new Observer(p.lat, p.lon, 0);
  const times = events.map((phen) => {
    let start = midnight - (offset + 3) * hour;
    for (let i = 0; i < 2; i++) {
      const event = SearchRiseSet(
        "Sun",
        observer,
        phen === "Set" ? -1 : 1,
        new Date(start),
        1.4,
      );
      if (!event) break;
      const t = event.date.getTime();
      if (localDay(t, p.zone) === day) return roundMinute(t);
      start = t + 60000;
    }
    throw new Clarify(
      "I couldn't establish a " +
        (phen === "Set" ? "sunset" : "sunrise") +
        " for " +
        p.label +
        " on " +
        dateText(day) +
        ". At high latitudes that event may not occur.",
    );
  });
  const source = {
    title: "Astronomy Engine · calculated at the city centre",
    kind: "Solar calculation",
    url: "https://github.com/cosinekitty/astronomy/tree/master/source/js#SearchRiseSet",
    date: day,
  };
  return { times, source };
}

export async function solar(
  p,
  day,
  events,
  json,
  signal,
  load = loadAstronomy,
) {
  const engine = load();
  const { times, source } = engine
    ? calculate(p, day, events, engine)
    : await observatory(
        p,
        day,
        events,
        offsetAt(Date.parse(day) + 12 * 3600000, p.zone),
        json,
        signal,
      );
  const answer =
    times
      .map(
        (time, i) =>
          (events[i] === "Set" ? "Sunset" : "Sunrise") +
          " at " +
          timeText(time, p.zone),
      )
      .join(" · ") +
    " — " +
    p.label +
    ", " +
    dateText(day) +
    ".";
  source.text = answer + " Standard horizon, rounded to the nearest minute.";
  return packet(
    answer +
      " [1]\n\nApproximate city-centre time. The visible horizon can vary by location. [2]",
    [source, location(p)],
  );
}

async function weather(p, day, q, json, signal, now) {
  const url =
    "https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=" +
    p.lat.toFixed(2) +
    "&lon=" +
    p.lon.toFixed(2);
  const { properties } = await json(url, signal);
  const generated = Date.parse(properties.meta?.updated_at);
  if (
    !Number.isFinite(generated) ||
    generated > now + 600000 ||
    now - generated > 12 * 3600000
  )
    throw new Clarify(
      "The forecast feed is out of date. Please try again later.",
    );
  const series = properties.timeseries.map((row) => ({
    t: Date.parse(row.time),
    temp: row.data.instant.details.air_temperature,
    humidity: row.data.instant.details.relative_humidity,
    wind: row.data.instant.details.wind_speed,
    rain: row.data.next_1_hours?.details?.precipitation_amount,
  }));
  const rain = /\b(?:rain|raining|barish|baarish)\b|बारिश|بارش/i.test(q);
  const wantHumidity = /\bhumidity\b/i.test(q),
    wind = /\bwind speed\b/i.test(q);
  const fahrenheit = /\bfahrenheit\b/i.test(q);
  const units = properties.meta?.units;
  const degrees = (n) =>
    fahrenheit ? (n * 1.8 + 32).toFixed(1) + " °F" : n + " °C";
  if (units?.air_temperature !== "celsius")
    throw new Clarify("The forecast units could not be validated.");
  let answer;
  if (day === localDay(now, p.zone)) {
    const near = series
      .filter(
        (x) => Math.abs(x.t - now) <= 3600000 && localDay(x.t, p.zone) === day,
      )
      .sort((a, b) => Math.abs(a.t - now) - Math.abs(b.t - now))[0];
    if (near && Number.isFinite(near.temp)) {
      let value = degrees(near.temp);
      if (rain) {
        const active = series.find((x) => x.t <= now && now - x.t < 3600000);
        if (
          !active ||
          !Number.isFinite(active.rain) ||
          units.precipitation_amount !== "mm"
        )
          throw new Clarify(
            "No current hourly precipitation forecast was available.",
          );
        answer =
          active.rain +
          " mm precipitation forecast for the hour starting " +
          timeText(active.t, p.zone);
      } else {
        if (wantHumidity)
          value =
            Number.isFinite(near.humidity) && units.relative_humidity === "%"
              ? near.humidity + "% humidity"
              : "";
        if (wind)
          value =
            Number.isFinite(near.wind) && units.wind_speed === "m/s"
              ? near.wind + " m/s wind"
              : "";
        if (value) answer = value + " forecast for " + timeText(near.t, p.zone);
      }
    }
  } else if (day > localDay(now, p.zone) && !wind && !wantHumidity) {
    const rows = series.filter((x) => localDay(x.t, p.zone) === day);
    const temps = rows.map((x) => x.temp);
    if (
      rows.length >= 23 &&
      localDay(rows[0].t - 3600000, p.zone) !== day &&
      localDay(rows.at(-1).t + 3600000, p.zone) !== day &&
      rows.every((x, i) => !i || x.t - rows[i - 1].t === 3600000) &&
      temps.every(Number.isFinite)
    ) {
      answer =
        degrees(Math.min(...temps)) +
        " to " +
        degrees(Math.max(...temps)) +
        " in the hourly forecast";
      if (rain) {
        if (
          !rows.every((x) => Number.isFinite(x.rain)) ||
          units.precipitation_amount !== "mm"
        )
          throw new Clarify(
            "I couldn't verify hourly precipitation for that whole day.",
          );
        answer =
          rows.reduce((n, x) => n + x.rain, 0).toFixed(1) +
          " mm total precipitation forecast across " +
          rows.length +
          " hourly periods";
      }
    }
  }
  if (!answer)
    throw new Clarify(
      "I couldn't verify the requested forecast for " +
        p.label +
        " on " +
        dateText(day) +
        ". Try a nearer date.",
    );
  answer += " — " + p.label + ", " + dateText(day) + ".";
  return packet(
    answer + " [1]\n\nModel estimate from MET Norway for this location. [2]",
    [
      {
        title: "MET Norway · Locationforecast",
        kind: "Forecast",
        url,
        date: properties.meta.updated_at,
        text:
          answer +
          " Adapted from MET Norway under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).",
      },
      location(p),
    ],
  );
}

async function exchange(q, json, signal, now) {
  const codes = q
    .toLowerCase()
    .replace(/\b(?:us )?dollars?\b/g, "usd")
    .replace(/\b(?:indian )?rupees?\b/g, "inr")
    .replace(/\beuros?\b/g, "eur");
  const [base, quote, ...others] = (codes.match(currencies) || []).map((x) =>
    x.toUpperCase(),
  );
  const amounts = codes.match(/\d+(?:\.\d+)?/g) || [];
  if (
    !quote ||
    (amounts.length &&
      codes.indexOf(amounts[0]) > codes.indexOf(quote.toLowerCase())) ||
    base === quote ||
    others.length ||
    amounts.length > 1 ||
    /\b(yesterday|tomorrow|last|in \d{4}|on|as of|historical|forecast|predict|why|news)\b|[+-]\s*\d|\d,|\.\d+\.|(?:^|\s)\.\d|\d\s*(?:k|thousand|million|lakh|crore|billion)\b/i.test(
      codes,
    )
  )
    throw new Clarify(
      "For a current reference rate, give one amount and two currencies, for example 25 USD to INR.",
    );
  const amount = Number(amounts[0] || 1);
  if (!Number.isFinite(amount) || amount > 1e9)
    throw new Clarify("Please give a smaller amount.");
  const url = "https://api.frankfurter.dev/v2/rate/" + base + "/" + quote;
  const row = await json(url, signal);
  const time = Date.parse(row.date);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(row.date) ||
    row.base !== base ||
    row.quote !== quote ||
    !Number.isFinite(row.rate) ||
    row.rate <= 0 ||
    !Number.isFinite(time) ||
    time > now ||
    now - time > 5 * 86400000
  )
    throw new Clarify(
      "I couldn't confirm a recent reference rate for that currency pair.",
    );
  const answer =
    amount +
    " " +
    base +
    " ≈ " +
    Number((amount * row.rate).toPrecision(8)) +
    " " +
    quote +
    " at the " +
    dateText(row.date) +
    " reference rate.";
  return packet(
    answer +
      " [1]\n\nThe latest published daily rate may differ from a live bank quote.",
    [
      {
        kind: "Reference rate",
        title: "Frankfurter · " + base + " / " + quote,
        text: "1 " + base + " = " + row.rate + " " + quote,
        url,
        date: row.date,
      },
    ],
  );
}
export async function directLookup(q, json, signal, now = Date.now()) {
  const kind = liveKind(q);
  if (!kind) return null;
  if (kind === "quote")
    return packet(
      "I couldn't verify a live value for that request. Check the official scorecard, price feed or booking service for the latest value.",
    );
  try {
    if (kind === "fx") return await exchange(q, json, signal, now);
    const request = placeRequest(q);
    if (Array.isArray(request.target) && request.target[0] != null)
      dateFor(request.target, "UTC", now);
    const point = await locate(request.name, json, signal);
    const day = dateFor(request.target, point.zone, now);
    if (request.kind === "sun")
      return await solar(point, day, request.events, json, signal);
    if (request.kind === "weather")
      return await weather(point, day, q, json, signal, now);
    if (day !== localDay(now, point.zone))
      throw new Clarify(
        "I can check the current time. For another day, please give a time and both time zones.",
      );
    return packet(
      timeText(now, point.zone) +
        " — " +
        point.label +
        ", " +
        dateText(day) +
        ". [1]",
      [
        {
          ...location(point),
          kind: "Local time",
          text:
            "Server clock converted to " +
            point.zone +
            " using the time zone for " +
            point.label +
            ".",
        },
      ],
    );
  } catch (error) {
    signal.throwIfAborted();
    return packet(
      error instanceof Clarify
        ? error.message
        : "I couldn't verify this " +
            {
              sun: "solar time",
              weather: "forecast",
              clock: "local time",
              fx: "currency rate",
            }[kind] +
            ". The data source may be unavailable. Please try again.",
    );
  }
}
