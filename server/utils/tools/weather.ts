import axios from 'axios';

export interface WeatherInput {
  location: string;
}

export interface WeatherOutput {
  location: string;
  country: string;
  weather: string;
  temperature: string;
  minTemperature: string;
  maxTemperature: string;
  humidity: string;
  windSpeed: string;
}

export async function weatherHandler(input: WeatherInput): Promise<WeatherOutput> {
  if (!input.location || input.location.trim().length === 0) {
    throw new Error('Location is required');
  }

  try {
    const apiKey = '060a6bcfa19809c2cd4d97a212b19273'; // Public API key from attached file
    const response = await axios.get(
      `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(input.location)}&units=metric&appid=${apiKey}`,
      { timeout: 10000 }
    );

    const data = response.data;
    
    return {
      location: data.name,
      country: data.sys.country,
      weather: data.weather[0].description,
      temperature: `${data.main.temp}°C`,
      minTemperature: `${data.main.temp_min}°C`,
      maxTemperature: `${data.main.temp_max}°C`,
      humidity: `${data.main.humidity}%`,
      windSpeed: `${data.wind.speed} km/h`
    };
  } catch (error: any) {
    if (error.response?.status === 404) {
      throw new Error('Location not found');
    }
    throw new Error(`Weather lookup failed: ${error.message}`);
  }
}
