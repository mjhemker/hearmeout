import AsyncStorage from '@react-native-async-storage/async-storage';
import { ChartData, ChartSection } from './types';

const CHART_CACHE_KEY = '@chart_data';
const CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

export interface CachedChartData {
  data: ChartData;
  timestamp: number;
}

export const getCachedChartData = async (): Promise<ChartData | null> => {
  try {
    const cachedDataString = await AsyncStorage.getItem(CHART_CACHE_KEY);
    
    if (!cachedDataString) {
      console.log('No cached chart data found');
      return null;
    }

    const cachedData: CachedChartData = JSON.parse(cachedDataString);
    const now = Date.now();

    // Check if cache is still valid (less than 24 hours old)
    if (now - cachedData.timestamp < CACHE_DURATION) {
      console.log('Using cached chart data from:', new Date(cachedData.timestamp).toLocaleString());
      return cachedData.data;
    } else {
      console.log('Chart cache expired, will fetch fresh data');
      // Remove expired cache
      await AsyncStorage.removeItem(CHART_CACHE_KEY);
      return null;
    }
  } catch (error) {
    console.error('Error reading chart cache:', error);
    return null;
  }
};

export const setCachedChartData = async (data: ChartData): Promise<void> => {
  try {
    const cacheData: CachedChartData = {
      data,
      timestamp: Date.now()
    };

    await AsyncStorage.setItem(CHART_CACHE_KEY, JSON.stringify(cacheData));
  } catch (error) {
    console.error('Error caching chart data:', error);
  }
};

export const clearChartCache = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(CHART_CACHE_KEY);
    console.log('Chart cache cleared');
  } catch (error) {
    console.error('Error clearing chart cache:', error);
  }
};

export const isCacheExpired = async (): Promise<boolean> => {
  try {
    const cachedDataString = await AsyncStorage.getItem(CHART_CACHE_KEY);
    
    if (!cachedDataString) {
      return true;
    }

    const cachedData: CachedChartData = JSON.parse(cachedDataString);
    const now = Date.now();

    return (now - cachedData.timestamp) >= CACHE_DURATION;
  } catch (error) {
    console.error('Error checking cache expiry:', error);
    return true;
  }
};