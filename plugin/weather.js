const WMO_CODES = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  71: 'Slight snow',
  73: 'Moderate snow',
  75: 'Heavy snow',
  80: 'Rain showers',
  81: 'Moderate rain showers',
  82: 'Violent rain showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with hail'
};

export default {
  command: 'weather',
  aliases: ['cuaca', 'forecast'],
  category: 'search',
  description: 'Check live weather conditions for any city worldwide.',
  usage: 'weather <city>',

  async execute({ sock, m, from, text, prefix }) {
    const city = text.trim();
    if (!city) {
      return sock.sendMessage(
        from,
        { text: `Provide a city name.\nUsage: ${prefix}weather Dar es Salaam` },
        { quoted: m }
      );
    }

    try {
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`,
        { signal: AbortSignal.timeout(10000) }
      );
      if (!geoRes.ok) throw new Error(`Geocoding HTTP ${geoRes.status}`);
      const geo = await geoRes.json();
      const place = geo?.results?.[0];
      if (!place) {
        return sock.sendMessage(from, { text: `City "${city}" not found.` }, { quoted: m });
      }

      const wxUrl =
        `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
        `&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto`;
      const wxRes = await fetch(wxUrl, { signal: AbortSignal.timeout(10000) });
      if (!wxRes.ok) throw new Error(`Weather HTTP ${wxRes.status}`);
      const wx = await wxRes.json();
      const cur = wx?.current || {};
      const condition = WMO_CODES[cur.weather_code] || 'Variable conditions';

      const msg = [
        `*Weather: ${place.name}, ${place.country || ''}*`,
        `Condition: ${condition}`,
        `Temperature: ${cur.temperature_2m ?? 'N/A'}°C (Feels like ${cur.apparent_temperature ?? 'N/A'}°C)`,
        `Humidity: ${cur.relative_humidity_2m ?? 'N/A'}%`,
        `Wind Speed: ${cur.wind_speed_10m ?? 'N/A'} km/h`,
        `Timezone: ${wx.timezone || 'UTC'}`
      ].join('\n');

      return sock.sendMessage(from, { text: msg }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Weather lookup failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
