// --- Weather code -> (emoji, text) mapping from WMO codes used by Open-Meteo ---
    const weatherCodeMap = {
      0: {icon:'☀️', text:'Clear'},
      1: {icon:'🌤️', text:'Mainly clear'},
      2: {icon:'⛅', text:'Partly cloudy'},
      3: {icon:'☁️', text:'Overcast'},
      45: {icon:'🌫️', text:'Fog'},
      48: {icon:'🌫️', text:'Depositing rime fog'},
      51: {icon:'🌦️', text:'Light drizzle'},
      53: {icon:'🌦️', text:'Moderate drizzle'},
      55: {icon:'🌧️', text:'Dense drizzle'},
      56: {icon:'🌧️', text:'Freezing drizzle'},
      57: {icon:'🌧️', text:'Heavy freezing drizzle'},
      61: {icon:'🌧️', text:'Slight rain'},
      63: {icon:'🌧️', text:'Moderate rain'},
      65: {icon:'🌧️', text:'Heavy rain'},
      66: {icon:'🌧️❄️', text:'Freezing rain'},
      67: {icon:'🌧️❄️', text:'Heavy freezing rain'},
      71: {icon:'🌨️', text:'Slight snow'},
      73: {icon:'🌨️', text:'Moderate snow'},
      75: {icon:'🌨️', text:'Heavy snow'},
      77: {icon:'🌨️', text:'Snow grains'},
      80: {icon:'🌧️', text:'Rain showers'},
      81: {icon:'🌧️', text:'Moderate showers'},
      82: {icon:'⛈️', text:'Violent showers'},
      85: {icon:'🌨️', text:'Snow showers'},
      86: {icon:'🌨️', text:'Heavy snow showers'},
      95: {icon:'⛈️', text:'Thunderstorm'},
      96: {icon:'⛈️⚡', text:'Thunderstorm with slight hail'},
      99: {icon:'⛈️❄️', text:'Thunderstorm with heavy hail'}
    };

    // fallback mapping
    function getWeatherIcon(code){
      return (weatherCodeMap[code] || {icon:'❓', text:'Unknown'}).icon;
    }
    function getWeatherText(code){
      return (weatherCodeMap[code] || {icon:'❓', text:'Unknown'}).text;
    }

    // DOM
    const cityInput = document.getElementById('cityInput');
    const searchBtn = document.getElementById('searchBtn');
    const cityNameEl = document.getElementById('cityName');
    const currentSummaryEl = document.getElementById('currentSummary');
    const currentIconEl = document.getElementById('currentIcon');
    const tempChip = document.getElementById('tempChip');
    const windChip = document.getElementById('windChip');
    const precipChip = document.getElementById('precipChip');
    const coordsEl = document.getElementById('coords');
    const forecastRow = document.getElementById('forecastRow');

    // helper: format date -> short weekday
    function weekdayShort(dateStr){
      const d = new Date(dateStr + 'T00:00:00'); // treat as local
      return d.toLocaleDateString('en-US', { weekday: 'short' });
    }

    // Main: getWeatherForCity
    async function getWeatherForCity(city = 'Dhaka'){
      cityNameEl.textContent = city;
      currentSummaryEl.textContent = 'Loading…';
      currentIconEl.textContent = '⏳';
      tempChip.textContent = '— °C';
      windChip.textContent = '— km/h';
      precipChip.textContent = '—';

      // 1) Geocode (Open-Meteo)
      try {
        const geoURL = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&country=BD&count=5&language=en`;
        const gRes = await fetch(geoURL);
        if (!gRes.ok) throw new Error('Geocoding failed');
        const gData = await gRes.json();
        if (!gData.results || gData.results.length === 0) {
          currentSummaryEl.textContent = 'City not found in Bangladesh.';
          currentIconEl.textContent = '❌';
          return;
        }
        // choose the first result
        const place = gData.results[0];
        const lat = place.latitude;
        const lon = place.longitude;
        const timezone = 'Asia/Dhaka'; // fix for BD display (Open-Meteo accepts timezone param)

        coordsEl.textContent = `Lat: ${lat.toFixed(4)}, Lon: ${lon.toFixed(4)} • ${place.name}, ${place.admin1 || ''}`.trim();

        // 2) Fetch 7-day forecast (daily) + current_weather
        // We'll request daily max/min temps and weathercode; use timezone Asia/Dhaka
        const dailyParams = [
          'temperature_2m_max',
          'temperature_2m_min',
          'weathercode'
        ].join(',');

        const weatherURL = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=${dailyParams}&current_weather=true&timezone=${encodeURIComponent(timezone)}`;
        const wRes = await fetch(weatherURL);
        if (!wRes.ok) throw new Error('Weather fetch failed');
        const wData = await wRes.json();

        // current weather
        const current = wData.current_weather || null;
        if (current) {
          // temperature (C) & windspeed (km/h)
          tempChip.textContent = `${Math.round(current.temperature)} °C`;
          windChip.textContent = `${Math.round(current.windspeed)} km/h`;
          // map code
          currentIconEl.textContent = getWeatherIcon(current.weathercode);
          currentSummaryEl.textContent = `${getWeatherText(current.weathercode)} • ${new Date(current.time).toLocaleString('en-US', { hour: 'numeric', minute: 'numeric', hour12: true })}`;
        } else {
          currentIconEl.textContent = '❔';
          currentSummaryEl.textContent = 'Current data not available';
        }

        // daily forecast
        const daily = wData.daily || {};
        const dates = daily.time || [];
        const tMax = daily.temperature_2m_max || [];
        const tMin = daily.temperature_2m_min || [];
        const wCodes = daily.weathercode || [];

        // render 7-day (or available length)
        forecastRow.innerHTML = '';
        const daysToShow = Math.min(7, dates.length);
        for (let i = 0; i < daysToShow; i++){
          const day = dates[i];
          const max = (tMax[i] !== undefined) ? Math.round(tMax[i]) : '—';
          const min = (tMin[i] !== undefined) ? Math.round(tMin[i]) : '—';
          const code = (wCodes[i] !== undefined) ? wCodes[i] : null;
          const icon = code !== null ? getWeatherIcon(code) : '❓';
          const desc = code !== null ? getWeatherText(code) : '';

          const dayHtml = document.createElement('div');
          dayHtml.className = 'day';
          dayHtml.innerHTML = `
            <div class="d-day">${weekdayShort(day)}</div>
            <div class="d-icon">${icon}</div>
            <div class="d-desc" style="font-size:12px;color:var(--muted);margin-bottom:6px">${desc}</div>
            <div class="d-temp"><strong>${max}°</strong> / ${min}°</div>
          `;
          forecastRow.appendChild(dayHtml);
        }

      } catch (err) {
        console.error(err);
        currentSummaryEl.textContent = 'Error fetching weather.';
        currentIconEl.textContent = '⚠️';
      }
    }

    // events
    searchBtn.addEventListener('click', () => {
      const c = cityInput.value.trim();
      if (c) getWeatherForCity(c);
    });

    cityInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const c = cityInput.value.trim();
        if (c) getWeatherForCity(c);
      }
    });

    // auto load default
    (function(){
      cityInput.value = 'Dhaka';
      getWeatherForCity('Dhaka');
    })();