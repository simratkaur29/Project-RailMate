/**
 * Live third-party REST API helpers for DestinationGuide & AttractionCard:
 * 1. Open-Meteo Geocoding + Weather Forecast API (free, no key required)
 * 2. Wikipedia REST Summary + Search API for city & landmark info (free, no key required)
 */

const WEATHER_CITY_MAP = {
  kashmir: 'Srinagar',
  punjab: 'Ludhiana',
  goa: 'Panaji',
};

const WIKI_CITY_MAP = {
  punjab: 'Punjab, India',
  bangalore: 'Bengaluru',
  kashmir: 'Srinagar',
};

const WMO_WEATHER_CODES = {
  0: { icon: '☀️', label: 'Clear Sky' },
  1: { icon: '🌤️', label: 'Mainly Clear' },
  2: { icon: '⛅', label: 'Partly Cloudy' },
  3: { icon: '☁️', label: 'Overcast' },
  45: { icon: '🌫️', label: 'Foggy' },
  48: { icon: '🌫️', label: 'Rime Fog' },
  51: { icon: '🌦️', label: 'Light Drizzle' },
  53: { icon: '🌦️', label: 'Moderate Drizzle' },
  55: { icon: '🌧️', label: 'Dense Drizzle' },
  61: { icon: '🌧️', label: 'Slight Rain' },
  63: { icon: '🌧️', label: 'Moderate Rain' },
  65: { icon: '🌧️', label: 'Heavy Rain' },
  71: { icon: '🌨️', label: 'Slight Snow' },
  73: { icon: '🌨️', label: 'Moderate Snow' },
  75: { icon: '❄️', label: 'Heavy Snow' },
  80: { icon: '🌦️', label: 'Rain Showers' },
  81: { icon: '🌧️', label: 'Heavy Showers' },
  82: { icon: '⛈️', label: 'Violent Showers' },
  95: { icon: '⛈️', label: 'Thunderstorm' },
  96: { icon: '⛈️', label: 'Thunderstorm & Hail' },
  99: { icon: '⛈️', label: 'Severe Thunderstorm' },
};

export function describeWeatherCode(code) {
  return WMO_WEATHER_CODES[code] || { icon: '🌡️', label: 'Variable Weather' };
}

async function fetchJsonWithTimeout(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Request failed (${response.status})`);
    }
    return await response.json();
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetches live current weather + 3-day forecast for a destination via Open-Meteo.
 */
export async function fetchDestinationWeather(cityName) {
  const cleanName = (cityName || '').trim();
  const lookupCity = WEATHER_CITY_MAP[cleanName.toLowerCase()] || cleanName;

  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(lookupCity)}&count=5&language=en&format=json`;
  const geoData = await fetchJsonWithTimeout(geoUrl);

  const results = geoData?.results || [];
  const indiaMatch = results.find((r) => r.country_code === 'IN') || results[0];

  if (!indiaMatch) {
    throw new Error(`Could not find coordinates for "${cityName}".`);
  }

  const { latitude, longitude, name, admin1 } = indiaMatch;
  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
    `&timezone=auto&forecast_days=4`;

  const weatherData = await fetchJsonWithTimeout(forecastUrl);
  const current = weatherData.current;
  const daily = weatherData.daily;

  if (!current || !daily) {
    throw new Error('Weather data unavailable at the moment.');
  }

  const forecast = (daily.time || []).slice(0, 4).map((dateStr, idx) => ({
    date: dateStr,
    maxTemp: Math.round(daily.temperature_2m_max[idx]),
    minTemp: Math.round(daily.temperature_2m_min[idx]),
    rainChance: daily.precipitation_probability_max?.[idx] ?? 0,
    ...describeWeatherCode(daily.weather_code[idx]),
  }));

  return {
    locationName: admin1 ? `${name}, ${admin1}` : name,
    latitude,
    longitude,
    temperature: Math.round(current.temperature_2m),
    feelsLike: Math.round(current.apparent_temperature),
    humidity: current.relative_humidity_2m,
    windSpeed: Math.round(current.wind_speed_10m),
    ...describeWeatherCode(current.weather_code),
    forecast,
    fetchedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
}

/**
 * Fetches live city or landmark summary from the Wikipedia REST v1 API,
 * falling back to MediaWiki search if an exact title match is missing/disambiguation.
 */
export async function fetchWikiInfo(query, cityContext = '') {
  const raw = (query || '').trim();
  // Strip parenthetical hints like "Hawa Mahal (Palace of Winds)" -> "Hawa Mahal"
  const stripped = raw.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  const mappedTitle = WIKI_CITY_MAP[stripped.toLowerCase()] || stripped;

  const trySummary = async (title) => {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/\s+/g, '_'))}`;
    const data = await fetchJsonWithTimeout(url);
    if (data?.type === 'disambiguation') return null;
    return data;
  };

  let summary = null;
  try {
    summary = await trySummary(mappedTitle);
  } catch {
    summary = null;
  }

  if (!summary) {
    const searchTerm = cityContext ? `${stripped} ${cityContext}` : `${stripped} India`;
    const searchUrl =
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(searchTerm)}` +
      `&srlimit=1&format=json&origin=*`;
    const searchData = await fetchJsonWithTimeout(searchUrl);
    const bestTitle = searchData?.query?.search?.[0]?.title;
    if (!bestTitle) {
      throw new Error(`No Wikipedia article found for "${raw}".`);
    }
    summary = await trySummary(bestTitle);
  }

  if (!summary || !summary.extract) {
    throw new Error(`Summary unavailable for "${raw}".`);
  }

  return {
    title: summary.title,
    description: summary.description || 'Destination / Landmark Information',
    extract: summary.extract,
    thumbnail: summary.thumbnail?.source || null,
    pageUrl: summary.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(summary.title)}`,
    coordinates: summary.coordinates || null,
  };
}
