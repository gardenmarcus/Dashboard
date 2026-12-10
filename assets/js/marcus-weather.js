window.MarcusWeather = (() => {
  const PREF_KEY = 'marcusWeatherPref.v1';

  const codeLabel = code => {
    if (code === 0) return 'Clear';
    if ([1, 2].includes(code)) return 'Partly cloudy';
    if (code === 3) return 'Cloudy';
    if ([45, 48].includes(code)) return 'Fog';
    if ([51, 53, 55, 56, 57].includes(code)) return 'Drizzle';
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'Rain';
    if ([71, 73, 75, 77, 85, 86].includes(code)) return 'Snow';
    if ([95, 96, 99].includes(code)) return 'Storm';
    return 'Weather';
  };

  const setText = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };

  const loadPref = () => {
    try {
      const p = JSON.parse(localStorage.getItem(PREF_KEY) || 'null');
      if (p && typeof p === 'object') return p;
    } catch (_) {}
    return { mode: 'geo', city: '', lat: null, lon: null, label: '' };
  };

  const savePref = pref => {
    try { localStorage.setItem(PREF_KEY, JSON.stringify(pref)); } catch (_) {}
  };

  const loadFromCoords = async (lat, lon, label = 'Local area') => {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('weather_fetch_failed');
    const data = await res.json();
    const cur = data && data.current;
    if (!cur) throw new Error('weather_missing_current');

    const temp = Math.round(cur.temperature_2m);
    const feels = Math.round(cur.apparent_temperature);
    const wind = Math.round(cur.wind_speed_10m);
    setText('wLoc', label);
    setText('wTemp', `${temp}°`);
    setText('wCond', codeLabel(cur.weather_code));
    setText('wSub', `Feels like ${feels}° · Wind ${wind} mph`);
  };

  const geocodeCity = async city => {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('geo_lookup_failed');
    const data = await res.json();
    const top = data && Array.isArray(data.results) ? data.results[0] : null;
    if (!top) throw new Error('geo_not_found');
    const label = [top.name, top.admin1, top.country].filter(Boolean).join(', ');
    return { lat: top.latitude, lon: top.longitude, label };
  };

  const getCurrentCoords = async () => {
    if (!navigator.geolocation) throw new Error('geo_not_supported');
    const pos = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000, maximumAge: 15 * 60 * 1000 });
    });
    return { lat: pos.coords.latitude, lon: pos.coords.longitude };
  };

  const init = async () => {
    if (!document.getElementById('wTemp')) return;

    const pref = loadPref();
    const cityRow = document.getElementById('wCityRow');
    const cityInput = document.getElementById('wCityInput');
    const settingsBtn = document.getElementById('wSettingsBtn');
    const editBtn = document.getElementById('wEditLoc');
    const useLocBtn = document.getElementById('wUseLoc');
    const saveCityBtn = document.getElementById('wSaveCity');
    const cancelCityBtn = document.getElementById('wCancelCity');
    const actionsRow = document.querySelector('.weather .w-actions');

    const showCityRow = show => {
      if (!cityRow) return;
      cityRow.hidden = !show;
      cityRow.style.display = show ? 'flex' : 'none';
      if (show && cityInput) cityInput.focus();
    };

    const setControlsVisible = visible => {
      if (actionsRow) {
        actionsRow.hidden = !visible;
        actionsRow.style.display = visible ? 'flex' : 'none';
      }
      if (!visible) showCityRow(false);
    };

    if (settingsBtn) {
      settingsBtn.addEventListener('click', () => {
        const currentlyVisible = actionsRow ? getComputedStyle(actionsRow).display !== 'none' : false;
        setControlsVisible(!currentlyVisible);
      });
    }

    const fallback = async () => {
      await loadFromCoords(29.7604, -95.3698, 'Houston (fallback)');
    };

    const applyCity = async (city, persist = true) => {
      setText('wSub', 'Finding city…');
      const found = await geocodeCity(city);
      await loadFromCoords(found.lat, found.lon, found.label);
      if (persist) {
        pref.mode = 'city';
        pref.city = city;
        pref.lat = found.lat;
        pref.lon = found.lon;
        pref.label = found.label;
        savePref(pref);
      }
    };

    const applyGeo = async (persist = true) => {
      setText('wSub', 'Checking local conditions');
      const coords = await getCurrentCoords();
      await loadFromCoords(coords.lat, coords.lon, 'Your location');
      if (persist) {
        pref.mode = 'geo';
        pref.lat = coords.lat;
        pref.lon = coords.lon;
        pref.label = 'Your location';
        savePref(pref);
      }
    };

    setText('wLoc', 'Local weather');
    setText('wTemp', '--°');
    setText('wCond', 'Loading…');
    setText('wSub', 'Checking local conditions');

    if (editBtn) {
      editBtn.addEventListener('click', () => {
        if (cityInput) cityInput.value = pref.city || '';
        showCityRow(true);
      });
    }
    if (cancelCityBtn) cancelCityBtn.addEventListener('click', () => showCityRow(false));
    if (saveCityBtn) {
      saveCityBtn.addEventListener('click', async () => {
        const q = cityInput ? cityInput.value.trim() : '';
        if (!q) return;
        try {
          await applyCity(q, true);
          setControlsVisible(false);
        } catch (_) {
          setText('wCond', 'Unavailable');
          setText('wSub', 'Could not find that city');
        }
      });
    }
    if (cityInput) {
      cityInput.addEventListener('keydown', async e => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const q = cityInput.value.trim();
        if (!q) return;
        try {
          await applyCity(q, true);
          setControlsVisible(false);
        } catch (_) {
          setText('wCond', 'Unavailable');
          setText('wSub', 'Could not find that city');
        }
      });
    }
    if (useLocBtn) {
      useLocBtn.addEventListener('click', async () => {
        try {
          await applyGeo(true);
          setControlsVisible(false);
        } catch (_) {
          setText('wCond', 'Unavailable');
          setText('wSub', 'Location access is blocked');
        }
      });
    }

    try {
      if (pref.mode === 'city' && pref.city) {
        await applyCity(pref.city, false);
        setControlsVisible(false);
      } else {
        await applyGeo(false);
        setControlsVisible(false);
      }
    } catch (_) {
      try {
        await fallback();
        setControlsVisible(false);
      } catch (_) {
        setText('wCond', 'Unavailable');
        setText('wSub', 'Could not load weather right now');
        setControlsVisible(true);
      }
    }
  };

  return { init };
})();
